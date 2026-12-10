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

CSS = """:root{--deep:#173a2a;--leaf:#5fb53f;--leaf2:#4a9a30;--sun:#ffd23f;--cream:#fffdf5;--ink:#1c2a1e;--muted:#4f6352;--line:#e3ead9;--coral:#e8603f}
*{box-sizing:border-box}body{margin:0;background:var(--cream);color:var(--ink);font:500 17px/1.6 Nunito,system-ui,sans-serif}
a{color:#1f6fb5}.wrap{max-width:760px;margin:0 auto;padding:0 18px}
.nav{background:#fff;border-bottom:1px solid var(--line)}.nav .wrap{display:flex;align-items:center;gap:12px;min-height:64px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--deep);font-weight:900;font-size:19px;white-space:nowrap}.brand img{width:40px;height:40px;border-radius:10px}
.nav .sp{flex:1}.nav .l{font-weight:800;color:var(--deep);text-decoration:none;white-space:nowrap}
@media(max-width:460px){.brand .bt{display:none}}
.btn{display:inline-block;background:var(--leaf);color:#fff;font-weight:900;text-decoration:none;padding:12px 22px;border-radius:999px;box-shadow:0 4px 0 var(--leaf2)}
.meta{color:var(--muted);font-size:14px;margin:22px 0 4px}h1{font-size:30px;line-height:1.2;margin:4px 0 16px;color:var(--deep)}
.vid{display:block;width:100%;max-width:420px;margin:0 auto 20px;border-radius:22px;background:#e9f7df;aspect-ratio:9/16}
.card{background:#fff;border:1px solid var(--line);border-radius:22px;padding:22px;text-align:center;margin:18px 0}
.card .pic{font-size:84px;line-height:1.1}.card .w{font-size:44px;font-weight:900;color:#1f6b14}.card .d{color:var(--muted);font-size:19px}
.say{margin-top:12px;background:#eef7ff;border:0;border-radius:999px;padding:10px 18px;font:800 16px Nunito,sans-serif;color:#1f5f8a;cursor:pointer}
.txt p{margin:0 0 12px}.quiz{background:#fff;border:1px solid var(--line);border-radius:22px;padding:20px;margin:22px 0}
.quiz h2{font-size:20px;margin:0 0 10px;color:var(--deep)}.opts{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.opts button{font-size:46px;padding:12px;border:0;border-radius:18px;background:#f3f6ee;cursor:pointer}.opts button.ok{background:#bdf0a8}.opts button.no{background:#ffd2c9}
.fb{min-height:26px;margin-top:10px;font-weight:800}.cta{text-align:center;margin:26px 0}
.pn{display:flex;justify-content:space-between;gap:10px;margin:26px 0 40px;font-weight:800}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px;margin:18px 0 40px}
.it{background:#fff;border:1px solid var(--line);border-radius:18px;overflow:hidden;text-decoration:none;color:var(--ink)}
.it img{width:100%;display:block;aspect-ratio:1}.it div{padding:10px 12px}.it b{display:block;font-size:17px;color:var(--deep)}.it small{color:var(--muted)}
footer{border-top:1px solid var(--line);padding:22px 0;color:var(--muted);font-size:14px}"""

HEAD = """<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><meta name="description" content="{desc}"><link rel="canonical" href="{url}">
<meta property="og:type" content="{ogt}"><meta property="og:url" content="{url}"><meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}"><meta property="og:image" content="{img}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/dino/icons/icon-192.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@500;800;900&display=swap" rel="stylesheet"><style>{css}</style></head><body>
<header class="nav"><div class="wrap"><a class="brand" href="/"><img src="/dino/icons/icon-192.png" alt="Đảo Khủng Long"><span class="bt">Đảo Khủng Long</span></a><span class="sp"></span>
<a class="l" href="/articles">Bài học mỗi ngày</a><a class="btn" href="{play}">Chơi</a></div></header><main class="wrap">"""
FOOT = """</main><footer><div class="wrap">© Đảo Khủng Long · <a href="/">Trang chủ</a> · <a href="/articles">Bài học mỗi ngày</a> · <a href="/dino/">Vào game</a><br>
Bài được tạo tự động mỗi ngày từ kho từ vựng của game. Cambridge, Starters, Movers và Flyers là tên các kỳ thi của Cambridge English; trang này không liên kết với Cambridge.</div></footer></body></html>"""


def vi_date(d):
    import datetime as dt
    x = dt.date.fromisoformat(d)
    return f'{DOW[x.weekday()]}, {x.day}/{x.month}/{x.year}'


def body_text(caption):
    """Lời đăng mạng xã hội -> đoạn văn cho trang (bỏ link và hashtag)."""
    out = []
    for para in caption.split('\n\n'):
        p = para.strip()
        if not p or p.startswith('#') or 'kids.tway.dev' in p:
            continue
        out.append('<p>' + '<br>'.join(E(x) for x in p.split('\n')) + '</p>')
    return '\n'.join(out)


