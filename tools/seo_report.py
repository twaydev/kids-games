"""Bảng điểm SEO hằng ngày cho kids.tway.dev -> seo.md (GitHub đăng vào issue "Điểm SEO hằng ngày").
1) Điểm Google PageSpeed (điện thoại): Tốc độ, Khả năng truy cập, Chuẩn web, SEO + LCP, CLS, TBT.
2) Điểm tự kiểm (thang 100) cho từng bài học: tiêu đề, mô tả, ảnh xem trước, dữ liệu cho Google, sitemap,
   ảnh/tiếng/video mở được, llms.txt (SEO cho trợ lý AI).
Chạy:  python3 tools/seo_report.py   (cần mạng; biến PSI_KEY tuỳ chọn để không bị giới hạn lượt PageSpeed)"""
import html, json, os, re, sys, time, urllib.parse, urllib.request

SITE = 'https://kids.tway.dev'
UA = {'User-Agent': 'Mozilla/5.0 (compatible; DinoSEOCheck/1.0; +https://kids.tway.dev)'}


def get(url, head=False, timeout=30):
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers=UA, method='HEAD' if head else 'GET'), timeout=timeout)
        return r.status, (b'' if head else r.read()), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, b'', {}
    except Exception:
        return 0, b'', {}


def psi(url):
    """Google PageSpeed Insights cho bản điện thoại. Trả về dict điểm hoặc None."""
    q = urllib.parse.urlencode([('url', url), ('strategy', 'mobile')] + [('category', c) for c in ('PERFORMANCE', 'ACCESSIBILITY', 'BEST_PRACTICES', 'SEO')]
                               + ([('key', os.environ['PSI_KEY'])] if os.environ.get('PSI_KEY') else []))
    for k in range(3):
        st, b, _ = get('https://www.googleapis.com/pagespeedonline/v5/runPagespeed?' + q, timeout=120)
        if st == 200:
            L = json.loads(b)['lighthouseResult']
            c, a = L['categories'], L['audits']
            bad = [x['title'] for x in a.values() if x.get('score') is not None and x['score'] < 0.9 and x.get('scoreDisplayMode') in ('binary', 'numeric')
                   and x['id'] in {r['id'] for g in ('seo', 'accessibility') for r in c[g]['auditRefs'] if r.get('weight')}]
            return {'perf': round(c['performance']['score'] * 100), 'a11y': round(c['accessibility']['score'] * 100),
                    'bp': round(c['best-practices']['score'] * 100), 'seo': round(c['seo']['score'] * 100),
                    'lcp': a['largest-contentful-paint']['displayValue'], 'cls': a['cumulative-layout-shift']['displayValue'],
                    'tbt': a['total-blocking-time']['displayValue'], 'bad': bad[:6]}
        time.sleep(20)
    return None


def meta(h, prop):
    m = re.search(r'<meta (?:property|name)="' + re.escape(prop) + r'" content="([^"]*)"', h)
    return html.unescape(m.group(1)) if m else None


def check_article(x, sitemap, llms):
    """Danh sách kiểm (tổng 100 điểm). Trả về (điểm, [lỗi])."""
    url = SITE + '/articles/' + x['slug']
    st, b, _ = get(url)
    h = b.decode('utf-8', 'ignore')
    errs, score = [], 0

    def ok(cond, pts, msg):
        nonlocal score
        if cond:
            score += pts
        else:
            errs.append(f'{msg} (-{pts})')
    ok(st == 200, 10, f'Trang trả mã {st}')
    t = re.search(r'<title>(.*?)</title>', h, re.S)
    t = html.unescape(t.group(1)) if t else ''
    ok(20 <= len(t) <= 60, 10, f'Tiêu đề {len(t)} ký tự (nên 20–60)')
    d = meta(h, 'description') or ''
    ok(70 <= len(d) <= 160, 10, f'Mô tả {len(d)} ký tự (nên 70–160)')
    can = re.search(r'<link rel="canonical" href="([^"]+)"', h)
    ok(bool(can) and can.group(1) == url, 5, 'Thiếu hoặc sai canonical')
    ok(len(re.findall(r'<h1[ >]', h)) == 1, 5, 'Trang cần đúng một thẻ H1')
    ogi = meta(h, 'og:image')
    ok(bool(meta(h, 'og:title') and meta(h, 'og:description') and ogi), 5, 'Thiếu thẻ chia sẻ og:title/og:description/og:image')
    ok(meta(h, 'og:image:width') == '1200' and meta(h, 'og:image:height') == '630', 5, 'Ảnh xem trước chưa đúng khổ 1200x630')
    ok(bool(ogi) and get(ogi, head=True)[0] == 200, 10, 'Ảnh xem trước không mở được')
    types = []
    for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>', h, re.S):
        try:
            types.append(json.loads(m).get('@type'))
        except Exception:
            errs.append('Dữ liệu cho Google bị lỗi cú pháp')
    ok('Article' in types, 5, 'Thiếu dữ liệu Article')
    ok('BreadcrumbList' in types, 5, 'Thiếu dữ liệu BreadcrumbList')
    ok('FAQPage' in types, 5, 'Thiếu phần hỏi đáp FAQPage (giúp AI trích dẫn)')
    vid = re.search(r'<video[^>]+src="([^"]+)"', h)
    ok(('VideoObject' in types) == bool(vid), 5, 'Dữ liệu VideoObject không khớp video trên trang')
    au = re.search(r'<audio[^>]+src="([^"]+)"', h)
    media = [m.group(1) for m in (vid, au) if m]
    ok(all(get(u, head=True)[0] == 200 for u in media), 10, 'Video hoặc tiếng đọc không mở được')
    ok(url in sitemap, 5, 'Chưa có trong sitemap.xml')
    ok(url in llms, 5, 'Chưa có trong llms.txt (SEO cho AI)')
    return score, errs, t


