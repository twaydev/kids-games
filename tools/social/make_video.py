"""Tạo video dọc ~16 giây (Reels, TikTok, Zalo) từ bài "Từ mới cùng Mầm" đã tạo bởi make_post.py.
Cảnh 1: khủng long chạy trên đảo (quay thật từ game). Cảnh 2: câu hỏi nghe-chọn-hình, bé chọn đúng, được sao.
Cảnh 3: thẻ từ (story.png) kèm tiếng Mầm đọc. Không có hình hay tên của bé thật.
Chạy:  python3 tools/social/make_video.py out/2026-12-10/word [--three đường-dẫn-three.min.js]
Cần:   playwright + chromium, ffmpeg, font Noto Color Emoji"""
import asyncio, functools, hashlib, http.server, json, os, random, subprocess, sys, tempfile, threading, urllib.parse, urllib.request
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
TTS = 'https://sync.tway.dev/tts?t='
FPS = 15
S1, S2 = 5.0, 5.5          # giây của cảnh chơi và cảnh câu hỏi
S3 = 5.5                   # giây của thẻ từ cuối
HOOK = {'xmas': 'Giáng sinh trên Đảo Khủng Long 🎄', 'tet': 'Tết trên Đảo Khủng Long 🧧'}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def tts(text, path):
    """Lấy tiếng đọc từ kho tiếng của game. Không lấy được thì bỏ qua (video vẫn có tiếng 'ting')."""
    try:
        q = urllib.request.Request(TTS + urllib.parse.quote(text), headers={'Origin': 'https://kids.tway.dev', 'User-Agent': 'dino-social'})
        b = urllib.request.urlopen(q, timeout=40).read()
        if len(b) > 500:
            open(path, 'wb').write(b)
            return True
    except Exception as ex:
        print('Không lấy được tiếng:', text, ex, file=sys.stderr)
    return False


async def film(post, frames_dir, three):
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=REPO))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    html = open(os.path.join(REPO, 'dino', 'index.html'), encoding='utf-8').read().replace('function loop(now){', 'function loop(now){window.__e=s=>eval(s);', 1)
    rnd = random.Random(post['date'])
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': 540, 'height': 960}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='vi-VN')
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        if three:
            await pg.route('**/three.min.js', lambda r: r.fulfill(path=three, content_type='application/javascript'))
        await pg.route('**/dino/index.html*', lambda r: r.fulfill(body=html, content_type='text/html; charset=utf-8'))
        await pg.route('https://sync.tway.dev/**', lambda r: r.abort())
        await pg.add_init_script("Object.defineProperty(navigator,'serviceWorker',{get:()=>({register:()=>Promise.resolve(),addEventListener(){},controller:null})});"
                                 "try{localStorage.setItem('dinoTour','1')}catch(e){}")
        # Đồng hồ của trang do mình bước từng khung hình: video mượt dù máy vẽ chậm
        await pg.clock.install()
        await pg.goto(f"http://127.0.0.1:{srv.server_port}/dino/index.html?event={post.get('event') or 'none'}")
        for _ in range(600):
            await pg.clock.run_for(100)
            if await pg.evaluate('!!window.__e'):
                break
        E = lambda js: pg.evaluate('window.__e(' + json.dumps(js) + ')')
        await E(f"go(true);P[0].lv={json.dumps(post['level'])};1")
        # Dòng chữ mở đầu ở trên cùng
        hook = HOOK.get(post.get('event') or '', 'Trả lời đúng, khủng long lớn lên! 🦕')
        await pg.evaluate("""h=>{const d=document.createElement('div');d.id='vidHook';d.textContent=h;
          d.style.cssText='position:fixed;left:16px;right:16px;top:64px;z-index:99999;background:#fff;color:#1f6b14;font:900 21px Nunito,sans-serif;text-align:center;padding:12px 14px;border-radius:22px;box-shadow:0 4px 0 #bfe3a8';
          document.body.appendChild(d);
          const st=document.createElement('style');st.textContent='.stick,.act,.tb{visibility:hidden!important}';document.head.appendChild(st);
          const tb=document.getElementById('zin');if(tb&&tb.parentElement&&tb.parentElement.parentElement&&!tb.parentElement.parentElement.contains(document.getElementById('hud')))tb.parentElement.parentElement.style.visibility='hidden'}""", hook)
        # Cho khủng long chạy vòng nhẹ trên đảo
        # Máy quay thấp và gần hơn, vòng dần ra phía trước để thấy mặt khủng long
        await E("CS[0].D=10;CS[0].pitch=.5;joy[0].x=0;joy[0].y=-0.45;1")
        await pg.clock.run_for(1200)
        await E("roar(P[0]);1")
        n = 0
        dt = round(1000 / FPS)

        async def shot():
            nonlocal n
            await pg.screenshot(path=os.path.join(frames_dir, f'f{n:04d}.jpg'), type='jpeg', quality=88)
            n += 1

        for i in range(int(S1 * FPS)):
            # Đi chậm (khoảng nửa tốc độ) cho bé dễ nhìn
            await E(f"CS[0].yaw+={0.03};joy[0].x={0.18 if (i // 25) % 2 else -0.18};joy[0].y={-0.45 if i < 30 else 0.42};1")
            await pg.clock.run_for(dt)
            await shot()
        await E("joy[0].x=0;joy[0].y=0;document.getElementById('vidHook').remove();1")
        # Câu hỏi nghe-chọn-hình với đúng từ của bài
        others = post.get('quizPics') or [x for x in await E("Object.values(PICE)") if x != post['pic']][:3]
        opts = others[:3] + [post['pic']]
        rnd.shuffle(opts)
        q = {'id': 'vid', 'label': post['word'] + ' – ' + post['desc'], 'tag': 'Nghe hình', 'listen': post['desc'], 'q': 'Nghe rồi chọn hình đúng.',
             'opts': opts, 'ans': post['pic'], 'ansTxt': post['pic'] + ' ' + post['word'], 'pics': 1, 'say': post['word'] + '. ' + post['desc'], 'time': 35}
        await E(f"ask(P[0],{json.dumps(q, ensure_ascii=False)},ok=>{{if(ok){{P[0].stars+=10;floatText(P[0].d.g.position,'+10 sao','#ffd23f',0)}}}});1")
        tap = int(3.0 * FPS)
        for i in range(int(S2 * FPS)):
            if i == tap:
                await pg.evaluate("a=>{for(const b of document.querySelectorAll('.opts button'))if(b.textContent.includes(a)){b.click();return}}", post['pic'])
            await pg.clock.run_for(dt)
            await shot()
        await b.close()
    srv.shutdown()
    if errs:
        print('Lỗi trong game khi quay:', errs[:3], file=sys.stderr)
    return n, tap / FPS + S1


