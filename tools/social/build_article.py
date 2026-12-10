"""Đưa bài vừa tạo (out/<ngày>/word) lên trang: articles/article-<số>/ và cập nhật trang danh sách /articles.
Mỗi ngày chỉ một bài: nếu ngày đó đã có bài thì bỏ qua.
Chạy:  python3 tools/social/build_article.py out/2026-12-10/word"""
import html, json, os, shutil, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
ART = os.path.join(REPO, 'articles')
SITE = 'https://kids.tway.dev'
PLAY = '/dino/?src=article'
DOW = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật']
E = html.escape

# Khung trang lấy nguyên từ trang chủ (index.html): CSS, header, footer. Bài chỉ thay phần nội dung.
def shell():
    h = open(os.path.join(REPO, 'index.html'), encoding='utf-8').read()
    css = h[h.index('<style>') + 7:h.index('</style>')]
    header = h[h.index('<header class="nav">'):h.index('</header>') + 9]
    footer = h[h.index('<footer>'):h.index('</footer>') + 9]
    return css, header, footer


ART_CSS = """/* ===== Bài học mỗi ngày ===== */
.ahero{background:linear-gradient(180deg,var(--cream),#eef8e6);padding:34px 0 46px!important}
.ahero .wrap{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:40px;align-items:center}
.ahero h1{font-size:clamp(34px,4.8vw,54px);margin:14px 0}.ahero h1 span{color:var(--leaf2)}
.ahero .lead{font-size:19px;color:var(--muted);margin-bottom:24px}
.ahero .cta{display:flex;flex-wrap:wrap;gap:12px}
.vphone{width:min(300px,80%);margin:0 auto;border-radius:36px;border:10px solid #18241b;overflow:hidden;box-shadow:0 22px 44px rgba(23,58,42,.25);background:#e9f7df}
.vphone video{display:block;width:100%;aspect-ratio:9/16;object-fit:cover}
.crumb{font-size:14.5px;font-weight:800;color:var(--muted);margin-bottom:10px}.crumb a{color:var(--leaf2);text-decoration:none}
.word{display:grid;grid-template-columns:auto 1fr;gap:22px;align-items:center;background:#fff;border:2px solid var(--line);border-radius:24px;padding:24px 26px}
.word .pic{width:120px;height:120px;border-radius:28px;background:#e9f7df;display:grid;place-items:center;font-size:70px;line-height:1}
.word b{display:block;font-size:clamp(34px,5vw,48px);font-weight:900;color:#1f6b14;line-height:1.05}
.word p{color:var(--muted);font-size:19px;margin-top:6px}
.word .btn{margin-top:14px}
.qz{background:#fff;border:2px solid var(--line);border-radius:24px;padding:24px 26px;max-width:720px}
.qz h3{font-size:22px;margin-bottom:6px}.qz>p{color:var(--muted);margin-bottom:16px}
.qopts{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.qopts button{font-size:54px;line-height:1;padding:18px 0;border:2px solid var(--line);border-radius:20px;background:#f7faf2;cursor:pointer;box-shadow:0 4px 0 #dfe8d5;transition:transform .1s}
.qopts button:active{transform:translateY(2px)}.qopts button.ok{background:#bdf0a8;border-color:#79c35a}.qopts button.no{background:#ffd2c9;border-color:#e58d7c}
.qfb{min-height:28px;margin-top:14px;font-weight:900;color:var(--deep)}
.agrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}
.agrid .ch{text-decoration:none}.agrid .ch img{aspect-ratio:1}
.pn{display:flex;justify-content:space-between;gap:12px;margin-top:26px;font-weight:900}.pn a{color:var(--leaf2);text-decoration:none}
@media(max-width:860px){.ahero{padding:16px 0 28px!important}.ahero .wrap{grid-template-columns:1fr;gap:22px}.ahero .vid{order:-1}.ahero .cta .btn{flex:1 1 200px}}
@media(max-width:560px){.word{grid-template-columns:1fr;text-align:center;justify-items:center}.qopts{grid-template-columns:repeat(2,1fr)}}"""

PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>'
SPK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'

