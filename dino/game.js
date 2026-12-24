{
try{performance.mark('dino-gs')}catch(e){}
/* soft.js: từ đây ghi lại những gì game để lại chạy ngầm, để đổi chương tại chỗ thì dọn được */try{window.dinoSoftRec&&dinoSoftRec()}catch(e){}
const $=s=>document.querySelector(s);
const coarse=matchMedia('(pointer:coarse)').matches;

/* Bộ câu hỏi gốc nằm trong bank.js (VOC, GRA, REA, SPK, LV) */
/* Nối thêm bộ câu trong questions.js (thêm vào cuối nên mã câu cũ không đổi) */
if(window.QBANK)for(const lv of['starters','movers','flyers']){const q=QBANK[lv];if(q)for(const k of['VOC','GRA','REA','SPK'])if(q[k])LV[lv][k]=LV[lv][k].concat(q[k])}
const THEMES=(window.QBANK&&QBANK.THEME)||{};
/* Bé mới (chưa chọn cấp) bắt đầu ở Starters, cấp dễ nhất */let LK='starters';try{LK=localStorage.getItem('dinoLevel')||'starters'}catch(e){}if(!LV[LK])LK='starters';
let L=LV[LK];

/* ================= Lặp lại ngắt quãng ================= */
let box={};try{box=JSON.parse(localStorage.getItem('dinoEng1')||'{}')}catch(e){}
const save=()=>{try{localStorage.setItem('dinoEng1',JSON.stringify(box))}catch(e){}};
const missed=new Map();
/* Chọn câu ít lặp (18/12): mỗi bể câu là một "túi bốc thăm" lưu trong máy (dinoDeck1), bốc hết mọi câu trong túi
   rồi mới đổ đầy lại, nên tắt game mở lại vẫn không gặp lại câu cũ sớm. Trong túi vẫn ưu tiên câu bé chưa thuộc
   (box thấp, như luật cũ). Câu trả lời sai được bỏ lại vào túi để ôn lại trong vòng này.
   QDK.r nhớ 40 từ/câu vừa hỏi ở MỌI bể: cùng một từ không quay lại qua bể khác (chủ đề chương, nghe, hình) trừ khi túi chỉ còn từ vừa hỏi. */
let QDK={};try{QDK=JSON.parse(localStorage.getItem('dinoDeck1')||'{}')||{}}catch(e){}if(!QDK.b||typeof QDK.b!=='object')QDK.b={};if(!Array.isArray(QDK.r))QDK.r=[];
const saveDQ=()=>{try{localStorage.setItem('dinoDeck1',JSON.stringify(QDK))}catch(e){}},bagOf=new Map(),RN=40;
/* k: khoá bể; n: số câu; o.id(i): mã câu (mặc định k+i, dùng cho box và để biết câu nào còn trong túi); o.w(i): nội dung để tránh lặp giữa các bể */
function pick(k,n,o){const idOf=o&&o.id||(i=>k+i),wOf=o&&o.w||(i=>k+'#'+i),ids=[],at=new Map();for(let i=0;i<n;i++){const id=idOf(i);ids.push(id);if(!at.has(id))at.set(id,i)}
  let bag=(QDK.b[k]||[]).filter(id=>at.has(id));if(!bag.length)bag=[...at.keys()];
  const R=QDK.r,ix=bag.map(id=>at.get(id));let c=ix.filter(i=>!R.includes(wOf(i)));
  /* cả túi đều vừa hỏi: lấy câu hỏi lâu nhất */
  if(!c.length){let b=ix[0],bo=1e9;for(const i of ix){const r=R.indexOf(wOf(i));if(r<bo){bo=r;b=i}}c=[b]}
  let tot=0;const w=c.map(i=>{const x=Math.max(1,5-(box[ids[i]]||0));tot+=x;return x});
  let r=Math.random()*tot,b=c[c.length-1];for(let j=0;j<c.length;j++){r-=w[j];if(r<=0){b=c[j];break}}
  QDK.b[k]=bag.filter(id=>id!==ids[b]);bagOf.set(ids[b],k);const ww=wOf(b),ri=R.indexOf(ww);if(ri>=0)R.splice(ri,1);R.push(ww);if(R.length>RN)R.splice(0,R.length-RN);saveDQ();return b}
/* Từ dùng để tránh lặp giữa các bể: chữ thường của từ/câu */
const wkey=x=>String(x).toLowerCase().trim();
function mark(id,ok,label){box[id]=ok?Math.min(5,(box[id]||0)+1):0;if(ok)missed.delete(id);else{missed.set(id,label);const k=bagOf.get(id);if(k&&QDK.b[k]&&!QDK.b[k].includes(id)){QDK.b[k].push(id);saveDQ()}}save()}
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
/* Từ theo chủ đề chương: 6/10 câu từ vựng lấy từ bộ của chương; chương 10 ôn lẫn các chủ đề */
function themePool(lv){let c=CH;if(CHM.mixThemes){const ks=Object.keys(THEMES);if(!ks.length)return null;c=+ks[Math.random()*ks.length|0]}const pl=THEMES[c]&&THEMES[c][lv];
  return pl&&pl.length>=4&&Math.random()<(CHM.mixThemes?.5:.6)?{p:pl,K:lv+'-t'+c+'-'}:null}

/* ===== Bài nghe có hình: nghe câu gợi ý (giọng iris) rồi chọn 1 trong 4 hình ===== */
const PICE={umbrella:'☂️',lightning:'⚡',owl:'🦉',lantern:'🏮',forest:'🌲',cactus:'🌵',compass:'🧭',rock:'🪨',bucket:'🪣',piano:'🎹',drum:'🥁',trumpet:'🎺',violin:'🎻',saxophone:'🎷',banjo:'🪕',microphone:'🎤',guitar:'🎸',camera:'📷',present:'🎁',candle:'🕯️',bone:'🦴',fossil:'🦕',ruler:'📏',tennis:'🎾',basketball:'🏀',prize:'🏆',ear:'👂',nose:'👃',leg:'🦵',hand:'✋',medicine:'💊',stethoscope:'🩺',chicken:'🐔',rabbit:'🐇',nest:'🪺',feather:'🪶',apple:'🍎',banana:'🍌',fish:'🐟',bird:'🐦',book:'📕',ball:'⚽',bed:'🛏️',chair:'🪑',door:'🚪',window:'🪟',shoe:'👟',hat:'👒',teacher:'🧑‍🏫',kitchen:'🍳',garden:'🌷',sun:'☀️',horse:'🐴',cow:'🐄',elephant:'🐘',giraffe:'🦒',crocodile:'🐊',bread:'🍞',milk:'🥛',water:'💧',pencil:'✏️',bike:'🚲',car:'🚗',clock:'🕰️',
nurse:'🧑‍⚕️',farmer:'🧑‍🌾',castle:'🏰',river:'🏞️',jungle:'🌴',mountain:'⛰️',kangaroo:'🦘',dolphin:'🐬',whale:'🐋',parrot:'🦜',bat:'🦇',blanket:'🛌',toothbrush:'🪥',map:'🗺️',ticket:'🎫',cheese:'🧀',sandwich:'🥪',bottle:'🍼',headache:'🤕',cloud:'☁️',wind:'🌬️',rainbow:'🌈',market:'🏪',
airport:'🛫',pilot:'🧑‍✈️',astronaut:'🧑‍🚀',skyscraper:'🏙️',envelope:'✉️',library:'📚',factory:'🏭',telescope:'🔭',desert:'🏜️',island:'🏝️',photographer:'📸',eagle:'🦅',octopus:'🐙',tortoise:'🐢',camel:'🐫',scissors:'✂️',shampoo:'🧴',tent:'⛺',planet:'🪐',fog:'🌫️',storm:'⛈️',ice:'🧊',tunnel:'🚇',rucksack:'🎒',museum:'🏛️',ambulance:'🚑',volcano:'🌋',insect:'🐞',
crab:'🦀',shell:'🐚',sea:'🌊',boat:'⛵',beach:'🏖️',shark:'🦈',sunny:'🌞',cloudy:'🌥️',swimsuit:'👙',sunglasses:'🕶️',pirate:'🏴‍☠️',ship:'🚢',temperature:'🌡️',monkey:'🐒',snake:'🐍',tiger:'🐯',lizard:'🦎',spider:'🕷️',frog:'🐸',tree:'🌳',flower:'🌸',lion:'🦁',leaf:'🍁',treasure:'💰',bear:'🐻',butterfly:'🦋',footprint:'👣',torch:'🔦',
bathroom:'🛁',table:'🍽️',shower:'🚿',stairs:'🪜',calendar:'📅',diary:'📔','alarm clock':'⏰',grapes:'🍇',lemon:'🍋',mango:'🥭',pear:'🍐',pineapple:'🍍',watermelon:'🍉',coconut:'🥥',carrot:'🥕',potato:'🥔',onion:'🧅',tomato:'🍅',supermarket:'🛒',noodles:'🍜',soup:'🥣',salad:'🥗',milkshake:'🥤',pancake:'🥞',butter:'🧈',biscuit:'🍪',pepper:'🌶️',salt:'🧂',
jacket:'🧥',socks:'🧦',trousers:'👖',shoes:'👞','t-shirt':'👕',glasses:'👓',snow:'❄️',scarf:'🧣',boots:'🥾',snowman:'⛄',skate:'⛸️',ski:'🎿',gloves:'🧤',penguin:'🐧','polar bear':'🐻‍❄️',snowboard:'🏂',helmet:'⛑️',
shop:'🏬',school:'🏫',park:'🎡',house:'🏡',bus:'🚌',cinema:'🎬',hospital:'🏥',station:'🚉',bank:'🏦','post office':'🏤','police station':'🚓','fire station':'🚒',hotel:'🏨',university:'🎓',star:'⭐',crystal:'💎',plane:'✈️',helicopter:'🚁',train:'🚆',motorbike:'🏍️',lorry:'🚚',moon:'🌙',balloon:'🎈',rocket:'🚀',earth:'🌍',
cat:'🐱',dog:'🐶',duck:'🦆',goat:'🐐',hippo:'🦛',mouse:'🐭',sheep:'🐑',zebra:'🦓',egg:'🥚',cake:'🎂',chocolate:'🍫','ice cream':'🍦',juice:'🧃',rice:'🍚',lamp:'💡',phone:'📱',kite:'🪁',doll:'🪆',robot:'🤖',bee:'🐝',panda:'🐼',snail:'🐌',swan:'🦢',dress:'👗',ear:'👂',eye:'👁️',nose:'👃',mouth:'👄',hand:'✋',foot:'🦶',hair:'💇',teeth:'🦷',puppy:'🐕',kitten:'🐈'};
function picPool(lv){const out=new Map(),addL=L=>(L||[]).forEach(([w,d])=>{const k=String(w).toLowerCase();if(PICE[k]&&!out.has(k))out.set(k,[w,d])});
  addL(THEMES[CH]&&THEMES[CH][lv]);addL(LV[lv].VOC);if(out.size<8)Object.keys(LV).forEach(l=>{addL(LV[l].VOC);for(const c in THEMES)addL(THEMES[c][l])});return[...out.values()]}
function makePicQ(p){const lv=p&&p.lv||LK,pool=picPool(lv);if(pool.length<4)return null;const K=lv+'-pic-',i=pick(K,pool.length,{id:j=>K+String(pool[j][0]).toLowerCase().replace(/\s+/g,'_'),w:j=>wkey(pool[j][0])}),[w,d]=pool[i],e=PICE[String(w).toLowerCase()];
  const ds=shuffle(pool.filter((x,j)=>j!==i&&PICE[String(x[0]).toLowerCase()]!==e)).slice(0,3);if(ds.length<3)return null;
  const opts=shuffle([e,...ds.map(x=>PICE[String(x[0]).toLowerCase()])]);
  return{id:K+String(w).toLowerCase().replace(/\s+/g,'_'),label:w+' – '+d,tag:'Nghe hình',listen:d,q:'Nghe rồi chọn hình đúng.',opts,ans:e,ansTxt:e+' '+w,pics:1,say:w+'. '+d,time:lv==='starters'?30:35}}
function makeQ(k,p){if(k==='v'&&Math.random()<.3){const pq=makePicQ(p);if(pq)return pq}const LKp=p&&p.lv||LK,L=LV[LKp],K=LKp+'-'+k;
  if((k==='v'&&CHC.listen)||k==='l'){const tp=themePool(LKp),V=tp?tp.p:L.VOC,KK=tp?tp.K+'l':K,i=pick(KK,V.length,{w:j=>wkey(V[j][0])}),[w,d]=V[i],st=LKp==='starters';const o=shuffle(V.filter((_,j)=>j!==i).map(x=>x[0])).slice(0,3);
    return{id:KK+i,label:w+' – '+d,tag:'Nghe',listen:st?w:d,q:st?'Nghe và chọn từ bạn nghe thấy.':'Nghe gợi ý rồi chọn từ đúng.',opts:shuffle([w,...o]),ans:w,say:w+'. '+d,time:st?30:35}}
  if(k==='v'){const tp=themePool(LKp),V=tp?tp.p:L.VOC,KK=tp?tp.K+'v':K,i=pick(KK,V.length,{w:j=>wkey(V[j][0])}),[w,d]=V[i];const o=shuffle(V.filter((_,j)=>j!==i).map(x=>x[0])).slice(0,3);
    return{id:KK+i,label:w+' – '+d,tag:'Từ vựng',q:d,opts:shuffle([w,...o]),ans:w,say:w+'. '+d,time:25}}
  if(k==='g'){const i=pick(K,L.GRA.length),[s,a,...d]=L.GRA[i];const full=s.replace('___',a);
    return{id:K+i,label:full,tag:'Ngữ pháp',q:s,opts:shuffle([a,...d]),ans:a,say:full,time:25}}
  const i=pick(K,L.REA.length),[t,q,a,...d]=L.REA[i];
  return{id:K+i,label:q+' → '+a,tag:'Đọc hiểu',passage:t,q,opts:shuffle([a,...d]),ans:a,say:t+' '+q,time:LKp==='starters'?40:50}
}

/* ================= Âm thanh tổng hợp (WebAudio) ================= */
const SFX=(()=>{let ctx=null,master,nb,on=true;
  /* GỠ LỖI ÂM THANH (tạm): in ra console với tiền tố [âm thanh] */
  const dbg=(...a)=>{try{console.log('%c[âm thanh]','color:#2f6fd6;font-weight:bold',...a,'| ctx='+(ctx?ctx.state:'chưa tạo'),'on='+on)}catch(e){}};
  /* iPhone/iPad: Web Audio bị tắt tiếng khi gạt nút im lặng và bị 'interrupted' khi chuyển app.
     Đặt phiên âm thanh là 'playback' (Safari 16.4+), máy cũ hơn thì phát kèm một đoạn audio im lặng lặp lại. */
  let mute=null;const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  function iosUnmute(){try{if(navigator.audioSession){navigator.audioSession.type='playback';return}}catch(e){}
    if(!IOS||mute)return;try{mute=document.createElement('audio');mute.setAttribute('playsinline','');mute.setAttribute('x-webkit-airplay','deny');mute.loop=true;mute.preload='auto';
      mute.volume=.01;mute.src='data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAGAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';const pr=mute.play();if(pr&&pr.catch)pr.catch(()=>{mute=null})}catch(e){mute=null}}
  function init(){iosUnmute();if(!ctx)dbg('init: tạo AudioContext');if(ctx){if(ctx.state!=='running'&&ctx.state!=='closed')ctx.resume().catch(()=>{});return}
    try{ctx=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}if(ctx.state!=='running')ctx.resume().catch(()=>{})
    master=ctx.createGain();master.gain.value=.8;master.connect(ctx.destination);
    nb=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    const n=ctx.createBufferSource();n.buffer=nb;n.loop=true;const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=380;
    const g=ctx.createGain();g.gain.value=.04;n.connect(f);f.connect(g);g.connect(master);n.start();
    const l=ctx.createOscillator();l.frequency.value=.11;const lg=ctx.createGain();lg.gain.value=.03;l.connect(lg);lg.connect(g.gain);l.start()}
  const ok=()=>ctx&&on&&ctx.state==='running';
  function out(pan){if(pan==null||!ctx.createStereoPanner)return master;const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));p.connect(master);return p}
  function env(g,t,a,v,dec){v=Math.max(.0002,v);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+dec)}
  function tone(type,f0,f1,dur,vol,pan,dl=0){if(!ok())return;const t=ctx.currentTime+dl,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;
    o.frequency.setValueAtTime(f0,t);if(f1)o.frequency.exponentialRampToValueAtTime(f1,t+dur);env(g,t,.01,vol,dur);o.connect(g);g.connect(out(pan));o.start(t);o.stop(t+dur+.05)}
  function noise(ft,fr,dur,vol,pan,dl=0,q=1,f1){if(!ok())return;const t=ctx.currentTime+dl,s=ctx.createBufferSource();s.buffer=nb;
    const f=ctx.createBiquadFilter();f.type=ft;f.frequency.setValueAtTime(fr,t);if(f1)f.frequency.exponentialRampToValueAtTime(f1,t+dur);f.Q.value=q;
    const g=ctx.createGain();env(g,t,.005,vol,dur);s.connect(f);f.connect(g);g.connect(out(pan));s.start(t,Math.random()*1.5);s.stop(t+dur+.05)}
  /* Âm thanh chưa chạy (vừa mở khoá, iOS vừa quay lại app): chờ resume xong rồi phát, tối đa 0,8 giây */
  function later(fn){if(!ctx||!on)return;const t0=Date.now();const go=()=>{if(ok())fn();else if(Date.now()-t0<800)setTimeout(go,40)};try{ctx.resume().catch(()=>{})}catch(e){}setTimeout(go,30)}
  function creature(o){if(!ok()){dbg('creature bỏ qua vì chưa sẵn sàng');return}try{creature0(o)}catch(e){dbg('creature LỖI',e&&e.message,e)}}
  function creature0(o){const t=ctx.currentTime+(o.dl||0),d=o.dur,end=t+d+.05;
    const src=ctx.createOscillator();src.type='sawtooth';src.frequency.setValueAtTime(o.f0,t);if(o.fm)src.frequency.linearRampToValueAtTime(o.fm,t+d*.35);src.frequency.exponentialRampToValueAtTime(o.f1,t+d);
    if(o.vib){const v=ctx.createOscillator(),vg=ctx.createGain();v.frequency.value=o.vib;vg.gain.value=o.vibD||6;v.connect(vg);vg.connect(src.frequency);v.start(t);v.stop(end)}
    const mix=ctx.createGain();src.connect(mix);
    const ns=ctx.createBufferSource();ns.buffer=nb;const ng=ctx.createGain();ng.gain.value=o.noise||0;ns.connect(ng);ng.connect(mix);
    const rough=ctx.createGain();mix.connect(rough);
    if(o.am){const ao=ctx.createOscillator(),ag=ctx.createGain();ao.type='triangle';ao.frequency.setValueAtTime(o.am,t);ao.frequency.linearRampToValueAtTime(o.am*.8,t+d);
      rough.gain.value=1-(o.amD||.5);ag.gain.value=o.amD||.5;ao.connect(ag);ag.connect(rough.gain);ao.start(t);ao.stop(end)}
    const g=ctx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(o.vol,t+(o.att||.05));g.gain.setValueAtTime(o.vol,t+d*.65);g.gain.exponentialRampToValueAtTime(.0001,t+d);
    (o.form||[]).forEach(([f,q,a])=>{const b=ctx.createBiquadFilter();b.type='bandpass';b.frequency.value=f;b.Q.value=q;const bg=ctx.createGain();bg.gain.value=a*1.6;rough.connect(b);b.connect(bg);bg.connect(g)});
    const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=o.f0*3;const lg=ctx.createGain();lg.gain.value=.25;rough.connect(lp);lp.connect(lg);lg.connect(g);
    g.connect(out(o.pan));src.start(t);src.stop(end);ns.start(t,Math.random()*1.5);ns.stop(end);
    if(o.sub){const sb=ctx.createOscillator(),sg=ctx.createGain();sb.frequency.setValueAtTime(58,t);sb.frequency.exponentialRampToValueAtTime(38,t+d);env(sg,t,.1,.35*o.vol,d);sb.connect(sg);sg.connect(out(o.pan));sb.start(t);sb.stop(end)}}
  /* Khi rời game (khoá máy, chuyển app, đóng PWA): tắt hẳn đường âm thanh để iOS bỏ trình phát "tway.dev" ở màn hình khoá.
     Âm thanh lặng lặp (iOS cũ) và AudioContext đang chạy đều khiến iOS coi trang là đang phát nhạc. */
  function sleep(){try{if(mute)mute.pause()}catch(e){}try{if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{})}catch(e){}}
  function wake(){try{if(mute){const pr=mute.play();if(pr&&pr.catch)pr.catch(()=>{})}}catch(e){}init()}
  return{init,sleep,wake,toggle(){on=!on;if(master)master.gain.value=on?.8:0;return on},
    /* tiếng mưa: tiếng ồn lọc, chạy liên tục, âm lượng theo độ mưa */
    rain(v){if(!ctx||!nb)return;if(!this._rg){const n=ctx.createBufferSource();n.buffer=nb;n.loop=true;const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=1800;f.Q.value=.5;
      const h=ctx.createBiquadFilter();h.type='highshelf';h.frequency.value=4000;h.gain.value=-6;const g=ctx.createGain();g.gain.value=0;n.connect(f);f.connect(h);h.connect(g);g.connect(master);n.start();this._rg=g}
      try{this._rg.gain.setTargetAtTime(on?Math.max(0,v)*.08:0,ctx.currentTime,.6)}catch(e){}},
    step(v,pan){noise('lowpass',240,.13,.4*v,pan);tone('sine',80,42,.15,.45*v,pan)},
    /* một nốt nhạc (tần số f Hz), dùng cho chương âm nhạc: kiểu sóng, độ dài, âm lượng, lệch trái phải, trễ (giây) */
    note(f,dur,vol,pan,dl,ty){tone(ty||'triangle',f,f,dur||.35,vol==null?.3:vol,pan,dl||0)},
    tiny(v,pan){noise('lowpass',1200,.05,.08*v,pan)},
    chomp(pan){dbg('chomp (tiếng cũ)');for(let i=0;i<3;i++){noise('bandpass',650+i*160,.08,.6,pan,i*.13,2);tone('square',120,70,.05,.07,pan,i*.13)}},
    /* Tiếng riêng của từng loài, tổng hợp như tiếng động vật thật: nguồn rung (dây thanh) + hơi thở,
       độ rè (điều biên 15–40 Hz) và các dải cộng hưởng của khoang miệng (formant). */
    voice(kind,pan,dl=0,k=1){dbg('voice',kind,'dl='+dl,'k='+k,'ok='+ok());if(!ok()){later(()=>this.voice(kind,pan,dl,k));return}const C=(o)=>creature(Object.assign({pan,dl},o,{dur:o.dur*k,vol:o.vol*(k<1?.75:1)}));
      if(kind==='rex'){/* gầm trầm, rè, dài */C({f0:92,fm:118,f1:52,dur:1.05,noise:.55,am:33,amD:.6,form:[[270,4,1],[620,5,.85],[1150,6,.5],[2300,8,.22]],vol:.8,att:.09,sub:1})}
      else if(kind==='tri'){/* rống ngắn như bò tót, hai tiếng */C({f0:150,fm:168,f1:112,dur:.5,noise:.28,am:21,amD:.45,form:[[430,5,1],[980,6,.6],[1900,8,.2]],vol:1.05,att:.05});C({f0:140,f1:100,dur:.38,noise:.3,am:19,amD:.5,form:[[400,5,1],[920,6,.55]],vol:.9,att:.04,dl:dl+.55*k})}
      else if(kind==='long'){/* hú trầm, ngân, có rung như voi/cá voi */C({f0:118,fm:196,f1:92,dur:1.15,noise:.08,am:0,vib:5.2,vibD:7,form:[[330,6,1],[760,7,.6],[1500,9,.18]],vol:1.3,att:.16})}
      else if(kind==='steg'){/* khịt mũi rồi ụt ịt ba tiếng như hà mã */noise('bandpass',1100,.2,.9*k,pan,dl,1.2,500);
        for(let i=0;i<3;i++)C({f0:108-i*6,f1:84,dur:.17,noise:.35,am:17,amD:.75,form:[[360,4,1],[820,5,.5]],vol:1.5,att:.02,dl:dl+(.24+i*.2)*k})}
      else if(kind==='anky'){/* gừ trầm như lợn rừng, hai nhịp */C({f0:78,fm:92,f1:60,dur:.55,noise:.5,am:26,amD:.65,form:[[300,4,1],[680,5,.6],[1300,7,.2]],vol:1.3,att:.04});C({f0:70,f1:55,dur:.35,noise:.55,am:24,amD:.7,form:[[280,4,1],[640,5,.5]],vol:1.1,att:.03,dl:dl+.6*k})}
      else if(kind==='raptor'){/* rít cao, ríu ran như chim lớn */for(let i=0;i<3;i++)C({f0:620-i*40,fm:780,f1:420,dur:.16,noise:.35,am:38,amD:.5,form:[[1400,6,1],[2800,8,.5]],vol:.7,att:.01,dl:dl+i*.17*k})}
      else if(kind==='spino'){/* gầm ướt, ục ục như cá sấu */C({f0:70,fm:84,f1:48,dur:.9,noise:.6,am:28,amD:.7,form:[[240,4,1],[560,5,.7],[1100,6,.3]],vol:1,att:.08,sub:1});noise('lowpass',500,.4,.35*k,pan,dl+.7*k,1,120)}
      else if(kind==='pachy'){/* kêu ngắn như dê, ba tiếng */for(let i=0;i<3;i++)C({f0:260,fm:300,f1:220,dur:.18,noise:.2,am:12,amD:.6,vib:7,vibD:20,form:[[700,5,1],[1500,6,.5]],vol:.9,att:.02,dl:dl+i*.22*k})}
      else if(kind==='para'){/* thổi kèn trầm, ngân dài */C({f0:140,fm:150,f1:128,dur:1.2,noise:.05,am:0,vib:3.5,vibD:3,form:[[280,8,1],[560,9,.8],[840,10,.5],[1120,10,.25]],vol:1.2,att:.2})}
      else if(kind==='ptero'){/* kêu khàn như hải âu */C({f0:520,fm:640,f1:380,dur:.35,noise:.3,am:22,amD:.5,form:[[1100,5,1],[2200,7,.5]],vol:.75,att:.02});C({f0:480,f1:360,dur:.25,noise:.3,am:22,amD:.5,form:[[1000,5,1],[2000,7,.4]],vol:.65,att:.02,dl:dl+.4*k})}},
    /* bite = tiếng ăn riêng từng loài (phát sau khi trả lời đúng), hunt = kêu + ăn (dùng khi bấm chọn loài) */
    bite(kind,pan,dl=0){dbg('bite',kind,'dl='+dl,'ok='+ok());if(!ok()){later(()=>this.bite(kind,pan,dl));return}
      if(kind==='rex'){tone('sine',90,38,.2,.8,pan,dl);noise('lowpass',900,.16,.9,pan,dl,1,150);for(let i=0;i<3;i++)noise('highpass',2400,.04,.35,pan,dl+.08+i*.06)}
      else if(kind==='tri'){for(let i=0;i<5;i++)noise('highpass',2200+Math.random()*1800,.05,.45,pan,dl+i*.09)}
      else if(kind==='long'){noise('bandpass',3200,.35,.3,pan,dl,2,1400);tone('sine',180,420,.16,.35,pan,dl+.4)}
      else if(kind==='steg'){for(let i=0;i<3;i++)noise('bandpass',650,.08,.6,pan,dl+i*.14,2)}
      else if(kind==='anky'){tone('sine',110,50,.18,.7,pan,dl);for(let i=0;i<4;i++)noise('bandpass',900+i*120,.07,.55,pan,dl+.1+i*.12,2)}
      else if(kind==='raptor'||kind==='pachy'){for(let i=0;i<4;i++)noise('highpass',2000+i*300,.045,.45,pan,dl+i*.08)}
      else if(kind==='spino'){tone('sine',85,40,.18,.7,pan,dl);noise('bandpass',1400,.25,.35,pan,dl+.1,2,600)}
      else if(kind==='para'){for(let i=0;i<4;i++)noise('bandpass',700+i*80,.07,.5,pan,dl+i*.12,2)}
      else if(kind==='ptero'){noise('bandpass',2600,.18,.4,pan,dl,2,900);tone('sine',300,140,.12,.4,pan,dl+.2)}
      else this.chomp(pan)},
    hunt(kind,pan){dbg('hunt',kind,'ok='+ok());if(!ok()){later(()=>this.hunt(kind,pan));return}this.voice(kind,pan);this.bite(kind,pan,{rex:1,tri:.95,long:1.1,steg:.95,anky:1.05,raptor:.6,spino:.95,pachy:.6,para:1.2,ptero:.4}[kind]||.5)},
    crunch(pan){for(let i=0;i<5;i++)noise('highpass',2600+Math.random()*2400,.04,.35,pan,i*.07)},
    gulp(pan){for(let i=0;i<2;i++)tone('sine',240,640,.15,.35,pan,i*.24);noise('bandpass',1300,.4,.2,pan,0,1.4,380)},
    splash(pan,v=1){noise('bandpass',1800,.45,.3*v,pan,0,.8,420)},
    good(){[523,659,784,1047].forEach((f,i)=>tone('triangle',f,0,.28,.2,null,i*.08))},
    bad(){tone('square',220,180,.18,.07,null);tone('square',165,120,.32,.07,null,.18)},
    roar(pan,baby){if(!ok())return;const t=ctx.currentTime,b=baby?3.2:1,o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();
      o.type=o2.type='sawtooth';o.frequency.setValueAtTime(85*b,t);o.frequency.linearRampToValueAtTime(140*b,t+.25);o.frequency.linearRampToValueAtTime(60*b,t+1.1);
      o2.frequency.setValueAtTime(89*b,t);o2.frequency.linearRampToValueAtTime(55*b,t+1.1);f.type='lowpass';f.frequency.setValueAtTime(500,t);
      f.frequency.linearRampToValueAtTime(1500,t+.25);f.frequency.linearRampToValueAtTime(260,t+1.1);env(g,t,.08,baby?.18:.32,1);
      o.connect(f);o2.connect(f);f.connect(g);g.connect(out(pan));o.start(t);o2.start(t);o.stop(t+1.2);o2.stop(t+1.2);noise('bandpass',480*b,1,.14,pan,0,.7)},
    crack(){for(let i=0;i<6;i++)noise('highpass',3200,.03,.55,null,i*.1+Math.random()*.05)},
    chirp(pan){const f=2300+Math.random()*1600,n=2+Math.random()*3|0;for(let i=0;i<n;i++)tone('sine',f,f*1.35,.07,.045,pan,i*.11)},
    squeak(pan){tone('sine',1500,2300,.1,.09,pan)},
    tick(){tone('sine',1100,0,.04,.08,null)},
    click(){tone('triangle',620,0,.05,.09,null)},
    pop(pan){tone('sine',480,1300,.09,.2,pan)},
    growl(pan){noise('lowpass',150,.9,.3,pan,0,4,70);tone('sine',70,48,.8,.2,pan)},
    rumble(){noise('lowpass',90,2.5,.25,null,0,1)}}})();
/* Mở khoá âm thanh ở lần chạm đầu tiên và mỗi khi quay lại app (iOS/Android chặn âm thanh khi chưa chạm) */
let ttsWarm=false;
['touchend','click','keydown','pointerup'].forEach(ev=>addEventListener(ev,()=>{SFX.init();
  /* iOS chỉ cho đọc tiếng Anh sau khi đã đọc một lần trong lúc chạm: đọc một câu rỗng để mở khoá */
  try{ttsUnlock()}catch(e){}
  if(!ttsWarm){ttsWarm=true;try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}catch(e){}}},{capture:true,passive:true}));
document.addEventListener('visibilitychange',()=>{if(document.hidden)audioRelease();else setTimeout(()=>SFX.wake(),50)});
addEventListener('pagehide',()=>audioRelease());addEventListener('pageshow',e=>{if(e.persisted)setTimeout(()=>SFX.wake(),50)});

/* ================= Giọng đọc & nhận giọng (Claude) ================= */
function tryUse(n){return new Promise(res=>{let t=0;const iv=setInterval(()=>{if(window.claude&&window.claude.use){clearInterval(iv);window.claude.use(n).then(res,()=>res(null))}else if(++t>40){clearInterval(iv);res(null)}},150)})}
let tts=null,dict=null,spk=null;
tryUse('tts').then(t=>{tts=t});
function webDict(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return null;let rec=null,cP,cF,cS;
  return{onPartial(f){cP=f},onFinal(f){cF=f},onState(f){cS=f},
    start(){return new Promise((res,rej)=>{rec=new SR();rec.lang='en-US';rec.interimResults=true;rec.continuous=true;
      rec.onresult=e=>{let im='';for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i];if(r.isFinal)cF&&cF({text:r[0].transcript});else im+=r[0].transcript}cP&&cP({text:im})};
      rec.onstart=()=>{cS&&cS({state:'listening'});res()};rec.onerror=e=>{rej({code:e.error})};rec.onend=()=>{aSess('playback');cS&&cS({state:'idle',reason:'stopped'})};
      try{rec.start()}catch(e){rej(e)}})},
    stop(){try{rec&&rec.stop()}catch(e){}return Promise.resolve()}}}
const dictReady=tryUse('dictation').then(d=>(dict=d||webDict()));
/* Giọng đọc: phát file mp3 từ máy chủ (Cloudflare) bằng <audio> vì iPhone hay không đọc speechSynthesis; lỗi thì quay về giọng của máy */
/* Gọi máy chủ có giới hạn thời gian: mạng treo thì bỏ sau ms, không giữ kết nối mãi */
/* Hẹn giờ "đồng hồ khoẻ": chỉ tính thời gian khi trang còn chạy kịp (nhịp 250 ms không bị trễ quá 2,5 lần).
   Máy yếu đang vẽ 3D bận tới mức trang đứng hình vài giây thì mạng chưa chậm, chỉ là kết quả chưa kịp xử lý; đồng hồ thường sẽ hết giờ oan và rơi về giọng máy.
   Có trần cap (mặc định 4 lần ms) để mạng đứt thật vẫn dừng. Trả về hàm huỷ. */
function calm(ms,cb,cap=ms*4){let acc=0,last=performance.now();const t0=last,id=setInterval(()=>{const n=performance.now(),d=n-last;last=n;if(d<=625)acc+=d;if(acc>=ms||n-t0>=cap){clearInterval(id);cb()}},250);return()=>clearInterval(id)}
const fetchT=(u,o={},ms=8000)=>{const ac=new AbortController(),t=setTimeout(()=>ac.abort(),ms);return fetch(u,{...o,signal:ac.signal}).finally(()=>clearTimeout(t))};
const TTSU='https://sync.tway.dev/tts?t=';let ttsA=null,ttsOk=true,ttsN=0;
function ttsEl(){if(!ttsA){ttsA=new Audio();ttsA.setAttribute('playsinline','');ttsA.setAttribute('x-webkit-airplay','deny');ttsA.disableRemotePlayback=true;ttsA.preload='auto';
  /* Câu đọc xong là nhả file ngay: thẻ audio còn giữ file thì iOS cứ hiện trình phát "tway.dev" (nút phát, 0:00) ở màn hình khoá */
  ttsA.addEventListener('ended',()=>ttsFree());}return ttsA}
/* Nhả thẻ audio và xoá thông tin Đang phát (Now Playing) */
function ttsFree(){const a=ttsA;if(a){try{a.pause();a.removeAttribute('src');a.load()}catch(e){}}
  try{const m=navigator.mediaSession;if(m){m.metadata=null;m.playbackState='none';for(const k of['play','pause','previoustrack','nexttrack','seekbackward','seekforward','stop'])try{m.setActionHandler(k,null)}catch(e){}}}catch(e){}}
function audioRelease(){try{ttsN++;ttsFree()}catch(e){}try{SFX.sleep()}catch(e){}}
function ttsUnlock(){try{const a=ttsEl();if(a.dataset.u)return;a.dataset.u=1;a.src='data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAGAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';const p=a.play();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
/* Tiếng đọc nhanh hơn: tải mp3 bằng fetch rồi phát từ bộ nhớ (blob) thay vì để <audio> tự tải từ máy chủ.
   - iPhone tải <audio> qua đường riêng (xin từng khúc, chờ đệm) nên câu hỏi hiện ra rất lâu mới nghe tiếng, hay quá 7 giây rồi rơi về giọng máy.
   - Câu đã nghe được lưu vào Cache Storage (TTSC) nên lần sau phát ngay, mất mạng vẫn nghe được.
   - Câu hỏi vừa hiện là tải trước (ttsPre) luôn câu "Nghe đáp án", "Nghe đoạn văn" để bấm là nghe. */
const TTSC='tts-v4',ttsMem=new Map();let ttsTrim=0;
const ttsNorm=text=>String(text||'').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/_{2,}/g,'blank').replace(/[^A-Za-z0-9 .,!?'":;()\-]/g,' ').replace(/\s+/g,' ').trim().slice(0,220);
function ttsGet(t){let p=ttsMem.get(t);if(p)return p;
  p=(async()=>{const url=TTSU+encodeURIComponent(t);let c=null,r=null;
    try{c=await caches.open(TTSC);r=await c.match(url)}catch(e){c=null}
    if(!r){{const ac=new AbortController(),cx=calm(6000,()=>ac.abort());try{r=await fetch(url,{mode:'cors',signal:ac.signal})}finally{cx()}}if(!r.ok)throw new Error('http '+r.status);
      if(c){c.put(url,r.clone()).catch(()=>{});
        /* giữ tối đa ~400 câu (khoảng vài MB), xoá câu cũ nhất */
        if(!ttsTrim++)c.keys().then(ks=>{for(const k of ks.slice(0,Math.max(0,ks.length-400)))c.delete(k)}).catch(()=>{})}}
    const b=await r.blob();if(!b.size)throw new Error('empty');return{u:URL.createObjectURL(b),e:r.headers.get('x-tts-engine')||''}})();
  ttsMem.set(t,p);p.catch(()=>{if(ttsMem.get(t)===p)ttsMem.delete(t)});
  if(ttsMem.size>40){const k=ttsMem.keys().next().value,o=ttsMem.get(k);ttsMem.delete(k);o.then(x=>setTimeout(()=>URL.revokeObjectURL(x.u),60000),()=>{})}
  return p}
/* Tải trước một câu sẽ đọc (không phát) */
/* low=true: câu phụ (đáp án, đoạn văn), chờ các câu đang tải xong mới tải để không giành đường truyền của câu sắp đọc ngay (mạng điện thoại yếu) */
const ttsFly=new Set();
function ttsPre(text,low){if(tts||!ttsOk)return;const t=ttsNorm(text);if(!t)return;
  const go=()=>{const p=ttsGet(t);if(ttsFly.has(p))return;ttsFly.add(p);const d=()=>ttsFly.delete(p);p.then(d,d);p.catch(()=>{})};
  if(low&&ttsFly.size&&!ttsMem.has(t))Promise.allSettled([...ttsFly]).then(()=>{if(!tts&&ttsOk)go()});else go()}
/* Ngừng câu đang đọc (kể cả câu còn đang tải) */
function ttsStop(){ttsN++;try{ttsEl().pause()}catch(e){}}
function ttsPlay(text,fb){const t=ttsNorm(text);
  if(!t||!ttsOk){fb();return}const n=++ttsN,a=ttsEl();let done=false;
  const fail=why=>{if(done||n!==ttsN)return;done=true;try{a.pause()}catch(e){}window.__log&&__log('warn','tts: dùng giọng của máy ('+why+')',{why,online:navigator.onLine});window.__metric&&__metric('counter','tts.device_voice',1,'',{why});fb()};
  try{a.pause()}catch(e){}
  const wait=calm(6500,()=>fail('timeout'));
  const go=x=>{if(done||n!==ttsN)return;
    /* iPhone: sau khi dùng micro, tiếng hay bị đẩy ra loa thoại (rất nhỏ). Đặt lại phiên âm thanh 'playback' để phát ra loa ngoài */
    if(!micPn)aSess('playback');
    try{a.onerror=()=>fail('error');a.onplaying=()=>{done=true};a.src=x.u;
      /* Kokoro đã đọc chậm sẵn (speed 0.9) nên phát đúng tốc độ; giọng Aura hơi nhanh thì giảm nhẹ */
      a.playbackRate=x.e==='kokoro'?1:.95;try{a.preservesPitch=true}catch(e){}
      /* File đã nằm trong máy (blob) nên không còn chờ mạng: chỉ quay về giọng máy khi play() bị từ chối hoặc file lỗi.
         Không hẹn giờ ở đây: máy chậm báo 'playing' trễ thì sẽ thành đọc chồng hai giọng. */
      const p=a.play();if(p&&p.then)p.then(()=>{if(n===ttsN)done=true},e=>fail(e&&e.name||'play'))}catch(e){fail('exception')}};
  ttsGet(t).then(x=>{wait();go(x)},e=>{wait();if(n!==ttsN||done)return;
    if(!(e&&e.name==='AbortError')){ttsOk=false;setTimeout(()=>ttsOk=true,60000)}fail(e&&e.name==='AbortError'?'timeout':'error')})}
function say(text){
  if(VI_RE.test(String(text||'')))return; /* chữ có dấu tiếng Việt: giọng tiếng Anh sẽ đọc sai, không đọc */
  const fb=()=>{try{const S=speechSynthesis,go=()=>{try{const u=new SpeechSynthesisUtterance(text);const vs=S.getVoices(),v=vs.find(x=>/en[-_]GB/i.test(x.lang))||vs.find(x=>/^en/i.test(x.lang));u.lang=v?v.lang:'en-GB';if(v)u.voice=v;u.rate=.85;S.resume();S.speak(u)}catch(e){}};
    if(S.speaking||S.pending){S.cancel();setTimeout(go,150)}else go()}catch(e){}};
  if(tts)tts.speak(text,{language:'en',rate:.75}).catch(e=>{if(e&&e.code==='not_granted')tts=null;if(!e||e.code!=='viewer_stopped')ttsPlay(text,fb)});else ttsPlay(text,fb)}

/* ================= Renderer, trời, ánh sáng ================= */
const view=$('#view');
/* Đổi chương tại chỗ (soft.js): dùng lại bộ vẽ của lần trước để không phải dịch lại shader */
const R=window.__dinoR||(window.__dinoR=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'}));R.setRenderTarget(null);R.setScissorTest(false);R.autoClear=true;
R.setPixelRatio(Math.min(devicePixelRatio,coarse?1.5:2));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
R.shadowMap.autoUpdate=false;R.toneMapping=THREE.ACESFilmicToneMapping;
/* v2: máy không có card đồ hoạ (vẽ bằng CPU: SwiftShader, llvmpipe) chậm hẳn khi vẽ thêm vỏ viền khủng long: bỏ viền ở đó. ?vien=1 để bật lại (chụp ảnh) */
const OLON=(()=>{if(/[?&]vien=1(&|$)/.test(location.search))return true;try{const gl=R.getContext(),x=gl.getExtension('WEBGL_debug_renderer_info'),rn=String((x&&gl.getParameter(x.UNMASKED_RENDERER_WEBGL))||gl.getParameter(gl.RENDERER)||'');return!/swiftshader|llvmpipe|softpipe|software/i.test(rn)}catch(e){return true}})();R.toneMappingExposure=1.05;view.appendChild(R.domElement);
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0xcfe6ec,60,150);
/* v2: hook cho công cụ chụp ảnh và test (số draw call, tam giác, người chơi) */
window.__v2play={goto(n,a){gotoCh(n,a)},speak(){askSpeak(P[0])},zoom(f){views().forEach(i=>zoomBy(i,f))},hatch(n=1){for(let i=0;i<n;i++){const e=eggs.find(z=>!z.done);if(e){hatchWorld(e,P[0],true);babies[babies.length-1].fresh=true}}return babies.length},get R(){return R},get scene(){return scene},get P(){return P},get V2CH(){return V2CH},get HERD(){return HERD},get FST(){return FST},get WR(){return WR},get LMK(){return LMK},get cams(){return cams},get LODS(){return LODS},get prey(){return prey},get bushes(){return bushes},get paused(){return paused},get CHM(){return CHM},get babies(){return babies}};
const cams=[0,1].map(()=>new THREE.PerspectiveCamera(48,1,.3,700));
/* v2: LOD xa cho khủng long/con mồi (farLod): xa camera thì thay rig vài chục draw call bằng một mesh chụp sẵn */
const LODS=[],LOD_D=46;
const sky=new THREE.Mesh(new THREE.SphereGeometry(400,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:false,
  uniforms:{top:{value:new THREE.Color(0x2f86d4)},mid:{value:new THREE.Color(0xa9d8ef)},bot:{value:new THREE.Color(0xdcefe6)}},
  vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 top,mid,bot;varying vec3 vP;void main(){float h=vP.y;vec3 c=h>0.?mix(mid,top,pow(h,.55)):mix(mid,bot,min(1.,-h*5.));gl_FragColor=vec4(c,1.);}'}));
scene.add(sky);
scene.add(new THREE.HemisphereLight(0xe4f4ff,0x56713a,.75));
const SUNDIR=new THREE.Vector3(.55,.75,.35).normalize();
const sun=new THREE.DirectionalLight(0xfff0d2,1.7);sun.castShadow=true;sun.shadow.mapSize.set(coarse?1024:2048,coarse?1024:2048);
Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:1,far:160});sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;scene.add(sun,sun.target);
const dotTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
  r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.45,'rgba(255,255,255,.75)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const sunDisc=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xfff2c0,transparent:true,blending:THREE.AdditiveBlending,fog:false,depthWrite:false,toneMapped:false}));
sunDisc.userData.s=90;sunDisc.scale.setScalar(90);scene.add(sunDisc);
/* v2: mức Thấp không dùng shadow map (docs/3d-rules.md); thay bằng bóng tròn giả dưới chân khủng long và con mồi */
const BLOBS=[];let BLOBM=null;
function blobShadow(par,r){if(!BLOBM)BLOBM=new THREE.MeshBasicMaterial({map:dotTex,color:0x281e3c,transparent:true,opacity:.5,depthWrite:false});
  const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2,r*2),BLOBM);m.rotation.x=-Math.PI/2;m.position.y=.06;m.renderOrder=1;m.castShadow=m.receiveShadow=false;m.visible=false;par.add(m);BLOBS.push(m);return m}

/* ================= Tiện ích hình khối ================= */
const mats={};
function M(c,o){const k=c+(o?JSON.stringify(o):'');return mats[k]||(mats[k]=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.82},o||{})))}
function mesh(geo,c,x=0,y=0,z=0,p,o){const m=new THREE.Mesh(geo,c&&c.isMaterial?c:M(c,o));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;if(p)p.add(m);return m}
const nz=(x,y,z)=>Math.sin(x*3.1+y*1.7)*Math.cos(z*2.9+x*1.3)+.5*Math.sin(y*5.3+z*4.1);
function jit(g,a){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=1+nz(x,y,z)*a;p.setXYZ(i,x*n,y*n,z*n)}g.computeVertexNormals();return g}
/* v2 (chương đã đổi hình): khối cầu ít mặt hơn 28% để giữ ngân sách tam giác; V2LOD bật ở chỗ khai báo V2CH */
let V2LOD=false,SHADOWLESS=false;
const S=(r=1,w=18,h=14)=>new THREE.SphereGeometry(r,V2LOD?Math.max(6,Math.round(w*.72)):w,V2LOD?Math.max(4,Math.round(h*.72)):h);
/* Hai dòng số ngẫu nhiên: dòng 0 rải đúng như đảo cũ (giữa đảo giữ nguyên chỗ cây, đá, con mồi...), dòng 1 (RS=1) cho phần thêm
   ở vùng đất mới, để phần thêm không xô lệch thứ tự rnd() của đảo cũ. */
let seed=7,seed2=99991,RS=0;const rnd=()=>RS?(seed2=(seed2*16807)%2147483647)/2147483647:(seed=(seed*16807)%2147483647)/2147483647;
const sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};

/* ================= Chương ================= */
/* Danh sách chương (tên, mục tiêu, huy hiệu, thông tin bản đồ) nằm ở chapters.js, dùng chung với progress/words/sw */
const CHS=window.DINO_CHAPTERS,MAXCH=window.DINO_MAXCH;
/* ===== Đảo riêng: mã 7 ký tự = 4 ký tự ngẫu nhiên + 3 ký tự cấu hình (15 bit: cấp 2 bit, số người − 2 là 4 bit, chương 9 bit).
   Chương có tới 511 chỗ nên thêm chương không phải đổi kiểu mã. Mã chỉ ra chương mà bản game này chưa có thì coi là sai. ===== */
const DAOABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',DAOLV=[null,'starters','movers','flyers'],DAOLEN=7;
function daoParse(c){c=String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length!==DAOLEN||[...c].some(x=>!DAOABC.includes(x)))return null;
  const v=DAOABC.indexOf(c[4])*1024+DAOABC.indexOf(c[5])*32+DAOABC.indexOf(c[6]),lv=v&3,mx=((v>>2)&15)+2,ch=v>>6;if(mx>10||(ch&&!CHS[ch]))return null;return{code:c,lv:DAOLV[lv],ch,max:mx}}
function daoMake(lv,ch,mx){let r='';const a=new Uint32Array(4);crypto.getRandomValues(a);a.forEach(x=>r+=DAOABC[x%32]);const v=DAOLV.indexOf(lv||null)|((mx-2)<<2)|(ch<<6);return r+DAOABC[v>>10]+DAOABC[(v>>5)&31]+DAOABC[v&31]}
const daoFmt=c=>c.slice(0,4)+'-'+c.slice(4);
const daoDesc=d=>[d.lv?'chỉ '+({starters:'Starters',movers:'Movers',flyers:'Flyers'})[d.lv]:'mọi cấp',d.ch?'chỉ chương '+d.ch:'phiêu lưu tự do','tối đa '+d.max+' bạn'].join(' · ');
const DAO=(()=>{try{return daoParse(new URLSearchParams(location.search).get('dao'))}catch(e){return null}})();
/* Sự kiện theo mùa: Giáng sinh 15–31/12, Tết (khoảng 12 ngày trước tới 9 ngày sau mùng 1). Thử trước: ?event=xmas | ?event=tet | ?event=none */
const EVENT=(()=>{try{const q=new URLSearchParams(location.search).get('event');if(q==='xmas'||q==='tet')return q;if(q==='none')return null}catch(e){}
  const d=new Date(),m=d.getMonth()+1,dd=d.getDate(),y=d.getFullYear(),t=m*100+dd;if(m===12&&dd>=15)return'xmas';
  const T={2027:[125,215],2028:[115,203],2029:[202,220],2030:[122,210],2031:[111,201]}[y];return T&&t>=T[0]&&t<=T[1]?'tet':null})();
const EVN=EVENT==='xmas'?{name:'Giáng sinh',ic:'🎄',gift:'hộp quà',item:'santahat',words:[['Christmas tree','You put lights and a star on this tree in December.'],['present','You give this to a friend. It is in a box with pretty paper.'],['Santa Claus','He has a red coat and a white beard. He brings presents.'],['reindeer','This animal has big horns. It pulls Santa\'s sleigh.'],['snowman','You make this man from snow in winter.'],['star','It shines in the sky at night.'],['candle','It gives light. It is made of wax.'],['bell','It rings: ding dong!'],['stocking','A long sock. Santa puts presents in it.'],['card','You write a message on this and send it to a friend.'],['sleigh','Santa rides in this on the snow.'],['carol','A happy song we sing at Christmas.']]}
  :EVENT==='tet'?{name:'Tết',ic:'🧧',gift:'bao lì xì',item:'tetlantern',words:[['lucky money','Children get this in red envelopes at Tet.'],['lantern','A red light that hangs in the street at Tet.'],['peach blossom','Pink flowers on a tree at Tet.'],['apricot blossom','Yellow flowers that people buy at Tet.'],['firework','It goes up and bangs with bright colours in the sky.'],['family','Mum, dad, grandparents and children together.'],['rice cake','A square cake with rice and beans. People make it for Tet.'],['lion dance','People dance under a big lion with drums.'],['new clothes','Children wear these on the first day of Tet.'],['grandparents','Your mum\'s and dad\'s parents.'],['kumquat tree','A small tree with lots of little orange fruits.'],['Happy New Year','We say this on the first day of the year.']]}:null;
try{addEventListener('DOMContentLoaded',()=>{const m=document.getElementById('busyM');if(m&&EVENT)m.src='img/mascot-'+EVENT+'.svg'})}catch(e){}
let CH=1,URLCH=false;try{const u=+new URLSearchParams(location.search).get('ch');if(CHS[u]){CH=u;URLCH=sessionStorage.getItem('dinoNav')!==String(u)}}catch(e){}
/* đảo riêng khóa chương: luôn mở đúng chương đó */
if(DAO&&DAO.ch&&DAO.ch!==CH){let a={};try{a=JSON.parse(sessionStorage.getItem('dinoAuto')||'{}')||{}}catch(e){}gotoCh(DAO.ch,a)}
if(DAO&&DAO.ch)URLCH=false;
/* Tổ riêng của bé (?home=1, dino/ch/home.js): cảnh nhỏ riêng, nền là chương 1, không có nhiệm vụ chương, không chơi online */
const HOME=!DAO&&/[?&]home=1(&|$)/.test(location.search);if(HOME){CH=1;URLCH=false}
/* Thăm tổ bạn (?home=1&visit=<mã tổ 24 hex>): cùng cảnh Tổ, dựng theo tổ của bạn ấy (dino/ch/home.js) */
const VISIT=HOME&&(location.search.match(/[?&]visit=([0-9a-f]{24})(&|$)/)||[])[1]||'';
const CHC=CHS[CH];
/* Mở khóa: dinoUnl là chương cao nhất đã mở. Xong chương cuối (lúc đó chưa có chương sau) thì ghi dinoUnlEnd; khi có thêm chương
   mới, chương ngay sau đó tự mở. Bé đã xong chương 10 trước khi có dinoUnlEnd: có huy hiệu 10 và đã mở tới 10 thì tính như đã ghi. */
const unl=()=>{try{let u=+localStorage.getItem('dinoUnl')||1,e=+localStorage.getItem('dinoUnlEnd')||0;
  if(!e&&u>=10){for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('dinoBadges:')&&(JSON.parse(localStorage.getItem(k)||'[]')||[]).includes(10)){e=10;break}}}
  if(e&&CHS[e+1])u=Math.max(u,e+1);return Math.max(1,Math.min(MAXCH,u))}catch(e){return 1}};
const unlock=n=>{try{if(n>unl())localStorage.setItem('dinoUnl',n)}catch(e){}};
/* ===== Code riêng của chương (dino/ch/chN.js, chỉ tải khi mở chương đó; xem dino/ch/README.md) =====
   G là cổng vào game.js cho file chương: đọc qua getter nên dùng được cả những thứ khai báo sau dòng này (chỉ dùng trong móc,
   không dùng lúc tạo). Móc: build() dựng cảnh, tick(dt), evt(t) sự kiện theo giờ, cand(p,q,k) chỗ làm nhiệm vụ gần khủng long,
   act(p,c) bấm nút, world(k,i,p,pi,x) thay đổi thế giới chung, guide(p) chỉ đường, done() xong chương, intro chữ giới thiệu,
   snap()/apply(cx) trạng thái riêng để lưu và gửi online (khóa cx). Móc nào không có thì game chạy như cũ. */
const G={get THREE(){return THREE},get V2(){return window.V2},get CH(){return CH},get CHC(){return CHC},get LK(){return LK},get scene(){return scene},get P(){return P},get NET(){return NET},
  get mesh(){return mesh},get S(){return S},get hAt(){return hAt},get rnd(){return rnd},get RS(){return RS},set RS(v){RS=v?1:0},get freeSpot(){return freeSpot},get solids(){return solids},get WR(){return WR},get ISLK(){return ISLK},get AK(){return AK},get WR0(){return WR0},get LAKE(){return LAKE},get LMK(){return LMK},
  get FX(){return FX},get SFX(){return SFX},get panOf(){return panOf},get toast(){return toast},get floatText(){return floatText},get say(){return say},
  get ask(){return ask},get cheer(){return cheer},get makeQ(){return makeQ},get feed(){return feed},get world(){return world},get send(){return send},get has(){return has},get dist(){return dist},
  calm,get shells(){return shells},set shells(v){shells=v},get goalN(){return goalN},get castleUpd(){return castleUpd},get EVT(){return EVT},get sky(){return sky},get sun(){return sun},get HEMI(){return HEMI},get sunDisc(){return sunDisc},get jit(){return jit},get dotTex(){return dotTex},get emit(){return emit},get makeDino(){return makeDino},get animDino(){return animDino},get tSec(){return tSec},get DR(){return DR},get drNeed(){return drNeed},get makeOrderQ(){return makeOrderQ},get makeFlyQ(){return makeFlyQ},get bushes(){return bushes},get tree(){return tree},get makeTag(){return makeTag},get V2CH(){return V2CH},get babies(){return babies},get LAY(){return LAY},get CS(){return CS},get FLG(){return FLG},get shuffle(){return shuffle},get nearLmk(){return nearLmk},get water(){return water},get track(){return track},get vils(){return vils},get v2House(){return v2House},get BLDG(){return BLDG},get mergeStatic(){return mergeStatic},get coarse(){return coarse},get TIDE(){return TIDE},get nearNest(){return nearNest},get mapUpd(){return mapUpd},get LV(){return LV},get V2LOD(){return V2LOD},get WATER_Y(){return WATER_Y},get sm(){return sm},get makeCountQ(){return makeCountQ},get makeCritter(){return makeCritter},get G0(){return G0},get faceC(){return faceC},get villager(){return villager},get canopy(){return canopy},get blobShadow(){return blobShadow},get SHADOWLESS(){return SHADOWLESS},get DYNC(){return DYNC},get HOME(){return HOME},get VISIT(){return VISIT},get gotoCh(){return gotoCh},get misDraw(){return misDraw},get COLS(){return COLS},get HEX(){return HEX},get v2Baby(){return v2Baby},get turn(){return turn},get push(){return push},get ITEMS(){return ITEMS},get saveAll(){return saveAll},get KINDS(){return KINDS},get started(){return started},get paused(){return paused}};
const CHM=(()=>{const f=window.DCH&&window.DCH[HOME?'home':CH];if(!f){if(HOME)throw new Error('Chưa tải được Tổ của bạn. Kiểm tra mạng rồi mở lại.');if(CHC.mod)throw new Error('Chưa tải được code của chương '+CH+'. Kiểm tra mạng rồi mở lại.');return{}}return f(G)||{}})();
/* Kỹ năng rơi và biểu cảm của khủng long (dino/buff.js). Không tải được thì mọi móc là 1/không làm gì: luật như cũ */
const BUF=window.DinoBuff?DinoBuff(G,{get prey(){return prey},get cams(){return cams}}):{spd:()=>1,hun:()=>1,reach:()=>1,star:()=>1,sneak:()=>false,drop(){},mood(){},face(){},tick(){},net:()=>({}),rx(){},txt:p=>p.food<30?'Mệt mỏi':p.food>72?'Khỏe mạnh':'Hơi đói'};
const chSnap=()=>CHM.snap?CHM.snap():undefined,chPl=()=>CHM.pl?CHM.pl():[],chApply=s=>{if(s&&CHM.apply&&(s.cx!=null||(s.pl&&s.pl.length)))CHM.apply(s.cx,s)};
const hop=()=>{let a=[];try{a=JSON.parse(sessionStorage.getItem('dinoHop')||'[]')}catch(e){}const t=Date.now();a=a.filter(x=>t-x<60000);if(a.length>=2)return false;a.push(t);try{sessionStorage.setItem('dinoHop',JSON.stringify(a))}catch(e){}return true};
/* Chuyển màn (tải lại trang): hiện màn chờ và chặn bấm nhiều lần */
function busyShow(t){try{const b=document.getElementById('busy');if(!b)return;if(b.hidden){const x=document.getElementById('busyTxt');if(x&&t)x.textContent=t;const sm=b.querySelector('small');if(sm)sm.textContent='Chờ một chút nhé!';b.hidden=false}}catch(e){}}
addEventListener('pageshow',e=>{if(e.persisted){gotoCh.go=0;try{document.getElementById('busy').hidden=true}catch(x){}document.querySelectorAll('[data-busy]').forEach(b=>{b.disabled=false;b.removeAttribute('data-busy')})}});
function gotoCh(n,auto,dao){if(gotoCh.go)return;gotoCh.go=1;busyShow(auto&&auto.visit?'Đang sang thăm tổ bạn…':auto&&auto.home?'Đang về Tổ của bạn…':auto&&auto.scr==='scrHome'?'Đang về màn hình chính…':auto&&auto.scr==='scrMap'?'Đang mở bản đồ…':'Đang mở chương '+n+'…');if(dao===undefined)dao=DAO&&DAO.code;try{sessionStorage.setItem('dinoAuto',JSON.stringify(auto||{}));sessionStorage.setItem('dinoNav',String(n))}catch(e){}
  const q=[];if(n>1)q.push('ch='+n);if(dao)q.push('dao='+dao);if(auto&&auto.home)q.push('home=1');if(auto&&auto.home&&/^[0-9a-f]{24}$/.test(auto.visit||''))q.push('visit='+auto.visit);const url=location.pathname+(q.length?'?'+q.join('&'):'');
  /* đổi chương tại chỗ khi an toàn (không đảo riêng, không thăm tổ bạn, không đang online); còn lại tải lại trang như cũ */
  let net=true;try{net=!!(NET.peer||NET.role)}catch(e){}
  if(!dao&&!DAO&&!VISIT&&!(auto&&auto.visit)&&!net&&window.dinoSoft&&window.dinoSoft(url))return;
  location.href=url}
/* Chương 3: mốc và chỗ giấu kho báu (hướng cửa nhà: +z) */
const LMK=CHM.lmk||{};
const SLOTS=CHM.slots||{};
/* Khoảng cách rải đồ: n<N0 giữ đúng cách rải cũ trong bán kính cũ (đều theo bán kính, giữa đảo dày như trước); phần thêm rải
   đều theo diện tích ở vành mới [hi0, hi]. Cả hai nhánh gọi rnd() đúng một lần. */
const ringD=(n,N0,lo,hi0,hi)=>{const r=rnd();return n<N0||hi<=hi0?lo+r*(hi0-lo):Math.sqrt(hi0*hi0+r*(hi*hi-hi0*hi0))};
const nearLmk=(x,z,r)=>Object.values(LMK).some(L=>Math.hypot(x-L.x,z-L.z)<r)||Object.values(SLOTS).some(S=>Math.hypot(x-S[0],z-S[1])<r-2);
const HEMI=scene.children.find(o=>o.isHemisphereLight);
/* Mỗi chương một bảng màu riêng: mặt đất, bầu trời, sương, núi xa, cỏ, ánh nắng */
const TH={3:{a:0x2f7d46,b:0x1c5a34,sky:[0x3f8f9a,0x9fd6c4,0xc9e8d6],fog:0xb2d6c0,mt:0x2c5e48,gh:.3,gs:.6},
  4:{a:0x9aa24e,b:0x6e6a38,sky:[0x6d5fc4,0xf4b4a0,0xffe2c8],fog:0xf2cbb6,mt:0x6e5a8e,gh:.17,gs:.45,sun:0xffb184,si:1.45,hemi:0xffd6c2},
  5:{a:0xb2d046,b:0x86b232,sky:[0x2f96e8,0xffe6a0,0xfff5d8],fog:0xfff0cc,mt:0xd08f48,gh:.2,gs:.62,sun:0xfff0b0,si:1.85,rows:1},
  7:{a:0xbdb078,b:0x978c55,sky:[0x1f7fd8,0x8fcdf3,0xe6f3fb],fog:0xdde8f0,mt:0x7a90b4,gh:.15,gs:.35}}[CH]||null;
if(TH){const U=sky.material.uniforms;U.top.value.set(TH.sky[0]);U.mid.value.set(TH.sky[1]);U.bot.value.set(TH.sky[2]);scene.fog.color.set(TH.fog);
  if(TH.sun){sun.color.set(TH.sun);sunDisc.material.color.set(TH.sun)}if(TH.si)sun.intensity=TH.si;if(TH.hemi)HEMI.color.set(TH.hemi)}
if(CHM.atmo)CHM.atmo();
if(CHM.look)CHM.look(); /* màu trời, sương riêng của chương (móc) */
if(CHM.env)CHM.env();
if(CHM.sky){const k=CHM.sky,U=sky.material.uniforms;if(k.fog!=null)scene.fog.color.set(k.fog);for(const n of['top','mid','bot'])if(k[n]!=null)U[n].value.set(k[n]);if(k.near)scene.fog.near=k.near;if(k.far)scene.fog.far=k.far}
/* v2: three.js 0.180 tính ánh sáng theo đơn vị vật lý. Chương đã đổi sang hình v2 dùng số của dino/3d/src/render/look.js
   (style-cartoon: đèn chính, đèn trời, viền sáng, IBL từ bầu trời); chương còn hình v1 nhân cường độ cũ với π cho sáng như r128. */
const V2CH=!!(window.V2&&V2.ch.includes(CH));
/* v2: mức Cao giữ đủ mặt cho khối cầu, cây (mượt hơn v1 nhờ gộp mesh); mức Thấp mới giảm mặt. Đọc mức đồ họa sớm như applyQ */
const V2HI=(()=>{try{const v=localStorage.getItem('dinoQm');if(v==='high'||v==='low'||v==='ultra')return v!=='low';return sessionStorage.getItem('dinoQa')!=='low'}catch(e){return true}})();
V2LOD=V2CH&&!V2HI;
/* Mọi chương: cây, đá, bụi cỏ vẽ bằng code (dino/3d/src/world/jungle.js), gom vào một BatchedMesh, hiệu ứng theo chương; ?look=old để so */
const JG=V2CH&&!/[?&]look=old/.test(location.search)&&!!(V2.jungle&&V2.jungle.enable(true,{ch:CH,snow:CH===6,hi:V2HI}));
/* Máy quay bám sau lưng: tự xoay ra sau hướng khủng long đang đi, thấp và gần, nhìn trước mặt, góc rộng hơn khi chạy */
/* Máy quay bám sau lưng: mặc định bật ở mức Cao; mức Thấp mặc định nhìn từ trên như cũ (máy quay thấp thấy nhiều vật hơn, đo trên GitHub: chương 7 từ 94 lên 193 draw call), bé vẫn bật được bằng nút máy quay */
let CHASE=JG&&(()=>{try{const v=localStorage.getItem('dinoChase');return v?v!=='0':V2HI}catch(e){return V2HI}})();
if(V2CH){const L=V2.LOOK,K=L.lights,U=sky.material.uniforms;R.toneMappingExposure=L.toneMapping.exposure;
  /* các chương sau chương 1 giữ không khí riêng (màu nắng, trời, sương của v1), chỉ lấy tỉ lệ đèn và IBL của v2 */
  const MOOD=CH===1?null:{sc:sun.color.clone(),si:sun.intensity/1.7,hc:HEMI.color.clone(),hg:HEMI.groundColor.clone(),hi:HEMI.intensity/.75,
    u:[U.top.value.clone(),U.mid.value.clone(),U.bot.value.clone()],fog:scene.fog.color.clone(),sd:sunDisc.visible};
  sun.color.set(K.key.color);sun.intensity=K.key.intensity;HEMI.color.set(K.fill.sky);HEMI.groundColor.set(K.fill.ground);HEMI.intensity=K.fill.intensity;
  {const e=K.key.elevationDeg*Math.PI/180,a=K.key.azimuthDeg*Math.PI/180;SUNDIR.set(Math.cos(e)*Math.sin(a),Math.sin(e),Math.cos(e)*Math.cos(a))}
  {const e=K.rim.elevationDeg*Math.PI/180,a=K.rim.azimuthDeg*Math.PI/180,rim=new THREE.DirectionalLight(K.rim.color,K.rim.intensity);rim.position.set(Math.cos(e)*Math.sin(a),Math.sin(e),Math.cos(e)*Math.cos(a));scene.add(rim)}
  U.top.value.set(L.sky.zenith);U.bot.value.set(L.sky.horizon);U.mid.value.set(L.sky.zenith).lerp(new THREE.Color(L.sky.horizon),.55);scene.fog.color.set(L.fog.color);
  if(MOOD){sun.color.copy(MOOD.sc).lerp(new THREE.Color(K.key.color),.25);sun.intensity*=MOOD.si;HEMI.color.copy(MOOD.hc);HEMI.groundColor.copy(MOOD.hg).lerp(new THREE.Color(K.fill.ground),.5);HEMI.intensity*=MOOD.hi;
    U.top.value.copy(MOOD.u[0]);U.mid.value.copy(MOOD.u[1]);U.bot.value.copy(MOOD.u[2]);scene.fog.color.copy(MOOD.fog)}
  try{const pm=new THREE.PMREMGenerator(R),env=new THREE.Scene(),sk=sky.clone();sk.material=sky.material.clone();env.add(sk);
    const gr=new THREE.Mesh(new THREE.CircleGeometry(300,16),new THREE.MeshBasicMaterial({color:CHM.sky&&CHM.sky.gnd?CHM.sky.gnd:TH?TH.a:CHM.ground!=null?CHM.ground:0x7fbf62}));gr.rotation.x=-Math.PI/2;gr.position.y=-2;env.add(gr);
    scene.environment=pm.fromScene(env,.04,.1,1000).texture;scene.environmentIntensity=L.environmentIntensity;pm.dispose()}catch(e){}}
else{sun.intensity*=Math.PI;HEMI.intensity*=Math.PI}

/* Đảo nổi (móc isl, chương 9): đảo 0 là đảo chính, các đảo nhỏ bay quanh. hAt, push, makeFlyQ đọc danh sách này */
const ISL=CHM.isl||[];
/* ================= Địa hình ================= */
/* Đảo rộng gấp 5 về diện tích (Tung chọn 17/12): bán kính x√5. Chương có địa hình riêng đặt islk để tự chỉnh. */
const ISLK=CHM.islk??Math.sqrt(5),AK=ISLK*ISLK,WR0=CHM.wr||80,WR=WR0*ISLK,
  /* con mồi, bụi quả, rương: x3 (không x5: vùng giữa vẫn đông hơn, mỗi con mồi vài draw call khi ở gần) */NPREY=CHM.nprey??Math.round(28*Math.min(AK,3)),NBUSH=CHM.nbush??Math.round(24*Math.min(AK,3)),NCHEST=CHM.nchest??Math.round(8*Math.min(AK,3)),LAKE=CHM.lake||{x:-16,z:-10,r:6.4,shore:9.2},NESTS=CHM.nests||[{x:9,z:7},{x:-32,z:26},{x:34,z:-26},{x:-6,z:-44}],NEST=NESTS[0],WATER_Y=-.42;
/* Đảo nổi giãn theo ISLK: đảo chính rộng như WR, đảo nhỏ dời ra xa (giữ bán kính) để không bị đảo chính nuốt */
if(ISL.length&&ISLK!==1&&!ISL.k){ISL.k=1;ISL.forEach((I,i)=>{I.x*=ISLK;I.z*=ISLK;if(!i)I.r*=ISLK})}
const nearNest=(x,z,r)=>NESTS.some(N=>Math.hypot(x-N.x,z-N.z)<r);
function hAt(x,z){const d=Math.hypot(x,z);let h=.35*Math.sin(x*.15)*Math.cos(z*.13)+.18*Math.sin(x*.31+z*.17);
  if(CHM.lift)h+=CHM.lift(x,z,d);
  const ld=Math.hypot(x-LAKE.x,z-LAKE.z);if(ld<LAKE.r+1.5){const t=sm((LAKE.r+1.5-ld)/3);h=h*(1-t)-.9*t}
  if(ISL.length){let f=0;for(const I of ISL){const di=Math.hypot(x-I.x,z-I.z);f=Math.max(f,sm((I.r-di)/3+.5))}return h*f-26*(1-f)}
  if(!CHM.coast&&d>WR+2)h+=(d-WR-2)*.5*(.6+.4*Math.sin(x*.21)*Math.cos(z*.17));return h}
/* Đất: đảo rộng (diện tích x5 từ 17/12) nên chia CxC mảnh để camera chỉ vẽ mảnh trong tầm nhìn; pháp tuyến tính từ hAt
   (không dùng computeVertexNormals từng mảnh) để chỗ nối giữa các mảnh không lộ đường. Mật độ lưới giữ như cũ (~3,45 m/ô). */
/* v2: bóng chân cây, đá, nhà nướng vào một ảnh phủ đảo (contact.js), đất và cỏ đọc ảnh này */
if(V2CH&&V2.contact)V2.contact.begin(WR,{hi:V2HI});
{const SZ=(WR+110)*2,C=WR>120?4:1,CS2=SZ/C,TS=Math.round((coarse||V2CH?110:160)*SZ/380/C),gm=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
 /* v2: vân đất theo toạ độ thế giới (mảng lớn + hạt nhỏ, mức Cao có thêm gồ ghề), không lặp ô, không thêm draw call */
 if(V2CH)V2.microDetail(gm,{macro:.3,micro:CHM.grain?CHM.grain[0]:CHM.smooth?.1:.18,scale:CHM.grain?CHM.grain[1]:2.4,bump:V2HI?.9:0});
 if(JG&&V2.jungle.fx().dapple)V2.jungle.dapple(gm);
 if(V2CH&&V2.contact)V2.contact.apply(gm);
 for(let ci=0;ci<C*C;ci++){const g=new THREE.PlaneGeometry(CS2,CS2,TS,TS);g.rotateX(-Math.PI/2);g.translate(-SZ/2+CS2*((ci%C)+.5),0,-SZ/2+CS2*(((ci/C)|0)+.5));const p=g.attributes.position,col=[],nr=g.attributes.normal;
 const ROW=new THREE.Color(0xe2c35a),SOILC=new THREE.Color(CHM.soil?CHM.soil[0]:0),TINT=CHM.tint?new THREE.Color(CHM.tint[0]):null,MEAD=new THREE.Color(0x9ad15a),A=new THREE.Color(TH?TH.a:0x6cbd45),B=new THREE.Color(TH?TH.b:0x467f2c),SAND=new THREE.Color(0xd9c58a),DIRT=new THREE.Color(0x8f7048),ROCK=new THREE.Color(0x8a8477),c=new THREE.Color();
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),h=hAt(x,z);p.setY(i,h);
   c.copy(A).lerp(B,.5+.5*Math.sin(x*.21+Math.cos(z*.17)*2)*Math.cos(z*.19)+(Math.random()-.5)*.15);
   if(TH&&TH.rows&&Math.hypot(x,z)>22)c.lerp(ROW,sm(Math.sin(x*.9+z*.25)*2)*.45);
   if(TINT)c.lerp(TINT,CHM.tint[1]+(Math.random()-.5)*CHM.tint[2]);if(CHM.soil)c.lerp(SOILC,CHM.soil[1]+(Math.random()-.5)*CHM.soil[2]);if(ISL.length&&h<-.8)c.lerp(DIRT,sm((-h-.8)/2))
   if(CHM.paint)CHM.paint(c,x,z,h);
   const ld=Math.hypot(x-LAKE.x,z-LAKE.z);if(ld<LAKE.r+2.8)c.lerp(SAND,sm((LAKE.r+2.8-ld)/1.5));
   const nd=Math.min(...NESTS.map(N=>Math.hypot(x-N.x,z-N.z)));if(nd<3.6)c.lerp(DIRT,sm((3.6-nd)/1.5)*.8);
   if(h>4)c.lerp(ROCK,sm((h-4)/6)*.7);col.push(c.r,c.g,c.b);
   if(C>1){const e=CS2/TS,hx=hAt(x+e,z)-hAt(x-e,z),hz=hAt(x,z+e)-hAt(x,z-e),l=Math.hypot(hx,2*e,hz);nr.setXYZ(i,-hx/l,2*e/l,-hz/l)}}
 g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));if(C>1)g.computeBoundingSphere();else g.computeVertexNormals();
 const gr=new THREE.Mesh(g,gm);gr.receiveShadow=true;scene.add(gr)}}
const water=new THREE.Mesh(new THREE.CircleGeometry(LAKE.r+.9,64),new THREE.MeshStandardMaterial({color:0x2f9bc9,roughness:.08,metalness:.25,transparent:true,opacity:.86}));
water.rotation.x=-Math.PI/2;water.position.set(LAKE.x,WATER_Y,LAKE.z);water.receiveShadow=true;scene.add(water);if(V2CH)V2.waterMat(water.material,(LAKE.r+.9)*2,{tile:3.5});
const glint=new THREE.Mesh(new THREE.CircleGeometry(LAKE.r-.8,48),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.08,depthWrite:false}));
glint.rotation.x=-Math.PI/2;glint.position.set(LAKE.x,WATER_Y+.01,LAKE.z);scene.add(glint);
const TIDE={T:80,H:16,on:0,lv:0,hits:0,won:false,beat:-1};
const wrNow=()=>WR-(CHM.wrCut?CHM.wrCut():0);
if(CHM.sea)CHM.sea(); /* biển quanh đảo (chương 2) */
const S0=scene.children.length;
for(let k=0;k<7;k++){const a=rnd()*6.3,d=1+rnd()*(LAKE.r-2.2),l=mesh(new THREE.CircleGeometry(.45+rnd()*.25,14,.4,5.6),0x3f8f3a,LAKE.x+Math.cos(a)*d,WATER_Y+.03,LAKE.z+Math.sin(a)*d);
  l.rotation.x=-Math.PI/2;l.rotation.z=rnd()*6;l.castShadow=false;scene.add(l);if(k%3===0)mesh(S(.1,8,6),0xffb3d1,l.position.x,WATER_Y+.1,l.position.z,scene)}
for(let k=0;k<26;k++){const a=rnd()*6.3,d=LAKE.r+.2+rnd()*1.1,x=LAKE.x+Math.cos(a)*d,z=LAKE.z+Math.sin(a)*d,y=hAt(x,z),h=1+rnd()*.8;
  const r=mesh(new THREE.CylinderGeometry(.025,.035,h,4),0x6b8f3a,x,y+h/2,z,scene);r.rotation.z=(rnd()-.5)*.25;if(k%2)mesh(new THREE.CylinderGeometry(.07,.07,.3,6),0x6a4326,x,y+h-.1,z,scene)}

/* Núi lửa & núi xa */
if(!CHM.noFar){const volG=jit(new THREE.ConeGeometry(30,30,28,6,true),.05);const vol=mesh(volG,0x5e5049,14,12,-165);vol.receiveShadow=false;scene.add(vol)}
if(!CHM.noFar&&!CHM.roof)mesh(new THREE.CylinderGeometry(4.5,5.2,1.2,20),new THREE.MeshBasicMaterial({color:0xff5a1f,fog:false}),14,26.8,-165,scene);
for(const[x,z,r,h]of[[-105,-120,30,26],[-150,-45,26,20],[120,-110,32,28],[150,15,24,18],[-125,80,26,18],[65,135,28,20],[-30,150,24,16]]){if(CHM.noFar)break;const m=mesh(jit(new THREE.ConeGeometry(r,h*(CHM.mtn?CHM.mtn[0]:1),18,4),.06),CHM.mt?CHM.mt:CHM.mtn?CHM.mtn[2]:CHM.mt!=null?CHM.mt:TH?TH.mt:0x5f8a4c,x,h*(CHM.mtn?CHM.mtn[1]:.5)-1,z);m.castShadow=false;scene.add(m)}

/* Mây */
const clouds=[];for(let k=0;k<(CHM.roof?0:CHM.clouds||10);k++){const g=new THREE.Group();const n=4+rnd()*4|0;
  for(let i=0;i<n;i++){const s=mesh(jit(new THREE.IcosahedronGeometry(1,V2LOD?1:2),.06),0xffffff,i*2.2-n,rnd()*1.2,rnd()*2,g,{roughness:1,emissive:0x8899aa,emissiveIntensity:.25});s.scale.setScalar(2+rnd()*2);s.castShadow=false}
  g.position.set(rnd()*360-180,40+rnd()*16,rnd()*320-200);if(V2CH)V2.mergeGroup(g,g.children[0].material);g.userData.dyn=1;scene.add(g);clouds.push(g)}

/* ================= Cây, đá, cỏ, hoa ================= */
const solids=[];
const CANOPY=[[0xf7a8c4,0xf48fb1,0xfbc4d8,0xffd6e6],[0xe8742c,0xd9482f,0xf2b134,0xc8412a],[0xf2c94c,0xe8b23a,0xffd96a,0xd9a326],[0xa784d8,0x9370db,0xb99ae6,0x8a6fcf],[0x8fd16a,0x7cc35a,0xa6dd7c,0x6fb84c]];
/* v2: tán cây ít khối hơn (60%) nhưng mỗi khối to hơn, giữ dáng tán mà bớt tam giác */
function canopy(g,s,cols,n,h,spread){const k=V2LOD?Math.max(3,Math.round(n*.6)):n,gr=V2LOD?Math.sqrt(n/k):1;
  for(let i=0;i<k;i++){const c=mesh(jit(new THREE.IcosahedronGeometry(1,V2LOD?1:2),.12),cols[i%cols.length],(rnd()-.5)*spread*s,h*s+rnd()*1.3*s,(rnd()-.5)*spread*s,g);c.scale.setScalar((1+rnd()*.6)*s*gr)}}
/* Mỗi vùng một nhóm cây: Việt Nam (rừng rậm), châu Âu (làng nấm), châu Phi (thung lũng), Bắc Mỹ (thị trấn) */
const FLORA={3:['bamboo','bamboo','banana','areca','banyan','banana','areca','bamboo'],4:['oak','oak','birchE','cypress','oak','birchE','cypress','shroom'],
  5:['acacia','acacia','baobab','acacia','mango','baobab','acacia','mango'],7:['maple','maple','pine','spruce','maple','redwood','pine','maple']}[CH]||null;
function flora(g,k,s){const T=(r0,r1,h,c,x=0,z=0)=>mesh(new THREE.CylinderGeometry(r0*s,r1*s,h*s,8),c,x,h*s/2,z,g);
  const blob=(c,x,y,z,r,sy=1)=>{const m=mesh(jit(new THREE.IcosahedronGeometry(1,V2LOD?1:2),.12),c,x*s,y*s,z*s,g);m.scale.set(r*s,r*s*sy,r*s);return m};
  if(k==='bamboo'){const n=5+(rnd()*4|0);for(let i=0;i<n;i++){const a=rnd()*6.3,d=rnd()*.9,h=5+rnd()*3,x=Math.cos(a)*d,z=Math.sin(a)*d,cl=[0x6fae3a,0x86c046,0x5e9a32][i%3];
      const st=mesh(new THREE.CylinderGeometry(.09*s,.11*s,h*s,6),cl,x*s,h*s/2,z*s,g);st.rotation.z=(rnd()-.5)*.18;
      if(!V2LOD)for(let j=1;j<h;j+=1.1)mesh(new THREE.CylinderGeometry(.12*s,.12*s,.08*s,6),0x4f7f2a,x*s,j*s,z*s,g).castShadow=false;/* v2 mức Thấp: bỏ đốt tre (nhỏ, tốn tam giác) */
      for(let j=0;j<4;j++){const lf=mesh(new THREE.ConeGeometry(.16*s,1.4*s,4),0x5fa83a,x*s,(h-.4-j*.6)*s,z*s,g);lf.rotation.set(0,j*1.6+i,1.25);lf.scale.z=.25;lf.castShadow=false}}return}
  if(k==='banana'){T(.16,.24,2.2,0x7f9a4a);for(let i=0;i<7;i++){const lf=new THREE.Group();lf.position.y=2.2*s;lf.rotation.y=i*.9;g.add(lf);
      const tx=-.5-rnd()*.3;if(V2CH){const fg=V2.frondGeo(2.9*s,.42*s,V2LOD?5:8);fg.rotateY(-Math.PI/2);const l=mesh(fg,[0x5fb043,0x4f9e3a][i%2],0,0,0,lf);l.rotation.x=tx-.3;l.castShadow=false;continue}const l=mesh(new THREE.BoxGeometry(.7*s,.04*s,2.6*s),[0x5fb043,0x4f9e3a][i%2],0,0,1.2*s,lf);l.rotation.x=tx;l.geometry.translate(0,0,0)}
    mesh(S(.22*s,8,6),0x7a3a5a,.25*s,1.9*s,.2*s,g);return}
  if(k==='areca'){const h=7+rnd()*2;T(.11,.14,h,0x9a8f7a);for(let i=0;i<8;i++){const lf=new THREE.Group();lf.position.y=h*s;lf.rotation.y=i*.8;g.add(lf);
      const rz=rnd()*.3;if(V2CH){const l=mesh(V2.frondGeo(2.6*s,.42*s,V2LOD?5:8),0x4c9e3f,0,0,0,lf);l.rotation.z=.2+rz;l.castShadow=false;continue}const l=mesh(new THREE.ConeGeometry(.28*s,2.4*s,4),0x4c9e3f,0,0,0,lf);l.geometry.translate(0,1.2*s,0);l.rotation.z=1.1+rz;l.scale.z=.22}
    for(let i=0;i<4;i++)mesh(S(.12*s,8,6),0xe8a020,Math.cos(i*1.6)*.25*s,(h-.4)*s,Math.sin(i*1.6)*.25*s,g);return}
  if(k==='banyan'){T(.7,1,3.4,0x7a6248);for(let i=0;i<6;i++){const a=i*1.05,r=1.6+rnd();const rt=mesh(new THREE.CylinderGeometry(.05*s,.08*s,3.6*s,5),0x8a7258,Math.cos(a)*r*s,1.8*s,Math.sin(a)*r*s,g);rt.castShadow=false}
    for(let i=0;i<7;i++){const a=i*.9;blob([0x2f7d3a,0x3a8f42,0x276b33][i%3],Math.cos(a)*1.9,4.2+rnd()*.8,Math.sin(a)*1.9,1.8,.6)}blob(0x33853e,0,5,0,2.2,.6);return}
  if(k==='oak'){const tr=T(.45,.7,2.6,0x5a4430);for(const[x,y,z,r]of[[0,4.2,0,2.3],[1.7,3.7,.4,1.6],[-1.6,3.8,-.3,1.7],[.3,3.6,1.6,1.5],[-.2,3.7,-1.6,1.5],[.6,5,-.4,1.5]])blob([0x3f6e2a,0x4a7d32,0x355f24][Math.abs(x*3|0)%3],x,y,z,r,.8);return}
  if(k==='birchE'){const h=6+rnd()*2;T(.13,.18,h,0xf2efe6);for(let i=0;i<8;i++){const m=mesh(new THREE.BoxGeometry(.2*s,.05*s,.05*s),0x2b2b2b,0,(.6+i*.65)*s,.15*s,g);m.rotation.y=i*1.3;m.castShadow=false}
    for(let i=0;i<4;i++)blob([0xd9c24a,0xe8b23a,0xa6c94c][i%3],(rnd()-.5)*1.4,h*.65+i*.6,(rnd()-.5)*1.4,.9,1.3);return}
  if(k==='cypress'){T(.12,.16,1,0x5a4430);const c=mesh(jit(new THREE.SphereGeometry(1,12,10),.06),0x2d5a32,0,4.2*s,0,g);c.scale.set(.75*s,3.6*s,.75*s);return}
  if(k==='shroom'){T(.3,.42,2,0xf4ecdc);const cap=mesh(new THREE.SphereGeometry(1.5*s,20,12,0,Math.PI*2,0,Math.PI/2),0xd93b3b,0,1.9*s,0,g);cap.scale.y=.7;
    for(let i=0;i<9;i++){const a=i*.7,r=(.5+(i%3)*.35)*s;mesh(S(.13*s,8,6),0xffffff,Math.cos(a)*r,1.9*s+Math.sqrt(Math.max(0,2.25*s*s-r*r))*.7,Math.sin(a)*r,g)}return}
  if(k==='acacia'){const h=3.6+rnd();const tr=T(.14,.22,h,0x6b5238);tr.rotation.z=(rnd()-.5)*.25;
    for(const sx of[-1,1]){const b=mesh(new THREE.CylinderGeometry(.08*s,.12*s,2*s,6),0x6b5238,sx*.6*s,(h-.2)*s,0,g);b.rotation.z=-sx*.7}
    const top=mesh(jit(new THREE.CylinderGeometry(3.2*s,2.6*s,.7*s,14),.15),0x6f8f2e,0,(h+.6)*s,0,g);top.scale.z=.85;
    mesh(jit(new THREE.CylinderGeometry(2.2*s,2.6*s,.45*s,12),.15),0x86a83a,.3*s,(h+1.05)*s,.2*s,g);return}
  if(k==='baobab'){const tr=mesh(jit(new THREE.CylinderGeometry(.9*s,1.25*s,4.6*s,12),.05),0x9c8268,0,2.3*s,0,g);
    for(let i=0;i<6;i++){const a=i*1.05,b=mesh(new THREE.CylinderGeometry(.08*s,.18*s,1.6*s,6),0x8a7058,Math.cos(a)*.6*s,5*s,Math.sin(a)*.6*s,g);b.rotation.set(Math.sin(a)*.7,0,-Math.cos(a)*.7);
      blob(0x7f9a3a,Math.cos(a)*1.2,5.8,Math.sin(a)*1.2,.55,.6)}return}
  if(k==='mango'){T(.28,.4,2.2,0x5c4030);for(const[x,y,z,r]of[[0,3.6,0,1.9],[1.3,3.2,.3,1.3],[-1.2,3.3,-.4,1.3]])blob(0x2f6e2a,x,y,z,r,.85);
    for(let i=0;i<9;i++){const a=rnd()*6.3,r=(1.2+rnd()*.6);mesh(S(.17*s,8,6),0xf2b233,Math.cos(a)*r*s,(2.8+rnd()*1.2)*s,Math.sin(a)*r*s,g,{roughness:.4}).scale.y=1.3}return}
  if(k==='maple'){T(.28,.42,2.6,0x5a3a26);const pal=[[0xd9481f,0xe8642a,0xc93a1a],[0xf2a23a,0xe88a1f,0xf7c04a],[0xb8322a,0xd9482f,0xe0642f]][rnd()*3|0];
    for(const[x,y,z,r]of[[0,4,0,1.9],[1.2,3.6,.3,1.3],[-1.1,3.7,-.3,1.4],[0,4.9,.2,1.3],[.2,3.5,-1.2,1.2]])blob(pal[Math.abs(x*7|0)%3],x,y,z,r);return}
  if(k==='pine'){T(.16,.26,2,0x5a3b24);for(let i=0;i<4;i++)mesh(jit(new THREE.ConeGeometry((1.7-i*.35)*s,(2.2-i*.3)*s,9,2),.07),[0x1f5a32,0x24663a,0x2b7242,0x317c48][i],0,(2.4+i*1.15)*s,0,g);return}
  if(k==='spruce'){T(.14,.22,1.2,0x5a3b24);for(let i=0;i<5;i++)mesh(jit(new THREE.ConeGeometry((1.5-i*.26)*s,(1.8-i*.2)*s,9,2),.07),[0x3c6f7a,0x427a84,0x4a858e][i%3],0,(1.6+i*.95)*s,0,g);return}
  if(k==='redwood'){const h=8+rnd()*2;T(.32,.5,h,0x8a4a2e);for(let i=0;i<5;i++)mesh(jit(new THREE.ConeGeometry((1.2-i*.18)*s,1.6*s,9,2),.07),0x2a5a32,0,(h-3.2+i*1.1)*s,0,g);return}}
/* v2: thay hình v1 bằng mẫu của skill (src/world/kitdecor.js) SAU khi code v1 đã chạy xong, để chuỗi số ngẫu nhiên rnd()
   (vị trí mọi thứ trên đảo, phải giống hệt người chơi v1 cùng đảo online) không đổi. Màu lá lấy từ khối cao nhất của bản v1. */
function kitSwap(g,kind,sc){if(!V2CH)return;g.updateMatrixWorld(true);let top=null,ty=-1e9;const v=new THREE.Vector3();
  g.traverse(m=>{if(m.isMesh&&m.material.color){m.getWorldPosition(v);if(v.y>ty){ty=v.y;top=m}}});
  const color=top?top.material.color.getHex():0x4aa043,seed=1+Math.abs(Math.round(g.position.x*7+g.position.z*13))%4;
  [...g.children].forEach(c=>{g.remove(c);c.traverse(o=>{if(o.geometry)o.geometry.dispose()})});
  const m=V2.kitMesh(kind,{seed,color,lite:V2LOD});m.scale.setScalar(sc);g.add(m)}
function tree(x,z,big){const g=new THREE.Group(),y=hAt(x,z);g.position.set(x,y,z);g.rotation.y=rnd()*6;const s=(.85+rnd()*.6)*(big?1.2:1);
  if(FLORA){const k=FLORA[(rnd()*FLORA.length)|0];flora(g,k,s);if(JG&&V2.jungle.KINDS[k]&&V2.jungle.take(g,k,s,k==='shroom'?0xd93b3b:null))return s;if(k==='maple')kitSwap(g,'round',s*2);else if(k==='pine'||k==='spruce')kitSwap(g,'conifer',s*1.6);scene.add(g);return s}
  const t=CHM.tone?CHM.tone[(rnd()*CHM.tone.length)|0]:CHM.palm?(rnd()<CHM.palm?.95:rnd()):rnd();let kk='round',lt=null,kv=null;/* kk, lt, kv: loài, màu lá, dáng cho cây vẽ bằng code (JG) */
  if(t<.26){const tr=mesh(new THREE.CylinderGeometry(.22*s,.42*s,3*s,8),0x6e4a2f,0,1.5*s,0,g);tr.rotation.z=(rnd()-.5)*.1;canopy(g,s,[0x3f8f3a,0x4aa043,0x357a33,0x5aa84a],5,3.4,1.8);lt=0x4aa043}
  else if(t<.44){const pal=CANOPY[(rnd()*4)|0];lt=pal[1];const tr=mesh(new THREE.CylinderGeometry(.2*s,.38*s,2.8*s,8),0x5c3b26,0,1.4*s,0,g);tr.rotation.z=(rnd()-.5)*.12;canopy(g,s,pal,6,3.2,2)}
  else if(t<.54){const tr=mesh(new THREE.CylinderGeometry(.16*s,.22*s,4.2*s,8),0xf2efe6,0,2.1*s,0,g);
    for(let i=0;i<6;i++){const m=mesh(new THREE.BoxGeometry(.2*s,.05*s,.05*s),0x2b2b2b,0,(.6+i*.6)*s,.2*s,g);m.rotation.y=i*1.3;m.castShadow=false}
    const bp=rnd()<.5?CANOPY[4]:CANOPY[2];kk='birch';lt=bp[1];canopy(g,s*.8,bp,5,5.2,1.3)}
  else if(t<.72){mesh(new THREE.CylinderGeometry(.18*s,.3*s,1.6*s,8),0x5a3b24,0,.8*s,0,g);const blue=rnd()<.35;kk='conifer';lt=blue?0x377f7c:0x33803e;
    for(let i=0;i<3;i++)mesh(jit(new THREE.ConeGeometry((1.9-i*.5)*s,(2.6-i*.4)*s,10,2),.07),blue?[0x2f6e6e,0x377f7c,0x41908a][i]:[0x2c6e36,0x33803e,0x3c8f45][i],0,(2.1+i*1.25)*s,0,g)}
  else if(t<.82){const tr=mesh(new THREE.CylinderGeometry(.2*s,.34*s,2.2*s,8),0x6b4a2f,0,1.1*s,0,g);tr.rotation.z=(rnd()-.5)*.15;canopy(g,s*.9,[0x4f9e3f,0x5aac48,0x469436],4,2.6,1.6);
    const fi=(rnd()*3)|0,fc=[0xff8c1a,0xe23b3b,0xffd23f][fi];kk='fruit';lt=0x4f9e3f;kv=fi;for(let i=0;i<10;i++){const a=rnd()*6.3,r=(1+rnd()*.6)*s;mesh(S(.16*s,10,8),fc,Math.cos(a)*r,(2.6+rnd()*1.4)*s,Math.sin(a)*r,g,{roughness:.4})}}
  else if(t<.9){const red=rnd()<.6;kk='shroom';lt=red?0xd93b3b:0x4a7fd6;mesh(new THREE.CylinderGeometry(.3*s,.42*s,2*s,12),0xf4ecdc,0,1*s,0,g);
    const cap=mesh(new THREE.SphereGeometry(1.5*s,20,12,0,Math.PI*2,0,Math.PI/2),red?0xd93b3b:0x4a7fd6,0,1.9*s,0,g);cap.scale.y=.7;
    for(let i=0;i<9;i++){const a=i*.7,r=(.5+(i%3)*.35)*s,yy=Math.sqrt(Math.max(0,1.5*1.5*s*s-r*r))*.7;mesh(S(.13*s,8,6),0xffffff,Math.cos(a)*r,1.9*s+yy,Math.sin(a)*r,g)}}
  else{kk='palm';lt=0x4c9e3f;let px=0,py=0;for(let i=0;i<6;i++){const sg=mesh(new THREE.CylinderGeometry(.17*s,.21*s,.8*s,8),0x8a6a45,px,py+.4*s,0,g);sg.rotation.z=-.08*i;px+=.06*i*s;py+=.78*s}
    for(let i=0;i<7;i++){const lf=new THREE.Group();lf.position.set(px,py,0);lf.rotation.y=i*.9;g.add(lf);if(V2CH){const l=mesh(V2.frondGeo(3*s,.5*s,V2LOD?5:8),[0x4c9e3f,0x5aae48][i%2],0,0,0,lf);l.rotation.z=.3;l.castShadow=false;continue}const l=mesh(new THREE.ConeGeometry(.3*s,2.6*s,4),0x4c9e3f,0,0,0,lf);l.geometry.translate(0,1.3*s,0);l.rotation.z=1.25;l.scale.z=.25}
    for(let i=0;i<3;i++)mesh(S(.16*s,8,6),0x7a5a2a,px+(i-1)*.18,py-.15,.15,g)}
  if(JG&&V2.jungle.take(g,kk,s,lt,kv))return s
  if(t<.44)kitSwap(g,'round',s*1.9);else if(t>=.54&&t<.72)kitSwap(g,'conifer',s*1.55);
  scene.add(g);return s}
for(let n=0,t=0,N0=CHM.trees?CHM.trees[0]:125,NT=N0*Math.min(AK,3)|0;/* vùng mới thưa cây hơn giữa đảo: đất trống để đi khám phá, mức Cao bớt tam giác */n<NT&&t<4000*AK;t++){RS=n>=N0||t>=4000?1:0;const a=rnd()*6.28,d=ringD(n,N0,8,WR0-1,WR-1),x=Math.cos(a)*d,z=Math.sin(a)*d;
  if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.shore+2||nearNest(x,z,6)||nearLmk(x,z,6.5)||Math.hypot(x,z)<(CHM.trees?CHM.trees[1]:6)||solids.some(s=>Math.hypot(s.x-x,s.z-z)<4))continue;
  const s=tree(x,z);solids.push({x,z,r:.6*s});n++}RS=0;
for(let n=0;n<(CHM.coast||CHM.noFar||CHM.farTrees===0?0:110*ISLK|0);n++){RS=n>=110?1:0;const a=rnd()*6.28,d=WR+3+rnd()*48;tree(Math.cos(a)*d,Math.sin(a)*d,1)}RS=0;
for(let n=0;n<85*AK;n++){RS=n>=85?1:0;const a=rnd()*6.28,d=ringD(n,85,6,WR0+1,WR+1),x=Math.cos(a)*d,z=Math.sin(a)*d;if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.shore||CHM.clear&&Math.hypot(x-CHM.clear[0],z-CHM.clear[1])<CHM.clear[2]||nearLmk(x,z,5))continue;
  const sc=.4+rnd()*.9,r=mesh(jit(new THREE.IcosahedronGeometry(1,V2LOD?1:2),.18),[0x8d8a82,0x7a776f,0x9d978a][n%3],x,hAt(x,z)+sc*.3,z);r.scale.set(sc*1.2,sc*.8,sc);r.rotation.y=rnd()*6;
  /* v2: cụm đá của skill (3 dáng đá + sỏi quanh chân) thay khối đá đơn; màu theo chương */
  let jr=false;if(JG){const rc=CHM.rockC||(typeof CHM.rock==='number'?CHM.rock:null),y0=r.position.y;r.position.y=hAt(x,z)-sc*.1;jr=CH===3||CH===19?V2.jungle.take(r,'rock'):V2.jungle.take(r,'stone',1,rc!=null?rc:r.material.color.getHex());if(!jr)r.position.y=y0}if(!jr&&V2CH){r.geometry.dispose();r.geometry=V2.kitGeometry('rocks',{lite:V2LOD,seed:1+n%4,color:CHM.rockC?CHM.rockC:CHM.rock!=null?CHM.rock:CHM.rock?CHM.rock:r.material.color.getHex()});r.material=V2.KIT_MAT;r.scale.setScalar(sc*.95);r.position.y=hAt(x,z)}
  if(!jr)scene.add(r);
  if(sc>.8)solids.push({x,z,r:sc*1.1})}RS=0;
for(let n=0;n<(CHM.tufts||100)*AK;n++){RS=n>=(CHM.tufts||100)?1:0;const a=rnd()*6.28,d=ringD(n,CHM.tufts||100,5,WR0,WR),x=Math.cos(a)*d,z=Math.sin(a)*d;if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.shore||nearLmk(x,z,4))continue;
  const g=new THREE.Group();g.position.set(x,hAt(x,z),z);for(let i=0;i<7;i++){const f=mesh(new THREE.ConeGeometry(.18,1.3,4),CHM.tuft||(0x3f9a3a),0,0,0,g);f.geometry.translate(0,.65,0);f.rotation.set(0,i*.9,.9+rnd()*.3);f.scale.z=.3;f.castShadow=false}if(!(JG&&(CH===3?V2.jungle.take(g,'tuft',.9+Math.abs(Math.sin(x*3.1+z))*.5):V2.jungle.take(g,'grass',.8+Math.abs(Math.sin(x*3.1+z))*.4,CHM.tuft||0x3f9a3a))))scene.add(g)}RS=0;
/* Đồ trang trí riêng từng chương để mỗi màn trông khác hẳn */
function freeSpot(min,max,r){for(let t=0;t<80;t++){const a=rnd()*6.28,d=min+rnd()*(max-min),x=Math.cos(a)*d,z=Math.sin(a)*d;
  if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.shore+r||nearNest(x,z,r+4)||nearLmk(x,z,r+5)||solids.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+r+1))continue;return[x,z]}return null}
if(CHM.decor)CHM.decor();
function mergeStatic(from,to){const objs=scene.children.slice(from,to).filter(o=>!o.userData.dyn&&!o.isInstancedMesh&&!o.isSprite),by=new Map();
  if(V2CH&&V2.contact)V2.contact.objects(objs,hAt);
  /* v2: vật liệu trơn (không ảnh, không phát sáng, không trong suốt) gộp chung bằng màu đỉnh: vài chục draw call -> vài cái */
  const plain=m=>V2CH&&m.isMeshStandardMaterial&&!m.map&&!m.transparent&&!m.vertexColors&&m.side===THREE.FrontSide&&(!m.emissiveIntensity||m.emissive.getHex()===0);
  objs.forEach(o=>{o.updateMatrixWorld(true);
    /* v2: độ cao mặt đất dưới vật (một lần mỗi vật) để tô tối phần sát đất; vật nằm bẹt (đường, thảm) thì không tô */
    let gy=null;if(V2CH){_bx.setFromObject(o);if(!_bx.isEmpty()){_bx.getSize(_sz);if(_sz.y>=.5&&Math.max(_sz.x,_sz.z)<30){_bx.getCenter(_sp.center);gy=hAt(_sp.center.x,_sp.center.z)}}}
    o.traverse(m=>{if(!m.isMesh||m.isInstancedMesh)return;const mt=m.material,pl=plain(mt);
    /* v2: chia đảo thành ô 48 m để mỗi khối gộp nhỏ lại, camera chỉ vẽ các ô trong tầm nhìn (frustum culling) */
    let cell='';if(V2CH){if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();const c=m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld);cell='@'+Math.floor((c.x+200)/48)+','+Math.floor((c.z+200)/48)}
    const k=(pl?'vc'+Math.round(mt.roughness*4)+'|'+(mt.metalness>.2?1:0)+'|'+(mt.flatShading?1:0):mt.uuid)+(m.castShadow?'s':'')+cell;
    if(!by.has(k))by.set(k,{mat:pl?V2.microDetail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:Math.round(mt.roughness*4)/4,metalness:mt.metalness>.2?.3:0,flatShading:mt.flatShading&&!V2HI}),{macro:.1,micro:.1,scale:3.5,bump:V2HI?.5:0}):mt,vc:pl,cast:m.castShadow,geos:[],cols:[],gys:[]});
    const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrixWorld);const B=by.get(k);B.geos.push(g);B.cols.push(mt.color);B.gys.push(gy)})});
  if(V2CH)staticLo(objs);
  objs.forEach(o=>scene.remove(o));
  by.forEach(({mat,vc,cast,geos,cols,gys})=>{let n=0;geos.forEach(g=>n+=g.attributes.position.count);const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=vc||mat.vertexColors?new Float32Array(n*3):null;let off=0;
    /* v2: đồ trang trí từ bộ mẫu skill (kitdecor.js) đã có màu đỉnh sẵn: chép nguyên màu đó */
    geos.forEach((g,i)=>{const c=g.attributes.position.count;pos.set(g.attributes.position.array,off*3);if(g.attributes.normal)nor.set(g.attributes.normal.array,off*3);
      if(col){if(g.attributes.color)col.set(g.attributes.color.array,off*3);else{const C=cols[i];for(let j=0;j<c;j++){col[(off+j)*3]=C.r;col[(off+j)*3+1]=C.g;col[(off+j)*3+2]=C.b}}
        /* v2: phần sát đất tối dần (khe giữa vật và đất), pha chút xanh tím như bóng tiếp xúc của đất */
        const gy=gys[i];if(gy!=null){const pa=g.attributes.position.array;for(let j=0;j<c;j++){const d=pa[j*3+1]-gy;if(d>=.55)continue;const t=Math.max(0,d)/.55,a=.66+.34*t*t*(3-2*t),q=(off+j)*3;col[q]*=a;col[q+1]*=a;col[q+2]*=a*(1+(1-a)*.2)}}}
      off+=c;g.dispose()});
    const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(pos,3));bg.setAttribute('normal',new THREE.BufferAttribute(nor,3));if(col)bg.setAttribute('color',new THREE.BufferAttribute(col,3));bg.computeBoundingSphere();
    const m=new THREE.Mesh(bg,mat);m.castShadow=cast;m.receiveShadow=true;scene.add(m);if(V2CH){m.userData.cell=cellOf(bg.boundingSphere.center);STC.push(m)}});
  if(V2CH&&V2.contact)V2.contact.flush()}
/* Bản giản lược cho nhìn xa (zoom ra, nút toàn cảnh): mỗi ô 48 m thêm MỘT mesh màu đỉnh chỉ gồm vật chủ đạo (nhà, mốc, tảng đá
   to, dãy nhà phố...) và chỉ các mảng lớn của vật đó (tường, mái; bỏ cửa sổ, đèn, chi tiết nhỏ). Ô ở gần vẽ bản đầy đủ, ô ở xa vẽ
   bản này (xem cullStatic): thấy đủ vật chính mà tốn rất ít draw call và tam giác. */
const cellOf=c=>Math.floor((c.x+200)/48)+','+Math.floor((c.z+200)/48),LOC=new Map(),_bx=new THREE.Box3(),_sz=new THREE.Vector3(),_sp=new THREE.Sphere();
function staticLo(objs){for(const o of objs){_bx.setFromObject(o);if(_bx.isEmpty())continue;_bx.getSize(_sz);const big=Math.max(_sz.x,_sz.z),r=_bx.getBoundingSphere(_sp).radius;
  if(!(big>=2.6&&_sz.y>=1.4||_sz.y>=4))continue;const cell=cellOf(_sp.center),min=Math.max(.3,r*.14);
  o.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||!m.geometry.attributes.position)return;const mt=Array.isArray(m.material)?m.material[0]:m.material;if(mt.transparent&&mt.opacity<.5)return;
    if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();const s=m.matrixWorld.getMaxScaleOnAxis()*m.geometry.boundingSphere.radius;if(s<min)return;
    const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrixWorld);let L=LOC.get(cell);if(!L)LOC.set(cell,L={geos:[],cols:[]});L.geos.push(g);L.cols.push(mt.color||null)})}}
function staticLoBuild(){if(!LOC.size)return;const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,flatShading:true});
  LOC.forEach(({geos,cols},cell)=>{let n=0;geos.forEach(g=>n+=g.attributes.position.count);const pos=new Float32Array(n*3),col=new Float32Array(n*3);let off=0;
    geos.forEach((g,i)=>{const c=g.attributes.position.count,C=cols[i];pos.set(g.attributes.position.array,off*3);
      if(g.attributes.color&&g.attributes.color.itemSize===3)col.set(g.attributes.color.array,off*3);else for(let j=0;j<c;j++){col[(off+j)*3]=C?C.r:.7;col[(off+j)*3+1]=C?C.g:.7;col[(off+j)*3+2]=C?C.b:.7}off+=c;g.dispose()});
    const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(pos,3));bg.setAttribute('color',new THREE.BufferAttribute(col,3));bg.computeVertexNormals();bg.computeBoundingSphere();
    const m=new THREE.Mesh(bg,mat);m.userData.cell=cell;m.userData.lo=1;m.visible=false;scene.add(m);STC.push(m)});LOC.clear()}
/* các khối gộp theo ô 48 m: đảo rộng thì ẩn ô ở xa camera (mức Thấp gần hơn), xem cullStatic */
const STC=[],DYNC=[];
const signs=[];
if(CHM.landmarks)CHM.landmarks(); /* địa điểm riêng của chương, dựng trước khi gộp mesh tĩnh */
mergeStatic(S0,scene.children.length);
if(JG)V2.jungle.build(scene,{hi:V2HI,cast:V2HI,cams:()=>{try{return views().map(i=>cams[i])}catch(e){return[cams[0]]}},focus:()=>over||!started?null:views().map(i=>CS[i].T),reach:()=>Math.max(...views().map(i=>CS[i].D))-18,sunDir:SUNDIR,hAt,WR,avoid:(x,z)=>Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.shore+3||nearLmk(x,z,4)});
/* v2: bóng chân và bóng tán của rừng tự vẽ: cây cao có tán, đá có bóng sát chân rộng, cây bụi nhỏ chỉ một vệt nhạt */
if(JG&&V2.contact&&V2.jungle.feet){for(const f of V2.jungle.feet()){if(f.kind==='grass'||f.kind==='tuft')continue;
  if(f.kind==='rock'||f.kind==='stone')V2.contact.foot(f.x,f.z,f.r*1.3+.2,.62,0,0,true);
  else if(f.h>2.5)V2.contact.foot(f.x,f.z,Math.min(1.6,.45+f.r*.32),.78,f.r*1.1,.45);
  else V2.contact.foot(f.x,f.z,f.r*.9+.2,.38,0,0,true)}V2.contact.flush()}
Object.values(LMK).forEach(L=>{const sp=makeTag(L.n,'#ffe9a8',false);sp.scale.multiplyScalar(.8);sp.position.set(L.x,hAt(L.x,L.z)+(L.h||7.6),L.z);sp.userData.s0=sp.scale.clone();sp.userData.y0=sp.position.y;scene.add(sp);signs.push(sp)});
/* bảng tên địa điểm: máy quay càng xa thì bảng càng to (tới 5 lần) để zoom ra / toàn cảnh vẫn đọc được tên nhà, đáy bảng giữ trên mái */
function signFit(cm){for(const sp of signs){const u=sp.userData;if(!u.s0)continue;const k=Math.max(1,Math.min(5,cm.position.distanceTo(sp.position)/30));sp.scale.copy(u.s0).multiplyScalar(k);sp.position.y=u.y0+(k-1)*u.s0.y*.5}}
let grassIM=[],GRASS_N=[],flowerIM=[];const uT={value:0};
/* Cỏ, hoa chia theo ô vuông TL mét (mỗi ô một InstancedMesh) để camera bỏ qua ô ngoài tầm nhìn: đảo rộng x5 mà số tam giác
   phải vẽ ở góc mặc định vẫn như cũ. Đảo nhỏ (WR<=120) vẫn chỉ một ô. */
const TL=WR>120?32:1e4,tileAdd=(T,x,z,m4,c)=>{const k=Math.floor(x/TL)+','+Math.floor(z/TL);(T[k]||(T[k]={m:[],c:[]})).m.push(m4.clone());T[k].c.push(c.clone())};
function tileMake(T,geo,mat,shadow){return Object.values(T).map(t=>{const im=new THREE.InstancedMesh(geo,mat,t.m.length);t.m.forEach((m,i)=>{im.setMatrixAt(i,m);im.setColorAt(i,t.c[i])});
  im.computeBoundingSphere();if(shadow)im.receiveShadow=true;scene.add(im);if(TL<1e4){im.userData.tile=1;STC.push(im)}return im})}
{const N=(coarse?3800:10000)*AK*(CHM.grass?CHM.grass[0]:CHM.grassK!=null?CHM.grassK:CHM.bare||CHM.sparse?.12:1)|0,geo=new THREE.ConeGeometry(.07,.7,3,1,V2CH);geo.translate(0,.35,0);/* v2: bỏ mặt đáy lá cỏ (nằm dưới đất, không ai thấy): bớt một nửa số tam giác của thảm cỏ */
 const mat=new THREE.MeshStandardMaterial({roughness:1}),GT={};
 mat.onBeforeCompile=sh=>{sh.uniforms.uT=uT;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',
   V2CH?/* v2: gió thổi cùng một hướng cho mọi lá (đổi hướng về toạ độ riêng của lá), kèm từng đợt gió lớn lướt qua thảm cỏ */
   '#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27;vec3 wd=normalize(vec3(1.,0.,.45));float gw=dot(instanceMatrix[3].xz,wd.xz);'+
   'float gu=smoothstep(.35,1.,sin(gw*.09-uT*1.25)*.5+.5+sin(gw*.023+instanceMatrix[3].z*.031-uT*.41)*.35);vGu=gu;'+
   'vec3 wl=normalize(transpose(mat3(instanceMatrix))*wd);float yy=position.y*position.y;'+
   'transformed+=wl*(sin(uT*1.9+ph)*.16+gu*.5)*yy;transformed.y-=gu*.12*yy;transformed+=normalize(cross(wl,vec3(0.,1.,0.))+1e-4)*cos(uT*1.4+ph)*.08*position.y;'
   :'#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27;transformed.x+=sin(uT*1.9+ph)*.22*position.y*position.y;transformed.z+=cos(uT*1.4+ph)*.1*position.y;');
   /* v2: lá cỏ đậm ở gốc, sáng ở ngọn (giống cỏ thật dưới nắng), làm thảm cỏ có chiều sâu mà không thêm draw call */
   if(V2CH){sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vGH;varying float vGu;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGH=clamp(position.y/.7,0.,1.);');
     /* gốc tối hơi lam (lẫn vào đất), ngọn ngả vàng ấm; lá bị gió đè nghiêng thì sáng lên (lật mặt lá ra nắng) */
     sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vGH;varying float vGu;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.7,.76,.74),vec3(1.18,1.14,.86),vGH)*(1.+vGu*vGH*.22);')}};
 const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),sc=new THREE.Vector3(),ps=new THREE.Vector3(),c=new THREE.Color();
 for(let i=0;i<N;i++){let x,z;for(let t=0;t<20;t++){const a=Math.random()*6.28,d=Math.sqrt(Math.random())*(CHM.grass?CHM.grass[1]*ISLK:WR+2);x=Math.cos(a)*d;z=Math.sin(a)*d;
     if(Math.hypot(x-LAKE.x,z-LAKE.z)>LAKE.r+1.3&&!nearNest(x,z,2.6))break}
   ps.set(x,hAt(x,z)-.03,z);e.set((Math.random()-.5)*.35,Math.random()*6.3,(Math.random()-.5)*.35);q.setFromEuler(e);const h=.6+Math.random()*1.1;sc.set(1,h,1);
   m4.compose(ps,q,sc);
   /* v2: màu cỏ theo mảng lớn giống vân đất (cùng hàm loang) thay vì lấm tấm từng lá; mảng thứ hai đổi sắc vàng/xanh nhẹ */
   if(V2CH){const pa=.5+.5*Math.sin(x*.21+Math.cos(z*.17)*2)*Math.cos(z*.19),pb=.5+.5*Math.sin(x*.067-z*.051+Math.sin(z*.09)*1.3);
     c.setHSL((TH?TH.gh:.24)+.045*pb-.012+Math.random()*.014,(TH?TH.gs:.55)*(.9+.2*pa),.29+.12*pa+Math.random()*.035)}
   else c.setHSL((TH?TH.gh:.24)+Math.random()*.06,TH?TH.gs:.55,.3+Math.random()*.15);tileAdd(GT,x,z,m4,c)}
 if(V2CH&&V2.contact)V2.contact.apply(mat,{inst:true,grass:true});
 grassIM=tileMake(GT,geo,mat,true);GRASS_N=grassIM.map(m=>m.count);
 const F=(CHM.flowers??(650))*AK|0,FT={},cols=[0xffffff,0xffe14d,0xff8ec6,0xb99cff,0xff6b4a];
 for(let i=0;i<F;i++){let x,z;do{const a=Math.random()*6.28,d=4+Math.random()*(CHM.flR?CHM.flR*ISLK:WR-4);x=Math.cos(a)*d;z=Math.sin(a)*d}while(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+1.5);
   m4.makeTranslation(x,hAt(x,z)+.4+Math.random()*.2,z);tileAdd(FT,x,z,m4,c.set(cols[i%5]))}
 flowerIM=tileMake(FT,V2CH?new THREE.IcosahedronGeometry(.1,0):S(.09,8,6),new THREE.MeshStandardMaterial({roughness:.6}));flowerIM.forEach(m=>m.userData.n=m.count)}

/* ================= Khủng long ================= */
function cone(r,len,c,p,seg=10){const g=new THREE.ConeGeometry(r,len,seg);g.rotateX(-Math.PI/2);g.translate(0,0,-len/2);return mesh(g,c,0,0,0,p)}
const KINDS={rex:'Bạo chúa',tri:'Ba sừng',long:'Cổ dài',steg:'Phiến lưng',anky:'Giáp chùy',raptor:'Móng vuốt',spino:'Gai buồm',pachy:'Đầu cứng',para:'Mào kèn',ptero:'Thằn lằn bay'};
function dinoEyes(head,x,y,z,r,MC,dark){r*=1.12;head.userData.eye={x,y,z,r};const lids=[];for(const s of[-1,1]){const bl=mesh(S(1,10,8),0xff9db0,s*(x+r*.15),y-r*1.15,z+r*.35,head,{emissive:0xff7f96,emissiveIntensity:.18});bl.scale.set(r*.62,r*.34,r*.5);bl.castShadow=false;mesh(S(r,12,10),0xfffdf2,s*x,y,z,head);mesh(S(r*.62,10,8),0x15110d,s*(x+r*.4),y+r*.08,z+r*.4,head);
  mesh(S(r*.2,6,4),0xffffff,s*(x+r*.65),y+r*.35,z+r*.8,head,{emissive:0xffffff,emissiveIntensity:.6});const lid=mesh(S(r*1.12,12,10),MC,s*x,y+r*.25,z+r*.08,head);lid.scale.y=.01;lids.push(lid);const arc=mesh(new THREE.TorusGeometry(r*.62,r*.12,6,14,Math.PI),0x2a1c12,s*(x+r*.3),y+r*.05,z+r*.95,head);arc.rotation.y=s*.35;arc.visible=false;arc.castShadow=false;(lids.arcs||(lids.arcs=[])).push(arc);
  const br=mesh(S(1,10,8),dark,s*x*.96,y+r*1.28,z+r*.1,head);br.scale.set(r*.85,r*.18,r*.55);br.rotation.z=-s*.18;br.castShadow=false}return lids}
function dinoLeg(b,x,y,z,MC,MB,th){const len=y-.05,h=new THREE.Group();h.position.set(x,y,z);b.add(h);
  const t=mesh(S(1,14,10),MC,0,-len*.22,0,h);t.scale.set(th*1.25,len*.34,th*1.55);
  mesh(new THREE.CylinderGeometry(th*.62,th*.5,len*.6,10),MC,0,-len*.64,0,h);
  const ft=new THREE.Group();ft.position.set(0,-len,.04);h.add(ft);mesh(S(1,10,8),MB,0,0,.06,ft).scale.set(th*.75,.1,th*1.05);
  for(const tx of[-th*.4,0,th*.4]){const c=new THREE.ConeGeometry(th*.2,th*.7,6);c.rotateX(Math.PI/2);mesh(c,0x3b2b25,tx,-.02,th*1.25,ft)}return{h,ft}}
function dinoTail(b,y,z,r,n,len,MC,dark){const tail=[];let par=b;
  for(let k=0;k<n;k++){const pv=new THREE.Group();pv.position.set(0,k?0:y,k?-len*.82:z);par.add(pv);cone(r*(1-k/(n+.5)),len,MC,pv,14);if(k)mesh(S(r*(1-k/(n+.5))*1.02,14,10),MC,0,0,0,pv);
    if(k<n-1){const f=1-k/n,st=mesh(S(1,10,8),dark,0,r*f*.78,-len*.42,pv);st.scale.set(.05+.07*f,.07+.13*f,.08+.08*f)}tail.push(pv);par=pv}return tail}
const GOLD=M(0xffc83d,{metalness:.55,roughness:.32,emissive:0xb07800,emissiveIntensity:.35});
let _starG=null;function starGeo(r){if(!_starG){const sh=new THREE.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,rr=i%2?.45:1;sh[i?'lineTo':'moveTo'](Math.cos(a)*rr,Math.sin(a)*rr)}
  _starG=new THREE.ExtrudeGeometry(sh,{depth:.25,bevelEnabled:true,bevelThickness:.12,bevelSize:.1,bevelSegments:2});_starG.translate(0,0,-.12)}const g=_starG.clone();g.scale(r,r,r);return g}
function makeDino(col,belly,dark,tag,kind){kind=KINDS[kind]?kind:'rex';
  const o=tag?{name:tag}:undefined,MC=V2CH?V2.skinMat(col,'hide'):M(col,o),MB=V2CH?V2.skinMat(belly,'belly'):M(belly,o);
  /* Kiểu dễ thương: gai lưng tròn màu nổi bật, đốm trên mình, má hồng, móng sẫm */
  const C0=new THREE.Color(col),hsl={};C0.getHSL(hsl);const ACC=dark===0x6a1010?0xffb347:(hsl.h<.12||hsl.h>.9)&&hsl.s>.4?0xffd23f:hsl.h>.12&&hsl.h<.2?0xe0603f:0xd9573f,
    SPOT=C0.clone().lerp(new THREE.Color(dark),.62).getHex();
  const spots=(cx,cy,cz,sx,sy,sz,n,r)=>{for(let i=0;i<n;i++)for(const sd of[-1,1]){const a=(i/(n-1||1)-.5)*1.6+(sd>0?.15:-.1),hgt=.35-((i*37)%5)/10,dx=Math.cos(hgt)*Math.cos(a),dz=Math.sin(a),dy=Math.sin(hgt),L=Math.hypot(dx,dy,dz);
    const m=mesh(S(1,10,8),SPOT,cx+sd*dx/L*sx*.96,cy+dy/L*sy*.96,cz+dz/L*sz*.96,b);const k=r*(1-.25*((i*53)%3)/2);m.lookAt(m.position.x+sd*dx,m.position.y+dy,m.position.z+dz);m.scale.set(k,k*.85,k*.22);m.castShadow=false}};
  const BL=new THREE.Color(belly).lerp(new THREE.Color(dark),.28).getHex();
  const stripes=(cx,cy,cz,sx,sy,sz,n)=>{for(let i=0;i<n;i++){const t=(i+1)/(n+1)*.95-.475,f=Math.sqrt(Math.max(.05,1-t*t)),geo=new THREE.TorusGeometry(1,.028/(sy*f),5,18,Math.PI*.5);geo.rotateZ(Math.PI*1.25);
    const m=mesh(geo,BL,cx,cy,cz+t*sz,b);m.scale.set(sx*f*.995,sy*f*.995,1);m.castShadow=false}};
  const g=new THREE.Group(),b=new THREE.Group();g.add(b);
  const hips=[],fts=[],arms=[];let body,head,jaw,lids,tail,neck,back,tagY,torso=null;
  if(kind==='rex'){
    body=mesh(S(),MC,0,1.6,0,b);body.scale.set(.8,.75,1.25);mesh(S(),MB,0,1.4,.2,b).scale.set(.66,.58,1.02);stripes(0,1.4,.2,.66,.58,1.02,5);
    /* Dấu hiệu riêng của Bạo chúa (nhân vật chính của game): gai lửa hai màu, ngôi sao vàng trên ngực và chóp đuôi */
    for(let k=0;k<6;k++){const z=.75-k*.42,y=1.6+.75*Math.sqrt(Math.max(0,1-Math.pow(z/1.25,2)))-.04,h=.6-k*.06;const sp=mesh(new THREE.ConeGeometry(.16-k*.01,h,10),ACC,0,y+h*.4,z,b);sp.scale.z=1.3;sp.rotation.x=-.35;
      mesh(new THREE.ConeGeometry(.09-k*.006,h*.5,8),GOLD,0,y+h*.72,z-h*.12,b).rotation.x=-.35}spots(0,1.6,-.1,.8,.75,1.25,3,.13);
    {const st=mesh(starGeo(.24),GOLD,0,1.5,1.26,b);st.rotation.x=-.4;st.castShadow=false}
    const nk=mesh(new THREE.CylinderGeometry(.32,.48,1.25,14),MC,0,2.2,.95,b);nk.rotation.x=.65;
    head=new THREE.Group();head.position.set(0,2.78,1.4);b.add(head);
    mesh(S(),MC,0,.05,.12,head).scale.set(.37,.33,.55);mesh(S(),MC,0,-.02,.55,head).scale.set(.29,.23,.38);
    lids=dinoEyes(head,.25,.17,.3,.12,MC,dark);for(const s of[-1,1])mesh(S(.035,6,4),0x2a1c12,s*.09,.08,.9,head);
    jaw=new THREE.Group();jaw.position.set(0,-.14,.12);head.add(jaw);mesh(S(),MB,0,-.05,.34,jaw).scale.set(.27,.1,.46);mesh(S(1,10,8),0xd8545b,0,.01,.3,jaw).scale.set(.18,.05,.34);
    for(let k=0;k<5;k++)for(const s of[-1,1]){const t=mesh(new THREE.ConeGeometry(.035,.11,5),0xfffbea,s*(.22-k*.02),-.17,.4+k*.1,head);t.rotation.x=Math.PI;t.castShadow=false}
    tail=dinoTail(b,1.62,-1.1,.46,5,.95,MC,ACC);head.scale.setScalar(1.2);
    {const ts=mesh(starGeo(.3),GOLD,0,.12,-.98,tail[tail.length-1]);ts.rotation.y=Math.PI/2;ts.castShadow=false;
     for(const sd of[-1,1]){const hr=mesh(new THREE.ConeGeometry(.07,.24,8),GOLD,sd*.19,.42,.18,head);hr.rotation.set(-.35,0,-sd*.3)}}
    for(const s of[-1,1]){const L=dinoLeg(b,s*.5,1.38,-.1,MC,MB,.26);hips.push(L.h);fts.push(L.ft);
      const a=new THREE.Group();a.position.set(s*.45,1.8,.85);b.add(a);const ar=mesh(new THREE.CylinderGeometry(.09,.07,.5,8),MC,0,-.2,.1,a);ar.rotation.x=.9;arms.push(a);
      for(const tx of[-.04,.04]){const c=new THREE.ConeGeometry(.03,.12,5);c.rotateX(Math.PI*.7);mesh(c,0x3b2b25,tx,-.38,.32,a)}}
    neck={y:2.05,z:.85,rx:.65};back={y:2.45,z:-.45};b.scale.setScalar(1.15);tagY=5.15*1.15;
    /* Dáng đứng thẳng: thân, đầu, tay, đuôi xoay quanh hông; chân giữ thẳng đứng */
    const pv=new THREE.Group();pv.position.set(0,1.45,-.1);pv.rotation.x=-.42;const inner=new THREE.Group();inner.position.set(0,-1.45,.1);pv.add(inner);
    [...b.children].forEach(ch=>{if(!hips.includes(ch))inner.add(ch)});b.add(pv);torso=inner;
    const hw=new THREE.Group();hw.position.copy(head.position);hw.rotation.x=.36;inner.add(hw);hw.add(head);head.position.set(0,0,0);
    const tw=new THREE.Group();tw.position.copy(tail[0].position);tw.rotation.x=.3;inner.add(tw);tw.add(tail[0]);tail[0].position.set(0,0,0)}
  else if(kind==='tri'){
    body=mesh(S(),MC,0,1.45,0,b);body.scale.set(.95,.8,1.4);mesh(S(),MB,0,1.2,.1,b).scale.set(.8,.55,1.15);stripes(0,1.2,.1,.8,.55,1.15,5);
    for(let k=0;k<5;k++){const z=.7-k*.45,s=mesh(S(1,12,10),ACC,0,1.45+.8*Math.sqrt(Math.max(0,1-Math.pow(z/1.4,2)))-.02,z,b);s.scale.set(.1,.17,.15)}spots(0,1.45,0,.95,.8,1.4,3,.15);
    head=new THREE.Group();head.position.set(0,1.55,1.55);b.add(head);
    mesh(S(),MC,0,.05,.18,head).scale.set(.46,.4,.55);
    const bk=new THREE.ConeGeometry(.2,.45,10);bk.rotateX(Math.PI/2);mesh(bk,MB,0,-.06,.78,head);
    const fr=mesh(new THREE.CylinderGeometry(.85,.85,.1,24),dark,0,.42,-.18,head);fr.rotation.x=1.2;
    for(let i=0;i<9;i++){const a=i/8*Math.PI;mesh(S(.1,8,6),0xf1e6c8,Math.cos(a)*.82,.42+Math.sin(a)*.8,-.3+Math.sin(a)*.25,head)}
    for(const s of[-1,1]){const h=mesh(new THREE.ConeGeometry(.08,.75,10),0xf6efdc,s*.22,.42,.42,head);h.rotation.x=1.05}
    const nh=mesh(new THREE.ConeGeometry(.06,.28,8),0xf6efdc,0,.15,.62,head);nh.rotation.x=.6;
    lids=dinoEyes(head,.3,.18,.32,.1,MC,dark);
    jaw=new THREE.Group();jaw.position.set(0,-.2,.25);head.add(jaw);mesh(S(),MB,0,0,.25,jaw).scale.set(.28,.1,.35);
    tail=dinoTail(b,1.45,-1.3,.42,4,.85,MC,ACC);
    for(const[x,y,z]of[[-.6,1.05,.85],[.6,1.05,.85],[-.6,1.1,-.75],[.6,1.1,-.75]]){const L=dinoLeg(b,x,y,z,MC,MB,.27);hips.push(L.h);fts.push(L.ft)}
    neck={y:1.5,z:1.25,rx:1.25};back={y:2.35,z:-.25};tagY=3.7}
  else if(kind==='long'){
    body=mesh(S(),MC,0,2.05,0,b);body.scale.set(1,.85,1.6);mesh(S(),MB,0,1.8,.1,b).scale.set(.85,.6,1.35);stripes(0,1.8,.1,.85,.6,1.35,6);
    for(let k=0;k<6;k++){const z=1-k*.45,s=mesh(S(1,12,10),ACC,0,2.05+.85*Math.sqrt(Math.max(0,1-Math.pow(z/1.6,2)))-.02,z,b);s.scale.set(.1,.18,.16)}spots(0,2.05,0,1,.85,1.6,3,.17);
    const nk=mesh(new THREE.CylinderGeometry(.24,.5,2.6,14),MC,0,3.3,1.75,b);nk.rotation.x=.56;
    for(let k=0;k<4;k++){const s=mesh(S(1,10,8),ACC,0,2.82+k*.5,1.38+k*.32,b);s.scale.set(.08,.15-k*.015,.13)}
    head=new THREE.Group();head.position.set(0,4.5,2.5);b.add(head);
    mesh(S(),MC,0,.04,.12,head).scale.set(.3,.27,.42);mesh(S(),MC,0,-.02,.42,head).scale.set(.24,.18,.27);
    lids=dinoEyes(head,.21,.12,.22,.085,MC,dark);
    jaw=new THREE.Group();jaw.position.set(0,-.1,.12);head.add(jaw);mesh(S(),MB,0,-.03,.25,jaw).scale.set(.2,.07,.3);
    tail=dinoTail(b,2.05,-1.75,.5,6,1.05,MC,ACC);head.scale.setScalar(1.15);
    for(const[x,y,z]of[[-.65,1.75,1.05],[.65,1.75,1.05],[-.65,1.65,-1.05],[.65,1.65,-1.05]]){const L=dinoLeg(b,x,y,z,MC,MB,.33);hips.push(L.h);fts.push(L.ft)}
    neck={y:3.05,z:1.6,rx:.56};back={y:2.95,z:-.35};tagY=5.9}
  else if(kind==='anky'){ /* Giáp chùy: thân thấp rộng, giáp gai, đuôi có chùy */
    body=mesh(S(),MC,0,1.15,0,b);body.scale.set(1.05,.62,1.4);mesh(S(),MB,0,.95,.1,b).scale.set(.85,.42,1.15);stripes(0,.95,.1,.85,.42,1.15,5);
    for(let r=0;r<3;r++)for(let k=0;k<5;k++){const z=.95-k*.45,x=(r-1)*.42,y=1.15+.62*Math.sqrt(Math.max(0,1-Math.pow(z/1.4,2)-Math.pow(x/1.05,2)))-.02;const st=mesh(new THREE.ConeGeometry(.1,.2,6),r===1?ACC:0xf1e6c8,x,y+.05,z,b);st.rotation.z=-x*.9}
    for(const sd of[-1,1])for(let k=0;k<4;k++){const sp=mesh(new THREE.ConeGeometry(.08,.34,6),0xf6efdc,sd*1.0,1.05,.8-k*.5,b);sp.rotation.z=-sd*1.35}
    spots(0,1.15,0,1.05,.62,1.4,3,.13);
    const nk=mesh(new THREE.CylinderGeometry(.28,.36,.5,12),MC,0,1.05,1.35,b);nk.rotation.x=1.2;
    head=new THREE.Group();head.position.set(0,1.0,1.65);b.add(head);
    mesh(S(),MC,0,.04,.12,head).scale.set(.38,.27,.42);mesh(S(),MC,0,-.02,.42,head).scale.set(.28,.19,.24);
    for(const sd of[-1,1]){const h=mesh(new THREE.ConeGeometry(.06,.24,6),0xf6efdc,sd*.32,.12,-.12,head);h.rotation.set(-.6,0,-sd*.9)}
    lids=dinoEyes(head,.24,.12,.26,.085,MC,dark);
    jaw=new THREE.Group();jaw.position.set(0,-.1,.12);head.add(jaw);mesh(S(),MB,0,-.03,.26,jaw).scale.set(.22,.07,.28);head.scale.setScalar(1.15);
    tail=dinoTail(b,1.1,-1.3,.36,4,.8,MC,ACC);
    {const last=tail[tail.length-1];const club=mesh(jit(new THREE.IcosahedronGeometry(.34,1),.12),SPOT,0,0,-.75,last);club.scale.set(1.25,.8,1);mesh(jit(new THREE.IcosahedronGeometry(.2,1),.1),ACC,0,.18,-.75,last)}
    for(const[x,y,z]of[[-.62,.85,.8],[.62,.85,.8],[-.62,.9,-.75],[.62,.9,-.75]]){const L=dinoLeg(b,x,y,z,MC,MB,.27);hips.push(L.h);fts.push(L.ft)}
    neck={y:1.05,z:1.35,rx:1.2};back={y:1.9,z:.2};tagY=3.3}
  else if(kind==='raptor'){ /* Móng vuốt: nhỏ, nhanh, lông vũ trên đầu và tay, móng câu ở chân */
    body=mesh(S(),MC,0,1.35,0,b);body.scale.set(.5,.5,1.0);mesh(S(),MB,0,1.2,.15,b).scale.set(.4,.36,.8);stripes(0,1.2,.15,.4,.36,.8,4);spots(0,1.35,0,.5,.5,1,3,.1);
    for(let k=0;k<5;k++){const z=.55-k*.3,f=mesh(new THREE.ConeGeometry(.07,.3,6),ACC,0,1.35+.5*Math.sqrt(Math.max(0,1-Math.pow(z,2)))+.08,z,b);f.rotation.x=-.7}
    const nk=mesh(new THREE.CylinderGeometry(.17,.27,.8,12),MC,0,1.72,.82,b);nk.rotation.x=.6;
    head=new THREE.Group();head.position.set(0,2.08,1.18);b.add(head);
    mesh(S(),MC,0,.04,.1,head).scale.set(.27,.24,.38);mesh(S(),MC,0,-.03,.45,head).scale.set(.19,.15,.3);
    for(let k=0;k<3;k++){const f=mesh(new THREE.ConeGeometry(.06,.34-k*.06,6),ACC,0,.27,-.02-k*.13,head);f.rotation.x=-1.1}
    lids=dinoEyes(head,.18,.12,.22,.085,MC,dark);
    jaw=new THREE.Group();jaw.position.set(0,-.12,.1);head.add(jaw);mesh(S(),MB,0,-.03,.3,jaw).scale.set(.16,.06,.3);
    for(let k=0;k<4;k++)for(const s of[-1,1]){const t=mesh(new THREE.ConeGeometry(.025,.08,5),0xfffbea,s*(.14-k*.015),-.14,.38+k*.08,head);t.rotation.x=Math.PI;t.castShadow=false}
    tail=dinoTail(b,1.4,-.85,.3,6,.72,MC,ACC);{const last=tail[tail.length-1];for(const s of[-1,0,1]){const f=mesh(new THREE.ConeGeometry(.07,.45,6),ACC,s*.1,0,-.75,last);f.rotation.x=-Math.PI/2;f.rotation.z=s*.5}}
    for(const s of[-1,1]){const L=dinoLeg(b,s*.32,1.15,-.05,MC,MB,.2);hips.push(L.h);fts.push(L.ft);const c=new THREE.ConeGeometry(.05,.26,6);c.rotateX(-.6);mesh(c,0x3b2b25,s*.1,.1,.2,L.ft);
      const a=new THREE.Group();a.position.set(s*.33,1.5,.6);b.add(a);const ar=mesh(new THREE.CylinderGeometry(.07,.05,.5,8),MC,0,-.18,.12,a);ar.rotation.x=1;arms.push(a);
      const fw=mesh(new THREE.BoxGeometry(.04,.2,.42),ACC,s*.06,-.22,.08,a);fw.rotation.x=1;
      for(const tx of[-.03,.03]){const c2=new THREE.ConeGeometry(.025,.11,5);c2.rotateX(Math.PI*.7);mesh(c2,0x3b2b25,tx,-.36,.34,a)}}
    neck={y:1.7,z:.82,rx:.6};back={y:1.9,z:-.2};tagY=3.4}
  else if(kind==='spino'){ /* Gai buồm: thân lớn, cánh buồm trên lưng, mõm dài như cá sấu */
    body=mesh(S(),MC,0,1.75,0,b);body.scale.set(.72,.7,1.35);mesh(S(),MB,0,1.55,.15,b).scale.set(.6,.52,1.1);stripes(0,1.55,.15,.6,.52,1.1,5);spots(0,1.75,-.1,.72,.7,1.35,3,.13);
    {const g2=new THREE.CircleGeometry(1,28,0,Math.PI);g2.scale(1.25,1.15,1);g2.rotateY(Math.PI/2);const sl=mesh(g2,ACC,0,2.3,-.05,b,{side:THREE.DoubleSide});sl.castShadow=true;
      for(let k=0;k<7;k++){const a=(k+.5)/7*Math.PI,h=Math.sin(a)*1.1;const r=mesh(new THREE.CylinderGeometry(.03,.045,h,5),dark,0,2.3+h/2,-Math.cos(a)*1.15,b);r.castShadow=false}}
    const nk=mesh(new THREE.CylinderGeometry(.27,.42,1.05,14),MC,0,2.25,1.05,b);nk.rotation.x=.75;
    head=new THREE.Group();head.position.set(0,2.72,1.5);b.add(head);
    mesh(S(),MC,0,.05,.05,head).scale.set(.32,.28,.42);mesh(S(),MC,0,-.04,.6,head).scale.set(.18,.14,.55);mesh(S(.1,10,8),MC,0,.08,.95,head);
    lids=dinoEyes(head,.21,.16,.16,.1,MC,dark);
    jaw=new THREE.Group();jaw.position.set(0,-.13,.05);head.add(jaw);mesh(S(),MB,0,-.03,.5,jaw).scale.set(.15,.07,.55);
    for(let k=0;k<6;k++)for(const s of[-1,1]){const t=mesh(new THREE.ConeGeometry(.025,.09,5),0xfffbea,s*(.15-k*.006),-.15,.35+k*.13,head);t.rotation.x=Math.PI;t.castShadow=false}
    tail=dinoTail(b,1.72,-1.15,.44,6,.9,MC,ACC);head.scale.setScalar(1.1);
    for(const s of[-1,1]){const L=dinoLeg(b,s*.46,1.5,-.15,MC,MB,.27);hips.push(L.h);fts.push(L.ft);
      const a=new THREE.Group();a.position.set(s*.45,1.85,.9);b.add(a);const ar=mesh(new THREE.CylinderGeometry(.1,.08,.6,8),MC,0,-.22,.12,a);ar.rotation.x=.9;arms.push(a);
      for(const tx of[-.04,.04]){const c=new THREE.ConeGeometry(.035,.16,5);c.rotateX(Math.PI*.7);mesh(c,0x3b2b25,tx,-.44,.36,a)}}
    neck={y:2.15,z:.95,rx:.75};back={y:2.1,z:-.95};tagY=5.3}
  else if(kind==='pachy'){ /* Đầu cứng: đi hai chân, đầu tròn như mũ bảo hiểm có núm */
    body=mesh(S(),MC,0,1.4,0,b);body.scale.set(.62,.6,1.0);mesh(S(),MB,0,1.25,.12,b).scale.set(.5,.44,.82);stripes(0,1.25,.12,.5,.44,.82,4);spots(0,1.4,-.05,.62,.6,1,3,.12);
    const nk=mesh(new THREE.CylinderGeometry(.23,.32,.6,12),MC,0,1.85,.75,b);nk.rotation.x=.55;
    head=new THREE.Group();head.position.set(0,2.15,1.0);b.add(head);
    mesh(S(),MC,0,0,.12,head).scale.set(.3,.26,.34);mesh(S(),MC,0,-.08,.4,head).scale.set(.18,.14,.18);
    const dm=mesh(S(.36,18,14),ACC,0,.2,.02,head);dm.scale.set(1,.9,1.05);
    for(let k=0;k<9;k++){const a=k/8*Math.PI;mesh(S(.06,8,6),0xf1e6c8,Math.cos(a)*.34,.05+Math.sin(a)*.05,-.15-Math.sin(a)*.12,head)}
    lids=dinoEyes(head,.2,.06,.26,.085,MC,dark);
    jaw=new THREE.Group();jaw.position.set(0,-.16,.2);head.add(jaw);mesh(S(),MB,0,-.02,.18,jaw).scale.set(.14,.06,.18);
    tail=dinoTail(b,1.42,-.85,.34,5,.72,MC,ACC);head.scale.setScalar(1.12);
    for(const s of[-1,1]){const L=dinoLeg(b,s*.36,1.2,-.05,MC,MB,.23);hips.push(L.h);fts.push(L.ft);
      const a=new THREE.Group();a.position.set(s*.36,1.55,.6);b.add(a);const ar=mesh(new THREE.CylinderGeometry(.07,.055,.38,8),MC,0,-.15,.08,a);ar.rotation.x=.9;arms.push(a)}
    neck={y:1.82,z:.72,rx:.55};back={y:1.95,z:-.25};tagY=3.7}
  else if(kind==='para'){ /* Mào kèn: mỏ vịt, mào hình ống dài ngả ra sau */
    body=mesh(S(),MC,0,1.75,0,b);body.scale.set(.82,.75,1.35);mesh(S(),MB,0,1.52,.12,b).scale.set(.7,.52,1.1);stripes(0,1.52,.12,.7,.52,1.1,5);spots(0,1.75,0,.82,.75,1.35,3,.14);
    for(let k=0;k<6;k++){const z=.8-k*.4,s=mesh(S(1,12,10),ACC,0,1.75+.75*Math.sqrt(Math.max(0,1-Math.pow(z/1.35,2)))-.02,z,b);s.scale.set(.08,.13,.14)}
    const nk=mesh(new THREE.CylinderGeometry(.24,.42,1.15,14),MC,0,2.35,1.25,b);nk.rotation.x=.55;
    head=new THREE.Group();head.position.set(0,2.92,1.62);b.add(head);
    mesh(S(),MC,0,.04,.1,head).scale.set(.3,.27,.4);mesh(S(),MB,0,-.1,.5,head).scale.set(.24,.09,.3);
    {const cr=mesh(new THREE.CylinderGeometry(.1,.13,1.3,10),ACC,0,.62,-.42,head);cr.rotation.x=-1.0;mesh(S(.1,10,8),ACC,0,.98,-.97,head)}
    lids=dinoEyes(head,.22,.14,.2,.09,MC,dark);
    jaw=new THREE.Group();jaw.position.set(0,-.15,.12);head.add(jaw);mesh(S(),MB,0,-.02,.32,jaw).scale.set(.2,.06,.28);
    tail=dinoTail(b,1.75,-1.2,.42,5,.9,MC,ACC);head.scale.setScalar(1.1);
    for(const[x,y,z,t]of[[-.45,1.4,.8,.2],[.45,1.4,.8,.2],[-.6,1.6,-.65,.32],[.6,1.6,-.65,.32]]){const L=dinoLeg(b,x,y,z,MC,MB,t);hips.push(L.h);fts.push(L.ft)}
    neck={y:2.3,z:1.2,rx:.55};back={y:2.45,z:-.2};tagY=4.9}
  else if(kind==='ptero'){ /* Thằn lằn bay: mỏ dài, mào nhọn, đi bằng chân sau và khớp cánh */
    body=mesh(S(),MC,0,1.55,0,b);body.scale.set(.42,.48,.72);mesh(S(),MB,0,1.45,.12,b).scale.set(.34,.38,.58);
    const nk=mesh(new THREE.CylinderGeometry(.13,.2,.7,10),MC,0,2.0,.55,b);nk.rotation.x=.55;
    head=new THREE.Group();head.position.set(0,2.32,.85);b.add(head);
    mesh(S(),MC,0,0,0,head).scale.set(.24,.22,.3);
    {const bk=new THREE.ConeGeometry(.11,.95,10);bk.rotateX(Math.PI/2);mesh(bk,0xf0c24a,0,-.05,.65,head);
     const cr=new THREE.ConeGeometry(.1,.75,8);cr.rotateX(-Math.PI/2);const c=mesh(cr,ACC,0,.12,-.45,head);c.scale.x=.5;c.rotation.x=-.25}
    lids=dinoEyes(head,.17,.08,.14,.08,MC,dark);
    jaw=new THREE.Group();jaw.position.set(0,-.1,.15);head.add(jaw);{const lj=new THREE.ConeGeometry(.07,.75,8);lj.rotateX(Math.PI/2);mesh(lj,0xe0b03c,0,-.02,.4,jaw)}
    tail=dinoTail(b,1.5,-.68,.14,3,.35,MC,ACC);
    const WM=M(new THREE.Color(col).lerp(new THREE.Color(belly),.45).getHex(),{side:THREE.DoubleSide,name:tag?tag+'w':undefined});
    for(const s of[-1,1]){const L=dinoLeg(b,s*.42,1.45,.42,MC,MB,.13);hips.push(L.h);fts.push(L.ft);const len=1.4;
      const gw=new THREE.BufferGeometry();gw.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, 0,-len*.9,.05, s*1.35,.55,-.45, 0,0,0, s*1.35,.55,-.45, -s*.15,-.15,-.85],3));gw.computeVertexNormals();
      const wg=mesh(gw,WM,0,0,0,L.h);wg.castShadow=true;const bn=mesh(new THREE.CylinderGeometry(.04,.03,1.5,6),MC,s*.67,.28,-.22,L.h);bn.rotation.set(-.4,0,-s*1.05);arms.push(L.h)}
    for(const s of[-1,1]){const L=dinoLeg(b,s*.28,1.2,-.38,MC,MB,.16);hips.push(L.h);fts.push(L.ft)}
    neck={y:1.95,z:.5,rx:.55};back={y:2.0,z:-.1};tagY=3.7}
  else{ /* steg */
    body=mesh(S(),MC,0,1.45,-.05,b);body.scale.set(.85,.82,1.4);mesh(S(),MB,0,1.2,.1,b).scale.set(.7,.55,1.15);stripes(0,1.2,.1,.7,.55,1.15,5);
    const nk=mesh(new THREE.CylinderGeometry(.2,.32,.75,12),MC,0,1.2,1.35,b);nk.rotation.x=1.05;
    head=new THREE.Group();head.position.set(0,1.0,1.75);b.add(head);
    mesh(S(),MC,0,.03,.12,head).scale.set(.27,.23,.4);mesh(S(),MC,0,-.03,.42,head).scale.set(.2,.16,.24);
    lids=dinoEyes(head,.19,.1,.22,.08,MC,dark);
    jaw=new THREE.Group();jaw.position.set(0,-.1,.12);head.add(jaw);mesh(S(),MB,0,-.03,.24,jaw).scale.set(.18,.07,.28);
    for(let k=0;k<8;k++){const t=k/7,h=.35+Math.sin(t*Math.PI)*.45,z=1.05-k*.36,y=1.45+.8*Math.sqrt(Math.max(0,1-Math.pow((z+.05)/1.4,2)));
      const pl=mesh(new THREE.OctahedronGeometry(1,1),ACC,(k%2?.1:-.1),y+h*.5,z,b);pl.scale.set(.06,h*.9,.26);pl.castShadow=true}spots(0,1.45,-.05,.85,.82,1.4,3,.13);head.scale.setScalar(1.15);
    tail=dinoTail(b,1.5,-1.3,.38,4,.85,MC,ACC);
    const last=tail[tail.length-1];for(const[x,y,rz]of[[-.12,.1,.9],[.12,.1,-.9],[-.1,.15,.6],[.1,.15,-.6]]){const sp=mesh(new THREE.ConeGeometry(.05,.5,8),0xf6efdc,x,y,-.5,last);sp.rotation.z=rz}
    for(const[x,y,z]of[[-.5,1.0,.85],[.5,1.0,.85],[-.55,1.25,-.75],[.55,1.25,-.75]]){const L=dinoLeg(b,x,y,z,MC,MB,.25);hips.push(L.h);fts.push(L.ft)}
    neck={y:1.2,z:1.4,rx:1.05};back={y:2.5,z:.5};tagY=3.9}
  /* v2: gộp các mesh cứng cùng khớp (ít draw call); thân, mí mắt, cung mắt nháy vẫn để riêng vì còn cử động */
  if(V2CH){body.userData.keep=1;lids.forEach(l=>l.userData.keep=1);(lids.arcs||[]).forEach(a=>a.userData.keep=1);LODS.push(g.userData.lod=V2.farLod(g,{skin:col}));/* v2: nét viền hoạt hình (outline.js), gộp chung hình nên không thêm draw call */if(V2.outline&&OLON)V2.outline(g,{skip:g.userData.lod.lo});V2.compactRig(g,{colors:true});blobShadow(g,kind==='long'||kind==='anky'||kind==='steg'?1.6:1.2).visible=SHADOWLESS}
  return{g,b,t:torso,wink:0,body,hips,tail,head,jaw,lids,fts,arms,MC,MB,kind,neck,back,tagY,legPh:hips.length>2?[0,Math.PI,Math.PI,0]:[0,Math.PI],
    base:[new THREE.Color(col),new THREE.Color(belly)],ph:0,chomp:0,roar:0,lastS:1,seed:Math.random()*9,look:0,blink:2,tired:0,happy:0}}
function animDino(d,spd,dt,onStep){d.ph+=dt*(2+spd*1.6);const k=Math.min(1,spd/3),s=Math.sin(d.ph),t=performance.now()/1000,quad=d.hips.length>2;
  d.hips.forEach((h,i)=>h.rotation.x=Math.sin(d.ph+d.legPh[i])*(quad?.55:.75)*k);
  d.b.position.y=Math.abs(s)*(quad?.06:.1)*k-d.tired*.12-(d.xy||0)+(k<.2?Math.abs(Math.sin(t*4.5+d.seed))*.1*d.happy:0);d.b.rotation.z=s*(quad?.02:.04)*k;
  d.body.scale.y=d.body.userData.sy||(d.body.userData.sy=d.body.scale.y);d.body.scale.y=d.body.userData.sy*(1+Math.sin(t*(2.3+d.tired*2)+d.seed)*(.024+d.tired*.02));
  d.tail.forEach((p,i)=>{p.rotation.y=Math.sin(d.ph*.6+t*(1-k)*(1+d.happy)-i*.7)*(.1+.1*k+.12*d.happy);p.rotation.x=(i?.06:.12)+d.tired*.1});
  d.look+=((k<.2?Math.sin(t*.6+d.seed)*.45:0)-d.look)*Math.min(1,dt*3);d.head.rotation.y=d.look;
  let j=.04+Math.max(0,Math.sin(t*.9+d.seed))*.05+(d.xj||0),hx=Math.sin(d.ph*2)*.05*k+d.tired*.4-d.happy*.08+(d.xh||0);
  if(d.chomp>0){d.chomp-=dt;j=Math.abs(Math.sin(d.chomp*16))*.55;hx=.25}
  else if(d.roar>0){d.roar-=dt;j=.75;hx=-.45}
  d.jaw.rotation.x+=(j-d.jaw.rotation.x)*Math.min(1,dt*22);d.head.rotation.x+=(hx-d.head.rotation.x)*Math.min(1,dt*10);
  d.blink-=dt;if(d.blink<0)d.blink=2.5+Math.random()*3;const ls=d.blink<.13?1:.01+d.tired*.62;d.lids.forEach(l=>l.scale.y=ls);if(d.wink>0){d.wink-=dt;d.lids[1].scale.y=1}const wk=d.wink>0;if(d.lids.arcs&&d.lids.arcs[1].visible!==wk)d.lids.arcs[1].visible=wk;
  const sg=s>0?1:-1;if(sg!==d.lastS){d.lastS=sg;if(k>.25&&onStep)onStep(sg>0?0:1,k)}}

/* v2: bé khủng long nhỏ và có tới 3-6 con, nên rig gọn hơn: tay gộp vào thân, cả đuôi vẫy như một khối,
   da vảy đổi thành màu trơn (nhìn từ xa không thấy vảy) rồi gộp theo màu đỉnh. ~35 draw call -> ~11 mỗi bé */
function v2Baby(d){if(!V2CH)return d;d.g.updateMatrixWorld(true);const at=(from,to)=>[...from.children].forEach(c=>{if(c.isMesh&&!c.userData.keep)to.attach(c)});
  d.arms.forEach(a=>at(a,d.b));d.tail.slice(1).forEach(t=>at(t,d.tail[0]));d.fts.forEach(f=>at(f,f.parent));/* bàn chân không cử động riêng (chỉ hông xoay): gộp vào chân; đồ đeo ở chân vẫn gắn vào nhóm bàn chân */
  d.g.traverse(m=>{if(m.isMesh&&m.material.map&&!m.userData.keep)m.material=M(m.material.color.getHex())});
  if(V2.outline&&OLON)V2.outline(d.g,{skip:d.g.userData.lod&&d.g.userData.lod.lo});V2.compactRig(d.g,{colors:true,again:true});return d}
const COLS=[[0x58ad3c,0xdcf0a8,0x2e6a27],[0xf2813a,0xffdcae,0xa84a14]];
for(const c of[0x3f8fe0,0x9b6ad6,0xf06ba8,0xe9c230,0x2bb5a6,0xd9483b,0x9c6b3e,0x8f9aa6]){const a=new THREE.Color(c);COLS.push([c,a.clone().lerp(new THREE.Color(0xffffff),.6).getHex(),a.clone().lerp(new THREE.Color(0x000000),.45).getHex()])}
const HEX=COLS.map((c,i)=>i===0?'#7fd35a':i===1?'#ff8a3d':'#'+new THREE.Color(c[0]).lerp(new THREE.Color(0xffffff),.25).getHexString());
const markers=[];
function makePlayer(i,off){const d=makeDino(...COLS[i],'p'+i);d.g.position.set(-2.5+i*1.8,0,4+(i%2)*1.5);d.g.position.y=hAt(d.g.position.x,d.g.position.z);d.g.visible=!off;scene.add(d.g);
  const g=new THREE.Group();const c=mesh(new THREE.ConeGeometry(.32,.7,16),COLS[i][0],0,0,0,g,{emissive:COLS[i][0],emissiveIntensity:.5});c.rotation.x=Math.PI;
  const r=new THREE.Mesh(new THREE.RingGeometry(1.1,1.35,40),new THREE.MeshBasicMaterial({color:COLS[i][0],transparent:true,opacity:.7,depthWrite:false}));r.rotation.x=-Math.PI/2;
  g.visible=r.visible=false;scene.add(g,r);markers[i]={g,r};
  return{i,name:i?'Cam':'Xanh',hex:HEX[i],css:HEX[i],kind:'rex',col:i,d,food:70,stars:0,items:[],busy:false,vx:0,vz:0,cd:0,cand:null,off:!!off}}
const P=[makePlayer(0),makePlayer(1)];
function ensurePlayer(s){while(P.length<=s)P.push(makePlayer(P.length,true));return P[s]}

/* ================= Con mồi, bụi quả, tổ trứng, con mồi lớn ================= */
function spot(min=8,out){for(let t=0;t<60;t++){const a=rnd()*6.28,d=ringD(out?1:0,1,min,WR0-2,WR-2),x=Math.cos(a)*d,z=Math.sin(a)*d;
  if(Math.hypot(x-LAKE.x,z-LAKE.z)>LAKE.shore+1&&!nearNest(x,z,5)&&!nearLmk(x,z,6))return[x,z]}return[20,0]}
const CRIT=CHM.crit||(['mouse','rabbit','frog','turtle','beetle','lizard','chick']);
function makeCritter(kind){const g=new THREE.Group(),b=new THREE.Group();g.add(b);const legs=[];let hop=0,spd=1;
  const leg=(x,y,z,c,len=.4,r=.07)=>{const l=new THREE.Group();l.position.set(x,y,z);b.add(l);mesh(new THREE.CylinderGeometry(r,r*.7,len,6),c,0,-len/2,0,l);legs.push(l)};
  const eyes=(x,y,z,r=.055)=>{for(const s of[-1,1]){mesh(S(r,8,6),0x111111,s*x,y,z,b);mesh(S(r*.35,6,4),0xffffff,s*x+s*r*.3,y+r*.4,z+r*.6,b)}};
  if(kind==='mouse'){const bo=mesh(S(.45,16,12),0x8a5a3b,0,.55,0,b);bo.scale.set(1,.85,1.35);mesh(S(.4,14,10),0xdcb892,0,.45,.1,b).scale.set(.85,.7,1.2);
    mesh(S(.29,14,10),0x9a6844,0,.78,.58,b);mesh(S(.07,8,6),0x2b1a10,0,.74,.86,b);eyes(.15,.85,.75);
    for(const s of[-1,1]){const e=mesh(new THREE.ConeGeometry(.09,.25,8),0x9a6844,s*.14,1.05,.5,b);e.rotation.z=-s*.3}
    const tl=cone(.07,.75,0x7a4e33,b);tl.position.set(0,.65,-.55);tl.rotation.x=-.5;for(const[x,z]of[[-.2,.3],[.2,.3],[-.2,-.3],[.2,-.3]])leg(x,.4,z,0x7a4e33)}
  else if(kind==='rabbit'){const c=rnd()<.5?0xf3efe8:0xb8a99a;const bo=mesh(S(.45,16,12),c,0,.55,-.05,b);bo.scale.set(.9,.9,1.2);mesh(S(.3,14,10),c,0,.95,.45,b);
    for(const s of[-1,1]){const e=mesh(S(1,10,8),c,s*.12,1.45,.35,b);e.scale.set(.08,.32,.05);e.rotation.z=-s*.15;const ei=mesh(S(1,8,6),0xf2a7b8,s*.12,1.45,.39,b);ei.scale.set(.05,.25,.02);ei.rotation.z=-s*.15}
    mesh(S(.06,8,6),0xe88aa0,0,.93,.74,b);eyes(.15,1.02,.65);mesh(S(.15,10,8),0xffffff,0,.65,-.6,b);for(const[x,z]of[[-.18,.3],[.18,.3],[-.2,-.3],[.2,-.3]])leg(x,.4,z,c,.35,.08);hop=1;spd=1.15}
  else if(kind==='frog'){const c=0x5fb33a;const bo=mesh(S(.45,16,12),c,0,.38,0,b);bo.scale.set(1.1,.65,1.15);mesh(S(.38,12,10),0xcfe8a0,0,.3,.1,b).scale.set(.9,.45,.95);
    for(const s of[-1,1]){mesh(S(.14,10,8),c,s*.22,.68,.3,b);mesh(S(.08,8,6),0x111111,s*.25,.74,.38,b);const bl=mesh(S(1,10,8),c,s*.42,.2,-.2,b);bl.scale.set(.15,.12,.32)}
    mesh(S(1,10,8),0x3a7a22,0,.4,.48,b).scale.set(.25,.03,.05);for(const[x,z]of[[-.25,.3],[.25,.3],[-.42,-.25],[.42,-.25]])leg(x,.25,z,c,.22,.06);hop=1.6;spd=.9}
  else if(kind==='turtle'){const sh=mesh(new THREE.SphereGeometry(.55,18,10,0,Math.PI*2,0,Math.PI/2),0x5d7a3a,0,.28,0,b);sh.scale.set(1,.75,1.15);
    for(let i=0;i<6;i++){const a=i/6*Math.PI*2;mesh(S(.12,8,6),0x7d9a4f,Math.cos(a)*.3,.55,Math.sin(a)*.34,b).scale.y=.4}mesh(S(.13,8,6),0x7d9a4f,0,.66,0,b).scale.y=.4;
    mesh(S(.6,14,8),0xd8c58a,0,.26,0,b).scale.set(.9,.12,1.05);mesh(S(.17,12,10),0x8fb067,0,.35,.68,b);eyes(.08,.42,.8,.04);
    for(const[x,z]of[[-.38,.35],[.38,.35],[-.38,-.35],[.38,-.35]])leg(x,.25,z,0x8fb067,.2,.09);spd=.55}
  else if(kind==='beetle'){const c=[0x2a4fb0,0xc0392b,0x1f8a5a][(rnd()*3)|0];const bo=mesh(S(.35,16,12),c,0,.32,-.05,b,{metalness:.5,roughness:.25});bo.scale.set(1,.7,1.3);
    mesh(new THREE.BoxGeometry(.02,.2,.8),0x111111,0,.52,-.05,b);mesh(S(.16,10,8),0x1a1a1a,0,.3,.45,b);eyes(.08,.36,.56,.035);
    for(const s of[-1,1]){const an=mesh(new THREE.CylinderGeometry(.012,.012,.4,4),0x1a1a1a,s*.08,.5,.62,b);an.rotation.x=.9;an.rotation.z=s*.4;for(const z of[.2,0,-.2])leg(s*.3,.25,z,0x1a1a1a,.25,.025)}spd=1.1}
  else if(kind==='lizard'){const c=[0x2bb5a6,0xe07b2c,0x6cbd45][(rnd()*3)|0];const bo=mesh(S(.25,14,10),c,0,.28,0,b);bo.scale.set(1,.7,2.2);
    mesh(S(.18,12,10),c,0,.3,.6,b).scale.set(1,.8,1.4);eyes(.1,.38,.7,.04);const tl=cone(.13,1.2,c,b);tl.position.set(0,.26,-.5);
    for(let i=0;i<4;i++)mesh(S(.06,6,4),0xffffff,0,.44,.3-i*.2,b).scale.y=.4;
    for(const[x,z]of[[-.28,.3],[.28,.3],[-.28,-.3],[.28,-.3]]){leg(x,.22,z,c,.22,.05);legs[legs.length-1].rotation.z=x>0?-.9:.9}spd=1.3}
  else if(kind==='bat'){const bo=mesh(S(.28,12,10),0x3a2f4a,0,.9,0,b);bo.scale.set(1,1,1.2);mesh(S(.2,10,8),0x3a2f4a,0,1.12,.25,b);eyes(.08,1.18,.4,.04);
    for(const s of[-1,1]){const e=mesh(new THREE.ConeGeometry(.07,.2,6),0x3a2f4a,s*.1,1.32,.22,b);const w=mesh(new THREE.BoxGeometry(.7,.03,.45),0x5a4a6e,s*.5,.95,0,b);w.rotation.z=s*.3;legs.push(w)}hop=1.4;spd=1.2}
  else if(kind==='penguin'){const bo=mesh(S(.4,16,12),0x22262e,0,.62,0,b);bo.scale.set(.9,1.25,.85);mesh(S(.33,14,10),0xffffff,0,.58,.14,b).scale.set(.85,1.1,.6);
    mesh(S(.26,12,10),0x22262e,0,1.18,0,b);const bk=new THREE.ConeGeometry(.06,.2,8);bk.rotateX(Math.PI/2);mesh(bk,0xffa21f,0,1.14,.3,b);eyes(.1,1.24,.2,.035);
    for(const s of[-1,1]){const w=mesh(S(1,8,6),0x22262e,s*.36,.7,0,b);w.scale.set(.07,.3,.18);w.rotation.z=s*.25}for(const x of[-.13,.13])leg(x,.2,.05,0xffa21f,.18,.06);hop=.4;spd=.7}
  else if(kind==='snake'){const c=[0x3f9a3a,0xd9a326,0x2b8a8a][(rnd()*3)|0];for(let i=0;i<7;i++){const sg=mesh(S(.2-i*.018,12,8),i%2?c:0xf2d04a,Math.sin(i*.9)*.25,.2,.5-i*.28,b);sg.scale.y=.75}
    mesh(S(.22,12,8),c,0,.24,.75,b).scale.set(1,.7,1.3);eyes(.1,.36,.85,.035);const tg=mesh(new THREE.BoxGeometry(.04,.02,.25),0xe63946,0,.2,1.02,b);tg.castShadow=false;spd=.8}
  else if(kind==='parrot'){const c=[0xe63946,0x2a9d4b,0x2f6fd6][(rnd()*3)|0];mesh(S(.3,14,10),c,0,.6,0,b).scale.set(.9,1.1,1);mesh(S(.22,12,10),c,0,1,.15,b);
    const bk=new THREE.ConeGeometry(.08,.2,8);bk.rotateX(Math.PI/2+.5);mesh(bk,0xf2d04a,0,.95,.38,b);eyes(.1,1.05,.3,.035);
    for(const s of[-1,1]){const w=mesh(S(1,8,6),[0xffc83d,0x2f6fd6,0xe63946][(rnd()*3)|0],s*.28,.65,-.05,b);w.scale.set(.06,.25,.3)}
    const tl=mesh(new THREE.BoxGeometry(.12,.04,.6),c,0,.45,-.45,b);tl.rotation.x=-.5;for(const x of[-.1,.1])leg(x,.32,0,0x555555,.3,.03);hop=.8}
  else if(kind==='crab'){const c=[0xe8552f,0xf07a2a,0xd9402b][(rnd()*3)|0];const bo=mesh(S(.42,16,10),c,0,.42,0,b);bo.scale.set(1.25,.55,.95);
    for(const s of[-1,1]){const st=mesh(new THREE.CylinderGeometry(.03,.03,.25,5),c,s*.14,.66,.28,b);mesh(S(.07,8,6),0x111111,s*.14,.8,.3,b);
      const arm=mesh(new THREE.CylinderGeometry(.05,.05,.35,6),c,s*.48,.45,.32,b);arm.rotation.z=s*1.1;const cl=mesh(S(.16,10,8),c,s*.64,.55,.5,b);cl.scale.set(1,.7,1.3);
      for(const z of[.15,-.05,-.25])leg(s*.45,.38,z,c,.32,.035)}
    legs.forEach((l,i)=>l.rotation.z=(i%2?-1:1)*.7);spd=1.05}
  else{const c=0xffd84a;mesh(S(.32,14,10),c,0,.55,0,b).scale.set(1,.95,1.1);mesh(S(.22,12,10),c,0,.9,.22,b);const bk=new THREE.ConeGeometry(.06,.16,8);bk.rotateX(Math.PI/2);mesh(bk,0xff8c1a,0,.88,.45,b);
    eyes(.1,.96,.36,.035);for(const s of[-1,1]){const w=mesh(S(1,8,6),0xf5c732,s*.3,.58,0,b);w.scale.set(.06,.18,.22)}for(const x of[-.1,.1])leg(x,.3,0,0xff8c1a,.3,.03);hop=.6}
  return{g,b,legs,hop,spd}}
const prey=[];for(let n=0;n<NPREY;n++){RS=n>=28?1:0;const kind=CRIT[n%CRIT.length],c=makeCritter(kind),[x,z]=spot(8,n>=28);let bl=null;if(V2CH){LODS.push(c.g.userData.lod=V2.farLod(c.g));V2.compactRig(c.g,{colors:true});bl=blobShadow(c.g,.6);bl.visible=SHADOWLESS}c.g.position.set(x,hAt(x,z),z);scene.add(c.g);
  prey.push({blob:bl,g:c.g,b:c.b,legs:c.legs,hop:c.hop,spd:c.spd,kind,dir:Math.random()*6.3,alive:true,re:0,scare:0,ph:0})}
/* v2: quả mọng dùng khối 20 mặt (20 tam giác) thay cho cầu 160 tam giác: quả nhỏ, nhìn không khác */
RS=0;DYNC.push(...prey.map(r=>r.g));
const BERRY=new THREE.IcosahedronGeometry(.15,0),BLEAF=[];
/* bụi riêng của chương (vỏ sò, khối băng, đống đá...): phần đứng yên gộp tĩnh cùng lá bụi, vật nhặt (br) gộp mesh cùng màu, còn lại ~2 draw call mỗi bụi thay vì ~9 */
const bushLo=(g,br)=>{if(!V2CH||!br)return;V2.compactRig(br,{colors:true});g.updateMatrixWorld(true);g.children.forEach(c=>{if(c!==br)BLEAF.push(c)})};
const bushes=[];for(let n=0;n<NBUSH;n++){RS=n>=24?1:0;const g=new THREE.Group(),[x,z]=spot(6,n>=24);g.position.set(x,hAt(x,z),z);
  if(CHM.pick&&CHM.pick.bush){const br=CHM.pick.bush(g,n);scene.add(g);bushLo(g,br);bushes.push({g,br,has:true,t:0,x,z});solids.push({x,z,r:.9});continue}
  if(CHM.bush){const r=CHM.bush(g,n);if(r){scene.add(g);bushLo(g,r[0]);bushes.push({g,br:r[0],has:true,t:0,x,z});if(r[1])solids.push({x,z,r:r[1]});continue}}
  for(let i=0;i<4;i++){const l=mesh(jit(new THREE.IcosahedronGeometry(.75,V2LOD?1:2),.1),[0x2f7d32,0x37903a][i%2],(i%2-.5)*.8,.75+(i>1?.3:0),(i>>1)*.6-.3,g);l.scale.setScalar(1+rnd()*.3)}
  const br=new THREE.Group();g.add(br);
  for(let k=0;k<11;k++){const a=k*.57,h=.55+((k*37)%5)*.14;mesh(V2CH?BERRY:S(.15,10,8),0xd81f3a,Math.cos(a)*1.15,h+.3,Math.sin(a)*1.05,br,{roughness:.3})}
  scene.add(g);if(V2CH){V2.compactRig(br);g.updateMatrixWorld(true);g.children.forEach(c=>{if(c!==br)BLEAF.push(c)})}
  bushes.push({g,br,has:true,t:0,x,z});solids.push({x,z,r:1.2})}
/* v2: lá bụi đứng yên nên gộp tĩnh cả 24 bụi (vài draw call); chỉ chùm quả (br) còn riêng vì ẩn/hiện khi hái */
if(V2CH){const L0=scene.children.length;BLEAF.forEach(c=>scene.attach(c));mergeStatic(L0,scene.children.length)}
const EGGC=[[0xf4ecd2,0xb8935a],[0xdff1ff,0x6f9fd8],[0xe4f7df,0x5fae58],[0xffe1ec,0xd77aa0]];
const N0=scene.children.length;
RS=0;DYNC.push(...bushes.map(b=>b.g));
NESTS.forEach(N=>{const ny=hAt(N.x,N.z),n=mesh(jit(new THREE.TorusGeometry(1.7,.6,10,22),.08),0x8b6a3e,N.x,ny+.35,N.z);n.rotation.x=-Math.PI/2;scene.add(n);
 for(let i=0;i<30;i++){const a=i*.21,s=mesh(new THREE.CylinderGeometry(.03,.03,1.4,4),0xb89255,N.x+Math.cos(a)*1.7,ny+.75,N.z+Math.sin(a)*1.7,scene);s.rotation.set(rnd(),a,1.3)}
 solids.push({x:N.x,z:N.z,r:1.7})});
if(V2CH)mergeStatic(N0,scene.children.length); /* v2: 4 tổ x 31 mesh -> vài draw call */
const eggs=[];NESTS.forEach((N,ni)=>{for(let k=0;k<3;k++){const ny=hAt(N.x,N.z),[c0,c1]=EGGC[ni%EGGC.length],e=mesh(S(.5,18,14),c0,N.x+Math.cos(k*2.1)*.7,ny+.75,N.z+Math.sin(k*2.1)*.7,null,{roughness:.5});
  e.scale.set(1,1.3,1);scene.add(e);for(let s=0;s<5;s++)mesh(S(.08,8,6),c1,Math.cos(s*1.7)*.45,-.2+s*.13,Math.sin(s*1.7)*.42,e);if(V2CH)V2.bakeInto(e);eggs.push({m:e,done:false,y:e.position.y,n:ni})}});
const big=(()=>{const g=new THREE.Group(),b=new THREE.Group();g.add(b);const body=mesh(S(1,22,16),0x7a8ba3,0,2.2,0,b);body.scale.set(1.6,1.3,2.5);
  mesh(S(1,18,12),0xa9b6c6,0,1.85,.2,b).scale.set(1.3,.9,2.1);
  const h=new THREE.Group();h.position.set(0,2.3,2.6);b.add(h);const hd=mesh(S(1,16,12),0x8696ad,0,0,.4,h);hd.scale.set(.65,.6,.85);
  const fr=mesh(new THREE.CylinderGeometry(1.5,1.5,.18,24),0xc06a4a,0,.55,-.15,h);fr.rotation.x=1.25;
  for(let i=0;i<9;i++){const a=i/8*Math.PI,k=mesh(S(.16,8,6),0xe6d3a8,Math.cos(a)*1.45,.55+Math.sin(a)*1.45*.95,-.3+Math.sin(a)*.3,h)}
  for(const[x,y,l]of[[-.32,.45,1],[.32,.45,1],[0,-.1,.5]]){const c=mesh(new THREE.ConeGeometry(.12,l,10),0xf2ead7,x,y,1.05,h);c.rotation.x=1.15}
  for(const s of[-1,1])mesh(S(.08,8,6),0x111111,s*.48,.15,.75,h);
  const legs=[];for(const[x,z]of[[-.95,1.3],[.95,1.3],[-.95,-1.3],[.95,-1.3]]){const l=new THREE.Group();l.position.set(x,1.5,z);b.add(l);mesh(new THREE.CylinderGeometry(.4,.32,1.5,10),0x6c7d93,0,-.75,0,l);legs.push(l)}
  const t=cone(.55,2.4,0x7a8ba3,b,14);t.position.set(0,2,-2.3);t.rotation.x=.25;
  const[x,z]=spot(16);g.position.set(x,hAt(x,z),z);if(V2CH){LODS.push(g.userData.lod=V2.farLod(g));V2.compactRig(g,{colors:true})}scene.add(g);return{g,b,legs,head:h,dir:0,ph:0,scare:0}})();
/* Móc noBig (Tổ riêng): không có con mồi lớn. Đưa ra rất xa và bỏ khỏi cảnh, vòng lặp vẫn chạy như cũ nhưng không vẽ, không tới gần được */
if(CHM.noBig){scene.remove(big.g);big.g.position.set(1e4,0,1e4)}
const babies=[];

/* Chỉ dẫn mục tiêu */


/* ================= Hiệu ứng: hạt, gợn nước, dấu chân, chim, bướm ================= */
const parts=[];for(let i=0;i<(coarse?220:340);i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,transparent:true,depthWrite:false}));s.visible=false;scene.add(s);parts.push({s,life:0})}
let pi=0;
function emit(x,y,z,n,o){for(let k=0;k<n;k++){const p=parts[pi=(pi+1)%parts.length],a=Math.random()*6.28,sp=(o.speed??2)*(.4+Math.random()*.8);
  p.s.visible=true;p.s.position.set(x+(Math.random()-.5)*(o.spread??.5),y+(Math.random()-.5)*(o.spreadY??0),z+(Math.random()-.5)*(o.spread??.5));
  p.vx=Math.cos(a)*sp;p.vz=Math.sin(a)*sp;p.vy=(o.up??2)*(.6+Math.random()*.8);p.g=o.g??9;p.drag=o.drag??0;p.life=p.max=(o.life??1)*(.7+Math.random()*.6);
  p.sz=(o.size??.3)*(.7+Math.random()*.6);p.grow=o.grow??0;p.op=o.op??1;const m=p.s.material;m.color.set(o.colors?o.colors[Math.random()*o.colors.length|0]:o.color);
  m.blending=o.add?THREE.AdditiveBlending:THREE.NormalBlending;p.s.scale.setScalar(p.sz)}}
const FX={dust:(x,y,z,n=4)=>emit(x,y+.15,z,n,{color:0xcdb894,speed:.7,up:.5,g:-.3,life:1,size:.55,grow:1.6,op:.5,drag:2}),
  sparkle:(x,y,z)=>emit(x,y+2.5,z,34,{colors:[0xffe066,0xfff6b0,0xffffff,0xffb347],speed:3.2,up:5,g:7,life:1.1,size:.35,add:true}),
  splash:(x,y,z)=>emit(x,y+.1,z,26,{colors:[0x9fd8ff,0xffffff,0x6cc3f0],speed:2,up:4.5,g:12,life:.8,size:.24}),
  berry:(x,y,z)=>emit(x,y+1.2,z,16,{colors:[0xe0283c,0xff6b6b,0x7a1020],speed:2.5,up:3,g:10,life:.9,size:.2}),
  crumbs:(x,y,z)=>emit(x,y+.6,z,16,{colors:[0xa8714a,0xdcb892,0x6b4226],speed:2.2,up:3,g:10,life:.8,size:.18}),
  hatch:(x,y,z)=>{emit(x,y+.8,z,14,{color:0xf4ecd2,speed:2.5,up:4,g:12,life:1.2,size:.3});emit(x,y+1,z,46,{colors:[0xff6b6b,0xffd23f,0x6cc24a,0x4fc3f7,0xb99cff],speed:3.5,up:6,g:7,life:1.5,size:.26})},
  smoke:()=>emit(14+(Math.random()-.5)*4,27,-165,1,{colors:[0x8a8580,0x9e9a94,0x6f6a66],speed:.4,up:1.6,g:-.03,life:9,size:4,grow:2.5,op:.45,drag:.1}),
  ember:()=>emit(14,27,-165,1,{colors:[0xff7a2a,0xffb347],speed:2,up:6,g:5,life:1.6,size:.9,add:true}),
  wake:(x,y,z)=>emit(x,y,z,2,{color:0xd8ecf5,speed:.3,up:.4,g:0,life:.8,size:.6,grow:1.5,op:.4,drag:2})};
function updParts(dt){for(const p of parts){if(p.life<=0)continue;p.life-=dt;if(p.life<=0){p.s.visible=false;continue}
  const d=Math.max(0,1-p.drag*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.s.position.x+=p.vx*dt;p.s.position.y+=p.vy*dt;p.s.position.z+=p.vz*dt;
  const t=p.life/p.max;p.s.scale.setScalar(p.sz*(1+p.grow*(1-t)));p.s.material.opacity=p.op*Math.min(1,t*2.5)}}
const ripples=[];for(let i=0;i<8;i++){const r=new THREE.Mesh(new THREE.RingGeometry(.85,1,40),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false}));
  r.rotation.x=-Math.PI/2;r.visible=false;scene.add(r);ripples.push({r,t:0})}
let ri=0;function ripple(x,z,size=1){const q=ripples[ri=(ri+1)%ripples.length];q.r.position.set(x,WATER_Y+.02,z);q.t=1.6;q.size=size;q.r.visible=true}
const prints=[];{const g=new THREE.CircleGeometry(.2,10);for(let i=0;i<90;i++){const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x3b2f1e,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  m.rotation.x=-Math.PI/2;m.scale.set(1,1.5,1);m.visible=false;scene.add(m);prints.push({m,t:0})}}
let fi=0;function footprint(x,z,rot,s=1){const f=prints[fi=(fi+1)%prints.length];f.m.position.set(x,hAt(x,z)+.04,z);f.m.rotation.z=-rot;f.m.scale.set(s,1.5*s,1);f.t=6;f.m.visible=true}
const birds=[];for(let i=0;i<7;i++){const g=new THREE.Group();mesh(S(.18,8,6),0x333a40,0,0,0,g).scale.set(.8,.7,1.6);
  const w=[-1,1].map(s=>{const p=new THREE.Group();g.add(p);const m=mesh(new THREE.BoxGeometry(.9,.03,.32),0x2a3036,s*.45,0,0,p);m.castShadow=false;return p});
  scene.add(g);birds.push({g,w,r:15+Math.random()*25,a:Math.random()*6.28,h:16+Math.random()*10,s:(.15+Math.random()*.12)*(i%2?1:-1),cx:(Math.random()-.5)*20,cz:(Math.random()-.5)*20})}
const flies=[];for(let i=0;i<12;i++){const g=new THREE.Group(),c=[0xffd23f,0xff8ec6,0x7fc8ff,0xffffff][i%4];
  const w=[-1,1].map(s=>{const p=new THREE.Group();g.add(p);const pg=new THREE.PlaneGeometry(.28,.22);pg.translate(s*.14,0,0);
    const m=new THREE.Mesh(pg,new THREE.MeshStandardMaterial({color:c,side:THREE.DoubleSide,roughness:.6}));m.rotation.x=-Math.PI/2;p.add(m);return p});
  const[x,z]=spot(4);g.position.set(x,1.2,z);scene.add(g);flies.push({g,w,tx:x,tz:z,ph:Math.random()*9})}

/* ================= Vật phẩm & rương báu ================= */
const ITEMS=[{id:'claws',n:'Móng vuốt dài',fx:'Bắt mồi được thêm 10 no.'},{id:'hat',n:'Nón Giáng sinh',fx:'Trông thật vui!'},
  {id:'boots',n:'Giày chạy',fx:'Chạy nhanh hơn.'},{id:'scarf',n:'Khăn quàng',fx:'Đói chậm hơn.'},
  {id:'glasses',n:'Kính râm',fx:'Thấy mục tiêu từ xa hơn.'},{id:'bag',n:'Ba lô',fx:'Hái quả được thêm 10 no.'},
  {id:'crown',n:'Vương miện',fx:'Mỗi lần ăn được thêm 5 sao.'},{id:'float',n:'Phao bơi',fx:'Không bị sóng đẩy khi thủy triều lên.',rw:2},{id:'safari',n:'Mũ thám hiểm',fx:'Thấy chỗ đào từ xa hơn.',rw:3},{id:'watch',n:'Đồng hồ đeo tay',fx:'Luôn thấy giờ làng bằng số.',rw:4},{id:'basket',n:'Giỏ trái cây',fx:'Hái quả no thêm 10.',rw:5},{id:'sweater',n:'Áo len',fx:'Không bị lạnh ở núi tuyết.',rw:6},{id:'postcap',n:'Mũ bưu tá',fx:'Giao hàng được thêm 10 sao.',rw:7},{id:'lamp',n:'Đèn đội đầu',fx:'Đuốc trong hang không bao giờ tắt.',rw:8},{id:'wings',n:'Đôi cánh giấy',fx:'Bay khinh khí cầu không cần trả lời.',rw:9},{id:'fcrown',n:'Vương miện lửa',fx:'Dấu hiệu người hùng của đảo.',rw:10},{id:'straw',n:'Mũ rơm',fx:'Thú nông trại đi theo nhanh hơn.',rw:11},{id:'steth',n:'Ống nghe',fx:'Chữa khỏi bệnh nhân được thêm 10 sao.',rw:12},{id:'trainers',n:'Giày thể thao',fx:'Tăng tốc ở cổng đua lâu hơn.',rw:13},{id:'satchel',n:'Cặp sách',fx:'Mang đồ tới lớp được thêm 5 sao.',rw:14},{id:'loupe',n:'Kính lúp',fx:'Thấy chỗ đào xương từ xa hơn.',rw:15},{id:'bow',n:'Nơ cài',fx:'Mời được người tới tiệc thêm 5 sao.',rw:16},{id:'headph',n:'Tai nghe',fx:'Nghe tiếng nhạc từ xa hơn, mời nhạc công thêm 5 sao.',rw:17},{id:'canteen',n:'Bình nước da',fx:'Bình nước ở sa mạc vơi chậm hơn, tìm ốc đảo thêm 5 sao.',rw:18},{id:'nightcap',n:'Mũ ngủ',fx:'Tìm được trang truyện thêm 5 sao.',rw:19},{id:'trident',n:'Đinh ba',fx:'Dấu hiệu người hùng biển cả; thắp hải đăng thêm 5 sao.',rw:20},
  {id:'horn',n:'Cái kèn',fx:'Gầm là con mồi gần đó đứng im 2 giây.'},{id:'bubble',n:'Bong bóng xà phòng',fx:'Gầm là thổi bong bóng nhốt con mồi 3 giây.'},
  {id:'drum',n:'Trống con',fx:'Gầm là đánh trống, các bạn ở gần nhảy theo.'},{id:'firework',n:'Pháo hoa',fx:'Trả lời đúng là pháo hoa nổ trên đầu.'},
  {id:'skate',n:'Ván trượt',fx:'Chạy một lúc là nhảy lên ván, lướt nhanh hơn.'},{id:'kite',n:'Con diều',fx:'Đứng yên là diều chỉ về phía nhiệm vụ.'},
  {id:'sparkle',n:'Đuôi lấp lánh',fx:'Chạy để lại vệt sao lấp lánh.'},{id:'balloon',n:'Bóng bay',fx:'Bóng bay buộc đuôi, mỗi chương một màu.'},
  {id:'mask',n:'Mặt nạ siêu anh hùng',fx:'Đeo cùng Áo choàng thì chạy tóe tia sáng.'},
  {id:'cape',n:'Áo choàng siêu nhân',fx:'Thưởng khi hoàn thành cả 10 chương.',ach:'ch'},{id:'dwings',n:'Cánh rồng',fx:'Thưởng khi nở đủ trứng.',ach:'egg'},
  {id:'halo',n:'Hào quang cầu vồng',fx:'Thưởng khi trả lời đúng 100 câu.',ach:'ok'},
  {id:'goldegg',n:'Trứng vàng',fx:'Thưởng khi học 7 ngày liền.',ach:'streak'},
  {id:'santahat',n:'Mũ Noel',fx:'Thưởng sự kiện Giáng sinh.',ach:'event'},{id:'tetlantern',n:'Đèn lồng Tết',fx:'Thưởng sự kiện Tết.',ach:'event'}];
const has=(p,id)=>p.items.includes(id);
/* Thay đồ (Tung 18/12): bé gỡ hoặc mặc lại đồ đã có. p.hid là danh sách đồ đang cất; đồ cất vẫn giữ tác dụng (has) để không đổi luật chơi.
   Mỗi chỗ (mũ, kính, giày, lưng) chỉ đeo một món: mặc món khác cùng chỗ thì món cũ tự cất. Ván trượt và diều đều cất được: cất thì hình biến mất và tác dụng (trượt nhanh, chỉ đường) cũng tắt. */
const SLOT={head:['hat','santahat','crown','fcrown','straw','safari','postcap','nightcap','lamp','bow'],eyes:['glasses','mask'],feet:['boots','trainers'],back:['bag','satchel','basket']};
const SLOTN={head:'Mũ',eyes:'Kính, mặt nạ',feet:'Giày',back:'Đeo lưng',other:'Đồ khác'};
const WIC={claws:'🐾',hat:'🥳',boots:'🥾',scarf:'🧣',glasses:'🕶️',bag:'🎒',crown:'👑',float:'🛟',safari:'🤠',watch:'⌚',basket:'🧺',sweater:'🧶',postcap:'🧢',lamp:'🔦',wings:'🪽',fcrown:'🔥',straw:'👒',steth:'🩺',trainers:'👟',satchel:'💼',loupe:'🔍',bow:'🎀',headph:'🎧',canteen:'💧',nightcap:'🌙',trident:'🔱',
  kite:'🪁',skate:'🛹',horn:'📯',bubble:'🫧',drum:'🥁',firework:'🎆',sparkle:'✨',balloon:'🎈',mask:'🎭',cape:'🦸',dwings:'🐉',halo:'🌈',goldegg:'🥚',santahat:'🎅',tetlantern:'🏮'};
const NOWEAR=[];
/* Vật thưởng của chương dùng khung dino/kit.js (21 trở đi): khai báo ở chapters.js (item: {id, n, fx, ic, col, col2}); mọi món là mũ đội đầu cùng một kiểu, đổi màu theo chương */
const KITIT={};for(const n in CHS){const it=CHS[n].item;if(!it)continue;KITIT[it.id]=it;ITEMS.push({id:it.id,n:it.n,fx:it.fx,rw:+n});WIC[it.id]=it.ic;SLOT.head.push(it.id)}
const slotOf=id=>Object.keys(SLOT).find(k=>SLOT[k].includes(id))||'other';
const worn=(p,id)=>NOWEAR.includes(id)||!(p.hid||[]).includes(id);
/* Dựng lại khủng long (đồ đang cất thì không gắn hình) */
function redress(p){if(!p.d)return;const k=p.kind,c=p.col;p.kind=null;setLook(p,k,c);setTag(p)}
/* Nhận đồ mới: mặc luôn, món cùng chỗ đang đeo thì cất đi */
function gain(p,id){if(has(p,id))return;p.items.push(id);const s=slotOf(id);let re=false;
  if(s!=='other')SLOT[s].forEach(o=>{if(o!==id&&has(p,o)&&worn(p,o)){(p.hid=p.hid||[]).push(o);re=true}});
  if(re)redress(p);else equip(p.d,id)}
/* Bé bấm mặc/cất một món */
function wearSet(p,id,on){if(!has(p,id)||NOWEAR.includes(id))return;let h=(p.hid||[]).filter(x=>x!==id);
  if(on){const s=slotOf(id);if(s!=='other')SLOT[s].forEach(o=>{if(o!==id&&has(p,o)&&!h.includes(o))h.push(o)})}else h.push(id);
  p.hid=h;redress(p);bagHud(p)}
/* Nhận danh sách đồ cất từ mạng/hồ sơ: trả true nếu khác cái đang có */
function hidSet(p,h){if(!Array.isArray(h))return false;h=h.filter(x=>typeof x==='string').slice(0,80);if(String(h)===String(p.hid||[]))return false;p.hid=h;return true}

/* ================= Vật phẩm mới: hình trên khủng long ================= */
function equip2(d,id,add){const T=d.t||d.b,bk=d.back,nk=d.neck,X=(d.kind==='long'?.85:.65);
  if(id==='horn'){const g=new THREE.Group();g.position.set(-X,bk.y-.2,bk.z+.2);g.rotation.set(0,0,.5);T.add(g);
    const c=new THREE.ConeGeometry(.2,.7,14,1,true);c.rotateZ(-Math.PI/2);add(c,0xffc83d,.25,0,0,g,{metalness:.6,roughness:.3,side:THREE.DoubleSide});add(new THREE.CylinderGeometry(.05,.05,.35,8),0xd9a21f,-.2,0,0,g).rotation.z=Math.PI/2;return 1}
  if(id==='bubble'){const g=new THREE.Group();g.position.set(X,bk.y-.2,bk.z+.25);T.add(g);add(new THREE.CylinderGeometry(.14,.16,.38,12),0xff8ec6,0,0,0,g,{roughness:.3});add(new THREE.CylinderGeometry(.07,.07,.1,10),0xffffff,0,.24,0,g);
    const r=add(new THREE.TorusGeometry(.13,.025,6,16),0x7fc8ff,0,.48,0,g);r.rotation.x=.3;add(new THREE.CylinderGeometry(.015,.015,.2,5),0x7fc8ff,0,.3,0,g);return 1}
  if(id==='drum'){const g=new THREE.Group();g.position.set(X*.95,bk.y-.35,bk.z-.35);g.rotation.z=Math.PI/2;T.add(g);add(new THREE.CylinderGeometry(.28,.28,.32,16),0xe63946,0,0,0,g);
    for(const yy of[-.17,.17])add(new THREE.CylinderGeometry(.3,.3,.05,16),0xfff6d8,0,yy,0,g);for(let k=0;k<6;k++){const a=k/6*Math.PI*2;const l=add(new THREE.CylinderGeometry(.015,.015,.34,4),0xffc83d,Math.cos(a)*.29,0,Math.sin(a)*.29,g);l.castShadow=false}return 1}
  if(id==='firework'){const g=new THREE.Group();g.position.set(-X*.7,bk.y+.25,bk.z-.3);g.rotation.z=.35;T.add(g);add(new THREE.CylinderGeometry(.09,.09,.6,10),0x2f6fd6,0,0,0,g);add(new THREE.ConeGeometry(.12,.22,10),0xe63946,0,.41,0,g);
    for(let k=0;k<3;k++){const a=k/3*Math.PI*2,f=add(new THREE.BoxGeometry(.02,.18,.12),0xffc83d,Math.cos(a)*.1,-.25,Math.sin(a)*.1,g);f.rotation.y=-a}return 1}
  if(id==='skate'){const g=new THREE.Group();g.visible=false;d.g.add(g);add(new THREE.BoxGeometry(1.0,.08,2.1),0xff8a3d,0,.12,0,g);add(new THREE.BoxGeometry(1.02,.02,2.0),0x2a2a2a,0,.17,0,g);
    for(const z of[-.75,.75])for(const x of[-.38,.38]){const w=add(new THREE.CylinderGeometry(.1,.1,.08,10),0xffd23f,x,.06,z,g);w.rotation.z=Math.PI/2}d.skate=g;return 1}
  if(id==='kite'){const g=new THREE.Group();d.g.add(g);const sh=new THREE.Shape();sh.moveTo(0,.8);sh.lineTo(.5,0);sh.lineTo(0,-.9);sh.lineTo(-.5,0);sh.closePath();
    add(new THREE.ShapeGeometry(sh),0xffd23f,0,0,0,g,{side:THREE.DoubleSide});const h2=new THREE.Shape();h2.moveTo(0,.8);h2.lineTo(.5,0);h2.lineTo(0,0);h2.closePath();add(new THREE.ShapeGeometry(h2),0xe63946,0,0,.01,g,{side:THREE.DoubleSide});
    const h3=new THREE.Shape();h3.moveTo(0,-.9);h3.lineTo(-.5,0);h3.lineTo(0,0);h3.closePath();add(new THREE.ShapeGeometry(h3),0x2f6fd6,0,0,.01,g,{side:THREE.DoubleSide});
    for(let k=0;k<4;k++){const b=add(new THREE.BoxGeometry(.18,.08,.02),[0xe63946,0x2bb5a6,0xffd23f,0x9b6ad6][k],0,-1.05-k*.3,0,g);b.rotation.z=(k%2?.4:-.4);b.castShadow=false}
    const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0],3));const ln=new THREE.Line(lg,new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.8}));d.g.add(ln);
    g.position.set(0,d.tagY+1.5,-4);d.kite={g,ln,dir:0};return 1}
  if(id==='sparkle'){d.sparkle=1;const last=d.tail[d.tail.length-1];add(new THREE.OctahedronGeometry(.16,0),0xffe066,0,.05,-.7,last,{emissive:0xffd23f,emissiveIntensity:.9});return 1}
  if(id==='balloon'){const g=new THREE.Group();d.g.add(g);const bm=new THREE.MeshStandardMaterial({color:0xff5a7a,roughness:.35});const ba=mesh(S(.55,18,14),bm,0,0,0,g);ba.scale.set(1,1.18,1);
    add(new THREE.ConeGeometry(.08,.14,8),0xff5a7a,0,-.68,0,g);const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0],3));const ln=new THREE.Line(lg,new THREE.LineBasicMaterial({color:0xffffff}));d.g.add(ln);
    d.balloon={g,ln,m:bm,ph:Math.random()*6};return 1}
  if(id==='mask'){const e=d.head.userData.eye;if(!e)return 1;const MK=M(0x1f3570,{roughness:.4});
    for(const sd of[-1,1]){const r=add(new THREE.TorusGeometry(e.r*1.02,e.r*.3,8,20),MK,sd*e.x,e.y,e.z+e.r*.15,d.head);r.rotation.y=sd*.55;r.castShadow=false}
    const br=add(new THREE.BoxGeometry(e.x*1.2,e.r*.7,e.r*.6),MK,0,e.y+e.r*.15,e.z+e.r*.1,d.head);br.castShadow=false;
    for(const sd of[-1,1]){const t=add(new THREE.BoxGeometry(.05,.08,.45),MK,sd*(e.x+e.r*.7),e.y+e.r*.2,e.z-e.r*1.6,d.head);t.rotation.y=sd*.35;t.rotation.x=.35}
    add(new THREE.BoxGeometry(e.r*.45,e.r*.45,.03),0xffd23f,0,e.y+e.r*.55,e.z+e.r*.42,d.head,{emissive:0xffb000,emissiveIntensity:.4}).rotation.z=Math.PI/4;return 1}
  if(id==='cape'){const ay=bk.y+.38,az=bk.z+.55;const g=new THREE.Group();g.position.set(0,ay,az);T.add(g);
    const geo=new THREE.PlaneGeometry(1.25,1.6,4,6);geo.translate(0,-.8,0);const c=add(geo,0xd62828,0,0,0,g,{side:THREE.DoubleSide,roughness:.6});c.rotation.y=Math.PI;
    add(new THREE.TorusGeometry(.3,.06,6,16,Math.PI),0xffc83d,0,.02,.05,g,{metalness:.6,roughness:.3}).rotation.x=Math.PI/2;
    const st=mesh(starGeo(.16),GOLD,0,-.6,-.02,g);st.rotation.y=Math.PI;d.cape=g;return 1}
  if(id==='dwings'){const WM=M(0x7a3fb8,{side:THREE.DoubleSide,roughness:.55}),dw=[];
    for(const sd of[-1,1]){const g=new THREE.Group();g.position.set(sd*.35,bk.y+.1,bk.z+.25);T.add(g);
      const gw=new THREE.BufferGeometry();gw.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, sd*1.6,.9,-.3, sd*1.3,-.1,-.8, 0,0,0, sd*1.3,-.1,-.8, sd*.6,-.2,-.9, 0,0,0, sd*.6,-.2,-.9, 0,-.1,-.5],3));gw.computeVertexNormals();
      add(gw,WM,0,0,0,g);const bn=add(new THREE.CylinderGeometry(.05,.035,1.85,6),0x4a2378,sd*.8,.45,-.15,g);bn.rotation.set(-.15,0,-sd*1.05);add(new THREE.ConeGeometry(.06,.2,6),0xfff6d8,sd*1.62,.95,-.3,g).rotation.z=-sd*.9;dw.push(g)}
    d.dw=dw;return 1}
  if(id==='santahat'){const g=new THREE.Group();g.position.set(0,.42,0);d.head.add(g);mesh(new THREE.CylinderGeometry(.34,.36,.12,16),0xffffff,0,0,0,g);const c=mesh(new THREE.ConeGeometry(.32,.6,16),0xe63946,0,.34,-.06,g);c.rotation.x=-.45;mesh(S(.1,10,8),0xffffff,0,.58,-.3,g);return 1}
  if(id==='tetlantern'){const g=new THREE.Group();g.position.set(X*.6,bk.y+.2,bk.z-.2);T.add(g);mesh(new THREE.CylinderGeometry(.025,.025,1.1,6),0x7a4a2a,0,.4,0,g).rotation.z=.3;
    const l=mesh(S(.22,12,10),0xd62828,.18,.95,0,g,{emissive:0xff3b2f,emissiveIntensity:.5});l.scale.y=1.25;mesh(new THREE.CylinderGeometry(.1,.1,.06,10),0xffc83d,.18,1.24,0,g);mesh(new THREE.CylinderGeometry(.02,.02,.25,6),0xffc83d,.18,.65,0,g);return 1}
  if(id==='goldegg'){const g=new THREE.Group();g.position.set(0,bk.y+.35,bk.z-.1);T.add(g);const e=mesh(S(.32,16,12),GOLD,0,0,0,g);e.scale.set(1,1.3,1);
    for(let k=0;k<5;k++){const a=k/5*Math.PI*2;mesh(S(.05,8,6),0xffffff,Math.cos(a)*.3,.05+(k%2)*.12,Math.sin(a)*.3,g).castShadow=false}d.gegg=g;return 1}
  if(id==='halo'){const g=new THREE.Group();g.position.set(0,.85,0);d.head.add(g);const RB=[0xff5252,0xff9f1c,0xffe14d,0x4cd964,0x40a9ff,0xa66cff];
    RB.forEach((c,k)=>{const t=add(new THREE.TorusGeometry(.42,.06,6,10,Math.PI/3),c,0,0,0,g,{emissive:c,emissiveIntensity:.55});t.rotation.x=Math.PI/2;t.rotation.z=k*Math.PI/3;t.castShadow=false});d.halo=g;return 1}
  return 0}
/* Vật phẩm có trò: chạy mỗi khung cho mọi người chơi (cả bạn ở máy khác) */
const KITE_T={t:0,pos:null};
function itemTick(dt){const t=tSec;BUF.tick(dt);
  for(const p of P){if(p.off||!p.d)continue;const d=p.d,g=d.g.position;const lx=p._lx??g.x,lz=p._lz??g.z;const v=dt>0?Math.min(12,Math.hypot(g.x-lx,g.z-lz)/dt):0;p._lx=g.x;p._lz=g.z;p._v=(p._v||0)+(v-(p._v||0))*Math.min(1,dt*6);const sp=p._v;
    if(p.dance>0){p.dance-=dt;const k=Math.min(1,p.dance);d.b.position.y+=Math.abs(Math.sin(t*9))*.35*k;d.b.rotation.z+=Math.sin(t*9)*.22*k;d.happy=1}
    if(d.skate){p.runT=sp>3?(p.runT||0)+dt:0;const on=p.runT>1.2;if(on&&!d.skate.visible){d.skate.visible=true;FX.dust(g.x,g.y,g.z,5)}if(!on&&d.skate.visible&&sp<1.5)d.skate.visible=false;p.skating=d.skate.visible;if(p.skating){d.b.position.y+=.22;d.skate.rotation.z=Math.sin(t*3)*.04}}else p.skating=false
    if(d.cape){d.cape.rotation.x=(1.0+Math.min(.45,sp*.07))+Math.sin(t*(4+sp)+p.i)*.06*(.3+sp*.15)}
    if(d.dw){const a=Math.sin(t*(sp>1?9:2.5))*(sp>1?.45:.15);d.dw[0].rotation.z=-a;d.dw[1].rotation.z=a}
    if(d.halo)d.halo.rotation.y+=dt*1.5;
    if(d.sparkle&&sp>2.5&&Math.random()<dt*24){const tp=d.tail[d.tail.length-1].getWorldPosition(v3b);emit(tp.x,tp.y+.2,tp.z,1,{colors:[0xffe066,0xfff6b0,0xb99cff,0x7fc8ff],speed:.4,up:.6,g:-.3,life:1.1,size:.28,add:true})}
    if(has(p,'mask')&&has(p,'cape')&&sp>3&&Math.random()<dt*14){emit(g.x,g.y+1.6,g.z,2,{colors:[0xffd23f,0xffffff,0xff7a2f],speed:2.6,up:1.2,g:0,life:.5,size:.3,add:true,spread:1.2})}
    if(d.balloon){const B=d.balloon,h=d.tagY*.85+1.2;B.ph+=dt*(1.2+sp*.4);if(B.col!==CH+'|'+p.code){B.col=CH+'|'+p.code;let hs=CH*7;for(const ch of String(p.code||p.name||''))hs=(hs*31+ch.charCodeAt(0))>>>0;B.m.color.setHex([0xff5a7a,0xffd23f,0x4fc3f7,0x7cd35a,0xb99cff,0xff8a3d,0x2bb5a6][hs%7])}
      B.g.position.set(.6+Math.sin(B.ph)*.25,h+Math.sin(B.ph*1.3)*.15,-1.6-Math.min(1.2,sp*.18));B.g.rotation.z=Math.sin(B.ph)*.15;const tp=d.tail[d.tail.length-1].getWorldPosition(v3b);d.g.worldToLocal(tp);
      const a=B.ln.geometry.attributes.position;a.setXYZ(0,tp.x,tp.y,tp.z);a.setXYZ(1,B.g.position.x,B.g.position.y-.75,B.g.position.z);a.needsUpdate=true}
    if(d.kite){const K=d.kite;let tx=.75,tz=-.66;p.idleT=sp<.4?(p.idleT||0)+dt:0;
      if(p.idleT>1&&(!NET.role||p.i===NET.me)){if((KITE_T.t-=dt)<=0){KITE_T.t=2;try{const L=misTargets(p);let b=null,bd=1e9;L.forEach(q=>{const dd=Math.hypot(q.x-g.x,q.z-g.z);if(dd<bd){bd=dd;b=q}});KITE_T.pos=b?{x:b.x,z:b.z}:null}catch(e){KITE_T.pos=null}}
        if(KITE_T.pos){const wx=KITE_T.pos.x-g.x,wz=KITE_T.pos.z-g.z,L2=Math.hypot(wx,wz)||1,ry=-d.g.rotation.y,c=Math.cos(ry),s2=Math.sin(ry);tx=(wx*c+wz*s2)/L2;tz=(-wx*s2+wz*c)/L2}}
      {let dl=Math.atan2(tx,tz)-K.dir;dl=Math.atan2(Math.sin(dl),Math.cos(dl));K.dir+=Math.max(-dt*2,Math.min(dt*2,dl))}
      const r=6,h=d.tagY+3+Math.sin(t*1.3+p.i)*.3;K.g.position.set(Math.sin(K.dir)*r+Math.sin(t*1.7)*.2,h,Math.cos(K.dir)*r);K.g.lookAt(d.g.localToWorld(v3b.set(0,h,0)));K.g.rotation.z+=Math.sin(t*2.1)*.15;
      const a=K.ln.geometry.attributes.position;a.setXYZ(0,0,d.back.y,d.back.z);a.setXYZ(1,K.g.position.x,K.g.position.y-.8,K.g.position.z);a.needsUpdate=true}}
  for(const r of prey){if(r.frz>0){r.frz-=dt;if(r.bubM){r.bubM.visible=r.bub>0&&r.frz>0;if(r.bubM.visible){const k=1+Math.sin(t*6)*.05;r.bubM.scale.setScalar(k)}}if(r.frz<=0&&r.bubM)r.bubM.visible=false}}
  if((achT-=dt)<=0){achT=4;P.filter(p=>!p.off&&p.code&&(!NET.role||p.i===NET.me)).forEach(achCheck)}}
let achT=3;
function award(p,id,why){if(has(p,id))return;const it=ITEMS.find(x=>x.id===id);gain(p,id);bagHud(p);const g=p.d.g.position;FX.sparkle(g.x,g.y,g.z);SFX.good();floatText(g,it.n,'#ffd23f',p.i);toast(p.name+' nhận '+it.n+'! '+why,p.i)}
function achCheck(p){try{if(!has(p,'cape')){const b=badgesOf(p.code),C=window.DINO_CAPE||MAXCH;if([...Array(C)].every((_,i)=>b.includes(i+1)))award(p,'cape','Đã hoàn thành cả '+C+' chương.')}
  if(!has(p,'halo')&&(statOf(p.code).ok||0)>=100)award(p,'halo','Đã trả lời đúng 100 câu.');
  if(!has(p,'dwings')&&eggs.length&&eggs.every(e=>e.done))award(p,'dwings','Cả đảo đã nở đủ trứng.')}catch(e){}}
/* Gầm khi có kèn, bong bóng, trống */
function roarItems(p){const g=p.d.g.position;
  if(has(p,'horn')||has(p,'bubble')){const bub=has(p,'bubble'),R2=bub?7:8;if(has(p,'horn')){SFX.good();emit(g.x,g.y+2.5,g.z,10,{colors:[0xffd23f,0xffffff],speed:2,up:2,g:1,life:1,size:.3,add:true})}
    if(bub)emit(g.x,g.y+2,g.z,24,{colors:[0xbfe8ff,0xffd6f0,0xffffff],speed:2.2,up:1.4,g:-.6,life:1.8,size:.4,op:.6,spread:1.5});
    for(const r of prey){if(!r.alive)continue;const dd=Math.hypot(r.g.position.x-g.x,r.g.position.z-g.z);if(dd>R2)continue;r.frz=Math.max(r.frz||0,bub?3:2);r.bub=bub?1:0;
      if(bub){if(!r.bubM){r.bubM=new THREE.Mesh(S(.9,16,12),new THREE.MeshStandardMaterial({color:0xbfe8ff,transparent:true,opacity:.35,roughness:.1,metalness:.2,depthWrite:false}));r.bubM.position.y=.6;r.g.add(r.bubM)}r.bubM.visible=true}}}
  if(has(p,'drum')){for(let k=0;k<4;k++)setTimeout(()=>{try{SFX.step(1,panOf(g));FX.dust(g.x,g.y,g.z,3)}catch(e){}},k*260);P.forEach(q=>{if(q.off)return;if(Math.hypot(q.d.g.position.x-g.x,q.d.g.position.z-g.z)<9)q.dance=3.2})}}
function equip(d,id){const add=(geo,c,x,y,z,par,o)=>mesh(geo,c,x,y,z,par,o);
  if(equip2(d,id,add))return;
  if(KITIT[id]){/* mũ chung của chương kit: chỏm tròn màu chính, vành, quả bông màu phụ */const it=KITIT[id],h=new THREE.Group();h.position.set(0,.3,.02);d.head.add(h);add(new THREE.SphereGeometry(.38,14,10,0,Math.PI*2,0,Math.PI/2),it.col,0,0,0,h);add(new THREE.CylinderGeometry(.42,.42,.06,16),it.col2,0,0,0,h);add(new THREE.SphereGeometry(.1,8,6),it.col2,0,.4,0,h);return}
  if(id==='claws'){d.fts.forEach(ft=>{for(const tx of[-.12,0,.12]){const c=new THREE.ConeGeometry(.05,.45,6);c.rotateX(Math.PI/2);add(c,0xfff6d8,tx,-.03,.55,ft)}});
    d.arms.forEach(a=>{for(const tx of[-.05,.05]){const c=new THREE.ConeGeometry(.04,.3,5);c.rotateX(Math.PI*.7);add(c,0xfff6d8,tx,-.45,.42,a)}})}
  else if(id==='hat'){const h=new THREE.Group();h.position.set(0,.33,.02);h.rotation.x=-.35;d.head.add(h);add(new THREE.ConeGeometry(.3,.75,18),0xd62828,0,.38,0,h);
    const br=add(new THREE.TorusGeometry(.3,.08,8,20),0xffffff,0,.02,0,h);br.rotation.x=Math.PI/2;add(S(.1,10,8),0xffffff,.05,.78,-.04,h)}
  else if(id==='boots'){d.fts.forEach(ft=>{add(new THREE.BoxGeometry(.38,.26,.55),0x2f6fd6,0,.02,.1,ft);add(new THREE.BoxGeometry(.4,.06,.57),0xffffff,0,.12,.1,ft)})}
  else if(id==='scarf'){const s=add(new THREE.TorusGeometry(.44,.12,8,22),0xe63946,0,d.neck.y,d.neck.z,(d.t||d.b));s.rotation.x=-(Math.PI/2-d.neck.rx);
    const t=add(new THREE.BoxGeometry(.18,.6,.06),0x2a9d4b,.3,d.neck.y-.3,d.neck.z+.2,(d.t||d.b));t.rotation.z=.2}
  else if(id==='glasses'){const g=new THREE.Group();g.position.set(0,.18,.43);d.head.add(g);
    for(const s of[-1,1]){const l=add(new THREE.CylinderGeometry(.13,.13,.04,16),0x111111,s*.25,0,0,g,{roughness:.2,metalness:.5});l.rotation.x=Math.PI/2}add(new THREE.BoxGeometry(.25,.04,.04),0x111111,0,.03,0,g)}
  else if(id==='bag'){const y=d.back.y,z=d.back.z;add(new THREE.BoxGeometry(.75,.6,.45),0x8b5a2b,0,y,z,(d.t||d.b));add(new THREE.BoxGeometry(.77,.2,.47),0x6b4220,0,y+.25,z,(d.t||d.b));add(new THREE.BoxGeometry(.12,.1,.05),0xffc83d,0,y+.15,z+.25,(d.t||d.b))}
  else if(id==='fcrown'){const c=new THREE.Group();c.position.set(0,.38,.1);d.head.add(c);add(new THREE.CylinderGeometry(.24,.27,.14,16,1,true),0xff7a2f,0,0,0,c,{metalness:.6,roughness:.3,side:THREE.DoubleSide,emissive:0xff5a1f,emissiveIntensity:.4});
    for(let k=0;k<5;k++){const a=k/5*Math.PI*2;add(new THREE.ConeGeometry(.06,.24,6),0xffd23f,Math.cos(a)*.24,.17,Math.sin(a)*.24,c,{emissive:0xffa21f,emissiveIntensity:.8})}}
  else if(id==='straw'){const h=new THREE.Group();h.position.set(0,.3,0);d.head.add(h);add(new THREE.CylinderGeometry(.66,.7,.04,20),0xe8c86a,0,0,0,h);add(new THREE.CylinderGeometry(.3,.36,.3,16),0xe8c86a,0,.16,0,h);add(new THREE.CylinderGeometry(.365,.365,.08,16),0xe63946,0,.06,0,h)}
  else if(id==='steth'){/* ống nghe đeo cổ: vòng xám, dây hai bên, mặt nghe bạc trước ngực */const par=(d.t||d.b),s=add(new THREE.TorusGeometry(.42,.04,6,20,Math.PI*1.3),0x3a3a44,0,d.neck.y,d.neck.z,par);s.rotation.x=-(Math.PI/2-d.neck.rx);s.rotation.z=Math.PI*1.35;add(new THREE.CylinderGeometry(.03,.03,.5,5),0x3a3a44,.12,d.neck.y-.32,d.neck.z+.3,par);const c=add(new THREE.CylinderGeometry(.13,.13,.06,14),0xc8ccd4,.12,d.neck.y-.6,d.neck.z+.34,par,{metalness:.7,roughness:.3});c.rotation.x=Math.PI/2}
  else if(id==='trainers'){/* giày thể thao trắng, sọc cam, đế xanh */d.fts.forEach(ft=>{add(new THREE.BoxGeometry(.38,.24,.56),0xf6f4ee,0,.02,.1,ft);add(new THREE.BoxGeometry(.4,.07,.58),0x2fa0d6,0,-.1,.1,ft);add(new THREE.BoxGeometry(.4,.05,.3),0xff7a2f,0,.06,.1,ft)})}
  else if(id==='satchel'){/* cặp sách đỏ đeo lưng, nắp vàng */const y=d.back.y,z=d.back.z,par=(d.t||d.b);add(new THREE.BoxGeometry(.7,.62,.34),0xd8483a,0,y,z,par);add(new THREE.BoxGeometry(.72,.3,.36),0xf0c83a,0,y+.2,z+.01,par);add(new THREE.BoxGeometry(.1,.1,.05),0x2a2a2e,0,y+.06,z+.2,par)}
  else if(id==='loupe'){/* kính lúp đeo bên hông: vòng vàng, mặt kính xanh nhạt, cán nâu */const par=(d.t||d.b),y=d.back.y-.1,z=d.back.z+.5,r=add(new THREE.TorusGeometry(.2,.04,6,16),0xd8b040,.55,y,z,par,{metalness:.6,roughness:.3});r.rotation.y=Math.PI/2;const gl=add(new THREE.CylinderGeometry(.18,.18,.02,14),0xbfe6ff,.55,y,z,par,{transparent:true,opacity:.6});gl.rotation.z=Math.PI/2;add(new THREE.CylinderGeometry(.04,.04,.35,6),0x7a4a2a,.55,y-.36,z,par)}
  else if(id==='bow'){/* nơ hồng cài trên đầu: hai cánh nơ hình nón và nút giữa */const h=new THREE.Group();h.position.set(0,.36,-.05);d.head.add(h);for(const s of [-1,1]){const w=add(new THREE.ConeGeometry(.17,.34,6),0xff5a9a,s*.19,0,0,h);w.rotation.z=s*Math.PI/2}add(new THREE.SphereGeometry(.1,10,8),0xff2a7a,0,0,0,h)}
  else if(id==='headph'){/* tai nghe: vòng cung đen trên đầu, hai chụp tai đỏ */const h=new THREE.Group();h.position.set(0,.05,0);d.head.add(h);const r=add(new THREE.TorusGeometry(.42,.05,6,16,Math.PI),0x2a2a2e,0,.05,0,h);r.rotation.y=Math.PI/2;r.rotation.z=0;for(const s of [-1,1]){const c=add(new THREE.CylinderGeometry(.17,.17,.12,12),0xe63946,s*.42,.02,0,h);c.rotation.z=Math.PI/2}}
  else if(id==='canteen'){/* bình nước da đeo hông: thân tròn dẹt nâu, nắp, dây đeo */const par=(d.t||d.b),y=d.back.y-.2,z=d.back.z+.45;const c=add(new THREE.CylinderGeometry(.26,.26,.14,14),0x9a6a3a,-.55,y,z,par);c.rotation.z=Math.PI/2;add(new THREE.CylinderGeometry(.06,.06,.12,8),0x3a3a3e,-.55,y+.3,z,par);const st=add(new THREE.BoxGeometry(.05,.9,.05),0x6a4a2a,-.3,y+.35,z,par);st.rotation.z=.5}
  else if(id==='nightcap'){/* mũ ngủ xanh sọc, chóp ngả, quả bông trắng */const h=new THREE.Group();h.position.set(0,.32,0);d.head.add(h);add(new THREE.CylinderGeometry(.36,.38,.12,14),0xf4f2ee,0,0,0,h);const c=add(new THREE.ConeGeometry(.34,.9,14),0x3a5ad8,0,.48,-.08,h);c.rotation.x=-.45;add(new THREE.SphereGeometry(.12,10,8),0xffffff,0,.82,-.42,h)}
  else if(id==='trident'){/* đinh ba vàng đeo chéo sau lưng */const par=(d.t||d.b),y=d.back.y+.2,z=d.back.z-.1,g=new THREE.Group();g.position.set(.35,y,z);g.rotation.z=-.5;par.add(g);const m={metalness:.7,roughness:.3};add(new THREE.CylinderGeometry(.04,.04,1.6,6),0xd8b040,0,0,0,g,m);add(new THREE.BoxGeometry(.42,.06,.06),0xd8b040,0,.8,0,g,m);for(const x of [-.19,0,.19])add(new THREE.ConeGeometry(.05,.3,6),0xffd23f,x,.98,0,g,m)}
  else if(id==='postcap'){const h=new THREE.Group();h.position.set(0,.32,0);d.head.add(h);add(new THREE.CylinderGeometry(.32,.34,.22,16),0x2f4f9e,0,.06,0,h);const v=add(new THREE.BoxGeometry(.4,.04,.28),0x1f3570,0,-.03,.3,h);add(new THREE.BoxGeometry(.14,.1,.02),0xffc83d,0,.08,.33,h)}
  else if(id==='lamp'){const h=new THREE.Group();h.position.set(0,.3,.1);d.head.add(h);const st=add(new THREE.TorusGeometry(.34,.05,6,20),0x333333,0,0,0,h);st.rotation.x=Math.PI/2;add(new THREE.CylinderGeometry(.1,.12,.14,12),0xffe066,0,.03,.36,h,{emissive:0xffe066,emissiveIntensity:1}).rotation.x=Math.PI/2}
  else if(id==='wings'){for(const s of[-1,1]){const w=add(new THREE.BoxGeometry(1.1,.04,.6),0xffffff,s*.75,d.back.y,d.back.z,(d.t||d.b));w.rotation.z=s*.35;add(new THREE.BoxGeometry(.9,.05,.1),0x7fc8ff,s*.75,d.back.y+.03*s,d.back.z+.2,(d.t||d.b)).rotation.z=s*.35}}
  else if(id==='watch'){const a=d.arms[0]||d.fts[0];if(a){const w=add(new THREE.TorusGeometry(.17,.06,8,16),0x2f6fd6,0,-.25,.05,a);w.rotation.x=Math.PI/2;add(new THREE.CylinderGeometry(.1,.1,.05,12),0xffffff,0,-.25,.2,a).rotation.x=Math.PI/2}}
  else if(id==='basket'){const y=d.back.y,z=d.back.z;add(new THREE.CylinderGeometry(.42,.32,.5,12),0xc9a26b,0,y+.05,z-.1,(d.t||d.b));[0xe63946,0xffc83d,0x7cc35a,0xff8c1a].forEach((c,k)=>add(S(.13,8,6),c,(k%2-.5)*.25,y+.38,z-.1+((k>>1)-.5)*.2,(d.t||d.b)))}
  else if(id==='sweater'){for(let k=0;k<3;k++){const r=add(new THREE.TorusGeometry(.62-k*.04,.2,8,20),[0xe63946,0xffffff,0xe63946][k],0,d.back.y*.82-k*.32,d.back.z*.3,(d.t||d.b));r.rotation.x=Math.PI/2}}
  else if(id==='safari'){const h=new THREE.Group();h.position.set(0,.3,0);d.head.add(h);const cp=add(new THREE.SphereGeometry(.36,16,10,0,Math.PI*2,0,Math.PI/2),0xd9c48a,0,0,0,h);
    const br=add(new THREE.CylinderGeometry(.62,.62,.04,20),0xc9b277,0,0,0,h);add(new THREE.CylinderGeometry(.37,.37,.08,16),0x6b4a2a,0,.05,0,h)}
  else if(id==='float'){const r=add(new THREE.TorusGeometry(.95,.22,10,24),0xff7a2f,0,d.back.y*.7,0,(d.t||d.b),{roughness:.5});r.rotation.x=Math.PI/2;
    for(let k=0;k<4;k++){const w=add(new THREE.TorusGeometry(.95,.235,10,4,.45),0xffffff,0,d.back.y*.7,0,d.b);w.rotation.set(Math.PI/2,0,k*Math.PI/2)}}
  else if(id==='crown'){const c=new THREE.Group();c.position.set(0,.36,.12);d.head.add(c);const m={metalness:.7,roughness:.3};
    add(new THREE.CylinderGeometry(.22,.25,.16,16,1,true),0xffc83d,0,0,0,c,{metalness:.7,roughness:.3,side:THREE.DoubleSide});
    for(let k=0;k<6;k++){const a=k/6*Math.PI*2;add(new THREE.ConeGeometry(.05,.16,6),0xffc83d,Math.cos(a)*.22,.15,Math.sin(a)*.22,c,m)}add(S(.05,8,6),0xe63946,0,0,.24,c)}}
function bagHud(p){const ci=NET.role?(p.i===NET.me?0:-1):p.i;if(ci<0||ci>1)return;const el=$('#bag'+ci);el.innerHTML='';p.items.forEach(id=>{const it=ITEMS.find(x=>x.id===id),s=document.createElement('i');s.textContent=it.n;s.title=it.fx;if(!worn(p,id))s.className='off';el.appendChild(s)})}
const chests=[];
for(let n=0;n<NCHEST;n++){RS=n>=8?1:0;const g=new THREE.Group();mesh(new THREE.BoxGeometry(1.1,.62,.75),0x8b5a2b,0,.31,0,g);
  for(const x of[-.42,.42])mesh(new THREE.BoxGeometry(.1,.64,.77),0xffc83d,x,.32,0,g,{metalness:.6,roughness:.35});
  const lid=new THREE.Group();lid.position.set(0,.62,-.375);g.add(lid);mesh(new THREE.BoxGeometry(1.14,.26,.79),0x9c6633,0,.13,.375,lid);
  mesh(new THREE.BoxGeometry(.18,.2,.06),0xffc83d,0,0,.78,lid,{metalness:.6,roughness:.35});
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xffd23f,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));glow.scale.setScalar(3.2);glow.position.y=.7;g.add(glow);
  const[x,z]=spot(7,n>=8);g.position.set(x,hAt(x,z),z);g.rotation.y=Math.random()*6;if(V2CH)LODS.push(g.userData.lod=V2.farLod(g));scene.add(g);chests.push({g,lid,glow,on:true,open:0,t:0})}
RS=0;DYNC.push(...chests.map(c=>c.g));

/* ===== Vùng đất mới (đảo x5, 17/12): đàn khủng long ăn cỏ đi lang thang và sự kiện "sao rơi" =====
   Không đổi luật chương: chỉ thêm sao thưởng cho bé chịu đi khám phá. Đàn khủng long là cảnh (mỗi máy tự đi), chào đàn thì
   trả lời 1 câu từ vựng (+15 sao, mỗi đàn nghỉ 90 giây). Sao rơi theo giờ thật (mọi máy cùng chỗ): 150 giây một lần, sáng
   70 giây ở vùng xa; ai tới trước và trả lời đúng thì được 25 sao (máy chủ phòng quyết định qua world('fstar')). */
const HERD=[],FST={s:-1,got:-1,g:null,x:0,z:0,said:-1};
if(WR>120){const KD=CHM.herd||['long','tri','steg','para'],HC=[[0x8fb36a,0xe9e4c6,0x55703a],[0xc9935a,0xf1e0c0,0x7a5434],[0x7aa6b8,0xe6eef0,0x47697a],[0xb58bc4,0xf1e4f4,0x6e4f7a]];
  for(let h=0;h<3;h++){const a=h*2.09+Math.random()*.8,r=WR0+12+Math.random()*(WR-WR0-24),hd={a,r,da:(Math.random()<.5?-1:1)*(.006+Math.random()*.006),m:[],cd:0};
    for(let k=0;k<2;k++){const c=HC[(h+k)%HC.length],d0=makeDino(c[0],c[1],c[2],'herd'+h+k,KD[(h*2+k)%KD.length]);d0.g.traverse(m=>{if(m.isMesh&&m.material.map===dotTex)m.userData.keep=1});/* giữ bóng tròn */const d=v2Baby(d0);/* rig gọn như bé (~11 draw call) */d.g.scale.setScalar(k?.85:1.05);d.ox=(k?-3:2.5);d.oz=k?2.5:-1;scene.add(d.g);hd.m.push(d);DYNC.push(d.g)}
    HERD.push(hd)}}
function herdTick(dt){for(const hd of HERD){hd.cd-=dt;hd.a+=hd.da*dt;const cx=Math.cos(hd.a)*hd.r,cz=Math.sin(hd.a)*hd.r,fy=Math.atan2(-Math.sin(hd.a)*hd.da,Math.cos(hd.a)*hd.da);
  hd.m.forEach((d,k)=>{const g=d.g.position,tx=cx+d.ox*Math.cos(fy)+d.oz*Math.sin(fy),tz=cz-d.ox*Math.sin(fy)+d.oz*Math.cos(fy),ox=g.x,oz=g.z;
    if(!d.init){g.set(tx,hAt(tx,tz),tz);d.init=1}g.x+=(tx-g.x)*Math.min(1,dt*.8);g.z+=(tz-g.z)*Math.min(1,dt*.8);g.y=hAt(g.x,g.z);d.g.rotation.y=fy;
    if(d.g.userData.inL!==false)animDino(d,Math.hypot(g.x-ox,g.z-oz)/Math.max(dt,.001),dt)})}}
const fstHash=s=>{let h=(s*2654435761)>>>0;h^=h>>>15;h=Math.imul(h,2246822519)>>>0;h^=h>>>13;return (h>>>0)/4294967296};
function fstTick(){if(WR<=120)return;const t=Date.now()/1000,s=Math.floor(t/150),on=t-s*150<70&&FST.got!==s;
  if(!FST.g){const g=new THREE.Group(),bm=new THREE.Mesh(new THREE.CylinderGeometry(.9,1.6,70,12,1,true),new THREE.MeshBasicMaterial({color:0xffe27a,transparent:true,opacity:.35,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    bm.position.y=35;g.add(bm);mesh(new THREE.OctahedronGeometry(1.3,0),0xffd23f,0,2.2,0,g,{emissive:0xffc83d,emissiveIntensity:1});g.visible=false;scene.add(g);FST.g=g}
  if(on&&FST.s!==s){FST.s=s;const a=fstHash(s)*6.283,d=WR0+(WR-WR0-10)*fstHash(s+7);FST.x=Math.cos(a)*d;FST.z=Math.sin(a)*d;FST.g.position.set(FST.x,hAt(FST.x,FST.z),FST.z)}
  FST.g.visible=on;if(on){FST.g.children[1].rotation.y+=.04;FST.g.children[1].position.y=2.2+.3*Math.sin(t*2)}
  /* báo một lần mỗi lần sao rơi, theo hướng từ khủng long của mình (bắc là -z) */
  if(on&&FST.said!==s&&!(navigator.webdriver&&!/[?&]fstar=1/.test(location.search))){FST.said=s;const me=P[NET.role?NET.me:0];if(!me)return;const q=me.d.g.position,dx=FST.x-q.x,dz=FST.z-q.z,
    ns=dz<-Math.abs(dx)*.5?['north','Bắc']:dz>Math.abs(dx)*.5?['south','Nam']:null,ew=dx>Math.abs(dz)*.5?['east','Đông']:dx<-Math.abs(dz)*.5?['west','Tây']:null,w=[ns,ew].filter(Boolean);
    toast('⭐ Có sao rơi ở phía '+w.map(x=>x[1]).join(' ')+' ('+w.map(x=>x[0]).join('-')+')! Đi theo cột sáng nhé.')}}

/* ===== Sự kiện theo mùa: trang trí, quà để nhặt, tuyết / pháo hoa ===== */
const EGIFT=[];let evSnow=null,evFw=0;
if(EVENT){const G=new THREE.Group();scene.add(G);
  if(EVENT==='xmas'){/* cây thông lớn gần chỗ xuất phát */const[x,z]=spot(5),t=new THREE.Group();t.position.set(x,hAt(x,z),z);G.add(t);mesh(new THREE.CylinderGeometry(.35,.45,1.4,10),0x6b4a2a,0,.7,0,t);
      for(let k=0;k<4;k++)mesh(new THREE.ConeGeometry(2.4-k*.5,2.2,14),0x2e8b57,0,1.6+k*1.15,0,t,{roughness:.8});
      mesh(starGeo(.45),GOLD,0,6.6,0,t).castShadow=false;for(let k=0;k<26;k++){const h=1.2+Math.random()*4.4,r=(2.4-((h-1.2)/1.15)*.5)*.9*(1-((h-1.2)%1.15)/2.6),a=Math.random()*6.28;
        const b=mesh(S(.16,10,8),[0xe63946,0xffd23f,0x4fc3f7,0xffffff,0xff8ec6][k%5],Math.cos(a)*r,h+.5,Math.sin(a)*r,t,{emissive:[0xe63946,0xffd23f,0x4fc3f7,0xffffff,0xff8ec6][k%5],emissiveIntensity:.35});b.castShadow=false}
      for(let k=0;k<3;k++){const gx=Math.cos(k*2.1)*1.6,gz=Math.sin(k*2.1)*1.6,b=mesh(new THREE.BoxGeometry(.7,.55,.7),[0xe63946,0x2f6fd6,0xffd23f][k],gx,.28,gz,t);mesh(new THREE.BoxGeometry(.72,.57,.14),0xffffff,gx,.28,gz,t)}
      if(!CHM.flakes){const n=700,ge=new THREE.BufferGeometry(),pos=new Float32Array(n*3);for(let k=0;k<n;k++){pos[k*3]=(Math.random()-.5)*60;pos[k*3+1]=Math.random()*30;pos[k*3+2]=(Math.random()-.5)*60}
        ge.setAttribute('position',new THREE.BufferAttribute(pos,3));evSnow=new THREE.Points(ge,new THREE.PointsMaterial({color:0xffffff,size:.22,map:dotTex,transparent:true,depthWrite:false,opacity:.9}));evSnow.frustumCulled=false;scene.add(evSnow)}}
  else{/* Tết: cây đào và cột đèn lồng */for(let n=0;n<6;n++){const[x,z]=spot(6),t=new THREE.Group();t.position.set(x,hAt(x,z),z);G.add(t);
      const tr=mesh(new THREE.CylinderGeometry(.18,.3,2.2,8),0x5a3a22,0,1.1,0,t);tr.rotation.z=.08;for(let k=0;k<9;k++){const a=k/9*6.28,r=.6+Math.random()*.9;mesh(S(.55+Math.random()*.3,10,8),[0xffb7c9,0xff8fb0,0xffd0dc][k%3],Math.cos(a)*r,2.3+Math.random()*1.1,Math.sin(a)*r,t,{roughness:.9})}}
    for(let n=0;n<5;n++){const[x,z]=spot(5),t=new THREE.Group();t.position.set(x,hAt(x,z),z);G.add(t);mesh(new THREE.CylinderGeometry(.07,.09,3.2,8),0x7a4a2a,0,1.6,0,t);mesh(new THREE.BoxGeometry(1.4,.08,.08),0x7a4a2a,.6,3.1,0,t);
      for(const lx of[.3,1.1]){const l=mesh(S(.32,12,10),0xd62828,lx,2.6,0,t,{emissive:0xff3b2f,emissiveIntensity:.45});l.scale.y=1.2;mesh(new THREE.CylinderGeometry(.14,.14,.08,10),0xffc83d,lx,2.98,0,t);mesh(new THREE.CylinderGeometry(.03,.03,.35,6),0xffc83d,lx,2.1,0,t)}}}
  /* quà để nhặt: hộp quà Giáng sinh hoặc bao lì xì */
  for(let n=0;n<6;n++){const g=new THREE.Group(),[x,z]=spot(7);g.position.set(x,hAt(x,z),z);scene.add(g);
    if(EVENT==='xmas'){const c=[0xe63946,0x2f6fd6,0x7cd35a,0x9b7ae0][n%4];mesh(new THREE.BoxGeometry(.8,.7,.8),c,0,.35,0,g);mesh(new THREE.BoxGeometry(.84,.72,.16),0xffd23f,0,.35,0,g);mesh(new THREE.BoxGeometry(.16,.72,.84),0xffd23f,0,.35,0,g);
      for(const s2 of[-1,1]){const b=mesh(new THREE.TorusGeometry(.14,.05,6,12),0xffd23f,s2*.12,.78,0,g);b.rotation.y=s2*.6}}
    else{mesh(new THREE.BoxGeometry(.7,1,.08),0xd62828,0,.6,0,g,{emissive:0x6b0000,emissiveIntensity:.3});mesh(new THREE.CylinderGeometry(.18,.18,.1,16),0xffc83d,0,.62,.05,g,{metalness:.5,roughness:.3}).rotation.x=Math.PI/2;
      mesh(new THREE.BoxGeometry(.72,.08,.1),0xffc83d,0,1.02,0,g)}
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xffd23f,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false}));glow.scale.setScalar(2.2);glow.position.y=.6;g.add(glow);g.scale.setScalar(1.5);
    EGIFT.push({g,on:true,t:0,ph:Math.random()*6})}}
function evTick(dt){if(!EVENT)return;const t=tSec;
  for(const e of EGIFT){if(e.on){e.g.rotation.y+=dt*1.2;e.g.children.forEach(c=>{});e.g.position.y=hAt(e.g.position.x,e.g.position.z)+.15+Math.sin(t*2+e.ph)*.12}else if((e.t-=dt)<=0){e.on=true;e.g.visible=true}}
  if(evSnow){const P0=P[NET.role?NET.me:0]||P[0],c=P0.d.g.position,a=evSnow.geometry.attributes.position;for(let k=0;k<a.count;k++){let y=a.getY(k)-dt*(1.6+(k%5)*.3);if(y<c.y-2)y+=30;a.setY(k,y);a.setX(k,a.getX(k)+Math.sin(t+k)*dt*.3)}evSnow.position.set(c.x,0,c.z);a.needsUpdate=true}
  if(EVENT==='tet'&&(evFw-=dt)<=0){evFw=5+Math.random()*5;const P0=P[NET.role?NET.me:0]||P[0],c=P0.d.g.position,a=Math.random()*6.28,x=c.x+Math.cos(a)*18,z=c.z+Math.sin(a)*18,y=hAt(x,z)+16+Math.random()*6;
    emit(x,y,z,60,{colors:[[0xff3b2f,0xffd23f],[0xff8ec6,0xffffff],[0x4cd964,0xffd23f]][Math.random()*3|0],speed:7,up:.3,g:3,life:1.6,size:.6,add:true,drag:1});try{SFX.pop()}catch(e){}}}
function evQ(p){const W=EVN.words,i=pick('ev-'+EVENT+'-',W.length,{w:j=>wkey(W[j][0])}),[w,d]=W[i],o=shuffle(W.filter((_,j)=>j!==i).map(x=>x[0])).slice(0,3),lv=p&&p.lv||LK;
  return{id:'ev-'+EVENT+'-'+i,label:w+' – '+d,tag:EVN.name,listen:lv==='starters'?null:d,q:d,opts:shuffle([w,...o]),ans:w,say:w+'. '+d,time:30}}
function evCount(p){return LS.get('dinoEv:'+EVENT+':'+p.code)||0}

/* ===== Linh vật Mầm (3D): đi theo bé, thỉnh thoảng nhờ bé đọc to một câu ===== */
const MAM=(()=>{const g=new THREE.Group(),b=new THREE.Group();g.add(b);scene.add(g);
  const GR=M(0x86d75f,{roughness:.55}),LG=M(0x5fbf4a,{roughness:.6}),CR=M(0xfff6dc,{roughness:.6}),SH=M(0xfffaf0,{roughness:.7});
  mesh(S(1,18,14),GR,0,.95,0,b).scale.set(.62,.7,.58);mesh(S(1,16,12),CR,0,.9,.22,b).scale.set(.42,.48,.4);
  const head=new THREE.Group();head.position.set(0,1.85,.05);b.add(head);mesh(S(1,20,16),GR,0,0,0,head).scale.set(.78,.68,.7);
  for(const sx of[-1,1]){const sp=mesh(new THREE.ConeGeometry(.12,.26,8),M(0xffe08a),0,1.2-.25*(sx+1),-.55+.08*(sx+1),b);sp.rotation.x=-.7}
  const lids=dinoEyes(head,.3,.06,.42,.17,GR,0x2b2b2b);
  mesh(S(.035,8,6),0x3a7d28,-.08,-.12,.66,head);mesh(S(.035,8,6),0x3a7d28,.08,-.12,.66,head);
  const mo=mesh(S(1,12,8),0xe2585f,0,-.28,.6,head);mo.scale.set(.14,.06,.06);
  const stem=mesh(new THREE.CylinderGeometry(.03,.04,.32,6),0x3f9f2f,0,.78,0,head);
  const lf=new THREE.Group();lf.position.set(0,.94,0);head.add(lf);for(const sx of[-1,1]){const l=mesh(S(1,12,8),M(0x7cd35a,{roughness:.5}),sx*.2,.02,0,lf);l.scale.set(.22,.05,.12);l.rotation.z=sx*.35}
  const arms=[];for(const sx of[-1,1]){const a=new THREE.Group();a.position.set(sx*.52,1.15,.1);b.add(a);const ar=mesh(S(1,10,8),GR,0,-.15,0,a);ar.scale.set(.12,.24,.12);arms.push(a)}
  const tail=mesh(new THREE.ConeGeometry(.18,.6,10),GR,0,.55,-.6,b);tail.rotation.x=-1.9;
  /* vỏ trứng ở dưới */
  const shell=mesh(new THREE.SphereGeometry(.72,18,10,0,Math.PI*2,Math.PI/2,Math.PI/2),SH,0,.62,0,b,{side:THREE.DoubleSide});
  for(let k=0;k<10;k++){const a=k/10*Math.PI*2,t=mesh(new THREE.ConeGeometry(.12,.22,4),SH,Math.cos(a)*.66,.7,Math.sin(a)*.66,b);t.castShadow=false}
  for(let k=0;k<4;k++){const a=k*1.7;mesh(S(.08,8,6),0xcde9b4,Math.cos(a)*.6,.3+(k%2)*.12,Math.sin(a)*.6,b).castShadow=false}
  if(EVENT==='xmas'){const h=new THREE.Group();h.position.set(0,.52,0);head.add(h);mesh(new THREE.CylinderGeometry(.62,.64,.14,18),0xffffff,0,0,0,h);const c=mesh(new THREE.ConeGeometry(.55,.8,18),0xe63946,0,.42,-.08,h);c.rotation.x=-.4;mesh(S(.13,10,8),0xffffff,0,.76,-.4,h);lf.position.y=1.25}
  if(EVENT==='tet'){const sc=mesh(new THREE.TorusGeometry(.5,.1,8,20),0xd62828,0,1.5,.02,b);sc.rotation.x=Math.PI/2;const en=mesh(new THREE.BoxGeometry(.22,.3,.03),0xd62828,0,-.05,.18,arms[0]);mesh(S(.05,8,6),0xffc83d,0,-.05,.2,arms[0])}
  /* dấu "!" khi có lời nhờ */
  const cv=document.createElement('canvas');cv.width=cv.height=128;const c2=cv.getContext('2d');c2.fillStyle='#fff';c2.beginPath();c2.arc(64,58,50,0,7);c2.fill();c2.strokeStyle='#ff8a3d';c2.lineWidth=8;c2.stroke();
  c2.fillStyle='#ff8a3d';c2.font='bold 72px sans-serif';c2.textAlign='center';c2.textBaseline='middle';c2.fillText('!',64,62);
  const ex=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),depthTest:false,transparent:true}));ex.scale.setScalar(1.8);ex.position.y=3.6;/* bù cho Mầm nhỏ đi một nửa: dấu ! vẫn to như cũ */ex.renderOrder=5;g.add(ex);ex.visible=false;
  g.scale.setScalar(.575);/* nhỏ bằng 1/2 trước (1.15) */const[x,z]=spot(4);g.position.set(x,hAt(x,z),z);
  if(V2CH){[].concat(lids||[],lf||[]).forEach(o=>{if(o&&o.isMesh)o.userData.keep=1});LODS.push(g.userData.lod=V2.farLod(g));V2.compactRig(g,{colors:true})}
  return{g,b,head,lids,arms,lf,ex,req:false,cd:40,hop:0,busy:false}})();
function mamTick(dt){const m=MAM,t=tSec,me=P[NET.role?NET.me:0];if(!me||me.off||!started)return;const q=me.d.g.position,g=m.g.position;
  if(!m.req&&!m.busy&&(m.cd-=dt)<=0){m.req=true;m.ex.visible=true;m.annT=0}
  /* đi theo bé ở khoảng cách 4–7; khi có lời nhờ thì lại gần hơn */
  const want=m.req?3.2:5.5,dx=q.x-g.x,dz=q.z-g.z,d=Math.hypot(dx,dz);let mv=0;
  if(d>want+.6&&!m.busy){const sp=Math.min(d>18?9:4.2,(d-want)*1.5);g.x+=dx/d*sp*dt;g.z+=dz/d*sp*dt;mv=1}
  if(d>40){g.x=q.x-dx/d*8;g.z=q.z-dz/d*8}
  g.y+=(hAt(g.x,g.z)-g.y)*Math.min(1,dt*8);m.g.rotation.y+=((Math.atan2(dx,dz)-m.g.rotation.y+Math.PI*3)%(Math.PI*2)-Math.PI)*Math.min(1,dt*5);
  m.hop=mv?Math.abs(Math.sin(t*9))*.35:Math.abs(Math.sin(t*2))*.05;m.b.position.y=m.hop;m.b.rotation.z=mv?Math.sin(t*9)*.08:0;
  m.arms[0].rotation.z=m.req?-1.6+Math.sin(t*8)*.5:-.2;m.arms[1].rotation.z=.2;m.lf.rotation.y=Math.sin(t*1.5)*.4;m.head.rotation.x=Math.sin(t*2.2)*.06;
  const bl=(t%4)<.12;m.lids&&m.lids.forEach&&m.lids.forEach(l=>{if(l&&l.scale)l.scale.y=bl?1:.01});
  if(m.req){m.ex.position.y=3.3+Math.sin(t*4)*.12;if((m.annT-=dt)<=0&&d<9){m.annT=25;toast('🌱 Mầm: '+(me.name||'Bạn')+' ơi, đọc giúp Mầm một câu nhé!',me.i)}}}
function mamAsk(p){const m=MAM;if(!m.req||m.busy)return;m.busy=true;m.ex.visible=false;
  askSpeak(p,ok=>{m.busy=false;if(ok){m.req=false;m.cd=150+Math.random()*90;p.stars+=15;const g=MAM.g.position;FX.sparkle(g.x,g.y+1,g.z);SFX.good();floatText(g,'+15 sao','#ffd23f',p.i);toast('🌱 Mầm: Cảm ơn '+p.name+'! Đọc hay quá!',p.i);feed(p,15,0)}
    else{m.ex.visible=true;toast('🌱 Mầm: Không sao, lát mình thử lại nhé!',p.i);m.cd=0}})}
let shells=0;const castle={g:null,parts:[]};
if(CHM.castle){const g=new THREE.Group(),cx=CHM.castleAt?CHM.castleAt[0]:0,cz=CHM.castleAt?CHM.castleAt[1]:-6;g.position.set(cx,hAt(cx,cz),cz);const add=m=>{castle.parts.push(m);m.visible=false};const T=()=>{const t=new THREE.Group();g.add(t);return t};
  if(CHM.castle)CHM.castle(g,add,T);
  scene.add(g);castle.g=g;if(!CHM.castleOpen)solids.push({x:cx,z:cz,r:CHM.castleR||2.6})}
function castleUpd(){mapUpd();const n=castle.parts.length,G=goalN()||n,vis=Math.round(Math.min(1,shells/G)*n);castle.parts.forEach((m,i)=>{const v=i<vis;if(v&&!m.visible){m.visible=true;const q=castle.g.position;FX.sparkle(q.x,q.y+1,q.z)}})}
const covered=b=>!!(CHM.covered&&CHM.covered(b));
/* ================= Chương 4–6: trạm, dân làng, vườn, nhà băng ================= */
const vils=[];
/* v2: nhà thị trấn chi tiết hơn: chân tường, tường vát cạnh, mái hai dốc có hiên, cửa có khung + mái che + bậc,
   cửa sổ có khung trắng và bệ. Cùng kích thước, cùng chỗ đứng với nhà v1 (va chạm không đổi). */
function v2House(g,w,h,d,wc,rc){const W=0xf7f3ea;
  mesh(new THREE.BoxGeometry(w+.35,.3,d+.35),0xcfc6b8,0,.12,0,g);
  mesh(V2.bevelledBox({width:w,height:h,depth:d,bevel:.14}),wc,0,h/2,0,g);
  const rh=Math.min(2.2,w*.32),sh=new THREE.Shape();sh.moveTo(-w/2-.45,0);sh.lineTo(w/2+.45,0);sh.lineTo(0,rh);sh.closePath();
  const rg=new THREE.ExtrudeGeometry(sh,{depth:d+.7,bevelEnabled:true,bevelThickness:.06,bevelSize:.06,bevelSegments:1});rg.translate(0,0,-(d+.7)/2);
  mesh(rg,rc,0,h-.05,0,g);mesh(new THREE.BoxGeometry(w+.2,.22,d+.2),W,0,h-.02,0,g);
  mesh(new THREE.BoxGeometry(1.5,2.15,.12),W,0,1.07,d/2+.02,g);mesh(new THREE.BoxGeometry(1.15,1.9,.1),0x6b4428,0,.95,d/2+.06,g);
  mesh(S(.06,8,6),0xffd23f,.38,.95,d/2+.13,g);mesh(new THREE.BoxGeometry(1.9,.12,.7),rc,0,2.35,d/2+.33,g);mesh(new THREE.BoxGeometry(1.7,.16,.5),0xbdb3a3,0,.08,d/2+.3,g);
  for(const x of[-w/3,w/3]){mesh(new THREE.BoxGeometry(1.15,1.05,.1),W,x,h*.62,d/2+.02,g);
    mesh(new THREE.BoxGeometry(.9,.8,.08),0xbfe6ff,x,h*.62,d/2+.06,g,{emissive:0x335566,emissiveIntensity:.2});
    mesh(new THREE.BoxGeometry(.06,.8,.1),W,x,h*.62,d/2+.08,g);mesh(new THREE.BoxGeometry(1.3,.1,.25),W,x,h*.62-.55,d/2+.1,g)}
  BLDG.push(g)}
const BLDG=[];
const G0=(x,z,ry)=>{const g=new THREE.Group();g.position.set(x,hAt(x,z),z);g.rotation.y=ry||0;scene.add(g);return g};
const faceC=(x,z)=>Math.atan2(-x,-z);
function villager(x,z,c){const d=makeDino(c||0x9aa08c,0xe8e2cc,0x5f6656,'vil'+(c||0),['rex','tri','long','steg'][vils.length%4]);d.g.position.set(x,hAt(x,z),z);d.g.scale.setScalar(.75);d.g.rotation.y=faceC(x,z);scene.add(d.g);vils.push(d);solids.push({x,z,r:.9})}
/* Khách luôn theo số tiến độ của chúa đảo (chúa đảo là người quyết định) */
function shSync(v){if(v==null||v===shells)return;shells=v;castleUpd();if(CHM.shUpd)CHM.shUpd()}
/* Người chơi im lặng quá 12 giây (mất mạng, tắt máy): tạm ẩn; gửi tin lại thì hiện lại */
let ghostT=0;function ghostTick(dt){if(!NET.role||(ghostT-=dt)>0)return;ghostT=2;const now=performance.now();
  P.forEach(p=>{if(p.off||p.i===NET.me||p.i===NET.hostSlot||!p.seen||now-p.seen<12000)return;dropPlayer(p.i,true)})}
/* ================= Huy hiệu & giấy khen ================= */
const BADGE=['',...Object.keys(CHS).map(n=>CHS[n].badge)];
function badgesOf(code){try{return JSON.parse(localStorage.getItem('dinoBadges:'+code)||'[]')}catch(e){return[]}}
function giveBadge(p){const b=badgesOf(p.code);if(!b.includes(CH)){b.push(CH);b.sort((x,y)=>x-y);try{localStorage.setItem('dinoBadges:'+p.code,JSON.stringify(b))}catch(e){}}return b}
function badgeRow(code){const b=badgesOf(code);let h='';for(let n=1;n<=MAXCH;n++)h+='<i class="'+(b.includes(n)?'on':'')+'" title="'+BADGE[n]+'">'+n+'</i>';return h+'<span>'+b.length+'/'+MAXCH+' huy hiệu</span>'}
function showCert(){const box=$('#certBox');box.innerHTML='';const d=new Date().toLocaleDateString('vi-VN');
  P.filter(p=>!p.off&&(!NET.role||p.i===NET.me)).forEach(p=>{const c=document.createElement('div');c.className='cert';
    c.innerHTML='<h2>GIẤY KHEN</h2><p>Đảo Khủng Long trao tặng bạn</p><div class="nm"></div><p class="cx"></p><p>Trình độ: <b class="clv"></b></p><div class="stats"><div><b class="st"></b>sao</div><div><b class="bd"></b>huy hiệu</div><div><b class="wd"></b>từ và câu đã thuộc</div></div><div class="bdg"></div><div class="sig"><span>Ngày '+d+'</span><span>Người hùng Đảo Khủng Long</span></div>';
    c.querySelector('.nm').textContent=p.name;c.querySelector('.cx').textContent=CHC.cert||'';c.querySelector('.clv').textContent=LV[p.lv||LK].name;c.querySelector('.st').textContent=p.stars;c.querySelector('.bd').textContent=badgesOf(p.code).length+'/'+MAXCH;c.querySelector('.wd').textContent=mastered(statOf(p.code));c.querySelector('.bdg').innerHTML=badgeRow(p.code);box.appendChild(c)});
  $('#certOv').hidden=false}
const box2=()=>{try{return JSON.parse(localStorage.getItem('dinoEng1')||'{}')}catch(e){return{}}};
/* ================= Sự kiện theo giờ (chung cho mọi máy) ================= */
const EVT={on:false,slot:-1,done:null};
function evtTick(dt){const t=Date.now()/1000;if(CHM.evt)CHM.evt(t,dt);herdTick(dt);fstTick();
}
/* Tiến độ đấu Rồng lửa (chương 10, ch/ch10.js): giữ ở lõi vì đi trong khóa `dr` của bản lưu/tin online */
const DR={r:0,h:0};const drNeed=()=>NET.role?5:3;
function drSet(a){if(!a)return;const[r,h]=a;if(r>DR.r||(r===DR.r&&h>DR.h)){DR.r=r;DR.h=h;if(CHM.drUpd)CHM.drUpd()}}
/* Code riêng của chương dựng cảnh ở đây: lúc này mọi hàm dựng hình (G0, villager, canopy...) đã sẵn sàng */
/* ================= Chương 7–9 ================= */
const FLG=Array(CHM.flags||0).fill(0);
function flagsSet(a){if(!a||!FLG.length)return;a.forEach((v,i)=>{if(i<FLG.length&&v&&!FLG[i]){FLG[i]=1;flagVis(i,false)}})}
function flagVis(i,fx){if(CHM.flagVis)CHM.flagVis(i,fx)}
function makeFlyQ(p,dest){const lv=p.lv||LK,nm=dest?ISL[dest].n.replace(' island',''):'big';const isl='the '+nm+' island';
  const T={starters:['I want to go to '+isl+'.','I wants to go to '+isl+'.','I want go to '+isl+'.','I want to going to '+isl+'.'],
   movers:["I'm going to fly to "+isl+'.',"I going to fly to "+isl+'.',"I'm go to fly to "+isl+'.',"I'm going fly to "+isl+'.'],
   flyers:['If the wind is strong, we will fly to '+isl+'.','If the wind is strong, we flew to '+isl+'.','If the wind will be strong, we fly to '+isl+'.','If the wind is strong, we will flying to '+isl+'.']}[lv]||[];
  return{id:'fly-'+lv+'-'+nm,label:T[0],tag:'Kế hoạch',q:'Chọn câu đúng để khinh khí cầu cất cánh:',opts:shuffle(T.slice()),ans:T[0],say:T[0],time:lv==='starters'?30:40}}
if(CHM.build)CHM.build(); /* dựng riêng của chương (chương 5: chợ và vườn) */
if(V2CH)staticLoBuild(); /* bản giản lược nhìn xa của khối tĩnh, sau lần gộp cuối (nhà thị trấn chương 7 gộp trong build) */
const FRUITS={apples:'🍎',bananas:'🍌',oranges:'🍊',pears:'🍐',lemons:'🍋',grapes:'🍇',strawberries:'🍓',cherries:'🍒'};
const NUM20=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
const CNT={movers:[["Is there ___ cheese in the fridge?","any","some","a","many"],["There are ___ apples in the basket.","some","any","much","a"],["How ___ bananas do you want?","many","much","any","lot"],
  ["How ___ milk is there in the bottle?","much","many","lot","some"],["We haven't got ___ oranges.","any","some","no","much"],["Can I have ___ grapes, please?","some","any","much","a"],
  ["There isn't ___ water in the bottle.","any","some","many","a"],["There ___ some bread on the table.","is","are","be","am"],["Are there ___ lemons at the market?","any","some","much","a"]],
 flyers:[["Apples cost two dollars a kilo. Mum buys three kilos.","How much does Mum pay?","six dollars","five dollars","three dollars","two dollars"],
  ["A bottle of juice costs three dollars. A sandwich costs four dollars. Tom buys both.","How much does Tom spend?","seven dollars","six dollars","four dollars","twelve dollars"],
  ["The market opens at half past seven and closes at twelve o'clock.","When does the market close?","At twelve o'clock","At half past seven","At seven o'clock","At half past twelve"],
  ["Grandma needs a kilo of potatoes, two lemons and a packet of rice.","How many lemons does Grandma need?","Two","One","Three","A kilo"],
  ["Melons are more expensive than pears, but cherries are the most expensive fruit at the market.","Which fruit is the most expensive?","Cherries","Melons","Pears","Apples"],
  ["There were twenty strawberries in the box. Sam ate five of them.","How many strawberries are left?","Fifteen","Twenty","Five","Twenty-five"],
  ["You can buy one carton of eggs for four dollars or two cartons for seven dollars.","How much are two cartons?","Seven dollars","Eight dollars","Four dollars","Eleven dollars"],
  ["The farmer picked fifty pears on Monday and thirty pears on Tuesday.","On which day did he pick more pears?","On Monday","On Tuesday","On both days","On Wednesday"]]};
function makeCountQ(p){const lv=p.lv||LK;
  if(lv==='starters'){const ks=Object.keys(FRUITS),f=ks[Math.random()*ks.length|0],n=3+(Math.random()*10|0),w=NUM20[n];const o=shuffle([n-2,n-1,n+1,n+2].filter(x=>x>0&&x<=20)).slice(0,3).map(x=>NUM20[x]);
    return{id:'cnt-s-'+f+n,label:n+' '+f+' → '+w,tag:'Đếm',passage:FRUITS[f].repeat(n),q:'How many '+f+' are there?',opts:shuffle([w,...o]),ans:w,say:'There are '+w+' '+f+'.',time:30}}
  const B=CNT[lv]||CNT.flyers,K=lv+'-c',i=pick(K,B.length);
  if(lv==='movers'){const[q,a,...d]=B[i],full=q.replace('___',a);return{id:K+i,label:full,tag:'Ở chợ',q,opts:shuffle([a,...d]),ans:a,say:full,time:28}}
  const[t,q,a,...d]=B[i];return{id:K+i,label:q+' → '+a,tag:'Ở chợ',passage:t,q,opts:shuffle([a,...d]),ans:a,say:t+' '+q,time:45}}

/* ================= Thời tiết & bầu trời theo từng chương: mưa, nắng, trăng, sao, đom đóm, tro bụi ================= */
const WXC={1:{rain:.28,bow:1},2:{glare:1},3:{rain:.5,heavy:1},4:{moon:1,stars:.7,ffly:1},5:{glare:1,mote:1},7:{rain:.25,bow:1},8:{spark:1},9:{moon:1,stars:1},10:{ash:1}}[CH]||CHM.wx||{}; /* chương mới tự khai thời tiết riêng qua móc wx */
if(CHM.skyc){const U=sky.material.uniforms;for(const k in CHM.skyc)U[k].value.set(CHM.skyc[k])}
if(CHM.wxLook)CHM.wxLook(); /* màu trời riêng trước khi thời tiết lưu màu gốc (móc) */
const WX={lv:0,bow:0,base:{s:sun.intensity,h:HEMI.intensity,sky:['top','mid','bot'].map(k=>sky.material.uniforms[k].value.clone())},grey:new THREE.Color(0x8a97a6),rain:null,fields:[],stars:null,moon:null};
function wxField(N,box,o){const pos=new Float32Array(N*3),vel=new Float32Array(N*3);for(let i=0;i<N;i++){pos[i*3]=(Math.random()-.5)*box;pos[i*3+1]=Math.random()*(o.h||16);pos[i*3+2]=(Math.random()-.5)*box;
    vel[i*3]=(Math.random()-.5)*(o.jx||0);vel[i*3+1]=o.vy+(Math.random()-.5)*(o.jy||0);vel[i*3+2]=(Math.random()-.5)*(o.jx||0)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const m=new THREE.PointsMaterial({color:o.c,size:o.size,map:dotTex,transparent:true,opacity:o.op,depthWrite:false,blending:o.add?THREE.AdditiveBlending:THREE.NormalBlending,fog:!o.add});
  const pts=new THREE.Points(g,m);pts.frustumCulled=false;scene.add(pts);const f={pts,vel,box,h:o.h||16,o,ph:Math.random()*9};WX.fields.push(f);return f}
{const N=coarse?.5:1;
 if(WXC.rain){const n=(WXC.heavy?1800:1200)*N|0,pos=new Float32Array(n*6);for(let i=0;i<n;i++){const x=(Math.random()-.5)*60,y=Math.random()*26,z=(Math.random()-.5)*60;pos.set([x,y,z,x+.08,y+1.4,z],i*6)}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
   WX.rain=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xe4f0ff,transparent:true,opacity:0,depthWrite:false}));WX.rain.frustumCulled=false;WX.rain.visible=false;scene.add(WX.rain)}
 if(WXC.bow){const g=new THREE.Group(),cs=[0xff5a5a,0xffa53d,0xffe14d,0x5fd36a,0x4aa8ff,0x8e6aff];cs.forEach((c,i)=>{const m=new THREE.Mesh(new THREE.TorusGeometry(70-i*2.2,1.1,6,64,Math.PI),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:0,fog:false,depthWrite:false}));g.add(m)});
   g.position.set(-40,-10,-210);g.lookAt(0,-10,0);g.visible=false;scene.add(g);WX.bowG=g}
 if(WXC.stars){const n=700,pos=new Float32Array(n*3);for(let i=0;i<n;i++){const a=Math.random()*6.283,e=.08+Math.pow(Math.random(),.7)*1.45,r=360;pos.set([Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r],i*3)}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
   WX.stars=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:3.2,sizeAttenuation:false,transparent:true,opacity:WXC.stars,fog:false,depthWrite:false,map:dotTex}));sky.add(WX.stars)}
 if(WXC.moon){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');const gr=x.createRadialGradient(56,56,10,64,64,60);gr.addColorStop(0,'#fffdf0');gr.addColorStop(1,'#f1e6c4');
   x.fillStyle=gr;x.beginPath();x.arc(64,64,58,0,7);x.fill();x.fillStyle='rgba(190,175,140,.35)';[[44,50,11],[80,72,15],[60,92,7],[86,40,6]].forEach(([a,b,r])=>{x.beginPath();x.arc(a,b,r,0,7);x.fill()});
   const mm=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),fog:false,depthWrite:false,toneMapped:false}));const MD=new THREE.Vector3(-.3,.38,-.87).normalize();mm.position.copy(MD).multiplyScalar(330);mm.scale.setScalar(34);sky.add(mm);
   const gl=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xfff4c8,transparent:true,opacity:.45,blending:THREE.AdditiveBlending,fog:false,depthWrite:false,toneMapped:false}));gl.position.copy(mm.position);gl.scale.setScalar(110);sky.add(gl);WX.moon=mm;
   if(CHM.moonSun){sunDisc.material.color.set(CHM.moonSun[0]);sunDisc.userData.s=CHM.moonSun[1]}}
 if(WXC.glare){sunDisc.userData.s=150;sunDisc.material.color.set(CHM.glare||0xfff6d0)}
 if(WXC.ffly)wxField(90*N|0,50,{c:0xd9ff6a,size:.38,op:.9,add:1,vy:0,jx:.8,jy:.6,h:4,blink:1});
 if(WXC.mote)wxField(160*N|0,50,{c:0xffe9b0,size:.16,op:.7,add:1,vy:.05,jx:.5,jy:.1,h:6});
 if(WXC.spark)wxField(220*N|0,46,{c:0xb59cff,size:.28,op:.85,add:1,vy:.15,jx:.3,jy:.2,h:10,blink:1});
 if(WXC.ash){wxField(420*N|0,60,{c:0x8a8480,size:.2,op:.7,vy:-.9,jx:.6,jy:.3,h:22});wxField(120*N|0,50,{c:0xff7a2a,size:.3,op:.9,add:1,vy:1.4,jx:.7,jy:.5,h:14,blink:1})}}
function wxTick(dt,t){const T=CS[0].T;
  if(WXC.rain){const per=150,ph=((Date.now()/1000)%per)/per,want=ph<WXC.rain?1:0,was=WX.lv;WX.lv+=(want-WX.lv)*Math.min(1,dt*.35);const L=WX.lv;
    if(WXC.bow){if(was>L&&L<.5&&L>.05)WX.bow=1;WX.bow=Math.max(0,WX.bow-dt/30);WX.bowG.visible=WX.bow>.01;WX.bowG.children.forEach(m=>m.material.opacity=Math.min(1,WX.bow*1.6)*.45*(1-L))}
    sun.intensity=WX.base.s*(1-.5*L);['top','mid','bot'].forEach((k,i)=>sky.material.uniforms[k].value.copy(WX.base.sky[i]).lerp(WX.grey,.55*L));HEMI.intensity=WX.base.h*(1-.25*L);sunDisc.material.opacity=1-.85*L;
    SFX.rain&&SFX.rain(0);/* tiếng mưa đã tắt theo yêu cầu: ồn */const R2=WX.rain;R2.visible=L>.02;
    if(R2.visible){R2.material.opacity=.85*L;R2.position.set(T.x,0,T.z);const a=R2.geometry.attributes.position,sp=(WXC.heavy?26:20)*dt;
      for(let i=0;i<a.count;i+=2){let y=a.getY(i)-sp;if(y<0)y+=26;a.setY(i,y);a.setY(i+1,y+1.4)}a.needsUpdate=true}}
  if(WX.stars)WX.stars.material.opacity=WXC.stars*(.75+.25*Math.sin(t*1.7));
  for(const f of WX.fields){const a=f.pts.geometry.attributes.position,v=f.vel,b=f.box/2;f.pts.position.set(T.x,hAt(T.x,T.z),T.z);
    for(let i=0;i<a.count;i++){let x=a.getX(i)+v[i*3]*dt,y=a.getY(i)+v[i*3+1]*dt,z=a.getZ(i)+v[i*3+2]*dt;
      if(f.o.jx&&Math.random()<dt*.4){v[i*3]=(Math.random()-.5)*f.o.jx;v[i*3+2]=(Math.random()-.5)*f.o.jx}
      if(y<0)y+=f.h;if(y>f.h)y-=f.h;if(x>b)x-=2*b;if(x<-b)x+=2*b;if(z>b)z-=2*b;if(z<-b)z+=2*b;a.setXYZ(i,x,y,z)}a.needsUpdate=true;
    if(f.o.blink)f.pts.material.opacity=f.o.op*(.55+.45*Math.sin(t*3.1+f.ph))}}
function coldK(p){return CHM.cold?CHM.cold(p):1}
const WIN={starters:["I have got a red hat.","It is cold and snowy today.","The penguin is black and white.","Put on your coat, please."],
  movers:["It snowed all night, so we made a snowman.","We wore our scarves because it was cold.","The polar bear is bigger than the penguin.","Yesterday I fell over on the ice."],
  flyers:["While we were skiing, it started to snow.","We will build an igloo if it doesn't snow tomorrow.","The mountain was colder than we expected.","She was wearing gloves because her hands were freezing."]};
function makeOrderQ(p){const lv=p.lv||LK,B=[...(WIN[lv]||WIN.flyers),...LV[lv].SPK],K=lv+'-o',i=pick(K,B.length,{w:j=>wkey(B[j])}),sen=B[i],end=(sen.match(/[.?!]$/)||['.'])[0],words=sen.replace(/[.?!]$/,'').split(' ');
  let ch=shuffle(words.slice());for(let t=0;t<5&&ch.join(' ')===words.join(' ');t++)ch=shuffle(words.slice());
  return{id:K+i,label:sen,tag:'Xếp câu',q:'Chạm các từ theo đúng thứ tự để làm câu.',order:words,chips:ch,end,opts:[],ans:words.join(' ')+end,say:sen,time:{starters:45,movers:55}[lv]||65}}
function renderOrder(pn,q){const o=pn.q('opts'),pa=pn.q('passage');pa.hidden=false;pa.textContent='…';o.innerHTML='';o.classList.add('ord');const got=[];
  const sep=q.sep||' ',upd=()=>{pa.textContent=got.length?got.map(x=>x.w).join(sep):'…'};
  q.chips.forEach((w,k)=>{const b=document.createElement('button');b.className='chip';b.textContent=w;b.onclick=()=>{if(b.disabled||q.built)return;b.disabled=true;got.push({w,b});upd();SFX.click();
      if(got.length===q.chips.length){const att=got.map(x=>x.w).join(sep)+q.end;q.built=true;o.classList.remove('ord');q.opts=[att];/* chỉ hiện câu bé xếp, sai cũng không lộ câu đúng */o.innerHTML='';
        q.opts.forEach(v=>{const bb=document.createElement('button'),kb=document.createElement('span'),tx=document.createElement('span');kb.className='kb';kb.textContent='✓';tx.textContent=v;bb.append(kb,tx);o.appendChild(bb)});
        choose(pn,0)}};o.appendChild(b)});
  const u=document.createElement('button');u.className='chip undo';u.textContent='↶ Xóa từ cuối';u.onclick=()=>{const x=got.pop();if(x){x.b.disabled=false;upd()}};o.appendChild(u)}

const goalN=()=>CHC.goal?(NET.role?CHC.goalOn:CHC.goal):0;
const chDone=()=>CHM.done?CHM.done():CHC.goal?shells>=goalN():babies.filter(b=>b.s>=.8).length>=GOAL();
function openChest(ch,p){ch.on=false;ch.open=1.2;ch.t=30;const pos=ch.g.position,left=ITEMS.filter(it=>!it.rw&&!it.ach&&!has(p,it.id));
  SFX.good();SFX.pop(panOf(pos));FX.sparkle(pos.x,pos.y-1,pos.z);FX.hatch(pos.x,pos.y,pos.z);p.stars+=10;
  if(left.length){const it=left[Math.random()*left.length|0];gain(p,it.id);bagHud(p);floatText(pos,it.n,'#ffd23f',p.i);toast(p.name+' nhận được '+it.n+'! '+it.fx,p.i)}
  else{p.stars+=20;floatText(pos,'+30 sao','#ffd23f',p.i);toast('Túi đã đủ đồ. Thưởng thêm 20 sao!',p.i)}}
function updChests(dt,t){for(const ch of chests){
  if(ch.open>0){ch.open-=dt;ch.lid.rotation.x=-Math.min(1.9,(1.2-ch.open)*5);if(ch.open<=0)ch.g.visible=false}
  if(!ch.on){if(NET.role!=='guest'&&(ch.t-=dt)<=0){const[x,z]=spot(7,chests.indexOf(ch)>=8);ch.g.position.set(x,hAt(x,z),z);ch.lid.rotation.x=0;ch.g.visible=true;ch.on=true}continue}
  ch.glow.material.opacity=.45+.3*Math.sin(t*3+ch.g.position.x);if(Math.random()<dt*1.2)emit(ch.g.position.x,ch.g.position.y+.9,ch.g.position.z,1,{colors:[0xffe066,0xffffff],speed:.4,up:1.2,g:0,life:1.2,size:.2,add:true})}}
const GREY=new THREE.Color(0x8d8a7c),v3b=new THREE.Vector3();
function moodFx(p,dt){const d=p.d,tr=sm((40-p.food)/40),hp=sm((p.food-72)/20);d.tired=tr;d.happy=hp;
  d.MC.color.copy(d.base[0]).lerp(GREY,tr*.55);d.MB.color.copy(d.base[1]).lerp(GREY,tr*.45);BUF.face(p,dt);
  if((p.moodT=(p.moodT||2)-dt)>0)return;p.moodT=2.2+Math.random()*2;d.head.getWorldPosition(v3b);
  if(tr>.45){emit(v3b.x,v3b.y+.5,v3b.z,3,{color:0x7fc8ff,speed:.7,up:1.6,g:6,life:.8,size:.2});if(Math.random()<.45)SFX.growl(panOf(v3b))}
  else if(hp>.4)emit(v3b.x,v3b.y+.4,v3b.z,6,{colors:[0xffe066,0xffffff,0xff9ecf],speed:1.2,up:1.6,g:1,life:1,size:.22,add:true})}
const moodTxt=p=>BUF.txt(p);

/* ================= Bố cục màn hình (chia đôi) ================= */
const GOAL=()=>solo?3:NET.role?6:4;
let solo=false,paused=true,won=false,tSec=0,started=false,over=false;
const NET={role:null,conn:null,conns:new Map(),me:0,peer:null,ws:null,coop:null,hostSlot:0,migrating:false};
const LAY={split:false,vert:false};
const VW=()=>(typeof view!=='undefined'&&view.clientWidth)||innerWidth,VH=()=>(typeof view!=='undefined'&&view.clientHeight)||innerHeight;
function rectOf(i){const W=VW(),H=VH();if(!LAY.split)return{x:0,y:0,w:W,h:H};return LAY.vert?{x:0,y:i?H/2:0,w:W,h:H/2}:{x:i?W/2:0,y:0,w:W/2,h:H}}
const TPL='<div class="card"><div class="who"><svg class="mas" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#fff"/><path d="M14 12l2.5-5 2.5 5M19.5 10.5l2.5-5 2.5 5" fill="currentColor"/><path d="M7 27c0-9 6-15.5 14.5-15.5 6.5 0 11 4.2 11 9.6v2.6c0 3.3-2.4 5.3-5.5 5.3H11.5C9 29 7 28.3 7 27z" fill="currentColor"/><circle cx="25.5" cy="18.5" r="3" fill="#fff"/><circle cx="26.2" cy="19" r="1.6" fill="#173a2a"/><path d="M14 25.5q6 2.6 13 0" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg><span class="whoN"></span><span class="tag kind"></span></div><div class="tbar"><i class="tfill"></i></div><p class="passage"></p><h2 class="qtext"></h2><div class="opts"></div><div class="spk"></div><div class="fb"></div><div class="row"><button class="ghost listen">Nghe</button><button class="go next" hidden>Tiếp tục</button></div></div>';
const PN=[0,1].map(i=>{const el=document.createElement('div');el.className='qp';el.hidden=true;el.innerHTML=TPL;document.body.appendChild(el);return{el,i,q:s=>el.querySelector('.'+s),cur:null,spk:null}});
const TOASTS=[$('#toast0'),$('#toast1')];
function layout(){const W=VW(),H=VH();LAY.split=started&&!solo&&!NET.role;LAY.vert=H>W*1.05;R.setSize(W,H);if(V2CH&&V2.outlineSize)V2.outlineSize(W,H,V2HI?1.4:1.2);
  document.body.classList.toggle('split',LAY.split);document.body.classList.toggle('vert',LAY.split&&LAY.vert);
  PN.forEach((pn,i)=>{const r=rectOf(i);Object.assign(pn.el.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'})});
  TOASTS.forEach((t,i)=>{const r=rectOf(i);t.style.left=(r.x+r.w/2)+'px';t.style.top=(r.y+r.h-(coarse?240:130))+'px'})}
addEventListener('resize',layout);
/* iPhone (nhất là khi mở từ màn hình chính) xoay màn hình nhưng báo kích thước mới chậm: đo lại vài lần */
{const re=()=>{layout();[120,350,700,1200].forEach(t=>setTimeout(layout,t))};addEventListener('orientationchange',re);try{screen.orientation&&screen.orientation.addEventListener('change',re)}catch(e){}if(window.visualViewport)visualViewport.addEventListener('resize',re);
 let lw=0,lh=0;setInterval(()=>{const w=VW(),h=VH();if(w!==lw||h!==lh){lw=w;lh=h;layout()}},500)}

/* ================= Camera riêng cho từng người ================= */
/* Góc nhìn mặc định (đồ hoạ Cao): thấp và gần (khoảng 29°), thấy cả trời và rừng phía sau; kéo/zoom vẫn đổi được */
/* Đồ hoạ Thấp giữ góc cao như cũ (nhìn thấp thấy tới chân trời, vượt ngân sách 150 draw call của mức Thấp) */
const CS=[0,1].map(i=>({yaw:0,pitch:V2HI?.5:.88,zoom:V2HI?.82:1,D:14,T:new THREE.Vector3(i?2.5:-2.5,0,4)}));const tmp=new THREE.Vector3();
/* Zoom: giới hạn vừa phải (không quá sát, không quá xa) và nhớ mức bé đã chọn trên máy này */
const ZMIN=.5,ZMAX=3.2,zClamp=z=>Math.max(ZMIN,Math.min(ZMAX,z));
try{const z=+localStorage.getItem('dinoZoom');if(z)CS.forEach(c=>c.zoom=zClamp(z))}catch(e){}
let zSaveT=0;const zSave=()=>{clearTimeout(zSaveT);zSaveT=setTimeout(()=>{try{localStorage.setItem('dinoZoom',CS[0].zoom.toFixed(2))}catch(e){}},600)};
const viewAt=(x,y)=>{if(!LAY.split)return 0;return LAY.vert?(y<innerHeight/2?0:1):(x<innerWidth/2?0:1)};
/* Chạm mặt đất để đi: tìm điểm tia nhìn chạm địa hình (đi dần theo tia rồi chia đôi, dùng đúng hAt nên khớp với mặt đất đang vẽ) */
function groundHit(ray){const o=ray.origin,d=ray.direction;let a=0,st=.6;if(o.y<hAt(o.x,o.z))return null;
  for(let t=st;t<320;t+=st){const x=o.x+d.x*t,z=o.z+d.z*t;if(o.y+d.y*t<=hAt(x,z)){let b=t;for(let k=0;k<12;k++){const m=(a+b)/2;(o.y+d.y*m<=hAt(o.x+d.x*m,o.z+d.z*m))?b=m:a=m}
      return{x:o.x+d.x*b,z:o.z+d.z*b}}a=t;st=Math.min(2.5,st*1.06)}return null}
/* Đích đến của mỗi bé (p.goal) và vòng tròn đánh dấu chỗ vừa chạm */
const GOAL_MK=[];
function goalMark(p){let m=GOAL_MK[p.i];if(!m){m=new THREE.Mesh(new THREE.RingGeometry(.42,.62,24).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:p.hex,transparent:true,opacity:.85,depthWrite:false}));m.renderOrder=2;m.visible=false;scene.add(m);GOAL_MK[p.i]=m}return m}
function goTo(p,x,z){const q={x,z};push(q,.9,has(p,'float'));const d=dist(p.d.g.position,q);if(d<.8)return;
  if(NET.role&&SOC.fol!=null)folStop(true);SFX.init();SFX.click();
  p.goal={x:q.x,z:q.z,t:tSec,best:d,bt:tSec};const m=goalMark(p);m.material.color.set(p.hex);m.position.set(q.x,hAt(q.x,q.z)+.08,q.z);m.scale.setScalar(1.4);m.visible=true}
function goalStop(p){if(!p.goal)return;p.goal=null;const m=GOAL_MK[p.i];if(m)m.visible=false}
/* Hướng đi tới đích (toạ độ thế giới), null khi không có đích. Tới nơi, bị kẹt (vật cản, hồ, mép đảo) hay quá 15 giây thì thôi.
   Đo bằng giờ trong game (tSec), không theo đồng hồ thật: máy chậm thì mỗi khung hình đi ít hơn, không được coi là bị kẹt */
function goalStep(p){const G=p.goal;if(!G)return null;const now=tSec,a=p.d.g.position,dx=G.x-a.x,dz=G.z-a.z,d=Math.hypot(dx,dz);
  if(d<G.best-.25){G.best=d;G.bt=now}if(d<.6||now-G.bt>1.2||now-G.t>15){goalStop(p);return null}
  const m=GOAL_MK[p.i];if(m){const s=m.scale.x;m.scale.setScalar(s>1.01?s-(s-1)*.12:1+.06*Math.sin(now*5.5))}
  const k=Math.max(.35,Math.min(1,d/1.6));return[dx/d*k,dz/d*k]}
{const ptr=new Map();let pd=0;const el=R.domElement;
 el.addEventListener('pointerdown',e=>{ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,v:viewAt(e.clientX,e.clientY)});el.setPointerCapture(e.pointerId);pd=0});
 el.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;const c=CS[p.v],same=[...ptr.values()].filter(q=>q.v===p.v);
   if(same.length===1){c.yaw-=(e.clientX-p.x)*.006;c.pitch=Math.max(.2,Math.min(1.4,c.pitch+(e.clientY-p.y)*.004))}
   p.x=e.clientX;p.y=e.clientY;if(same.length===2){const d=Math.hypot(same[0].x-same[1].x,same[0].y-same[1].y);if(pd&&Math.abs(d-pd)>1.5){c.zoom=zClamp(c.zoom*pd/d);zSave()}if(!pd||Math.abs(d-pd)>1.5)pd=d}});
 const RC=new THREE.Raycaster(),NV=new THREE.Vector2();let dn=null;el.addEventListener('pointerdown',e=>{dn={x:e.clientX,y:e.clientY,t:e.timeStamp,pop:['#menu','#socP','#taB'].some(q=>{const m=$(q);return m&&!m.hidden})}});
 /* Chạm nhanh (không kéo): vào khủng long của bạn khác thì mở menu Nói / Hành động với bạn ấy, vào mặt đất thì đi tới đó */
 const pick=e=>{if(!started||!dn||paused)return;if(e.type!=='pointerup'||(e.pointerType==='mouse'&&e.button!==0))return;
   /* thời điểm của chính sự kiện (máy chậm xử lý trễ vẫn tính đúng là chạm nhanh) */
   if(Math.hypot(e.clientX-dn.x,e.clientY-dn.y)>10||e.timeStamp-dn.t>450)return;
   const v=viewAt(e.clientX,e.clientY),r=rectOf(v),cam=cams[v];
   NV.set((e.clientX-r.x)/r.w*2-1,-((e.clientY-r.y)/r.h)*2+1);RC.setFromCamera(NV,cam);RC.camera=cam;
   if(NET.role){let best=null,bd=1e9;
     P.forEach(o=>{if(!o||o.i===NET.me||o.off||!o.name||!o.d.g.visible)return;const h=RC.intersectObject(o.d.g,true);if(h.length&&h[0].distance<bd){bd=h[0].distance;best=o}});
     if(best){SFX.init();socOpenFor(best.i,'menu');return}}
   /* chạm ra ngoài để đóng menu đang mở thì chỉ đóng menu, không bắt khủng long đi */
   if(dn.pop)return;const p=NET.role?P[NET.me]:P[LAY.split?v:0];if(!p||p.off||p.busy)return;
   const g=groundHit(RC.ray);if(g)goTo(p,g.x,g.z)};
 const up=e=>{pick(e);ptr.delete(e.pointerId);pd=0;dn=null};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
 el.addEventListener('wheel',e=>{e.preventDefault();const c=CS[viewAt(e.clientX,e.clientY)];c.zoom=zClamp(c.zoom*(1+e.deltaY*.0012));zSave()},{passive:false})}
/* rig của người chơi luôn giữ bản đầy đủ (đang được điều khiển, phải thấy chân bước) */
/* Đảo rộng (WR>120): ô cảnh tĩnh có điểm gần nhất xa camera hơn CULL thì không vẽ. Mức Thấp CULL 80 m (sương mù đã phủ
   quá nửa ở đó), mức Cao tới hết sương. Giữ ngân sách tam giác như đảo cũ dù cây đá nhiều gấp 5. */
function cullStatic(cm){if(WR<=120||!STC.length)return;const L=(Q==='low'?55:Math.min(scene.fog.far,95)),cp=cm.position;
  /* cỏ, hoa (ô 32 m): ở mức Thấp chỉ vẽ ô trong 24 m (xa hơn lá cỏ chỉ còn một điểm ảnh) */const LT=Q==='low'?24:45;
  /* ô 48 m: gần thì vẽ bản đầy đủ, xa thì vẽ bản giản lược (staticLo) nên zoom ra hay nhìn toàn cảnh vẫn thấy nhà, mốc, đá to.
     Quyết định theo cả ô (tâm ô) để hai bản không bao giờ cùng hiện hay cùng mất. Tính cả độ cao máy quay: lùi lên cao (zoom ra) thì
     ô dưới chân cũng thành xa, chỉ còn bản giản lược (đủ nhà, mốc, đá to, bớt chi tiết nhỏ) */
  const cn=cullStatic.cn||(cullStatic.cn=new Map());cn.clear();
  const near=k=>{let v=cn.get(k);if(v===undefined){const i=k.indexOf(','),x=+k.slice(0,i)*48-176,z=+k.slice(i+1)*48-176;v=Math.hypot(Math.max(0,Math.hypot(x-cp.x,z-cp.z)-34),cp.y)<L;cn.set(k,v)}return v};
  for(const m of STC){const u=m.userData;if(u.tile){const b=m.boundingSphere||m.geometry.boundingSphere;m.visible=Math.hypot(b.center.x-cp.x,b.center.z-cp.z)-b.radius<LT}else if(u.cell)m.visible=near(u.cell)!==!!u.lo}
  /* vật nhỏ động (con mồi, bụi quả, rương): xa hơn L+10 thì chuyển sang lớp 1 (camera không vẽ). Không đụng .visible vì game
     dùng nó cho trạng thái (con mồi bị ăn, rương đã mở) */
  /* máy quay lùi cao (zoom ra, toàn cảnh): con mồi, bụi, rương, vật nhặt chỉ còn vài điểm ảnh mà mỗi cái vài draw call, nên chỉ giữ những cái
     trong 42 m quanh chỗ đang nhìn (bé và nhà, mốc vẫn đủ) */
  const L2=(L+10)**2,ti=cams.indexOf(cm),T=ti>=0&&cp.y>30?CS[ti].T:null,F2=42*42;for(const g of DYNC){const q=g.position,dx=q.x-cp.x,dz=q.z-cp.z,on=dx*dx+dz*dz<L2&&(!T||(q.x-T.x)**2+(q.z-T.z)**2<F2);if(on!==g.userData.inL){g.userData.inL=on;g.traverse(o=>o.layers.set(on?0:1))}}}
function lodTick(){
  /* mức Thấp, zoom ra xa (>2.4): lá cỏ và hoa chỉ còn vài điểm ảnh nên rải thưa hơn */
  if(V2LOD&&Q!=='high'){const far=Math.min(CS[0].zoom,solo?9:CS[1].zoom)>2.4;if(far!==lodTick.far){lodTick.far=far;
    grassIM.forEach((m,i)=>m.count=Math.floor(GRASS_N[i]*(far?.15:.25)));flowerIM.forEach(m=>{if(m.userData.n)m.count=Math.floor(m.userData.n*(far?.18:.35))})}}
  const own=new Set(P.map(p=>p&&p.d&&p.d.g)),c0=cams[0].position,c1=solo?null:cams[1].position,D2=LOD_D*LOD_D;
  for(const L of LODS){let n=L.root;while(n.parent)n=n.parent;if(n!==scene){if(L.lo.visible){L.lo.visible=false;L.hi.visible=true}continue} /* xem trước ở menu/hồ sơ: luôn bản đầy đủ */
    const e=L.root.matrixWorld.elements,x=e[12],y=e[13],z=e[14];
    let d=(x-c0.x)**2+(y-c0.y)**2+(z-c0.z)**2;if(c1)d=Math.min(d,(x-c1.x)**2+(y-c1.y)**2+(z-c1.z)**2);
    L.d=d;const far=d>D2&&!own.has(L.root);if(L.lo.visible!==far){L.lo.visible=far;L.hi.visible=!far}}
  /* ngân sách rig đầy đủ: khủng long nền (dân làng, đàn, bé theo sau) gần nhất giữ rig đầy đủ (~33 mesh mỗi con) tới hết 92 mesh (30 khi máy quay lùi cao; bé nay chỉ còn ~12-18 mesh nên 110 cũ cho giữ thêm một rig nền và vượt ngân sách), con còn
     lại ở xa hơn 14 m dùng bản một mesh. Tổ riêng (4 con trở lên cùng gần) hay làng đông không làm vượt ngân sách draw call */
  if(!V2LOD||Q==='high')return;const bg=[];for(const L of LODS){if(L.d===undefined||L.hi.parent===null||own.has(L.root)||L.lo.visible&&L.d>D2)continue;let n=L.root;while(n.parent)n=n.parent;if(n!==scene)continue;
    if(L.n===undefined){L.n=0;L.hi.traverse(o=>{if(o.isMesh)L.n++})}if(L.n>12)bg.push(L)}
  bg.sort((a,b)=>a.d-b.d);let sum=0;const BUD=c0.y>30?30:92; /* máy quay lùi cao (zoom ra): chỉ còn ~1 rig đầy đủ */for(const L of bg){sum+=L.n;const far=sum>BUD&&L.d>196;if(L.lo.visible!==far){L.lo.visible=far;L.hi.visible=!far}}}
const zoomBy=(i,f)=>{CS[i].zoom=zClamp(CS[i].zoom*f);zSave()};
const camAll=fn=>{views().forEach(fn);SFX.click()};
{const b=$('#camB');if(b&&JG){b.hidden=false;const u=()=>{b.classList.toggle('on',!!CHASE);b.setAttribute('aria-pressed',String(!!CHASE))};u();
  b.onclick=()=>{CHASE=!CHASE;try{localStorage.setItem('dinoChase',CHASE?'1':'0')}catch(e){}u();toast(CHASE?'Máy quay bám sau lưng khủng long':'Máy quay nhìn từ trên như cũ')}}}
/* nút +/− đã bỏ (thanh nút gọn trên điện thoại): zoom bằng hai ngón, con lăn chuột hoặc phím + / − */
addEventListener('keydown',e=>{const tg=e.target;if(paused||tg&&/INPUT|TEXTAREA|SELECT/.test(tg.tagName)&&tg.getClientRects().length)return;/* ô nhập đang hiện thì phím là chữ; ô đã ẩn (màn chọn tên vừa đóng) thì không tính */if(e.code==='Minus'||e.code==='NumpadSubtract')camAll(i=>zoomBy(i,1.25));else if(e.code==='Equal'||e.code==='NumpadAdd')camAll(i=>zoomBy(i,.8))});
$('#rl').onclick=()=>camAll(i=>CS[i].yaw+=.5);$('#rr').onclick=()=>camAll(i=>CS[i].yaw-=.5);
const ovw=()=>{over=!over;$('#ovw').classList.toggle('on',over);SFX.click()};$('#ovw').onclick=ovw;
$('#snd').onclick=()=>{SFX.init();const on=SFX.toggle();$('#snd').classList.toggle('on',on);$('#snd .lb').textContent='Âm thanh: '+(on?'Bật':'Tắt')};
function menuOpen(v){$('#menu').hidden=!v;$('#more').setAttribute('aria-expanded',v);$('#more').classList.toggle('on',v)}
$('#more').onclick=e=>{e.stopPropagation();menuOpen($('#menu').hidden);SFX.click()};
addEventListener('pointerdown',e=>{if(!$('#menu').hidden&&!e.target.closest('#tools'))menuOpen(false)});
addEventListener('keydown',e=>{if(e.key==='Escape')menuOpen(false)});

/* ================= Điều khiển nhân vật ================= */
const keys={},joy=[{x:0,y:0},{x:0,y:0}];
const isOpen=pn=>!pn.el.hidden,nextOf=pn=>{const n=pn.q('next');if(!n.hidden)n.click()};
const P2KEYS={Digit7:0,Digit8:1,Digit9:2,Digit0:3,Numpad1:0,Numpad2:1,Numpad3:2,Numpad4:3};
addEventListener('keydown',e=>{keys[e.code]=true;if(/Arrow|Space/.test(e.code))e.preventDefault();if(e.repeat||paused)return;
  const A=PN[0],B=PN[1];
  if(e.code==='KeyQ'&&!isOpen(A)&&!$('#misC').hidden){misOpen($('#misP').hidden);return}
  if(NET.role&&!isOpen(A)&&(e.code==='KeyT'||e.code==='KeyG')){const o=nearFriend(P[NET.me],12);if(!$('#socP').hidden){socOpen(false);return}socOpenFor(o?o.i:null,e.code==='KeyT'?'say':'act');return}
  if(NET.role&&!$('#socP').hidden&&/^Digit[1-8]$/.test(e.code)){const bs=$('#socBody').querySelectorAll('.sP');const b=bs[+e.code[5]-1];if(b)b.click();return}
  if(NET.role&&!$('#socP').hidden&&e.code==='Escape'){socOpen(false);return}
  if(NET.role){const ACT=['KeyF','Space','Enter','KeyL'].includes(e.code);if(isOpen(A)){if(/^Digit[1-4]$/.test(e.code))choose(A,+e.code[5]-1);if(ACT)nextOf(A)}else if(ACT)act(P[NET.me]);if(e.code==='KeyV')ovw();return}
  if(isOpen(A)){if(/^Digit[1-4]$/.test(e.code))choose(A,+e.code[5]-1);if(e.code==='KeyF'||e.code==='Space'||(!LAY.split&&e.code==='Enter'))nextOf(A)}
  else if(e.code==='KeyF'||e.code==='Space')act(P[0]);
  if(LAY.split){if(isOpen(B)){if(e.code in P2KEYS)choose(B,P2KEYS[e.code]);if(e.code==='KeyL'||e.code==='Enter')nextOf(B)}
    else if(e.code==='KeyL'||e.code==='Enter')act(P[1])}
  if(e.code==='KeyV')ovw()});
addEventListener('keyup',e=>{keys[e.code]=false});
addEventListener('pointerdown',()=>SFX.init(),{passive:true});
function stick(el,j){const knob=el.querySelector('i');let id=null,cx=0,cy=0;
  const mv=e=>{let dx=e.clientX-cx,dy=e.clientY-cy;const d=Math.hypot(dx,dy),m=50;if(d>m){dx*=m/d;dy*=m/d}j.x=dx/m;j.y=dy/m;knob.style.transform=`translate(${dx}px,${dy}px)`};
  el.addEventListener('pointerdown',e=>{e.stopPropagation();id=e.pointerId;el.setPointerCapture(id);const r=el.getBoundingClientRect();cx=r.left+r.width/2;cy=r.top+r.height/2;mv(e)});
  el.addEventListener('pointermove',e=>{if(e.pointerId===id)mv(e)});
  const up=e=>{if(e.pointerId!==id)return;id=null;j.x=j.y=0;knob.style.transform=''};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)}
stick($('#st1'),joy[0]);stick($('#st2'),joy[1]);
$('#a1').addEventListener('pointerdown',e=>{e.preventDefault();act(P[NET.role?NET.me:0])});$('#a2').addEventListener('pointerdown',e=>{e.preventDefault();act(P[1])});
/* Chạm nút hành động mở bảng câu hỏi ngay dưới ngón tay: chặn "click" mà trình duyệt tự sinh khi nhấc tay, kẻo nó rơi vào ô đáp án A vừa hiện ra (bé chưa kịp đọc đã bị chọn A) */
['#a1','#a2'].forEach(id=>$(id).addEventListener('touchstart',e=>e.preventDefault(),{passive:false}));
if(coarse)$('#pad').classList.add('on');addEventListener('touchstart',()=>$('#pad').classList.add('on'),{once:true,passive:true});
function input(p){if(p.busy){goalStop(p);return[0,0]}const J=joy[p.i]||joy[0];let x=J.x,z=J.y;
  if(NET.role){if(p.i!==NET.me)return[0,0];x=joy[0].x;z=joy[0].y;if(keys.KeyA||keys.ArrowLeft)x--;if(keys.KeyD||keys.ArrowRight)x++;if(keys.KeyW||keys.ArrowUp)z--;if(keys.KeyS||keys.ArrowDown)z++;
    if(x||z)goalStop(p);else{const g=goalStep(p);if(g)return g}
    if(SOC.fol!=null){if(x||z)folStop(true);else{const f=folStep(p);if(f)return f}}
    const l=Math.hypot(x,z);if(l>1){x/=l;z/=l}const y=CS[0].yaw,c=Math.cos(y),s=Math.sin(y);return[x*c+z*s,-x*s+z*c]}
  if(p.i===0){if(keys.KeyA)x--;if(keys.KeyD)x++;if(keys.KeyW)z--;if(keys.KeyS)z++}
  else if(solo){const a=P[0].d.g.position,b=p.d.g.position,dx=a.x-b.x,dz=a.z-b.z,d=Math.hypot(dx,dz);if(d>4.5)return[dx/d,dz/d];return[0,0]}
  else{if(keys.ArrowLeft)x--;if(keys.ArrowRight)x++;if(keys.ArrowUp)z--;if(keys.ArrowDown)z++}
  if(x||z)goalStop(p);else{const g=goalStep(p);if(g)return g}
  const l=Math.hypot(x,z);if(l>1){x/=l;z/=l}const y=CS[LAY.split?p.i:0].yaw,c=Math.cos(y),s=Math.sin(y);return[x*c+z*s,-x*s+z*c]}
function push(pos,r,free){for(const s of solids){const dx=pos.x-s.x,dz=pos.z-s.z,d=Math.hypot(dx,dz),m=s.r+r;if(d<m&&d>0){pos.x=s.x+dx/d*m;pos.z=s.z+dz/d*m}}
  const lx=pos.x-LAKE.x,lz=pos.z-LAKE.z,ld=Math.hypot(lx,lz),lr=LAKE.r+.2;if(ld<lr){pos.x=LAKE.x+lx/ld*lr;pos.z=LAKE.z+lz/ld*lr}
  if(ISL.length){let best=null,bv=1e9;for(const I of ISL){const v=Math.hypot(pos.x-I.x,pos.z-I.z)-(I===ISL[0]?WR:I.r-1.5);if(v<bv){bv=v;best=I}}if(bv>0){const rr=best===ISL[0]?WR:best.r-1.5,dx=pos.x-best.x,dz=pos.z-best.z,dd=Math.hypot(dx,dz)||1;pos.x=best.x+dx/dd*rr;pos.z=best.z+dz/dd*rr}return}
  const d=Math.hypot(pos.x,pos.z),w=free?WR:wrNow();if(d>w){pos.x*=w/d;pos.z*=w/d}}
const turn=(o,a,k)=>{let d=a-o.rotation.y;d=((d+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;o.rotation.y+=d*k};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const v3=new THREE.Vector3();
const views=()=>LAY.split?[0,1]:[0];
const nearest=p=>dist(P[0].d.g.position,p)<=dist(P[1].d.g.position,p)?0:1;
const panOf=p=>{if(!LAY.split){v3.set(p.x,p.y||0,p.z).project(cams[0]);return Math.max(-1,Math.min(1,v3.x))*.7}return LAY.vert?0:(nearest(p)?.6:-.6)};
const volOf=p=>{v3.set(p.x,p.y||0,p.z);return Math.max(.15,Math.min(1,22/Math.min(...views().map(i=>cams[i].position.distanceTo(v3)))))};
function floatText(p,txt,col,who){for(const i of(who==null||!LAY.split?views():[who])){const r=rectOf(i);v3.set(p.x,(p.y||0)+3.4,p.z).project(cams[i]);if(v3.z>1||Math.abs(v3.x)>1||Math.abs(v3.y)>1)continue;
  const el=document.createElement('div');el.className='ft';el.textContent=txt;el.style.color=col;el.style.left=(r.x+(v3.x*.5+.5)*r.w)+'px';el.style.top=(r.y+(-v3.y*.5+.5)*r.h)+'px';
  document.body.appendChild(el);setTimeout(()=>el.remove(),1450)}}

const LBL={mam:'Giúp Mầm đọc',egift:EVENT==='tet'?'Nhặt lì xì':'Mở quà',chest:'Mở rương',prey:'Bắt mồi',berry:CHM.berry?CHM.berry.lbl:CHM.bushTx?CHM.bushTx.lbl:CHM.pick?CHM.pick.lbl:'Hái quả',water:'Uống nước',egg:'Ấp trứng',big:'Săn mồi lớn',fstar:'Nhặt sao rơi',herd:'Chào đàn khủng long'};
function findCand(p){const q=p.d.g.position,k=(has(p,'glasses')?1.45:1)*BUF.reach(p);
  if(!CHM.noBig&&dist(q,big.g.position)<5.4*k)return{type:'big',pos:big.g.position,o:big};/* Tổ: con mồi lớn vẫn chạy trong vòng lặp (bị kéo về mép đảo) nhưng không săn được */
  for(const r of prey)if(r.alive&&dist(q,r.g.position)<2.5*k)return{type:'prey',pos:r.g.position,o:r};
  for(const c of chests)if(c.on&&dist(q,c.g.position)<2.6*k)return{type:'chest',pos:c.g.position,o:c};
  for(const e of EGIFT)if(e.on&&dist(q,e.g.position)<2.4*k)return{type:'egift',pos:e.g.position,o:e};
  if(MAM.req&&!MAM.busy&&(!NET.role||p.i===NET.me)&&dist(q,MAM.g.position)<3.8*k)return{type:'mam',pos:MAM.g.position,o:MAM};
  {const c=CHM.cand&&CHM.cand(p,q,k);if(c)return c}
  if(FST.g&&FST.g.visible&&dist(q,FST)<3.2*k)return{type:'fstar',pos:FST.g.position,o:FST};
  for(const hd of HERD)if(hd.cd<=0)for(const d of hd.m)if(dist(q,d.g.position)<4.5*k)return{type:'herd',pos:d.g.position,o:hd};
  for(const b of bushes)if(b.has&&!covered(b)&&dist(q,b.g.position)<3*k)return{type:'berry',pos:b.g.position,o:b};
  for(let ni=0;ni<NESTS.length;ni++)if(dist(q,NESTS[ni])<3.7*k){const e=eggs.find(e=>!e.done&&e.n===ni);if(e)return{type:'egg',pos:e.m.position,o:e}}
  const ld=dist(q,LAKE);if(ld<LAKE.shore){const k=(LAKE.r-1)/ld;return{type:'water',pos:{x:LAKE.x+(q.x-LAKE.x)*k,y:WATER_Y,z:LAKE.z+(q.z-LAKE.z)*k}}}
  return null}

/* ================= Hành động ================= */
const tts2=[0,0];function toast(s,i){try{window.__hv&&window.__hv()}catch(e){}for(const k of(i==null||!LAY.split?(LAY.split?[0,1]:[0]):[i])){const t=TOASTS[k];t.textContent=s;t.classList.add('on');clearTimeout(tts2[k]);tts2[k]=setTimeout(()=>t.classList.remove('on'),2600)}}
function feed(p,f,s){const g=p.d.g.position;if(has(p,'crown'))s+=5;s*=BUF.star(p);p.food=Math.min(100,p.food+f);p.stars+=s;babies.forEach(b=>b.s=Math.min(.8,b.s+.06));if(NET.role==='guest')send({t:'grow'});
  FX.sparkle(g.x,g.y,g.z);floatText(g,'+'+s+' sao',p.hex,p.i);setTimeout(()=>floatText({x:g.x,y:g.y-1,z:g.z},'+'+f+' no','#fff',p.i),250)}
function roarFx(p){const g=p.d.g.position;p.d.roar=1;console.log('[âm thanh] gầm: loài =',p.kind);if(p.kind)SFX.voice(p.kind,panOf(g));else SFX.roar(panOf(g));FX.dust(g.x,g.y,g.z,8);
  babies.filter(b=>b.par===p).forEach((b,i)=>setTimeout(()=>{b.d.roar=.7;SFX.roar(panOf(b.d.g.position),true)},300+i*250));try{roarItems(p)}catch(e){}}
function roar(p){p.roarN=(p.roarN||0)+1;roarFx(p)}
/* Thay đổi thế giới chung: máy chủ phòng quyết định, máy khách xin phép */
function world(k,i,pi){if(NET.role==='guest'){send({t:'claim',k,i,pi});return}const x=worldApply(k,i,pi);if(NET.role==='host')send({t:'fx',k,i,pi,x,sh:shells})}
function worldApply(k,i,pi,x){const p=P[pi];if(!p)return;const q=P[i]||p;
  if(CHM.world){const r=CHM.world(k,i,p,pi,x);if(r!==undefined)return r===true?undefined:r}
  if(k==='prey'){const o=prey[i];if(!o||!o.alive)return;dailyHit(p,'hunt');const g=o.g.position;p.d.chomp=.8;SFX.bite(p.kind,panOf(g),.35);SFX.voice(p.kind,panOf(g),.75,.55);FX.crumbs(g.x,g.y,g.z);o.alive=false;o.g.visible=false;o.re=8}
  else if(k==='scare'){const o=prey[i];if(!o)return;const g=o.g.position;o.scare=3;SFX.squeak(panOf(g));FX.dust(g.x,g.y,g.z,6)}
  else if(k==='berry'){const b=bushes[i];if(!b||!b.has)return;const g=b.g.position;p.d.chomp=.6;SFX.crunch(panOf(g));SFX.pop(panOf(g));SFX.voice(p.kind,panOf(g),.25,.6);FX.berry(g.x,g.y,g.z);b.has=false;b.br.visible=false;b.t=25;if(CHM.berry||CHM.bushTx||CHM.pick){shells++;castleUpd();if(CHM.shUpd)CHM.shUpd();if(shells<=goalN())toast(p.name+(CHM.pick?CHM.pick.got:CHM.bushTx?CHM.bushTx.got:CHM.berry.got)+Math.min(shells,goalN())+'/'+goalN())}}
  else if(k==='egift'){const e=EGIFT[i];if(!e||!e.on)return;const g=e.g.position;e.on=false;e.g.visible=false;e.t=45;SFX.pop(panOf(g));FX.sparkle(g.x,g.y,g.z);if(EVENT==='tet')emit(g.x,g.y+1,g.z,20,{colors:[0xffd23f,0xff3b2f],speed:3,up:2,g:4,life:1,size:.3,add:true})}
  else if(k==='chest'){const ch=chests[i];if(!ch||!ch.on)return;const g=ch.g.position;ch.on=false;ch.open=1.2;ch.t=30;SFX.pop(panOf(g));FX.sparkle(g.x,g.y-1,g.z);FX.hatch(g.x,g.y,g.z)}
  else if(k==='fstar'){if(FST.got===i)return;FST.got=i;if(FST.g)FST.g.visible=false;FX.sparkle(FST.x,hAt(FST.x,FST.z)+1,FST.z);SFX.good();p.stars+=25;floatText(p.d.g.position,'+25 sao','#ffd23f',p.i);toast(p.name+' nhặt được sao rơi! +25 sao')}
  else if(k==='egg'){const e=eggs.find(z=>!z.done&&z.n===i)||eggs.find(z=>!z.done);if(e)hatchWorld(e,p)}
  else if(k==='bigwin'){const bp=big.g.position;roarFx(p);if(q!==p)setTimeout(()=>roarFx(q),350);SFX.rumble();p.d.chomp=q.d.chomp=1;FX.crumbs(bp.x,bp.y+1,bp.z);
    if(!x)x=spot(18);big.g.position.set(x[0],hAt(x[0],x[1]),x[1]);toast('Cùng nhau săn được con mồi lớn!');return x}
  else if(k==='flag'){if(FLG[i])return;FLG[i]=1;flagVis(i,true);shells++;p.stars+=20;floatText(p.d.g.position,'+20 sao','#ffd23f',p.i);castleUpd();
    toast(p.name+(CHM.flagMsg?CHM.flagMsg:' lấy được mảnh sao! ')+Math.min(shells,goalN())+'/'+goalN())}
  else if(k==='bigfail'){const bp=big.g.position;big.scare=4;SFX.rumble();FX.dust(bp.x,bp.y,bp.z,12);toast('Con mồi lớn chạy mất. Cả hai phải trả lời đúng!')}}
function giveItem(p,pos){const left=ITEMS.filter(it=>!it.rw&&!it.ach&&!has(p,it.id));p.stars+=10;
  if(left.length){const it=left[Math.random()*left.length|0];gain(p,it.id);bagHud(p);floatText(pos,it.n,'#ffd23f',p.i);toast(p.name+' nhận được '+it.n+'! '+it.fx,p.i)}
  else{p.stars+=20;floatText(pos,'+30 sao','#ffd23f',p.i);toast('Túi đã đủ đồ. Thưởng thêm 20 sao!',p.i)}}
let hinted=[0,0];
const mkQ2=p=>makeQ(Math.random()<.5?'v':'g',p);
/* Con mồi chạy khi khủng long tới gần 4,5 đơn vị nhưng chỉ bắt được trong 2,5: nhấn F khi con mồi ở gần (dưới 6) thì khủng long vồ tới luôn */
function lunge(p){const q=p.d.g.position,k=has(p,'glasses')?1.45:1;let best=null,bd=6*k;for(const r of prey){if(!r.alive)continue;const d=dist(q,r.g.position);if(d<bd){bd=d;best=r}}
  if(!best)return null;const g=best.g.position,dx=g.x-q.x,dz=g.z-q.z,m=Math.max(0,bd-1.6)/bd;FX.dust(q.x,q.y,q.z,6);q.x+=dx*m;q.z+=dz*m;q.y=hAt(q.x,q.z);p.d.g.rotation.y=Math.atan2(dx,dz);
  return{type:'prey',pos:g,o:best}}
function act(p){if(paused||p.busy)return;if(NET.role&&p.i!==NET.me)return;let c=p.cand;if(!c)c=lunge(p);
  if(c&&CHM.act&&CHM.act(p,c))return;
  if(!c){roar(p);if(hinted[p.i]++<1)toast(p.name+': lại gần con mồi, '+(CHM.berry?CHM.berry.hint:CHM.bushTx?CHM.bushTx.hint:CHM.pick?CHM.pick.name:'bụi quả')+', hồ nước hoặc tổ trứng để làm nhiệm vụ',p.i);return}
  if(c.type==='prey'){const i=prey.indexOf(c.o);console.log('[âm thanh] vồ mồi: loài =',p.kind,'d.kind =',p.d.kind);SFX.voice(p.kind,panOf(c.o.g.position));p.d.roar=.8;ask(p,makeQ('v',p),ok=>{if(ok){feed(p,has(p,'claws')?40:30,10);BUF.drop(p,c.o.g.position);world('prey',i,p.i)}else{world('scare',i,p.i);toast('Con mồi chạy mất rồi!',p.i)}})}
  else if(c.type==='berry'){const i=bushes.indexOf(c.o);ask(p,CHM.bushQ?CHM.bushQ(p):CHM.pick&&CHM.pick.q?CHM.pick.q(p):makeQ('g',p),ok=>{if(ok&&c.o.has){feed(p,(has(p,'bag')?30:20)+(has(p,'basket')?10:0),10);world('berry',i,p.i)}})}
  else if(c.type==='mam'){mamAsk(p)}
  else if(c.type==='herd'){const hd=c.o;ask(p,makeQ('v',p),ok=>{hd.cd=ok?90:8;if(!ok){toast('Đàn khủng long chưa hiểu. Thử lại sau nhé!',p.i);return}hd.m.forEach(d=>d.roar=.8);SFX.roar(panOf(c.pos));p.stars+=15;floatText(c.pos,'+15 sao','#ffd23f',p.i);toast(p.name+' kết bạn với đàn khủng long!',p.i)})}
  else if(c.type==='fstar'){const s=FST.s;ask(p,makeQ('v',p),ok=>{if(!ok){toast('Sao vẫn còn đó. Thử lại nhé!',p.i);return}world('fstar',s,p.i)})}
  else if(c.type==='egift'){const i=EGIFT.indexOf(c.o);ask(p,evQ(p),ok=>{if(!ok){toast('Chưa đúng. Thử lại nhé!',p.i);return}if(c.o.on){world('egift',i,p.i);p.stars+=10;dailyHit(p,'gift');
      const n=evCount(p)+1;LS.set('dinoEv:'+EVENT+':'+p.code,n);floatText(c.o.g.position,'+10 sao','#ffd23f',p.i);
      if(n>=8&&!has(p,EVN.item))award(p,EVN.item,'Nhặt đủ 8 '+EVN.gift+'!');else if(n<8)toast(EVN.ic+' '+p.name+' nhặt '+EVN.gift+' '+n+'/8',p.i)}})}
  else if(c.type==='chest'){const i=chests.indexOf(c.o);ask(p,mkQ2(p),ok=>{if(!ok){toast('Rương vẫn khóa. Thử lại nhé!',p.i);return}if(c.o.on){giveItem(p,c.o.g.position);world('chest',i,p.i)}})}
  else if(c.type==='water'){if(p.cd>0){toast(p.name+' vừa uống xong, chờ '+Math.ceil(p.cd)+' giây nữa',p.i);return}
    const w=c.pos;ask(p,makeQ('r',p),ok=>{p.cd=15;if(ok){p.d.chomp=.9;SFX.gulp(panOf(w));SFX.voice(p.kind,panOf(w),.5,.6);SFX.splash(panOf(w));FX.splash(w.x,w.y,w.z);ripple(w.x,w.z,1.4);setTimeout(()=>ripple(w.x,w.z,1),300);feed(p,15,15)}})}
  else if(c.type==='egg'){if(p.food<50){toast('Cần no từ 50 trở lên mới ấp được trứng. Đi kiếm ăn trước nhé!',p.i);return}
    const ni=c.o.n;askSpeak(p,ok=>{if(!ok||!eggs.some(e=>!e.done))return;p.stars+=25;p.food-=15;floatText(p.d.g.position,'+25 sao',p.hex,p.i);world('egg',ni,p.i)})}
  else if(c.type==='big'){
    if(NET.role&&others()){const near=P.filter(o=>!o.off&&o.i!==p.i&&dist(o.d.g.position,big.g.position)<7.5).sort((x,y)=>x.busy-y.busy)[0];
      if(!near){roar(p);toast('Con mồi lớn quá! Gọi một bạn khác tới cùng săn.',p.i);return}
      if(near.busy){toast(near.name+' đang trả lời câu khác, chờ bạn ấy nhé!',p.i);return}coopStart(near);return}
    const alone=solo||!!NET.role,q=alone?p:P[1-p.i];
    if(!alone&&dist(q.d.g.position,big.g.position)>7.5){roar(p);toast('Con mồi lớn quá! Gọi Khủng long '+q.name+' tới cùng săn.',p.i);return}
    if(!alone&&q.busy){toast('Khủng long '+q.name+' đang trả lời câu khác, chờ bạn ấy nhé!',p.i);return}
    const fin=(a,b)=>{if(a&&b){feed(p,50,20);BUF.drop(p,big.g.position,1);if(q!==p){feed(q,50,20);BUF.drop(q,big.g.position,1)}}world(a&&b?'bigwin':'bigfail',q.i,p.i)};
    if(alone)ask(p,mkQ2(p),a=>ask(q,mkQ2(q),b=>fin(a,b)));
    else{let ra=null,rb=null;const chk=()=>{if(ra!==null&&rb!==null)fin(ra,rb)};ask(p,mkQ2(p),a=>{ra=a;chk()});ask(q,mkQ2(q),b=>{rb=b;chk()})}}}
function hatchWorld(e,p,quiet){e.done=true;e.m.visible=false;const q=e.m.position;if(!quiet){SFX.crack();FX.hatch(q.x,q.y,q.z)}
  const col=p.col??p.i,d=v2Baby(makeDino(...COLS[col],null,p.kind));d.g.position.set(q.x,hAt(q.x,q.z),q.z);d.g.scale.setScalar(.35);scene.add(d.g);d.roar=.8;setTimeout(()=>SFX.roar(panOf(q),true),400);
  babies.push({d,par:p,pname:p.name,pc:p.code||'',kind:p.kind,col,s:.35,egg:e,fresh:!quiet/* nở trong lượt chơi này: gửi về Tổ theo từng bé, không theo số đếm (đảo chung online giữ bé nhiều ngày rồi có thể đặt lại) */});if(!quiet)toast('Trứng nở rồi! Bé khủng long theo '+p.name+'. Trả lời đúng để bé lớn.')}

/* ================= Chơi online: 1 phòng chung, tối đa 10 người (WebRTC qua PeerJS) ================= */
/* Chúa đảo = máy đang giữ phòng. Chúa đảo thoát -> người có số ghế nhỏ nhất còn lại lên thay.
   Ảnh chụp đảo được gửi lên Cloudflare (Worker + Durable Object) để chúa đảo mới tải về khi cần. */
/* Hai cách kết nối: 'cf' = qua Internet, mọi máy nối WebSocket tới Durable Object của đảo trên Cloudflare (mặc định, chạy được cả 4G, wifi trường);
   'lan' = cùng một mạng wifi, các máy nói chuyện thẳng với nhau bằng WebRTC (PeerJS chỉ dùng để bắt tay lúc đầu). */
let NETMODE='cf';try{if(localStorage.getItem('dinoNet')==='lan')NETMODE='lan'}catch(e){}
const SIG=(()=>{try{return sessionStorage.getItem('dinoSig')||'wss://sync.tway.dev'}catch(e){return'wss://sync.tway.dev'}})();
const MAXP=10,ROOM_BASE='kidstway-dinoisland-v2'+(DAO?'-p-'+DAO.code:CH>1?'-c'+CH:''),/* đảo chung: mỗi chương một đảo, bé tự chọn chương đã mở */ROOM=ROOM_BASE+(NETMODE==='lan'?'-lan':''),SYNC_URL='https://sync.tway.dev/island/'+ROOM_BASE;
/* Nhật ký vào đảo (gửi kèm log lên Sentry): mỗi bước một mục "<giây>:<việc>", ví dụ "0.4:host-open 0.5:taken 1.1:join-open 8.1:noack".
   Mã: host/join = mở kết nối giữ đảo / làm khách; open/close<mã đóng>/to = mở được, đóng (mã WebSocket), quá giờ; noack = chúa đảo không trả lời; h/v = trang ẩn/hiện. */
const NT={t0:0,on:false,n:0,tr:[]};
function ntr(x){if(!NT.on)return;NT.tr.push(((Date.now()-NT.t0)/1000).toFixed(1)+':'+x);while(NT.tr.join(' ').length>190)NT.tr.shift()}
const ntA=a=>Object.assign({ms:Date.now()-NT.t0,tries:NT.n,trail:NT.tr.join(' '),online:navigator.onLine,hidden:document.hidden,net:(navigator.connection&&navigator.connection.effectiveType)||''},a||{});
document.addEventListener('visibilitychange',()=>ntr(document.hidden?'h':'v'));
/* CFPeer: giả lập đúng phần API PeerJS game đang dùng (open/connection/error, connect, send, close, destroy) nhưng đi qua WebSocket tới Durable Object. */
class CFPeer{
  constructor(id){this.id=id||('g'+Math.random().toString(36).slice(2,10));this.h={};this.conns=new Map();this.dead=false;this.opened=false;
    this.c0=Date.now();this.tag=id===ROOM?'host':'join';
    let ws;try{ws=new WebSocket(SIG+'/ws/'+ROOM+'?id='+encodeURIComponent(this.id))}catch(e){setTimeout(()=>this.emit('error',{type:'network',message:e.message}));return}this.ws=ws;
    ws.onmessage=e=>{let o;try{o=JSON.parse(e.data)}catch(x){return}this.rx(o)};
    /* Máy chủ không trả lời (mạng 4G yếu, Safari treo kết nối): sau 12 giây coi như hỏng, không để màn chờ đứng mãi */
    this.cto=setTimeout(()=>{if(this.opened||this.dead)return;this.tmo=true;try{ws.close()}catch(e){}ws.onclose({code:0,reason:'timeout',wasClean:false})},12000);
    ws.onclose=ev=>{clearTimeout(this.cto);clearInterval(this.hb);const was=this.opened;this.conns.forEach(c=>c._close());this.conns.clear();if(this.dead)return;this.dead=true;
      const why=this.taken?'unavailable-id':this.full?'server-error':this.tmo?'timeout':'network',code=ev&&ev.code||0;
      if(!this.taken&&window.__metric)__metric('counter',was?'online.disconnect':'online.connect_failed',1,'',{why,as:this.tag});
      ntr(this.tag+(this.tmo?'-to':this.taken?'-taken'+(this.age!=null?Math.round(this.age/1000):''):'-close'+code));
      /* Đảo đã có chủ (taken) là đường đi bình thường của khách: không ghi lỗi */
      if(!this.taken&&window.__log)__log(was?'warn':'error',was?'online: mất kết nối tới đảo':'online: không vào được đảo ('+why+')',ntA({why,code,reason:String(ev&&ev.reason||''),as:this.tag,secs:this.t0?Math.round((Date.now()-this.t0)/1000):0,wait:Date.now()-this.c0}));
      if(!was)this.emit('error',{type:why});else this.emit('disconnected')};
    ws.onerror=()=>{}}
  on(ev,fn){(this.h[ev]||(this.h[ev]=[])).push(fn);return this}
  emit(ev,a){(this.h[ev]||[]).forEach(f=>{try{f(a)}catch(e){console.error(e)}})}
  tx(o){try{this.ws&&this.ws.readyState===1&&this.ws.send(JSON.stringify(o))}catch(e){}}
  rx(o){if(o.op==='open'){clearTimeout(this.cto);this.opened=true;this.t0=Date.now();window.__metric&&__metric('distribution','online.connect',this.t0-this.c0,'millisecond',{as:this.tag});ntr(this.tag+'-open'+(this.t0-this.c0));this.hb=setInterval(()=>{try{this.ws.readyState===1&&this.ws.send('{"op":"ping"}')}catch(e){}},6000);this.emit('open',this.id)}
    else if(o.op==='taken'){this.taken=true;this.age=o.age}else if(o.op==='roomfull')this.full=true;
    else if(o.op==='conn'){const c=new CFConn(this,o.from,o.cid,o.meta);this.conns.set(o.cid,c);this.emit('connection',c);this.tx({op:'ack',to:o.from,cid:o.cid});setTimeout(()=>c._open())}
    else if(o.op==='ack'){const c=this.conns.get(o.cid);if(c)c._open()}
    else if(o.op==='nopeer'){ntr('nopeer');const c=this.conns.get(o.cid);if(c){this.conns.delete(o.cid);c.open=false}this.emit('error',{type:'peer-unavailable'})}
    else if(o.op==='d'){const c=this.conns.get(o.cid);if(c&&c.open)c.emit('data',o.m)}
    else if(o.op==='x'){const c=this.conns.get(o.cid);if(c){this.conns.delete(o.cid);c._close()}}
    else if(o.op==='gone'){this.conns.forEach((c,k)=>{if(c.peer===o.id){this.conns.delete(k);c._close()}})}}
  connect(to,opt){const cid=Math.random().toString(36).slice(2,10),c=new CFConn(this,to,cid,opt&&opt.metadata);this.conns.set(cid,c);this.tx({op:'conn',to,cid,meta:c.metadata});return c}
  destroy(){if(this.dead)return;this.dead=true;clearTimeout(this.cto);clearInterval(this.hb);this.conns.forEach(c=>c._close());this.conns.clear();try{this.ws&&this.ws.close()}catch(e){}}}
class CFConn{
  constructor(pr,peer,cid,meta){this.pr=pr;this.peer=peer;this.cid=cid;this.metadata=meta;this.open=false;this.h={}}
  on(ev,fn){(this.h[ev]||(this.h[ev]=[])).push(fn);return this}
  emit(ev,a){(this.h[ev]||[]).forEach(f=>{try{f(a)}catch(e){console.error(e)}})}
  _open(){if(this.open||this.closed)return;this.open=true;this.emit('open')}
  _close(){if(this.closed)return;this.closed=true;this.open=false;this.emit('close')}
  send(m){if(this.open)this.pr.tx({op:'d',to:this.peer,cid:this.cid,m})}
  close(){if(this.closed)return;this.pr.tx({op:'x',to:this.peer,cid:this.cid});this.pr.conns.delete(this.cid);this._close()}}
/* Rời trang (chuyển chương, đóng tab): đóng kết nối ngay để máy chủ nhường tên đảo */
addEventListener('pagehide',()=>{try{NET.peer&&NET.peer.destroy()}catch(e){}});
const mkPeer=id=>NETMODE==='lan'?(id?new Peer(id,{debug:0,config:{iceServers:[]}}):new Peer({debug:0,config:{iceServers:[]}})):new CFPeer(id);
const others=()=>NET.role==='host'?NET.conns.size>0:!!(NET.conn&&NET.conn.open);
function bcast(m,except){NET.conns.forEach((c,s)=>{if(s!==except)try{c.open&&c.send(m)}catch(e){}})}
const send=m=>{if(NET.role==='guest'){try{NET.conn&&NET.conn.open&&NET.conn.send(m)}catch(e){}}else if(NET.role==='host')bcast(m)};
function deliver(slot,m){if(slot===NET.me)onNet(m,NET.me);else{const c=NET.conns.get(slot);try{c&&c.open&&c.send(m)}catch(e){}}}
const isChief=p=>!!NET.role&&p&&p.i===NET.hostSlot;
function setChief(s){const old=NET.hostSlot;NET.hostSlot=s;[old,s].forEach(i=>{const p=P[i];if(p&&!p.off)setTag(p)})}
/* Con mồi lớn: 2 người đứng gần cùng trả lời, chúa đảo điều phối */
function coopStart(q){const a=NET.me,b=q.i;if(NET.role==='host')hostCoop(a,b);else send({t:'coopReq',a,b})}
function hostCoop(a,b){if(NET.coop&&Date.now()-NET.coop.t<60000)return;NET.coop={a,b,ra:null,rb:null,t:Date.now()};deliver(a,{t:'coopAsk'});deliver(b,{t:'coopAsk'})}
function coopAsk(){const p=P[NET.me];if(p.busy){coopAnswer(false);return}toast('Cùng săn con mồi lớn! Trả lời đúng nhé.');ask(p,mkQ2(p),ok=>coopAnswer(ok))}
function coopAnswer(ok){if(NET.role==='host')coopGot(NET.me,ok);else send({t:'coopAns',slot:NET.me,ok})}
function coopGot(slot,ok){const c=NET.coop;if(!c)return;if(slot===c.a)c.ra=ok;else if(slot===c.b)c.rb=ok;else return;if(c.ra===null||c.rb===null)return;
  NET.coop=null;const win=c.ra&&c.rb;deliver(c.a,{t:'coopRes',win});deliver(c.b,{t:'coopRes',win});world(win?'bigwin':'bigfail',c.b,c.a)}
function coopResult(win){if(win){feed(P[NET.me],50,20);BUF.drop(P[NET.me],big.g.position,1)}}
const r2=v=>Math.round(v*100)/100;
function meMsg(){const p=P[NET.me],g=p.d.g;return{pc:p.parcel||'',t:'me',from:NET.me,code:p.code,name:p.name,lv:p.lv,kind:p.kind,col:p.col,x:r2(g.position.x),z:r2(g.position.z),ry:r2(g.rotation.y),v:r2(Math.hypot(p.vx,p.vz)),food:Math.round(p.food),stars:p.stars,busy:p.busy?1:0,items:p.items,hid:p.hid||[],ir:p.ir||'',roar:p.roarN||0,...BUF.net(p)}}
function applyMe(m){const s=m.from;if(s==null||s===NET.me||s>=MAXP)return;if(NET.gone&&NET.gone.s===s&&m.code===NET.gone.code&&performance.now()-NET.gone.t<10000)return;const p=ensurePlayer(s),fresh=p.off,id=m.code||m.name||'';
  if(id&&p.who&&p.who!==id){p.items=[];p.hid=[];p.kind=null;p.restored=false;babies.forEach(b=>{if(b.par===p)b.par=null});setLook(p,m.kind||'rex',COLS[m.col]?m.col:p.col);p.tag=null}if(id)p.who=id;
  if(p.off){p.off=false;p.d.g.visible=true;p.d.g.position.set(m.x,hAt(m.x,m.z),m.z);p.roarN=m.roar||0}
  p.net=m;p.seen=performance.now();p.food=m.food;p.stars=m.stars;p.busy=!!m.busy;p.ir=m.ir||'';
  if(m.kind&&(m.kind!==p.kind||m.col!==p.col)&&setLook(p,m.kind,m.col))p.tag=null;
  {const re=hidSet(p,m.hid);(m.items||[]).forEach(id=>{if(!has(p,id)){p.items.push(id);if(!re&&worn(p,id))equip(p.d,id)}});if(re)redress(p)}
  if((m.roar||0)>(p.roarN||0)){p.roarN=m.roar;roarFx(p)}BUF.rx(p,m);
  if(CHM.peer)CHM.peer(p,m);
  if(m.name&&(m.name!==p.name||m.lv!==p.lv||!p.tag)){p.name=m.name;p.lv=LV[m.lv]?m.lv:p.lv;setTag(p)}
  if(m.code)p.code=m.code;if(m.name||m.code)adoptBabies(p);
  if(fresh&&NET.role==='host'&&m.name)restoreFor(p)}
function dropPlayer(s,quiet){const p=P[s];if(!p||p.off)return;p.off=true;p.d.g.visible=false;p.net=null;p.busy=false;const m=markers[s];if(m)m.g.visible=m.r.visible=false;if(!quiet)toast(p.name+' đã rời đảo.')}

/* ---------- Nói với bạn: câu tiếng Anh có sẵn, biểu cảm, tặng thức ăn, đi theo ---------- */
/* Chỉ gửi mã của nút (không có ô gõ chữ tự do). Thứ tự PH cố định: thêm câu mới thì thêm vào cuối. */
const PH=[['Hello!','Xin chào'],['Help me!','Giúp mình với'],['Follow me!','Đi theo mình'],['Over here!','Ở đây này'],['Good job!','Giỏi lắm'],['Thank you!','Cảm ơn'],
  ['Wait for me!','Đợi mình với'],["Let's go!",'Đi thôi'],['Yes!','Có'],['No, thanks.','Không, cảm ơn'],['Sorry!','Xin lỗi'],['Bye!','Tạm biệt'],
  ['Can you help me?','Bạn giúp mình được không?'],["Let's work together!",'Cùng làm nhé'],['Look at this!','Nhìn này'],['Well done!','Làm tốt lắm'],["I'm hungry!",'Mình đói rồi'],
  ["I've found something!",'Mình tìm thấy một thứ'],['Could you wait for me, please?','Bạn đợi mình được không?'],["Let's find the treasure together!",'Cùng tìm kho báu nhé'],['That was amazing!','Tuyệt quá'],["Don't worry, I'll help you.",'Đừng lo, mình giúp']];
const PHLV={starters:[0,1,2,3,4,5,6,7,8,9,10,11],movers:[0,12,2,3,15,5,6,13,14,16,10,11],flyers:[0,12,18,17,19,13,20,21,5,15,10,11]};
const EMO=[['wave','👋','Vẫy tay'],['jump','⬆️','Nhảy'],['clap','👏','Vỗ tay'],['hi5','✋','Đập tay']];
const SOC={last:0,fol:null,sent:{},got:{},star:{},mute:false,ask:null,hostT:{}};

const nearFriend=(p,r)=>{let best=null,bd=r||7;P.forEach(o=>{if(o===p||o.off||!o.name||!o.d.g.visible)return;const d=dist(p.d.g.position,o.d.g.position);if(d<bd){bd=d;best=o}});return best};
function bubble(p,txt){if(!p||p.off)return;if(p.bub){p.d.g.remove(p.bub.s);p.bub.s.material.map.dispose();p.bub.s.material.dispose()}
  const c=document.createElement('canvas');c.width=512;c.height=150;const g=c.getContext('2d');let fs=54;do{g.font='900 '+fs+'px "Nunito", system-ui, sans-serif';fs-=2}while(g.measureText(txt).width>450&&fs>26);
  const w=Math.min(500,g.measureText(txt).width+60),x=(512-w)/2;g.fillStyle='#fff';g.strokeStyle=p.hex||'#173a2a';g.lineWidth=8;g.beginPath();g.moveTo(x+36,8);g.arcTo(x+w-4,8,x+w-4,108,36);g.arcTo(x+w-4,108,x+4,108,36);
  g.lineTo(276,108);g.lineTo(256,142);g.lineTo(236,108);g.arcTo(x+4,108,x+4,8,36);g.arcTo(x+4,8,x+w,8,36);g.closePath();g.fill();g.stroke();
  g.fillStyle='#173a2a';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,256,60);const t=new THREE.CanvasTexture(c);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true,fog:false,toneMapped:false}));sp.scale.set(3.6,1.05,1);sp.renderOrder=21;sp.position.y=(p.d.tagY||4.6)+1.1+(isChief(p)?.3:0);p.d.g.add(sp);p.bub={s:sp,t:3.2}}
function emote(p,k){if(!p||p.off)return;if(p.emo&&p.emo.s0)p.d.b.scale.copy(p.emo.s0);p.emo={k,t:0};if(k!=='jump')p.d.wink=1.3;const g=p.d.g.position;if(k==='yay'){p.emo.s0=p.d.b.scale.clone();FX.sparkle(g.x,g.y+1.5,g.z)}else if(k==='clap'){FX.sparkle(g.x,g.y+2.5,g.z);if(p.i===NET.me)SFX.good()}else if(k==='hi5')FX.sparkle(g.x,g.y+3,g.z)}
function socSend(k,a,to){const now=performance.now();if(now-SOC.last<1500){toast('Đợi một chút rồi bấm tiếp nhé.');return false}SOC.last=now;
  const m={t:'so',from:NET.me,k,a,to};if(NET.role==='host')socRoute(m,NET.me);else send(m);return true}
function socRoute(m,src){/* chúa đảo chuyển tin: có 'to' thì gửi riêng, không thì gửi cả đảo */const now=performance.now();if(src!==NET.me&&m.k!=='hi5ok'&&m.k!=='fol'){if(now-(SOC.hostT[src]||0)<900)return;SOC.hostT[src]=now}
  if(m.to!=null){if(m.to===NET.me)socApply(m);else deliver(m.to,m);if(m.k==='hi5'||m.k==='phr'||m.k==='emo'){/* ai cũng thấy bong bóng, biểu cảm */bcast({...m,to:null,vis:1},src);if(src!==NET.me&&m.to!==NET.me)socApply({...m,vis:1})}}
  else{bcast(m,src);if(src!==NET.me)socApply(m)}}
function socNet(m,src){if(NET.role==='host'){m.from=src;socRoute(m,src)}else socApply(m)}
function socPing(){const b=$('#socB');if(!$('#socP').hidden)return;b.classList.remove('ping');void b.offsetWidth;b.classList.add('ping')}
function socApply(m){const p=P[m.from];if(!p||m.from===NET.me)return;const me=P[NET.me];
  if(m.k==='phr'){const ph=PH[m.a|0];if(!ph||SOC.mute)return;bubble(p,ph[0]);socPing();if(!me.busy&&dist(me.d.g.position,p.d.g.position)<22)say(ph[0])}
  else if(m.k==='emo'){const e=EMO[m.a|0];if(e)emote(p,e[0])}
  else if(m.k==='hi5'){emote(p,'hi5');if(m.vis)return;SOC.got[m.from]=performance.now();socPing();toast(p.name+' muốn đập tay! Bấm ✋ Đập tay để đáp lại.')}
  else if(m.k==='hi5ok'){if(m.vis)return;hi5Win(p)}
  else if(m.k==='give'){if(m.vis)return;me.food=Math.min(100,me.food+20);BUF.mood(me,'love');FX.sparkle(me.d.g.position.x,me.d.g.position.y+2,me.d.g.position.z);SFX.good();toast(p.name+' tặng bạn thức ăn! Nói "Thank you!" nhé.');socDraw()}
  else if(m.k==='fol'){if(m.vis)return;toast(p.name+' đang đi theo bạn.')}}
function hi5Win(o){const me=P[NET.me],k=o.code||o.name,now=Date.now();if(now-(SOC.star[k]||0)<60000){toast('Đập tay với '+o.name+'!');return}SOC.star[k]=now;me.stars+=1;SFX.good();BUF.mood(me,'love');
  const g=me.d.g.position;FX.sparkle(g.x,g.y+3,g.z);toast('Đập tay với '+o.name+'! +1 sao')}
function socPhrase(i){const me=P[NET.me];if(!socSend('phr',i))return;bubble(me,PH[i][0]);say(PH[i][0]);socOpen(false)}
function socSend2(k,a,to){/* tin xác nhận đi kèm, không tính giới hạn bấm */const m={t:'so',from:NET.me,k,a,to};if(NET.role==='host')socRoute(m,NET.me);else send(m)}
/* Hành động với một bạn: đứng xa thì tự đi tới gần rồi làm */
function socNear(o,k){const me=P[NET.me];if(dist(me.d.g.position,o.d.g.position)<=5)return true;SOC.pend={k,i:o.i,t:performance.now()};SOC.fol=o.i;toast('Đang đi tới '+o.name+'…');socOpen(false);return false}
function hi5Do(o){const me=P[NET.me];if(!socSend('hi5',0,o.i))return;emote(me,'hi5');SOC.sent[o.i]=performance.now();if(performance.now()-(SOC.got[o.i]||0)<5000){SOC.got[o.i]=0;hi5Win(o);socSend2('hi5ok',0,o.i)}else toast('Chờ '+o.name+' đập tay lại…')}
function giveDo(o){const me=P[NET.me];if(me.food<30){toast('Bạn cần trên 30 no mới tặng được.');return}if(!socSend('give',0,o.i))return;me.food-=20;const g=o.d.g.position;FX.sparkle(g.x,g.y+2,g.z);toast('Bạn đã tặng '+o.name+' thức ăn. Thật tốt bụng!');me.gave=(me.gave||0)+1}
function socAct(k){const me=P[NET.me],o=SOC.tgt!=null?P[SOC.tgt]:null;
  if(k==='wave'||k==='jump'||k==='clap'){const i=EMO.findIndex(x=>x[0]===k);if(!socSend('emo',i))return;emote(me,k);socOpen(false);return}
  const t=o||nearFriend(me,9);if(!t){toast('Chạm vào một bạn trên đảo để chọn bạn ấy nhé.');return}
  if(k==='fol'){if(SOC.fol===t.i&&!SOC.pend){folStop(true);socOpen(false);return}SOC.pend=null;SOC.fol=t.i;socSend2('fol',0,t.i);toast('Đang đi theo '+t.name+'. Chạm cần điều khiển để tự đi.');socOpen(false);return}
  if(k==='give'&&me.food<30){toast('Bạn cần trên 30 no mới tặng được.');return}
  if(!socNear(t,k))return;socOpen(false);if(k==='hi5')hi5Do(t);else if(k==='give')giveDo(t)}
function socPendTick(){const pd=SOC.pend;if(!pd)return;const me=P[NET.me],o=P[pd.i];if(!o||o.off||performance.now()-pd.t>15000||SOC.fol!==pd.i){SOC.pend=null;return}
  if(dist(me.d.g.position,o.d.g.position)<=5){SOC.pend=null;folStop();if(pd.k==='hi5')hi5Do(o);else if(pd.k==='give')giveDo(o)}}
function folStop(byUser){if(SOC.fol==null)return;SOC.fol=null;SOC.pend=null;if(byUser)toast('Bạn tự đi rồi.')}
function folStep(p){const o=P[SOC.fol];if(!o||o.off||!o.d.g.visible){folStop();return null}const a=o.d.g.position,b=p.d.g.position,dx=a.x-b.x,dz=a.z-b.z,d=Math.hypot(dx,dz);
  if(d>60){folStop();toast('Bạn ấy đi xa quá rồi.');return null}return d>3.6?[dx/d,dz/d]:[0,0]}
const SACT=[['wave','👋','Vẫy tay'],['jump','⬆️','Nhảy'],['clap','👏','Vỗ tay'],['hi5','✋','Đập tay'],['give','🍖','Tặng ăn'],['fol','👣','Đi theo']];
function socDraw(){const me=P[NET.me];if(!me)return;let o=SOC.tgt!=null?P[SOC.tgt]:null;if(o&&(o.off||!o.name)){SOC.tgt=null;o=null}
  /* Một bảng duy nhất: hàng hành động (biểu tượng tròn) + lưới câu nói 2 cột */
  $('#socBk').hidden=true;$('#socT').textContent=o?'Với '+o.name:'Với cả đảo';const B=$('#socBody');B.innerHTML='';B.className='s-one';
  const ac=document.createElement('div');ac.className='sActs';SACT.forEach(([k,ic,n])=>{const b=document.createElement('button');b.className='sA';const lb=k==='fol'&&SOC.fol!=null&&!SOC.pend?'Thôi theo':n;b.innerHTML='<span>'+ic+'</span><small></small>';b.lastChild.textContent=lb;b.setAttribute('aria-label',lb);b.onclick=()=>socAct(k);ac.appendChild(b)});
  const ph=document.createElement('div');ph.className='sPhs';[0,1,6,7,2,14,5,15].forEach((i,j)=>{const b=document.createElement('button');b.className='sP';b.innerHTML='<b></b><small></small>';b.firstChild.textContent=PH[i][0];b.lastChild.textContent=PH[i][1];b.onclick=()=>socPhrase(i);ph.appendChild(b)});
  B.append(ac,ph)}
function socOpenFor(i,tab){if(!NET.role)return;SOC.tgt=i==null||i===NET.me?null:i;SOC.tab=tab||'menu';socOpen(true)}
function socOpen(on){const el=$('#socP');if(on&&!NET.role)return;if(on){const r=$('#socB').getBoundingClientRect();if(r.width){el.style.bottom=(innerHeight-r.top+8)+'px';el.style.right=Math.max(8,innerWidth-r.right)+'px'}}else{SOC.tab='menu'}if(on){$('#socB').classList.remove('new','ping');try{localStorage.setItem('dinoSocSeen','1')}catch(e){}}el.hidden=!on;$('#socB').classList.toggle('on',!!on);$('#socB').setAttribute('aria-expanded',on?'true':'false');if(on){socDraw();SFX.click()}}
$('#socB').onclick=()=>{menuOpen&&menuOpen(false);if($('#socP').hidden)socOpenFor(null);else socOpen(false)};$('#socX').onclick=()=>socOpen(false);$('#socBk').onclick=()=>{SOC.tab='menu';socDraw();SFX.click()};
addEventListener('pointerdown',e=>{if(!$('#socP').hidden&&!e.target.closest('#socP')&&!e.target.closest('#socB')&&e.target!==R.domElement)socOpen(false)});
/* Bảng thay đồ: bấm từng món để mặc hoặc cất; mỗi chỗ (mũ, kính, giày, lưng) một món */
const WARD={who:0,sv:0};
function wardPl(){if(NET.role)return P[NET.me];const p=P[WARD.who];return p&&!p.off?p:P[0]}
function wardDraw(){const p=wardPl(),W=$('#wardWho'),B=$('#wardBody');W.innerHTML='';
  if(!NET.role&&!solo)P.slice(0,2).forEach((q,i)=>{if(q.off)return;const b=document.createElement('button');b.textContent=q.name||(i?'Cam':'Xanh');b.className=p===q?'on':'';b.onclick=()=>{WARD.who=i;wardDraw();SFX.click()};W.appendChild(b)});
  B.innerHTML='';const mine=[...new Set(p?p.items:[])].filter(id=>!NOWEAR.includes(id)&&ITEMS.some(it=>it.id===id));
  if(!mine.length){const e=document.createElement('p');e.className='wEmpty';e.textContent='Chưa có đồ nào. Mở rương báu hoặc xong chương để nhận đồ nhé!';B.appendChild(e);return}
  [...Object.keys(SLOT),'other'].forEach(k=>{const L=mine.filter(id=>slotOf(id)===k);if(!L.length)return;const w=document.createElement('div');w.className='wS';B.appendChild(w);const h=document.createElement('h4');h.textContent=SLOTN[k];w.appendChild(h);
    const g=document.createElement('div');g.className='wG';w.appendChild(g);
    L.forEach(id=>{const it=ITEMS.find(x=>x.id===id),b=document.createElement('button'),on=worn(p,id);b.dataset.id=id;b.setAttribute('aria-pressed',on?'true':'false');b.title=it.fx;
      const ic=document.createElement('span');ic.textContent=WIC[id]||'🎁';b.appendChild(ic);b.appendChild(document.createTextNode(it.n));
      b.onclick=()=>{const p2=wardPl();wearSet(p2,id,!worn(p2,id));SFX.click();const g2=p2.d.g.position;FX.dust&&FX.dust(g2.x,g2.y,g2.z,4);wardDraw();clearTimeout(WARD.sv);WARD.sv=setTimeout(()=>saveAll(true),1500);
        if(NET.role)try{send(meMsg())}catch(e){}};g.appendChild(b)})})}
function wardOpen(on){const el=$('#wardP');if(on){menuOpen&&menuOpen(false);if(!$('#socP').hidden)socOpen(false);const r=$('#ward').getBoundingClientRect();if(r.width&&innerWidth>520&&!matchMedia('(max-height:520px) and (orientation:landscape)').matches){el.style.bottom=(innerHeight-r.top+8)+'px';el.style.right=Math.max(8,innerWidth-r.right)+'px'}wardDraw()}
  el.hidden=!on;$('#ward').classList.toggle('on',!!on);$('#ward').setAttribute('aria-expanded',on?'true':'false');if(on)SFX.click()}
$('#ward').onclick=e=>{e.stopPropagation();wardOpen($('#wardP').hidden)};$('#wardX').onclick=()=>wardOpen(false);
['#bag0','#bag1'].forEach((q,i)=>{const el=$(q);if(el){el.style.cursor='pointer';el.onclick=()=>{WARD.who=NET.role?0:i;wardOpen(true)}}});
addEventListener('pointerdown',e=>{if(!$('#wardP').hidden&&!e.target.closest('#wardP')&&!e.target.closest('#ward')&&!e.target.closest('.bag')&&e.target!==R.domElement)wardOpen(false)});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#wardP').hidden){wardOpen(false);return}if(e.code==='KeyC'&&!e.repeat&&!paused&&started&&!(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName))&&!isOpen(PN[0]))wardOpen($('#wardP').hidden)});
let socRole=null,socFrT=0,socNearT=0;try{if(localStorage.getItem('dinoSocSeen')==='1')$('#socB').classList.remove('new')}catch(e){}
function socTick(dt){const r=!!NET.role;if(r!==socRole){socRole=r;$('#socB').hidden=!r;if(!r)socOpen(false)}
  if(r)socPendTick();
  if(r&&(socNearT+=dt)>.5){socNearT=0;const me=P&&P[NET.me];$('#socB').classList.toggle('near',!!(me&&$('#socP').hidden&&nearFriend(me,9)))}
  if(!P)return;for(const p of P){if(!p)continue;if(p.bub){p.bub.t-=dt;if(p.bub.t<=0||p.off){p.d.g.remove(p.bub.s);p.bub.s.material.map.dispose();p.bub.s.material.dispose();p.bub=null}}
    const e=p.emo;if(!e)continue;e.t+=dt;const g=p.d.g;
    if(e.k==='jump'){g.position.y+=Math.max(0,Math.sin(Math.min(1,e.t/.9)*Math.PI*2))*1.1}
    else if(e.k==='yay'){const t=Math.min(1,e.t/.8),a=.18,b=.8,s0=e.s0;
      /* nhún xuống lấy đà -> giãn cao khi bay -> nhún khi đáp (squash & stretch), rồi về dáng cũ */
      const st=t<a?-.2*Math.sin(t/a*Math.PI):t<b?.13*Math.sin((t-a)/(b-a)*Math.PI):-.16*Math.sin((t-b)/(1-b)*Math.PI);
      if(t>a&&t<b)g.position.y+=Math.sin((t-a)/(b-a)*Math.PI)*1.25;
      if(s0)p.d.b.scale.set(s0.x*(1-st*.5),s0.y*(1+st),s0.z*(1-st*.5));
      if(!e.land&&t>=b){e.land=1;const q=g.position;FX.sparkle(q.x,q.y+.6,q.z)}}
    else if(e.k==='wave'){g.rotation.z=Math.sin(e.t*14)*.16*(1-e.t/1.2)}
    else if(e.k==='clap'||e.k==='hi5'){g.position.y+=Math.abs(Math.sin(e.t*12))*.35*(1-e.t/1.2)}
    if(e.t>1.2){g.rotation.z=0;if(e.s0)p.d.b.scale.copy(e.s0);p.emo=null}}}

/* ---------- Đồng bộ ảnh chụp đảo với Cloudflare ---------- */
NET.store=new Map();
function snapshot(){P.filter(p=>!p.off&&p.name).forEach(p=>NET.store.set(p.code||p.name,{code:p.code,name:p.name,lv:p.lv,kind:p.kind,col:p.col,stars:p.stars,items:p.items.slice(),hid:(p.hid||[]).slice(),food:Math.round(p.food),ir:p.ir||''}));
  return{v:1,ep:window.DINO_EPOCH||'',t:Date.now(),ch:CH,sh:shells,dr:[DR.r,DR.h],pl:chPl(),cx:chSnap(),fl:FLG.slice(),chief:(P[NET.hostSlot]||{}).name||'',eggs:eggs.map(e=>e.done?1:0),babies:babies.map(b=>({pn:b.pname||(b.par&&b.par.name)||'',pc:b.pc||'',kind:b.kind||(b.par&&b.par.kind),col:b.col??(b.par&&b.par.col),s:r2(b.s)})),
    bush:bushes.map(b=>b.has?1:0),chest:chests.map(c=>[r2(c.g.position.x),r2(c.g.position.z),c.on?1:0]),big:[r2(big.g.position.x),r2(big.g.position.z)],
    players:[...NET.store.values()].slice(-60)}}
/* Chỉ gửi ảnh chụp đảo khi tiến độ thật sự thay đổi (bỏ qua vị trí con mồi, bụi cây, rương) để tiết kiệm lượt ghi */
let snapSig='',snapLast=0,snapW=0,snapCh=0;
/* Bản sao đảo trong máy của chúa đảo (un=1: chưa chắc đã lên máy chủ). Máy chủ chỉ nhận 1 lần ghi mỗi 10 giây và cú ghi lúc rời trang
   có thể không tới (mất mạng, 429): lần sau giữ lại đảo này mà ảnh chụp trên máy chủ cũ hơn bản sao thì dùng bản sao, để việc vừa làm không mất */
const ISL_K='dinoIsl:'+ROOM_BASE;
function islKeep(s){if(NET.role==='host')LS.set(ISL_K,Object.assign({},s,{un:1}))}
function islPick(s){const L=LS.get(ISL_K);if(!L||!L.un||L.v!==1||L.ep!==(window.DINO_EPOCH||'')||(L.ch||1)!==CH)return s;return !s||(L.t||0)>(s.t||0)?L:s}
const snapSigOf=s=>JSON.stringify([s.ch,s.sh,s.dr,s.pl,s.cx,s.fl,s.eggs,s.babies,s.chief,s.players.map(p=>[p.code,p.name,p.lv,p.kind,p.col,p.stars,p.items])]);
async function pushSnap(final){if(NET.role!=='host')return;const s=snapshot(),sig=snapSigOf(s);
  if(sig===snapSig)return;if(sig!==pushSnap.kept||final){pushSnap.kept=sig;islKeep(s)}/* máy chủ chỉ nhận 1 lần ghi mỗi 10 giây: chờ đủ rồi gửi bản mới nhất */
  const w=10500-(Date.now()-snapLast);if(w>0&&!final&&s.ch===snapCh){if(!snapW)snapW=setTimeout(()=>{snapW=0;pushSnap()},w);return}
  snapSig=sig;snapLast=Date.now();snapCh=s.ch;try{const r=await fetch(SYNC_URL,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(s),keepalive:!!final});if(r.status===429)snapSig='';else if(r.ok){const L=LS.get(ISL_K);if(L&&L.t===s.t){L.un=0;LS.set(ISL_K,L)}}}catch(e){}}
async function pullSnap(){try{const r=await fetchT(SYNC_URL,{cache:'no-store'});if(!r.ok)return null;const s=await r.json();return s&&s.v===1?s:null}catch(e){return null}}
function applySnap(s,full){if(!s)return;if((s.ch||1)!==CH)full=false;if(full&&s.sh>shells){shells=s.sh;castleUpd()}if(full){chApply(s);flagsSet(s.fl);drSet(s.dr)}(s.players||[]).forEach(x=>{const k=x&&(x.code||x.name);if(k&&!NET.store.has(k))NET.store.set(k,x)});if(!full)return;
  (s.bush||[]).forEach((h,i)=>{const b=bushes[i];if(b){b.has=!!h;b.br.visible=!!h;if(!h)b.t=10}});
  (s.chest||[]).forEach(([x,z,on],i)=>{const c=chests[i];if(!c)return;c.g.position.set(x,hAt(x,z),z);c.on=!!on;c.g.visible=!!on;c.lid.rotation.x=0;if(!on)c.t=15});
  if(s.big)big.g.position.set(s.big[0],hAt(s.big[0],s.big[1]),s.big[1]);
  // Bé lưu trước bản sửa 11/12/2026 không có trường pc và bị ghi sai loài/màu (theo người đang dắt): bỏ đi, trứng còn nguyên để nở lại
  if(!babies.length)(s.babies||[]).filter(b=>b&&'pc' in b).forEach(b=>{const e=eggs.find(z=>!z.done);if(!e)return;e.done=true;e.m.visible=false;const q=e.m.position;
    const d=v2Baby(makeDino(...COLS[COLS[b.col]?b.col:0],null,b.kind));d.g.position.set(q.x,hAt(q.x,q.z),q.z);d.g.scale.setScalar(b.s||.35);scene.add(d.g);
    const bb={d,par:null,pname:b.pn||'',pc:b.pc||'',kind:b.kind,col:COLS[b.col]?b.col:0,s:b.s||.35,egg:e};bb.par=P.find(p=>!p.off&&isMom(bb,p))||null;babies.push(bb)})}
/* Bé khủng long chỉ theo đúng mẹ: so mã của bé chủ (tên trùng nhau rất hay gặp), không có mã mới so tên.
   Mẹ chưa vào đảo thì bé đứng chờ ở tổ, không đi theo người khác. Một chỗ (slot) đổi sang bé khác thì bé của người cũ rời ra. */
function isMom(b,p){return !!p&&(b.pc?p.code===b.pc:!!b.pname&&p.name===b.pname)}
function adoptBabies(p){babies.forEach(b=>{if(b.par===p&&!isMom(b,p))b.par=null;else if(b.par!==p&&isMom(b,p))b.par=p})}
function restoreFor(p){const x=NET.store.get(p.code)||(!p.code&&NET.store.get(p.name));if(!x||p.restored)return;p.restored=true;if(p.i===NET.me)applyRestore(x);else deliver(p.i,{t:'restore',stars:x.stars,items:x.items,hid:x.hid,food:x.food})}
function applyRestore(x){const p=P[NET.me];if(!x||p.restoredSelf)return;p.restoredSelf=true;if((x.stars||0)>p.stars)p.stars=x.stars;if(x.food)p.food=Math.max(p.food,x.food);
  {const re=hidSet(p,x.hid);(x.items||[]).forEach(id=>{if(ITEMS.some(it=>it.id===id)&&!has(p,id)){p.items.push(id);if(!re&&worn(p,id))equip(p.d,id)}});if(re)redress(p)}bagHud(p);if(x.stars||(x.items||[]).length)toast('Chào mừng '+p.name+' quay lại! Sao và túi đồ đã được khôi phục.')}
/* rời trang: chúa đảo luôn gửi ảnh chụp cuối, kể cả khi chơi một mình trên đảo (trước đây chỉ gửi khi có bạn khác nên việc vừa làm bị mất) */
addEventListener('pagehide',()=>{if(NET.role==='host')pushSnap(true)});

function onNet(m,src){if(!m||!m.t)return;const h=NET.role==='host';
  if(m.t==='full'){netFail('Đảo đã đủ '+(m.max||10)+' người. Bạn chọn chơi 1 người hoặc thử lại sau nhé.');try{NET.peer.destroy()}catch(e){}NET.conn=null}
  else if(m.t==='hello'&&!h){if((m.ch||1)!==CH){if(URLCH||!DAO||!hop()){chMismatch(m.ch||1);return}saveAll(true);try{NET.peer.destroy()}catch(e){}gotoCh(m.ch||1,{m:'on'});return}if(m.sh>shells){shells=m.sh;castleUpd()}chApply(m);flagsSet(m.fl);drSet(m.dr);if(!NET.role){NET.me=m.you;goOnline('guest')}else if(m.you!==NET.me)moveSelf(m.you);
    setChief(m.hs??0);(m.players||[]).forEach(applyMe);
    (m.babies||[]).slice(babies.length).forEach(([pi,s,pc,pn,kind,col])=>{const e=eggs.find(z=>!z.done);if(!e)return;const own=pi>=0?ensurePlayer(pi):null;
      hatchWorld(e,own||{name:pn||'',code:pc||'',kind:kind||'rex',col:col||0,i:0},true);const bb=babies[babies.length-1];bb.s=s;if(pc!=null){bb.pc=pc;bb.pname=pn||bb.pname;if(kind)bb.kind=kind;bb.col=col??bb.col}if(!own)bb.par=null});
    NET.migrating=false}
  else if(m.t==='me'){if(h){m.from=src;bcast(m,src)}applyMe(m)}
  else if(m.t==='left'&&!h)dropPlayer(m.from);
  else if(m.t==='world'&&!h){NET.ws=m;NET.wsAt=performance.now();shSync(m.sh);chApply(m);flagsSet(m.fl);drSet(m.dr);if(m.hs!=null&&m.hs!==NET.hostSlot)setChief(m.hs)}
  else if(m.t==='claim'&&h){const x=worldApply(m.k,m.i,m.pi);bcast({t:'fx',k:m.k,i:m.i,pi:m.pi,x})}
  else if(m.t==='fx'&&!h){worldApply(m.k,m.i,m.pi,m.x);shSync(m.sh)}
  else if(m.t==='grow'&&h)babies.forEach(b=>b.s=Math.min(.8,b.s+.06));
  else if(m.t==='coopReq'&&h)hostCoop(m.a,m.b);
  else if(m.t==='coopAsk')coopAsk();
  else if(m.t==='coopAns'&&h)coopGot(m.slot,!!m.ok);
  else if(m.t==='coopRes')coopResult(!!m.win);
  else if(m.t==='ch'&&!h&&m.ch!==CH){saveAll(true);toast('Cả đảo sang chương mới!');setTimeout(()=>gotoCh(m.ch,{m:'on'}),900)}
  else if(m.t==='restore')applyRestore(m)
  else if(m.t==='so')socNet(m,src)}
let netT=0,worldT=0,snapT=8;
function netTick(dt){if(!NET.role)return;/* hẹn giờ gửi ảnh chụp theo giờ thật, không theo khung hình (máy chậm thì dt bị kẹp ở 0.05) */
  const nw=performance.now()/1000,rd=Math.min(5,Math.max(dt,nw-(netTick.w||nw)));netTick.w=nw;
  if(NET.role==='host'&&(snapT-=rd)<=0){snapT=30;pushSnap()}
  if(!others())return;
  if((netT-=dt)<=0){netT=.066;send(meMsg())}
  if(NET.role==='host'&&(worldT-=dt)<=0){worldT=.1;
    bcast({t:'world',hs:NET.me,sh:shells,pl:chPl(),cx:chSnap(),fl:FLG.slice(),dr:[DR.r,DR.h],prey:prey.map(r=>[r2(r.g.position.x),r2(r.g.position.z),r2(r.dir),r.alive?1:0]),bush:bushes.map(b=>b.has?1:0),
      chest:chests.map(c=>[r2(c.g.position.x),r2(c.g.position.z),c.on?1:0]),big:[r2(big.g.position.x),r2(big.g.position.z),r2(big.dir)],babies:babies.map(b=>r2(b.s))})}}
function remoteStep(p,dt){const n=p.net,g=p.d.g.position,m=markers[p.i];if(m)m.g.visible=m.r.visible=false;p.cand=null;
  if(!n){animDino(p.d,0,dt);moodFx(p,dt);return}const k=Math.min(1,dt*10);g.x+=(n.x-g.x)*k;g.z+=(n.z-g.z)*k;g.y=hAt(g.x,g.z);
  turn(p.d.g,n.ry,k);animDino(p.d,n.v,dt,(i,kk)=>stepFx(p.d,i,kk));moodFx(p,dt)}
function guestWorld(dt){const w=NET.ws;if(!w)return;const k=Math.min(1,dt*8);
  w.prey.forEach(([x,z,d,a],i)=>{const r=prey[i];if(!r)return;r.dir=d;if(!a){r.alive=false;r.g.visible=false;return}const g=r.g.position;
    if(!r.alive){g.set(x,hAt(x,z),z);r.alive=true;r.g.visible=true}const ox=g.x,oz=g.z;g.x+=(x-g.x)*k;g.z+=(z-g.z)*k;g.y=hAt(g.x,g.z);turn(r.g,d,k);
    const sp=Math.hypot(g.x-ox,g.z-oz)/Math.max(dt,.001);r.ph+=dt*sp*5;r.b.position.y=Math.abs(Math.sin(r.ph*(r.hop?.5:1)))*(r.hop?.25*r.hop:.12)*Math.min(1,sp);r.legs.forEach((l,j)=>l.rotation.x=Math.sin(r.ph+(j%2?Math.PI:0)+(j>1?Math.PI/2:0))*.8*Math.min(1,sp))});
  w.bush.forEach((hb,i)=>{const b=bushes[i];if(!b)return;if(hb&&!b.has)FX.berry(b.x,b.g.position.y,b.z);b.has=!!hb;b.br.visible=!!hb});
  w.chest.forEach(([x,z,on],i)=>{const c=chests[i];if(!c)return;if(on&&!c.on){c.g.position.set(x,hAt(x,z),z);c.lid.rotation.x=0;c.g.visible=true;c.open=0}c.on=!!on});
  {const[x,z,d]=w.big,g=big.g.position,ox=g.x,oz=g.z;big.dir=d;if(Math.hypot(x-g.x,z-g.z)>10)g.set(x,0,z);g.x+=(x-g.x)*k;g.z+=(z-g.z)*k;g.y=hAt(g.x,g.z);turn(big.g,d,dt*2);
    const sp=Math.hypot(g.x-ox,g.z-oz)/Math.max(dt,.001);big.ph+=dt*sp*2.2;const s=Math.sin(big.ph);big.legs.forEach((l,i)=>l.rotation.x=(i===0||i===3?s:-s)*.35*Math.min(1,sp))}
  (w.babies||[]).forEach((s,i)=>{if(babies[i])babies[i].s=s})}
function loadPeer(){return new Promise((res,rej)=>{if(window.Peer)return res();const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
  s.onload=res;s.onerror=()=>rej(new Error('Không tải được thư viện kết nối'));document.head.appendChild(s)})}
const netMsg=t=>{$('#netMsg').textContent=t;$('#busyTxt').textContent=t};
function netBusy(on,t){$('#busy').hidden=!on;if(t)$('#busyTxt').textContent=t;$('#mo').disabled=on;if(on){$('#netMsg').textContent='';clearTimeout(netBusy.k);$('#busyX').hidden=true;netBusy.k=setTimeout(()=>$('#busyX').hidden=false,12000)}}
const netFail=t=>{netBusy(false);$('#netMsg').textContent=t};
function chMismatch(n){try{NET.peer&&NET.peer.destroy()}catch(e){}NET.conn=null;NET.role=null;
  netFail('Đảo chung đang chơi Chương '+n+': '+CHS[n].n+', còn bạn đang mở Chương '+CH+'. ');
  const b=document.createElement('button');b.className='lnk';b.textContent='Vào Chương '+n+' cùng các bạn';b.onclick=()=>{hop();gotoCh(n,{m:'on'})};$('#netMsg').appendChild(b)}
async function onlineStart(){NT.t0=Date.now();NT.on=true;NT.n=0;NT.tr=[];if(DAO&&DAO.lv&&PL[0].lv!==DAO.lv){PL[0].lv=DAO.lv;lvSync()}netBusy(true,DAO?'Đang tìm đảo riêng '+daoFmt(DAO.code)+'…':'Đang tìm đảo của các bạn…');if(NETMODE==='lan')try{await loadPeer()}catch(e){netFail(e.message);return}tryHost()}

/* ---------- Giữ phòng (chúa đảo) ---------- */
function acceptConn(conn){conn.on('open',()=>{let want=conn.metadata&&conn.metadata.slot,slot=0;
    if(Number.isInteger(want)&&want>0&&want<MAXP&&want!==NET.me&&!NET.conns.has(want))slot=want;else for(let s=1;s<MAXP;s++)if(s!==NET.me&&!NET.conns.has(s)){slot=s;break}
    if(DAO&&!NET.conns.has(slot)&&NET.conns.size+1>=DAO.max)slot=0;
    if(!slot){try{conn.send({t:'full',max:DAO?DAO.max:MAXP})}catch(e){}setTimeout(()=>conn.close(),600);return}
    NET.conns.set(slot,conn);conn.on('data',m=>onNet(m,slot));conn.on('error',()=>{});
    conn.on('close',()=>{if(NET.conns.get(slot)!==conn)return;NET.conns.delete(slot);dropPlayer(slot);bcast({t:'left',from:slot})});
    const players=[meMsg(),...P.filter(p=>!p.off&&p.i!==NET.me&&p.i!==slot&&p.net).map(p=>p.net)];
    conn.send({t:'hello',ch:CH,sh:shells,dr:[DR.r,DR.h],pl:chPl(),cx:chSnap(),fl:FLG.slice(),you:slot,hs:NET.me,players,babies:babies.map(b=>[b.par&&!b.par.off?b.par.i:-1,r2(b.s),b.pc||'',b.pname||'',b.kind||'',b.col??0])});
    if(!(conn.metadata&&conn.metadata.back)){SFX.good();toast('Có bạn mới vào đảo!')}})}
function tryHost(){NT.n++;const peer=mkPeer(ROOM);NET.peer=peer;NET.conns=new Map();
  peer.on('open',()=>{if(NET.role)return;NET.me=0;goOnline('host');setChief(0);
    pullSnap().then(s=>{s=islPick(s);if(!s)return;if(DAO&&!URLCH&&s.ch&&s.ch!==CH&&Date.now()-s.t<7*864e5&&!others()&&hop()){gotoCh(s.ch,{m:'on'});return}applySnap(s,Date.now()-s.t<7*864e5);restoreFor(P[NET.me])})});
  peer.on('connection',acceptConn);peer.on('disconnected',()=>hostLost(peer));
  peer.on('error',e=>{if(e.type==='unavailable-id'){peer.destroy();tryJoin()}else if(!NET.role)netFail('Chưa vào được đảo ('+(e.type||e.message)+'). Kiểm tra mạng rồi bấm Vào đảo lần nữa nhé.')})}
/* Chúa đảo mất kết nối tới máy chủ (đổi mạng, máy ngủ): thử giữ lại đảo, nếu người khác đã giữ thì vào làm khách */
function hostLost(peer){if(NET.peer!==peer||NET.role!=='host'||NETMODE==='lan')return;toast('Mạng chập chờn, đang nối lại…');NET.conns.forEach((c,s)=>dropPlayer(s,true));NET.conns=new Map();setTimeout(()=>becomeHost(0),800)}
function guestWire(conn){NET.conn=conn;conn.on('data',m=>onNet(m));conn.on('error',()=>{});conn.on('close',()=>{if(NET.conn!==conn)return;NET.conn=null;if(NET.role==='guest')migrate()})}
function tryJoin(){const peer=mkPeer();NET.peer=peer;let ok=false;
  peer.on('open',()=>{const conn=peer.connect(ROOM,{reliable:true,serialization:'json'});
    conn.on('open',()=>{ok=true;guestWire(conn)});
    setTimeout(()=>{if(ok||NET.peer!==peer)return;peer.destroy();ntr('noack');
      /* Chúa đảo không trả lời (máy đó đang ngủ hoặc mất mạng). Máy chủ sẽ cho máy đó nghỉ sau 20 giây im lặng; thử tối đa 4 lần (~40 giây) rồi dừng, không xoay vòng mãi */
      if(NT.n>=4){window.__log&&__log('error','online: chúa đảo không trả lời, dừng thử',ntA());netFail('Chưa vào được đảo: máy đang giữ đảo không trả lời. Đợi một lát rồi bấm Vào đảo lần nữa nhé.');return}
      window.__log&&__log('warn','online: chúa đảo không trả lời, thử lại',ntA());netMsg('Mạng hơi chậm, đang thử lại… (lần '+(NT.n+1)+')');setTimeout(tryHost,1500)},7000)});
  peer.on('error',e=>{if(e.type==='peer-unavailable'){if(!ok){peer.destroy();if(NT.n>=6){netFail('Chưa vào được đảo. Bấm Vào đảo lần nữa nhé.');return}setTimeout(tryHost,1000)}}else if(!NET.role)netFail('Chưa vào được đảo ('+(e.type||e.message)+'). Kiểm tra mạng rồi bấm Vào đảo lần nữa nhé.')})}

/* ---------- Chúa đảo thoát: chọn người khác và đồng bộ lại ---------- */
function migrate(){if(NET.migrating)return;NET.migrating=true;const old=NET.hostSlot;const oldName=(P[old]||{}).name||'Chúa đảo';NET.gone={s:old,code:(P[old]||{}).code,t:performance.now()};dropPlayer(old,true);
  const next=P.filter(p=>!p.off).map(p=>p.i).sort((a,b)=>a-b)[0];
  if(next===NET.me){toast(oldName+' đã rời đảo. Bạn là chúa đảo mới!');becomeHost(0)}
  else{toast(oldName+' đã rời đảo. '+((P[next]||{}).name||'Bạn khác')+' là chúa đảo mới, đang kết nối lại…');setChief(next);setTimeout(()=>rejoin(0),2500)}}
function becomeHost(n){try{NET.peer&&NET.peer.destroy()}catch(e){}NET.conn=null;
  const peer=mkPeer(ROOM);
  peer.on('open',()=>{clearTimeout(NET.reHost);NET.reHostN=0;NET.peer=peer;NET.role='host';NET.conns=new Map();NET.migrating=false;setChief(NET.me);
    bushes.forEach(b=>{if(!b.has)b.t=10});chests.forEach(c=>{if(!c.on)c.t=15});
    const stale=!NET.wsAt||performance.now()-NET.wsAt>5000;pullSnap().then(s=>applySnap(s,stale));SFX.good()});
  peer.on('connection',acceptConn);peer.on('disconnected',()=>hostLost(peer));
  peer.on('error',e=>{if(e.type==='unavailable-id'){peer.destroy();if(n<12)setTimeout(()=>becomeHost(n+1),1500);else rejoin(0)}
    /* Mất mạng khi đang giữ đảo: thử lại mãi, giãn dần tới 15 giây, cho tới khi vào lại được (hoặc có sự kiện 'online' thì thử ngay) */
    else if(NET.role==='host'&&NET.peer!==peer){try{peer.destroy()}catch(x){}clearTimeout(NET.reHost);NET.reHostN=(NET.reHostN||0)+1;NET.reHost=setTimeout(()=>becomeHost(n),Math.min(15000,1000*2**NET.reHostN))}})}
addEventListener('online',()=>{if(NET.role!=='host'||NETMODE==='lan'||(NET.peer&&!NET.peer.dead&&NET.peer.opened))return;clearTimeout(NET.reHost);NET.reHostN=0;becomeHost(0)});
function rejoin(n){try{NET.peer&&NET.peer.destroy()}catch(e){}const peer=mkPeer();NET.peer=peer;let ok=false;
  peer.on('open',()=>{const conn=peer.connect(ROOM,{reliable:true,serialization:'json',metadata:{slot:NET.me,back:1}});
    conn.on('open',()=>{ok=true;guestWire(conn)});
    setTimeout(()=>{if(ok)return;peer.destroy();if(n<6)rejoin(n+1);else{toast('Chúa đảo mới chưa vào được, bạn sẽ giữ đảo.');becomeHost(0)}},4000)});
  peer.on('error',e=>{if(e.type==='peer-unavailable'&&!ok){peer.destroy();if(n<6)setTimeout(()=>rejoin(n+1),1500);else becomeHost(0)}})}
function moveSelf(ns){const o=P[NET.me],np=ensurePlayer(ns);babies.forEach(b=>{if(b.par===np)b.par=null});np.items=[];np.hid=(o.hid||[]).slice();np.kind=null;np.ir=o.ir;np.who=o.code||o.name;np.code=o.code;np.name=o.name;np.lv=o.lv;np.stars=o.stars;np.cloudOk=o.cloudOk;np.food=o.food;setLook(np,o.kind,o.col);
  o.items.forEach(id=>{if(!has(np,id)){np.items.push(id);if(worn(np,id))equip(np.d,id)}});np.d.g.position.copy(o.d.g.position);np.d.g.rotation.y=o.d.g.rotation.y;
  babies.forEach(b=>{if(b.par===o)b.par=np});o.off=true;o.d.g.visible=false;np.off=false;np.d.g.visible=true;NET.me=ns;np.tag=null;setTag(np);bagHud(np)}
function goOnline(role){netBusy(false);NET.role=role;
  if(NT.on){ntr(role);NT.on=false;const ms=Date.now()-NT.t0;if(NT.n>1||ms>5000)window.__log&&__log('warn','online: vào đảo chậm',ntA({ms,as:role}))}document.body.classList.add('online');solo=false;const p=ensurePlayer(NET.me);
  P.forEach(o=>{if(o.i!==NET.me){o.off=true;o.d.g.visible=false}});p.off=false;p.d.g.visible=true;
  {const a=NET.me/MAXP*Math.PI*2;p.d.g.position.set(Math.cos(a)*5,0,6+Math.sin(a)*5)}p.d.g.position.y=hAt(p.d.g.position.x,p.d.g.position.z);CS[0].T.copy(p.d.g.position);
  $('#start').hidden=true;$('#lvl').textContent='Chương '+CH+' · Online';chIntro();applyPlayer(p,0);started=true;
  try{layout()}catch(e){}try{SFX.init()}catch(e){}paused=false;applyQ();
  toast(role==='host'?'Chào '+p.name+'! Bạn là chúa đảo. Bạn bè chỉ cần bấm "Vào đảo" là vào chung.':'Chào '+p.name+'! Bạn đã vào đảo chung.');setTimeout(()=>roar(p),300)}

/* ================= Bảng câu hỏi (mỗi người một bảng) ================= */
const panelFor=p=>PN[LAY.split?p.i:0];
const keyLbl=(pn,k)=>coarse?'':((LAY.split&&pn.i?['7','8','9','0'][k]:k+1)+'. ');
function frame(pn,p,tag){pn.q('card').style.setProperty('--c',p.css);{const w=pn.q('whoN'),lv=document.createElement('small');lv.textContent=LV[p.lv||LK].name;w.textContent=p.name;w.append(lv)}pn.q('kind').textContent=tag;
  pn.el.hidden=false;p.busy=true;const fb=pn.q('fb');fb.textContent='';fb.className='fb';pn.q('next').hidden=true}
function ask(p,q,cb0){const cb=ok=>{BUF.mood(p,ok?'yay':'sad');if(cb0)cb0(ok)};const pn=panelFor(p);pn.cur={p,q,cb,t:q.time,done:false,ok:false,tk:6};pn.spk=null;frame(pn,p,q.tag);
  const pa=pn.q('passage');pa.hidden=!q.passage&&!q.html;if(q.html)pa.innerHTML=q.html;else pa.textContent=q.passage||'';pn.q('qtext').textContent=q.q;pn.q('spk').innerHTML='';pn.q('tbar').hidden=false;
  const o=pn.q('opts');o.hidden=false;o.innerHTML='';o.classList.remove('ord');o.classList.toggle('pics',!!q.pics);q.opts.forEach((v,k)=>{const b=document.createElement('button'),kb=document.createElement('span'),tx=document.createElement('span');kb.className='kb';kb.textContent=coarse?'ABCD'[k]:(LAY.split&&pn.i?['7','8','9','0'][k]:k+1);tx.textContent=v;b.append(kb,tx);b.style.setProperty('--d',k*.04+'s');b.onclick=()=>choose(pn,k);o.appendChild(b)});
  /* Câu hướng dẫn tiếng Việt (vd. "Chọn câu đúng...") không có gì để đọc bằng giọng tiếng Anh: ẩn nút Nghe, không thì giọng Anh đọc chữ Việt nghe rất kì */
  const l=pn.q('listen'),viQ=VI_RE.test(q.q||'');l.style.display=viQ&&!q.passage?'none':'';l.textContent=q.passage?'Nghe đoạn văn':'Nghe câu hỏi';l.onclick=()=>say(q.passage?q.passage+(viQ?'':' '+q.q):q.q.replace('___','blank'));
  if(q.order){renderOrder(pn,q);l.textContent='Nghe gợi ý';l.onclick=()=>say(q.say)}
  if(q.listen){l.textContent='Nghe lại';l.onclick=()=>say(q.listen);ttsPre(q.listen);setTimeout(()=>{if(pn.cur&&pn.cur.q===q&&!pn.cur.done)say(q.listen)},120)}
  /* Tự đọc câu hỏi tiếng Anh khi bảng hiện ra (bài đọc chỉ đọc câu hỏi, không đọc cả đoạn văn để bé tự đọc).
     Câu hướng dẫn tiếng Việt, bài nghe (đã tự đọc ở trên) và bài xếp câu (đọc ra là lộ đáp án) thì không đọc. */
  else if(!q.order&&q.q&&!VI_RE.test(q.q)){const t=q.q.replace(/_{2,}/g,'blank');ttsPre(t);setTimeout(()=>{if(pn.cur&&pn.cur.q===q&&!pn.cur.done)say(t)},120)}
  /* Tải trước các câu sẽ đọc tiếp (câu tự đọc ở trên đã tải từ lúc gọi say) để bấm "Nghe" là có tiếng ngay */
  ttsPre(q.say,1);if(q.passage)ttsPre(q.passage+' '+q.q,1)}
const VI_RE=/[ăâđêôơưạảãàáậầấẩẫằắẳẵặèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
const OOPS=['Tiếc quá!','Chưa đúng rồi!','Cố lên nào!','Lần sau nhé!'];
const CHEER=['Giỏi quá!','Tuyệt vời!','Đúng rồi, siêu thật!','Xuất sắc!','Hoan hô!','Quá đỉnh!'];
function burst(el){const card=el.closest('.card');if(!card)return;const r=el.getBoundingClientRect(),cr=card.getBoundingClientRect();
  for(let i=0;i<12;i++){const s=document.createElement('i');s.className='star';const a=i/12*Math.PI*2,d=60+Math.random()*50;
    s.style.left=(r.left-cr.left+r.width/2)+'px';s.style.top=(r.top-cr.top+r.height/2)+'px';s.style.setProperty('--x',Math.cos(a)*d+'px');s.style.setProperty('--y',Math.sin(a)*d+'px');
    s.style.background=['#ffd23f','#ff8ec6','#7fc8ff','#8be06a'][i%4];card.appendChild(s);setTimeout(()=>s.remove(),900)}}
/* Pháo hoa khi trả lời đúng: thay dòng chữ "Xuất sắc!" trong bảng bằng chữ lớn giữa màn hình và pháo hoa bắn từ dưới
   lên, vẽ trên một canvas 2D phủ cả màn (không nhận chạm), tự tắt sau ~2,2 s để chơi tiếp. Chia đôi màn thì chỉ nổ
   trong nửa của người trả lời. Máy bật "giảm chuyển động" thì chỉ hiện chữ, không bắn pháo. */
const FW={cv:null,cx:null,ps:[],rk:[],raf:0,dpr:1};
function fwBoom(x,y,n,sp,cols){for(let k=0;k<n;k++){const a=k/n*Math.PI*2+Math.random()*.15,s=sp*(.6+Math.random()*.4);
    FW.ps.push({x,y,px:x,py:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,l:1,dec:.6+Math.random()*.3,col:cols[k%cols.length],sz:2.4+Math.random()*1.6,tw:Math.random()<.35})}
  FW.ps.push({x,y,vx:0,vy:0,l:1,dec:4,col:'255,255,255',sz:sp*.35,glow:1});try{SFX.pop()}catch(e){}}
function fwLoop(){const c=FW.cx,W=FW.cv.width,H=FW.cv.height,d=FW.dpr,now=performance.now();
  const dt=Math.min(.05,(now-(FW.last||now))/1000);FW.last=now;
  /* Xoá mờ dần khung trước thay vì xoá hẳn: hạt để lại vệt sáng như pháo hoa thật */
  c.globalCompositeOperation='destination-out';c.fillStyle='rgba(0,0,0,.3)';c.fillRect(0,0,W,H);c.globalCompositeOperation='lighter';c.lineCap='round';
  for(let i=FW.rk.length-1;i>=0;i--){const r=FW.rk[i];if(now<r.at)continue;if(r.y==null)r.y=r.sy;const py=r.y;r.y-=r.v*dt;r.v=Math.max(r.v*.97,90);
    c.strokeStyle='rgba(255,225,150,.9)';c.lineWidth=3*d;c.beginPath();c.moveTo(r.x*d,(py+10)*d);c.lineTo(r.x*d,r.y*d);c.stroke();
    if(r.y<=r.ty){FW.rk.splice(i,1);fwBoom(r.x,r.y,r.n,r.sp,r.cols)}}
  for(let i=FW.ps.length-1;i>=0;i--){const p=FW.ps[i];if(p.at&&now<p.at)continue;p.l-=p.dec*dt;if(p.l<=0){FW.ps.splice(i,1);continue}
    if(p.glow){const R=p.sz*(1.6-p.l*.6),g=c.createRadialGradient(p.x*d,p.y*d,0,p.x*d,p.y*d,R*d);g.addColorStop(0,'rgba(255,255,230,'+p.l*.8+')');g.addColorStop(1,'rgba(255,240,200,0)');c.fillStyle=g;c.fillRect((p.x-R)*d,(p.y-R)*d,2*R*d,2*R*d);continue}
    p.px=p.x;p.py=p.y;p.vx*=.955;p.vy=p.vy*.955+120*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
    const a=p.tw?(Math.random()<.5?1:.25)*p.l:Math.min(1,p.l*1.5);
    c.strokeStyle='rgba('+p.col+','+a+')';c.lineWidth=p.sz*d*(.5+p.l*.5);c.beginPath();c.moveTo(p.px*d,p.py*d);c.lineTo(p.x*d,p.y*d);c.stroke()}
  if(FW.rk.length||FW.ps.length)FW.raf=requestAnimationFrame(fwLoop);else{FW.raf=0;FW.last=0;c.clearRect(0,0,W,H);FW.cv.hidden=true}}
/* Dựng chữ lớn giữa cột của bảng và canvas phủ màn; trả về vùng nổ, hoặc null khi máy bật "giảm chuyển động" (chỉ hiện chữ) */
function fwStage(pn,text,cls){const vw=innerWidth,vh=innerHeight;let r=pn.el.getBoundingClientRect();
  /* Vùng nổ: cột của bảng câu hỏi (cả màn khi chơi một người). Bảng đang ẩn (câu trả lời ngay trên đảo) thì lấy nửa màn của người đó */
  if(!r.width){const h=LAY.split?vw/2:vw,i=LAY.split&&pn.i?1:0;r={left:i*h,right:i*h+h}}
  const x0=Math.max(0,r.left),x1=Math.min(vw,r.right)||vw,w=x1-x0,cx=x0+w/2;
  /* Chữ đặt sát phía trên bảng câu hỏi (bé đang nhìn bảng nên thấy ngay); không có bảng thì ở 30% màn */
  const cr=r.width?pn.q('card').getBoundingClientRect():null,ty=cr&&cr.height?Math.min(vh*.62,Math.max(vh*.16,cr.top-Math.min(70,vh*.08))):vh*.3;
  /* Đèn sân khấu: tối dần quanh chữ, bảng câu hỏi mờ đi để chữ nổi bật */
  const sp=document.createElement('div');sp.className='fwSpot';Object.assign(sp.style,{left:x0+'px',width:w+'px',background:'radial-gradient(ellipse '+Math.round(w*.62)+'px '+Math.round(vh*.2)+'px at '+Math.round(cx-x0)+'px '+Math.round(ty)+'px,rgba(255,240,200,.16) 0,rgba(255,240,200,0) 55%,rgba(8,16,28,.6) 100%)'});
  document.body.appendChild(sp);setTimeout(()=>sp.remove(),2000);pn.el.classList.add('fwDim');clearTimeout(pn.fwD);pn.fwD=setTimeout(()=>pn.el.classList.remove('fwDim'),1850);
  /* Chữ: từng chữ cái nảy lên lần lượt rồi lượn sóng, vài ngôi sao lấp lánh quanh chữ */
  const t=document.createElement('div');t.className='fwTxt'+(cls?' '+cls:'');t.setAttribute('aria-label',text);t.style.left=cx+'px';t.style.top=ty+'px';t.style.maxWidth=w*.94+'px';
  [...text].forEach((ch,i)=>{const s=document.createElement('span');s.className='fwL';s.textContent=ch;s.style.setProperty('--i',i);t.appendChild(s)});
  for(let i=0;i<6;i++){const s=document.createElement('i');s.className='fwS';s.textContent='✦';const a=i/6*Math.PI*2+.4;s.style.left=(50+Math.cos(a)*58)+'%';s.style.top=(50+Math.sin(a)*95)+'%';s.style.setProperty('--i',i);t.appendChild(s)}
  document.body.appendChild(t);setTimeout(()=>t.remove(),2000);
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return null;
  if(!FW.cv){FW.cv=document.createElement('canvas');FW.cv.id='fwC';FW.cx=FW.cv.getContext('2d');document.body.appendChild(FW.cv)}
  FW.dpr=Math.min(V2HI?1.5:1,devicePixelRatio||1);const cw=Math.round(vw*FW.dpr),ch=Math.round(vh*FW.dpr);
  if(FW.cv.width!==cw||FW.cv.height!==ch){FW.cv.width=cw;FW.cv.height=ch}FW.cv.hidden=false;
  return {x0,w,cx,ty,vh,R:Math.min(w,vh),sm:w<500}}
function fwRun(){if(!FW.raf){FW.last=0;FW.raf=requestAnimationFrame(fwLoop)}}
function fireworks(pn,text,gold){const S=fwStage(pn,text,gold?'gold':'');if(!S)return;const {x0,w,cx,ty,vh,R,sm}=S;
  const P=gold?[['255,210,63','255,245,180','255,255,255'],['255,170,40','255,225,120','255,255,255'],['255,236,140','255,190,60','255,255,255']]:[['255,82,82','255,210,63','255,255,255'],['64,169,255','160,240,255','255,255,255'],['76,217,100','255,142,198','255,240,150'],['255,142,198','180,120,255','255,255,255'],['255,170,40','255,240,120','255,90,90']];
  const now=performance.now(),N=(sm?5:7)+(gold?4:0);
  /* Hai quả nổ ngay hai bên chữ cho thấy liền, sau đó pháo bắn từ dưới lên nổ tiếp */
  fwBoom(cx-w*.28,ty-R*.05,sm?50:64,R*.42,P[0]);fwBoom(cx+w*.28,ty+R*.02,sm?50:64,R*.42,P[1]);
  for(let i=0;i<N;i++){const fx=x0+w*(.12+.76*((i*.618+.35)%1));
    FW.rk.push({x:fx,sy:vh+8,v:vh*(1.5+Math.random()*.3),ty:vh*(.12+Math.random()*.3),at:now+120+i*190+Math.random()*60,n:sm?50:66,sp:R*(.38+Math.random()*.14),cols:P[(i+2)%P.length]})}
  fwRun()}
/* Dùng cho câu trả lời ngay trên đảo (chương tự làm, không qua bảng): G.cheer(p, đúng?, chữ) */
function cheer(p,ok,text){const pn=panelFor(p);if(!pn)return;ok?fireworks(pn,text||CHEER[Math.random()*CHEER.length|0]):oops(pn,text||OOPS[Math.random()*OOPS.length|0])}
/* Trả lời sai: chữ lớn lắc lắc và cơn mưa nhỏ màu xanh rơi từ đám mây quanh chữ, cũng tự tắt */
function oops(pn,text){const S=fwStage(pn,text,'bad');if(!S)return;const {cx,w,ty,R,sm}=S,cols=['120,170,255','170,210,255','220,235,255'];
  for(let k=0;k<(sm?44:64);k++){const x=cx+(Math.random()-.5)*w*.7;
    FW.ps.push({x,y:ty-R*.1+Math.random()*R*.12,vx:0,vy:R*(.1+Math.random()*.25),l:1+Math.random()*.4,dec:.55+Math.random()*.2,col:cols[k%3],sz:2+Math.random()*1.4,at:performance.now()+Math.random()*700})}
  fwRun()}
function choose(pn,k){const c=pn.cur;if(!c||c.done)return;if(c.q.order&&!c.q.built&&k>=0)return;
  /* Câu do máy chủ chấm (q.remote, ví dụ lính gác khi đột kích Tổ): khóa bảng, gửi lựa chọn, máy chủ trả đáp án đúng rồi mới chấm như thường */
  if(c.q.remote&&!c.q.got){c.done=true;[...pn.q('opts').children].forEach(b=>b.disabled=true);const go=a=>{c.q.ans=a;c.q.got=1;c.done=false;choose(pn,k)};c.q.remote(k).then(go,()=>go(null));return}
  const q=c.q,ok=k>=0&&q.opts[k]===q.ans;c.done=true;c.ok=ok;if(ok&&CHM.good)CHM.good(c.p);if(ok&&CHM.right)CHM.right(c.p);mark(q.id,ok,q.label);track(c.p,q.tag,q.id,q.label,ok);if(ok&&c.p&&c.p.d){c.p.d.wink=1.3;if(has(c.p,'firework')){const g=c.p.d.g.position,y=g.y+(c.p.d.tagY||4)+1.2;[0,350,700].forEach((ms,k)=>setTimeout(()=>{emit(g.x+(k-1)*.8,y+k*.3,g.z,40,{colors:[[0xff5252,0xffd23f],[0x40a9ff,0xffffff],[0x4cd964,0xff8ec6]][k],speed:4.2,up:.5,g:2.2,life:1.2,size:.32,add:true,drag:1.2});try{SFX.pop(panOf(g))}catch(e){}},ms))}}ok?SFX.good():SFX.bad();
  /* Sai thì chỉ tô đỏ ô bé chọn, không lộ đáp án đúng */
  [...pn.q('opts').children].forEach((b,i)=>{b.disabled=true;if(ok&&i===k){b.className='ok';burst(b)}else if(!ok&&i===k)b.className='no'});
  /* Lời khen/lời động viên hiện to giữa màn (pháo hoa / mưa nhỏ) thay cho dòng chữ trong bảng; bảng tự đóng để chơi tiếp */
  /* Chuỗi câu đúng liền: cứ 3 câu thì pháo hoa vàng to hơn và chữ đếm số câu; sai thì đếm lại từ đầu */
  const P0=c.p||{},st=P0.qRun=ok?(P0.qRun||0)+1:0,gold=ok&&st>=3&&st%3===0;
  const fb=pn.q('fb'),ch=gold?st+' câu đúng liền!':ok?CHEER[Math.random()*CHEER.length|0]:k<0?'Hết giờ rồi!':OOPS[Math.random()*OOPS.length|0];fb.className='fb fw '+(ok?'ok':'no');fb.textContent=ch;
  if(ok){fireworks(pn,ch,gold);const b=pn.q('opts').children[k];if(b)flyStars(b,c.p,gold?10:6)}else oops(pn,ch);
  if(ok){const l=pn.q('listen');l.style.display='';l.textContent='Nghe đáp án';l.onclick=()=>say(q.say)}const n=pn.q('next');n.hidden=false;n.onclick=()=>closeQ(pn);
  c.auto=setTimeout(()=>closeQ(pn),1000)}
function closeQ(pn){const c=pn.cur;if(!c)return;clearTimeout(c.auto);pn.cur=null;pn.el.hidden=true;c.p.busy=false;if(c.ok)happy(c.p);c.cb(c.ok)}
/* Sao bay từ ô trả lời về ô đếm sao (góc màn hình) rồi ô đếm nảy lên: bé thấy câu đúng đổi thành sao. Máy bật "giảm chuyển động" thì chỉ nảy ô đếm */
function flyStars(from,p,n){const hA=document.body.classList.contains('hudA'),t=hA?$('#taS'):$('#s'+((p&&p.i)||0));if(!t||!t.offsetParent)return;
  const pop=()=>{t.classList.remove('pop');void t.offsetWidth;t.classList.add('pop')};
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate){pop();return}
  const a=from.getBoundingClientRect(),b=t.getBoundingClientRect(),x0=a.left+a.width/2,y0=a.top+a.height/2,x1=b.left+Math.min(14,b.width/2),y1=b.top+b.height/2;
  for(let i=0;i<n;i++){const s=document.createElement('i');s.className='flyS';s.style.left=x0+'px';s.style.top=y0+'px';document.body.appendChild(s);
    const ang=i/n*Math.PI*2+Math.random()*.5,r=36+Math.random()*34,mx=x0+Math.cos(ang)*r,my=y0+Math.sin(ang)*r-20,dx=x1-x0,dy=y1-y0;
    const an=s.animate([{transform:'translate(-50%,-50%) scale(.3)',opacity:0},{transform:`translate(calc(-50% + ${mx-x0}px),calc(-50% + ${my-y0}px)) scale(1.15) rotate(40deg)`,opacity:1,offset:.32},
      {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.55) rotate(220deg)`,opacity:.95}],{duration:720+i*45,delay:60+i*55,easing:'cubic-bezier(.45,0,.55,1)',fill:'both'});
    an.onfinish=()=>{s.remove();if(i===n-1)pop()};setTimeout(()=>s.remove(),2400)}}
/* Khủng long của bé nhảy mừng (thân nhún lấy đà, bật lên, đáp đất nhún lại) khi bảng câu hỏi đóng sau câu đúng; chơi online thì bạn cùng đảo thấy cú nhảy */
function happy(p){if(!p||!p.d||p.off)return;if(p.emo&&p.emo.k!=='yay')return;emote(p,'yay');try{if(NET.role&&p.i===NET.me)socSend2('emo',1)}catch(e){}}

/* Nói: micro nếu có (mỗi lúc một người), nếu không thì đọc to rồi xếp lại câu từ trí nhớ */
let micPn=null;
function hookDict(d){if(!d)return;
  d.onPartial(({text})=>{const pn=micPn;if(pn&&pn.spk){pn.spk.partial=text;showHeard(pn)}});
  d.onFinal(({text})=>{const pn=micPn;if(pn&&pn.spk){pn.spk.final+=(pn.spk.final?' ':'')+text;pn.spk.partial='';showHeard(pn)}});
  d.onState(({state})=>{const pn=micPn;if(!pn||!pn.spk)return;const s=pn.spk;s.live=state==='listening';micBtn(pn);
    if(state==='idle'){micPn=null;if(s.started){s.started=false;clearTimeout(s.to);evalSpeech(pn)}}})}
dictReady.then(hookDict);
function askSpeak(p,cb0){const cb=ok=>{BUF.mood(p,ok?'yay':'sad');if(cb0)cb0(ok)};const lv=p.lv||LK,pn=panelFor(p),K=lv+'-s',i=pick(K,LV[lv].SPK.length,{w:j=>wkey(LV[lv].SPK[j])}),text=LV[lv].SPK[i];pn.cur=null;
  pn.spk={p,cb,text,id:K+i,tries:0,final:'',partial:'',live:false,started:false,mode:(canRec()||dict)?'mic':'read',built:[],pool:[]};
  frame(pn,p,'Nói');pn.q('tbar').hidden=true;{const pa=pn.q('passage');pa.hidden=true;pa.textContent=''}
  /* Dọn hẳn đáp án của câu trước (hình, chip xếp câu) để câu Nói không hiện lẫn nội dung cũ */
  {const o=pn.q('opts');o.hidden=true;o.innerHTML='';o.classList.remove('pics','ord')}
  const l=pn.q('listen');l.textContent='Nghe mẫu';l.onclick=()=>say(text);ttsPre(text);renderSpk(pn)}
function renderSpk(pn){const s=pn.spk,bx=pn.q('spk'),qt=pn.q('qtext');bx.innerHTML='';pn.q('next').hidden=true;
  if(s.mode==='mic'){qt.textContent=s.text;
    bx.innerHTML='<div class="row"><button class="mic micB"></button><button class="ghost swap">Không dùng micro</button></div><div class="heard"></div><p class="note micNote">Bấm nút, đọc to câu trên, rồi bấm lại để dừng.</p>';
    pn.q('micB').onclick=()=>(canRec()?recMic(pn):mic(pn));pn.q('swap').onclick=()=>{if(s.rec){try{s.rec.onstop=null;s.rec.stop();s.rec.stream.getTracks().forEach(t=>t.stop())}catch(e){}aSess('playback');s.rec=null;s.live=false;micPn=null}else if(s.live&&micPn===pn)dict.stop().catch(()=>{});s.mode='read';renderSpk(pn)};micBtn(pn);showHeard(pn)}
  else if(s.mode==='read'){qt.textContent=s.text;
    bx.innerHTML='<p class="note">Nghe mẫu, đọc to câu này 2 lần cho nhớ. Sau đó câu sẽ ẩn đi và bạn xếp lại từ trí nhớ.</p><div class="row"><button class="go rd">Mình đọc xong rồi</button></div>';
    pn.q('rd').onclick=()=>{SFX.click();s.mode='build';s.built=[];s.pool=shuffle(s.text.split(' ').map((w,i)=>({w,i})));renderSpk(pn)}}
  else{qt.textContent='Xếp lại câu vừa đọc:';bx.innerHTML='<div class="build"></div><div class="pool"></div>';
    const chip=(o,from,to)=>{const b=document.createElement('button');b.className='chip';b.textContent=o.w;b.onclick=()=>{SFX.click();from.splice(from.indexOf(o),1);to.push(o);renderSpk(pn);checkBuild(pn)};return b};
    s.built.forEach(o=>pn.q('build').appendChild(chip(o,s.built,s.pool)));s.pool.forEach(o=>pn.q('pool').appendChild(chip(o,s.pool,s.built)))}}
function checkBuild(pn){const s=pn.spk;if(s.pool.length)return;const ok=s.built.map(o=>o.w).join(' ')===s.text;
  if(ok)return endSpk(pn,true,'Chính xác! Giờ đọc to cả câu một lần nữa nhé.');s.tries++;SFX.bad();
  if(s.tries>=3)return endSpk(pn,false,'Câu đúng là: '+s.text);
  const fb=pn.q('fb');fb.className='fb no fw';fb.textContent='Chưa đúng thứ tự. Thử lại nhé!';oops(pn,'Thử lại nhé!');s.mode='read';setTimeout(()=>{if(pn.spk===s){fb.textContent='';fb.className='fb';renderSpk(pn)}},1400)}
function micBtn(pn){const b=pn.q('micB');if(!b||!pn.spk)return;b.className='mic micB'+(pn.spk.live?' live':'');b.textContent=pn.spk.busyChk?'Đang chấm…':pn.spk.live?'Đang nghe… bấm dừng':(pn.spk.marks?'Nói lại':'Bấm để nói')}
function showHeard(pn){const h=pn.q('heard');if(!h||!pn.spk)return;if(pn.spk.marks)return markHeard(pn);h.textContent=(pn.spk.final+' '+pn.spk.partial).trim()}
/* ===== Chấm phát âm: ghi âm trên máy, máy chủ (Deepgram Nova-3) nghe từng từ, so với câu mẫu ===== */
const STTU='https://sync.tway.dev/stt';
function micErrMsg(e){return micErrMsg0(e)+' ['+((e&&e.name)||'?')+(e&&e.message?': '+String(e.message).slice(0,80):'')+']'}
function micErrMsg0(e){const n=e&&e.name||'';if(n==='NotAllowedError'||n==='SecurityError')return 'Micro đang bị chặn. Trên iPhone: bấm nút "aA" (hoặc biểu tượng trang) cạnh địa chỉ → Cài đặt trang web → Micrô → Cho phép, rồi thử lại. Nếu mở từ màn hình chính: Cài đặt → Safari → Micrô → Hỏi.';
  if(n==='NotFoundError')return 'Không tìm thấy micro trên máy này.';if(n==='NotReadableError')return 'Micro đang bị ứng dụng khác dùng (ví dụ đang gọi điện). Tắt ứng dụng đó rồi thử lại.';return 'Không bật được micro ('+(n||'lỗi')+'). Thử lại nhé.'}
/* iPhone: sau khi trang phát tiếng, phiên âm thanh ở chế độ chỉ phát nên không ghi âm được (InvalidStateError).
   Chuyển sang chế độ phát và ghi trước khi mở micro, xong thì trả về tự động. */
function aSess(t){try{if(navigator.audioSession)navigator.audioSession.type=t}catch(e){}}
async function getMic(){aSess('play-and-record');const go=c=>navigator.mediaDevices.getUserMedia({audio:c});
  try{return await go({echoCancellation:true,noiseSuppression:true})}catch(e){
    if(e&&(e.name==='OverconstrainedError'||e.name==='TypeError'))return await go(true);
    if(e&&e.name==='InvalidStateError'){aSess('auto');await new Promise(r=>setTimeout(r,250));aSess('play-and-record');try{return await go(true)}catch(e2){aSess('auto');throw e2}}
    aSess('playback');throw e}}

function canRec(){try{return !!(window.MediaRecorder&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)}catch(e){return false}}
function recType(){const c=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'];for(const t of c)try{if(MediaRecorder.isTypeSupported(t))return t}catch(e){}return ''}
async function recMic(pn){const s=pn.spk,fb=pn.q('fb');
  if(s.rec){if(s.rec.state==='recording')s.rec.stop();return}
  if(s.busyChk)return;
  if(micPn&&micPn!==pn){fb.className='fb no';fb.textContent='Micro đang được bạn kia dùng. Chờ chút hoặc chọn "Không dùng micro".';return}
  micPn=pn;fb.textContent='';s.marks=null;try{ttsStop();speechSynthesis.cancel()}catch(e){}
  let st;try{st=await getMic()}catch(e){micPn=null;const den=e&&(e.name==='NotAllowedError'||e.name==='SecurityError');
    fb.className='fb no';fb.textContent=micErrMsg(e)+(den?'':' Chuyển sang xếp câu nhé.');if(!den)setTimeout(()=>{if(pn.spk===s){s.mode='read';renderSpk(pn)}},1300);return}
  if(pn.spk!==s){st.getTracks().forEach(t=>t.stop());micPn=null;return}
  const ty=recType(),ch=[];let rec;try{rec=ty?new MediaRecorder(st,{mimeType:ty,audioBitsPerSecond:32000}):new MediaRecorder(st,{audioBitsPerSecond:32000})}catch(e){st.getTracks().forEach(t=>t.stop());micPn=null;return mic(pn)}
  s.rec=rec;s.live=true;s.final='';s.partial='';micBtn(pn);pn.q('heard').classList.remove('marks');pn.q('heard').textContent='Đang nghe…';const t0=Date.now();
  rec.ondataavailable=e=>{if(e.data&&e.data.size)ch.push(e.data)};
  rec.onstop=()=>{st.getTracks().forEach(t=>t.stop());aSess('playback');clearTimeout(s.to);s.rec=null;s.live=false;micPn=null;micBtn(pn);if(pn.spk!==s)return;
    if(Date.now()-t0<700){fb.className='fb no';fb.textContent='Bấm nút rồi đọc to cả câu nhé!';pn.q('heard').textContent='';return}
    sttCheck(pn,new Blob(ch,{type:(rec.mimeType||ty||'audio/mp4')}))};
  sttWarm(ty);rec.start();clearTimeout(s.to);s.to=setTimeout(()=>{if(rec.state==='recording')rec.stop()},12000)}
/* Làm nóng đường tới máy chủ lúc bé đang nói: hỏi trước (preflight CORS) và mở sẵn kết nối, đến lúc gửi bài ghi âm khỏi chờ thêm */
function sttWarm(ty){try{fetch(STTU,{method:'POST',headers:{'content-type':(ty||'audio/mp4').split(';')[0]},body:new Blob([new Uint8Array(8)])}).catch(()=>{})}catch(e){}}
async function sttCheck(pn,blob){const s=pn.spk,fb=pn.q('fb'),h=pn.q('heard');s.busyChk=true;h.textContent='Đang chấm…';const b=pn.q('micB');if(b)b.textContent='Đang chấm…';
  let j=null;try{const ct=(blob.type||'audio/mp4').split(';')[0];const r=await fetch(STTU,{method:'POST',headers:{'content-type':ct},body:blob});if(r.ok)j=await r.json();else console.warn('stt',r.status,await r.text())}catch(e){console.warn('stt',e)}
  s.busyChk=false;micBtn(pn);if(pn.spk!==s)return;
  if(!j){fb.className='fb no';fb.textContent='Chưa chấm được (mạng chậm). Thử lại nhé!';h.textContent='';return}
  const res=gradeWords(s.text,j.words||[]);s.marks=res.marks;s.final=j.text||'';markHeard(pn);/* tải trước giọng đọc các từ tô màu để bé chạm là nghe ngay */res.marks.forEach(m=>{if(m.k!=='ok')ttsPre(m.w.replace(/[^A-Za-z0-9' -]/g,''))});const pc=Math.round(res.score*100);
  if(res.score>=.7){const bad=res.marks.filter(m=>m.k!=='ok').length;return endSpk(pn,true,(pc>=90?'Xuất sắc! ':'Tốt lắm! ')+pc+'%'+(bad?'. Chạm từ màu để luyện.':''))}
  s.tries++;SFX.bad();
  if(s.tries>=3)return endSpk(pn,false,'Đúng '+pc+'%. Chạm từ màu để nghe, lần sau cố lên nhé!');
  fb.className='fb no';fb.textContent='Đúng '+pc+'%. Cần 70%. Chạm từ màu để nghe rồi nói lại!';oops(pn,'Thử lại nhé!')}
/* So câu mẫu với các từ máy nghe được: khớp theo thứ tự (LCS), từ gần giống (sai 1 chữ) tính là "chưa rõ" */
function gradeWords(text,heard){const T=text.split(/\s+/).filter(Boolean),tw=T.map(w=>w.toLowerCase().replace(/[^a-z0-9']/g,'')),H=heard.map(o=>({w:String(o.w||'').toLowerCase().replace(/[^a-z0-9']/g,''),c:+o.c||0})).filter(o=>o.w);
  const ed=(a,b)=>{if(Math.abs(a.length-b.length)>2)return 9;const d=Array(b.length+1).fill(0).map((_,i)=>i);for(let i=1;i<=a.length;i++){let p=d[0];d[0]=i;for(let k=1;k<=b.length;k++){const t=d[k];d[k]=Math.min(d[k]+1,d[k-1]+1,p+(a[i-1]===b[k-1]?0:1));p=t}}return d[b.length]};
  const eq=(a,b)=>a===b?2:(a.length>3&&ed(a,b)<=(a.length>=6?2:1)?1:0);
  const n=tw.length,m=H.length,L=Array.from({length:n+1},()=>Array(m+1).fill(0));
  for(let i=n-1;i>=0;i--)for(let k=m-1;k>=0;k--)L[i][k]=Math.max(L[i+1][k],L[i][k+1],eq(tw[i],H[k].w)?L[i+1][k+1]+eq(tw[i],H[k].w):0);
  const marks=T.map(w=>({w,k:'bad'}));let i=0,k=0;
  while(i<n&&k<m){const e=eq(tw[i],H[k].w);if(e&&L[i][k]===L[i+1][k+1]+e){marks[i].k=(e===2&&H[k].c>=.6)?'ok':'warn';i++;k++}else if(L[i+1][k]>=L[i][k+1])i++;else k++}
  let sc=0;marks.forEach((o,x)=>{if(!tw[x]){o.k='ok'}sc+=o.k==='ok'?1:o.k==='warn'?.6:0});return{marks,score:n?sc/n:0}}
function markHeard(pn){const h=pn.q('heard'),s=pn.spk;if(!h||!s||!s.marks)return;h.innerHTML='';h.classList.add('marks');
  s.marks.forEach(o=>{const e=document.createElement('span');e.className='mw '+o.k;e.textContent=o.w;if(o.k!=='ok'){e.setAttribute('role','button');e.onclick=()=>{SFX.init();say(o.w.replace(/[^A-Za-z0-9' -]/g,''))}}h.appendChild(e)})}
function mic(pn){const s=pn.spk,fb=pn.q('fb');if(s.live&&micPn===pn){dict.stop().catch(()=>{});return}
  if(micPn&&micPn!==pn){fb.className='fb no';fb.textContent='Micro đang được bạn kia dùng. Chờ chút hoặc chọn "Không dùng micro".';return}
  micPn=pn;s.final='';s.partial='';s.started=true;fb.textContent='';
  dict.start().catch(()=>{if(micPn===pn)micPn=null;s.started=false;s.live=false;micBtn(pn);fb.className='fb no';fb.textContent='Không bật được micro. Chuyển sang xếp câu nhé.';
    setTimeout(()=>{if(pn.spk===s){s.mode='read';renderSpk(pn)}},1300)});
  clearTimeout(s.to);s.to=setTimeout(()=>{if(s.live&&micPn===pn)dict.stop().catch(()=>{})},10000)}
const norm=t=>t.toLowerCase().replace(/[^a-z0-9' ]/g,' ').split(/\s+/).filter(Boolean);
function sim(a,b){a=norm(a);b=norm(b);const dp=Array(b.length+1).fill(0);
  for(const x of a){let pv=0;for(let j=1;j<=b.length;j++){const t=dp[j];dp[j]=x===b[j-1]?pv+1:Math.max(dp[j],dp[j-1]);pv=t}}return a.length?dp[b.length]/a.length:0}
function evalSpeech(pn){const s=pn.spk;if(!s)return;const r=sim(s.text,s.final+' '+s.partial),pc=Math.round(r*100);
  if(r>=.7)return endSpk(pn,true,'Tuyệt! Đúng '+pc+'% câu.');s.tries++;SFX.bad();
  if(s.tries>=3)return endSpk(pn,false,'Đúng '+pc+'%. Lần sau cố lên nhé!');
  const fb=pn.q('fb');fb.className='fb no';fb.textContent='Đúng '+pc+'%. Cần 70%. Nghe mẫu rồi thử lại!';oops(pn,'Thử lại nhé!')}
/* Kết thúc câu Nói: pháo hoa (đúng) hoặc chữ động viên (sai) giữa màn như câu trắc nghiệm, không hiện câu đúng, bảng tự đóng.
   Riêng khi máy chấm từng từ và còn từ tô màu (bé chạm để luyện) thì giữ bảng và dòng chữ cho bé luyện, bấm "Tiếp tục" để đi. */
function endSpk(pn,ok,msg){const s=pn.spk;mark(s.id,ok,s.text);track(s.p,'Nói',s.id,s.text,ok);if(ok)dailyHit(s.p,'spk');ok?SFX.good():SFX.bad();
  const stay=!!(s.marks&&s.marks.some(m=>m.k!=='ok')),big=ok?((msg.match(/^(Chính xác|Xuất sắc|Tốt lắm|Tuyệt)!/)||[])[0]||CHEER[Math.random()*CHEER.length|0]):OOPS[Math.random()*OOPS.length|0];
  const fb=pn.q('fb');fb.className='fb '+(ok?'ok':'no')+(stay?'':' fw');fb.textContent=stay?msg:big;ok?fireworks(pn,big):oops(pn,big);
  pn.q('spk').querySelectorAll('button').forEach(b=>b.disabled=true);pn.q('listen').onclick=()=>say(s.text);
  let gone=0;const end=()=>{if(gone)return;gone=1;clearTimeout(s.auto);pn.spk=null;pn.el.hidden=true;s.p.busy=false;s.cb(ok)};
  const n=pn.q('next');n.hidden=false;n.onclick=end;if(!stay)s.auto=setTimeout(()=>{if(pn.spk===s)end()},1000)}

/* ================= Vòng lặp ================= */
let last=performance.now(),hudT=0,smokeT=0,chirpT=3,ripT=1;
function loop(now){if(started&&!window.__frameMarked){window.__frameMarked=1;try{performance.mark('dino-frame');__perfMark('frame');__perfDone()}catch(e){}}requestAnimationFrame(loop);const dt=Math.min(.05,(now-last)/1000);last=now;const t=now/1000;uT.value=t;if(V2CH){V2.tick(t);v2Dpr(now)}
  for(const pn of PN){const c=pn.cur;if(c&&!c.done&&c.q.time){c.t-=dt;pn.q('tfill').style.width=Math.max(0,c.t/c.q.time*100)+'%';pn.q('tbar').classList.toggle('hurry',c.t<6);if(c.t<5&&Math.ceil(c.t)<c.tk){c.tk=Math.ceil(c.t);SFX.tick()}if(c.t<=0)choose(pn,-1)}}
  if(!paused){update(dt);watchFps(dt);netTick(dt);itemTick(dt);evTick(dt);mamTick(dt)}socTick(dt);
  saveTick();
  pvTick(dt);
  updParts(dt);wxTick(dt,t);misTick(dt);
  if((smokeT-=dt)<=0){smokeT=.3;FX.smoke();if(Math.random()<.3)FX.ember()}
  if((ripT-=dt)<=0){ripT=.8+Math.random()*1.5;const a=Math.random()*6.28,d=Math.random()*(LAKE.r-1.5);ripple(LAKE.x+Math.cos(a)*d,LAKE.z+Math.sin(a)*d,.6)}
  for(const q of ripples)if(q.t>0){q.t-=dt;const k=1-q.t/1.6;q.r.scale.setScalar(.2+k*2.2*q.size);q.r.material.opacity=.5*(1-k);if(q.t<=0)q.r.visible=false}
  for(const f of prints)if(f.t>0){f.t-=dt;f.m.material.opacity=Math.min(.35,f.t/6*.5);if(f.t<=0)f.m.visible=false}
  glint.material.opacity=.06+Math.sin(t*1.3)*.03;water.material.color.setHSL(.54,.62,.42+Math.sin(t*.8)*.02);
  for(const c of clouds){c.position.x+=dt*1.2;if(c.position.x>190)c.position.x=-190}
  if(LODS.length)lodTick();
  for(const b of birds){b.a+=b.s*dt;b.g.position.set(b.cx+Math.cos(b.a)*b.r,b.h+Math.sin(t+b.r)*1.5,b.cz+Math.sin(b.a)*b.r);b.g.rotation.y=-b.a+(b.s>0?Math.PI:0);
    const f=Math.sin(t*9+b.r)*.6;b.w[0].rotation.z=f;b.w[1].rotation.z=-f}
  for(const f of flies){const p=f.g.position,dx=f.tx-p.x,dz=f.tz-p.z,d=Math.hypot(dx,dz);
    if(d<.5){const a=Math.random()*6.28;f.tx=p.x+Math.cos(a)*5;f.tz=p.z+Math.sin(a)*5;if(Math.hypot(f.tx,f.tz)>WR-4){f.tx*=.5;f.tz*=.5}}
    else{p.x+=dx/d*1.6*dt;p.z+=dz/d*1.6*dt;f.g.rotation.y=Math.atan2(dx,dz)}
    f.ph+=dt;p.y=hAt(p.x,p.z)+1+Math.sin(f.ph*2.3)*.4;const w=Math.sin(f.ph*28)*1.1;f.w[0].rotation.z=w;f.w[1].rotation.z=-w}
  if(!paused&&(chirpT-=dt)<=0){chirpT=2+Math.random()*5;SFX.chirp((Math.random()-.5)*1.4)}
  /* camera */
  if(keys.KeyQ)CS[0].yaw+=dt*1.6;if(keys.KeyE)CS[0].yaw-=dt*1.6;if(keys.Comma)CS[1].yaw+=dt*1.6;if(keys.Period)CS[1].yaw-=dt*1.6;
  const a=P[0].d.g.position,b=P[1].d.g.position,d=dist(a,b);
  for(const i of views()){const c=CS[i],cm=cams[i];let tx,ty,tz,D;
    if(over){tx=0;ty=0;tz=-2;D=115*c.zoom}
    else if(NET.role||solo){const g=P[NET.role?NET.me:0].d.g.position;tx=g.x;ty=g.y;tz=g.z;D=Math.min(100,Math.max(6,15*c.zoom))}
    else if(!LAY.split){tx=(a.x+b.x)/2;ty=(a.y+b.y)/2;tz=(a.z+b.z)/2;D=Math.min(100,Math.max(6,(15+d*.75)*c.zoom))}
    else{const g=P[i].d.g.position,ks=P[i].d.g.scale.x;tx=g.x;ty=g.y;tz=g.z;D=Math.min(100,Math.max(6,14*c.zoom))*(ks>1?.4+ks*.6:1)/* khủng long to ra (kỹ năng Khổng lồ): lùi máy quay */}
    if(!over){const rr=rectOf(i),ar=rr.w/Math.max(1,rr.h);if(ar<1)D*=Math.min(1.55,1+(1-ar)*.95)}
    const fp0=!over&&CHASE&&(NET.role||solo||LAY.split)?P[NET.role?NET.me:LAY.split?i:0]:null,P0=V2HI?.5:.88;
    /* zoom ra gần hết cỡ: thôi bám sau lưng, về máy quay nhìn từ trên như cũ (thấy cả đảo, vật ở xa dùng LOD xa, nhẹ cho máy yếu) */
    const fp=fp0&&c.zoom<2.2?fp0:null;if(fp0&&!fp)c.pitch+=(P0-c.pitch)*Math.min(1,dt*4);
    if(fp&&fp.d){const v=Math.hypot(fp.vx||0,fp.vz||0),ry=fp.d.g.rotation.y,k=Math.min(1,dt*3);c.sp=(c.sp||0)+(Math.min(1,v/5)-(c.sp||0))*k;
      /* xoay dần ra sau lưng khi đang đi; đi ngược về phía máy quay thì không xoay (tránh quay vòng) */
      if(v>.4&&started){let dl=Math.atan2(fp.vx,fp.vz)+Math.PI-c.yaw;dl=Math.atan2(Math.sin(dl),Math.cos(dl));if(Math.abs(dl)<2.5)c.yaw+=dl*Math.min(1,dt*1.05*Math.min(1,v/3))/* xoay chậm hơn (1.7 → 1.05) cho đỡ chóng mặt */}
      tx+=Math.sin(ry)*v*.5;tz+=Math.cos(ry)*v*.5;/* lùi xa (zoom ra) thì ngẩng dần máy quay lên */const pt=.46+Math.max(0,Math.min(1,c.zoom-1.2))*Math.max(0,P0-.46);if(c.pitch>pt||c.zoom>1.2&&c.pitch<pt)c.pitch+=(pt-c.pitch)*Math.min(1,dt*(c.pitch<pt?2.5:.8));
      /* khoảng cách giữ nguyên (cây chắn thì rừng ẩn cây đó đi), góc nhìn chỉ rộng ra chút khi chạy: trên điện thoại kéo gần/xa liên tục rất khó chịu */
      D*=.95;cm.fov=48+3*c.sp}else cm.fov=48;
    c.T.lerp(tmp.set(tx,ty,tz),.1);c.D+=(D-c.D)*.08;const cp=Math.cos(c.pitch);
    /* Lúc vào đảo: xoay máy quay sang hướng ít cây che nhất (một lần). Khoảng cách chỉ đổi khi bé tự zoom:
       không tự kéo gần/xa theo cây cối nữa (trên điện thoại máy quay cứ gần lại xa rất khó chơi) */
    if(!over&&(NET.role||solo||LAY.split)&&!c.aimed&&started&&c.T.distanceTo(tmp)<1.5){c.aimed=1;c.yaw=camBestYaw(c,D)}
    cm.position.set(c.T.x+Math.sin(c.yaw)*cp*c.D,c.T.y+Math.sin(c.pitch)*c.D,c.T.z+Math.cos(c.yaw)*cp*c.D);
    const gh=hAt(cm.position.x,cm.position.z)+1.5;if(cm.position.y<gh)cm.position.y=gh;if(fp)cm.position.y+=Math.sin(t*8.5)*.05*c.sp;cm.lookAt(c.T.x,c.T.y+1+Math.max(0,.9-c.pitch)*1.6,c.T.z)}
  const ct=LAY.split&&!over?tmp.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2):CS[0].T;
  const sr=Math.min(85,Math.max(30+CS[0].D*.6,LAY.split?d/2+26:0));Object.assign(sun.shadow.camera,{left:-sr,right:sr,top:sr,bottom:-sr});sun.shadow.camera.updateProjectionMatrix();
  sun.position.copy(ct).addScaledVector(SUNDIR,80);sun.target.position.copy(ct);
  /* vẽ từng khung nhìn */
  R.shadowMap.needsUpdate=true;const H=innerHeight;R.setScissorTest(LAY.split);
  for(const i of views()){const r=rectOf(i),cm=cams[i],gy=H-(r.y+r.h);R.setViewport(r.x,gy,r.w,r.h);R.setScissor(r.x,gy,r.w,r.h);
    scene.fog.near=40+CS[i].D;scene.fog.far=130+CS[i].D*1.6;
    /* Không vẽ gì xa hơn sương mù (ở đó mọi thứ đã chìm hết vào màu sương): hình như cũ mà bớt draw call, nhất là góc nhìn
       thấp thấy tới chân trời. Bầu trời và mặt trời thu vào trong tầm nhìn đó (mặt trời giữ nguyên cỡ nhìn thấy) */
    /* máy quay lùi cao (zoom ra, toàn cảnh): chim và bướm chỉ còn là chấm nhỏ, mỗi con 2-3 draw call nên không vẽ */const hiCam=cm.position.y>30;for(const b of birds)b.g.visible=!hiCam;for(const f of flies)f.g.visible=!hiCam;for(const f of prints)if(f.t>0)f.m.layers.set(hiCam?1:0);/* dấu chân: mỗi vết một draw call */
    cullStatic(cm);signFit(cm);const F=scene.fog.far+20,sd=Math.min(300,F*.8);cm.far=F;cm.aspect=r.w/r.h;cm.updateProjectionMatrix();
    sky.position.copy(cm.position);sky.scale.setScalar(Math.min(1,F*.9/400));sunDisc.position.copy(cm.position).addScaledVector(SUNDIR,sd);sunDisc.scale.setScalar((sunDisc.userData.s||90)*sd/300);
    R.render(scene,cm)}}
function stepFx(dino,i,k,small){const g=dino.g,ry=g.rotation.y,sc=g.scale.x,s=i?1:-1,c=Math.cos(ry),sn=Math.sin(ry);
  const fx=g.position.x+c*s*.5*sc+sn*.25*sc,fz=g.position.z-sn*s*.5*sc+c*.25*sc;footprint(fx,fz,ry,sc);
  const pos={x:fx,y:g.position.y,z:fz};if(Math.hypot(fx-LAKE.x,fz-LAKE.z)<LAKE.r+.9){FX.wake(fx,WATER_Y+.05,fz);SFX.splash(panOf(pos),.4)}else FX.dust(fx,g.position.y,fz,small?1:3);
  small?SFX.tiny(volOf(pos),panOf(pos)):SFX.step(k*volOf(pos),panOf(pos))}
function update(dt){tSec+=dt;
  for(const p of P){if(p.off)continue;if(NET.role&&p.i!==NET.me){remoteStep(p,dt);continue}const[ix,iz]=input(p),sp=(6.4-2.8*p.d.tired+(has(p,'boots')?1.4:0)+(p.skating?1.1:0))*BUF.spd(p)*(CHM.spd?CHM.spd(p):1);p.vx+=(ix*sp-p.vx)*Math.min(1,dt*9);p.vz+=(iz*sp-p.vz)*Math.min(1,dt*9);
    const g=p.d.g,v=Math.hypot(p.vx,p.vz);g.position.x+=p.vx*dt;g.position.z+=p.vz*dt;push(g.position,.9,has(p,'float'));g.position.y=hAt(g.position.x,g.position.z);
    if(v>.3)turn(g,Math.atan2(p.vx,p.vz),Math.min(1,dt*10));animDino(p.d,v,dt,(i,k)=>stepFx(p.d,i,k));
    if(!p.busy)p.food=Math.max(0,p.food-dt*1.05*(has(p,'scarf')?.65:1)*coldK(p)*BUF.hun(p));moodFx(p,dt);p.cd=Math.max(0,p.cd-dt);p.cand=findCand(p);
    const m=markers[p.i],show=!!p.cand&&!p.busy&&!(solo&&p.i);m.g.visible=m.r.visible=show;
    if(show){const c=p.cand.pos,big2=p.cand.type==='big',y=c.y||hAt(c.x,c.z);m.g.position.set(c.x+(p.i?.4:-.4),y+(big2?5.8:3)+Math.sin(tSec*5)*.22,c.z);m.g.rotation.y+=dt*2;
      m.r.position.set(c.x,y+.08,c.z);const s=(big2?2.6:1)*(1+Math.sin(tSec*6)*.08);m.r.scale.setScalar(s)}}
  /* v2: con mồi cách camera trên 26 m (mức Thấp 20 m, đảo rộng nhiều con mồi hơn) thì ẩn chân và bóng: chỉ còn vài điểm ảnh nên không thấy khác, bớt ~5 draw call mỗi con */
  if(V2CH){const cs=LAY.split?cams:[cams[0]];for(const r of prey){const g=r.g.position;let n=false;for(const c of cs){if(c.position.distanceToSquared(g)<(Q==='low'?400:676)){n=true;break}}
    if(r.near!==n){r.near=n;r.legs.forEach(l=>l.visible=n)}if(r.blob)r.blob.visible=SHADOWLESS&&n}}
  if(NET.role==='guest')guestWorld(dt);else for(const r of prey){const g=r.g.position;if(!r.alive){if((r.re-=dt)<=0){const[x,z]=spot(8,prey.indexOf(r)>=28);g.set(x,hAt(x,z),z);r.alive=true;r.g.visible=true}continue}
    let near=null,nd=7;for(const p of P){if(p.busy||p.off||BUF.sneak(p))continue;const dd=dist(p.d.g.position,g);if(dd<nd){nd=dd;near=p}}
    const was=r.fleeing;r.scare=Math.max(0,r.scare-dt);let sp=1.3*r.spd;r.fleeing=!!(near&&(nd<4.5||r.scare));
    if(r.fleeing){r.dir=Math.atan2(g.x-near.d.g.position.x,g.z-near.d.g.position.z);sp=(r.scare?6:3.2)*r.spd;if(!was)SFX.squeak(panOf(g))}
    else if(Math.random()<dt*.6)r.dir+=(Math.random()-.5)*2;
    if(P.some(p=>p.busy&&p.cand&&p.cand.o===r))sp=0;if(r.frz>0){sp=0;r.fleeing=false}
    g.x+=Math.sin(r.dir)*sp*dt;g.z+=Math.cos(r.dir)*sp*dt;const ox=g.x,oz=g.z;push(g,.4);if(ox!==g.x||oz!==g.z)r.dir+=1.5+Math.random();
    turn(r.g,r.dir,Math.min(1,dt*8));r.ph+=dt*sp*5;g.y=hAt(g.x,g.z);r.b.position.y=Math.abs(Math.sin(r.ph*(r.hop?.5:1)))*(r.hop?.25*r.hop:.12);
    r.legs.forEach((l,i)=>l.rotation.x=Math.sin(r.ph+(i%2?Math.PI:0)+(i>1?Math.PI/2:0))*.8);if(r.fleeing&&sp&&Math.random()<dt*6)FX.dust(g.x,g.y,g.z,1)}
  updChests(dt,tSec);
  if(NET.role!=='guest')for(const b of bushes)if(!b.has&&(b.t-=dt)<=0){b.has=true;b.br.visible=true;FX.berry(b.x,b.g.position.y,b.z)}
  if(NET.role!=='guest'&&!CHM.noBig){const g=big.g.position;big.scare=Math.max(0,big.scare-dt);if(Math.random()<dt*.3)big.dir+=(Math.random()-.5)*2;
    const held=P.some(p=>p.busy&&p.cand&&p.cand.o===big)&&!big.scare,sp=held?0:big.scare?4:.9;
    g.x+=Math.sin(big.dir)*sp*dt;g.z+=Math.cos(big.dir)*sp*dt;const ox=g.x,oz=g.z;push(g,2.2);if(ox!==g.x||oz!==g.z)big.dir+=2;g.y=hAt(g.x,g.z);
    turn(big.g,big.dir,dt*2);const prev=Math.sin(big.ph);big.ph+=dt*sp*2.2;const s=Math.sin(big.ph);big.legs.forEach((l,i)=>l.rotation.x=(i===0||i===3?s:-s)*.35);
    big.b.position.y=Math.abs(s)*.08;big.head.rotation.x=Math.sin(tSec*.5)*.1;
    if(sp&&Math.sign(prev)!==Math.sign(s)){SFX.step(.7*volOf(g),panOf(g));FX.dust(g.x,g.y,g.z,3)}}
  babies.forEach(bb=>{const mom=bb.par&&!bb.par.off?bb.par:null,p=mom?mom.d.g:null,k=babies.filter(x=>x.par===bb.par).indexOf(bb),back=2.4+k*1.7,q0=bb.egg?bb.egg.m.position:bb.d.g.position;
    const tx=p?p.position.x-Math.sin(p.rotation.y)*back+(k%2?.9:-.9):q0.x+(k%2?.9:-.9),tz=p?p.position.z-Math.cos(p.rotation.y)*back:q0.z+1;
    const g=bb.d.g,dx=tx-g.position.x,dz=tz-g.position.z,dd=Math.hypot(dx,dz),sp=dd>.4?Math.min(7.5,dd*3):0;
    if(sp){g.position.x+=dx/dd*sp*dt;g.position.z+=dz/dd*sp*dt;turn(g,Math.atan2(dx,dz),Math.min(1,dt*8))}push(g.position,.4);g.position.y=hAt(g.position.x,g.position.z);
    const sc=g.scale.x+(bb.s-g.scale.x)*Math.min(1,dt*3);g.scale.setScalar(sc);animDino(bb.d,sp/1.5,dt,(i,k)=>stepFx(bb.d,i,k,true))});
  eggs.forEach((e,i)=>{if(e.done)return;const ready=P.some(p=>!p.off&&p.food>=50&&dist(p.d.g.position,NESTS[e.n])<5);e.m.rotation.z=ready?Math.sin(tSec*9+i*2)*.15*(Math.sin(tSec*1.5+i)>.3?1:0):0;e.m.position.y=e.y});
  if(!won&&chDone()){won=true;showEnd()}
  ghostTick(dt);evtTick(dt);if(CHM.tick)CHM.tick(dt)
  if((hudT-=dt)<=0){hudT=.15;hud()}}
function hud(){const tch=$('#pad').classList.contains('on');const cards=NET.role?[P[NET.me]]:solo?[P[0]]:[P[0],P[1]];const A=!!NET.role||solo;document.body.classList.toggle('hudA',A&&started);$('#topA').hidden=!(A&&started);
  cards.forEach((p,ci)=>{$('#n'+ci).closest('.pc').style.setProperty('--c',p.hex);$('#n'+ci).textContent=p.name+(p.lv?' - '+LV[p.lv].name:'');$('#f'+ci).style.width=p.food+'%';$('#f'+ci).parentNode.style.display='';{const se=$('#s'+ci),v=p.stars+' sao';if(se.textContent!==v){if(se.textContent){se.classList.remove('pop');void se.offsetWidth;se.classList.add('pop')}se.textContent=v}}const c=p.cand,h=$('#h'+ci);h.style.whiteSpace='';
    if(p.busy){h.className='';h.textContent='Đang trả lời câu hỏi…'}
    else if(p.food<20){h.className='low';h.textContent='Mệt lả vì đói! Tìm đồ ăn ngay.'}
    else if(CHM.warn&&CHM.warn(p)){h.className='low';h.textContent=CHM.warn(p)}
    else{h.className='';h.textContent=(isChief(p)&&others()?'Chúa đảo · ':'')+moodTxt(p)+' · '+(solo&&p.i?'đi theo bạn':c?(tch?'':(ci&&!NET.role?'L':'F')+': ')+(c.lbl||LBL[c.type]):'đi tìm đồ ăn…')}
    const btn=$('#a'+(ci+1));btn.textContent=c?(c.lbl||LBL[c.type]):'Gầm';btn.classList.toggle('idle',!c)});
  const on=P.filter(p=>!p.off);
  {const card=$('#n1').closest('.pc'),lb=!!NET.role;card.classList.toggle('lb',lb);$('#board').hidden=!lb;$('#h1').hidden=lb;$('#s1').style.display=lb?'none':'';
   if(!lb)card.style.setProperty('--c',P[1].hex);
   else{card.style.setProperty('--c','#173a2a');$('#n1').textContent='Trên đảo · '+on.length+'/10';$('#f1').parentNode.style.display='none';$('#bag1').innerHTML='';renderBoard(on)}}
  $('#tot').textContent=on.reduce((t,p)=>t+p.stars,0);const g=babies.length?Math.round(babies.reduce((s,b)=>s+(b.s-.35)/.45,0)/babies.length*100):0;
  $('#eggs').textContent=(CHM.hud&&CHM.hud())||(CHC.goal?Math.min(shells,goalN())+'/'+goalN():babies.length+'/'+GOAL()+(babies.length?' · lớn '+g+'%':''));
  if(A&&started)hudA(cards[0],on,tch);
  document.body.classList.toggle('twopad',$('#pad').classList.contains('on')&&!solo&&!NET.role&&started);const one=solo||!!NET.role;$('#a2').style.display=one?'none':'';$('#st2').style.display=one?'none':''}
let boardSig='',boardRank={},taPn=0;
function hudA(p,on,tch){if(!p)return;const T=(id,v)=>{const e=$(id);if(e.textContent!==v)e.textContent=v};
  $('#taDot').style.background=p.hex;T('#taN',p.name||'Bé');T('#taLv',p.lv?LV[p.lv].name:'');$('#taCw').hidden=!(isChief(p)&&others());if(!$('#taCw').innerHTML)$('#taCw').innerHTML=CROWN;
  $('#taF').style.width=Math.max(0,Math.min(100,p.food))+'%';const torch=CHM.warn?CHM.warn(p):'',low=p.food<20||torch;$('#taFood').classList.toggle('low',low);
  const mk=p.food<20?'food':torch?'torch':'';if(mk!==p._mk){p._mk=mk;if(mk&&!p.busy)toast(mk==='food'?'Mệt lả vì đói! Tìm đồ ăn ngay.':torch)}
  T('#taCh','Ch.'+CH+' ·');T('#taGl',$('#goalL').textContent);T('#taGv',$('#eggs').textContent);
  {const se=$('#taS'),v=String(p.stars);if(se.textContent!==v){if(se.textContent){se.classList.remove('pop');void se.offsetWidth;se.classList.add('pop')}se.textContent=v}}
  $('#taP').hidden=!NET.role;if(NET.role){T('#taPn',on.length+'/'+(DAO?DAO.max:10));if(taPn&&on.length>taPn){const b=$('#taP');b.classList.remove('bump');void b.offsetWidth;b.classList.add('bump')}taPn=on.length;
    const bd=$('#board');if(bd.parentNode!==$('#taB')){if(DAO){const i=document.createElement('p');i.className='taDao';i.textContent='Đảo riêng '+daoFmt(DAO.code)+' · '+daoDesc(DAO);$('#taB').appendChild(i)}$('#taB').appendChild(bd)}bd.classList.add('open')}
  const ah=$('#actHint'),c=p.cand;if(!tch&&c&&!p.busy&&!paused){const v='<kbd>F</kbd>'+(c.lbl||LBL[c.type]||'');if(ah.innerHTML!==v)ah.innerHTML=v;ah.hidden=false}else ah.hidden=true}
$('#taP').onclick=()=>{const b=$('#taB'),o=b.hidden;b.hidden=!o;$('#taP').setAttribute('aria-expanded',o?'true':'false');SFX.click()};
$('#taFood').onclick=()=>{const p=NET.role?P[NET.me]:P[0];if(p)toast(moodTxt(p)+' · no '+Math.round(p.food)+'%')};
addEventListener('pointerdown',e=>{if(!$('#taB').hidden&&!e.target.closest('#topA'))$('#taB').hidden=true,$('#taP').setAttribute('aria-expanded','false')});
const CROWN='<svg viewBox="0 0 24 16" aria-hidden="true"><path d="M2 14L1 3l6 5 5-7 5 7 6-5-1 11z" fill="#ffc83d" stroke="#8a5a00" stroke-width="1.5" stroke-linejoin="round"/></svg>';
function renderBoard(on){const list=on.slice().sort((a,b)=>b.stars-a.stars||a.i-b.i),me=list.findIndex(p=>p.i===NET.me);
  let rows=list.slice(0,5).map((p,k)=>[p,k]);if(me>=5)rows.push([list[me],me]);
  const kids=p=>babies.filter(b=>b.par===p).length;
  const sig=rows.map(([p,k])=>[p.i,k,p.stars,p.name,p.lv,p.col,isChief(p)?1:0,kids(p)].join(':')).join('|')+'#'+list.length;if(sig===boardSig)return;boardSig=sig;
  const box=$('#board');box.innerHTML='';const prev=boardRank;boardRank={};
  rows.forEach(([p,k],n)=>{boardRank[p.i]=k;const r=document.createElement('div');r.className='brow r'+(k+1)+(p.i===NET.me?' me':'')+(prev[p.i]!=null&&prev[p.i]>k?' up':'');
    if(n===5&&k>=5){const gap=document.createElement('div');gap.className='bgap';gap.textContent='…';box.appendChild(gap)}
    const rk=document.createElement('span');rk.className='rk';rk.textContent=k+1;if(k===0){const cw=document.createElement('i');cw.className='cw';cw.innerHTML=CROWN;rk.appendChild(cw)}
    const dot=document.createElement('span');dot.className='bd';dot.style.background=p.hex;
    const nm=document.createElement('span');nm.className='bn';const t=document.createElement('b');t.textContent=p.name;nm.appendChild(t);
    const lv=document.createElement('small');lv.textContent=(p.lv?LV[p.lv].name:'')+(p.i===NET.me?' · bạn':'');nm.appendChild(lv);
    if(isChief(p)){const c=document.createElement('i');c.className='chief';c.title='Chúa đảo';c.innerHTML=CROWN;t.appendChild(c)}
    const kc=kids(p);if(kc){const e=document.createElement('em');e.className='kids';e.textContent=kc+' con';nm.appendChild(e)}
    const st=document.createElement('span');st.className='bs';st.textContent=p.stars;
    r.append(rk,dot,nm,st);box.appendChild(r)});
  if(list.length<2){const w=document.createElement('div');w.className='bwait';w.textContent='Chờ bạn ở máy khác vào…';box.appendChild(w)}box.classList.toggle('many',list.length>2)}
/* Khủng long con của bé về Tổ riêng: lúc bé từ màn chơi về Tổ (chưa xong chương) và lúc xong chương. Ghi vào hàng chờ trên máy
   (dinoNestQ:<mã>); dino/ch/home.js gửi lên máy chủ khi bé vào Tổ. Bé vẫn theo mẹ trên đảo. dinoNestSent:<mã> nhớ mỗi đảo đã gửi
   mấy bé (theo thứ tự nở) để về Tổ rồi quay lại chơi, xong chương không gửi trùng; xong chương thì xoá số đếm (lượt chơi mới nở lại từ đầu). */
const nestIk=()=>CH+'|'+(NET.role?(DAO&&DAO.code)||'pub':'local'+(solo?1:2));
/* chơi lại từ đầu (không tiếp tục bản lưu): đảo mới, đếm lại từ 0 */
function nestReset(){P.forEach(p=>{if(!p||!p.code)return;const sk='dinoNestSent:'+p.code,sent=LS.get(sk);if(sent&&nestIk() in sent){delete sent[nestIk()];LS.set(sk,sent)}})}
function nestSend(p,end){if(!p||!p.code||HOME)return 0;const all=babies.filter(b=>b.pc?b.pc===p.code:b.par===p),sk='dinoNestSent:'+p.code,sent=LS.get(sk)||{},
  ik=nestIk(),rest=all.filter(b=>!b.fresh),n0=Math.min(+sent[ik]||0,rest.length),mine=rest.slice(n0).concat(all.filter(b=>b.fresh&&!b.nq));
  mine.forEach(b=>{if(b.fresh)b.nq=1});sent[ik]=all.length/* xong chương cũng giữ số đã gửi: bấm Chơi tiếp rồi Về Tổ không gửi trùng; lượt chơi mới thì nestReset đếm lại */;LS.set(sk,sent);if(!mine.length)return 0;
  const k='dinoNestQ:'+p.code,q=(LS.get(k)||[]).concat(mine.map(b=>({kind:b.kind||p.kind||'rex',col:b.col??p.col??0,s:r2(b.s)})));LS.set(k,q.slice(-80));return mine.length}
function showEnd(){if(!NET.role)paused=true;try{window.pwaTip&&pwaTip($('#pwaTipE'))}catch(e){}$('#endH').textContent=CHC.end;
  {const mine=P.filter(p=>!p.off&&(!NET.role||p.i===NET.me)),nb=[];mine.forEach(p=>{const had=badgesOf(p.code).includes(CH);giveBadge(p);if(!had)nb.push(p.name)});saveAll(true);
   mine.forEach(p=>{const n=nestSend(p,1);if(n)setTimeout(()=>toast(n+' khủng long con của '+p.name+' đã về Tổ riêng. Vào Tổ của tôi để thăm nhé!',p.i),2500)});
   const bx=$('#endBadge');bx.innerHTML='';const b=document.createElement('div');b.className='badge big';b.innerHTML='<i>'+CH+'</i><span><b>Huy hiệu: '+BADGE[CH]+'</b><small>'+(nb.length?'Mới cho '+nb.map(x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')).join(', '):'Đã có từ trước')+'</small></span>';bx.appendChild(b);
   $('#cert').hidden=!CHC.cert}
  const rw=ITEMS.find(it=>it.rw===CH);if(rw)P.filter(p=>!p.off&&(!NET.role||p.i===NET.me)).forEach(p=>{if(!has(p,rw.id)){gain(p,rw.id);bagHud(p)}});if(rw)saveAll(true);
  {const b=$('#nextCh'),m=$('#nextMsg'),lockd=!!(DAO&&DAO.ch&&NET.role),n=lockd?CH:CH+1;b.hidden=m.hidden=true;if(!lockd&&!CHS[n])try{localStorage.setItem('dinoUnlEnd',CH)}catch(e){}if(CHS[n]){if(!lockd)unlock(n);b.textContent='Sang chương '+n+': '+CHS[n].n;
    if(!NET.role){b.hidden=false;b.onclick=()=>{saveAll(true);gotoCh(n,{m:'local',n:solo?1:2})}}
    else if(!DAO){b.hidden=false;b.onclick=()=>{b.disabled=true;saveAll(true);gotoCh(n,{m:'on'})}}
    else if(NET.role==='host'){b.hidden=false;b.textContent=lockd?'Cả đảo chơi lại chương '+n:'Đưa cả đảo sang chương '+n+': '+CHS[n].n;b.onclick=async()=>{b.disabled=true;saveAll(true);send({t:'ch',ch:n});
      let put=null;try{put=fetch(SYNC_URL,{method:'PUT',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({v:1,ep:window.DINO_EPOCH||'',t:Date.now(),ch:n,players:[...NET.store.values()].slice(-60)})}).catch(()=>{})}catch(e){}
      await Promise.race([put,new Promise(r=>setTimeout(r,1200))]);setTimeout(()=>gotoCh(n,{m:'on'}),400)}}
    else{m.hidden=false;m.textContent=lockd?'Chờ chúa đảo cho cả đảo chơi lại chương '+n+'.':'Chờ chúa đảo đưa cả đảo sang chương '+n+': '+CHS[n].n+'.'}}}SFX.good();for(let i=0;i<60;i++){const c=document.createElement('i');c.className='confetti';c.style.left=Math.random()*100+'vw';c.style.background=['#ffd23f','#ff8ec6','#7fc8ff','#8be06a','#ff8a3d','#b99cff'][i%6];c.style.animationDelay=Math.random()*1.5+'s';c.style.setProperty('--r',(Math.random()*720-360)+'deg');$('#end').appendChild(c);setTimeout(()=>c.remove(),5000)}const on=P.filter(p=>!p.off);on.forEach(roar);$('#end').hidden=false;$('#endTxt').textContent='Cả đội được '+on.reduce((t,p)=>t+p.stars,0)+' sao ('+on.map(p=>p.name+' '+p.stars).join(', ')+').'+(ITEMS.some(it=>it.rw===CH)?' Phần thưởng: '+ITEMS.find(it=>it.rw===CH).n+' cho mỗi khủng long!':'');
  const e=$('#endMiss');e.innerHTML='';if(missed.size){const h=document.createElement('b');h.textContent='Cần ôn lại:';const ul=document.createElement('ul');
    [...missed.values()].forEach(v=>{const li=document.createElement('li');li.textContent=v;ul.appendChild(li)});e.append(h,ul)}
  else e.textContent='Không sai câu nào. Quá giỏi!'}
$('#again').onclick=()=>{saveAll(true);gotoCh(CH,{scr:'scrMap'})};$('#cert').onclick=showCert;$('#certX').onclick=()=>{$('#certOv').hidden=true};$('#certPrint').onclick=()=>window.print();
$('#keep').onclick=()=>{$('#end').hidden=true;paused=false};
$('#again').textContent='Về bản đồ';
/* Đồ họa: mặc định Cao. Bé tự chọn thì giữ nguyên, không bao giờ tự đổi.
   Chưa chọn thì chỉ tự hạ khi máy chậm thật: bỏ qua 8 giây đầu (đang dựng đảo, nạp shader),
   đo từng đợt 4 giây, hạ khi 2 đợt liền dưới 22 khung/giây; trang bị ẩn thì không tính. */
const V2D={t0:0,n:0,cur:0,up:0};
/* Đồ hoạ: low (Thấp) · high (Cao) · ultra (Rất cao: độ phân giải đầy đủ của màn hình, bóng 2048, không tự hạ) */
let Q='ultra',qManual=false;/* mặc định Rất cao */try{const v=localStorage.getItem('dinoQm');if(v==='high'||v==='low'||v==='ultra'){Q=v;qManual=true}else if(sessionStorage.getItem('dinoQa')==='low')Q='low'}catch(e){}
let fpsN=0,fpsT=0,autoDone=qManual,fpsBad=0;
function applyQ(){const ul=Q==='ultra',hi=Q!=='low',dpr=devicePixelRatio||1;R.setPixelRatio(ul?Math.min(dpr,3):hi?Math.min(dpr,LAY.split?1.5:2):1);V2D.cur=0;
  const ms=ul?2048:hi?(coarse?1024:2048):1024;if(sun.shadow.mapSize.x!==ms){sun.shadow.mapSize.set(ms,ms);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
  grassIM.forEach((m,i)=>m.count=hi?GRASS_N[i]:Math.floor(GRASS_N[i]*(V2CH?.25:.4)));
  lodTick.far=undefined;
  /* v2 mức Thấp: hoa rải ngẫu nhiên nên lấy 35% đầu danh sách vẫn đều khắp đảo */
  if(V2CH)flowerIM.forEach(m=>m.count=hi?m.userData.n:Math.floor(m.userData.n*.35));
  /* v2: mức Thấp tắt shadow map, bật bóng tròn giả; mức Cao ngược lại */
  if(V2CH&&SHADOWLESS!==!hi){SHADOWLESS=!hi;R.shadowMap.enabled=hi;sun.castShadow=hi;BLOBS.forEach(b=>b.visible=SHADOWLESS);scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.needsUpdate=true)})}
  $('#qlt .lb').textContent='Đồ họa: '+(ul?'Rất cao':hi?'Cao':'Thấp');layout()}
$('#qlt').onclick=()=>{Q=Q==='low'?'high':Q==='high'?'ultra':'low';autoDone=qManual=true;try{localStorage.setItem('dinoQm',Q);sessionStorage.removeItem('dinoQa')}catch(e){}applyQ();SFX.click()};
/* v2: mức Cao tự hạ/tăng độ phân giải (DPR) theo tốc độ khung hình để luôn mượt, trước khi phải xuống mức Thấp */
function v2Dpr(now){if(Q!=='high'||paused||document.hidden){V2D.t0=0;return}const mx=Math.min(devicePixelRatio||1,LAY.split?1.5:2);if(mx<=1)return;
  if(!V2D.t0){V2D.t0=now;V2D.n=0;if(!V2D.cur)V2D.cur=R.getPixelRatio();return}V2D.n++;const el=now-V2D.t0;if(el<2000)return;
  const f=V2D.n*1000/el;V2D.t0=0;let d=V2D.cur;if(f<48&&d>1)d=Math.max(1,d-.25);else if(f>58&&d<mx&&V2D.up<6){d=Math.min(mx,d+.25);V2D.up++}
  if(d!==V2D.cur){V2D.cur=d;R.setPixelRatio(d);layout()}}
let fps0=0;function watchFps(){if(autoDone||paused||Q==='low'||document.hidden||tSec<8){fps0=0;return}const now=performance.now();if(!fps0){fps0=now;fpsN=0;fpsT=0;return}
  if(now-fps0-fpsT*1000>500){fps0=0;return}/* khung bị ngắt quãng (chuyển tab, hộp thoại) thì đo lại */
  fpsN++;fpsT=(now-fps0)/1000;if(fpsT>=4){const f=fpsN/fpsT;fps0=0;fpsT=0;
  if(f<22){if(++fpsBad>=2){Q='low';autoDone=true;try{sessionStorage.setItem('dinoQa','low')}catch(e){}applyQ();toast('Máy hơi chậm nên game đã tự giảm đồ họa. Bấm "Đồ họa" để đổi lại.')}}else{fpsBad=0;if(tSec>40)autoDone=true}}}
/* ================= Định danh & lưu tiến độ ================= */
/* Lớp 1: mỗi bé có một mã (cũng là mã khôi phục) cất trong trình duyệt.
   Lớp 2: tự lưu hồ sơ bé + đảo (chế độ một máy) vào trình duyệt.
   Lớp 3: sao lưu hồ sơ lên Cloudflare: /player/<mã>; nhập mã ở máy khác để chơi tiếp. */
const CODE_AB='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newCode(){const a=new Uint8Array(8);try{crypto.getRandomValues(a)}catch(e){for(let i=0;i<8;i++)a[i]=Math.random()*256}let s='';a.forEach((v,i)=>{s+=CODE_AB[v%CODE_AB.length];if(i===3)s+='-'});return s}
const normCode=c=>{const x=(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');return x.length===8?x.slice(0,4)+'-'+x.slice(4):''};
const LS={get(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const PROF_URL=c=>'https://sync.tway.dev/player/'+encodeURIComponent(c);
function profOf(p){return{v:1,ep:window.DINO_EPOCH||'',t:Date.now(),st:statSum(statOf(p.code)),bd:badgesOf(p.code),sk:streakOf(p.code),dq:dailyOf(p.code),code:p.code,name:p.name,lv:p.lv,kind:p.kind,col:p.col,stars:p.stars,food:Math.round(p.food),items:p.items.slice(),hid:(p.hid||[]).slice(),ir:p.ir||''}}
function saveProf(p,cloud){if(!p||!p.code)return;const d=profOf(p);LS.set('dinoProf:'+p.code,d);
  const cs=JSON.stringify([d.items,d.hid,d.stars,d.name,d.kind,d.col,d.lv,d.bd,d.st&&d.st.n,d.sk,d.dq]);if(cloud&&cs!==p.cloudSig){if(p.cloudOk===false){LS.set('dinoProfDirty:'+p.code,1);return}p.cloudSig=cs;putProf(p.code,d)}}
/* Gửi hồ sơ lên mạng. Máy chủ từ chối ghi 2 lần trong 10 giây (429): khi đó thử lại sau 11 giây với bản mới nhất trong máy.
   Cờ dinoProfDirty giữ lại hồ sơ chưa gửi được (tải lại trang, mất mạng) để lần mở game sau gửi tiếp. */
function putProf(code,d){LS.set('dinoProfDirty:'+code,1);
  fetch(PROF_URL(code),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(d),keepalive:true}).then(r=>{if(r.ok)LS.del('dinoProfDirty:'+code);
    else if(r.status===429){clearTimeout(putProf[code]);putProf[code]=setTimeout(()=>{const x=LS.get('dinoProf:'+code);if(x)putProf(code,x)},11000)}}).catch(()=>{})}
setTimeout(()=>{try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('dinoProfDirty:')){const c=k.slice(14),x=LS.get('dinoProf:'+c);if(x&&!(typeof P!=='undefined'&&P&&P.some(q=>q&&q.code===c&&q.cloudOk===false)))putProf(c,x)}}}catch(e){}},3000);
/* Tự định dạng mã khi gõ: viết hoa, bỏ ký tự lạ, thêm gạch sau 4 ký tự */
function codeFmt(el,n){if(!el||el.dataset.fmt)return;el.dataset.fmt=1;el.setAttribute('autocapitalize','characters');el.setAttribute('inputmode','text');el.maxLength=n+1;
  el.addEventListener('input',()=>{const x=el.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,n),v=x.length>4?x.slice(0,4)+'-'+x.slice(4):x;if(v!==el.value){el.value=v;try{el.setSelectionRange(v.length,v.length)}catch(e){}}})}
async function fetchProf(code){try{const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),8000);const r=await fetch(PROF_URL(code),{cache:'no-store',signal:ac.signal});clearTimeout(tm);if(!r.ok)return undefined;const d=await r.json();return d&&d.v===1?d:null}catch(e){return undefined}}
/* late=true: hồ sơ trên mây đến sau khi bé đã vào chơi: không đè phần đang chơi (đồ ăn), chỉ lấy đồ cất/mặc khi bản mây mới hơn bản trong máy */
function restoreStats(p,d,late){if(!d)return false;const lt=late&&late.t0!=null?late.t0:null;if(late){const t=lt!=null?lt:(LS.get('dinoProf:'+p.code)||{}).t||0;d=Object.assign({},d,{food:0});if(!((d.t||0)>t))delete d.hid}try{const ls=streakOf(p.code);if(d.sk&&d.sk.last&&(d.sk.last>ls.last||(d.sk.last===ls.last&&d.sk.n>ls.n)))LS.set('dinoStreak:'+p.code,d.sk);
    const lq=dailyOf(p.code);if(d.dq&&d.dq.d===lq.d){const sum=q=>q.q.reduce((a,x)=>a+x.c,0);if(sum(d.dq)>sum(lq))LS.set('dinoDaily:'+p.code,d.dq)}}catch(e){}if(d.st&&d.st.n>(statOf(p.code).n||0))statSave(p.code,statFromSum(d.st));if(d.bd&&d.bd.length){const b=badgesOf(p.code);d.bd.forEach(x=>{if(!b.includes(x))b.push(x)});b.sort((x,y)=>x-y);LS.set('dinoBadges:'+p.code,b)}/* Sao tiêu được (xây vườn...) nên không lấy số lớn hơn: bản mây mới hơn bản trong máy lúc mở game thì lấy sao trên mây
     cộng phần bé kiếm/tiêu từ lúc mở game; bản trong máy mới hơn thì giữ nguyên (máy này vừa tiêu sao mà mây chưa kịp ghi) */
  if(lt!=null){if((d.t||0)>lt)p.stars=Math.max(0,(d.stars||0)+(p.stars-(late.s0||0)))}else p.stars=Math.max(p.stars,d.stars||0);if(d.food)p.food=d.food;
  if(d.ir&&d.ir!==(p.ir||'')){itemsClear(p);p.ir=d.ir}else if(d.ir)p.ir=d.ir;
  {const re=hidSet(p,d.hid);(d.items||[]).forEach(id=>{if(ITEMS.some(it=>it.id===id)&&!has(p,id)){p.items.push(id);if(!re&&worn(p,id))equip(p.d,id)}});if(re)redress(p)}bagHud(p);return(d.stars||0)>0||(d.items||[]).length>0}
/* Túi đồ bị làm trống theo lệnh dọn của máy chủ (đồ bị lẫn giữa các bé trên đảo chung trước 11/12/2026): gỡ cả đồ đang đeo */
function itemsClear(p){if(!p.items.length)return;p.items=[];p.hid=[];const k=p.kind,c=p.col;p.kind=null;setLook(p,k,c);setTag(p);bagHud(p)}
/* Đảo của chế độ một máy */
/* Đảo một máy lưu riêng theo từng bé (mã bé), để đổi bé trên cùng máy thì mỗi bé có đảo của mình. Hai người: theo cặp mã của hai bé */
const saveKids=(s,home)=>{const a=(PL[0]||{}).code||'',b=(PL[1]||{}).code||'';return home||s?a:a&&b?a+'+'+b:''};
const saveBase=s=>HOME?'dinoSave:home':'dinoSave:'+(s?'solo':'duo')+(CH>1?':c'+CH:'');
const saveKey=s=>{const k=saveKids(s,HOME);return saveBase(s)+(k?':'+k:'')};
function localWorld(){return{v:1,t:Date.now(),ch:CH,sh:shells,dr:[DR.r,DR.h],sd:[P[0].seed||0,P[1].seed||0],pl:chPl(),cx:chSnap(),fl:FLG.slice(),won,eggs:eggs.map(e=>e.done?1:0),babies:babies.map(b=>({ei:eggs.indexOf(b.egg),pi:b.par?b.par.i:0,kind:b.kind||(b.par&&b.par.kind),col:b.col??(b.par&&b.par.col),s:r2(b.s)})),
  bush:bushes.map(b=>b.has?1:0),chest:chests.map(c=>[r2(c.g.position.x),r2(c.g.position.z),c.on?1:0]),big:[r2(big.g.position.x),r2(big.g.position.z)],
  pos:[0,1].map(i=>{const g=P[i].d.g;return[r2(g.position.x),r2(g.position.z),r2(g.rotation.y)]})}}
function restoreLocal(s){if(!s)return;won=!!s.won;shells=s.sh||0;castleUpd();chApply(s);flagsSet(s.fl);drSet(s.dr);(s.sd||[]).forEach((v,i)=>{if(P[i])P[i].seed=v});
  (s.bush||[]).forEach((h,i)=>{const b=bushes[i];if(b){b.has=!!h;b.br.visible=!!h;if(!h)b.t=10}});
  (s.chest||[]).forEach(([x,z,on],i)=>{const c=chests[i];if(!c)return;c.g.position.set(x,hAt(x,z),z);c.on=!!on;c.g.visible=!!on;c.lid.rotation.x=0;if(!on)c.t=15});
  if(s.big)big.g.position.set(s.big[0],hAt(s.big[0],s.big[1]),s.big[1]);
  (s.pos||[]).forEach(([x,z,ry],i)=>{const g=P[i]&&P[i].d.g;if(g){g.position.set(x,hAt(x,z),z);g.rotation.y=ry;CS[i].T.copy(g.position)}});
  (s.babies||[]).forEach(b=>{const e=eggs[b.ei]&&!eggs[b.ei].done?eggs[b.ei]:eggs.find(z=>!z.done);if(!e)return;e.done=true;e.m.visible=false;
    const par=P[b.pi]||P[0],d=makeDino(...COLS[COLS[b.col]?b.col:0],null,b.kind),g=par.d.g.position;d.g.position.set(g.x-1.5,hAt(g.x-1.5,g.z-1.5),g.z-1.5);d.g.scale.setScalar(b.s||.35);scene.add(d.g);
    babies.push({d,par,pname:par.name,pc:par.code||'',kind:b.kind,col:COLS[b.col]?b.col:0,s:b.s||.35,egg:e})})}
function saveAll(cloud){if(!started)return;if(NET.role){saveProf(P[NET.me],cloud);if(NET.role==='host')try{const s=snapshot(),g=snapSigOf(s);if(g!==snapSig&&g!==pushSnap.kept){pushSnap.kept=g;islKeep(s)}}catch(e){}}else{saveProf(P[0],cloud);if(!solo)saveProf(P[1],cloud);LS.set(saveKey(solo),localWorld())}}
let saveT=3,cloudN=5;
/* đếm theo giờ thật (không theo dt đã chặn 0,05 s/khung): máy vẽ chậm vẫn lưu đúng 10 giây một lần; tối đa 1 giây mỗi khung
   để tab ẩn quay lại không tính cả quãng ẩn */
let saveW=0;function saveTick(){const now=performance.now(),rdt=saveW?Math.min((now-saveW)/1000,1):0;saveW=now;if(!started||paused)return;if((saveT-=rdt)>0)return;saveT=10;cloudN=(cloudN+1)%6;saveAll(cloudN===0)}
addEventListener('pagehide',()=>saveAll(true));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveAll(true)});

let PL=[{name:'',lv:LK,kind:'rex',col:0},{name:'',lv:LK,kind:'rex',col:1}];
/* Bé mới (chưa lưu gì): khủng long và màu ngẫu nhiên */
let plNew=false;try{plNew=!localStorage.getItem('dinoPl')}catch(e){}
if(plNew){const ks=Object.keys(KINDS);PL[0].kind=ks[Math.random()*ks.length|0];PL[0].col=Math.random()*COLS.length|0;if(PL[0].col===1)PL[1].col=0}
try{const v=JSON.parse(localStorage.getItem('dinoPl')||'null');if(v&&v.length===2)PL=v.map((r,i)=>Object.assign({kind:'rex',col:i},r))}catch(e){}
const plSave=()=>{try{localStorage.setItem('dinoPl',JSON.stringify(PL))}catch(e){}};if(plNew)plSave();/* lưu ngay để tải lại không đổi khủng long */
/* Tên tự động cho bé mới (bé đổi được), tối đa 10 ký tự */
const NAMEMAX=10,NICK=['Nấm','Bơ','Mít','Xoài','Kem','Sóc','Thỏ','Gấu','Mây','Na','Bông','Cam','Đậu','Sữa','Cún','Mèo','Táo','Nho','Su','Bin'],NADJ=['Cute','Xinh','Vui','Ngầu','Nhí','Mini','Pro'],NEMO=['🥳','🦖','🌟','🍀','🌈','🐣','🍓','🎈','🐼','🦕'];
const nameFix=v=>[...String(v||'').replace(/\s+/g,' ').trimStart()].slice(0,NAMEMAX).join('');
const autoName=avoid=>{const r=a=>a[Math.random()*a.length|0];for(let k=0;k<30;k++){const n=r(NICK)+' '+r(NADJ)+' '+r(NEMO);if([...n].length<=NAMEMAX&&n!==avoid)return n}return 'Nấm Cute 🥳'};
PL.forEach((r,i)=>{if(!normCode(r.code))r.code=newCode();r.name=nameFix(r.name).trim();if(!r.name||/^Bé (Nấm|Bơ|Mít|Xoài|Kem|Sóc|Thỏ|Gấu|Mây|Na|Bông|Cam|Đậu|Sữa|Cún|Mèo|Táo|Nho|Su|Bin)$/.test(r.name)&&!r.named)r.name=autoName(i?PL[0].name:'')});plSave();
/* Đảo lưu trước khi tách theo bé (khoá không có mã bé): chuyển cho bé đang chọn trên máy (một lần) */
try{const ks=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&/^dinoSave:(solo|duo|home)(:c\d+)?$/.test(k))ks.push(k)}
  ks.forEach(k=>{const t=k.startsWith('dinoSave:duo')?saveKids(false):saveKids(true,1);if(!t)return;const n=k+':'+t;if(!localStorage.getItem(n))localStorage.setItem(n,localStorage.getItem(k));localStorage.removeItem(k)})}catch(e){}
[0,1].forEach(i=>{const r=$('#pl'+i),ctl=document.createElement('div');ctl.className='ctl';while(r.firstChild)ctl.appendChild(r.firstChild);r.appendChild(ctl);
  const cd=document.createElement('div');cd.className='code';cd.innerHTML='<div class="bdg"></div><span>Mã của bé: <b class="cv"></b></span><button class="lnk sw2">Nhập mã khác</button><span class="cin" hidden><input class="ci" maxlength="9" placeholder="VD: 7F3A-K9QD" autocomplete="off"><button class="lnk get">Lấy lại</button></span><small class="cm"></small>';ctl.appendChild(cd);
  cd.querySelector('.sw2').onclick=()=>{const c=cd.querySelector('.cin');c.hidden=!c.hidden;if(!c.hidden)cd.querySelector('.ci').focus()};
  cd.querySelector('.ci').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')cd.querySelector('.get').click()});
  cd.querySelector('.get').onclick=async e=>{const b=e.currentTarget;if(b.dataset.busy)return;b.dataset.busy=1;b.style.opacity='.55';const ok=await claimCode(i,cd.querySelector('.ci').value,cd.querySelector('.cm'));delete b.dataset.busy;b.style.opacity='';if(ok)cd.querySelector('.cin').hidden=true};if(i===0)cd.hidden=true;
  const cv=document.createElement('canvas');cv.className='pv';cv.width=360;cv.height=300;cv.title='Bấm để nghe khủng long gầm';r.appendChild(cv);
  cv.addEventListener('click',()=>{SFX.init();const d=PV.d[i];if(d){d.roar=1.1;SFX.voice(d.kind,0)}})});
/* Lấy lại hồ sơ bé bằng mã (dùng ở thẻ bé trang đầu và ô mã của người chơi 2) */
async function claimCode(i,raw,m){const code=normCode(raw);m.classList.remove('bad');if(!code){m.textContent='Mã cần đủ 8 chữ hoặc số, ví dụ 7F3A-K9QD.';m.classList.add('bad');return false}
  m.textContent='Đang tìm…';const t0=Date.now();let d=(await fetchProf(code))||LS.get('dinoProf:'+code);const w=600-(Date.now()-t0);if(w>0)await new Promise(r=>setTimeout(r,w));if(!d){m.textContent='Không tìm thấy mã '+code+'. Kiểm tra lại từng chữ nhé.';m.classList.add('bad');return false}
  LS.set('dinoProf:'+code,d);Object.assign(PL[i],{code,name:nameFix(d.name||PL[i].name).trim(),lv:LV[d.lv]?d.lv:PL[i].lv,kind:KINDS[d.kind]?d.kind:PL[i].kind,col:COLS[d.col]?d.col:PL[i].col});plSave();lvSync();
  m.textContent='Đã lấy lại hồ sơ của '+(d.name||'bé')+(d.stars?' ('+d.stars+' sao)':'')+'.';SFX.init();SFX.good();try{mapSum()}catch(e){}return true}
const PV={R:null,scene:new THREE.Scene(),cam:new THREE.PerspectiveCamera(30,1.2,.1,100),d:[null,null],key:['',''],t:0,acc:0};
/* v2: ảnh xem trước ở menu dùng cùng bộ đèn style-cartoon với đảo (LOOK: key ấm + fill trời/đất + rim trắng).
   Renderer xem trước là context WebGL riêng nên không dùng chung IBL của đảo: cộng phần IBL vào đèn fill. */
function v2Lights(s){const K=V2.LOOK.lights,dir=(o,L)=>{const e=L.elevationDeg*Math.PI/180,a=L.azimuthDeg*Math.PI/180;o.position.set(Math.cos(e)*Math.sin(a),Math.sin(e),Math.cos(e)*Math.cos(a)).multiplyScalar(8);s.add(o)};
  s.add(new THREE.HemisphereLight(K.fill.sky,K.fill.ground,K.fill.intensity+V2.LOOK.environmentIntensity*4));dir(new THREE.DirectionalLight(K.key.color,K.key.intensity),K.key);dir(new THREE.DirectionalLight(K.rim.color,K.rim.intensity*1.6),K.rim)}
function pvRenderer(){try{PV.R=window.__dinoPVR||(window.__dinoPVR=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}));PV.R.setPixelRatio(1);PV.R.setSize(360,300,false);PV.R.toneMapping=THREE.ACESFilmicToneMapping;PV.R.toneMappingExposure=V2CH?V2.LOOK.toneMapping.exposure:1.05}catch(e){PV.R=false}}
{const s=PV.scene;if(V2CH)v2Lights(s);else{s.add(new THREE.HemisphereLight(0xffffff,0x6a8a4a,1.05*Math.PI));const l=new THREE.DirectionalLight(0xfff3d6,1.3*Math.PI);l.position.set(3,7,5);s.add(l)}
 const gd=new THREE.Mesh(new THREE.CircleGeometry(3.4,48),new THREE.MeshStandardMaterial({color:0x8fcf63,roughness:1}));gd.rotation.x=-Math.PI/2;s.add(gd);
 for(let k=0;k<26;k++){const a=k*2.4,r=1.6+(k%5)*.35,b=new THREE.Mesh(new THREE.ConeGeometry(.05,.35,3),new THREE.MeshStandardMaterial({color:0x4f9a35,roughness:1}));b.position.set(Math.cos(a)*r,.17,Math.sin(a)*r);s.add(b)}}
/* Ảnh nhỏ của từng loài theo màu đang chọn, để bé nhìn hình mà chọn */
const KT={c:{},S:null,cam:new THREE.PerspectiveCamera(32,4/3,.1,100)};
/* Vẽ ảnh nhỏ tốn ~2 giây trên máy chậm (thêm một máy vẽ WebGL, dịch shader, đọc ảnh): giữ trong sessionStorage để đổi chương
   (tải lại trang) không vẽ lại; lúc dựng đảo thì chỉ lấy ảnh đã giữ (only=1), vẽ mới để màn hình chính tự làm khi đang hiện. */
function kindThumb(kind,col,only){const key=kind+':'+col;if(KT.c[key])return KT.c[key];
  const sk='dinoKT1:'+(V2CH?2:1)+':'+key;try{const v=sessionStorage.getItem(sk);if(v)return KT.c[key]=v}catch(e){}
  if(only)return'';
  if(PV.R===null)pvRenderer();
  if(!PV.R)return'';if(!KT.S){KT.S=new THREE.Scene();if(V2CH)v2Lights(KT.S);else{KT.S.add(new THREE.HemisphereLight(0xffffff,0x6a8a4a,1.1*Math.PI));const l=new THREE.DirectionalLight(0xfff3d6,1.3*Math.PI);l.position.set(3,7,5);KT.S.add(l)}}
  const d=makeDino(...COLS[col],'kt'+col,kind);d.g.rotation.y=.75;KT.S.add(d.g);const h=d.tagY;KT.cam.position.set(h*.95,h*.62,h*1.5+1.4);KT.cam.lookAt(0,h*.38,0);
  const sz=PV.R.getSize(new THREE.Vector2());PV.R.setSize(200,150,false);PV.R.render(KT.S,KT.cam);const url=PV.R.domElement.toDataURL('image/png');PV.R.setSize(sz.x,sz.y,false);KT.S.remove(d.g);
  try{sessionStorage.setItem(sk,url)}catch(e){}return KT.c[key]=url}
function kindTiles(){{const im=$('#kcDino'),k=PL[0];if(im&&(im.hidden?im.parentElement&&im.parentElement.offsetParent!==null:im.offsetParent!==null)){/* chỉ vẽ khi thẻ chào bé đang hiện */const u=kindThumb(k.kind,k.col);if(u&&im.src!==u){im.src=u;im.hidden=false}}}[0,1].forEach(i=>{const r=$('#pl'+i);if(!r||r.offsetParent===null)return;r.querySelectorAll('.kinds button').forEach(b=>{if(!b.querySelector('img'))b.innerHTML='<img alt=""><span>'+b.textContent+'</span>';const im=b.querySelector('img'),u=kindThumb(b.dataset.k,PL[i].col);if(u&&im.src!==u)im.src=u})})}
function pvTick(dt){if($('#start').hidden)return;if((pvTick.kt=(pvTick.kt||0)+dt)>.5){pvTick.kt=0;try{kindTiles()}catch(e){}}PV.acc+=dt;if(PV.acc<1/30)return;dt=PV.acc;PV.acc=0;
  if(PV.R===null)pvRenderer();
  if(!PV.R)return;PV.t+=dt;
  for(const i of[0,1]){const row=$('#pl'+i),cv=row.querySelector('.pv');if(!cv||row.offsetParent===null)continue;
    const key=PL[i].kind+':'+PL[i].col;if(PV.key[i]!==key){if(PV.d[i])PV.scene.remove(PV.d[i].g);const d=makeDino(...COLS[PL[i].col],'pv'+i+'c'+PL[i].col,PL[i].kind);PV.scene.add(d.g);PV.d[i]=d;PV.key[i]=key;d.roar=.9}
    const d=PV.d[i];PV.d.forEach(x=>{if(x)x.g.visible=x===d});d.g.rotation.y=.6+Math.sin(PV.t*.5+i)*.9;animDino(d,0,dt);if(Math.random()<dt*.15&&d.roar<=0)d.chomp=.6;
    const h=d.tagY;PV.cam.aspect=1.2;PV.cam.position.set(h*.9,h*.8,h*1.6+1.6);PV.cam.lookAt(0,h*.4,0);PV.cam.updateProjectionMatrix();
    PV.R.render(PV.scene,PV.cam);const c=cv.getContext('2d');c.clearRect(0,0,360,300);c.drawImage(PV.R.domElement,0,0);
    c.font='900 26px "Nunito", system-ui, sans-serif';const t=KINDS[PL[i].kind],w=c.measureText(t).width+28;c.fillStyle='rgba(23,58,42,.85)';c.fillRect(180-w/2,252,w,38);c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText(t,180,272)}}
[0,1].forEach(i=>{const sw=$('#pl'+i+' .sw');COLS.forEach((c,ci)=>{const b=document.createElement('button');b.dataset.c=ci;b.style.background='#'+new THREE.Color(c[0]).getHexString();b.setAttribute('aria-label','Màu '+(ci+1));sw.appendChild(b)})});
document.querySelectorAll('#scrHome h1').forEach(h=>{const t=h.textContent;h.textContent='';h.classList.add('fun');[...t].forEach((ch,i)=>{const sp=document.createElement('span');sp.textContent=ch===' '?'\u00a0':ch;sp.style.setProperty('--i',i);h.appendChild(sp)})});
const lvSync=()=>{[0,1].forEach(i=>{const r=$('#pl'+i);r.querySelector('input').value=PL[i].name||'';r.querySelectorAll('.lv button').forEach(b=>b.classList.toggle('on',b.dataset.l===PL[i].lv));
  r.querySelectorAll('.kinds button').forEach(b=>b.classList.toggle('on',b.dataset.k===PL[i].kind));r.querySelectorAll('.sw button').forEach(b=>b.classList.toggle('on',+b.dataset.c===PL[i].col));
  r.querySelector('.dot').style.background='#'+new THREE.Color(COLS[PL[i].col][0]).getHexString();const cv=r.querySelector('.code .cv');if(cv)cv.textContent=PL[i].code;const bg=r.querySelector('.code .bdg');if(bg)bg.innerHTML=badgeRow(PL[i].code)});kcSync()};
function kcSync(){setTimeout(()=>{try{dailyRender();window.__perfMark&&__perfMark('home')}catch(e){}},0);const k=PL[0];$('#kcName').textContent='Chào '+(k.name||'bé')+'!';$('#kcWho').textContent=k.name||'bé';$('#kcCode').textContent=k.code;
  /* nút Đổi: hình khủng long hiện tại của bé */const im=$('#kcDino');if(im){const u=(()=>{try{return kindThumb(k.kind,k.col,1)}catch(e){return''}})();if(u){im.src=u;im.hidden=false}else im.hidden=true}}
lvSync();
[0,1].forEach(i=>{const r=$('#pl'+i),inp=r.querySelector('input');inp.addEventListener('input',()=>{const v=nameFix(inp.value);if(v!==inp.value)inp.value=v;PL[i].name=v.trim();inp.classList.remove('need');plSave();kcSync()});
  inp.addEventListener('keydown',e=>e.stopPropagation());
  inp.addEventListener('blur',()=>{if(!PL[i].name){PL[i].name=autoName(PL[1-i].name);inp.value=PL[i].name;plSave();kcSync()}});
  r.querySelectorAll('.lv button').forEach(b=>b.onclick=()=>{PL[i].lv=b.dataset.l;plSave();lvSync();SFX.init();SFX.click()});
  r.querySelectorAll('.kinds button').forEach(b=>b.onclick=()=>{PL[i].kind=b.dataset.k;plSave();lvSync();SFX.init();SFX.hunt(b.dataset.k,0)});
  r.querySelectorAll('.sw button').forEach(b=>b.onclick=()=>{PL[i].col=+b.dataset.c;plSave();lvSync();SFX.init();SFX.click()})});
function needNames(n){let ok=true;for(let i=0;i<n;i++){const inp=$('#pl'+i+' input');if(!PL[i].name){inp.classList.add('need');if(ok)inp.focus();ok=false}}
  if(!ok){$('#netMsg').textContent=$('#locMsg').textContent='Nhập tên trước khi vào chơi nhé.'}return ok}
/* Bảng tên: vẽ trên canvas gấp đôi (2×) cho nét trên màn hình điện thoại, màu sRGB (trước bị nhạt, mờ), lọc dị hướng */
function makeTag(txt,col,crown){const H=crown?200:128,top=crown?72:0,c=document.createElement('canvas');c.width=1024;c.height=H*2;const g=c.getContext('2d');g.scale(2,2);let fs=60;
  do{g.font='900 '+fs+'px "Nunito", system-ui, sans-serif';fs-=2}while(g.measureText(txt).width>440&&fs>30);
  const w=Math.min(500,g.measureText(txt).width+56),x=(512-w)/2,y0=top+14,y1=top+114;g.fillStyle=crown?'rgba(120,80,0,.9)':'rgba(23,58,42,.86)';
  g.beginPath();g.moveTo(x+40,y0);g.arcTo(x+w,y0,x+w,y1,40);g.arcTo(x+w,y1,x,y1,40);g.arcTo(x,y1,x,y0,40);g.arcTo(x,y0,x+w,y0,40);g.fill();
  if(crown){g.fillStyle='#ffc83d';g.strokeStyle='#7a4c00';g.lineWidth=5;g.lineJoin='round';g.beginPath();
    g.moveTo(206,70);g.lineTo(196,18);g.lineTo(228,44);g.lineTo(256,8);g.lineTo(284,44);g.lineTo(316,18);g.lineTo(306,70);g.closePath();g.fill();g.stroke();
    g.fillStyle='#e63946';for(const[cx,cy]of[[256,52],[226,58],[286,58]]){g.beginPath();g.arc(cx,cy,6,0,7);g.fill()}}
  g.fillStyle=col;g.textAlign='center';g.textBaseline='middle';g.fillText(txt,256,top+68);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true,fog:false,toneMapped:false}));sp.scale.set(3.9,.975*H/128,1);sp.renderOrder=20;return sp}
function setTag(p){if(p.tag){p.d.g.remove(p.tag);p.tag.material.map.dispose();p.tag.material.dispose()}const cr=isChief(p);
  p.tag=makeTag(p.name+(p.lv?' - '+LV[p.lv].name:''),p.hex,cr);p.tag.position.y=(p.d.tagY||4.6)+(cr?.3:0);p.d.g.add(p.tag);
}
function setLook(p,kind,col){kind=KINDS[kind]?kind:'rex';col=COLS[col]?col:p.i%COLS.length;if(p.kind===kind&&p.col===col&&p.d.kind===kind)return false;
  const old=p.d.g;if(p.tag){old.remove(p.tag);p.tag=null}const d=makeDino(...COLS[col],'p'+p.i+'c'+col,kind);d.g.position.copy(old.position);d.g.rotation.y=old.rotation.y;d.g.visible=old.visible;
  scene.remove(old);scene.add(d.g);p.d=d;p.kind=kind;p.col=col;p.hex=p.css=HEX[col];p.items.forEach(id=>{if(worn(p,id))equip(d,id)});return true}
function applyPlayer(p,row){p.name=PL[row].name||(p.i?'Cam':'Xanh');p.lv=PL[row].lv||LK;p.code=PL[row].code;setLook(p,PL[row].kind,PL[row].col);setTag(p);
  if(restoreStats(p,LS.get('dinoProf:'+p.code)))setTimeout(()=>toast('Chào '+p.name+'! Sao và túi đồ của bạn vẫn còn nguyên.',p.i),900);
  /* hồ sơ trên mây luôn được gộp (sao lấy số lớn hơn, đồ hợp lại): bé chơi trên máy khác thì máy này không còn ghi đè bản mây bằng số cũ */
  /* Máy này chỉ ghi hồ sơ lên mây sau khi đã đọc và gộp bản trên mây (cloudOk). Không đọc được (mất mạng, máy chủ lỗi) thì
     thử lại sau 20 giây; trong lúc chờ, hồ sơ vẫn lưu trong máy và được đánh dấu để gửi sau. */
  p.cloudOk=p.code?false:undefined;if(p.code)cloudPull(p,row,(LS.get('dinoProf:'+p.code)||{}).t||0,p.stars)}
function cloudPull(p,row,t0,s0){const code=p.code;fetchProf(code).then(d=>{if(p.code!==code||PL[row].code!==code)return;
    if(d===undefined){clearTimeout(p.cloudRt);p.cloudRt=setTimeout(()=>cloudPull(p,row,t0,s0),20000);return}
    if(d){const ir=!!(d.ir&&d.ir!==(p.ir||'')),n0=p.stars,k0=p.items.length;restoreStats(p,d,ir?false:{t0,s0});if(ir||p.stars!==n0||p.items.length!==k0)saveProf(p,false);bagHud(p)}
    p.cloudOk=true})}
/* Lần chơi gần nhất (chương + chế độ) cho nút "Chơi ngay" */
const lastGet=()=>{try{return JSON.parse(localStorage.getItem('dinoLast')||'null')}catch(e){return null}},lastSet=o=>{try{localStorage.setItem('dinoLast',JSON.stringify(o))}catch(e){}};
const go=(s,resume)=>{if(started||go.on)return;if(!needNames(s?1:2))return;go.on=1;if(!HOME)lastSet({ch:CH,m:'local',n:s?1:2});document.body.classList.toggle('solo',!!s);$('#start').hidden=true;$('#lvl').textContent=HOME?'Tổ của tôi':'Chương '+CH+' · '+(s?'1 người':'2 người');chIntro();applyPlayer(P[0],0);if(s){P[1].off=true;P[1].d.g.visible=false;markers[1].g.visible=markers[1].r.visible=false}else{P[1].off=false;P[1].d.g.visible=true;applyPlayer(P[1],1)}solo=s;if(resume)restoreLocal(LS.get(saveKey(s)));else{LS.del(saveKey(s));if(!HOME)nestReset()}started=true;try{layout()}catch(e){console.error(e)}try{SFX.init()}catch(e){}paused=false;applyQ();setTimeout(()=>{try{saveAll(true)}catch(e){}},8000)/* đồng bộ hồ sơ khi vào chơi: bé cũ lên bảng xếp hạng */;setTimeout(()=>{roar(P[0]);setTimeout(()=>roar(P[1]),400)},300)};
let nLocal=1;
/* Bản đồ mở ngay trong game (nút Đổi màn): mapIG = {p: trạng thái tạm dừng trước đó}; mapLeave(n) sang chương n giữ chế độ đang chơi */
let mapIG=null,mapLeave=null;
function scr(id){['scrHome','scrMap','scrOnline','scrLocal','scrRank','scrKid'].forEach(k=>$('#'+k).hidden=k!==id);const pl=id==='scrOnline'||id==='scrLocal'||id==='scrKid';if(pl)$('#'+id+' .slot0').appendChild($('#pl0'));if(id==='scrMap'){mapBack();mapDraw()}if(id==='scrRank')rkShow();if(id==='scrLocal')requestAnimationFrame(chPickCenter);segSync();if(id==='scrLocal')resumeSync();
  $('#netMsg').textContent=$('#locMsg').textContent='';SFX.init();SFX.click();const inp=$('#pl0 input');if(pl&&!inp.value)setTimeout(()=>inp.focus(),50)}
$('#kcSw').onclick=()=>{const b=$('#kcIn');b.hidden=!b.hidden;$('#kcSw').setAttribute('aria-expanded',!b.hidden);if(!b.hidden)$('#kcInp').focus()};
codeFmt($('#kcInp'),8);codeFmt($('#daoIn'),DAOLEN);document.querySelectorAll('.code .ci').forEach(x=>codeFmt(x,8));
$('#kcInp').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')$('#kcGet').click()});
$('#kcGet').onclick=async e=>{const b=e.currentTarget;if(b.disabled)return;b.disabled=true;b.style.opacity='.55';const ok=await claimCode(0,$('#kcInp').value,$('#kcMsg'));b.disabled=false;b.style.opacity='';if(ok){$('#kcInp').value='';setTimeout(()=>{$('#kcIn').hidden=true;$('#kcSw').setAttribute('aria-expanded','false')},1600)}};
$('#kcCp').onclick=async e=>{try{await navigator.clipboard.writeText(PL[0].code);e.target.textContent='Đã chép'}catch(x){e.target.textContent=PL[0].code}setTimeout(()=>e.target.textContent='Chép',1600)};
const BUILD='11/12 19:45';window.__BUILD=BUILD;console.log('[âm thanh] Phiên bản',BUILD,'có voice:',typeof SFX.voice,'bite:',typeof SFX.bite);$('#verT').textContent=BUILD;
$('#goMap').onclick=()=>scr('scrMap');
/* Tổ riêng (dino/ch/home.js): một người, máy này, nền chương 1 */
document.querySelectorAll('#scrRank .rkTabs button').forEach(b=>b.onclick=()=>{RKS.t=b.dataset.t;document.querySelectorAll('#scrRank .rkTabs button').forEach(x=>x.setAttribute('aria-pressed',x===b));SFX.init();SFX.click();rkDraw()});
$('#rkLv').onchange=e=>{RKS.lv=e.target.value;rkDraw()};$('#scrRank .back').onclick=()=>scr('scrHome');
/* Menu ⋯: về màn hình chính, tải lại màn đang chơi. Chạm 2 lần để chắc chắn (tránh bé bấm nhầm). */
{const sure=(title,msg,ok,fn)=>{menuOpen(false);SFX.click();const o=$('#cfmOv');$('#cfmT').textContent=title;$('#cfmM').textContent=msg;$('#cfmOk').textContent=ok;o.hidden=false;$('#cfmNo').focus();
   $('#cfmOk').disabled=$('#cfmNo').disabled=false;const close=()=>{o.hidden=true;$('#cfmOk').onclick=$('#cfmNo').onclick=o.onclick=null};$('#cfmNo').onclick=()=>{SFX.click();close()};o.onclick=e=>{if(e.target===o)close()};$('#cfmOk').onclick=()=>{$('#cfmOk').disabled=$('#cfmNo').disabled=true;close();fn()}};
 const leave=(auto,n,dao)=>{if(leave.go)return;leave.go=1;paused=true;netBusy(true,auto.home?'Đang về Tổ của bạn…':n?'Đang mở chương '+n+'…':auto.scr?'Đang về màn hình chính…':'Đang tải lại…');$('#busyX').hidden=true;clearTimeout(netBusy.k);try{saveAll(true)}catch(e){}try{if(NET.role==='host')pushSnap(true)}catch(e){}setTimeout(()=>gotoCh(n||CH,auto,dao),150)};
 $('#goHome').onclick=e=>{e.stopPropagation();sure('Về màn hình chính?',NET.role?'Bạn sẽ rời đảo. Tiến độ đã được lưu, lúc nào cũng vào lại được.':'Tiến độ đã được lưu. Lúc nào cũng chơi tiếp được.','Về ngay',()=>leave({scr:'scrHome'}))};
 /* Tổ <-> màn chơi: trong chương thì về Tổ, trong Tổ thì quay lại chương chơi gần nhất (một máy) */
 if(HOME&&!VISIT){const b=$('#goNest');b.title='Quay lại chơi';b.setAttribute('aria-label','Quay lại chơi');b.firstChild.textContent='🏝️'}
 /* Nút Đổi màn (trên nút Về Tổ): mở Bản đồ phiêu lưu ngay trong game, giống bản đồ ở màn đầu (chỉ hiện các chương đã mở).
    Chạm vào chương là sang chương đó luôn, giữ chế độ đang chơi (một máy: đổi tại chỗ, không tải lại trang, soft.js; online:
    rời đảo và mở đảo online mới ở chương đó). "← Quay lại" về lại đảo đang chơi. Đảo riêng, thăm tổ bạn: không có nút. */
 {const gb=$('#goCh');if(DAO||VISIT)gb.hidden=true;
  /* leave() chỉ thấy được trong khối này: đưa ra ngoài cho bản đồ (mapGoIG) */
  mapLeave=n=>leave(NET.role?{m:'on'}:{m:'local',n:HOME?1:(solo?1:2)},n,'');
  gb.onclick=e=>{e.stopPropagation();if(mapIG)return;SFX.click();menuOpen(false);mapIG={p:paused};paused=true;gb.setAttribute('aria-expanded','true');
    $('#scrMap').classList.add('ing');$('#start').classList.add('ing');$('#start').hidden=false;const nt=$('#scrMap .mapNote');if(nt){nt.dataset.t=nt.dataset.t||nt.textContent;nt.textContent='Chạm vào một chương để sang chơi ngay.'}scr('scrMap')};
  addEventListener('keydown',e=>{if(e.key==='Escape'&&mapIG){if(!$('#chSheet').hidden)mapBack();else mapClose()}})}
 $('#goNest').onclick=e=>{e.stopPropagation();if(VISIT){sure('Về Tổ của bạn?','Rời tổ của bạn ấy, về Tổ của mình.','Về Tổ',()=>leave({m:'local',n:1,home:1},1,''));return}if(HOME){const l=lastGet()||{},n=Math.max(1,Math.min(MAXCH,+l.ch||1));if(l.m==='on'){sure('Quay lại chơi?','Vào lại đảo online đang chơi. Tổ đã được lưu.','Đi thôi',()=>leave({m:'on'},n,/^[A-Z0-9]+$/.test(l.dao||'')?l.dao:''));return}sure('Quay lại chơi?','Mở lại chương '+n+', chơi tiếp chỗ đang dở. Tổ đã được lưu.','Đi thôi',()=>leave({m:'local',n:l.n===2?2:1,r:1},n,''));return}
   sure('Về Tổ của bạn?',NET.role?'Bạn sẽ rời đảo. Tiến độ đã được lưu, lúc nào cũng vào lại được.':'Tiến độ đã được lưu. Từ Tổ bấm "Quay lại chơi" để chơi tiếp.','Về Tổ',()=>{P.filter(p=>!p.off&&(!NET.role||p.i===NET.me)).forEach(p=>nestSend(p));leave({m:'local',n:1,home:1},1,'')})};
 $('#reGame').onclick=e=>{e.stopPropagation();sure('Tải lại màn chơi?',NET.role?'Game sẽ mở lại và vào lại đảo đang chơi.':'Game sẽ mở lại đúng chương đang chơi.','Tải lại',()=>leave(NET.role?{m:'on'}:{m:'local',n:solo?1:2,home:HOME?1:0,visit:VISIT}))};
 addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#cfmOv').hidden)$('#cfmNo').click()})}
/* Nút cài PWA: Android/Chrome có lời mời cài; iPhone/iPad chỉ hiện hướng dẫn */
{let ev=null;const solo=matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches||navigator.standalone,ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  /* Không nhắc ngay khi mở game. Nhắc nhẹ sau khi qua một chương, hoặc từ lần mở thứ 3; có nút Để sau (14 ngày) và Không nhắc nữa */
  let vis=0;try{vis=+localStorage.getItem('dinoVisits')||0;localStorage.setItem('dinoVisits',vis+1)}catch(e){}
  const SH='<svg viewBox="0 0 24 24" aria-label="Chia sẻ" style="width:18px;height:18px;vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4M6 11v9h12v-9" fill="none" stroke="#2f6fd6" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  window.pwaTip=el=>{if(solo||!el||(!ios&&!ev))return;let st=null;try{st=localStorage.getItem('dinoPwaTip')}catch(e){}if(st==='never'||(st&&Date.now()-st<14*864e5))return;
    el.innerHTML='<img src="icons/icon-192.png" alt="" width="40" height="40"><div class="tx"><b>'+(ios?'Thêm game ra màn hình chính':'Cài game lên máy')+'</b><span>'+(ios?'Bấm '+SH+' trên thanh Safari, rồi chọn "Thêm vào MH chính".':'Mở nhanh như ứng dụng, có cả khi mạng yếu.')+'</span>'+
      '<div class="bt">'+(ios?'':'<button class="go yes">Cài</button>')+'<button class="ghost later">Để sau</button><button class="ghost never">Không nhắc nữa</button></div></div>';
    const set=v=>{try{localStorage.setItem('dinoPwaTip',v)}catch(e){}document.querySelectorAll('.pwaTip').forEach(x=>x.hidden=true)};
    el.querySelector('.later').onclick=()=>set(String(Date.now()));el.querySelector('.never').onclick=()=>set('never');
    const y=el.querySelector('.yes');if(y)y.onclick=async()=>{if(!ev)return;ev.prompt();try{await ev.userChoice}catch(e){}ev=null;set('never')};el.hidden=false};
  if(vis>=2)setTimeout(()=>pwaTip($('#pwaTipH')),1200);
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();ev=e;if(vis>=2)pwaTip($('#pwaTipH'))});
  addEventListener('appinstalled',()=>{document.querySelectorAll('.pwaTip').forEach(x=>x.hidden=true);toast('Đã cài game. Lần sau mở bằng biểu tượng trên màn hình nhé!')});
}$('#goProg').onclick=()=>{try{saveAll&&saveAll(true)}catch(e){}busyShow('Đang mở tiến độ học…');location.href='progress'};
document.querySelectorAll('a[href="words"]').forEach(a=>a.addEventListener('click',()=>busyShow('Đang mở kho từ vựng…')));
document.querySelectorAll('#start .back').forEach(b=>b.onclick=()=>scr('scrHome'));
/* Màn Tên và khủng long (nút Đổi trên thẻ bé): đổi tên, cấp, khủng long, màu; lưu ngay mỗi lần chọn, nút Chơi ngay dùng luôn */
$('#kcEd').onclick=()=>scr('scrKid');
const kidDone=()=>{if(!needNames(1))return;plSave();kcSync();try{playNowSync()}catch(e){}scr('scrHome')};
$('#kdOk').onclick=kidDone;$('#scrKid .back').onclick=kidDone;
/* Màn Một máy / Nhiều máy mở từ thẻ chương trên bản đồ: Quay lại về đúng thẻ chương đó */
['#scrOnline .back','#scrLocal .back'].forEach(q=>{const b=$(q);if(b)b.onclick=()=>{scr('scrMap');mapSheet(CH)}});
const segSync=()=>{document.querySelectorAll('#seg button').forEach(b=>b.classList.toggle('on',+b.dataset.n===nLocal));const two=nLocal===2&&!$('#scrLocal').hidden;$('#plWrap').classList.toggle('two',two);$('#start .card').classList.toggle('wide',two);$('#pl1').hidden=nLocal===1;$('#keys1').hidden=nLocal!==1;$('#keys2').hidden=nLocal===1;
  $('#pl0 input').placeholder=nLocal===1||!$('#scrLocal').hidden&&false?'Tên của bạn':'Tên của bạn'};
function resumeSync(){const sv=LS.get(saveKey(nLocal===1)),b=$('#mResume');b.hidden=!sv;$('#mStart').textContent=sv?'Chơi mới (đảo mới)':'Bắt đầu';
  if(sv){const d=new Date(sv.t);b.textContent='Chơi tiếp · đã lưu '+d.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})+' '+d.toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit'})+' · '+(sv.babies||[]).length+' khủng long con'}}
document.querySelectorAll('#seg button').forEach(b=>b.onclick=()=>{nLocal=+b.dataset.n;segSync();resumeSync();SFX.click()});segSync();resumeSync();
$('#mResume').onclick=()=>go(nLocal===1,true);
$('#mStart').onclick=()=>go(nLocal===1);
/* ----- Đảo chung / đảo riêng trên màn chơi nhiều máy ----- */
let daoKind=DAO?'pri':'pub',daoLvSel='';
{const sc=$('#daoCh');for(let i=1;i<=MAXCH;i++){const o=document.createElement('option');o.value=i;o.textContent='Chỉ chương '+i+': '+CHS[i].n;sc.appendChild(o)}
 const sm=$('#daoMax');for(let i=2;i<=10;i++){const o=document.createElement('option');o.value=i;o.textContent=i+' bạn';sm.appendChild(o)}sm.value='10';
 if(DAO)$('#daoIn').value=daoFmt(DAO.code)}
function daoUi(){document.querySelectorAll('#daoSeg button').forEach(b=>b.classList.toggle('on',b.dataset.k===daoKind));const pri=daoKind==='pri';$('#daoPri').hidden=!pri;$('#daoPubTxt').hidden=pri;
  const d=pri?daoParse($('#daoIn').value):null,inf=$('#daoInfo'),raw=$('#daoIn').value.replace(/[^A-Za-z0-9]/g,'');
  inf.classList.toggle('bad',pri&&raw.length>=DAOLEN&&!d);inf.textContent=!pri?'':d?'Đảo riêng: '+daoDesc(d):raw.length>=DAOLEN?'Mã chưa đúng. Kiểm tra lại từng ký tự nhé.':'Nhập mã thầy cô hoặc bạn gửi, hoặc tạo đảo mới.';
  const lock=d&&d.lv;$('#pl0').querySelectorAll('.lv button').forEach(b=>{b.disabled=!!(lock&&b.dataset.l!==d.lv)});if(lock&&PL[0].lv!==d.lv){PL[0].lv=d.lv;lvSync()}
  document.querySelectorAll('#daoLv button').forEach(b=>b.classList.toggle('on',b.dataset.l===daoLvSel));optUi()}
$('#daoSeg').onclick=e=>{const b=e.target.closest('button');if(!b)return;daoKind=b.dataset.k;SFX.click();daoUi();if(daoKind==='pri'&&!$('#daoIn').value)$('#daoIn').focus()};
$('#daoIn').oninput=e=>{const c=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,DAOLEN);e.target.value=c.length>4?c.slice(0,4)+'-'+c.slice(4):c;daoUi()};
$('#daoNewB').onclick=()=>{const c=$('#daoCfg');c.hidden=!c.hidden;SFX.click()};
$('#daoLv').onclick=e=>{const b=e.target.closest('button');if(!b)return;daoLvSel=b.dataset.l;SFX.click();daoUi()};
$('#daoMk').onclick=()=>{const code=daoMake(daoLvSel||null,+$('#daoCh').value,+$('#daoMax').value),d=daoParse(code);$('#daoIn').value=daoFmt(code);$('#daoCode').textContent=daoFmt(code);$('#daoOutD').textContent=daoDesc(d);$('#daoOut').hidden=false;$('#daoSh').hidden=!navigator.share;SFX.good();daoUi()};
const daoLink=()=>{const d=daoParse($('#daoIn').value);return d?location.origin+location.pathname+'?dao='+d.code:''};
$('#daoCp').onclick=async e=>{const u=daoLink();try{await navigator.clipboard.writeText(u);e.target.textContent='Đã chép'}catch(x){prompt('Chép đường dẫn này:',u)}setTimeout(()=>e.target.textContent='Chép đường dẫn',2000)};
$('#daoSh').onclick=()=>{const d=daoParse($('#daoIn').value);if(d)navigator.share({title:'Đảo Khủng Long',text:'Vào đảo riêng '+daoFmt(d.code)+' ('+daoDesc(d)+')',url:daoLink()}).catch(()=>{})};
function optUi(){const pri=daoKind==='pri',d=pri?daoParse($('#daoIn').value):null;$('#optTxt').textContent=(pri?(d?'Đảo riêng '+daoFmt(d.code):'Đảo riêng'):'Đảo chung chương '+CH)+' · '+(NETMODE==='lan'?'cùng wifi':'qua Internet')}
function netUi(){document.querySelectorAll('#netSeg button').forEach(b=>b.classList.toggle('on',b.dataset.n===NETMODE));
  $('#netNote').textContent=NETMODE==='lan'?'Các máy phải dùng chung một mạng wifi. Nhanh nhất và không tốn dữ liệu Internet, nhưng wifi trường học hay chặn kết nối giữa các máy.':'Chạy được với mọi mạng: wifi, 4G, wifi trường học. Bạn ở xa nhau cũng chơi chung được.'}
$('#netSeg').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.n===NETMODE)return;SFX.click();try{localStorage.setItem('dinoNet',b.dataset.n)}catch(x){}
  /* đổi cách kết nối: tải lại trang để đổi tên đảo và thư viện */let a={scr:'scrOnline'};gotoCh(CH,a)};
netUi();
$('#optBtn').onclick=()=>{const b=$('#optBox'),o=b.hidden;b.hidden=!o;$('#optBtn').setAttribute('aria-expanded',o?'true':'false');SFX.click()};
if(DAO||NETMODE==='lan'){$('#optBox').hidden=false;$('#optBtn').setAttribute('aria-expanded','true')}
daoUi();
$('#mo').onclick=()=>{if($('#mo').disabled||!$('#busy').hidden)return;if(!needNames(1))return;SFX.init();
  const want=daoKind==='pri'?daoParse($('#daoIn').value):null;
  /* nhớ cả mã đảo riêng: từ Tổ bấm "Quay lại chơi" thì vào lại đúng đảo online đang chơi */
  if(!(daoKind==='pri'&&!want))lastSet({ch:want&&want.ch?want.ch:CH,m:'on',dao:want?want.code:''});
  if(daoKind==='pri'&&!want){$('#daoInfo').classList.add('bad');$('#daoInfo').textContent='Hãy nhập mã đảo riêng, hoặc chọn Đảo chung.';$('#daoIn').focus();return}
  const cur=DAO?DAO.code:null,wc=want?want.code:null;
  if(wc!==cur){plSave();netBusy(true,want?'Đang tìm đảo riêng '+daoFmt(wc)+'…':'Đang tìm đảo chung…');gotoCh(want&&want.ch?want.ch:CH,{m:'on'},wc||'');return}
  onlineStart()};
function mapUpd(force){if(CHM.mapUpd)return CHM.mapUpd(force);if(CHM.panel)return CHM.panel(force);if(CHM.map)CHM.map(force)}
function chIntro(){if(CHM.panel||CHM.map||CHM.mapUpd)setTimeout(()=>mapUpd(true),300);if(HOME){if(CHM.intro)setTimeout(()=>toast(CHM.intro),1600)}else if(CH>1)setTimeout(()=>toast('Chương '+CH+': '+CHC.n+'. '+(CHM.intro?CHM.intro:'')),1600)}
{const box=$('#chPick'),u=unl();box.innerHTML='<b>Chương</b><div class="chRow" role="list"></div>';const row=box.querySelector('.chRow');
  for(let n=1;n<=MAXCH;n++){const b=document.createElement('button');const lk=n>u&&n!==CH&&!URLCH;b.setAttribute('role','listitem');b.innerHTML='<img alt="" loading="lazy"><span><i></i></span>';
    b.querySelector('img').src='img/ch'+n+'.jpg';b.querySelector('i').textContent=n;b.querySelector('span').append(CHS[n].n);b.setAttribute('aria-label','Chương '+n+': '+CHS[n].n+(lk?' (chưa mở)':''));
    b.disabled=lk;b.classList.toggle('lk',lk);b.classList.toggle('on',n===CH);b.onclick=()=>{if(n!==CH){SFX.click();gotoCh(n,{scr:'scrLocal',n:nLocal})}};row.appendChild(b)}
}
/* Đưa chương đang chọn ra giữa dải chương (gọi khi màn hiện ra, lúc đó mới đo được kích thước) */
function chPickCenter(){const row=document.querySelector('#chPick .chRow'),c=row&&row.querySelector('.on');if(!c||!row.clientWidth)return;row.scrollLeft+=c.getBoundingClientRect().left-row.getBoundingClientRect().left-(row.clientWidth-c.clientWidth)/2}
if(CHC.gl)$('#goalL').textContent=CHC.gl;
$('#busyX').onclick=()=>location.reload();
{const hud=$('#hud'),upd=()=>{const b=Math.max(...[...hud.children].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect().bottom),0);const tm=$('#tmap'),mc=$('#misBox'),t2=Math.max(tm&&!tm.hidden?tm.getBoundingClientRect().bottom:0,mc&&!mc.hidden?mc.getBoundingClientRect().bottom:0);document.documentElement.style.setProperty('--hudH',Math.round(b)+'px');document.documentElement.style.setProperty('--toastY',Math.round(Math.max(b,t2))+'px')};
 window.__hv=upd;try{const ro=new ResizeObserver(upd);ro.observe(hud);ro.observe($('#tmap'))}catch(e){}addEventListener('resize',upd);setInterval(upd,1000)}
document.querySelector('.pc.p2').addEventListener('click',()=>{if(NET.role)$('#board').classList.toggle('open')});
/* ================= Thống kê học tập theo từng bé (theo mã) ================= */
const SKILL=t=>{t=String(t||'').replace(/^Ôn tập · /,'');return{'Xếp câu':'Viết câu','Đếm':'Đếm & mua bán','Ở chợ':'Đếm & mua bán','Kế hoạch':'Kế hoạch & hướng','Hướng gió':'Kế hoạch & hướng','Chợ phiên':'Giờ giấc'}[t]||t};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function statOf(code){try{return JSON.parse(localStorage.getItem('dinoStat:'+code)||'null')||{n:0,ok:0,sk:{},d:{},ch:{},it:{}}}catch(e){return{n:0,ok:0,sk:{},d:{},ch:{},it:{}}}}
function statSave(code,st){try{localStorage.setItem('dinoStat:'+code,JSON.stringify(st))}catch(e){}}
function kidsKnown(){try{return JSON.parse(localStorage.getItem('dinoKids')||'[]')}catch(e){return[]}}
function kidNote(p){const k=kidsKnown().filter(x=>x.code!==p.code);k.unshift({code:p.code,name:p.name,lv:p.lv||LK});try{localStorage.setItem('dinoKids',JSON.stringify(k.slice(0,12)))}catch(e){}}
function track(p,tag,id,label,ok){if(!p||!p.code||!id)return;if(NET.role&&p.i!==NET.me)return;const st=statOf(p.code),sk=SKILL(tag),d=today(),add=(o,k)=>{const a=o[k]||(o[k]=[0,0]);a[0]++;if(ok)a[1]++};
  st.n++;if(ok)st.ok++;add(st.sk,sk);add(st.d,d);add(st.ch,CH);const it=st.it[id]||(st.it[id]=[String(label||'').slice(0,140),0,0,0,0]);it[0]=String(label||it[0]).slice(0,140);if(ok)it[1]++;else it[2]++;it[3]=ok?1:0;it[4]=Date.now();
  const days=Object.keys(st.d).sort();while(days.length>60)delete st.d[days.shift()];
  const ids=Object.keys(st.it);if(ids.length>600){ids.sort((a,b)=>st.it[a][4]-st.it[b][4]).slice(0,ids.length-600).forEach(k=>delete st.it[k])}
  statSave(p.code,st);if(!p.kidNoted){p.kidNoted=1;kidNote(p)}
  if(ok&&tag!=='Nói')dailyHit(p,'ok');if(/^Nghe/.test(String(tag||'')))dailyHit(p,'lis')}

/* ================= Nhiệm vụ ngày & chuỗi ngày học =================
   Mỗi ngày 3 nhiệm vụ (luôn có "trả lời đúng", thêm 2 cái ngẫu nhiên theo ngày + mã bé).
   Xong 1 nhiệm vụ: +10 sao và ngày đó được tính vào chuỗi. Xong cả 3: rương quà.
   Chuỗi: lỡ đúng 1 ngày thì "lá chắn" (mỗi tuần 1 cái) tự giữ chuỗi. Mốc 3/7/14/30 ngày có thưởng. */
const DQ={ok:{n:8,t:'Trả lời đúng {n} câu',ic:'✔️'},spk:{n:2,t:'Nói đúng {n} câu',ic:'🎤'},lis:{n:3,t:'Làm {n} bài nghe',ic:'🎧'},hunt:{n:3,t:'Bắt {n} con mồi',ic:'🦴'},gift:{n:4,t:'Nhặt {n} món quà sự kiện',ic:'🎁'}};
const dayN=s=>Math.round(new Date(s+'T00:00:00').getTime()/864e5);
const isoWeek=d=>{const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const n=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-n);const y=new Date(Date.UTC(t.getUTCFullYear(),0,1));return t.getUTCFullYear()+'W'+Math.ceil(((t-y)/864e5+1)/7)};
function dailyOf(code){const d=today();let q=LS.get('dinoDaily:'+code);if(!q||q.d!==d){let h=0;for(const c of d+code)h=(h*31+c.charCodeAt(0))>>>0;
  const pool=['spk','lis','hunt'].concat(typeof EVENT!=='undefined'&&EVENT?['gift']:[]);const pick=[];/* Math.imul: nhân thường vượt 2^53 làm mất các bit thấp, có mã bé bị lặp vô hạn khi có sự kiện; lấy bit cao vì bit thấp của LCG lặp chu kỳ ngắn */while(pick.length<2){h=(Math.imul(h,1103515245)+12345)>>>0;const k=pool[(h>>>16)%pool.length];if(!pick.includes(k))pick.push(k)}
  q={d,q:['ok',...pick].map(k=>({k,n:DQ[k].n,c:0})),all:0};LS.set('dinoDaily:'+code,q)}return q}
function streakOf(code){return LS.get('dinoStreak:'+code)||{n:0,last:'',best:0,sw:''}}
function streakMark(p){const code=p.code,s=streakOf(code),d=today();if(s.last===d)return s;const gap=s.last?dayN(d)-dayN(s.last):99,wk=isoWeek(new Date());
  let used=false;if(gap===1)s.n++;else if(gap===2&&s.sw!==wk){s.n++;s.sw=wk;used=true}else s.n=1;s.last=d;s.best=Math.max(s.best||0,s.n);LS.set('dinoStreak:'+code,s);
  setTimeout(()=>{if(used)toast('🛡️ Lá chắn đã giữ chuỗi cho '+p.name+'! Chuỗi: '+s.n+' ngày.',p.i);else if(s.n>1)toast('🔥 '+p.name+' học '+s.n+' ngày liền!',p.i);streakPrize(p,s.n)},1600);return s}
function streakPrize(p,n){const g=p.d&&p.d.g.position;
  if(n===3){p.stars+=20;toast('🔥 3 ngày liền! +20 sao',p.i)}
  else if(n===7){if(typeof award==='function'&&ITEMS.some(it=>it.id==='goldegg'))award(p,'goldegg','Học 7 ngày liền!');else{p.stars+=50;toast('🔥 7 ngày liền! +50 sao',p.i)}}
  else if(n===14){p.stars+=60;toast('🔥 14 ngày liền! +60 sao',p.i)}
  else if(n%30===0){p.stars+=120;toast('🔥 '+n+' ngày liền! Siêu quá! +120 sao',p.i)}
  if(g&&[3,7,14].includes(n)){FX.sparkle(g.x,g.y,g.z);SFX.good()}saveProf(p,true)}
function dailyHit(p,k,n){if(!p||!p.code||p.off)return;if(NET.role&&p.i!==NET.me)return;const D=dailyOf(p.code),m=D.q.find(x=>x.k===k);if(!m||m.c>=m.n)return;
  m.c=Math.min(m.n,m.c+(n||1));const done=m.c>=m.n;LS.set('dinoDaily:'+p.code,D);
  if(done){p.stars+=10;const g=p.d.g.position;floatText(g,'+10 sao','#ffd23f',p.i);SFX.good();toast('Xong nhiệm vụ ngày: '+DQ[k].t.replace('{n}',m.n)+'! +10 sao',p.i);streakMark(p);
    if(!D.all&&D.q.every(x=>x.c>=x.n)){D.all=1;LS.set('dinoDaily:'+p.code,D);setTimeout(()=>dailyChest(p),2200)}saveProf(p,true)}
  try{dailyRender()}catch(e){}}
function dailyChest(p){const left=ITEMS.filter(it=>!it.rw&&!it.ach&&!has(p,it.id)),g=p.d.g.position;FX.sparkle(g.x,g.y,g.z);FX.hatch(g.x,g.y,g.z);SFX.good();
  if(left.length){const it=left[Math.random()*left.length|0];gain(p,it.id);bagHud(p);floatText(g,it.n,'#ffd23f',p.i);toast('🎁 Xong cả 3 nhiệm vụ ngày! '+p.name+' nhận '+it.n+'.',p.i)}
  else{p.stars+=30;floatText(g,'+30 sao','#ffd23f',p.i);toast('🎁 Xong cả 3 nhiệm vụ ngày! +30 sao',p.i)}saveProf(p,true)}
/* Thẻ trên trang đầu */
/* Hạng tuần của bé trên bảng xếp hạng (kids.tway.dev/xep-hang): hỏi máy chủ tối đa 2 phút/lần, lỗi thì chỉ hiện lời mời xem bảng */
const RK={c:'',t:0,r:0};
function rkText(code){return RK.c===code&&RK.r?'Bé đang hạng '+RK.r+' tuần này':'Bảng xếp hạng tuần'}
async function rkLoad(code){if(!code||!crypto.subtle||(RK.c===code&&Date.now()-RK.t<120000))return;RK.c=code;RK.t=Date.now();
  try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('board|'+String(code).toUpperCase()));
    const h=[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,24);
    const d=await (await fetchT('https://sync.tway.dev/board?me='+h,{cache:'no-store'})).json();RK.r=(d&&d.me&&d.me.stars)||0;
    const e=$('#dRkT');if(e&&RK.c===code)e.textContent=rkText(code)}catch(e){}}
/* Màn Bảng xếp hạng trong game: bục 3 bé đầu + danh sách, cùng dữ liệu với trang kids.tway.dev/xep-hang.
   Ảnh khủng long cắt từ /assets/dino-sprite.webp: hàng = loài theo thứ tự KINDS, cột = màu theo COLS (tools/social/make_dino_sprite.py) */
const RKS={d:null,t:'stars',lv:'',at:0};
const rkUnit={stars:' ★',streak:' ngày',words:' từ'},rkLvN={starters:'Starters',movers:'Movers',flyers:'Flyers'};
function rkPos(x){const K=Object.keys(KINDS),r=Math.max(0,K.indexOf(x.k)),c=(+x.c>=0&&+x.c<COLS.length)?+x.c:0;return (c*100/(COLS.length-1))+'% '+(r*100/(K.length-1))+'%'}
function rkDraw(){const D=RKS.d,el=$('#rkList');if(!D){el.innerHTML='<li class="rkEmp">Mầm đang đếm sao…</li>';return}
  const rows=(D[RKS.t]||[]).filter(x=>!RKS.lv||x.lv===RKS.lv),u=rkUnit[RKS.t];
  [2,1,3].forEach((r,k)=>{const c=$('#rkPod').children[k],x=rows[r-1];c.className='p'+r+(x?'':' emp');const z=c.querySelector('.rkDz');z.style.backgroundPosition=x?rkPos(x):'';
    c.querySelector('.nm').textContent=x?x.a:'Còn trống';c.querySelector('.v').textContent=x?x.v.toLocaleString('vi-VN')+u:''});
  const me=D.me&&D.me[RKS.t],esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  el.innerHTML=rows.slice(3).map((x,i)=>'<li'+(!RKS.lv&&me===i+4?' class="mine"':'')+'><b>'+(i+4)+'</b><i class="rkDz" style="background-position:'+rkPos(x)+'"></i><span><span class="nm">'+esc(x.a)+'</span><small>'+esc(KINDS[x.k]||'Khủng long')+' · '+(rkLvN[x.lv]||'')+'</small></span><em>'+x.v.toLocaleString('vi-VN')+u+'</em></li>').join('')
    ||'<li class="rkEmp">'+(rows.length?'Chơi thêm để vào bảng nhé!':'Chưa có bé nào ở đây. Vào đảo chơi để đứng đầu nhé!')+'</li>';
  const k=PL[0],m=$('#rkMe');m.hidden=!(k&&k.code);if(!m.hidden)m.textContent=me?'🎉 '+(k.name||'Bé')+' đang hạng '+me+' tuần này':(k.name||'Bé')+' chưa có trong bảng, chơi thêm để lên hạng nhé!'}
async function rkShow(){rkDraw();if(RKS.d&&Date.now()-RKS.at<60000)return;let q='';const k=PL[0];
  try{if(k&&k.code&&crypto.subtle){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('board|'+String(k.code).toUpperCase()));q='?me='+[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,24)}}catch(e){}
  try{RKS.d=await (await fetchT('https://sync.tway.dev/board'+q,{cache:'no-store'})).json();RKS.at=Date.now()}catch(e){if(!RKS.d){$('#rkList').innerHTML='<li class="rkEmp">Chưa tải được bảng xếp hạng, thử lại sau nhé.</li>';return}}
  rkDraw()}
function dailyRender(){const box=$('#daily');if(!box)return;const k=PL[0];if(!k||!k.code){box.hidden=true;return}box.hidden=false;
  const D=dailyOf(k.code),S=streakOf(k.code),d=today(),alive=S.last&&dayN(d)-dayN(S.last)<=(S.sw===isoWeek(new Date())?1:2),n=alive?S.n:0,doneN=D.q.filter(x=>x.c>=x.n).length;
  const nextM=[3,7,14,30].find(x=>x>n)||Math.ceil((n+1)/30)*30;
  const MS=EVENT==='xmas'?'img/mascot-xmas.svg':EVENT==='tet'?'img/mascot-tet.svg':'img/mascot.svg',left=3-doneN,nm=k.name||'bạn';
  // Một câu duy nhất của Mầm, gộp lời chào + chuỗi ngày học (không lặp ý ở dòng khác)
  // Câu ngắn của Mầm dưới lời chào trên thẻ bé (tên bé đã nằm ở dòng 'Chào …!')
  const sk=n?'🔥 '+n+' ngày liền':'',tip=EVENT&&!D.all&&Math.random()<.5?'Đảo đang có '+EVN.gift+' đó, đi tìm cùng Mầm nhé!'
    :D.all?(sk?sk+' · ':'')+'Xong hết rồi, mai gặp lại nhé!'
    :!n?(doneN?'Sắp có chuỗi 🔥 đầu tiên rồi!':'Làm 1 nhiệm vụ để mở chuỗi 🔥')
    :doneN?sk+' · còn '+left+' nhiệm vụ nữa thôi!':sk+' · còn '+(nextM-n)+' ngày tới mốc '+nextM;
  const evL=EVENT?'<div class="dEv">'+EVN.ic+' Sự kiện '+EVN.name+': nhặt '+EVN.gift+' trên đảo · '+Math.min(8,LS.get('dinoEv:'+EVENT+':'+k.code)||0)+'/8 để nhận '+ITEMS.find(x=>x.id===EVN.item).n+'</div>':'';
  /* Thẻ gọn: một dòng tiêu đề (chuỗi ngày + lá chắn ở bên phải), 3 nhiệm vụ thành 3 ô ngang, dòng xếp hạng mỏng */
  const shield=S.sw!==isoWeek(new Date());
  box.innerHTML=evL+'<div class="dHd"><div class="dTt">Nhiệm vụ hôm nay <span>'+doneN+'/3</span><small>'+(D.all?'🎁 Đã nhận rương quà hôm nay':'🎁 Xong cả 3: nhận rương quà')+'</small></div>'+
    '<b class="dSk'+(n?'':' off')+'" title="Chuỗi ngày học liền">🔥 '+n+'</b>'+(shield?'<b class="dSk sh" title="Lá chắn: lỡ 1 ngày vẫn giữ chuỗi (mỗi tuần 1 lần)">🛡️</b>':'')+'</div>'+
    '<div class="dQs">'+D.q.map(m=>{const ok=m.c>=m.n;return '<div class="dQ'+(ok?' ok':'')+'"><span class="dIc" aria-hidden="true">'+(ok?'✅':DQ[m.k].ic)+'</span><span class="dN">'+m.c+'/'+m.n+'</span><span class="dT">'+DQ[m.k].t.replace('{n}',m.n)+'</span><span class="dBar"><i style="width:'+Math.round(m.c/m.n*100)+'%"></i></span></div>'}).join('')+'</div>'+
    '<a class="dRk" href="/xep-hang" onclick="event.preventDefault();scr(\'scrRank\')"><i aria-hidden="true">🏆</i><span id="dRkT">'+rkText(k.code)+'</span><b>Xem ›</b></a>';const kt=$('#kcTip');if(kt)kt.textContent=tip;rkLoad(k.code);const km=$('#kcMas');if(km&&km.getAttribute('src')!==MS)km.src=MS}
const mastered=st=>Object.values(st.it||{}).filter(v=>v[3]&&v[1]>=2&&v[1]>v[2]).length;
const weakOf=st=>Object.entries(st.it||{}).filter(([k,v])=>v[2]>0&&(!v[3]||v[2]>=v[1])).sort((a,b)=>(b[1][2]-b[1][1])-(a[1][2]-a[1][1])||b[1][4]-a[1][4]).map(([k,v])=>({id:k,label:v[0],bad:v[2],ok:v[1]}));
function statSum(st){const d={};Object.keys(st.d||{}).sort().slice(-14).forEach(k=>d[k]=st.d[k]);return{n:st.n||0,ok:st.ok||0,sk:st.sk||{},ch:st.ch||{},d,ms:mastered(st),wk:weakOf(st).slice(0,20).map(w=>[w.label.slice(0,90),w.bad,w.ok])}}
function statFromSum(sm){const it={};(sm.wk||[]).forEach((w,i)=>it['cloud-'+i]=[w[0],w[2]||0,w[1]||1,0,0]);return{n:sm.n||0,ok:sm.ok||0,sk:sm.sk||{},d:sm.d||{},ch:sm.ch||{},it,ms0:sm.ms||0}}
/* ================= Bản đồ phiêu lưu ================= */
const CHINFO=Object.fromEntries(Object.keys(CHS).map(n=>[n,CHS[n].info]));

/* ================= Thẻ nhiệm vụ (góc trái dưới thanh trên): mục tiêu, tiến độ, các bước, chỉ đường ================= */
const MIS={1:['🥚','Ấp nở trứng'],2:['🐚','Nhặt vỏ sò xây lâu đài cát'],3:['🗺️','Tìm kho báu theo bản đồ'],4:['🍄','Giúp dân làng làm việc'],5:['🧺','Thu hoạch giỏ quả'],
  6:['🧊','Đẽo băng xây nhà băng'],7:['📦','Giao bưu kiện đúng nhà'],8:['💎','Thắp sáng cột pha lê'],9:['⭐','Lấy mảnh sao trên các đảo'],10:['🌋','Xây tường đá chặn dung nham']};
const MS={last:-1,idle:0,arrow:null,at:0,tgt:null};
function misProg(){const m=String($('#eggs').textContent||'').match(/(\d+)\s*\/\s*(\d+)/);return m?[+m[1],+m[2]]:[0,0]}
function misBar(){const[a,b]=misProg(),n=Math.min(b,10);if(!b)return'';/* không có mục tiêu đếm (thăm tổ bạn): không hiện 0/0 */let h='';for(let i=0;i<n;i++)h+='<i class="'+(i<a?'on':'')+'"></i>';return h+'<small>'+a+'/'+b+'</small>'}
function misDraw(){try{const[a,b]=misProg();$('#misC').dataset.n=a+'/'+b}catch(e){}$('#misI').textContent=HOME?'🏡':(MIS[CH]||CHC.mis||['⭐'])[0];$('#misT').textContent=CHM.misT&&CHM.misT()?CHM.misT():(MIS[CH]||CHC.mis||['',''])[1];$('#misB').innerHTML=misBar()}
function misOpen(on){const P2=$('#misP');if(on){const r=$('#misBox').getBoundingClientRect();P2.style.top=(r.bottom+8)+'px';$('#misBox').classList.remove('mini')}P2.hidden=!on;$('#misC').setAttribute('aria-expanded',on);$('#misBub').hidden=true;if(!on)return;SFX.click();MS.idle=0;
  const I=CHINFO[CH],[a,b]=misProg(),cur=a<=0?0:a<b?1:2;$('#misPT').textContent='Chương '+CH+' · '+$('#misT').textContent;
  const ol=$('#misSt');ol.innerHTML='';I.how.forEach((t,i)=>{/* chơi online mục tiêu khác (goalOn): đổi số mục tiêu trong câu (lần xuất hiện cuối) cho khớp thanh tiến độ */const g=CHC.goal,n=goalN();if(g&&n&&n!==g)t=t.replace(new RegExp('\\b'+g+'\\b(?!.*\\b'+g+'\\b)'),n);const li=document.createElement('li');li.className=i<cur?'done':i===cur?'cur':'';li.textContent=t;ol.appendChild(li)})}
/* mục tiêu gần nhất để chỉ đường */
function misTargets(p){const L=[],pos=o=>o&&(o.g?o.g.position:o.position||o);
  if(CHM.guide)return CHM.guide(p)||[];
  if(CH===1){if(p.food<50){bushes.filter(b=>b.has).forEach(b=>L.push(b.g.position));prey.filter(r=>r.alive).forEach(r=>L.push(r.g.position))}else eggs.filter(e=>!e.done).forEach(e=>L.push(e.m.position));return L}
  if(CHM.bushTx||CHM.pick){bushes.filter(b=>b.has).forEach(b=>L.push(b.g.position));return L}
  bushes.filter(b=>b.has).forEach(b=>L.push(b.g.position));return L}
function misGuide(){const p=P[NET.role?NET.me:0];if(!p)return;const g=p.d.g.position,L=misTargets(p);
  if(!L.length){toast(CHM.guideMsg||'Làm theo các bước ở trên nhé!');return}
  let best=null,bd=1e9;L.forEach(q=>{const d=Math.hypot(q.x-g.x,q.z-g.z);if(d<bd){bd=d;best=q}});MS.tgt={x:best.x,z:best.z};MS.at=10;
  if(!MS.arrow){/* nón tròn màu vàng nằm ngang, mũi nhọn chỉ về mục tiêu */const a=new THREE.Group();
    const c=mesh(new THREE.ConeGeometry(.4,2.3,28,1),new THREE.MeshStandardMaterial({color:0xffd21f,roughness:.55,metalness:0,emissive:0x6a4a00,emissiveIntensity:.35}),0,0,0,a);c.rotation.x=Math.PI/2;c.castShadow=true;
    const cap=mesh(new THREE.CircleGeometry(.4,28),new THREE.MeshStandardMaterial({color:0xffe98a,roughness:.6}),0,0,-1.15,a);cap.rotation.y=Math.PI;scene.add(a);MS.arrow=a}
  misOpen(false);toast('Đi theo hình nón vàng nhé!')}
function misTick(dt){document.body.classList.toggle('playing',!!started);if(navigator.standalone&&!document.body.classList.contains('pwa'))document.body.classList.add('pwa');const on=started&&document.body.classList.contains('hudA');$('#misC').hidden=!on;$('#misBox').hidden=!on;{const tm=$('#tmap');if(!on&&tm.parentNode===$('#misBox'))document.body.appendChild(tm)}document.body.classList.toggle('misOn',on);if(!on){$('#misP').hidden=true;$('#misBub').hidden=true;return}
  const[a]=misProg(),k=a+':'+shells+':'+DR.r;if(k!==MS.last){if(MS.last!==-1&&a>0){const c=$('#misC');c.classList.remove('bump');void c.offsetWidth;c.classList.add('bump');const pl=document.createElement('span');pl.className='misPlus';pl.textContent='+1';$('#misI').appendChild(pl);setTimeout(()=>pl.remove(),1200);try{SFX.good()}catch(e){}}MS.last=k;MS.idle=0;misDraw()}
  /* bảng các bước luôn nằm ngay dưới khối nhiệm vụ, kể cả khi khung gợi ý hiện ra hoặc cao lên sau khi bảng đã mở */
  if(!$('#misP').hidden){const t=Math.round($('#misBox').getBoundingClientRect().bottom+8)+'px';if($('#misP').style.top!==t)$('#misP').style.top=t}
  if(!paused&&$('#misP').hidden){MS.idle+=dt;if(MS.idle>90){MS.idle=-60;{const r=$('#misBox').getBoundingClientRect();$('#misBub').style.top=(r.bottom+8)+'px'}$('#misBub').hidden=false;const c=$('#misC');c.classList.remove('wig');void c.offsetWidth;c.classList.add('wig');setTimeout(()=>$('#misBub').hidden=true,8000)}}
  {const tm=$('#tmap'),bx=$('#misBox'),mc=$('#misC'),j=!tm.hidden;if(tm.parentNode!==bx)bx.appendChild(tm);mc.classList.toggle('joined',j);document.body.classList.toggle('misJoin',j)}
  const A=MS.arrow;if(A){const p=P[NET.role?NET.me:0];MS.at-=dt;const g=p&&p.d.g.position,t=MS.tgt;
    if(!g||!t||MS.at<=0){A.visible=false;MS.tgt=null}else{const d=Math.hypot(t.x-g.x,t.z-g.z);if(d<4){A.visible=false;MS.tgt=null;MS.at=0;toast('Tới nơi rồi!');return}
      A.visible=true;const ux=(t.x-g.x)/d,uz=(t.z-g.z)/d,f=Math.min(4.3,(p.d.tagY||4.6)*.5+1.7)+.3*Math.sin(tSec*6);const yw=CS[0].yaw,cx=Math.sin(yw),cz=Math.cos(yw),away=Math.max(0,-(ux*cx+uz*cz)),bx=g.x+ux*f*(1-away)+cx*away*3.2,bz=g.z+uz*f*(1-away)+cz*away*3.2;A.position.set(bx,hAt(bx,bz)+.9,bz);A.rotation.y=Math.atan2(ux,uz);A.scale.setScalar(1)}}}
{const bx=document.createElement('div');bx.id='misBox';bx.hidden=true;document.body.appendChild(bx);bx.appendChild($('#misC'));['#misP','#misBub'].forEach(q=>document.body.appendChild($(q)));
 /* điện thoại: mặc định thu gọn; máy tính: mặc định mở. Bé đã tự chọn thì nhớ lựa chọn đó */try{const v=localStorage.getItem('dinoMisMini');if(v==='1'||(v==null&&matchMedia('(max-width:760px), (pointer:coarse)').matches))bx.classList.add('mini')}catch(e){}
 /* chạm biểu tượng: thu gọn / mở rộng thẻ nhiệm vụ */
 $('#misI').addEventListener('click',e=>{e.stopPropagation();const m=bx.classList.toggle('mini');try{localStorage.setItem('dinoMisMini',m?'1':'0')}catch(x){}misOpen(false);SFX.click()})}
$('#misC').onclick=()=>misOpen($('#misP').hidden);$('#misX').onclick=()=>misOpen(false);$('#misGo').onclick=misGuide;$('#misBub').onclick=()=>misOpen(true);
/* Nút trong khung gợi ý (Nghe…): chạy ngay khi nhấc ngón tay (pointerup), không chờ click. Trên iPhone click của các nút
   này có lúc không tới (nút Nghe nhiệm vụ không đọc dù các nút Nghe khác vẫn đọc). Click theo sau cú chạm đó thì bỏ để không đọc 2 lần;
   bấm chuột/bàn phím vẫn đi qua click như cũ. */
{const tm=$('#tmap');let last=null,lt=0;
 tm.addEventListener('pointerup',e=>{if(e.pointerType==='mouse'||e.button>0)return;const b=e.target.closest('button');if(!b||!tm.contains(b)||!b.onclick)return;
   const r=b.getBoundingClientRect();if(e.clientX<r.left-8||e.clientX>r.right+8||e.clientY<r.top-8||e.clientY>r.bottom+8)return;last=b;lt=performance.now();try{b.onclick(e)}catch(x){console.error(x)}});
 tm.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b===last&&performance.now()-lt<1000){e.stopPropagation();e.preventDefault();last=null}},true)}
/* chạm ra ngoài thì đóng bảng các bước; chạm vào khối nhiệm vụ (thẻ + khung gợi ý có nút Nghe) thì không đóng, để nút Nghe nhận đủ cú chạm */
addEventListener('pointerdown',e=>{if(!$('#misP').hidden&&!e.target.closest('#misP')&&!e.target.closest('#misBox'))misOpen(false)});
const MAPBASE=location.pathname.endsWith('/')?location.pathname:location.pathname.endsWith('.html')?location.pathname.replace(/[^/]*$/,''):location.pathname+'/';
const chImg=n=>MAPBASE+'img/ch'+n+'.jpg';
/* Bản đồ: chặng 1 ở đáy, mỗi chặng cao 118. Nền vẽ tay của 10 chặng đầu cao 1250 nằm ở đáy; có thêm chặng thì bản đồ cao thêm
   phía trên (nền trời chung). Vị trí ngang lặp lại theo chu kỳ 10. */
const MPX0=[86,212,288,186,78,166,284,206,90,190],MPX=[...Array(MAXCH)].map((_,i)=>MPX0[i%10]),MAPH=1250+Math.max(0,MAXCH-10)*118,mpY=n=>MAPH-100-(n-1)*118;
let mapPick=1;
const chOpen=n=>URLCH||n<=unl(),chHas=n=>badgesOf((PL[0]||{}).code).includes(n);
function mapSum(){const d=[...Array(MAXCH)].filter((_,i)=>chHas(i+1)).length;$('#mapSum').textContent=d+'/'+MAXCH+' huy hiệu · đang mở tới chương '+(URLCH?MAXCH:unl())}
/* Nền bản đồ: mỗi chặng một vùng cảnh (đồng cỏ, biển, rừng, làng nấm, vườn quả, núi tuyết, thị trấn, hang pha lê, đảo mây, núi lửa) có chuyển động nhẹ */
function mapBg(el,sv,df,W,anim){const A=(e,attr,vals,dur,extra)=>{if(!anim)return;const a=el('animate',Object.assign({attributeName:attr,values:vals,dur:dur+'s',repeatCount:'indefinite'},extra||{}),e);return a},
  T=(e,type,vals,dur,extra)=>{if(!anim)return;el('animateTransform',Object.assign({attributeName:'transform',type,values:vals,dur:dur+'s',repeatCount:'indefinite'},extra||{}),e)},
  rnd=(i,k)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x)},side=(i,k)=>{/* ưu tiên hai bên mép, tránh đường đi ở giữa */const r=rnd(i,k);return r<.5?r*2*Math.max(70,(W-260)/2):W-r%.5*2*Math.max(70,(W-260)/2)};
  const g=el('linearGradient',{id:'mbg',x1:0,y1:0,x2:0,y2:1},df);
  [[0,'#ffb48a'],[.09,'#ffd9b8'],[.16,'#cfe8ff'],[.22,'#e3f2ff'],[.27,'#d9cdf3'],[.31,'#cdbfee'],[.37,'#f3e7d3'],[.45,'#f1f6ff'],[.49,'#e4f1fb'],[.56,'#fbe9c4'],[.64,'#f7dcc0'],[.72,'#bfe5a8'],[.79,'#a9dd95'],[.83,'#bfe9f7'],[.88,'#f6e6b4'],[.92,'#c9ecb0'],[1,'#a8dc8a']].forEach(([o,c])=>el('stop',{offset:o,'stop-color':c},g));
  el('rect',{x:0,y:0,width:W,height:1250,fill:'url(#mbg)'});
  el('path',{d:`M0 140 Q${W*.3} 160 ${W*.6} 142 T${W} 150 L${W} 175 Q${W*.5} 190 0 172 Z`,fill:'#c98a6a',opacity:.35});
  /* Núi lửa (chương 10) */
  {const vx=W-Math.max(70,W*.2);el('path',{d:`M${vx-120} 150 L${vx-30} 40 L${vx+30} 40 L${vx+120} 150 Z`,fill:'#8a5a4a',opacity:.75});el('path',{d:`M${vx-30} 40 L${vx-12} 70 L${vx+4} 52 L${vx+16} 74 L${vx+30} 40 Z`,fill:'#ff6a2b',opacity:.9});
   const lv=el('ellipse',{cx:vx,cy:40,rx:30,ry:7,fill:'#ffb13b'});A(lv,'opacity','.6;1;.6',1.6);
   for(let i=0;i<4;i++){const c=el('circle',{cx:vx+(i-1.5)*8,cy:32,r:9+i*2,fill:'#9a8f8f',opacity:0});A(c,'cy','34;-30',4,{begin:i+'s'});A(c,'opacity','.55;0',4,{begin:i+'s'});A(c,'r',(8+i)+';'+(20+i*3),4,{begin:i+'s'})}
   const vx2=Math.max(50,W*.12);el('path',{d:`M${vx2-60} 175 L${vx2} 110 L${vx2+60} 175 Z`,fill:'#a46b55',opacity:.45})}
  /* Đảo mây (chương 9): sao lấp lánh, mây trôi */
  for(let i=0;i<14;i++){const x=rnd(i,1)*W,y=150+rnd(i,2)*130,st=el('path',{d:`M${x} ${y-5}l1.6 3.4 3.4 1.6-3.4 1.6-1.6 3.4-1.6-3.4-3.4-1.6 3.4-1.6z`,fill:'#fff'});A(st,'opacity','.2;1;.2',2+rnd(i,3)*2,{begin:(rnd(i,4)*2)+'s'})}
  {const fi=el('g',{opacity:.85});const ix=side(3,5);el('ellipse',{cx:ix,cy:250,rx:46,ry:12,fill:'#8bcf6e'},fi);el('path',{d:`M${ix-44} 252 Q${ix} 300 ${ix+44} 252 Z`,fill:'#a77c5a'},fi);T(fi,'translate','0 0;0 -8;0 0',5)}
  /* Hang pha lê (chương 8) */
  for(let i=0;i<9;i++){const x=side(i,6),y=300+rnd(i,7)*90,h=18+rnd(i,8)*26,c=['#b48cff','#7fd3ff','#ff9ad5'][i%3];const cr=el('path',{d:`M${x} ${y} l${h*.3} ${-h} l${h*.3} ${h} z`,fill:c,opacity:.75,stroke:'#fff','stroke-width':1.5});A(cr,'opacity','.45;.95;.45',2.4+rnd(i,9)*2,{begin:(rnd(i,10)*2)+'s'})}
  /* Thị trấn (chương 7) */
  for(let i=0;i<6;i++){const x=side(i,11),y=440+rnd(i,12)*60,w=22+rnd(i,13)*12,c=['#f2a66b','#8ec6e8','#e88a8a','#b9d77a'][i%4];el('rect',{x:x-w/2,y:y-w*.8,width:w,height:w*.8,rx:2,fill:c,opacity:.8});el('path',{d:`M${x-w/2-3} ${y-w*.8} L${x} ${y-w*1.25} L${x+w/2+3} ${y-w*.8} Z`,fill:'#a35a4a',opacity:.8});el('rect',{x:x-3,y:y-9,width:6,height:9,fill:'#5a3a2a',opacity:.7})}
  /* Núi tuyết (chương 6) + tuyết rơi */
  for(let i=0;i<5;i++){const x=i%2?W-rnd(i,14)*W*.25:rnd(i,14)*W*.25,y=620,h=70+rnd(i,15)*40;el('path',{d:`M${x-h*.8} ${y} L${x} ${y-h} L${x+h*.8} ${y} Z`,fill:'#9fb8cf',opacity:.6});el('path',{d:`M${x-h*.25} ${y-h*.7} L${x} ${y-h} L${x+h*.25} ${y-h*.7} L${x+h*.1} ${y-h*.62} L${x-h*.08} ${y-h*.72} Z`,fill:'#fff',opacity:.9})}
  el('path',{d:`M0 612 Q${W*.2} 596 ${W*.4} 614 T${W*.8} 608 T${W} 612 L${W} 650 Q${W*.5} 668 0 648 Z`,fill:'#fff',opacity:.85});
  for(let i=0;i<18;i++){const x=rnd(i,16)*W,f=el('circle',{cx:x,cy:500,r:2+rnd(i,17)*2,fill:'#fff',opacity:.9});A(f,'cy','500;640',5+rnd(i,18)*4,{begin:(-rnd(i,19)*8)+'s'});A(f,'cx',x+';'+(x+12)+';'+x,3+rnd(i,20)*2)}
  /* Vườn trái cây (chương 5) */
  for(let i=0;i<7;i++){const x=side(i,21),y=700+rnd(i,22)*50,tr=el('g',{});el('rect',{x:x-3,y:y-4,width:6,height:16,fill:'#8a5a3a',opacity:.8},tr);el('circle',{cx:x,cy:y-12,r:15,fill:'#6fbf4f',opacity:.85},tr);
    for(let k=0;k<3;k++)el('circle',{cx:x-7+k*7,cy:y-14+(k%2)*6,r:3,fill:['#ff6b4a','#ffcc33','#ff8fb0'][(i+k)%3]},tr);T(tr,'rotate',`-2 ${x} ${y+12};2 ${x} ${y+12};-2 ${x} ${y+12}`,3+rnd(i,23)*2)}
  /* Làng nấm (chương 4) */
  for(let i=0;i<6;i++){const x=side(i,24),y=820+rnd(i,25)*40,r=10+rnd(i,26)*8;el('rect',{x:x-r*.35,y:y-r*.2,width:r*.7,height:r*.9,rx:2,fill:'#f6ead2',opacity:.9});el('path',{d:`M${x-r} ${y} Q${x} ${y-r*1.6} ${x+r} ${y} Z`,fill:i%2?'#e8604a':'#8fb7ff',opacity:.9});
    for(let k=0;k<3;k++)el('circle',{cx:x-r*.5+k*r*.5,cy:y-r*.45-(k%2)*r*.2,r:r*.13,fill:'#fff'})}
  /* Rừng rậm (chương 3): cây cọ đung đưa */
  for(let i=0;i<7;i++){const x=side(i,27),y=950+rnd(i,28)*40,pm=el('g',{});el('path',{d:`M${x} ${y} q4 -22 2 -40`,stroke:'#8a5a3a','stroke-width':5,fill:'none','stroke-linecap':'round'},pm);
    for(let k=0;k<5;k++){const a=-150+k*30;el('path',{d:`M${x+2} ${y-40} q${Math.cos(a*Math.PI/180)*14} ${Math.sin(a*Math.PI/180)*14-6} ${Math.cos(a*Math.PI/180)*26} ${Math.sin(a*Math.PI/180)*26+6}`,stroke:'#3f9d4a','stroke-width':5,fill:'none','stroke-linecap':'round'},pm)}
    T(pm,'rotate',`-3 ${x} ${y};3 ${x} ${y};-3 ${x} ${y}`,2.6+rnd(i,29)*1.5)}
  /* Bãi biển (chương 2): sóng vỗ */
  {const sea=el('g',{});el('rect',{x:-20,y:1040,width:W+40,height:46,fill:'#7fd0f0',opacity:.55},sea);
   for(let k=0;k<2;k++){let d=`M-40 ${1042+k*14}`;for(let x=-40;x<W+40;x+=30)d+=` q15 -8 30 0`;const wv=el('path',{d,stroke:'#fff','stroke-width':3,fill:'none',opacity:.8},sea);T(wv,'translate',`0 0;${k?-30:30} 0;0 0`,3+k)}
   el('rect',{x:-20,y:1086,width:W+40,height:12,fill:'#f6e2a8',opacity:.9});
   for(let i=0;i<6;i++){const x=rnd(i,30)*W;el('path',{d:`M${x-6} 1094 q6 -10 12 0 z`,fill:'#ffb3a7'})}}
  /* Đồng cỏ (chương 1): đồi, hoa, bướm */
  el('path',{d:`M0 1170 Q${W*.25} 1120 ${W*.5} 1165 T${W} 1150 L${W} 1250 L0 1250 Z`,fill:'#8fd06c',opacity:.7});el('path',{d:`M0 1210 Q${W*.3} 1180 ${W*.6} 1215 T${W} 1200 L${W} 1250 L0 1250 Z`,fill:'#79c25a',opacity:.8});
  for(let i=0;i<16;i++){const x=rnd(i,31)*W,y=1180+rnd(i,32)*60;el('circle',{cx:x,cy:y,r:3.2,fill:['#fff','#ffd23f','#ff8fb0'][i%3]})}
  for(let i=0;i<3;i++){const b=el('g',{});const x=side(i,33),y=1110+i*20;el('path',{d:`M${x} ${y} q-7 -8 -9 0 q2 6 9 0 q7 -8 9 0 q-2 6 -9 0`,fill:['#ff9ad5','#ffd23f','#9ad5ff'][i]},b);T(b,'translate',`0 0;14 -10;-6 -18;0 0`,6+i*2)}
  /* Mây trôi và chim bay khắp bản đồ */
  for(let i=0;i<5;i++){const y=60+i*240+rnd(i,34)*60,c=el('g',{opacity:.85});el('ellipse',{cx:0,cy:0,rx:34,ry:12,fill:'#fff'},c);el('circle',{cx:-12,cy:-8,r:12,fill:'#fff'},c);el('circle',{cx:8,cy:-11,r:15,fill:'#fff'},c);
    const x0=rnd(i,35)*W;c.setAttribute('transform',`translate(${x0} ${y})`);T(c,'translate',`${-60} ${y};${W+60} ${y}`,40+rnd(i,36)*30,{begin:(-rnd(i,37)*60)+'s'})}
  for(let i=0;i<3;i++){const y=330+i*300,bd=el('g',{});el('path',{d:'M0 0 q6 -6 12 0 q6 -6 12 0',stroke:'#3d5340','stroke-width':2,fill:'none',opacity:.6},bd);T(bd,'translate',`${W+30} ${y};${-40} ${y-40}`,22+i*6,{begin:(-i*7)+'s'})}}
/* Số bạn đang ở đảo chung của từng chương (máy chủ đếm kết nối), hỏi lại tối đa mỗi 20 giây */
const ROOMS={n:{},t:0};
function roomsLoad(){if(Date.now()-ROOMS.t<20000)return;ROOMS.t=Date.now();fetchT('https://sync.tway.dev/rooms?n='+MAXCH,{cache:'no-store'}).then(r=>r.json()).then(d=>{if(!d||typeof d!=='object')return;ROOMS.n=d;
  if(!$('#scrMap').hidden){if($('#scrMap').classList.contains('det'))roomsSheet();else mapDraw()}}).catch(()=>{})}
function roomsSheet(){const e=$('#shRoom');if(!e)return;const k=ROOMS.n[mapPick]||0;e.hidden=!(k&&chOpen(mapPick));e.textContent=k+' bạn đang chơi đảo chung chương này'}
/* Khoảng cách tới vật cản đầu tiên (tán cây...) trên đường từ khủng long tới máy quay, theo hướng yaw */
function camBlock(c,yaw,D){const cp=Math.cos(c.pitch),sx=Math.sin(yaw),sz=Math.cos(yaw);let best=1e9;
  for(const o of solids){const ox=o.x-c.T.x,oz=o.z-c.T.z,t=ox*sx+oz*sz;if(t<=.5||t>=D*cp)continue;const rr=o.r*3.2+.6;
    if(Math.abs(ox*sz-oz*sx)<rr&&Math.tan(c.pitch)*t<5.5)best=Math.min(best,(t-rr*.6)/cp)}return best}
/* Hướng nhìn ít bị che nhất, ưu tiên hướng mặc định (yaw 0) */
function camBestYaw(c,D){let by=0,bs=-1;for(let k=0;k<12;k++){const y=(k%2?1:-1)*Math.ceil(k/2)*Math.PI/6,sc=Math.min(camBlock(c,y,D),D)-k*.05;if(sc>bs+.01){bs=sc;by=y}}return by}
function mapDraw(){roomsLoad();const sv=$('#mapSvg'),NS='http://www.w3.org/2000/svg',el=(t,a,p)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);(p||sv).appendChild(e);return e};sv.innerHTML='';
  /* Bản đồ phủ kín khung: chiều ngang theo khung, các chặng nằm giữa */
  const ww=$('#mapWrap').clientWidth||360,sc=Math.min(1.35,Math.max(.85,ww/360)),W=Math.max(360,Math.round(ww/sc)),dxm=(W-360)/2;sv.setAttribute('viewBox','0 0 '+W+' '+MAPH);
  const df=el('defs',{});
  const gr=el('filter',{id:'mgray'},df);el('feColorMatrix',{type:'saturate',values:'0.1'},gr);
  {/* phần thêm phía trên cho chương sau chương 10, rồi nền 10 chặng đầu dịch xuống đáy */const up=MAPH-1250;
   if(up>0){const gu=el('linearGradient',{id:'mbgU',x1:0,y1:0,x2:0,y2:1},df);[[0,'#9fd0ff'],[1,'#ffb48a']].forEach(([o,c])=>el('stop',{offset:o,'stop-color':c},gu));el('rect',{x:0,y:0,width:W,height:up+2,fill:'url(#mbgU)'})}
   const bg=el('g',{transform:'translate(0 '+up+')'}),elB=(t,a,p)=>el(t,a,p||bg);mapBg(elB,bg,df,W,!matchMedia('(prefers-reduced-motion: reduce)').matches)}
  const top=el('g',{transform:'translate('+dxm+' 0)'});const el0=el;{const el=(t,a,p)=>el0(t,a,p||top);
  let d='M'+MPX[0]+' '+mpY(1);for(let n=2;n<=MAXCH;n++){const x1=MPX[n-2],y1=mpY(n-1),x2=MPX[n-1],y2=mpY(n);d+=' C'+x1+' '+(y1-60)+' '+x2+' '+(y2+60)+' '+x2+' '+y2}
  el('path',{d,fill:'none',stroke:'#c9b089',"stroke-width":16,"stroke-linecap":'round',opacity:.55});el('path',{d,fill:'none',stroke:'#fff',"stroke-width":4,"stroke-dasharray":'2 12',"stroke-linecap":'round'});
  for(let n=1;n<=MAXCH;n++){const x=MPX[n-1],y=mpY(n),I=CHINFO[n],op=chOpen(n),dn=chHas(n),gN=el('g',{class:'mnode'+(op?'':' lock')+(n===CH?' cur':''),tabindex:0,role:'button','aria-label':'Chương '+n+': '+CHS[n].n});
    const cp=el('clipPath',{id:'mc'+n},df);el('circle',{cx:x,cy:y,r:34},cp);
    el('circle',{cx:x,cy:y+5,r:41,fill:'rgba(0,0,0,.15)'},gN);el('circle',{cx:x,cy:y,r:41,fill:op?I.c:'#b9c0b5'},gN);
    const im=el('image',{href:chImg(n),x:x-60,y:y-34,width:120,height:68,'clip-path':'url(#mc'+n+')',preserveAspectRatio:'xMidYMid slice'},gN);if(!op)im.setAttribute('filter','url(#mgray)');
    el('circle',{cx:x-30,cy:y-30,r:14,fill:'#fff',stroke:op?I.c:'#9aa49a','stroke-width':3},gN);const tn=el('text',{x:x-30,y:y-25,'text-anchor':'middle','font-size':15,'font-weight':900,fill:'#173a2a'},gN);tn.textContent=n;
    if(!op){el('circle',{cx:x,cy:y,r:16,fill:'rgba(23,58,42,.75)'},gN);el('rect',{x:x-7,y:y-2,width:14,height:11,rx:2,fill:'#fff'},gN);el('path',{d:'M'+(x-4)+' '+(y-2)+'v-4a4 4 0 0 1 8 0v4',fill:'none',stroke:'#fff','stroke-width':2.4},gN)}
    if(dn){el('circle',{cx:x+31,cy:y-29,r:13,fill:'#ffc83d',stroke:'#b07800','stroke-width':2},gN);el('path',{d:'M'+(x+31)+' '+(y-37)+'l2.4 5 5.4.6-4 3.7 1.1 5.3-4.9-2.7-4.9 2.7 1.1-5.3-4-3.7 5.4-.6z',fill:'#fff'},gN)}
    const lw=CHS[n].n.length*7.1+22,lx=Math.min(350-lw,Math.max(10,x-lw/2));el('rect',{x:lx,y:y+46,width:lw,height:24,rx:12,fill:op?'#fff':'#eef1ea',stroke:op?I.c:'#c8cfc4','stroke-width':2},gN);
    const tl=el('text',{x:lx+lw/2,y:y+63,'text-anchor':'middle','font-size':13,'font-weight':800,fill:op?'#173a2a':'#7a857a'},gN);tl.textContent=CHS[n].n;
    if(n===CH){const m=el('g',{class:'mdino'},gN);el('ellipse',{cx:x+44,cy:y+2,rx:13,ry:9,fill:'#5cb85c'},m);el('circle',{cx:x+55,cy:y-8,r:7,fill:'#5cb85c'},m);el('circle',{cx:x+57,cy:y-10,r:1.8,fill:'#173a2a'},m);el('path',{d:'M'+(x+32)+' '+(y+2)+'l-7 4 7 1z',fill:'#5cb85c'},m)}
    const k=op&&ROOMS.n[n];if(k){const t=k+' bạn',bw=t.length*7+18;el('rect',{x:x+8,y:y+18,width:bw,height:20,rx:10,fill:'#2f6fd6',stroke:'#fff','stroke-width':2},gN);const tk=el('text',{x:x+8+bw/2,y:y+32,'text-anchor':'middle','font-size':11.5,'font-weight':900,fill:'#fff'},gN);tk.textContent=t}
    const open=()=>{SFX.click();mapSheet(n)};gN.addEventListener('click',open);gN.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}})}}
  const w=$('#mapWrap');requestAnimationFrame(()=>{const r=sv.getBoundingClientRect(),k=r.height/MAPH;w.scrollTop=Math.max(0,mpY(CH)*k-w.clientHeight/2)})}
function mapSheet(n){if(mapIG){mapGoIG(n);return}mapPick=n;const I=CHINFO[n],op=chOpen(n);$('#shImg').src=chImg(n);$('#shImg').alt='Ảnh chương '+n;$('#shNum').textContent='Chương '+n;$('#shNum').style.background=I.c;$('#shName').textContent=CHS[n].n;
  const ul=$('#shHow');ul.innerHTML='';I.how.forEach(t=>{const li=document.createElement('li');li.textContent=t;ul.appendChild(li)});$('#shSkill').textContent=I.sk;$('#shRw').textContent=I.rw;
  $('#shDone').hidden=!chHas(n);$('#shLock').hidden=op;$('#shLock').textContent='Hoàn thành Chương '+(n-1)+' để mở chương này.';$('#shLocal').disabled=$('#shOnline').disabled=!op;$('#shPrev').disabled=n<=1;$('#shNext').disabled=n>=MAXCH;$('#chSheet').hidden=false;roomsSheet();roomsLoad();$('#scrMap').classList.add('det');try{$('#start').scrollTop=0;$('#scrMap').scrollIntoView({block:'start'})}catch(e){}}
let mapRz;addEventListener('resize',()=>{clearTimeout(mapRz);mapRz=setTimeout(()=>{if(!$('#scrMap').hidden&&!$('#scrMap').classList.contains('det'))mapDraw()},250)});
function mapBack(){$('#chSheet').hidden=true;$('#scrMap').classList.remove('det')}
function mapClose(){if(!mapIG)return;const p=mapIG.p;mapIG=null;{const nt=$('#scrMap .mapNote');if(nt&&nt.dataset.t)nt.textContent=nt.dataset.t}mapBack();$('#start').hidden=true;$('#start').classList.remove('ing');$('#scrMap').classList.remove('ing');paused=p;$('#goCh').setAttribute('aria-expanded','false')}
/* bản đồ trong game: chạm vào chương đã mở là sang chương đó luôn, giữ chế độ đang chơi (một máy 1–2 người, hoặc online) */
function mapGoIG(n){if(!chOpen(n))return;SFX.click();if(n===CH&&!HOME){mapClose();return}mapClose();mapLeave(n)}
const mapPlay=mode=>{const n=mapPick;mapBack();if(n===CH)scr(mode);else gotoCh(n,{scr:mode,n:nLocal})};
{const b=$('#scrMap .scrTop .back');if(b){const f=b.onclick;b.onclick=e=>{if(mapIG){SFX.click();mapClose()}else if(f)f(e)}}}
$('#shLocal').onclick=()=>mapPlay('scrLocal');$('#shOnline').onclick=()=>mapPlay('scrOnline');$('#shClose').onclick=()=>{SFX.click();mapBack()};$('#shPrev').onclick=()=>{SFX.click();mapSheet(mapPick-1)};$('#shNext').onclick=()=>{SFX.click();mapSheet(mapPick+1)};

mapSum();
/* Nút "Chơi ngay" trên ảnh màn đầu: vào chương bé chơi gần nhất với chế độ đã chọn (một máy thì chơi tiếp đảo đã lưu).
   Bé mới: chương 1, chơi online đảo chung. */
function playNowPlan(){const L=lastGet();let ch=L&&+L.ch||1;if(!chOpen(ch))ch=1;return{ch,m:L&&L.m==='local'?'local':'on',n:L&&L.n===2?2:1}}
function playNowSync(){const P_=playNowPlan();$('#pnSub').textContent='Chương '+P_.ch+' · '+(P_.m==='on'?'Chơi online':'Một máy · '+P_.n+' người')}
$('#playNow').onclick=()=>{if(!$('#busy').hidden)return;SFX.init();SFX.click();const P_=playNowPlan();
  if(P_.m==='local'){nLocal=P_.n;segSync();resumeSync();if(P_.ch===CH){scr('scrLocal');go(P_.n===1,!!LS.get(saveKey(P_.n===1)))}else gotoCh(P_.ch,{m:'local',n:P_.n,r:1})}
  else if(P_.ch===CH){scr('scrOnline');$('#mo').click()}else gotoCh(P_.ch,{m:'on'})};
playNowSync();
try{performance.mark('dino-ge')}catch(e){}layout();try{window.dinoLoad&&dinoLoad(85)}catch(e){}
{let a=null;try{a=JSON.parse(sessionStorage.getItem('dinoAuto')||'null');sessionStorage.removeItem('dinoAuto')}catch(e){}
 if(a&&a.n){nLocal=a.n;segSync();resumeSync()}
 const unboot=()=>document.documentElement.classList.remove('boot');setTimeout(unboot,9000);
 if(a&&a.m==='local')setTimeout(()=>{scr('scrLocal');go(nLocal===1,!!(a.r&&LS.get(saveKey(nLocal===1))));unboot()},200);
 else if(a&&a.m==='on')setTimeout(()=>{scr('scrOnline');$('#mo').click();unboot()},300);
 else if(a&&a.scr){scr(a.scr);unboot()}
 else if(DAO)setTimeout(()=>{scr('scrOnline');unboot()},100);
 else unboot()}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{P.forEach(p=>{if(p.tag)setTag(p)});});
/* Dịch shader của cả cảnh song song (KHR_parallel_shader_compile) trước khung hình đầu, thay vì dịch lần lượt và đứng hình lúc vẽ
   lần đầu. Trong lúc chờ, thẻ dựng đảo vẫn hiện và phần trăm vẫn chạy; quá 8 giây thì vẽ luôn. */
{let fired=0;const done=()=>{if(fired++)return;try{performance.mark('dino-compiled');window.dinoLoad&&dinoLoad(100)}catch(e){}const l=$('#load');if(l)l.remove();requestAnimationFrame(loop);try{window.__dinoStarted&&window.__dinoStarted()}catch(e){}};
 let p=null;try{p=R.compileAsync?R.compileAsync(scene,cams[0]):null}catch(e){p=null}
 if(p)Promise.race([p,new Promise(f=>setTimeout(f,8000))]).then(done,done);else done()}
}