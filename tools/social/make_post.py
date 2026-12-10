"""Tạo tự động một bài đăng mạng xã hội cho Đảo Khủng Long (không cần người soạn).
Lấy từ vựng ngay trong game, chọn từ chưa dùng, viết lời đăng từ mẫu có sẵn, vẽ ảnh vuông + ảnh dọc,
lấy tiếng Mầm đọc từ kho tiếng của máy chủ, rồi ghi vào out/<ngày>/<loại>/.
Chạy:  python3 tools/social/make_post.py [--date 2026-12-14] [--type word] [--three đường-dẫn-three.min.js]
Cần:   pip install playwright && playwright install chromium ; máy có font Noto Color Emoji"""
import argparse, asyncio, datetime as dt, functools, hashlib, http.server, json, os, sys, threading, urllib.parse, urllib.request
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
URL = 'https://kids.tway.dev/dino/?src=social'
TTS = 'https://sync.tway.dev/tts?t='

# Từ của sự kiện chưa có hình trong game: thêm hình ở đây
EV_PIC = {'christmas tree': '🎄', 'present': '🎁', 'santa claus': '🎅', 'reindeer': '🦌', 'snowman': '⛄', 'star': '⭐',
          'candle': '🕯️', 'bell': '🔔', 'stocking': '🧦', 'card': '💌', 'sleigh': '🛷', 'carol': '🎶',
          'lucky money': '🧧', 'lantern': '🏮', 'peach blossom': '🌸', 'apricot blossom': '🌼', 'firework': '🎆',
          'family': '👨‍👩‍👧‍👦', 'lion dance': '🦁', 'new clothes': '👕', 'grandparents': '👵', 'kumquat tree': '🍊', 'happy new year': '🎉'}

LVN = {'starters': 'Starters', 'movers': 'Movers', 'flyers': 'Flyers'}
TAGS = '#ĐảoKhủngLong #TiếngAnhTrẻEm #HọcTiếngAnh #Cambridge{LV}'

# Mẫu lời đăng cho bài "Từ mới cùng Mầm". {W} từ, {E} hình, {D} câu mô tả, {LV} cấp độ, {URL} link chơi
NGHIA = json.load(open(os.path.join(HERE, 'nghia.json'), encoding='utf-8'))

WORD_CAPTIONS = [
    "🌱 Từ mới hôm nay cùng Mầm: {W} {E} ({VI})\n\n“{D}”\n\nBố mẹ đọc câu trên cho bé nghe rồi hỏi: “Đây là gì nhỉ?” Bé trả lời được là đã nhớ từ rồi đó!\n\n🎮 Chơi và nghe Mầm đọc: {URL}\n\n{TAGS}",
    "{E} {W} nghĩa là “{VI}”: từ tiếng Anh cấp {LV} của hôm nay.\n\nGợi ý cho bé: {D}\n\nThử thách nhỏ: bé đọc to “{W}” 3 lần, rồi vào Đảo Khủng Long để Mầm chấm phát âm nhé! 🎤\n\n👉 {URL}\n\n{TAGS}",
    "Mầm vừa học được một từ mới và muốn đố cả nhà 🦕\n\n{E} {W} ({VI})\n“{D}”\n\nBé nhà mình đã biết từ này chưa? Bình luận cho Mầm biết nhé!\n\n🎮 {URL}\n\n{TAGS}",
    "Mỗi ngày một từ, cả năm là 365 từ 🌟\n\nHôm nay: {W} {E} ({VI})\n{D}\n\nMẹo cho bố mẹ: khi nói từ này, cho bé chỉ vào hình hoặc đồ vật thật, bé sẽ nhớ lâu hơn.\n\n👉 Học tiếp cùng khủng long: {URL}\n\n{TAGS}",
    "Đố bé: “{D}” 🤔\n\nĐáp án: {W} {E} ({VI})\n\nBé đoán đúng chưa? Vào đảo trả lời thêm câu hỏi để khủng long được ăn no nhé!\n\n🎮 {URL}\n\n{TAGS}",
]
SAY = ['Bé đọc theo Mầm nhé: {W}!', 'Nói to cùng Mầm nào: {W}!', 'Hôm nay mình học từ {W} nha!', 'Bé nói được từ {W} không?']

JS = r"""() => {
const pick={};for(const lv of Object.keys(LV)){const m=new Map(),add=L=>(L||[]).forEach(([w,d])=>{const k=String(w).toLowerCase();if(PICE[k]&&!m.has(k))m.set(k,[w,d,PICE[k]])});
  add(LV[lv].VOC);for(const c in THEMES)add(THEMES[c][lv]);pick[lv]=[...m.values()]}
return {event:EVENT,evName:EVN?EVN.name:null,evWords:EVN?EVN.words:[],pool:pick}}"""


