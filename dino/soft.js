/* Đổi chương không tải lại trang (dinoSoft). Trước đây mỗi lần đổi chương là tải lại cả trang: trình duyệt phải đọc lại
   three.js, dựng lại trang và dịch lại toàn bộ shader (trên điện thoại mất hơn 1,5 giây chỉ riêng phần dịch shader).
   Giờ: dọn sạch phần game cũ đang chạy, trả trang về đúng như lúc mới mở, rồi chạy lại game.js với chương mới.
   Bộ vẽ 3D (WebGLRenderer) được giữ lại nên shader đã dịch dùng lại được ngay.

   Cách dọn: từ lúc game.js bắt đầu chạy, ghi lại mọi thứ nó để lại chạy ngầm: lắng nghe sự kiện trên window/document/canvas,
   hẹn giờ, khung hình, theo dõi kích thước, âm thanh, micro. Khi đổi chương thì gỡ hết những thứ đó.
   Chỗ nào không chắc an toàn (đang chơi online, đảo riêng, thăm tổ bạn, có lỗi) thì vẫn tải lại trang như cũ.
   Tắt hẳn: localStorage.dinoSoft = '0'. */
(function (W) {
  'use strict';
  const D = document, ET = W.EventTarget && EventTarget.prototype;
  if (!ET || !W.history || !history.pushState) return;
  const oAdd = ET.addEventListener, oRem = ET.removeEventListener;
  const oST = W.setTimeout, oCT = W.clearTimeout, oSI = W.setInterval, oCI = W.clearInterval;
  const oRAF = W.requestAnimationFrame, oCAF = W.cancelAnimationFrame;
  let rec = null; // những gì game đang chạy để lại (null: chưa ghi)
  const fresh = () => ({ ls: [], to: new Set(), iv: new Set(), raf: new Set(), obs: [], ac: [], media: new Set(), streams: [] });

  /* Chỉ ghi lắng nghe trên những thứ còn sống sau khi trả trang về như cũ: window, document, <html>, <body>, canvas (bộ vẽ 3D
     được giữ lại) và các đối tượng không phải phần tử trang (visualViewport, màn hình, matchMedia). Nút bấm trong trang bị bỏ
     cùng trang cũ nên không cần ghi (và không giữ chúng lại trong bộ nhớ). Nút âm thanh (AudioNode) tạo liên tục nên bỏ qua. */
  const keep = t => !(t instanceof Node) ? !(W.AudioNode && t instanceof AudioNode) :
    t === D || t === D.documentElement || t === D.body || t.nodeName === 'CANVAS';
  ET.addEventListener = function (t, f, o) { if (rec && f && keep(this)) rec.ls.push([this, t, f, o]); return oAdd.call(this, t, f, o); };
  W.setTimeout = function (f, ms, ...a) {
    if (!rec || typeof f !== 'function') return oST(f, ms, ...a);
    const r = rec; let id; id = oST(function () { r.to.delete(id); return f.apply(this, arguments); }, ms, ...a); r.to.add(id); return id;
  };
  W.clearTimeout = function (id) { if (rec) rec.to.delete(id); return oCT(id); };
  W.setInterval = function (f, ms, ...a) { const id = oSI(f, ms, ...a); if (rec) rec.iv.add(id); return id; };
  W.clearInterval = function (id) { if (rec) rec.iv.delete(id); return oCI(id); };
  W.requestAnimationFrame = function (f) {
    if (!rec) return oRAF(f);
    const r = rec; let id; id = oRAF(function (t) { r.raf.delete(id); return f(t); }); r.raf.add(id); return id;
  };
  W.cancelAnimationFrame = function (id) { if (rec) rec.raf.delete(id); return oCAF(id); };
  for (const k of ['ResizeObserver', 'MutationObserver', 'IntersectionObserver']) {
    const O = W[k]; if (!O) continue;
    W[k] = class extends O { constructor(...a) { super(...a); if (rec) rec.obs.push(this); } };
  }
  for (const k of ['AudioContext', 'webkitAudioContext']) {
    const A = W[k]; if (!A) continue;
    W[k] = class extends A { constructor(...a) { super(...a); if (rec) rec.ac.push(this); } };
  }
  if (W.HTMLMediaElement) {
    const oPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (rec) { for (const m of rec.media) if (m.paused || m.ended) rec.media.delete(m); rec.media.add(this); }
      return oPlay.apply(this, arguments);
    };
  }
  const md = navigator.mediaDevices;
  if (md && md.getUserMedia) {
    const oGUM = md.getUserMedia.bind(md);
    md.getUserMedia = function (c) { const r = rec; return oGUM(c).then(s => { if (r) r.streams.push(s); return s; }); };
  }

  /* Ảnh chụp trang lúc vừa mở (trước khi game chạy): các phần tử trong <body> và thuộc tính của <html>, <body> */
  const snap = {
    cls: (D.documentElement.getAttribute('class') || '').split(/\s+/).filter(c => c && c !== 'boot'),
    body: [...D.body.attributes].map(a => [a.name, a.value]),
    nodes: [...D.body.childNodes].filter(n => n.nodeName !== 'SCRIPT' && n.id !== 'errbox' && n.id !== 'updBar').map(n => n.cloneNode(true)),
  };

  /* game.js gọi ở dòng đầu: bắt đầu ghi */
  W.dinoSoftRec = () => { rec = fresh(); oST(() => src().catch(() => {}), 3000); };

  function teardown(r) {
    const ev = (() => { try { return new PageTransitionEvent('pagehide', { persisted: false }); } catch (e) { return new Event('pagehide'); } })();
    /* như lúc rời trang: game tự lưu bài, đóng kết nối */
    for (const [t, type, f] of r.ls) if (t === W && type === 'pagehide') { try { typeof f === 'function' ? f.call(W, ev) : f.handleEvent(ev); } catch (e) {} }
    for (const [t, type, f, o] of r.ls) { try { oRem.call(t, type, f, o); } catch (e) {} }
    r.to.forEach(id => oCT(id)); r.iv.forEach(id => oCI(id)); r.raf.forEach(id => oCAF(id));
    r.obs.forEach(o => { try { o.disconnect(); } catch (e) {} });
    r.ac.forEach(a => { try { if (a.state !== 'closed') a.close(); } catch (e) {} });
    r.media.forEach(m => { try { m.pause(); } catch (e) {} });
    r.streams.forEach(s => { try { s.getTracks().forEach(k => k.stop()); } catch (e) {} });
    try { W.speechSynthesis && speechSynthesis.cancel(); } catch (e) {}
  }

  function restore() {
    const b = D.body;
    [...b.childNodes].forEach(n => { if (n.nodeName !== 'SCRIPT') n.remove(); });
    const fr = D.createDocumentFragment(); snap.nodes.forEach(n => fr.appendChild(n.cloneNode(true)));
    b.insertBefore(fr, b.firstChild);
    [...b.attributes].forEach(a => b.removeAttribute(a.name)); snap.body.forEach(([k, v]) => b.setAttribute(k, v));
    const cl = snap.cls.slice();
    try { const a = JSON.parse(sessionStorage.getItem('dinoAuto') || 'null'); if (a && (a.m || (a.scr && a.scr !== 'scrHome'))) cl.push('boot'); } catch (e) {}
    D.documentElement.setAttribute('class', cl.join(' '));
    W.scrollTo(0, 0);
  }

  /* game.js đọc sẵn một lần (đúng bản trang đang chạy, lấy từ bộ nhớ đệm) để lần đổi chương không phải tải lại */
  let gsrc = null;
  const src = () => gsrc || (gsrc = fetch('game.js', { cache: 'force-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .catch(e => { gsrc = null; throw e; }));
  const load = src => new Promise((ok, no) => { const s = D.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = no; D.body.appendChild(s); });

  /* Dọn cảnh 3D cũ khi cảnh mới đã vẽ được: giải phóng hình khối, ảnh, bóng đổ mà cảnh mới không dùng.
     Vật liệu (và shader đã dịch của nó) giữ lại để lần đổi chương sau dùng lại ngay. */
  function disposeOld(old, now) {
    if (!old || old === now) return;
    const useG = new Set(), useT = new Set(), useO = new Set();
    const texOf = (m, out) => { for (const k in m) { const v = m[k]; if (v && v.isTexture) out.add(v); }
      if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) out.add(v); } };
    const mats = o => o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    if (now) { now.traverse(o => { useO.add(o); if (o.geometry) useG.add(o.geometry); mats(o).forEach(m => texOf(m, useT)); });
      [now.background, now.environment].forEach(t => t && t.isTexture && useT.add(t)); }
    const dg = new Set(), dt = new Set();
    old.traverse(o => {
      if (useO.has(o)) return;
      if (o.geometry && !useG.has(o.geometry)) dg.add(o.geometry);
      mats(o).forEach(m => texOf(m, dt));
      if ((o.isBatchedMesh || o.isInstancedMesh) && o.dispose && !useG.has(o.geometry)) { try { o.dispose(); } catch (e) {} }
      if (o.skeleton && o.skeleton.dispose) { try { o.skeleton.dispose(); } catch (e) {} }
      if (o.isLight && o.shadow && o.shadow.map) { try { o.shadow.dispose(); } catch (e) {} }
    });
    [old.background, old.environment].forEach(t => t && t.isTexture && dt.add(t));
    dg.forEach(g => { try { g.dispose(); } catch (e) {} });
    dt.forEach(t => { if (!useT.has(t)) { try { t.dispose(); } catch (e) {} } });
  }

  /* lỗi thì ghi lại (để xem sau) rồi tải lại trang ở chương mới như cũ */
  const fail = m => { try { sessionStorage.setItem('dinoSoftErr', String(m).slice(0, 300)); } catch (e) {} location.reload(); };
  let popped = false, busy = false;
  /* game.js gọi khi đổi chương. Trả về true nếu tự lo đổi chương tại chỗ, false để game tải lại trang như cũ. */
  W.dinoSoft = function (url) {
    try { if (busy || !rec || localStorage.getItem('dinoSoft') === '0' || !W.dinoLoadInit || !W.__v2play) return false; } catch (e) { return false; }
    busy = true;
    const go = () => { try { location.href = url; } catch (e) { location.reload(); } };
    /* ngay sau khi hàm đang gọi (nút bấm của game cũ) chạy xong: trang đổi luôn trong lượt bấm đó, như khi bắt đầu tải lại trang */
    queueMicrotask(() => {
      let old = null;
      try {
        performance.mark('dino-soft');
        try { old = W.__v2play.scene; } catch (e) {}
        teardown(rec); rec = null;
        history.pushState(null, '', url);
        if (!popped) { popped = true; oAdd.call(W, 'popstate', () => location.reload()); }
        restore();
        W.dinoLoadInit(); W.dinoLoad(45);
      } catch (e) { try { sessionStorage.setItem('dinoSoftErr', String(e && e.message || e).slice(0, 300)); } catch (x) {} busy = false; go(); return; }
      W.__dinoStarted = () => { W.__dinoStarted = null; oST(() => { try { disposeOld(old, W.__v2play && W.__v2play.scene); } catch (e) {} old = null; }, 0); };
      const home = /[?&]home=1(&|$)/.test(location.search) && !/[?&]dao=/.test(location.search);
      const n = W.dinoChOf ? dinoChOf() : 1, key = home ? 'home' : n;
      const mod = home ? 'ch/home.js' : (W.DINO_CHAPTERS && DINO_CHAPTERS[n] && DINO_CHAPTERS[n].mod ? 'ch/ch' + n + '.js' : null);
      (mod && !(W.DCH && W.DCH[key]) ? load(mod) : Promise.resolve())
        /* chờ một khung hình để thẻ dựng đảo hiện ra trước khi dựng (dựng đảo chiếm máy gần một giây) */
        .then(() => { W.dinoLoad(70); return Promise.all([src(), new Promise(r => oRAF(() => oST(r, 0)))]); })
        .then(([code]) => {
          /* chạy lại game.js từ bản đã đọc sẵn trong bộ nhớ (không chờ mạng); dựng xong thì có mốc dino-ge, thiếu là có lỗi */
          const n0 = performance.getEntriesByName('dino-ge').length;
          W.__frameMarked = 0; // game.js ghi mốc khung hình đầu một lần mỗi lần chạy
          let msg = '';
          const onErr = e => { if (!msg) msg = (e.message || 'lỗi') + ' @' + (e.lineno || 0) + ':' + (e.colno || 0); };
          oAdd.call(W, 'error', onErr);
          const s = D.createElement('script'); s.textContent = code + '\n//# sourceURL=' + new URL('game.js', location.href).href;
          D.body.appendChild(s); s.remove(); busy = false;
          oRem.call(W, 'error', onErr);
          if (performance.getEntriesByName('dino-ge').length === n0) fail(msg || 'game.js không dựng xong');
        })
        .catch(e => fail(String(e && e.message || e)));
    });
    return true;
  };
})(window);
