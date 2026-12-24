/* Service worker của Đảo Khủng Long.
   - Trang (HTML): lấy mới từ mạng trước; mất mạng hoặc quá 4 giây thì dùng bản đã lưu, rồi báo khi có bản mới.
   - Code game (/dino/game.js, module 3D trong /dino/3d): lấy mới từ mạng; mất mạng hoặc quá 3 giây thì dùng bản đã lưu.
   - Phông chữ (/fonts): lưu một lần, dùng mãi.
   - Thư viện CDN có số phiên bản trong đường dẫn: lưu một lần, dùng mãi.
   - Ảnh, icon: dùng bản đã lưu, cập nhật ngầm.
   - Không đụng tới sync.tway.dev (lưu đảo, hồ sơ) và máy chủ PeerJS. */
const V='dino-v142';
/* Danh sách chương (dino/chapters.js): lấy số chương để lưu sẵn ảnh, và các file code riêng của chương (mod) */
importScripts('/dino/chapters.js');
const CHN=Object.keys(self.DINO_CHAPTERS||{}),CHMODS=CHN.filter(n=>self.DINO_CHAPTERS[n].mod).map(n=>'/dino/ch/ch'+n+'.js');
const PAGES=['/dino/','/dino/progress','/dino/words'];
/* Bản v2: logic game ở /dino/game.js, phần 3D là module ES trong /dino/3d (three 0.180 để sẵn, không CDN) */
const V2MODS=['vendor/three.module.min.js','vendor/three.core.min.js','vendor/addons/BufferGeometryUtils.js','src/v1bridge.js','src/render/look.js','src/render/bake.js','src/render/detail.js','src/render/contact.js','src/render/outline.js','src/dinos/skin.js',
  'src/world/kitdecor.js','src/world/chapterdecor.js','src/world/jungle.js','lib/skill/kit-core.js','lib/skill/kit-walk.js','lib/skill/nature/tree-round.js','lib/skill/nature/tree-conifer.js','lib/skill/nature/rock-cluster.js'].map(f=>'/dino/3d/'+f);
/* Khủng long Gobkit (chương có cờ gob): tải bằng import() chỉ ở chương đó nên không modulepreload, nhưng vẫn lưu sẵn để chơi offline */
const GOBMODS=['vendor/addons/GLTFLoader.js','vendor/addons/SkeletonUtils.js','src/dinos/gob.js','assets/megakit/megakit.json','assets/gobkit/Trex.glb','assets/gobkit/Triceratops.glb','assets/gobkit/Stegosaurus.glb','assets/gobkit/Ankylosaurus.glb','assets/gobkit/Carnotaurus.glb','assets/gobkit/Oviraptor.glb','assets/gobkit/Pachycephalosaurus.glb','assets/gobkit/Plesiosaurus.glb','assets/gobkit/Pterodactylus.glb','assets/gobkit/Spinosaurus.glb'].map(f=>'/dino/3d/'+f);
const CORE=['/dino/game.js','/dino/buff.js','/dino/soft.js','/dino/chapters.js','/dino/kit.js',...CHMODS,'/dino/ch/home.js','/dino/epoch.js','/fonts/nunito-latin-800-normal.woff2','/fonts/nunito-vietnamese-800-normal.woff2','/fonts/nunito-latin-900-normal.woff2','/fonts/nunito-vietnamese-900-normal.woff2',...V2MODS,...GOBMODS,'/dino/questions.js','/dino/bank.js','/dino/manifest.webmanifest','/dino/icons/icon-192.png','/dino/icons/apple-touch-icon.png','/dino/icons/favicon-32.png'];
const LIBS=['https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js'];
const IMGS=CHN.map(n=>'/dino/img/ch'+n+'.jpg');
const LIB_HOSTS=['cdnjs.cloudflare.com','cdn.jsdelivr.net'];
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
async function swr(req){const c=await caches.open(V),hit=await c.match(req);const get=()=>fetch(req).then(r=>{if(r.ok)c.put(req,r.clone());return r});
  const net=get();if(hit){net.catch(()=>{});return hit}
  /* chưa có bản lưu mà mạng chập chờn: thử lại một lần thay vì hiện ảnh hỏng */
  return net.catch(()=>new Promise(f=>setTimeout(f,800)).then(get))}
/* Code game: lấy mới từ mạng, nhưng mạng chậm quá 3 giây mà máy đã có bản lưu thì dùng bản lưu ngay (bản mạng vẫn tải tiếp để lần sau) */
async function fresh(req){const c=await caches.open(V);const net=fetch(req,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(req,r.clone());return r});
  const hit=await c.match(req,{ignoreSearch:true});if(!hit)return net;
  const won=await Promise.race([net.catch(()=>null),new Promise(f=>setTimeout(()=>f(null),3000))]);if(won&&won.ok)return won;net.catch(()=>{});return hit}
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;const u=new URL(req.url);
  if(u.origin===location.origin){if(u.pathname.startsWith('/fonts/'))return e.respondWith(lib(req));/* phông chữ không đổi: lưu một lần */if(!u.pathname.startsWith('/dino'))return;
    if(req.mode==='navigate')return e.respondWith(page(req));
    /* three.js để sẵn (chỉ đổi khi nâng phiên bản): dùng bản đã lưu ngay, cập nhật ngầm, đổi chương không phải chờ mạng */
    if(u.pathname.startsWith('/dino/3d/vendor/'))return e.respondWith(swr(req));
    if(/\.(js|webmanifest)$/.test(u.pathname))return e.respondWith(fresh(req));
    if(/\.(png|jpg|jpeg|webp|svg)$/.test(u.pathname))return e.respondWith(swr(req));return}
  if(LIB_HOSTS.includes(u.hostname))return e.respondWith(lib(req));});
