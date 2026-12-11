"""Đưa bài vừa tạo (out/<ngày>/word) lên trang: articles/<slug>/ (vd /articles/shampoo-la-gi),
cập nhật trang danh sách /articles, sitemap.xml và chuyển hướng 301 cho đường dẫn cũ (vercel.json).
Mỗi ngày chỉ một bài: nếu ngày đó đã có bài thì bỏ qua.
Chạy:  python3 tools/social/build_article.py out/2026-12-10/word"""
import html, json, os, re, shutil, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
ART = os.path.join(REPO, 'articles')
SITE = 'https://kids.tway.dev'
PLAY = '/dino/?src=article'
DOW = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật']
E = html.escape
DUR = 'PT16S'  # độ dài video


def slugify(t):
    """Bỏ dấu tiếng Việt, chữ thường, nối bằng gạch ngang."""
    t = unicodedata.normalize('NFD', t.replace('đ', 'd').replace('Đ', 'D'))
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


NGHIA = json.load(open(os.path.join(HERE, 'nghia.json'), encoding='utf-8'))


def vi(a):
    return a.get('vi') or NGHIA.get(a['word'].lower(), '')


def cap(w):
    return w[:1].upper() + w[1:]


def slug_base(word):
    return slugify(word) + '-la-gi'   # khớp cách phụ huynh tìm: "shampoo là gì"


def new_slug(word, items, me=None):
    """Slug theo từ khoá tìm kiếm, không trùng: shampoo-la-gi, christmas-tree-la-gi-2 ..."""
    base = slug_base(word)
    taken = {x.get('slug') for x in items if x is not me}
    s, k = base, 2
    while s in taken:
        s, k = f'{base}-{k}', k + 1
    return s


def path(x):
    return f"/articles/{x['slug']}"


def fname(x, kind):
    """Tên file media theo slug (tốt cho tìm kiếm hình ảnh, video)."""
    vv = int(x.get('vv') or 1)  # phiên bản video: quay lại thì đổi tên file (file cũ trên R2 được lưu đệm lâu)
    return {'image': x['slug'] + '.jpg', 'story': x['slug'] + '-doc.jpg', 'og': x['slug'] + '-og.jpg', 'audio': x['slug'] + '.mp3',
            'video': x['slug'] + (f'-v{vv}' if vv > 1 else '') + '.mp4'}[kind]


MEDIA = os.environ.get('MEDIA_BASE', 'https://dino-media.tway.dev')  # ảnh, tiếng, video nằm trên R2 (bucket dino-social)


def mkey(x, kind):
    """Khoá của file trên R2 (và vị trí tạm trong thư mục bài trước khi đẩy lên)."""
    return f"articles/{x['slug']}/{fname(x, kind)}"


def murl(x, kind):
    return f"{MEDIA}/{mkey(x, kind)}"