def main():
    _, sm, _ = get(SITE + '/sitemap.xml')
    _, ll, _ = get(SITE + '/llms.txt')
    _, rb, _ = get(SITE + '/robots.txt')
    sm, ll, rb = sm.decode('utf-8', 'ignore'), ll.decode('utf-8', 'ignore'), rb.decode('utf-8', 'ignore')
    st, ix, _ = get(SITE + '/articles/index.json')
    items = json.loads(ix) if st == 200 else []
    out = [f'## Điểm SEO {time.strftime("%Y-%m-%d")}', '']

    latest = SITE + '/articles/' + items[-1]['slug'] if items else None
    out += ['### Google PageSpeed (điện thoại)', '', '| Trang | Tốc độ | Truy cập | Chuẩn web | SEO | LCP | CLS | TBT |', '|---|---|---|---|---|---|---|---|']
    notes = []
    for name, u in (('Trang chủ', SITE + '/'), ('Bài học mỗi ngày', SITE + '/articles'), ('Bài mới nhất', latest)):
        if not u:
            continue
        r = psi(u)
        if not r:
            out.append(f'| {name} | – | – | – | – | – | – | – |')
            notes.append(f'{name}: PageSpeed chưa trả kết quả (giới hạn lượt), thử lại hôm sau')
            continue
        flag = lambda v: f'**{v}** ⚠️' if v < 90 else str(v)
        out.append(f'| [{name}]({u}) | {flag(r["perf"])} | {flag(r["a11y"])} | {flag(r["bp"])} | {flag(r["seo"])} | {r["lcp"]} | {r["cls"]} | {r["tbt"]} |')
        if r['bad']:
            notes.append(f'{name} cần sửa: ' + '; '.join(r['bad']))
    out += [''] + [f'- {n}' for n in notes] + ['', 'Chuẩn Google: điểm ≥ 90 là tốt; LCP ≤ 2,5 s; CLS ≤ 0,1; TBT ≤ 200 ms.', '']

    out += ['### SEO cho AI', '',
            f'- llms.txt: {"có ✓" if ll.startswith("# ") else "chưa có ⚠️"}',
            f'- robots.txt cho phép GPTBot, ClaudeBot, PerplexityBot, Google-Extended: {"có ✓" if all(b in rb for b in ("GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended")) else "chưa đủ ⚠️"}',
            f'- sitemap.xml: {"có ✓" if "<urlset" in sm else "chưa có ⚠️"}', '']

    rows, total = [], 0
    for x in reversed(items):
        sc, errs, t = check_article(x, sm, ll)
        total += sc
        rows.append(f'| [{x["word"]}]({SITE}/articles/{x["slug"]}) | {sc}{" ⚠️" if sc < 90 else ""} | {"; ".join(errs) or "Đạt hết"} |')
    out += [f'### Điểm từng bài học (thang 100, trung bình {round(total / len(items)) if items else 0})', '', '| Bài | Điểm | Cần sửa |', '|---|---|---|'] + rows
    out += ['', '<sub>Cách tính: trang mở được 10, tiêu đề 20–60 ký tự 10, mô tả 70–160 ký tự 10, canonical 5, một H1 5, thẻ chia sẻ 5, ảnh 1200x630 5, '
            'ảnh xem trước mở được 10, Article 5, BreadcrumbList 5, FAQPage 5, VideoObject khớp video 5, video và tiếng mở được 10, có trong sitemap 5, có trong llms.txt 5.</sub>']
    open('seo.md', 'w').write('\n'.join(out) + '\n')
    print('\n'.join(out))


main()