LEADS = [
    'Hôm nay Mầm giới thiệu từ “{W}” {E}. Xem video 16 giây, nghe Mầm đọc rồi cùng bé làm câu đố nhỏ cuối bài nhé.',
    'Một từ mới, ba phút học cùng con: “{W}” {E}. Bố mẹ mở video cho bé xem, cùng đọc theo Mầm, rồi để bé tự giải câu đố.',
    'Bé đã biết từ “{W}” {E} chưa? Bài hôm nay có video, tiếng đọc chuẩn và câu đố hình để bé nhớ từ ngay.',
]
EV_LEAD = {'xmas': 'Mùa Giáng sinh trên Đảo Khủng Long! Hôm nay Mầm dạy bé từ “{W}” {E}. Xem video, nghe Mầm đọc rồi cùng làm câu đố nhé.',
           'tet': 'Tết đến trên Đảo Khủng Long! Hôm nay Mầm dạy bé từ “{W}” {E}. Xem video, nghe Mầm đọc rồi cùng làm câu đố nhé.'}


def head(title, desc, url, img, ogt, css, extra=''):
    return f"""<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="{ogt}"><meta property="og:url" content="{url}"><meta property="og:title" content="{E(title)}">
<meta property="og:description" content="{E(desc)}"><meta property="og:image" content="{img}"><meta property="og:locale" content="vi_VN">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#173a2a">
<link rel="icon" type="image/png" sizes="32x32" href="/dino/icons/favicon-32.png"><link rel="apple-touch-icon" href="/dino/icons/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&display=swap" rel="stylesheet">{extra}
<style>{css}
{ART_CSS}</style>
</head>
<body>
<a class="skip" href="#main">Bỏ qua tới nội dung</a>
"""


def final_cta():
    return f"""<section class="final" aria-labelledby="h-final">
  <div class="wrap">
    <h2 id="h-final">Học tiếp cùng Mầm trên đảo</h2>
    <p>Mỗi câu trả lời đúng giúp khủng long của bé lớn lên. Mở là chơi, không cần đăng ký.</p>
    <a class="btn go" href="{PLAY}">{PLAY_SVG}Chơi ngay</a>
  </div>
</section>"""


def vi_date(d):
    import datetime as dt
    x = dt.date.fromisoformat(d)
    return f'{DOW[x.weekday()]}, {x.day}/{x.month}/{x.year}'


def card_list(items):
    return ''.join(f'<a class="ch" href="/articles/article-{x["n"]}"><img src="/articles/article-{x["n"]}/image.jpg" alt="Thẻ từ {E(x["word"])}" loading="lazy" width="540" height="540">'
                   f'<div><small>Bài #{x["n"]} · {E(vi_date(x["date"]))}</small><b>{E(x["word"])} {E(x["pic"])}</b></div></a>' for x in items)


