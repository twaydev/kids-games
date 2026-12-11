"""Tạo video dọc ~16 giây (Reels, TikTok, Zalo) từ bài "Từ mới cùng Mầm" đã tạo bởi make_post.py.
Mỗi ngày một kịch bản khác (theo ngày): cảnh 1 dạo đảo ở bản đồ A với loài khủng long A; cảnh 2 ở bản đồ B,
loài B đi tới con mồi hoặc bụi quả, trả lời câu hỏi nghe-chọn-hình về từ của bài rồi vồ mồi / hái quả thật trong game.
Cảnh 3: thẻ từ (story.png) kèm tiếng Mầm đọc. Không có hình hay tên của bé thật.
Chạy:  python3 tools/social/make_video.py out/2026-12-10/word [--three đường-dẫn-three.min.js]
Cần:   playwright + chromium, ffmpeg, font Noto Color Emoji"""
import asyncio, functools, hashlib, http.server, json, os, random, subprocess, sys, tempfile, threading, urllib.parse, urllib.request
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
TTS = 'https://sync.tway.dev/tts?t='
FPS = 15
S1, S2 = 4.0, 6.5          # giây của cảnh dạo đảo (bản đồ A) và cảnh hành động + câu hỏi (bản đồ B)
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


KINDS = ['rex', 'tri', 'long', 'steg', 'anky', 'raptor', 'spino', 'pachy', 'para', 'ptero']
HIDE_UI = ".stick,.act,.tb{visibility:hidden!important}"
OPEN = "const clr=(x,z)=>{let m=99;for(const s of solids){const d=Math.hypot(x-s.x,z-s.z)-s.r;if(d<m)m=d}return m};"  # độ trống trải quanh một điểm


def plan(post):
    """Kịch bản riêng cho từng ngày: 2 bản đồ khác nhau, 2 loài khủng long, 1 hành động thật trong game."""
    rnd = random.Random('vid' + post['date'])
    chs = rnd.sample([1, 2, 3, 4, 5, 6, 7, 9, 10], 2)  # bỏ Hang Pha lê (tối, khó nhìn trên điện thoại)
    kinds = rnd.sample(KINDS, 2)
    return {'chA': chs[0], 'chB': chs[1], 'kindA': kinds[0], 'kindB': kinds[1], 'colA': rnd.randrange(8), 'colB': rnd.randrange(8),
            'action': rnd.choice(['prey', 'berry']), 'orbit': rnd.choice([0.03, -0.03]), 'pitch': rnd.choice([0.45, 0.55, 0.65]), 'dist': rnd.choice([9, 10, 12])}


async def open_game(b, base, html, three, ch, event):
    ctx = await b.new_context(viewport={'width': 540, 'height': 960}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='vi-VN')
    pg = await ctx.new_page()
    pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    if three:
        await pg.route('**/three.min.js', lambda r: r.fulfill(path=three, content_type='application/javascript'))
    await pg.route('**/dino/game.js*', lambda r: r.fulfill(body=html, content_type='text/javascript; charset=utf-8'))
    await pg.route('https://sync.tway.dev/**', lambda r: r.abort())
    await pg.add_init_script("Object.defineProperty(navigator,'serviceWorker',{get:()=>({register:()=>Promise.resolve(),addEventListener(){},controller:null})});"
                             "try{localStorage.setItem('dinoTour','1')}catch(e){}")
    # Đồng hồ của trang do mình bước từng khung hình: video mượt dù máy vẽ chậm
    await pg.clock.install()
    await pg.goto(f"{base}/dino/index.html?ch={ch}&event={event or 'none'}")
    for _ in range(600):
        await pg.clock.run_for(100)
        if await pg.evaluate('!!window.__e'):
            break
    return ctx, pg