def page(a, prev, nxt):
    title = f"{a['tag']}: {a['word']} {a['pic']}"
    url = f"{SITE}/articles/article-{a['n']}"
    desc = f"{a['word']}: {a['desc']} Bài học tiếng Anh ngắn cho bé cùng Mầm, kèm video, tiếng đọc và câu đố."
    opts = ''.join(f'<button type="button" data-ok="{1 if o == a["pic"] else 0}" aria-label="Chọn {E(o)}">{E(o)}</button>' for o in a['quiz'])
    pn = (f'<a href="/articles/article-{prev}">← Bài trước</a>' if prev else '<span></span>') + (f'<a href="/articles/article-{nxt}">Bài sau →</a>' if nxt else '<span></span>')
    base = f"/articles/article-{a['n']}/"  # đường dẫn tuyệt đối: trang được phục vụ ở /articles/article-N (không có / cuối)
    vid = (f'<video class="vid" controls playsinline preload="metadata" poster="{base}story.jpg" src="{base}video.mp4"></video>') if a.get('video') else ''
    au = f'<audio id="au" src="{base}audio.mp3" preload="none"></audio><button class="say" type="button" onclick="document.getElementById(\'au\').play()">🔊 Nghe Mầm đọc</button>' if a.get('audio') else ''
    return (HEAD.format(title=E(title + ' · Đảo Khủng Long'), desc=E(desc), url=url, ogt='article', img=f'{url}/image.jpg', css=CSS, play=PLAY) + f"""
<p class="meta">Bài #{a['n']} · {E(vi_date(a['date']))} · {E(a['levelName'])}</p>
<h1>{E(title)}</h1>
{vid}
<div class="card"><div class="pic">{E(a['pic'])}</div><div class="w">{E(a['word'])}</div><div class="d">{E(a['desc'])}</div>{au}</div>
<div class="txt">{body_text(a['caption'])}</div>
<div class="quiz"><h2>Đố bé: “{E(a['word'])}” là hình nào?</h2><div class="opts" id="opts">{opts}</div><div class="fb" id="fb" aria-live="polite"></div></div>
<div class="cta"><a class="btn" href="{PLAY}">🎮 Chơi cùng Mầm trên Đảo Khủng Long</a></div>
<nav class="pn">{pn}</nav>
<script>document.getElementById('opts').addEventListener('click',e=>{{const b=e.target.closest('button');if(!b)return;const ok=b.dataset.ok==='1';b.classList.add(ok?'ok':'no');
document.getElementById('fb').textContent=ok?'Giỏi quá! Đúng rồi 🎉':'Chưa đúng, bé thử lại nhé!'}});</script>""" + FOOT)


def listing(items):
    cards = ''.join(f'<a class="it" href="/articles/article-{a["n"]}"><img src="/articles/article-{a["n"]}/image.jpg" alt="{E(a["word"])}" loading="lazy">'
                    f'<div><b>{E(a["word"])} {E(a["pic"])}</b><small>Bài #{a["n"]} · {E(vi_date(a["date"]))}</small></div></a>' for a in reversed(items))
    latest = items[-1] if items else None
    img = f'{SITE}/articles/article-{latest["n"]}/image.jpg' if latest else f'{SITE}/dino/icons/icon-512.png'
    return (HEAD.format(title='Bài học mỗi ngày cùng Mầm · Đảo Khủng Long', desc='Mỗi ngày một từ tiếng Anh cho bé: video, tiếng đọc và câu đố cùng Mầm, tạo từ kho từ vựng Cambridge Starters, Movers, Flyers của Đảo Khủng Long.',
                        url=f'{SITE}/articles', ogt='website', img=img, css=CSS, play=PLAY) +
            f'<h1 style="margin-top:24px">Bài học mỗi ngày cùng Mầm</h1><p>Mỗi ngày một từ tiếng Anh ngắn gọn: video, tiếng Mầm đọc và câu đố nhỏ để bố mẹ học cùng bé.</p><div class="grid">{cards}</div>' + FOOT)


def rebuild():
    """Viết lại mọi trang từ article.json (khi đổi khuôn trang)."""
    items = json.load(open(os.path.join(ART, 'index.json')))
    for i, x in enumerate(items):
        ax = json.load(open(os.path.join(ART, f'article-{x["n"]}', 'article.json')))
        prev = items[i - 1]['n'] if i > 0 else None
        nxt = items[i + 1]['n'] if i + 1 < len(items) else None
        open(os.path.join(ART, f'article-{x["n"]}', 'index.html'), 'w').write(page(ax, prev, nxt))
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
    # Viết lại trang của bài mới và bài liền trước (để có link "Bài sau")
    for x in items[-2:]:
        ax = json.load(open(os.path.join(ART, f'article-{x["n"]}', 'article.json')))
        i = [y['n'] for y in items].index(x['n'])
        prev = items[i - 1]['n'] if i > 0 else None
        nxt = items[i + 1]['n'] if i + 1 < len(items) else None
        open(os.path.join(ART, f'article-{x["n"]}', 'index.html'), 'w').write(page(ax, prev, nxt))
    open(os.path.join(ART, 'index.html'), 'w').write(listing(items))
    print('Đã thêm', f'/articles/article-{n}', post['word'])


main()
