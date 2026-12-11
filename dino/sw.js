/* Service worker của Đảo Khủng Long.
   - Trang (HTML): lấy mới từ mạng trước; mất mạng hoặc quá 4 giây thì dùng bản đã lưu, rồi báo khi có bản mới.
   - Code game (/dino/game.js, module 3D trong /dino/3d): lấy mới từ mạng, mất mạng thì dùng bản đã lưu.
   - Thư viện CDN có số phiên bản trong đường dẫn: lưu một lần, dùng mãi.
   - Ảnh, icon: dùng bản đã lưu, cập nhật ngầm.
   - Không đụng tới sync.tway.dev (lưu đảo, hồ sơ) và máy chủ PeerJS. */
const V='dino-v72';
const PAGES=['/dino/','/dino/progress','/dino/words'];
/* Bản v2: logic game ở /dino/game.js, phần 3D là module ES trong /dino/3d (three 0.180 để sẵn, không CDN) */
const V2MODS=['vendor/three.module.min.js','vendor/three.core.min.js','vendor/addons/BufferGeometryUtils.js','src/v1bridge.js','src/render/look.js','src/render/bake.js','src/render/detail.js','src/dinos/skin.js',
  'src/world/kitdecor.js','src/world/chapterdecor.js','lib/skill/kit-core.js','lib/skill/kit-walk.js','lib/skill/nature/tree-round.js','lib/skill/nature/tree-conifer.js','lib/skill/nature/rock-cluster.js'].map(f=>'/dino/3d/'+f);
const CORE=['/dino/game.js','/dino/epoch.js',...V2MODS,'/dino/questions.js','/dino/bank.js','/dino/manifest.webmanifest','/dino/icons/icon-192.png','/dino/icons/apple-touch-icon.png','/dino/icons/favicon-32.png'];
const LIBS=['https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js'];
const IMGS=[1,2,3,4,5,6,7,8,9,10].map(n=>'/dino/img/ch'+n+'.jpg');
const LIB_HOSTS=['cdnjs.cloudflare.com','cdn.jsdelivr.net','fonts.gstatic.com'];
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(V);
  await Promise.all([...PAGES,...CORE,...IMGS].map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})));
  await Promise.all(LIBS.map(u=>c.add(new Request(u,{mode:'cors'})).catch(()=>{})));
  self.skipWaiting()})())});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==V&&k.startsWith('dino-'))await caches.delete(k);await self.clients.claim()})())});
const pageKey=u=>{let p=u.pathname.replace(/\.html$/,'');if(p==='/dino'||p==='/dino/index')p='/dino/';return u.origin+p};
async function tell(msg){for(const c of await self.clients.matchAll({type:'window'}))c.postMessage(msg)}
async function page(req){const c=await caches.open(V),key=pageKey(new URL(req.url));
  const net=fetch(req).then(async r=>{if(r.ok&&r.type==='basic'&&!r.redirected){const old=await c.match(key);await c.put(key,r.clone());return{r,old}}return{r}});
  const cached=await c.match(key);let served=false;
  if(!cached){try{return(await net).r}catch(e){return(await c.match('/dino/'))||new Response('Mất mạng rồi. Bật mạng rồi mở lại nhé.',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}})}}
  const late=net.then(async({r,old})=>{/* đã dùng bản cũ: nếu bản mạng khác thì báo trang */if(served&&old&&r.ok){const[a,b]=await Promise.all([old.text(),r.clone().text()]);if(a!==b)tell({t:'dino-update'})}}).catch(()=>{});
  const won=await Promise.race([net.then(x=>x.r,()=>null),new Promise(f=>setTimeout(()=>f(null),4000))]);
  if(won)return won;served=true;return cached}
async function lib(req){const c=await caches.open(V),hit=await c.match(req);if(hit)return hit;const r=await fetch(req);if(r.ok)c.put(req,r.clone());return r}
async function swr(req){const c=await caches.open(V),hit=await c.match(req);const net=fetch(req).then(r=>{if(r.ok)c.put(req,r.clone());return r});
  if(hit){net.catch(()=>{});return hit}return net}
async function fresh(req){const c=await caches.open(V);try{const r=await fetch(req,{cache:'no-cache'});if(r.ok)c.put(req,r.clone());return r}catch(e){const hit=await c.match(req,{ignoreSearch:true});if(hit)return hit;throw e}}
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;const u=new URL(req.url);
  if(u.origin===location.origin){if(!u.pathname.startsWith('/dino'))return;
    if(req.mode==='navigate')return e.respondWith(page(req));
    if(/\.(js|webmanifest)$/.test(u.pathname))return e.respondWith(fresh(req));
    if(/\.(png|jpg|jpeg|webp|svg)$/.test(u.pathname))return e.respondWith(swr(req));return}
  if(LIB_HOSTS.includes(u.hostname))return e.respondWith(lib(req));
  if(u.hostname==='fonts.googleapis.com')return e.respondWith(swr(req))});
