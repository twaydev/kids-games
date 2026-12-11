"""Vẽ ảnh nhỏ của mọi loài khủng long x mọi màu từ chính mô hình 3D trong game, ghép thành 1 ảnh lưới.

Bảng xếp hạng dùng ảnh này để hiện đúng con khủng long (loài + màu) mà từng bé đã chọn.
Chạy lại khi game thêm loài hoặc màu mới:
    python3 tools/social/make_dino_sprite.py [--three đường-dẫn-three.min.js]
Kết quả: assets/dino-sprite.webp (hàng = loài theo thứ tự KINDS, cột = màu theo COLS) và assets/dino-sprite.json.
"""
import argparse, asyncio, base64, functools, http.server, json, os, threading
from playwright.async_api import async_playwright

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TW, TH = 120, 90  # mỗi ô (gấp đôi cỡ hiển thị, cho màn hình nét)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


JS = """([TW,TH])=>{const K=Object.keys(KINDS),N=COLS.length,S=4;
  const R=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});R.setPixelRatio(1);R.setSize(TW*S,TH*S,false);
  R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;R.setClearColor(0,0);
  const sc=new THREE.Scene();sc.add(new THREE.HemisphereLight(0xffffff,0x6a8a4a,1.1));const l=new THREE.DirectionalLight(0xfff3d6,1.3);l.position.set(3,7,5);sc.add(l);
  const cam=new THREE.PerspectiveCamera(30,TW/TH,.1,100),out=document.createElement('canvas');out.width=TW*N;out.height=TH*K.length;const o=out.getContext('2d');
  o.imageSmoothingQuality='high';const tc=document.createElement('canvas');tc.width=TW*S;tc.height=TH*S;const t=tc.getContext('2d',{willReadFrequently:true});
  K.forEach((k,r)=>{for(let c=0;c<N;c++){const d=makeDino(...COLS[c],'sp'+c,k);d.g.rotation.y=.75;sc.add(d.g);
    const h=d.tagY;cam.position.set(h*.95,h*.62,h*1.5+1.4);cam.lookAt(0,h*.4,0);R.render(sc,cam);sc.remove(d.g);
    // Cắt sát hình theo vùng không trong suốt rồi phóng vừa ô, để loài nhỏ hay lớn đều rõ như nhau
    const W=TW*S,H=TH*S;t.clearRect(0,0,W,H);t.drawImage(R.domElement,0,0);const px=t.getImageData(0,0,W,H).data;let x0=W,y0=H,x1=0,y1=0;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(px[(y*W+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    const bw=x1-x0+1,bh=y1-y0+1,f=Math.min((TW-6)/bw,(TH-6)/bh),dw=bw*f,dh=bh*f;o.drawImage(tc,x0,y0,bw,bh,c*TW+(TW-dw)/2,r*TH+TH-3-dh,dw,dh)}});
  return {url:out.toDataURL('image/webp',.86),kinds:K,cols:N,w:TW,h:TH}}"""


async def main(three):
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=REPO))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl'])
        pg = await b.new_page(viewport={'width': 540, 'height': 960})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("Object.defineProperty(navigator,'serviceWorker',{get:()=>({register:()=>Promise.resolve(),addEventListener(){},controller:null})});")
        if three:
            await pg.route('**/three.min.js', lambda r: r.fulfill(path=three, content_type='application/javascript'))
        await pg.route('https://sync.tway.dev/**', lambda r: r.abort())
        # Mã game nằm trong một khối {...}: mở một cửa eval từ vòng lặp vẽ để gọi makeDino/COLS/KINDS
        html = open(os.path.join(REPO, 'dino', 'game.js'), encoding='utf-8').read().replace('function loop(now){', 'function loop(now){window.__e=s=>eval(s);', 1)
        await pg.route('**/dino/game.js*', lambda r: r.fulfill(body=html, content_type='text/javascript; charset=utf-8'))
        await pg.goto(f'http://127.0.0.1:{srv.server_port}/dino/index.html')
        await pg.wait_for_function('!!window.__e', timeout=60000)
        r = await pg.evaluate('window.__e(' + json.dumps('(' + JS + ')(' + json.dumps([TW, TH]) + ')') + ')')
        await b.close()
    raw = base64.b64decode(r.pop('url').split(',', 1)[1])
    open(os.path.join(REPO, 'assets', 'dino-sprite.webp'), 'wb').write(raw)
    json.dump(r, open(os.path.join(REPO, 'assets', 'dino-sprite.json'), 'w'))
    print('dino-sprite.webp', len(raw), 'bytes', r, errs[:3])


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--three')
    asyncio.run(main(ap.parse_args().three))
