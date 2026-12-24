/* Chương 4: Làng Nấm. Đọc việc dân làng nhờ, nhìn đồng hồ làng rồi tới đúng chỗ, đúng giờ để làm giúp.
   Mỗi 120 giây có chợ phiên 25 giây: tới tháp đồng hồ xếp đúng các việc trong ngày được 20 sao.
   Dời nguyên từ game.js, giữ đúng luật, số sao, chữ thông báo và thứ tự gọi rnd(). Dân làng (villager, vils) vẫn ở lõi
   vì chương 5 và 7 cũng dùng. */
DinoCh(4, G => {
  const clockHands = [], Q = s => document.querySelector(s);
  const at = L => ({ x: L.x, y: G.hAt(L.x, L.z), z: L.z });
  /* Đồng hồ làng: 1 giây thật = 2 phút trong làng; ai cũng thấy cùng một giờ */
  const VCLK=2,vNowF=()=>Date.now()/1000*VCLK,vNow=()=>Math.floor(vNowF());
  const vTxt=m=>{m=((m%720)+720)%720;return(Math.floor(m/60)||12)+':'+String(m%60).padStart(2,'0')};
  const NUMW=['twelve','one','two','three','four','five','six','seven','eight','nine','ten','eleven'];
  function timeWords(T){const m=((T%720)+720)%720,h=Math.floor(m/60),mm=m%60,w=k=>NUMW[k%12];return mm===0?w(h)+" o'clock":mm===30?'half past '+w(h):mm===15?'quarter past '+w(h):'quarter to '+w(h+1)}
  const JOBS={coop:['feed the chickens','feeds the chickens'],well:['get some water from the well','gets water from the well'],flowers:['water the flowers','waters the flowers'],
    bakery:['bake the bread','bakes the bread'],bell:['ring the school bell','rings the school bell'],clothes:['hang up the clothes','hangs up the clothes']};
  const JK=Object.keys(JOBS),JOFF={starters:[0,0],movers:[30,30],flyers:[15,45]},WHO=['Grandma','Grandpa','Aunt Rosie','Uncle Bob'];
  function jobFor(p){const{LK}=G;if(!p.jd)p.jd=new Set();const lv=p.lv||LK,li={starters:0,movers:1,flyers:2}[lv]||2,now=vNow();
    for(let s=Math.floor(now/120)-1;;s++){const T=(s+1)*120+JOFF[lv][s&1];if(T+25<now||p.jd.has(s))continue;const h=(Math.imul(s,2654435761)+li*97+p.i*13)>>>0;return{s,T,st:JK[h%6],lv,who:WHO[(h>>>3)%4]}}}
  function jobText(j){const tw=timeWords(j.T),[a,b]=JOBS[j.st];if(j.lv==='starters')return a[0].toUpperCase()+a.slice(1)+' at '+tw+'.';
    if(j.lv==='movers')return'Can you '+a+' at '+tw+', please?';return j.who+' usually '+b+' at '+tw+', but today '+(/Grandpa|Uncle/.test(j.who)?'he':'she')+' is busy. Please do it for '+(/Grandpa|Uncle/.test(j.who)?'him':'her')+'.'}
  let jobT=0;function jobTick(dt){if((jobT-=dt)>0)return;jobT=.5;jobUpd()}
  function jobUpd(force){const{shells,goalN,NET,P,toast,has,SFX,say,LK}=G;const box=Q('#tmap');if(!G.started){box.hidden=true;return}box.hidden=shells>=goalN();Q('#tmT').textContent='Việc dân làng nhờ';Q('#tmN').textContent=Math.min(shells+1,goalN())+'/'+goalN();
    const ps=NET.role?[P[NET.me]]:P.filter(p=>!p.off),js=ps.map(p=>[p,jobFor(p)]);
    js.forEach(([p,j])=>{if(p.lastJob!=null&&p.lastJob!==j.s&&!p.jd.has(p.lastJob))toast(p.name+' lỡ giờ mất rồi! Dân làng nhờ việc khác.',p.i);p.lastJob=j.s});
    const m=vNow(),dig=ps.some(p=>(p.lv||LK)==='starters'||has(p,'watch'));let c=Q('#tmClk');
    if(!c.firstChild){c.innerHTML='<svg class="clk" viewBox="0 0 44 44"><circle cx="22" cy="22" r="20" fill="#fff" stroke="#8a6420" stroke-width="3"/>'+[...Array(12)].map((_,k)=>{const a=k/12*Math.PI*2;return'<circle cx="'+(22+Math.sin(a)*16.5).toFixed(1)+'" cy="'+(22-Math.cos(a)*16.5).toFixed(1)+'" r="'+(k%3?1:1.8)+'" fill="#4a3410"/>'}).join('')+'<line id="vh" x1="22" y1="22" x2="22" y2="12" stroke="#222" stroke-width="3" stroke-linecap="round"/><line id="vm" x1="22" y1="22" x2="22" y2="7" stroke="#c0392b" stroke-width="2" stroke-linecap="round"/><circle cx="22" cy="22" r="2" fill="#222"/></svg><span id="vd"></span>'}
    Q('#vh').setAttribute('transform','rotate('+((m%720)/2)+' 22 22)');Q('#vm').setAttribute('transform','rotate('+((m%60)*6)+' 22 22)');Q('#vd').textContent=dig?vTxt(m):'';
    const sig=js.map(([p,j])=>p.i+':'+j.s+':'+j.st).join('|');if(sig===box.dataset.sig&&!force)return;box.dataset.sig=sig;const L=Q('#tmL');L.innerHTML='';
    js.forEach(([p,j])=>{const t=jobText(j),r=document.createElement('p'),w=document.createElement('i'),tx=document.createElement('span'),b=document.createElement('button');w.textContent=p.name;tx.textContent=t;b.textContent='Nghe';b.onclick=()=>{SFX.init();say(t)};
      if(js.length>1)r.append(w);r.append(tx,b);L.appendChild(r)})}

  /* Chợ phiên: xếp các việc trong ngày theo thứ tự */
  function makeRoutineQ(p){const{LK,shuffle}=G;const lv=p.lv||LK,A=lv==='starters'?['get up','have breakfast','go to school','have lunch','play in the park','go to bed']:['wake up','have a shower','have breakfast','catch the bus','have lunch','do my homework','have dinner','go to bed'];
    const pickIdx=shuffle(A.map((_,i)=>i)).slice(0,4).sort((a,b)=>a-b),order=pickIdx.map(i=>A[i]);let ch=shuffle(order.slice());for(let t=0;t<5&&ch.join()===order.join();t++)ch=shuffle(order.slice());
    return{id:'rt-'+lv+'-'+order.join('|'),label:order.join(' → '),tag:'Chợ phiên',q:'Chạm theo thứ tự trong ngày, từ sáng đến tối.',sq:'Put the activities in order, from morning to night.',order,chips:ch,end:'',sep:' → ',opts:[],ans:order.join(' → '),say:'First I '+order.join(', then I ')+'.',time:45}}

  return {
    intro: 'Đọc việc dân làng nhờ, nhìn đồng hồ rồi làm đúng giờ!',
    lmk: { clock: { x: 12, z: -17, n: 'clock', h: 8.6 }, coop: { x: 22, z: -4, n: 'chickens', h: 4.6 }, well: { x: -4, z: 18, n: 'well', h: 4.4 }, flowers: { x: 16, z: 20, n: 'flowers', h: 3.2 },
      bakery: { x: -24, z: 6, n: 'bakery', h: 4.6 }, bell: { x: 28, z: 9, n: 'bell', h: 5 }, clothes: { x: -12, z: -28, n: 'clothes', h: 4 } },
    // màu tán cây, màu bụi cỏ, loài thú nhỏ, màu trời hoàng hôn, mặt trời đỏ cam lúc có trăng
    tone: [.85, .85, .1, .6, .3, .5, .85, .1],
    tuft: 0x8a8a3a,
    crit: ['chick', 'rabbit', 'mouse', 'chick', 'frog', 'beetle', 'chick'],
    skyc: { top: 0x34327e, mid: 0xf0a890 },
    moonSun: [0xff9a6a, 120],
    decor() { /* nấm khổng lồ */
      const { THREE, mesh, S, scene, hAt, rnd, freeSpot, solids, WR } = G;
      for(let n=0,N=26*G.AK|0;n<N;n++){G.RS=n>=26;/* 26 nấm đầu giữ chỗ cũ, phần thêm ở vùng mới */const q=n<26?freeSpot(10,G.WR0-4,1.6):freeSpot(G.WR0-4,WR-4,1.6);if(!q)continue;const[x,z]=q,g=new THREE.Group(),s=.8+rnd()*1.1;g.position.set(x,hAt(x,z),z);g.rotation.y=rnd()*6;
    mesh(new THREE.CylinderGeometry(.35*s,.5*s,2.6*s,10),0xf3e8d2,0,1.3*s,0,g);const cc=[0xe0442f,0xf08a2a,0x9a5fd0,0xd9486e][n%4];
    const cap=mesh(new THREE.SphereGeometry(1.5*s,18,10,0,Math.PI*2,0,Math.PI/2),cc,0,2.5*s,0,g);cap.scale.y=.7;
    for(let i=0;i<7;i++){const a=i*.9,r=(.5+(i%3)*.35)*s;mesh(S(.16*s,8,6),0xffffff,Math.cos(a)*r,2.5*s+Math.sqrt(Math.max(0,2.25*s*s-r*r))*.68,Math.sin(a)*r,g)}
    scene.add(g);solids.push({x,z,r:.6*s})}G.RS=0;
  for(let n=0,N=40*G.ISLK|0;n<N;n++){G.RS=n>=40;const a=rnd()*6.28,d=WR+4+rnd()*40,g=new THREE.Group(),s=2+rnd()*2.5;g.position.set(Math.cos(a)*d,hAt(Math.cos(a)*d,Math.sin(a)*d),Math.sin(a)*d);
    mesh(new THREE.CylinderGeometry(.35*s,.5*s,2.6*s,8),0xf3e8d2,0,1.3*s,0,g);const cap=mesh(new THREE.SphereGeometry(1.5*s,14,8,0,Math.PI*2,0,Math.PI/2),[0xe0442f,0xf08a2a,0x9a5fd0][n%3],0,2.5*s,0,g);cap.scale.y=.7;scene.add(g)}G.RS=0;
    },
    castle(g, add, T) { /* nhà nấm của khủng long con, hiện dần theo số việc đã giúp */
      const { THREE, mesh, S } = G;
      add(mesh(new THREE.CylinderGeometry(1.3,1.5,2.4,16),0xf4ecdc,0,1.2,0,g));{const t=T();mesh(new THREE.BoxGeometry(.8,1.3,.1),0x8b5a2b,0,.65,1.42,t);mesh(S(.06,6,4),0xffc83d,.25,.7,1.5,t);add(t)}
    {const t=T();mesh(new THREE.CircleGeometry(.3,14),0x7fc8ff,1.05,1.5,.85,t).rotation.y=.9;add(t)}{const t=T();mesh(new THREE.CircleGeometry(.3,14),0x7fc8ff,-1.05,1.5,.85,t).rotation.y=-.9;add(t)}
    {const c=mesh(new THREE.SphereGeometry(2.4,20,12,0,Math.PI*2,0,Math.PI/2),0xd93b3b,0,2.3,0,g);c.scale.y=.75;add(c)}
    {const t=T();for(let i=0;i<8;i++){const a=i*.8,r=.8+(i%3)*.5;mesh(S(.22,8,6),0xffffff,Math.cos(a)*r,2.3+Math.sqrt(Math.max(0,5.76-r*r))*.75,Math.sin(a)*r,t)}add(t)}
    {const t=T();mesh(new THREE.CylinderGeometry(.22,.25,1,8),0x8a6a45,1,3.6,-.5,t);add(t)}{const t=T();for(let i=0;i<7;i++){mesh(new THREE.BoxGeometry(.12,.7,.12),0xc9a26b,Math.cos(i*.45+.3)*2.9,.35,Math.sin(i*.45+.3)*2.9,t)}mesh(S(.18,8,6),0xffe066,2.2,1.6,2,t,{emissive:0xffc83d,emissiveIntensity:.6});add(t)}
    },
    build() { /* tháp đồng hồ, chuồng gà, giếng, vườn hoa, lò bánh, chuông, dây phơi đồ, dân làng, nhà nấm quanh làng */
      const { THREE, mesh, S, solids, G0, faceC, villager, makeCritter, rnd, nearLmk, nearNest, LAKE, LMK: L } = G;
      /* v2: các địa điểm đứng yên (giếng, vườn hoa, lò bánh, chuông, dây phơi, nhà nấm) gộp lại cuối build(); tháp đồng hồ gộp trừ hai kim quay (tách ra
         trước), dân làng không gộp */
      const T0 = G.scene.children.length, stat = [], hands = [], GS = (...a) => { const g = G0(...a); stat.push(g); return g };
        {const g=GS(L.clock.x,L.clock.z,faceC(L.clock.x,L.clock.z));mesh(new THREE.BoxGeometry(2.4,7,2.4),0xd8c39a,0,3.5,0,g);const rf=mesh(new THREE.ConeGeometry(2.1,2,4),0xc0392b,0,8,0,g);rf.rotation.y=Math.PI/4;
    for(const s of[1,-1]){const f=mesh(new THREE.CircleGeometry(.95,28),0xffffff,0,5.6,s*1.22,g);f.rotation.y=s>0?0:Math.PI;const hg=new THREE.Group(),tg=new THREE.Group();hg.position.set(0,5.6,s*1.26);hg.rotation.y=s>0?0:Math.PI;tg.position.copy(hg.position);tg.rotation.copy(hg.rotation);g.add(hg,tg);hands.push(hg); /* tg: vạch giờ (đứng yên, gộp được); hg: chỉ còn hai kim quay */
      for(let k=0;k<12;k++){const tk=mesh(new THREE.BoxGeometry(.06,.16,.02),0x333333,Math.sin(k/12*Math.PI*2)*.8,Math.cos(k/12*Math.PI*2)*.8,0,tg);tk.rotation.z=-k/12*Math.PI*2;tk.castShadow=false}
      const hh=new THREE.Group(),mm=new THREE.Group();hg.add(hh,mm);mesh(new THREE.BoxGeometry(.1,.5,.03),0x222222,0,.25,.03,hh);mesh(new THREE.BoxGeometry(.06,.75,.03),0xc0392b,0,.37,.05,mm);clockHands.push([hh,mm])}
    solids.push({x:L.clock.x,z:L.clock.z,r:1.8})}
  {const g=GS(L.coop.x,L.coop.z,faceC(L.coop.x,L.coop.z));mesh(new THREE.BoxGeometry(3,2,2.4),0xc0392b,0,1,0,g);const rf=mesh(new THREE.ConeGeometry(2.3,1.3,4),0x6b4a2a,0,2.6,0,g);rf.rotation.y=Math.PI/4;mesh(new THREE.BoxGeometry(.8,1,.1),0x3a2a1a,0,.5,1.22,g);
    for(let k=0;k<3;k++){const c=makeCritter('chick');c.g.position.set(-1+k,0,2.2);c.g.rotation.y=k;g.add(c.g)}solids.push({x:L.coop.x,z:L.coop.z,r:1.9})}
  {const g=GS(L.well.x,L.well.z);mesh(new THREE.CylinderGeometry(1.1,1.2,1,16,1,true),0x8d8a82,0,.5,0,g,{side:THREE.DoubleSide});const w=mesh(new THREE.CircleGeometry(1,16),0x1f5f8a,0,.6,0,g);w.rotation.x=-Math.PI/2;
    for(const x of[-1,1])mesh(new THREE.CylinderGeometry(.08,.08,2.4,6),0x6b4a2a,x,1.2,0,g);const rf=mesh(new THREE.ConeGeometry(1.6,.8,4),0x8b5a2b,0,2.7,0,g);rf.rotation.y=Math.PI/4;mesh(new THREE.BoxGeometry(.4,.4,.4),0x8b5a2b,0,1.3,0,g);solids.push({x:L.well.x,z:L.well.z,r:1.4})}
  {const g=GS(L.flowers.x,L.flowers.z);mesh(new THREE.BoxGeometry(3.4,.3,2.2),0x6b4a2a,0,.15,0,g);for(let k=0;k<16;k++){const x=(k%4-1.5)*.8,z=((k>>2)-1.5)*.5;mesh(new THREE.CylinderGeometry(.03,.03,.5,4),0x3f8f3a,x,.5,z,g);mesh(S(.16,8,6),[0xff6b8a,0xffd23f,0xb99cff,0xff8c1a][k%4],x,.8,z,g)}}
  {const g=GS(L.bakery.x,L.bakery.z,faceC(L.bakery.x,L.bakery.z));const dm=mesh(new THREE.SphereGeometry(1.7,18,10,0,Math.PI*2,0,Math.PI/2),0xd9733a,0,0,0,g);mesh(new THREE.CylinderGeometry(.25,.3,1.4,8),0x8a4a2a,.6,1.9,-.4,g);
    mesh(new THREE.CircleGeometry(.6,16,0,Math.PI),0x2a1a10,0,.02,1.68,g);[0,1,2].forEach(k=>mesh(S(.25,10,6),0xe0b060,-.8+k*.8,.2,2.3,g).scale.set(1.4,.6,.8));solids.push({x:L.bakery.x,z:L.bakery.z,r:1.8})}
  {const g=GS(L.bell.x,L.bell.z,faceC(L.bell.x,L.bell.z));for(const x of[-1.1,1.1])mesh(new THREE.BoxGeometry(.25,3.4,.25),0x6b4a2a,x,1.7,0,g);mesh(new THREE.BoxGeometry(2.6,.25,.3),0x6b4a2a,0,3.4,0,g);
    mesh(new THREE.ConeGeometry(.55,.9,16,1,true),0xffc83d,0,2.75,0,g,{metalness:.7,roughness:.3,side:THREE.DoubleSide});mesh(S(.12,8,6),0x8a6420,0,2.3,0,g);solids.push({x:L.bell.x,z:L.bell.z,r:1.4})}
  {const g=GS(L.clothes.x,L.clothes.z,faceC(L.clothes.x,L.clothes.z));for(const x of[-1.8,1.8])mesh(new THREE.CylinderGeometry(.08,.08,2.6,6),0x6b4a2a,x,1.3,0,g);const ln=mesh(new THREE.CylinderGeometry(.02,.02,3.6,4),0xffffff,0,2.45,0,g);ln.rotation.z=Math.PI/2;
    [0xe63946,0x2f6fd6,0xffd23f,0x7cc35a].forEach((c,k)=>mesh(new THREE.BoxGeometry(.6,.7,.03),c,-1.2+k*.8,2.05,0,g))}
  for(const k in L)if(k!=='clock'){const S2=L[k],a=faceC(S2.x,S2.z)+1.2;villager(S2.x+Math.sin(a)*2.6,S2.z+Math.cos(a)*2.6)}
  for(let n=0,t=0;n<9&&t<300;t++){const a=rnd()*6.28,d=30+rnd()*18,x=Math.cos(a)*d,z=Math.sin(a)*d;if(nearLmk(x,z,8)||nearNest(x,z,7)||Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.shore+3||solids.some(s=>Math.hypot(s.x-x,s.z-z)<3))continue;
    const g=GS(x,z,faceC(x,z));mesh(new THREE.CylinderGeometry(1.1,1.3,2.2,14),0xf4ecdc,0,1.1,0,g);mesh(new THREE.BoxGeometry(.7,1.1,.1),0x8b5a2b,0,.55,1.18,g);const cp=mesh(new THREE.SphereGeometry(2,18,10,0,Math.PI*2,0,Math.PI/2),n%2?0x4a7fd6:0xd93b3b,0,2.1,0,g);cp.scale.y=.75;
    for(let i=0;i<6;i++){const aa=i*1.05,r=.9+(i%2)*.5;mesh(S(.2,8,6),0xffffff,Math.cos(aa)*r,2.1+Math.sqrt(Math.max(0,4-r*r))*.75,Math.sin(aa)*r,g)}solids.push({x,z,r:1.5});n++}
      if (G.V2CH) { hands.forEach(h => G.scene.attach(h)); const T1 = G.scene.children.length, oth = G.scene.children.slice(T0, T1).filter(o => !stat.includes(o) && !o.userData.dyn); oth.forEach(o => o.userData.dyn = 1); G.mergeStatic(T0, T1); oth.forEach(o => delete o.userData.dyn) }
    },
    tick(dt) { const m = vNowF(), { vils, animDino } = G; clockHands.forEach(([h, mi]) => { mi.rotation.z = -(m % 60) / 60 * Math.PI * 2; h.rotation.z = -(m % 720) / 720 * Math.PI * 2 }); vils.forEach(d => animDino(d, 0, dt)); jobTick(dt) },
    evt(t) { /* chợ phiên: 25 giây cuối mỗi 120 giây */
      const { EVT, toast } = G, sl = Math.floor(t / 120), on = t % 120 > 95; if (on && !EVT.on) { EVT.slot = sl; toast('Chợ phiên! Tới tháp đồng hồ xếp đúng các việc trong ngày để nhận 20 sao.') } EVT.on = on;
    },
    cand(p, q) {
      const { EVT, LMK } = G;
      if (EVT.on && EVT.done !== EVT.slot + ':' + p.i) { const L = LMK.clock; if (Math.hypot(q.x - L.x, q.z - L.z) < 5) return { type: 'fair', pos: at(L), lbl: 'Chợ phiên' } }
      for (const k in LMK) { if (k === 'clock') continue; const L = LMK[k]; if (Math.hypot(q.x - L.x, q.z - L.z) < 4.8) return { type: 'job', pos: at(L), o: k, lbl: 'Làm việc' } }
    },
    act(p, c) {
      const { EVT, ask, toast, floatText, SFX, FX, track, world, shells, goalN } = G;
      if (c.type === 'fair') { const sl = EVT.slot; ask(p, makeRoutineQ(p), ok => { if (!ok) { toast('Chưa đúng thứ tự. Thử lại nhé!', p.i); return } EVT.done = sl + ':' + p.i; p.stars += 20; floatText(p.d.g.position, '+20 sao', '#ffd23f', p.i); SFX.good(); toast(p.name + ' xếp đúng việc trong ngày! +20 sao ở chợ phiên.', p.i) }) }
      else if (c.type === 'job') { const j = jobFor(p), now = vNow();
        if (shells >= goalN()) { toast('Dân làng cảm ơn! Việc đã xong hết rồi.', p.i); return true }
        if (c.o !== j.st) { track(p, 'Giờ giấc', 'job-' + j.lv + '-' + j.st, jobText(j), false); SFX.bad(); G.cheer(p, false); toast('Việc của bạn không ở đây. Đọc lại lời nhờ nhé!', p.i); return true }
        if (now < j.T - 10) { SFX.bad(); toast('Chưa đến giờ! Nhìn đồng hồ làng rồi quay lại nhé.', p.i); return true }
        track(p, 'Giờ giấc', 'job-' + j.lv + '-' + j.st, jobText(j), true); G.cheer(p, true); p.jd.add(j.s); p.d.chomp = .6; SFX.good(); FX.sparkle(c.pos.x, c.pos.y, c.pos.z); world('job', shells, p.i); jobUpd(true) }
      else return false;
      return true;
    },
    world(k, i, p) {
      if (k !== 'job') return undefined;
      const { floatText, castleUpd, toast, goalN } = G;
      if (i !== G.shells) return true; G.shells++; p.stars += 15; floatText(p.d.g.position, '+15 sao', '#ffd23f', p.i); castleUpd(); toast(p.name + ' giúp dân làng xong việc! ' + Math.min(G.shells, goalN()) + '/' + goalN());
      return true;
    },
    panel(force) { jobUpd(force) },
    guide(p) { try { const j = jobFor(p), L = G.LMK; if (j && L[j.st]) return [L[j.st]] } catch (e) { } return [] },
  };
});
