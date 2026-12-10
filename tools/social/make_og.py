"""Ảnh xem trước khi chia sẻ link (1200x630, kiểu "Shampoo là gì? – dầu gội").
Dùng:  python3 tools/social/make_og.py <thư-mục-ra> <word> <emoji> <nghĩa> <câu mô tả> <level> [event]
       python3 tools/social/make_og.py --missing   # vẽ cho các bài trên trang chưa có ảnh xem trước"""
import asyncio, functools, http.server, json, os, sys, threading
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
EVN = {'xmas': 'Giáng sinh', 'tet': 'Tết'}


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


async def render(jobs):
    """jobs: [(đường-dẫn-png, dữ-liệu)]"""
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=REPO))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for path, d in jobs:
            pg = await b.new_page(viewport={'width': 1200, 'height': 630})
            ev = d.get('event')
            post = {'fmt': 'og', 'w': d['word'], 'e': d['pic'], 'd': d['desc'], 'vi': d.get('vi', ''), 'lv': d['level'], 'event': ev, 'ev': EVN.get(ev or ''),
                    'mascot': '../../dino/img/' + ('mascot-' + ev + '.svg' if ev else 'mascot.svg')}
            await pg.add_init_script('window.POST=' + json.dumps(post))
            await pg.goto(f'http://127.0.0.1:{srv.server_port}/tools/social/card.html')
            await pg.wait_for_function('window.__ready===1', timeout=30000)
            await pg.wait_for_timeout(300)
            await pg.screenshot(path=path)
            await pg.close()
        await b.close()
    srv.shutdown()


def missing():
    from PIL import Image
    sys.path.insert(0, HERE)
    art = os.path.join(REPO, 'articles')
    nghia = json.load(open(os.path.join(HERE, 'nghia.json'), encoding='utf-8'))
    jobs, todo = [], []
    for x in json.load(open(os.path.join(art, 'index.json'))):
        d = os.path.join(art, x['slug'])
        a = json.load(open(os.path.join(d, 'article.json')))
        if a.get('og'):
            continue
        a.setdefault('vi', nghia.get(a['word'].lower(), ''))
        png = os.path.join(d, 'og.png')
        jobs.append((png, a)); todo.append((d, a, png))
    asyncio.run(render(jobs))
    for d, a, png in todo:
        Image.open(png).convert('RGB').save(os.path.join(d, a['slug'] + '-og.jpg'), quality=86)
        os.remove(png)
        a['og'] = True
        json.dump(a, open(os.path.join(d, 'article.json'), 'w'), ensure_ascii=False, indent=1)
        print('Ảnh xem trước:', a['slug'])


if __name__ == '__main__':
    if sys.argv[1] == '--missing':
        missing()
    else:
        o, w, e, vi, desc, lv = sys.argv[1:7]
        asyncio.run(render([(os.path.join(o, 'og.png'), {'word': w, 'pic': e, 'vi': vi, 'desc': desc, 'level': lv, 'event': sys.argv[7] if len(sys.argv) > 7 else None})]))