def h(s):
    return int(hashlib.sha256(s.encode()).hexdigest(), 16)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--date', default=(dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=7)).date().isoformat())
    ap.add_argument('--type', default='word')
    ap.add_argument('--three', default=None)
    ap.add_argument('--out', default=os.path.join(REPO, 'out'))
    ap.add_argument('--state', default=os.path.join(REPO, 'out', 'used.json'))
    a = ap.parse_args()
    day = dt.date.fromisoformat(a.date)
    used = json.load(open(a.state)) if os.path.exists(a.state) else {}
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=REPO))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{srv.server_port}'
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl'])
        pg = await b.new_page()
        if a.three:
            await pg.route('**/three.min.js', lambda r: r.fulfill(path=a.three, content_type='application/javascript'))
        html = open(os.path.join(REPO, 'dino', 'index.html'), encoding='utf-8').read().replace('function loop(now){', 'function loop(now){window.__e=s=>eval(s);', 1)
        await pg.route('**/dino/index.html*', lambda r: r.fulfill(body=html, content_type='text/html; charset=utf-8'))
        await pg.add_init_script("navigator.serviceWorker&&Object.defineProperty(navigator,'serviceWorker',{get:()=>undefined})")
        # Ngày của bài quyết định sự kiện (Giáng sinh, Tết) giống như trong game
        await pg.clock.set_fixed_time(dt.datetime(day.year, day.month, day.day, 12))
        await pg.goto(base + '/dino/index.html')
        await pg.wait_for_function('!!window.__e', polling=500, timeout=60000)
        data = await pg.evaluate("window.__e('('+" + json.dumps(JS) + "+')()')")
        await pg.close()
        await b.close()
        # Trình duyệt riêng cho khuôn ảnh (không cần WebGL)
        b = await p.chromium.launch()

        # Chọn cấp độ theo tuần, chọn từ chưa dùng trong 60 ngày
        lv = ['starters', 'movers', 'flyers'][day.isocalendar()[1] % 3]
        recent = {k for k, d in used.items() if (day - dt.date.fromisoformat(d)).days < 60}
        tag = 'Từ mới cùng Mầm'
        if data['event'] and data['evWords']:
            cand = [[w, d, EV_PIC[w.lower()]] for w, d in data['evWords'] if w.lower() in EV_PIC]
            tag = 'Từ ' + data['evName'] + ' cùng Mầm'
        else:
            cand = data['pool'][lv]
        cand = [c for c in cand if c[0].lower() in NGHIA]  # chỉ chọn từ đã có nghĩa tiếng Việt
        fresh = [c for c in cand if c[0].lower() not in recent] or cand
        fresh.sort(key=lambda c: h(a.date + c[0]))
        w, d, e = fresh[0]
        tags = TAGS.replace('#Cambridge{LV}', {'xmas': '#GiángSinh', 'tet': '#Tết'}[data['event']]) if data['event'] else TAGS.replace('{LV}', LVN[lv])
        vi = NGHIA[w.lower()]
        fill = lambda s: s.replace('{VI}', vi).replace('{W}', w).replace('{E}', e).replace('{D}', d).replace('{LV}', LVN[lv]).replace('{URL}', URL).replace('{TAGS}', tags)
        caption = fill(WORD_CAPTIONS[h(a.date + 'cap') % len(WORD_CAPTIONS)])
        say = fill(SAY[h(a.date + 'say') % len(SAY)])

        # 3 hình nhiễu cho câu đố (khác hình đúng), dùng chung cho video và trang bài
        allpics = sorted({c[2] for lvp in data['pool'].values() for c in lvp} - {e})
        allpics.sort(key=lambda x: h(a.date + 'q' + x))
        quiz = allpics[:3]
        out = os.path.join(a.out, a.date, a.type)
        os.makedirs(out, exist_ok=True)
        post = {'date': a.date, 'type': a.type, 'event': data['event'], 'level': lv, 'word': w, 'pic': e, 'desc': d, 'vi': vi,
                'say': say, 'tag': tag, 'quizPics': quiz, 'caption': caption, 'link': URL, 'files': {}}
        mascot = '../../dino/img/' + ('mascot-' + data['event'] + '.svg' if data['event'] else 'mascot.svg')
        # Ảnh vuông (bài đăng), ảnh dọc (story), ảnh ngang 1200x630 (xem trước khi chia sẻ link)
        for fmt, ww, hh, name in (('square', 1080, 1080, 'image.png'), ('story', 1080, 1920, 'story.png'), ('og', 1200, 630, 'og.png')):
            pg = await b.new_page(viewport={'width': ww, 'height': hh})
            await pg.add_init_script('window.POST=' + json.dumps({'w': w, 'e': e, 'd': d, 'vi': vi, 'lv': lv, 'say': say, 'fmt': fmt, 'tag': tag, 'mascot': mascot, 'event': data['event'], 'ev': data['evName']}))
            await pg.goto(base + '/tools/social/card.html')
            await pg.wait_for_function('window.__ready===1', timeout=30000)
            await pg.wait_for_timeout(300)
            for k in range(3):  # đôi khi trình duyệt chưa vẽ xong: thử lại
                try:
                    await pg.screenshot(path=os.path.join(out, name)); break
                except Exception:
                    if k == 2: raise
                    await pg.wait_for_timeout(1000)
            post['files'][fmt] = name
            await pg.close()
        await b.close()

    # Tiếng Mầm đọc: lấy từ kho tiếng (máy chủ chỉ tạo mới cho trang của game nên gửi kèm Origin)
    try:
        q = urllib.request.Request(TTS + urllib.parse.quote(w + '. ' + d), headers={'Origin': 'https://kids.tway.dev', 'User-Agent': 'dino-social'})
        mp3 = urllib.request.urlopen(q, timeout=40).read()
        if len(mp3) > 500:
            open(os.path.join(out, 'audio.mp3'), 'wb').write(mp3)
            post['files']['audio'] = 'audio.mp3'
    except Exception as ex:
        print('Không lấy được tiếng đọc:', ex, file=sys.stderr)

    json.dump(post, open(os.path.join(out, 'post.json'), 'w'), ensure_ascii=False, indent=1)
    used[w.lower()] = a.date
    os.makedirs(os.path.dirname(a.state), exist_ok=True)
    json.dump(used, open(a.state, 'w'), ensure_ascii=False, indent=0)
    print(json.dumps({k: post[k] for k in ('date', 'level', 'word', 'event')}, ensure_ascii=False), '->', out)

asyncio.run(main())