async def film(post, frames_dir, three):
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=REPO))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{srv.server_port}'
    html = open(os.path.join(REPO, 'dino', 'game.js'), encoding='utf-8').read().replace('function loop(now){', 'function loop(now){window.__e=s=>eval(s);', 1)
    P_ = plan(post)
    n = 0
    dt = round(1000 / FPS)
    marks = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'])

        async def shot(pg):
            nonlocal n
            await pg.screenshot(path=os.path.join(frames_dir, f'f{n:04d}.jpg'), type='jpeg', quality=88)
            n += 1

        # ----- Cảnh 1: bản đồ A, khủng long A dạo đảo, máy quay lượn quanh -----
        ctx, pg = await open_game(b, base, html, three, P_['chA'], post.get('event'))
        E = lambda js: pg.evaluate('window.__e(' + json.dumps(js) + ')')
        await E(f"go(true);autoDone=true;P[0].lv={json.dumps(post['level'])};setLook(P[0],'{P_['kindA']}',{P_['colA']});try{{MAM.g.visible=false}}catch(e){{}};1")
        hook = HOOK.get(post.get('event') or '', 'Trả lời đúng, khủng long lớn lên! 🦕')
        await pg.evaluate("""([h,css])=>{const d=document.createElement('div');d.id='vidHook';d.textContent=h;
          d.style.cssText='position:fixed;left:16px;right:16px;top:64px;z-index:99999;background:#fff;color:#1f6b14;font:900 21px Nunito,sans-serif;text-align:center;padding:12px 14px;border-radius:22px;box-shadow:0 4px 0 #bfe3a8';
          document.body.appendChild(d);const st=document.createElement('style');st.textContent=css;document.head.appendChild(st)}""", [hook, HIDE_UI])
        # Chỗ trống trải (ít cây, đá che máy quay) để bắt đầu
        await E("""(()=>{const clr=(x,z)=>{let m=99;for(const s of solids){const d=Math.hypot(x-s.x,z-s.z)-s.r;if(d<m)m=d}return m};let best=null,bv=-1;for(let k=0;k<400;k++){const [x,z]=spot();let v=clr(x,z);for(let k=0;k<8;k++){const a=k*.785;v=Math.min(v,clr(x+Math.cos(a)*9,z+Math.sin(a)*9)+1)}if(v>bv){bv=v;best=[x,z]}}
          const q=P[0].d.g.position;q.set(best[0],hAt(best[0],best[1]),best[1]);return bv})()""")
        await E(f"CS[0].D={P_['dist']};CS[0].pitch={P_['pitch']};joy[0].x=0;joy[0].y=-0.45;1")
        await pg.clock.run_for(1200)
        await E("roar(P[0]);1")
        for i in range(int(S1 * FPS)):
            # Đi chậm (khoảng nửa tốc độ) cho bé dễ nhìn
            await E(f"CS[0].yaw+={P_['orbit']};joy[0].x={0.18 if (i // 25) % 2 else -0.18};joy[0].y={-0.45 if i < 30 else 0.42};1")
            await pg.clock.run_for(dt)
            await shot(pg)
        errs = pg.errs
        await ctx.close()

        # ----- Cảnh 2: bản đồ B, khủng long B đi tới con mồi / bụi quả, trả lời câu hỏi rồi làm hành động thật -----
        ctx, pg = await open_game(b, base, html, three, P_['chB'], post.get('event'))
        E = lambda js: pg.evaluate('window.__e(' + json.dumps(js) + ')')
        await E(f"go(true);autoDone=true;P[0].lv={json.dumps(post['level'])};setLook(P[0],'{P_['kindB']}',{P_['colB']});try{{MAM.g.visible=false}}catch(e){{}};1")
        await pg.evaluate("css=>{const st=document.createElement('style');st.textContent=css;document.head.appendChild(st)}", HIDE_UI)
        others = post.get('quizPics') or [x for x in await E("Object.values(PICE)") if x != post['pic']][:3]
        opts = others[:3] + [post['pic']]
        random.Random(post['date']).shuffle(opts)
        q = {'id': 'vid', 'label': post['word'] + ' – ' + post['desc'], 'tag': 'Nghe hình', 'listen': post['desc'], 'q': 'Nghe rồi chọn hình đúng.',
             'opts': opts, 'ans': post['pic'], 'ansTxt': post['pic'] + ' ' + post['word'], 'pics': 1, 'say': post['word'] + '. ' + post['desc'], 'time': 35}
        # Câu hỏi của game thay bằng câu hỏi về từ của bài
        await E("window.__Q=" + json.dumps(q, ensure_ascii=False) + ";window.__ra=ask;ask=function(p,q,cb){return window.__ra(p,window.__Q,cb)};1")
        # Đặt khủng long cách mục tiêu vài bước, quay mặt về phía đó
        act = P_['action']
        await E(f"""(()=>{{const A='{act}';OPEN_JS
          const L=(A==='prey'?prey.filter(r=>r.alive):bushes.filter(b=>b.has!==false));let best=null,bv=-1;
          for(const t of L){{const g=t.g.position;for(let k=0;k<12;k++){{const a=k/12*6.283,R=A==='prey'?8:6,x=g.x+Math.cos(a)*R,z=g.z+Math.sin(a)*R,
            cx=x+Math.cos(a)*9,cz=z+Math.sin(a)*9,v=Math.min(clr(x,z),clr(cx,cz),clr((x+g.x)/2,(z+g.z)/2)+1);if(v>bv){{bv=v;best={{t,x,z}}}}}}}}
          if(!best)return 0;window.__T=best.t;const g=best.t.g.position,q=P[0].d.g.position;q.set(best.x,hAt(best.x,best.z),best.z);
          CS[0].yaw=Math.atan2(best.x-g.x,best.z-g.z);  /* máy quay ở sau lưng khủng long, nhìn về mục tiêu */CS[0].D={P_['dist']};CS[0].pitch={P_['pitch']};return bv}})()""".replace('OPEN_JS', OPEN))
        await pg.clock.run_for(900)
        walk = int(2.2 * FPS)
        asked = False
        for i in range(walk):
            # Hướng đi trong khung máy quay -> cần điều khiển (đảo phép xoay của hàm input)
            await E("""(()=>{const t=window.__T;if(!t)return;const q=P[0].d.g.position,g=t.g.position,dx=g.x-q.x,dz=g.z-q.z,d=Math.hypot(dx,dz)||1,wx=dx/d,wz=dz/d,
              y=CS[0].yaw,c=Math.cos(y),s=Math.sin(y),k=d>2.2?.5:0;joy[0].x=(wx*c-wz*s)*k;joy[0].y=(wx*s+wz*c)*k})()""")
            await pg.clock.run_for(dt)
            await shot(pg)
        await E("joy[0].x=0;joy[0].y=0;1")
        # Bấm hành động như bé: game hỏi câu (đã thay), vồ mồi / hái quả khi trả lời đúng
        await E("""(()=>{const p=P[0];if(window.__T&&!p.cand){const t=window.__T;p.cand={type:(prey.includes(t)?'prey':'berry'),pos:t.g.position,o:t}}act(p);
          if(!p.busy&&!document.querySelector('.opts button'))ask(p,window.__Q,ok=>{if(ok){p.stars+=10;floatText(p.d.g.position,'+10 sao','#ffd23f',0)}});return 1})()""")
        marks['q'] = n / FPS
        tap = int(2.8 * FPS)
        for i in range(int(S2 * FPS) - walk):
            if i == tap:
                await pg.evaluate("a=>{for(const b of document.querySelectorAll('.opts button'))if(b.textContent.includes(a)){b.click();return}}", post['pic'])
                marks['tap'] = n / FPS
            await pg.clock.run_for(dt)
            await shot(pg)
        errs += pg.errs
        await ctx.close()
        await b.close()
    srv.shutdown()
    if errs:
        print('Lỗi trong game khi quay:', errs[:3], file=sys.stderr)
    print('Kịch bản:', P_, file=sys.stderr)
    return n, marks


def main():
    d = sys.argv[1]
    three = sys.argv[sys.argv.index('--three') + 1] if '--three' in sys.argv else None
    post = json.load(open(os.path.join(d, 'post.json')))
    with tempfile.TemporaryDirectory() as tmp:
        fr = os.path.join(tmp, 'frames')
        os.makedirs(fr)
        n, marks = asyncio.run(film(post, fr, three))
        if not isinstance(marks, dict):  # kiểu cũ: film trả về thời điểm bấm đáp án
            marks = {'tap': marks}
        t_tap = marks.get('tap', S1 + 3.0)
        t_q = marks.get('q', S1 + 0.0)
        a_desc, a_word = os.path.join(tmp, 'desc.mp3'), os.path.join(tmp, 'word.mp3')
        has_desc, has_word = tts(post['desc'], a_desc), tts(post['word'], a_word)
        # Âm thanh: câu mô tả khi câu hỏi hiện, "ting" khi chọn đúng, Mầm đọc từ ở thẻ cuối
        ins, parts = [], []
        k = 2
        if has_desc:
            ins += ['-i', a_desc]; parts.append(f'[{k}:a]adelay={int((t_q + 0.4) * 1000)}:all=1[a{k}]'); k += 1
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
