"""Gom mọi câu tiếng Anh game sẽ đọc thành dino/tts-list.txt (mỗi dòng một câu, đã chuẩn hoá như trong game).
GitHub (workflow Deploy Worker) đọc file này để tạo sẵn tiếng trên máy chủ.
Chạy lại mỗi khi thêm từ hoặc câu hỏi:  python3 tools/tts_harvest.py [đường dẫn three.min.js nếu không tải được CDN]
Cần: pip install playwright && playwright install chromium"""
import asyncio, sys, os, threading, http.server, functools
from playwright.async_api import async_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dino')
THREE = sys.argv[1] if len(sys.argv) > 1 else None
JS = r"""() => {
const norm=x=>String(x||'').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/_{2,}/g,'blank').replace(/[^A-Za-z0-9 .,!?'":;()\-]/g,' ').replace(/\s+/g,' ').trim().slice(0,220);
const out=new Set(),add=x=>{const t=norm(x);if(t&&/[A-Za-z]/.test(t))out.add(t)};
const lvs=Object.keys(LV);
for(const lv of lvs){const L=LV[lv];
  (L.VOC||[]).forEach(([w,d])=>{add(w);add(d);add(w+'. '+d)});
  (L.GRA||[]).forEach(([s,a])=>{add(s.replace('___',a));add(s.replace('___','blank'))});
  (L.REA||[]).forEach(([t,q])=>add(t+' '+q));
  (L.SPK||[]).forEach(add);(WIN[lv]||[]).forEach(add)}
for(const c in THEMES)for(const lv in THEMES[c])(THEMES[c][lv]||[]).forEach(([w,d])=>{add(w);add(d);add(w+'. '+d)});
try{PH.forEach(p=>add(p[0]))}catch(e){}
try{(window.DINO_BUFF?DINO_BUFF.TTS:[]).forEach(add)}catch(e){}
try{if(EVN)EVN.words.forEach(([w,d])=>{add(w);add(d);add(w+'. '+d)})}catch(e){}
try{(window.DINO_TTS||[]).forEach(add)}catch(e){}
const take=q=>{if(!q)return;add(q.say);add(q.listen);const qq=String(q.q||'');if(!/[À-ỹ]/.test(qq))add(q.passage?q.passage+' '+qq:qq.replace('___','blank'))};
for(const lv of lvs){const p={lv};
  for(let i=0;i<600;i++){for(const f of [()=>makeReview(p),()=>makeRoutineQ(p),()=>makeWindQ(p),()=>makeCountQ(p),()=>makeOrderQ(p),()=>makeFlyQ(p)]){try{take(f())}catch(e){}}}
  try{Object.keys(ISL).forEach(k=>{for(let i=0;i<20;i++)try{take(makeFlyQ(p,k))}catch(e){}})}catch(e){}
  try{for(let i=0;i<PILC.length;i++)for(let j=0;j<10;j++)try{take(makeCmpQ(p,i))}catch(e){}}catch(e){}}
return [...out].sort()}"""
async def main():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Q, directory=os.path.join(ROOT, '..'))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h); threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl"]); pg = await b.new_page()
        if THREE: await pg.route("**/three.min.js", lambda r: r.fulfill(path=THREE, content_type="application/javascript"))
        # Phần lớn dữ liệu nằm trong phạm vi script của game: gài một hàm eval vào vòng lặp để đọc được
        html = open(os.path.join(ROOT, 'game.js'), encoding='utf-8').read().replace('function loop(now){', 'function loop(now){window.__e=s=>eval(s);', 1)
        await pg.route("**/dino/game.js*", lambda r: r.fulfill(body=html, content_type="text/javascript; charset=utf-8"))
        await pg.add_init_script("navigator.serviceWorker&&Object.defineProperty(navigator,'serviceWorker',{get:()=>undefined})")
        L = set()
        # Chạy thường, rồi bật từng sự kiện (Giáng sinh, Tết) để lấy thêm từ của sự kiện
        for ev in ('none', 'xmas', 'tet'):
            await pg.goto(f"http://127.0.0.1:{srv.server_port}/dino/index.html?event={ev}"); await pg.wait_for_function("!!window.__e", polling=500, timeout=30000)
            # câu cố định của các chương (dino/ch/chN.js đẩy vào window.DINO_TTS khi nạp file)
            for f in sorted(os.listdir(os.path.join(ROOT, 'ch'))):
                if f.endswith('.js'): await pg.add_script_tag(url=f"/dino/ch/{f}")
            L |= set(await pg.evaluate("window.__e('('+" + repr(JS) + "+')()')"))
        L = sorted(L); await b.close()
    open(os.path.join(ROOT, 'tts-list.txt'), 'w').write('\n'.join(L) + '\n')
    print(len(L), 'câu,', sum(len(x) for x in L), 'ký tự')
asyncio.run(main())