# Khung trang lấy nguyên từ trang chủ (index.html): CSS, header, footer. Bài chỉ thay phần nội dung.
def shell():
    h = open(os.path.join(REPO, 'index.html'), encoding='utf-8').read()
    # Lấy khối <style> chứa CSS chính của trang (có :root), không phải khối @font-face nằm trước nó.
    import re as _re
    blocks = _re.findall(r'<style>(.*?)</style>', h, _re.S)
    css = next(b for b in blocks if ':root{' in b)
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
.wsec{padding:40px 0!important}
.wgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:stretch}
.word,.qz{background:#fff;border:2px solid var(--line);border-radius:22px;padding:20px 22px}
.word h2,.qz h2{font-size:15px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;color:var(--leaf2);margin-bottom:12px}
.wrow{display:flex;align-items:center;gap:16px}
.word .pic{flex:none;width:84px;height:84px;border-radius:22px;background:#e9f7df;display:grid;place-items:center;font-size:50px;line-height:1}
.word b{display:block;font-size:34px;font-weight:900;color:#1f6b14;line-height:1.05}
.word .vi{display:inline-block;margin-top:6px;background:var(--sun);color:#3a2a00;font-weight:900;font-size:17px;border-radius:999px;padding:1px 12px}
.word .ex{margin-top:14px;padding-top:12px;border-top:1px dashed var(--line);color:var(--muted);font-size:17px}.word .ex small{display:block;font-size:13px;margin-top:2px}
.qopts{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.qopts button{font-size:38px;line-height:1;padding:12px 0;border:2px solid var(--line);border-radius:16px;background:#f7faf2;cursor:pointer;box-shadow:0 3px 0 #dfe8d5;transition:transform .1s}
.qopts button:active{transform:translateY(2px)}.qopts button.ok{background:#bdf0a8;border-color:#79c35a}.qopts button.no{background:#ffd2c9;border-color:#e58d7c}
.qfb{min-height:0;margin-top:8px;font-weight:900;color:var(--deep);font-size:15px}.qfb:empty{margin:0}
.qz .share{margin-top:14px;padding-top:12px;border-top:1px dashed var(--line);gap:6px}.qz .share a,.qz .share button{min-height:36px;padding:0 11px;font-size:13.5px}.qz .share>span{font-size:13.5px;flex-basis:100%}
@media(max-width:820px){.wgrid{grid-template-columns:1fr}}
.agrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}
.agrid .ch{text-decoration:none}.agrid .ch img{aspect-ratio:1}
.pn{display:flex;justify-content:space-between;gap:12px;margin-top:26px;font-weight:900}.pn a{color:var(--leaf2);text-decoration:none}
.share{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:18px}.share>span{font-weight:900;font-size:14.5px;color:var(--muted);margin-right:4px}
.share a,.share button{display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:0 14px;border-radius:12px;border:0;font:inherit;font-weight:900;font-size:14.5px;text-decoration:none;cursor:pointer;color:#fff;box-shadow:0 3px 0 rgba(0,0,0,.15)}
.share svg{width:18px;height:18px}.share .tt{background:#111}.share .fb{background:#1877f2}.share .ms{background:#0084ff}.share .zl{background:#0068ff}.share .cp{background:#fff;color:var(--deep);border:2px solid var(--line);box-shadow:0 3px 0 #dfe8d5}.share .nt{background:var(--deep)}
.share .ms,.share .nt{display:none}.can-share .share .nt{display:inline-flex}.is-mobile .share .ms{display:inline-flex}
.share i{font-style:normal}.share .z{font-size:15px;font-weight:900}
.share.mini{gap:8px;margin-top:16px}.share.mini>span{font-size:14px;margin-right:2px}
.share.mini a,.share.mini button{width:40px;height:40px;min-height:40px;padding:0;justify-content:center;border-radius:50%}.share.mini i{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
button.btn{font-family:inherit}
.faq-s{padding:34px 0!important}.faq-s .head{margin-bottom:14px}.faq-s h2{font-size:clamp(22px,2.6vw,28px)}.faq-s .faq{grid-template-columns:1fr;max-width:860px!important}
/* Bài học: gọn trong một màn hình */
.ahero.art{padding:26px 0 30px!important}
.ahero.art .wrap{grid-template-columns:minmax(0,1fr) 280px;gap:44px;align-items:center}
.ahero.art .crumb{margin-bottom:8px;font-size:14px;display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px}
.lvp{background:var(--sun);color:#3a2a00;border-radius:999px;padding:1px 10px;font-size:12.5px;font-weight:900}
.ahero.art h1{font-size:clamp(36px,4.4vw,52px);margin:0 0 10px}
.ahero.art .lead{font-size:18px;margin-bottom:18px;max-width:620px}
.ahero.art .cta{gap:12px}
.lesson{margin-top:22px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);background:#fff;border:2px solid var(--line);border-radius:24px;overflow:hidden}
.lesson>div{padding:18px 22px}.lesson .qz{border:0;border-left:2px dashed var(--line);border-radius:0;max-width:none;margin:0}
.lesson .word{border:0;border-radius:0;display:block}
.lesson h2{font-size:13px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;color:var(--leaf2);margin-bottom:12px}
.lesson .ex{margin-top:12px;color:var(--muted);font-size:16px;font-style:italic;border:0;padding:0}
.lesson .qopts button{font-size:34px;padding:10px 0}.lesson .qfb{margin-top:14px;font-size:15.5px}.lesson .qh{color:var(--muted);font-weight:700}
.ahero.art .foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-top:16px}
.ahero.art .foot .share{margin:0}.ahero.art .pn{margin:0;gap:18px;font-size:15px}
.ahero.art .vphone{width:280px;border-width:9px;border-radius:32px}
@media(max-width:860px){.ahero.art .wrap{grid-template-columns:1fr;gap:18px}.ahero.art .vid{order:-1}.ahero.art .vphone{width:min(220px,60%)}.lesson{grid-template-columns:1fr}.lesson .qz{border-left:0;border-top:2px dashed var(--line)}}
.shareNote{min-height:20px;margin-top:6px;font-size:14px;font-weight:800;color:var(--leaf2)}
@media(max-width:860px){.ahero{padding:16px 0 28px!important}.ahero .wrap{grid-template-columns:1fr;gap:22px}.ahero .vid{order:-1}.ahero .cta .btn{flex:1 1 200px}}
@media(max-width:560px){.qopts button{font-size:32px;padding:10px 0}.word b{font-size:30px}}"""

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
<meta property="og:description" content="{E(desc)}"><meta property="og:image" content="{img}"><meta property="og:locale" content="vi_VN"><meta property="og:site_name" content="Đảo Khủng Long">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#173a2a">
<link rel="icon" type="image/png" sizes="32x32" href="/dino/icons/favicon-32.png"><link rel="apple-touch-icon" href="/dino/icons/apple-touch-icon.png">
<link rel="preload" href="/fonts/nunito-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin><style>@font-face{{font-family:'Nunito';font-style:normal;font-display:swap;font-weight:600;src:url(/fonts/nunito-vietnamese-600-normal.woff2) format('woff2');unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}}@font-face{{font-family:'Nunito';font-style:normal;font-display:swap;font-weight:600;src:url(/fonts/nunito-latin-600-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}}@font-face{{font-family:'Nunito';font-style:normal;font-display:swap;font-weight:700;src:url(/fonts/nunito-vietnamese-700-normal.woff2) format('woff2');unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}}@font-face{{font-family:'Nunito';font-style:normal;font-display:swap;font-weight:700;src:url(/fonts/nunito-latin-700-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}}@font-face{{font-family:'Nunito';font-style:normal;font-display:swap;font-weight:800;src:url(/fonts/nunito-vietnamese-800-normal.woff2) format('woff2');unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}}@font-face{{font-family:'Nunito';font-style:normal;font-display:swap;font-weight:800;src:url(/fonts/nunito-latin-800-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}}@font-face{{font-family:'Nunito';font-style:normal;font-display:swap;font-weight:900;src:url(/fonts/nunito-vietnamese-900-normal.woff2) format('woff2');unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}}@font-face{{font-family:'Nunito';font-style:normal;font-display:swap;font-weight:900;src:url(/fonts/nunito-latin-900-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}}</style>{extra}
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
    return ''.join(f'<a class="ch" href="{path(x)}"><img src="{murl(x, "image")}" alt="{E(cap(x["word"]))} là gì – thẻ từ tiếng Anh cho bé" loading="lazy" width="540" height="540">'
                   f'<div><small>Bài #{x["n"]} · {E(vi_date(x["date"]))}</small><b>{E(cap(x["word"]))} là gì? {E(x["pic"])}</b>'
                   f'<span>{E(vi(x))}</span></div></a>' for x in items)


def iso(d):
    return d + 'T05:00:00+07:00'


def ld(obj):
    return '\n<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False).replace('</', '<\\/') + '</script>'


FB_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v8h4v-8h3l1-4h-4V8z" fill="currentColor"/></svg>'
MS_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C7 3 3 6.7 3 11.3c0 2.6 1.3 4.9 3.3 6.4V21l3-1.7c.9.3 1.8.4 2.7.4 5 0 9-3.7 9-8.4S17 3 12 3zm1 11.2-2.3-2.4-4.4 2.4 4.9-5.1 2.3 2.4 4.3-2.4z" fill="currentColor"/></svg>'
LINK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'
SHARE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.6" fill="currentColor"/><circle cx="6" cy="12" r="2.6" fill="currentColor"/><circle cx="18" cy="19" r="2.6" fill="currentColor"/><path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3" stroke="currentColor" stroke-width="2"/></svg>'


TT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3v11.2a3.3 3.3 0 1 1-3.3-3.3c.3 0 .6 0 .9.1V7.6a6.7 6.7 0 1 0 5.8 6.6V8.6a7.5 7.5 0 0 0 3.6 1V6.2A4.2 4.2 0 0 1 17.6 3z" fill="currentColor"/></svg>'


def share_bar(url, text, label='Chia sẻ cho bạn bè:', mini=False, video=None):
    """Nút chia sẻ: TikTok (gửi video bài học), Facebook, Zalo, chép link."""
    from urllib.parse import quote
    u = quote(url, safe='')
    tt = (f'<button class="tt" type="button" data-tiktok="{E(video)}" aria-label="Chia sẻ video lên TikTok" title="TikTok">{TT_SVG}<i>TikTok</i></button>') if video else ''
    return (f'<div class="share{" mini" if mini else ""}" data-url="{E(url)}" data-text="{E(text)}"><span>{E(label)}</span>' + tt +
            f'<a class="fb" href="https://www.facebook.com/sharer/sharer.php?u={u}" target="_blank" rel="noopener" aria-label="Chia sẻ lên Facebook" title="Facebook">{FB_SVG}<i>Facebook</i></a>'
            f'<button class="zl" type="button" data-zalo aria-label="Gửi qua Zalo" title="Zalo"><b class="z">Z</b><i>Zalo</i></button>'
            f'<button class="cp" type="button" data-copy aria-label="Chép đường dẫn" title="Chép link">{LINK_SVG}<i>Chép link</i></button></div>'
            '<div class="shareNote" aria-live="polite"></div>')


SHARE_JS = """<script>
(()=>{
const note=(b,t)=>{const n=b.closest('.share').nextElementSibling;if(n){n.textContent=t;clearTimeout(n._t);n._t=setTimeout(()=>n.textContent='',5000)}};
const copy=async(b,u,msg)=>{try{await navigator.clipboard.writeText(u)}catch(e){const i=document.createElement('textarea');i.value=u;document.body.appendChild(i);i.select();try{document.execCommand('copy')}catch(_){}i.remove()}if(msg)note(b,msg)};
document.addEventListener('click',async e=>{const b=e.target.closest('.share button');if(!b)return;const S=b.closest('.share'),u=S.dataset.url,t=S.dataset.text;
  if(b.hasAttribute('data-copy'))return copy(b,u,'Đã chép link bài học ✓');
  if(b.hasAttribute('data-zalo')){if(navigator.share){try{await navigator.share({title:document.title,text:t,url:u})}catch(_){}return}
    await copy(b,u,'Đã chép link, mở Zalo và dán vào cuộc trò chuyện nhé');window.open('https://chat.zalo.me/','_blank','noopener');return}
  if(b.hasAttribute('data-tiktok')){
    // TikTok không nhận link: gửi file video bài học (điện thoại), hoặc tải video về để đăng
    const src=b.dataset.tiktok,name=src.split('/').pop();b.disabled=true;note(b,'Đang chuẩn bị video…');
    try{const blob=await (await fetch(src)).blob(),f=new File([blob],name,{type:'video/mp4'});await copy(b,u);
      if(navigator.canShare&&navigator.canShare({files:[f]})){note(b,'Chọn TikTok để đăng. Link bài học đã được chép, dán vào phần mô tả nhé!');await navigator.share({files:[f],text:t+' '+u})}
      else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();
        note(b,'Đã tải video về máy và chép link. Mở TikTok, đăng video rồi dán link vào mô tả nhé!')}}
    catch(_){note(b,'Chưa tải được video, bé thử lại sau nhé')}b.disabled=false}});
})();
</script>"""


def faq_items(a, V, LVN):
    """Hỏi đáp ngắn, trả lời thẳng: dễ cho Google và các trợ lý AI trích dẫn."""
    W = a['word']
    lvl = {'xmas': 'Đây là từ chủ đề Giáng sinh, hợp với bé từ 5 tuổi.', 'tet': 'Đây là từ chủ đề Tết, hợp với bé từ 5 tuổi.'}.get(
        a.get('event') or '', f'Đây là từ vựng cấp {LVN} trong bộ thi Cambridge cho trẻ em (Starters, Movers, Flyers).')
    return [
        (f'{cap(W)} là gì?', (f'{cap(W)} là từ tiếng Anh, nghĩa là “{V}”. ' if V else f'{cap(W)} là một từ tiếng Anh. ') + f'Câu gợi ý tiếng Anh: “{a["desc"]}”'),
        (f'Từ “{W}” thuộc trình độ nào?', lvl),
        (f'Bé học từ “{W}” thế nào cho nhớ lâu?', f'Cho bé xem video 16 giây, nghe Mầm đọc “{W}” rồi nhắc lại 3 lần, làm câu đố chọn hình, sau đó chơi Đảo Khủng Long (miễn phí, không quảng cáo) để gặp lại từ này trong game.'),
    ]


def page(a, items):
    css, header, footer = shell()
    i = [y['n'] for y in items].index(a['n'])
    prev = items[i - 1] if i > 0 else None
    nxt = items[i + 1] if i + 1 < len(items) else None
    url = SITE + path(a)
    W, Ei, LVN = a['word'], a['pic'], a['levelName']
    V = vi(a)
    title = f'{cap(W)} là gì? Nghĩa tiếng Việt và cách đọc cho bé'  # ≤ 60 ký tự; tên trang nằm ở og:site_name
    desc = (f'{cap(W)} là gì? {cap(W)} nghĩa là {V}. ' if V else f'{cap(W)} là gì? ') + f'Bé học từ tiếng Anh “{W}” cùng Mầm: video 16 giây, phát âm chuẩn và câu đố hình.'
    if len(desc) > 158:
        desc = desc[:155].rsplit(' ', 1)[0] + '…'
    lead_t = EV_LEAD.get(a.get('event') or '') or LEADS[int(a['n']) % len(LEADS)]
    lead = E(lead_t.replace('{W}', W).replace('{E}', Ei))
    if V:  # câu ngắn: trả lời ngay câu hỏi rồi mời học
        ev = {'xmas': 'Từ Giáng sinh hôm nay của Mầm. ', 'tet': 'Từ Tết hôm nay của Mầm. '}.get(a.get('event') or '', '')
        lead = E(f'“{W}” nghĩa là {V}. {ev}Xem video 16 giây, nghe Mầm đọc rồi cùng bé giải câu đố bên dưới.')
    img, story = murl(a, 'image'), murl(a, 'story')
    ogi = murl(a, 'og') if a.get('og') else img
    say = (f'<audio id="au" src="{murl(a, "audio")}" preload="none"></audio>'
           f'<button class="btn ghost" type="button" data-say>{SPK_SVG}Nghe Mầm đọc</button>') if a.get('audio') else ''
    vid = (f'<div class="vid"><div class="vphone"><video controls playsinline preload="metadata" poster="{murl(a, "story")}" src="{murl(a, "video")}" '
           f'aria-label="Video học từ tiếng Anh {E(W)} cho bé"></video></div></div>') if a.get('video') else \
        f'<div class="vid"><img src="{murl(a, "image")}" alt="Thẻ từ tiếng Anh {E(W)} cho bé" style="border-radius:28px;border:5px solid #fff;box-shadow:0 22px 50px rgba(23,58,42,.2)"></div>'
    opts = ''.join(f'<button type="button" data-ok="{1 if o == Ei else 0}" aria-label="Chọn hình {E(o)}">{E(o)}</button>' for o in a['quiz'])
    others = [x for x in reversed(items) if x['n'] != a['n']][:6]
    more = (f"""<section class="alt" aria-labelledby="h-more"><div class="wrap"><div class="head"><h2 id="h-more">Các bài trước</h2><p>Mỗi ngày một từ mới. <a href="/articles" style="color:var(--leaf2);font-weight:900;text-decoration:none">Xem tất cả →</a></p></div>
<div class="agrid">{card_list(others)}</div></div></section>""") if others else ''
    pn = (f'<a href="{path(prev)}" rel="prev">← {E(prev["word"])}</a>' if prev else '<span></span>') + (f'<a href="{path(nxt)}" rel="next">{E(nxt["word"])} →</a>' if nxt else '<span></span>')
    org = {'@type': 'Organization', 'name': 'Đảo Khủng Long', 'url': SITE + '/', 'logo': SITE + '/dino/icons/icon-512.png'}
    data = [{'@context': 'https://schema.org', '@type': 'Article', 'headline': f'{cap(W)} là gì?', 'description': desc, 'image': [ogi, img],
             'datePublished': iso(a['date']), 'dateModified': iso(a['date']), 'inLanguage': 'vi', 'author': org, 'publisher': org,
             'mainEntityOfPage': url, 'about': {'@type': 'DefinedTerm', 'name': W, 'description': (V + ' – ' if V else '') + a['desc'], 'inDefinedTermSet': 'Cambridge ' + LVN},
             'educationalLevel': LVN, 'learningResourceType': 'Bài học từ vựng'},
            {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
                {'@type': 'ListItem', 'position': 1, 'name': 'Trang chủ', 'item': SITE + '/'},
                {'@type': 'ListItem', 'position': 2, 'name': 'Bài học mỗi ngày', 'item': SITE + '/articles'},
                {'@type': 'ListItem', 'position': 3, 'name': f'{cap(W)} là gì?', 'item': url}]}]
    faq = faq_items(a, V, LVN)
    data.append({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
        {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': ans}} for q, ans in faq]})
    if a.get('video'):
        data.append({'@context': 'https://schema.org', '@type': 'VideoObject', 'name': f'{cap(W)} là gì? Học từ tiếng Anh “{W}” cùng Mầm', 'description': desc,
                     'thumbnailUrl': [story, img], 'uploadDate': iso(a['date']), 'duration': DUR, 'contentUrl': murl(a, 'video'), 'inLanguage': 'vi'})
    ow, oh = ('1200', '630') if a.get('og') else ('1080', '1080')
    extra = (f'\n<meta property="og:image:width" content="{ow}"><meta property="og:image:height" content="{oh}">'
             f'<meta property="og:image:alt" content="{E(cap(W))} là gì? {E(V)}">'
             f'<meta property="article:published_time" content="{iso(a["date"])}">'
             + (f'<meta property="og:video" content="{murl(a, "video")}"><meta property="og:video:type" content="video/mp4">' if a.get('video') else '')
             + ''.join(ld(x) for x in data))
    share = share_bar(url, f'{cap(W)} là gì? Bé nhà mình học từ “{W}” {Ei} cùng Mầm: video, phát âm và câu đố. Cho bé thử nhé!', 'Chia sẻ:', mini=True, video=('/media/' + mkey(a, 'video')) if a.get('video') else None)
    share_q = share_bar(url, f'Đố bé: “{W}” là hình nào? Vào làm câu đố cùng Mầm nhé!', 'Gửi câu đố cho bạn của bé:')
    body = f"""{header}

<main id="main">
<section class="ahero art" aria-labelledby="h1">
  <div class="wrap">
    <div class="box">
      <nav class="crumb" aria-label="Đường dẫn"><a href="/">Trang chủ</a> › <a href="/articles">Bài học mỗi ngày</a> › <time datetime="{a['date']}">{E(vi_date(a['date']))}</time> <span class="lvp">{E(LVN)}</span></nav>
      <h1 id="h1"><span>{E(cap(W))}</span> là gì?</h1>
      <p class="lead">{lead}</p>
      <div class="cta">{say}<a class="btn go" href="{PLAY}">{PLAY_SVG}Chơi cùng Mầm</a></div>
      <div class="lesson">
        <div class="word">
          <h2 id="h-word">Nghĩa tiếng Việt</h2>
          <div class="wrow"><div class="pic" aria-hidden="true">{E(Ei)}</div>
            <div><b lang="en">{E(W)}</b>{f'<span class="vi">{E(V)}</span>' if V else ''}</div></div>
          <p class="ex" lang="en">“{E(a['desc'])}”</p>
        </div>
        <div class="qz">
          <h2 id="h-quiz">Đố bé: hình nào là “{E(W)}”?</h2>
          <div class="qopts" id="opts">{opts}</div><div class="qfb" id="fb" aria-live="polite"><span class="qh">Bé tự chọn nhé, bố mẹ đừng nhắc!</span></div>
        </div>
      </div>
      <div class="foot">{share}<nav class="pn" aria-label="Chuyển bài">{pn}</nav></div>
    </div>
    {vid}
  </div>
</section>
<section class="faq-s" aria-labelledby="h-faq">
  <div class="wrap">
    <div class="head"><h2 id="h-faq">Hỏi nhanh về từ “{E(W)}”</h2></div>
    <div class="faq">{''.join(f'<details{" open" if k == 0 else ""}><summary>{E(q)}</summary><p>{E(ans)}</p></details>' for k, (q, ans) in enumerate(faq))}</div>
  </div>
</section>
{more}
{final_cta()}
</main>

{footer}
<script>
document.getElementById('opts').addEventListener('click',e=>{{const b=e.target.closest('button');if(!b)return;const ok=b.dataset.ok==='1';
  b.classList.add(ok?'ok':'no');document.getElementById('fb').textContent=ok?'Giỏi quá! Đúng rồi 🎉':'Chưa đúng, bé thử lại nhé!'}});
const sb=document.querySelector('[data-say]');if(sb)sb.addEventListener('click',()=>{{const a=document.getElementById('au');a.currentTime=0;a.play().catch(()=>{{}})}});
</script>
{SHARE_JS}
</body>
</html>"""
    return head(title, desc, url, ogi, 'article', css, extra) + body


def listing(items):
    css, header, footer = shell()
    latest = items[-1] if items else None
    img = murl(latest, 'image') if latest else f'{SITE}/assets/og2.jpg'
    # Nút chia sẻ giống trang chi tiết: TikTok gửi video của bài mới nhất có video
    vid = None
    for x in reversed(items):
        try:
            if json.load(open(os.path.join(ART, x['slug'], 'article.json'))).get('video'):
                vid = '/media/' + mkey(x, 'video')
                break
        except OSError:
            pass
    desc = 'Mỗi ngày một từ tiếng Anh cho bé: video, phát âm chuẩn và câu đố hình, theo từ vựng Cambridge Starters, Movers, Flyers.'
    data = {'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': 'Bài học tiếng Anh mỗi ngày cho bé', 'url': SITE + '/articles', 'inLanguage': 'vi',
            'mainEntity': {'@type': 'ItemList', 'itemListElement': [{'@type': 'ListItem', 'position': k + 1, 'url': SITE + path(x), 'name': f'{cap(x["word"])} là gì?'}
                                                                  for k, x in enumerate(reversed(items))]}}
    body = f"""{header}

<main id="main">
<section class="ahero" aria-labelledby="h1">
  <div class="wrap" style="grid-template-columns:1fr">
    <div class="box">
      <span class="tag"><b>Mỗi ngày</b>Bài mới lúc 5 giờ sáng</span>
      <h1 id="h1">Bài học tiếng Anh mỗi ngày <span>cùng Mầm</span></h1>
      <p class="lead" style="max-width:720px">Mỗi ngày một từ tiếng Anh cho bé: video 16 giây, tiếng Mầm đọc và câu đố hình. Ba phút để bố mẹ học cùng con.</p>
      {share_bar(SITE + '/articles', 'Mỗi ngày một từ tiếng Anh cho bé cùng Mầm: video, phát âm và câu đố. Miễn phí!', 'Chia sẻ:', mini=True, video=vid)}
    </div>
  </div>
</section>
<section aria-label="Danh sách bài học" style="padding-top:12px">
  <div class="wrap"><div class="agrid">{card_list(list(reversed(items)))}</div></div>
</section>
{final_cta()}
</main>

{footer}
{SHARE_JS}
</body>
</html>"""
    return head('Bài học tiếng Anh mỗi ngày cho bé cùng Mầm | Đảo Khủng Long', desc, f'{SITE}/articles', img, 'website', css, ld(data)) + body


RANK_CSS = """/* ===== Bảng xếp hạng: cùng kiểu với trang Bài học ===== */
.rk-hero .wrap{grid-template-columns:minmax(0,1fr) minmax(0,440px)!important;gap:36px!important}
.rk-hero h1{margin:14px 0 10px;font-size:clamp(32px,4.2vw,50px)}.rk-hero .lead{font-size:18px;margin-bottom:18px;max-width:560px}.rk-hero .share{margin-top:16px}
.rk-pod{display:grid;grid-template-columns:1fr 1.15fr 1fr;align-items:end;gap:10px}
.rk-pod>div{display:flex;flex-direction:column;align-items:center;text-align:center;min-width:0}
.rk-pod .dzL{width:120px;height:90px;max-width:100%;background:url(/assets/dino-sprite.webp?v={sprite_v}) no-repeat;background-size:{sprite_w2}px {sprite_h2}px;animation:rkbob 2.4s ease-in-out infinite;transform-origin:50% 100%}
.rk-pod .p1 .dzL{transform:scale(1.15);animation-name:rkbob1}
.rk-pod .nm{font-weight:900;color:var(--deep);font-size:16px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:6px}
.rk-pod .v{font-weight:900;color:var(--leaf2);font-size:14px;min-height:20px}
.rk-pod .blk{width:100%;margin-top:6px;border-radius:16px 16px 6px 6px;display:grid;place-items:center;font-size:28px;font-weight:900;color:#fff;box-shadow:0 5px 0 rgba(0,0,0,.08)}
.rk-pod .p1 .blk{height:118px;background:linear-gradient(#ffd34d,#f2b51f)}.rk-pod .p2 .blk{height:88px;background:linear-gradient(#cfd6dc,#aeb8c1)}.rk-pod .p3 .blk{height:66px;background:linear-gradient(#f0b48a,#d98a58)}
.rk-pod .emp .dzL{background:none;border:2.5px dashed #cfe3c4;border-radius:20px;animation:none;width:84px;height:70px}.rk-pod .emp .nm{color:var(--muted);font-weight:800;font-size:14px}
@keyframes rkbob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}@keyframes rkbob1{0%,100%{transform:scale(1.15) translateY(0)}50%{transform:scale(1.15) translateY(-5px)}}
.rk-main{padding:26px 0 40px!important}
.rk-grid{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:22px;align-items:start}
.rk-panel{background:#fff;border:2px solid var(--line);border-radius:24px;padding:16px 18px}
.rk-bar{display:flex;align-items:center;gap:8px;margin:0 0 12px}
.rk-tabs{display:flex;gap:6px;flex:1;min-width:0}
.rk-tabs button{font:inherit;font-weight:800;font-size:14px;border:2px solid var(--line);background:#fff;color:var(--deep);border-radius:999px;padding:6px 12px;cursor:pointer;white-space:nowrap}
.rk-tabs button[aria-pressed=true]{background:var(--deep);border-color:var(--deep);color:#fff}
.rk-lv{font:inherit;font-weight:800;font-size:14px;border:2px solid var(--line);background:#fff;color:var(--deep);border-radius:12px;padding:6px 8px;width:auto;flex:none}
.rk-list{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.rk-list li{display:grid;grid-template-columns:28px 60px 1fr auto;align-items:center;gap:8px;background:#f9fbf5;border:2px solid #edf2e6;border-radius:16px;padding:4px 14px 4px 8px}
.rk-list li b.n{font-size:15px;color:var(--muted);text-align:center}.rk-list li .nm{font-weight:900;color:var(--deep);font-size:16px}
.rk-list li small{display:block;color:var(--muted);font-weight:700;font-size:12.5px;line-height:1.3}.rk-list li .v{font-weight:900;font-size:16px;color:var(--deep);white-space:nowrap}
.rk-list li.mine{background:#e9f7df;border-color:#bfe3a8}
.rk-list .dz{width:60px;height:45px;flex:none;background:url(/assets/dino-sprite.webp?v={sprite_v}) no-repeat;background-size:{sprite_w}px {sprite_h}px}
.rk-empty{display:block!important;border:0!important;background:none!important;color:var(--muted);font-weight:700;padding:10px 4px!important;grid-template-columns:none!important}
.rk-side{display:grid;gap:14px}
.rk-side .card{background:#fff;border:2px solid var(--line);border-radius:22px;padding:16px 18px}
.rk-side h2{font-size:13px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;color:var(--leaf2);margin:0 0 10px}
.rk-side ul{list-style:none;margin:0;padding:0;display:grid;gap:10px}.rk-side li{display:flex;gap:10px;align-items:center;font-weight:700;color:var(--deep);font-size:15px;line-height:1.35}
.rk-side li i{flex:none;width:36px;height:36px;border-radius:12px;background:#e9f7df;display:grid;place-items:center;font-style:normal;font-size:19px}
.rk-me{background:#e9f7df;border:2px solid #bfe3a8;border-radius:22px;padding:14px 18px;font-weight:800;font-size:15.5px;color:#27500a}
.rk-note{margin:12px 0 0;font-size:13px;color:var(--muted);line-height:1.45}
.rk-load{display:flex;align-items:center;gap:14px;padding:6px 4px 12px}
.rk-load img{width:60px;height:auto;animation:rkhop 1s ease-in-out infinite;transform-origin:50% 100%}.rk-load b{font-size:17px;color:var(--deep)}
.rk-load span{animation:rkdot 1.2s infinite}.rk-load span:nth-child(2){animation-delay:.2s}.rk-load span:nth-child(3){animation-delay:.4s}
@keyframes rkhop{0%,100%{transform:translateY(0) scale(1,1)}40%{transform:translateY(-12px) scale(.96,1.04)}60%{transform:translateY(0) scale(1.06,.94)}}
@keyframes rkdot{0%,100%{opacity:.2}50%{opacity:1}}
.rk-list li.sk{min-height:53px}.rk-list li.sk b.n,.rk-list li.sk i{display:block;border-radius:8px;background:linear-gradient(90deg,#eef3e6 25%,#f8fbf3 50%,#eef3e6 75%);background-size:200% 100%;animation:rksh 1.2s linear infinite}
.rk-list li.sk b.n{width:20px;height:20px;margin:auto}.rk-list li.sk span i{height:14px;width:60%;margin:3px 0}.rk-list li.sk span i+i{height:10px;width:40%}.rk-list li.sk>i{width:56px;height:16px}.rk-list li.sk>i.dz0{width:50px;height:38px;border-radius:12px;margin:auto}
@keyframes rksh{0%{background-position:200% 0}100%{background-position:-200% 0}}
@media(prefers-reduced-motion:reduce){.rk-load img,.rk-load span,.rk-list li.sk *,.rk-pod .dzL{animation:none}}
@media(max-width:860px){.rk-hero .wrap{grid-template-columns:1fr!important;gap:18px!important}.rk-hero .rk-pod{max-width:420px;width:100%;margin:0 auto}.rk-grid{grid-template-columns:1fr}.rk-main{padding-top:16px!important}}
@media(max-width:560px){.rk-hero h1{font-size:32px}.rk-hero .lead{font-size:16px;margin-bottom:12px}.rk-pod .dzL{width:96px;height:72px;background-size:{sprite_w3}px {sprite_h3}px}.rk-pod .p1 .blk{height:84px}.rk-pod .p2 .blk{height:62px}.rk-pod .p3 .blk{height:46px}.rk-pod .blk{font-size:22px}.rk-pod .nm{font-size:14.5px}.rk-panel{padding:12px 10px;border-radius:20px}.rk-list li{padding:3px 10px 3px 4px;gap:6px}}
@media(max-width:400px){.rk-tabs button{padding:6px 9px;font-size:13.5px}}"""


def sprite_meta():
    """Thứ tự loài (hàng) và số màu (cột) của assets/dino-sprite.webp, do make_dino_sprite.py ghi ra."""
    try:
        return json.load(open(os.path.join(REPO, 'assets', 'dino-sprite.json')))
    except OSError:
        return {'kinds': ['rex', 'tri', 'long', 'steg', 'anky', 'raptor', 'spino', 'pachy', 'para', 'ptero'], 'cols': 10, 'w': 120, 'h': 90}


def sprite_css(c):
    """Gắn kích thước và phiên bản (theo nội dung) của ảnh lưới khủng long vào CSS bảng xếp hạng."""
    import hashlib
    sp = sprite_meta()
    try:
        v = hashlib.md5(open(os.path.join(REPO, 'assets', 'dino-sprite.webp'), 'rb').read()).hexdigest()[:8]
    except OSError:
        v = '0'
    for k, f in (('', 60), ('2', 120), ('3', 96)):
        c = c.replace('{sprite_w' + k + '}', str(sp['cols'] * f)).replace('{sprite_h' + k + '}', str(len(sp['kinds']) * f * 3 // 4))
    return c.replace('{sprite_v}', v)


def ranking_page():
    """/xep-hang: top 50 theo sao tuần, chuỗi ngày học, số từ đã thuộc (dữ liệu từ sync.tway.dev/board)."""
    css, header, footer = shell()
    desc = 'Bảng xếp hạng tuần của Đảo Khủng Long: các bé chăm học tiếng Anh nhất theo số sao, chuỗi ngày học và số từ đã thuộc.'
    body = f"""{header}

<main id="main">
<section class="ahero rk-hero" aria-labelledby="h1">
  <div class="wrap">
    <div class="box">
      <span class="tag"><b>Tuần này</b>Tính từ thứ Hai · cập nhật liên tục</span>
      <h1 id="h1">Bảng xếp hạng <span>tuần</span></h1>
      <p class="lead">Mỗi câu trả lời đúng được 10 sao. Bé nào chăm học nhất tuần sẽ đứng đầu Đảo Khủng Long!</p>
      <div class="cta"><a class="btn go" href="{PLAY}">{PLAY_SVG}Chơi để lên hạng</a></div>
      {share_bar(SITE + '/xep-hang', 'Bảng xếp hạng tuần của Đảo Khủng Long: bé nhà mình đứng thứ mấy? Chơi miễn phí!', 'Chia sẻ:', mini=True)}
    </div>
    <div class="rk-pod" id="rkpod" aria-label="Ba bé dẫn đầu"><div class="p2 emp"><i class="dzL"></i><b class="nm">Hạng 2</b><span class="v"></span><div class="blk">2</div></div><div class="p1 emp"><i class="dzL"></i><b class="nm">Hạng 1</b><span class="v"></span><div class="blk">1</div></div><div class="p3 emp"><i class="dzL"></i><b class="nm">Hạng 3</b><span class="v"></span><div class="blk">3</div></div></div>
  </div>
</section>
<section class="rk-main" aria-label="Bảng xếp hạng đầy đủ">
  <div class="wrap rk-grid">
    <div class="rk-panel">
      <div class="rk-bar">
        <div class="rk-tabs" role="group" aria-label="Xếp theo"><button type="button" data-t="stars" aria-pressed="true">⭐ Sao</button><button type="button" data-t="streak" aria-pressed="false">🔥 Chuỗi</button><button type="button" data-t="words" aria-pressed="false">📚 Từ</button></div>
        <select class="rk-lv" id="rklv" aria-label="Cấp độ"><option value="">Mọi cấp</option><option value="starters">Starters</option><option value="movers">Movers</option><option value="flyers">Flyers</option></select>
      </div>
      <div class="rk-load" id="rkload" role="status"><img src="/dino/img/mascot.svg" alt="" width="60" height="65"><b>Mầm đang đếm sao<span>.</span><span>.</span><span>.</span></b></div>
      <ol class="rk-list" id="rk" aria-live="polite" aria-busy="true">{''.join('<li class="sk"><b class="n"></b><i class="dz0"></i><span><i></i><i></i></span><i></i></li>' for _ in range(6))}</ol>
    </div>
    <aside class="rk-side">
      <div class="rk-me" id="rkme" hidden></div>
      <div class="card">
        <h2>Lên hạng thế nào?</h2>
        <ul><li><i>⭐</i>Mỗi câu trả lời đúng được 10 sao</li><li><i>🔥</i>Ngày nào cũng chơi để giữ chuỗi</li><li><i>📚</i>Trả lời đúng một từ 2 lần là thuộc</li></ul>
        <p class="rk-note">Hiện tên bé đặt trong game, không hiện mã của bé. Sao được tính lại từ thứ Hai mỗi tuần.</p>
      </div>
    </aside>
  </div>
</section>
{final_cta()}
</main>

{footer}
<script src="/dino/epoch.js"></script>
<script>
(()=>{{const KN={json.dumps({'rex':'Bạo chúa','tri':'Ba sừng','long':'Cổ dài','steg':'Phiến lưng','anky':'Giáp chùy','raptor':'Móng vuốt','spino':'Gai buồm','pachy':'Đầu cứng','para':'Mào kèn','ptero':'Thằn lằn bay'}, ensure_ascii=False)},LN={{starters:'Starters',movers:'Movers',flyers:'Flyers'}},UN={{stars:' ★',streak:' ngày',words:' từ'}};
let D=null,T='stars',L='',ME=null;const el=document.getElementById('rk'),me=document.getElementById('rkme');
const SP={json.dumps(sprite_meta())};
// Ảnh đúng con khủng long (loài + màu) bé đã chọn, cắt từ ảnh lưới assets/dino-sprite.webp
const pos=x=>[Math.max(0,SP.kinds.indexOf(x.k)),(+x.c>=0&&+x.c<SP.cols)?+x.c:0];
const dz=x=>{{const [r,c]=pos(x);return `<i class="dz" style="background-position:${{-c*60}}px ${{-r*45}}px" title="${{esc(KN[x.k]||'')}}"></i>`}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}}[c]));
const pod=document.getElementById('rkpod');
function draw(){{if(!D)return;const ld=document.getElementById('rkload');if(ld)ld.remove();el.removeAttribute('aria-busy');const rows=(D[T]||[]).filter(x=>!L||x.lv===L);
  // Bục 3 bé đầu (khủng long lớn), danh sách từ hạng 4
  [2,1,3].forEach((r,k)=>{{const c=pod.children[k],x=rows[r-1];c.className='p'+r+(x?'':' emp');const dl=c.querySelector('.dzL');
    if(x){{const q=pos(x);dl.style.backgroundPosition=`${{q[1]*100/(SP.cols-1)}}% ${{q[0]*100/(SP.kinds.length-1)}}%`;dl.title=KN[x.k]||''}}else{{dl.style.backgroundPosition='';dl.title=''}}
    c.querySelector('.nm').textContent=x?x.a:'Còn trống';c.querySelector('.v').textContent=x?x.v.toLocaleString('vi-VN')+UN[T]:''}});
  const rest=rows.slice(3);
  el.innerHTML=rest.length?rest.map((x,i)=>`<li${{!L&&D.me&&D.me[T]===i+4?' class="mine"':''}}><b class="n">${{i+4}}</b>${{dz(x)}}<span><span class="nm">${{esc(x.a)}}</span><small>${{esc(KN[x.k]||'Khủng long')}} · ${{esc(LN[x.lv]||'')}}</small></span><span class="v">${{x.v.toLocaleString('vi-VN')}}${{UN[T]}}</span></li>`).join('')
    :`<li class="rk-empty">${{rows.length?'Mới có '+rows.length+' bé trên bục. Chơi thêm để vào bảng nhé!':'Chưa có bé nào ở đây. Vào đảo chơi để đứng đầu bảng nhé!'}}</li>`;
  const r=D.me&&D.me[T];me.hidden=!ME;if(ME)me.textContent=r?`🎉 ${{ME}} đang hạng ${{r}} tuần này`:`${{ME}} chưa có trong bảng, chơi thêm để lên hạng nhé!`}}
document.querySelectorAll('.rk-tabs button').forEach(b=>b.onclick=()=>{{T=b.dataset.t;document.querySelectorAll('.rk-tabs button').forEach(x=>x.setAttribute('aria-pressed',x===b));draw()}});
document.getElementById('rklv').onchange=e=>{{L=e.target.value;draw()}};
(async()=>{{let q='';const load=async()=>{{try{{const r=await fetch('https://sync.tway.dev/board'+q,{{cache:'no-store'}});D=await r.json();draw()}}catch(e){{if(!D){{const ld=document.getElementById('rkload');if(ld)ld.remove();el.innerHTML='<li class="rk-empty" style="display:block;border:0;background:none">Chưa tải được bảng xếp hạng, thử lại sau nhé.</li>'}}}}}};
  try{{const k=JSON.parse(localStorage.getItem('dinoKids')||'[]')[0];if(k&&k.code&&crypto.subtle){{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('board|'+String(k.code).toUpperCase()));
  q='?me='+[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,24);ME=k.name||'bé'}}}}catch(e){{}}
  await load();
  // Bé đã chơi trên máy này: gửi hồ sơ (đã lưu sẵn trong máy) nếu mới hơn bản trên máy chủ, rồi tải lại bảng
  try{{const K=JSON.parse(localStorage.getItem('dinoKids')||'[]');let sent=0;for(const k of K.slice(0,4)){{const d=localStorage.getItem('dinoProf:'+k.code);if(!d)continue;const U='https://sync.tway.dev/player/'+encodeURIComponent(k.code);
    try{{const sv=await (await fetch(U,{{cache:'no-store'}})).json();if(sv&&sv.t>=JSON.parse(d).t)continue}}catch(e){{}}sent++;fetch(U,{{method:'PUT',headers:{{'content-type':'application/json'}},body:d}}).catch(()=>{{}})}}
    if(sent){{await new Promise(r=>setTimeout(r,2000));await load()}}}}catch(e){{}}}})()}})();
</script>
</body>
</html>"""
    data = {'@context': 'https://schema.org', '@type': 'WebPage', 'name': 'Bảng xếp hạng Đảo Khủng Long', 'url': SITE + '/xep-hang', 'inLanguage': 'vi'}
    html_ = head('Bảng xếp hạng tuần | Đảo Khủng Long', desc, SITE + '/xep-hang', SITE + '/assets/og2.jpg', 'website', css, ld(data)).replace('</style>', sprite_css(RANK_CSS) + '</style>', 1) + body
    open(os.path.join(REPO, 'xep-hang.html'), 'w').write(html_)


STATIC = [('/', 'weekly', '1.0'), ('/dino/', 'weekly', '0.9'), ('/dino/words', 'weekly', '0.7'), ('/dino/progress', 'monthly', '0.4'), ('/articles', 'daily', '0.8'), ('/xep-hang', 'daily', '0.5')]


def sitemap(items):
    last = items[-1]['date'] if items else None
    rows = [f'<url><loc>{SITE}{u}</loc>' + (f'<lastmod>{last}</lastmod>' if u == '/articles' and last else '') + f'<changefreq>{f}</changefreq><priority>{p}</priority></url>' for u, f, p in STATIC]
    rows += [f'<url><loc>{SITE}{path(x)}</loc><lastmod>{x["date"]}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>' for x in items]
    open(os.path.join(REPO, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + '\n'.join(rows) + '\n</urlset>\n')
    # Cho phép công cụ tìm kiếm và trợ lý AI đọc trang (nội dung công khai cho phụ huynh)
    bots = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'Bingbot']
    open(os.path.join(REPO, 'robots.txt'), 'w').write('User-agent: *\nAllow: /\n\n' + ''.join(f'User-agent: {b}\nAllow: /\n\n' for b in bots)
                                                     + f'Sitemap: {SITE}/sitemap.xml\n')
    llms(items)


def llms(items):
    """/llms.txt: tóm tắt trang cho trợ lý AI (ChatGPT, Claude, Perplexity...), theo đề xuất llmstxt.org."""
    lines = ['# Đảo Khủng Long', '',
             '> Game 3D miễn phí giúp trẻ 5–12 tuổi học tiếng Anh theo chuẩn Cambridge Starters, Movers, Flyers. Không quảng cáo, không cần tài khoản. '
             'Kèm bài học mỗi ngày: mỗi bài giải thích một từ tiếng Anh (nghĩa tiếng Việt, câu gợi ý, video, phát âm, câu đố).', '',
             '## Trang chính', '',
             f'- [Trang chủ]({SITE}/): giới thiệu game cho phụ huynh và giáo viên',
             f'- [Vào game]({SITE}/dino/): chơi ngay trên trình duyệt, điện thoại hoặc máy tính',
             f'- [Kho từ vựng]({SITE}/dino/words): toàn bộ từ vựng theo cấp, có tiếng đọc',
             f'- [Bài học mỗi ngày]({SITE}/articles): danh sách bài “… là gì?”',
             f'- [Bảng xếp hạng]({SITE}/xep-hang): các bé học chăm nhất tuần (chỉ hiện biệt danh)', '',
             '## Bài học mỗi ngày (mới nhất trước)', '']
    for x in reversed(items):
        V = vi(x)
        lines.append(f'- [{cap(x["word"])} là gì?]({SITE}{path(x)}): “{x["word"]}” nghĩa là {V}' if V else f'- [{cap(x["word"])} là gì?]({SITE}{path(x)})')
    open(os.path.join(REPO, 'llms.txt'), 'w').write('\n'.join(lines) + '\n')


def redirects(items):
    """Đường dẫn cũ của bài (vd /articles/article-1) chuyển hướng 301 sang slug mới."""
    vp = os.path.join(REPO, 'vercel.json')
    v = json.load(open(vp))
    keep = [r for r in v.get('redirects', []) if not r.get('source', '').startswith('/articles/')]
    mine = [{'source': o, 'destination': path(x), 'permanent': True} for x in items for o in x.get('old', [])]
    if keep + mine != v.get('redirects', []):
        v['redirects'] = keep + mine
        open(vp, 'w').write(json.dumps(v, ensure_ascii=False, indent=2) + '\n')


def migrate(items):
    """Đưa bài về đúng kiểu đường dẫn hiện tại (vd article-1, shampoo-tieng-anh-cho-be -> shampoo-la-gi).
    Đổi tên thư mục và file, ghi đường dẫn cũ để chuyển hướng 301. Chạy nhiều lần vẫn an toàn."""
    for x in items:
        base = slug_base(x['word'])
        cur = x.get('slug')
        if cur and (cur == base or re.fullmatch(re.escape(base) + r'-\d+', cur)):
            continue
        old_dir = os.path.join(ART, cur) if cur else os.path.join(ART, f'article-{x["n"]}')
        oldx = dict(x) if cur else None
        olds = {k: fname(oldx, k) for k in ('image', 'story', 'audio', 'video')} if cur else \
            {'image': 'image.jpg', 'story': 'story.jpg', 'audio': 'audio.mp3', 'video': 'video.mp4'}
        x.setdefault('old', []).append(f'/articles/{cur}' if cur else f'/articles/article-{x["n"]}')
        x['slug'] = new_slug(x['word'], items, me=x)
        new_dir = os.path.join(ART, x['slug'])
        os.rename(old_dir, new_dir)
        for k, f in olds.items():
            if os.path.exists(os.path.join(new_dir, f)):
                os.rename(os.path.join(new_dir, f), os.path.join(new_dir, fname(x, k)))
        a = json.load(open(os.path.join(new_dir, 'article.json')))
        a['slug'] = x['slug']
        a.setdefault('vi', NGHIA.get(x['word'].lower(), ''))
        json.dump(a, open(os.path.join(new_dir, 'article.json'), 'w'), ensure_ascii=False, indent=1)
        print('Đổi', x['old'][-1], '->', path(x))


def rebuild():
    """Viết lại mọi trang, sitemap và chuyển hướng (khi có bài mới, đổi khuôn trang hoặc trang chủ đổi header, footer)."""
    idx_p = os.path.join(ART, 'index.json')
    items = json.load(open(idx_p))
    migrate(items)
    # Xếp theo ngày và đánh số lại (bài bù cho ngày cũ vẫn nằm đúng chỗ)
    items.sort(key=lambda x: x['date'])
    for k, x in enumerate(items, 1):
        x['n'] = k
    json.dump(items, open(idx_p, 'w'), ensure_ascii=False, indent=1)
    for x in items:
        d = os.path.join(ART, x['slug'])
        ax = json.load(open(os.path.join(d, 'article.json')))
        if ax.get('n') != x['n']:
            ax['n'] = x['n']
            json.dump(ax, open(os.path.join(d, 'article.json'), 'w'), ensure_ascii=False, indent=1)
        open(os.path.join(d, 'index.html'), 'w').write(page(ax, items))
    open(os.path.join(ART, 'index.html'), 'w').write(listing(items))
    ranking_page()
    sitemap(items)
    redirects(items)
    print('Đã viết lại', len(items), 'trang, sitemap.xml và chuyển hướng')


def main():
    if sys.argv[1] == '--rebuild':
        return rebuild()
    if sys.argv[1] == '--set-video':  # thay video của bài đã đăng (tăng phiên bản), rồi dựng lại trang
        slug, mp4 = sys.argv[2], sys.argv[3]
        d = os.path.join(ART, slug)
        a = json.load(open(os.path.join(d, 'article.json')))
        a['vv'] = int(a.get('vv') or 1) + 1
        shutil.copy(mp4, os.path.join(d, fname(a, 'video')))
        a['video'] = True
        json.dump(a, open(os.path.join(d, 'article.json'), 'w'), ensure_ascii=False, indent=1)
        print('Video mới cho', slug, '->', fname(a, 'video'))
        return
    from PIL import Image  # chỉ cần khi thêm bài mới (đổi ảnh PNG sang JPG)
    src = sys.argv[1]
    post = json.load(open(os.path.join(src, 'post.json')))
    os.makedirs(ART, exist_ok=True)
    idx_p = os.path.join(ART, 'index.json')
    items = json.load(open(idx_p)) if os.path.exists(idx_p) else []
    if any(x['date'] == post['date'] for x in items):
        print('Ngày', post['date'], 'đã có bài, bỏ qua')
        return
    migrate(items)
    n = (max(x['n'] for x in items) + 1) if items else 1
    a = {'n': n, 'slug': new_slug(post['word'], items), 'date': post['date'], 'type': post['type'], 'event': post.get('event'), 'level': post['level'],
         'levelName': {'xmas': 'Giáng sinh', 'tet': 'Tết'}.get(post.get('event') or '', post['level'].capitalize()),
         'tag': post.get('tag', 'Từ mới cùng Mầm'), 'word': post['word'], 'vi': post.get('vi') or NGHIA.get(post['word'].lower(), ''), 'pic': post['pic'], 'desc': post['desc'], 'caption': post['caption'],
         'audio': bool(post['files'].get('audio')), 'video': bool(post['files'].get('video'))}
    d = os.path.join(ART, a['slug'])
    os.makedirs(d, exist_ok=True)
    Image.open(os.path.join(src, post['files']['square'])).convert('RGB').save(os.path.join(d, fname(a, 'image')), quality=86)
    Image.open(os.path.join(src, post['files']['story'])).convert('RGB').resize((720, 1280)).save(os.path.join(d, fname(a, 'story')), quality=82)
    if post['files'].get('og'):
        Image.open(os.path.join(src, post['files']['og'])).convert('RGB').save(os.path.join(d, fname(a, 'og')), quality=86)
        a['og'] = True
    for k in ('audio', 'video'):
        if post['files'].get(k):
            shutil.copy(os.path.join(src, post['files'][k]), os.path.join(d, fname(a, k)))
    import random
    quiz = (post.get('quizPics') or [])[:3] + [post['pic']]
    random.Random(post['date']).shuffle(quiz)
    a['quiz'] = quiz
    json.dump(a, open(os.path.join(d, 'article.json'), 'w'), ensure_ascii=False, indent=1)
    items.append({k: a[k] for k in ('n', 'slug', 'date', 'word', 'vi', 'pic', 'level', 'event')})
    json.dump(items, open(idx_p, 'w'), ensure_ascii=False, indent=1)
    print('Đã thêm', path(a), post['word'])
    rebuild()


main()