def page(a, items):
    css, header, footer = shell()
    i = [y['n'] for y in items].index(a['n'])
    prev = items[i - 1]['n'] if i > 0 else None
    nxt = items[i + 1]['n'] if i + 1 < len(items) else None
    base = f"/articles/article-{a['n']}/"  # đường dẫn tuyệt đối: trang được phục vụ ở /articles/article-N (không có / cuối)
    url = f"{SITE}/articles/article-{a['n']}"
    W, Ei = a['word'], a['pic']
    title = f"{a['tag']}: {W} {Ei} · Đảo Khủng Long"
    desc = f"Bé học từ tiếng Anh “{W}” ({a['desc']}) cùng Mầm: video 16 giây, tiếng đọc chuẩn và câu đố hình. Bài học mỗi ngày của Đảo Khủng Long."
    lead_t = EV_LEAD.get(a.get('event') or '') or LEADS[int(a['n']) % len(LEADS)]
    lead = E(lead_t.replace('{W}', W).replace('{E}', Ei))
    lvtag = E(a['levelName'])
    say = (f'<audio id="au" src="{base}audio.mp3" preload="none"></audio>'
           f'<button class="btn ghost" type="button" data-say>{SPK_SVG}Nghe Mầm đọc</button>') if a.get('audio') else ''
    vid = (f'<div class="vid"><div class="vphone"><video controls playsinline preload="metadata" poster="{base}story.jpg" src="{base}video.mp4" '
           f'aria-label="Video 16 giây: khủng long trên đảo, câu hỏi nghe chọn hình và thẻ từ {E(W)}"></video></div></div>') if a.get('video') else \
        f'<div class="vid"><img src="{base}image.jpg" alt="Thẻ từ {E(W)}" style="border-radius:28px;border:5px solid #fff;box-shadow:0 22px 50px rgba(23,58,42,.2)"></div>'
    opts = ''.join(f'<button type="button" data-ok="{1 if o == Ei else 0}" aria-label="Chọn hình {E(o)}">{E(o)}</button>' for o in a['quiz'])
    others = [x for x in reversed(items) if x['n'] != a['n']][:6]
    more = (f"""<section class="alt" aria-labelledby="h-more"><div class="wrap"><div class="head"><h2 id="h-more">Các bài trước</h2><p>Mỗi ngày một từ mới. <a href="/articles" style="color:var(--leaf2);font-weight:900;text-decoration:none">Xem tất cả →</a></p></div>
<div class="agrid">{card_list(others)}</div></div></section>""") if others else ''
    pn = (f'<a href="/articles/article-{prev}">← Bài trước</a>' if prev else '<span></span>') + (f'<a href="/articles/article-{nxt}">Bài sau →</a>' if nxt else '<span></span>')
    body = f"""{header}

<main id="main">
<section class="ahero" aria-labelledby="h1">
  <div class="wrap">
    <div class="box">
      <p class="crumb"><a href="/articles">Bài học mỗi ngày</a> · Bài #{a['n']} · {E(vi_date(a['date']))}</p>
      <span class="tag"><b>{lvtag}</b>{E(a['tag'])}</span>
      <h1 id="h1">Từ hôm nay: <span>{E(W)}</span> {E(Ei)}</h1>
      <p class="lead">{lead}</p>
      <div class="cta">{say}<a class="btn go" href="{PLAY}">{PLAY_SVG}Chơi cùng Mầm</a></div>
    </div>
    {vid}
  </div>
</section>

<section aria-labelledby="h-word">
  <div class="wrap">
    <div class="head"><h2 id="h-word">Từ mới</h2><p>Câu gợi ý tiếng Anh giống hệt câu bé gặp trong game.</p></div>
    <div class="word"><div class="pic" aria-hidden="true">{E(Ei)}</div><div><b>{E(W)}</b><p>“{E(a['desc'])}”</p></div></div>
  </div>
</section>

<section class="alt" aria-labelledby="h-steps">
  <div class="wrap">
    <div class="head"><h2 id="h-steps">Cùng bé luyện trong 3 phút</h2></div>
    <div class="steps">
      <div class="step"><h3>Nghe và đọc theo</h3><p>Bấm “Nghe Mầm đọc”, cho bé nhắc lại “{E(W)}” ba lần, mỗi lần to hơn một chút.</p></div>
      <div class="step"><h3>Hiểu nghĩa</h3><p>Đọc câu gợi ý “{E(a['desc'])}” rồi hỏi bé: “What is it?”. Bé chỉ vào hình hoặc đồ vật thật là đúng.</p></div>
      <div class="step"><h3>Nói cùng Mầm</h3><p>Vào game, tìm Mầm trên đảo và bấm “Giúp Mầm đọc”. Mầm chấm phát âm và tặng sao cho bé.</p></div>
    </div>
  </div>
</section>

<section aria-labelledby="h-quiz">
  <div class="wrap">
    <div class="qz"><h3 id="h-quiz">Đố bé: “{E(W)}” là hình nào?</h3><p>Bé tự chọn nhé, bố mẹ đừng nhắc!</p>
      <div class="qopts" id="opts">{opts}</div><div class="qfb" id="fb" aria-live="polite"></div></div>
    <nav class="pn" aria-label="Chuyển bài">{pn}</nav>
  </div>
</section>
{more}
{final_cta()}
</main>

{footer}
<script>
document.getElementById('opts').addEventListener('click',e=>{{const b=e.target.closest('button');if(!b)return;const ok=b.dataset.ok==='1';
  b.classList.add(ok?'ok':'no');document.getElementById('fb').textContent=ok?'Giỏi quá! Đúng rồi 🎉':'Chưa đúng, bé thử lại nhé!'}});
const sb=document.querySelector('[data-say]');if(sb)sb.addEventListener('click',()=>{{const a=document.getElementById('au');a.currentTime=0;a.play()}});
</script>
</body>
</html>"""
    return head(title, desc, url, f'{url}/image.jpg', 'article', css) + body