def main():
    d = sys.argv[1]
    three = sys.argv[sys.argv.index('--three') + 1] if '--three' in sys.argv else None
    post = json.load(open(os.path.join(d, 'post.json')))
    with tempfile.TemporaryDirectory() as tmp:
        fr = os.path.join(tmp, 'frames')
        os.makedirs(fr)
        n, t_tap = asyncio.run(film(post, fr, three))
        a_desc, a_word = os.path.join(tmp, 'desc.mp3'), os.path.join(tmp, 'word.mp3')
        has_desc, has_word = tts(post['desc'], a_desc), tts(post['word'], a_word)
        # Âm thanh: câu mô tả khi câu hỏi hiện, "ting" khi chọn đúng, Mầm đọc từ ở thẻ cuối
        ins, parts = [], []
        k = 2
        if has_desc:
            ins += ['-i', a_desc]; parts.append(f'[{k}:a]adelay={int((S1 + 0.4) * 1000)}:all=1[a{k}]'); k += 1
        ins += ['-f', 'lavfi', '-t', '0.5', '-i', 'sine=frequency=1318:sample_rate=44100']
        parts.append(f'[{k}:a]volume=0.25,afade=t=out:st=0.05:d=0.45,adelay={int(t_tap * 1000)}:all=1[a{k}]'); k += 1
        if has_word:
            t3 = S1 + S2
            ins += ['-i', a_word]; parts.append(f'[{k}:a]adelay={int((t3 + 0.5) * 1000)}:all=1[a{k}]'); k += 1
            ins += ['-i', a_word]; parts.append(f'[{k}:a]adelay={int((t3 + 2.6) * 1000)}:all=1[a{k}]'); k += 1
        mix = ''.join(f'[a{i}]' for i in range(2, k)) + f'amix=inputs={k - 2}:normalize=0,apad[aud]'
        total = S1 + S2 + S3
        vf = (f'[0:v]fps=30,scale=1080:1920,setsar=1[g];'
              f'[1:v]scale=1080:1920,zoompan=z=\'min(1+0.0006*on,1.05)\':x=\'iw/2-(iw/zoom/2)\':y=\'ih/2-(ih/zoom/2)\':d={int(S3 * 30)}:s=1080x1920:fps=30,setsar=1[c];'
              f'[g][c]concat=n=2:v=1:a=0,format=yuv420p[v];' + ';'.join(parts) + ';' + mix)
        out = os.path.join(d, 'video.mp4')
        cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(fr, 'f%04d.jpg'),
               '-loop', '1', '-t', str(S3), '-i', os.path.join(d, post['files']['story'])] + ins + [
               '-filter_complex', vf, '-map', '[v]', '-map', '[aud]', '-t', str(total),
               '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out]
        subprocess.run(cmd, check=True)
    post['files']['video'] = 'video.mp4'
    json.dump(post, open(os.path.join(d, 'post.json'), 'w'), ensure_ascii=False, indent=1)
    print('Video:', out, f'({n} khung hình, tiếng: mô tả={has_desc}, từ={has_word})')


main()