def listing(items):
    css, header, footer = shell()
    latest = items[-1] if items else None
    img = f'{SITE}/articles/article-{latest["n"]}/image.jpg' if latest else f'{SITE}/assets/og2.jpg'
    desc = 'Mỗi ngày một từ tiếng Anh cho bé: video, tiếng Mầm đọc và câu đố hình, theo từ vựng Cambridge Starters, Movers, Flyers của Đảo Khủng Long.'
    body = f"""{header}

<main id="main">
<section class="ahero" aria-labelledby="h1">
  <div class="wrap" style="grid-template-columns:1fr">
    <div class="box">
      <span class="tag"><b>Mỗi ngày</b>Bài mới lúc 5 giờ sáng</span>
      <h1 id="h1">Bài học mỗi ngày <span>cùng Mầm</span></h1>
      <p class="lead" style="max-width:720px">Mỗi ngày một từ tiếng Anh ngắn gọn: video 16 giây, tiếng Mầm đọc và câu đố hình. Ba phút để bố mẹ học cùng bé.</p>
    </div>
  </div>
</section>
<section aria-label="Danh sách bài học" style="padding-top:12px">
  <div class="wrap"><div class="agrid">{card_list(list(reversed(items)))}</div></div>
</section>
{final_cta()}
</main>

{footer}
</body>
</html>"""
    return head('Bài học mỗi ngày cùng Mầm · Đảo Khủng Long', desc, f'{SITE}/articles', img, 'website', css) + body


def rebuild():
    """Viết lại mọi trang (khi đổi khuôn trang hoặc trang chủ đổi header, footer)."""
    items = json.load(open(os.path.join(ART, 'index.json')))
    for x in items:
        ax = json.load(open(os.path.join(ART, f'article-{x["n"]}', 'article.json')))
        open(os.path.join(ART, f'article-{x["n"]}', 'index.html'), 'w').write(page(ax, items))
    open(os.path.join(ART, 'index.html'), 'w').write(listing(items))
    print('Đã viết lại', len(items), 'trang')


def main():
    if sys.argv[1] == '--rebuild':
        return rebuild()
    src = sys.argv[1]
    post = json.load(open(os.path.join(src, 'post.json')))
    os.makedirs(ART, exist_ok=True)
    idx_p = os.path.join(ART, 'index.json')
    items = json.load(open(idx_p)) if os.path.exists(idx_p) else []
    if any(x['date'] == post['date'] for x in items):
        print('Ngày', post['date'], 'đã có bài, bỏ qua')
        return
    n = (max(x['n'] for x in items) + 1) if items else 1
    d = os.path.join(ART, f'article-{n}')
    os.makedirs(d, exist_ok=True)
    Image.open(os.path.join(src, post['files']['square'])).convert('RGB').save(os.path.join(d, 'image.jpg'), quality=86)
    Image.open(os.path.join(src, post['files']['story'])).convert('RGB').resize((720, 1280)).save(os.path.join(d, 'story.jpg'), quality=82)
    for k in ('audio', 'video'):
        if post['files'].get(k):
            shutil.copy(os.path.join(src, post['files'][k]), os.path.join(d, post['files'][k]))
    import random
    pool = post.get('quizPics') or []
    quiz = pool[:3] + [post['pic']]
    random.Random(post['date']).shuffle(quiz)
    a = {'n': n, 'date': post['date'], 'type': post['type'], 'event': post.get('event'), 'level': post['level'],
         'levelName': {'xmas': 'Giáng sinh', 'tet': 'Tết'}.get(post.get('event') or '', post['level'].capitalize()),
         'tag': post.get('tag', 'Từ mới cùng Mầm'), 'word': post['word'], 'pic': post['pic'], 'desc': post['desc'], 'caption': post['caption'],
         'quiz': quiz, 'audio': bool(post['files'].get('audio')), 'video': bool(post['files'].get('video'))}
    json.dump(a, open(os.path.join(d, 'article.json'), 'w'), ensure_ascii=False, indent=1)
    items.append({k: a[k] for k in ('n', 'date', 'word', 'pic', 'level', 'event')})
    json.dump(items, open(idx_p, 'w'), ensure_ascii=False, indent=1)
    print('Đã thêm', f'/articles/article-{n}', post['word'])
    # Viết lại mọi trang: thêm link sang bài mới và giữ header, footer khớp trang chủ
    rebuild()


main()
