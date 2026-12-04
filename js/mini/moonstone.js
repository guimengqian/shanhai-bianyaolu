/* 小游戏：溪边 · 对月辨玉（moonstone）
 * 把水底的石头拖出水面，举到月亮前停一停：真玉透光温润，寻常石头不透。
 * 其中一块结着铜绿（彩蛋线索 copper），不结束游戏。
 * BZ.Mini.moonstone(opts) → Promise<{ card:'yu', copper, tries }>
 */
window.BZ = window.BZ || {};
BZ.Mini = BZ.Mini || {};

BZ.Mini.moonstone = function (opts) {
  opts = opts || {};
  const U = BZ.MiniUtil, A = BZ.Audio;
  const MX = 800, MY = 268, MR = 128;                    // 月亮
  const CHARGE = 0.6;                                     // 举在月前多久才透照（秒）
  const waterTop = x => 532 + 12 * Math.sin(x / 210 + 0.6) + 7 * Math.sin(x / 77 + 1);
  const rand = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------------- 背景 ---------------- */
  function bgSvg() {
    let stars = '';
    for (let i = 0; i < 60; i++) stars += `<circle cx="${rand(0, 1600).toFixed(0)}" cy="${rand(0, 420).toFixed(0)}" r="${rand(0.6, 1.6).toFixed(1)}" fill="#dfe6ea" opacity="${rand(0.15, 0.5).toFixed(2)}"/>`;
    return `<svg class="mini-moonstone-bg" width="1600" height="900" viewBox="0 0 1600 900">
    <defs>
      <linearGradient id="msSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0b0a"/><stop offset=".55" stop-color="#151619"/><stop offset="1" stop-color="#1f1e1d"/></linearGradient>
      <radialGradient id="msHalo"><stop offset="0" stop-color="#dfe6ea" stop-opacity=".4"/><stop offset=".35" stop-color="#dfe6ea" stop-opacity=".12"/><stop offset="1" stop-color="#dfe6ea" stop-opacity="0"/></radialGradient>
      <radialGradient id="msMoon" cx=".45" cy=".42" r=".6"><stop offset="0" stop-color="#f1f4f2"/><stop offset=".8" stop-color="#dfe6ea"/><stop offset="1" stop-color="#cdd8dc"/></radialGradient>
      <g id="msCloud">
        <path d="M0 40 C22 40 32 31 50 30 C54 13 80 5 96 18 C106 1 136 1 146 20 C162 13 180 22 179 34 C194 34 206 37 222 40 C200 46 160 48 120 48 C80 48 40 46 0 40Z"/>
        <path fill="none" d="M96 18 C92 31 109 35 113 26 C115 20 107 17 104 23"/>
        <path fill="none" d="M146 20 C141 32 159 36 161 28 C162 23 155 21 153 26"/>
        <path fill="none" d="M28 43 C70 45 120 45 190 42"/>
      </g>
      <radialGradient id="msVig" cx=".5" cy=".45" r=".78"><stop offset=".55" stop-color="#0d0b0a" stop-opacity="0"/><stop offset="1" stop-color="#0d0b0a" stop-opacity=".85"/></radialGradient>
    </defs>
    <rect width="1600" height="900" fill="url(#msSky)"/>
    ${stars}
    <circle cx="${MX}" cy="${MY}" r="460" fill="url(#msHalo)"/>
    <circle cx="${MX}" cy="${MY}" r="${MR}" fill="url(#msMoon)" stroke="#1a1414" stroke-width="1.5"/>
    <path d="M${MX - 70} ${MY - 40} c18 -14 44 -12 56 6 M${MX + 30} ${MY + 58} c22 8 42 0 52 -14 M${MX + 40} ${MY - 70} c10 -4 22 -2 28 6 M${MX - 92} ${MY + 30} c8 6 18 8 26 4" fill="none" stroke="#b9825a" stroke-width="1.4" opacity=".4" stroke-linecap="round"/>
    <use href="#msCloud" transform="translate(420 352) scale(1.3)" fill="#0d0b0a" stroke="#8a5a3b" stroke-width="1" stroke-linejoin="round" stroke-linecap="round" opacity=".8"/>
    <use href="#msCloud" transform="translate(1240 170) scale(-1.2 1.2)" fill="#0d0b0a" stroke="#8a5a3b" stroke-width="1" stroke-linejoin="round" stroke-linecap="round" opacity=".5"/>
    <path d="M0 470 C120 430 260 420 380 446 C480 468 560 430 660 438 C760 446 820 470 940 458 C1060 446 1140 410 1260 418 C1380 426 1480 452 1600 430 L1600 900 L0 900Z" fill="#262220"/>
    <path d="M0 470 C120 430 260 420 380 446 C480 468 560 430 660 438 C760 446 820 470 940 458 C1060 446 1140 410 1260 418 C1380 426 1480 452 1600 430" fill="none" stroke="#8a5a3b" stroke-width="1.2" opacity=".55"/>
    <path d="M0 500 C200 480 420 506 640 496 C860 486 1080 470 1300 486 C1420 494 1520 486 1600 480 L1600 900 L0 900Z" fill="#2a1d16"/>
    <path d="M0 500 C200 480 420 506 640 496 C860 486 1080 470 1300 486 C1420 494 1520 486 1600 480" fill="none" stroke="#b9825a" stroke-width="1.2" opacity=".5"/>
    <path d="M60 492 l16 -2 M300 498 l22 -1 M1010 476 l18 -1 M1430 488 l14 0" stroke="#b9825a" stroke-width="1.4" stroke-linecap="round" opacity=".5"/>
    <rect width="1600" height="900" fill="url(#msVig)" opacity=".8"/>
    </svg>`;
  }
  function reeds() {
    let g = '';
    const clump = (x, y, n, flip) => {
      for (let i = 0; i < n; i++) {
        const bx = x + i * 9 * (flip ? -1 : 1), h = rand(160, 300), lean = rand(-26, 26) + (flip ? -18 : 18);
        g += `<path d="M${bx} ${y} Q${bx + lean * 0.3} ${y - h * 0.5} ${bx + lean} ${y - h}" fill="none" stroke="${i % 3 ? '#8a5a3b' : '#b9825a'}" stroke-width="2" stroke-linecap="round"/>`;
        if (i % 2 === 0) g += `<path d="M${bx + lean} ${y - h} c4 -14 10 -30 ${8 * (flip ? -1 : 1)} -46 c-8 10 -14 26 ${-8 * (flip ? -1 : 1)} 46Z" fill="#b9825a" stroke="#1a1414" stroke-width="1"/>`;
      }
      for (let i = 0; i < 9; i++) {
        const bx = x + rand(-20, n * 9), h = rand(60, 120), lean = rand(-40, 40);
        g += `<path d="M${bx} ${y + 6} Q${bx + lean * 0.2} ${y - h * 0.6} ${bx + lean} ${y - h}" fill="none" stroke="${i % 2 ? '#4f8a6b' : '#2e5a4e'}" stroke-width="3" stroke-linecap="round"/>`;
      }
    };
    clump(30, 900, 8); clump(150, 900, 4); clump(1560, 900, 8, true); clump(1440, 900, 3, true);
    return `<svg class="mini-moonstone-front" width="1600" height="900" viewBox="0 0 1600 900">${g}</svg>`;
  }

  const root = U.root('mini-moonstone', `
    ${bgSvg()}
    <canvas class="mini-moonstone-water" width="1600" height="900"></canvas>
    ${reeds()}
    <canvas class="mini-moonstone-top" width="1600" height="900"></canvas>
    <div class="mini-moonstone-label">玉</div>
    <div class="mini-title">对 月 辨 玉</div>
    <div class="mini-sub">把水里的石头拖起来，举到月亮前面照一照</div>
  `);
  const wCv = root.querySelector('.mini-moonstone-water'), tCv = root.querySelector('.mini-moonstone-top');
  const wc = wCv.getContext('2d'), tc = tCv.getContext('2d');
  const label = root.querySelector('.mini-moonstone-label');

  /* ---------------- 石头 ---------------- */
  const KINDS = {
    qing: { c: '#4f5d60', d: '#38433f', hi: '#8fa3a6', say: '青石一块，月光透不过' },
    sha: { c: '#7b6852', d: '#5a4a3a', hi: '#b9a184', say: '砂石粗涩，照不透——寻常石头', speck: 1 },
    hei: { c: '#2f2b29', d: '#1e1b1a', hi: '#6d6762', say: '黑石沉沉，只边上一圈亮' },
    he: { c: '#5d4535', d: '#43302a', hi: '#9a7a62', say: '褐石带纹，可惜不透光', band: 1 },
    hui: { c: '#6d6a65', d: '#4f4c48', hi: '#a9a59f', say: '灰扑扑的卵石，不透光' },
    yu: { c: '#717f78', d: '#525e58', hi: '#b1c2bc', say: '' },
    tong: { c: '#4d3e33', d: '#372b24', hi: '#87776a', say: '石上结着铜绿——这水，流经过铜', rust: 1 },
  };
  const order = ['qing', 'sha', 'hei', 'he', 'hui', 'yu', 'tong'].sort(() => Math.random() - 0.5);
  const slots = [[250, 660], [450, 800], [640, 618], [880, 740], [1090, 630], [1250, 800], [1390, 668]].sort(() => Math.random() - 0.5);
  const stones = order.map((k, i) => {
    const rx = rand(46, 66), ry = rx * rand(0.6, 0.75), n = 11, rs = [];
    for (let j = 0; j < n; j++) rs.push(rand(0.86, 1.08));
    const st = { kind: k, K: KINDS[k], rx, ry, rs, n, ph: rand(0, 6), rest: { x: slots[i][0] + rand(-24, 24), y: slots[i][1] + rand(-18, 18) } };
    st.x = st.rest.x; st.y = st.rest.y; st.s = 1; st.rot = 0; st.lift = 0; st.charge = 0; st.lit = 0; st.revealed = false;
    st.state = 'rest';
    makeSprites(st);
    return st;
  });
  stones.sort((a, b) => a.rest.y - b.rest.y);

  function stonePath(c, st, ox, oy, grow) {
    const pts = [];
    for (let j = 0; j < st.n; j++) {
      const a = j / st.n * Math.PI * 2 + st.ph;
      pts.push([ox + Math.cos(a) * (st.rx + (grow || 0)) * st.rs[j], oy + Math.sin(a) * (st.ry + (grow || 0)) * st.rs[j]]);
    }
    c.beginPath();
    const m0 = [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2];
    c.moveTo(m0[0], m0[1]);
    for (let j = 1; j <= st.n; j++) {
      const p = pts[j % st.n], q = pts[(j + 1) % st.n];
      c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    c.closePath();
  }
  // 离屏画布若被浏览器回收（contextrestored 时内容已空），下一帧重画
  let rebuild = false;
  function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.addEventListener('contextrestored', () => { rebuild = true; }); return c; }
  function makeSprites(st) {
    const M = 46, w = Math.ceil(st.rx * 2.3 + M * 2), h = Math.ceil(st.ry * 2.3 + M * 2), ox = w / 2, oy = h / 2;
    st.sw = w; st.sh = h;
    const K = st.K;
    // 平常（湿）的样子
    const a = mkCanvas(w, h), c = a.getContext('2d');
    stonePath(c, st, ox, oy); c.fillStyle = K.c; c.fill();
    c.save(); stonePath(c, st, ox, oy); c.clip();
    c.fillStyle = K.d; c.beginPath(); c.ellipse(ox + st.rx * 0.15, oy + st.ry * 0.95, st.rx * 1.2, st.ry * 0.62, 0, 0, 7); c.fill();
    c.fillStyle = K.hi; c.globalAlpha = 0.28; c.beginPath(); c.ellipse(ox - st.rx * 0.2, oy - st.ry * 0.55, st.rx * 0.8, st.ry * 0.42, -0.1, 0, 7); c.fill(); c.globalAlpha = 1;
    if (K.speck) for (let i = 0; i < 70; i++) { c.fillStyle = Math.random() < 0.5 ? '#3d3229' : '#a89276'; c.fillRect(ox + rand(-st.rx, st.rx), oy + rand(-st.ry, st.ry), 1.6, 1.6); }
    if (K.band) { c.strokeStyle = '#7a5c46'; c.lineWidth = 3; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(ox - st.rx, oy + i * st.ry * 0.4 - 6); c.bezierCurveTo(ox - st.rx * 0.3, oy + i * st.ry * 0.4 + 6, ox + st.rx * 0.3, oy + i * st.ry * 0.4 - 10, ox + st.rx, oy + i * st.ry * 0.4); c.stroke(); } }
    if (st.kind === 'qing') { c.strokeStyle = '#6d8083'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(ox - st.rx * 0.6, oy - st.ry * 0.1); c.quadraticCurveTo(ox, oy + st.ry * 0.3, ox + st.rx * 0.5, oy - st.ry * 0.3); c.stroke(); }
    if (st.kind === 'yu') { c.fillStyle = '#93a69e'; c.globalAlpha = 0.2; c.beginPath(); c.ellipse(ox + st.rx * 0.1, oy, st.rx * 0.5, st.ry * 0.4, 0.3, 0, 7); c.fill(); c.globalAlpha = 1; }
    if (K.rust) for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(64,82,70,.55)'; c.beginPath(); c.arc(ox + rand(-st.rx * 0.8, st.rx * 0.8), oy + rand(-st.ry * 0.7, st.ry * 0.7), rand(1.5, 4), 0, 7); c.fill(); }
    c.restore();
    // 湿润高光
    c.strokeStyle = 'rgba(239,244,242,.85)'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.ellipse(ox - st.rx * 0.18, oy - st.ry * 0.38, st.rx * 0.52, st.ry * 0.36, 0, Math.PI * 1.12, Math.PI * 1.55); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(ox + st.rx * 0.22, oy - st.ry * 0.62, 4, 2.4, -0.3, 0, 7); c.fill();
    stonePath(c, st, ox, oy); c.strokeStyle = '#1a1414'; c.lineWidth = 2.2; c.lineJoin = 'round'; c.stroke();
    st.spr = a;

    // 月下透照的样子
    const b = mkCanvas(w, h), d = b.getContext('2d');
    if (st.kind === 'yu') {
      d.save(); d.shadowColor = 'rgba(220,240,232,.95)'; d.shadowBlur = 36;
      stonePath(d, st, ox, oy);
      const g = d.createRadialGradient(ox - st.rx * 0.15, oy - st.ry * 0.1, 2, ox, oy, st.rx * 1.05);
      g.addColorStop(0, '#f6faf5'); g.addColorStop(0.45, '#d4e8df'); g.addColorStop(0.85, '#9cc6b8'); g.addColorStop(1, '#79ab9c');
      d.fillStyle = g; d.fill(); d.restore();
      d.save(); stonePath(d, st, ox, oy); d.clip();
      d.filter = 'blur(2.5px)';
      for (let i = 0; i < 16; i++) {                       // 絮
        d.strokeStyle = Math.random() < 0.65 ? `rgba(255,255,255,${rand(0.35, 0.7)})` : `rgba(110,160,140,${rand(0.25, 0.45)})`;
        d.lineWidth = rand(2, 7);
        const x0 = ox + rand(-st.rx, st.rx * 0.6), y0 = oy + rand(-st.ry * 0.8, st.ry * 0.8);
        d.beginPath(); d.moveTo(x0, y0);
        d.bezierCurveTo(x0 + rand(10, 30), y0 + rand(-14, 14), x0 + rand(20, 50), y0 + rand(-14, 14), x0 + rand(30, 70), y0 + rand(-10, 10));
        d.stroke();
      }
      d.filter = 'blur(1px)';
      for (let i = 0; i < 26; i++) { d.fillStyle = 'rgba(255,255,255,.55)'; d.beginPath(); d.arc(ox + rand(-st.rx * 0.8, st.rx * 0.8), oy + rand(-st.ry * 0.7, st.ry * 0.7), rand(1, 3), 0, 7); d.fill(); }
      d.filter = 'none';
      d.restore();
      stonePath(d, st, ox, oy); d.strokeStyle = 'rgba(250,255,252,.95)'; d.lineWidth = 2.5; d.shadowColor = '#dfe6ea'; d.shadowBlur = 20; d.stroke();
      d.shadowBlur = 0; stonePath(d, st, ox, oy); d.strokeStyle = 'rgba(26,20,20,.35)'; d.lineWidth = 1; d.stroke();
    } else {
      stonePath(d, st, ox, oy); d.fillStyle = st.kind === 'tong' ? '#2b2520' : '#171312'; d.fill();
      d.save(); stonePath(d, st, ox, oy); d.clip();
      d.fillStyle = K.c; d.globalAlpha = 0.18; d.fillRect(0, 0, w, h); d.globalAlpha = 1;
      if (st.kind === 'tong') {
        d.filter = 'blur(1.2px)';
        for (let i = 0; i < 22; i++) {
          d.fillStyle = ['#5fa08a', '#2e5a4e', '#4f8a6b', '#8cc7b0'][i % 4];
          d.globalAlpha = rand(0.6, 0.95);
          d.beginPath(); d.ellipse(ox + rand(-st.rx, st.rx * 0.9), oy + rand(-st.ry * 0.9, st.ry * 0.9), rand(4, 16), rand(3, 10), rand(0, 3), 0, 7); d.fill();
        }
        d.filter = 'none'; d.globalAlpha = 1;
        for (let i = 0; i < 40; i++) { d.fillStyle = '#9fd4bf'; d.fillRect(ox + rand(-st.rx, st.rx), oy + rand(-st.ry, st.ry), 1.6, 1.6); }
      }
      d.restore();
      // 背光的暗面，边缘一圈亮（月光从石头后面绕过来）
      d.save(); stonePath(d, st, ox, oy); d.clip();
      d.filter = 'blur(3px)';
      stonePath(d, st, ox, oy); d.lineWidth = 12; d.strokeStyle = 'rgba(255,255,255,.75)'; d.stroke();
      d.filter = 'none';
      stonePath(d, st, ox, oy); d.lineWidth = 4; d.strokeStyle = '#fbfdfc'; d.stroke();
      d.restore();
      stonePath(d, st, ox, oy); d.lineWidth = 1; d.strokeStyle = 'rgba(26,20,20,.6)'; d.stroke();
    }
    st.lsp = b;
  }

  /* ---------------- 声音 ---------------- */
  let amb = null, hum = null, lastPlink = 0;
  function startAmb() {
    try {
      A.ensure(); const ctx = A.ctx;
      const src = ctx.createBufferSource(); src.buffer = A.noise(3); src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
      const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.07, ctx.currentTime, 0.8);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.23; const lg = ctx.createGain(); lg.gain.value = 0.025;
      lfo.connect(lg); lg.connect(g.gain);
      src.connect(lp); lp.connect(g); g.connect(A.out); src.start(); lfo.start();
      amb = { src, lfo, g, ctx };
    } catch (e) { amb = null; }
  }
  function startHum() {
    if (hum || !A.ctx) return;
    const ctx = A.ctx, t = ctx.currentTime;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.5); g.connect(A.out);
    const os = [523.25, 784, 1046.5].map((f, i) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.03, t + 0.6); const og = ctx.createGain(); og.gain.value = 1 / (i + 1.6); o.connect(og); og.connect(g); o.start(t); return o; });
    hum = { g, os, ctx };
  }
  function stopHum() {
    if (!hum) return;
    const h = hum; hum = null; const t = h.ctx.currentTime;
    h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0.0001, t, 0.08);
    h.os.forEach(o => { try { o.stop(t + 0.5); } catch (e) { } });
  }
  function plink(vol) {
    if (!A.ctx) return; const now = performance.now(); if (now - lastPlink < 110) return; lastPlink = now;
    const ctx = A.ctx, t = ctx.currentTime, f = rand(900, 1500);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f * 0.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    const g = ctx.createGain(); g.gain.setValueAtTime((vol || 0.08), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g); g.connect(A.out); o.start(t); o.stop(t + 0.16);
  }
  function splash(big) {
    try {
      A.ensure(); const ctx = A.ctx, t = ctx.currentTime;
      const n = ctx.createBufferSource(); n.buffer = A.noise(0.6);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(big ? 1400 : 2200, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.4); f.Q.value = 0.9;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(big ? 0.5 : 0.22, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 0.5 : 0.3));
      n.connect(f); f.connect(g); g.connect(A.out); n.start(t); n.stop(t + 0.6);
      if (big) {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.2);
        const og = ctx.createGain(); og.gain.setValueAtTime(0.35, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
        o.connect(og); og.connect(A.out); o.start(t); o.stop(t + 0.3);
      }
      setTimeout(() => plink(0.06), 120); setTimeout(() => plink(0.05), 260);
    } catch (e) { }
  }
  function dull() {
    if (!A.ctx) return; const ctx = A.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.3);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g); g.connect(A.out); o.start(t); o.stop(t + 0.45);
  }
  function ping() { // 铜
    if (!A.ctx) return; const ctx = A.ctx, t = ctx.currentTime;
    [1180, 1714, 2630].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.12 / (i + 1), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2 - i * 0.3);
      o.connect(g); g.connect(A.out); o.start(t); o.stop(t + 1.3);
    });
  }
  function stopSounds() {
    stopHum();
    if (amb) { const a = amb; amb = null; try { a.g.gain.setTargetAtTime(0.0001, a.ctx.currentTime, 0.1); setTimeout(() => { try { a.src.stop(); a.lfo.stop(); } catch (e) { } }, 500); } catch (e) { } }
  }

  /* ---------------- 水 ---------------- */
  const bed = mkCanvas(1600, 900);
  drawBed();
  function drawBed() {
    const c = bed.getContext('2d');
    waterPath(c); c.fillStyle = '#16282b'; c.fill();
    c.save(); waterPath(c); c.clip();
    const g = c.createLinearGradient(0, 520, 0, 900); g.addColorStop(0, '#1d3e45'); g.addColorStop(1, '#132a2f');
    c.fillStyle = g; c.fillRect(0, 500, 1600, 400);
    for (let i = 0; i < 220; i++) {                        // 河底细砂与小卵石
      const x = rand(0, 1600), y = rand(540, 900), r = rand(2, 9);
      c.fillStyle = ['#2a3a3a', '#334341', '#22302f', '#3a463f'][i % 4]; c.globalAlpha = rand(0.4, 0.9);
      c.beginPath(); c.ellipse(x, y, r * 1.4, r * 0.8, rand(-0.4, 0.4), 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    c.restore();
  }
  function waterPath(c) {
    c.beginPath(); c.moveTo(0, 900);
    for (let x = 0; x <= 1600; x += 20) c.lineTo(x, waterTop(x));
    c.lineTo(1600, 900); c.closePath();
  }
  const flows = [];
  for (let i = 0; i < 34; i++) flows.push({ x: rand(0, 1700), y: rand(560, 890), L: rand(40, 120), v: rand(14, 34), a: rand(0.12, 0.32) });
  const ripples = [], drops = [], motes = [];
  for (let i = 0; i < 14; i++) motes.push({ x: rand(0, 1600), y: rand(300, 700), ph: rand(0, 6), v: rand(4, 10) });
  function ripple(x, y, max, a) { ripples.push({ x, y, r: 4, max: max || 70, a: a || 0.6, life: 0 }); }
  function spray(x, y, n, up) {
    for (let i = 0; i < n; i++) drops.push({ x, y, vx: rand(-120, 120), vy: -rand(up * 0.5, up), r: rand(1.4, 3), land: y + rand(-6, 16), splash: false });
  }

  /* ---------------- 循环 ---------------- */
  let raf = 0, last = performance.now(), T = 0, held = null, done = false, locked = false;
  let tries = 0, copper = false, lastReveal = performance.now(), tipped = false, win = null;
  const seen = new Set();

  function drawStoneSubmerged(st) {
    const w = st.sw, h = st.sh, x0 = st.x - w / 2, y0 = st.y - h / 2;
    for (let y = 0; y < h; y += 3) {
      const dx = Math.sin(T * 2.2 + (y0 + y) * 0.07 + st.ph) * 1.8;
      wc.drawImage(st.spr, 0, y, w, 3, x0 + dx, y0 + y, w, 3);
    }
  }
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
    if (rebuild) { rebuild = false; bed.getContext('2d').clearRect(0, 0, 1600, 900); drawBed(); stones.forEach(makeSprites); }

    // 水层
    wc.clearRect(0, 0, 1600, 900);
    wc.drawImage(bed, 0, 0);
    stones.forEach(st => { if (st.state === 'rest') drawStoneSubmerged(st); });
    wc.save(); waterPath(wc); wc.clip();
    wc.fillStyle = 'rgba(47,111,126,.24)'; wc.fillRect(0, 500, 1600, 400);
    // 月影
    for (let i = 0; i < 22; i++) {
      const y = 552 + i * 15 + Math.sin(T * 1.6 + i) * 2, wd = (70 - i * 2.2) * (0.6 + 0.4 * Math.sin(T * 2.4 + i * 1.7));
      wc.strokeStyle = `rgba(223,230,234,${(0.55 - i * 0.02).toFixed(3)})`; wc.lineWidth = 2.4 - i * 0.06; wc.lineCap = 'round';
      const cx = MX + Math.sin(T * 1.2 + i * 0.9) * 10;
      wc.beginPath(); wc.moveTo(cx - wd, y); wc.quadraticCurveTo(cx, y - 3, cx + wd, y); wc.stroke();
    }
    // 流纹
    flows.forEach(f => {
      f.x += f.v * dt; if (f.x > 1700) { f.x = -140; f.y = rand(560, 890); }
      wc.strokeStyle = `rgba(223,230,234,${f.a})`; wc.lineWidth = 1.3;
      wc.beginPath(); wc.moveTo(f.x, f.y);
      wc.bezierCurveTo(f.x + f.L * 0.3, f.y - 4, f.x + f.L * 0.6, f.y + 3, f.x + f.L, f.y - 1); wc.stroke();
    });
    // 涟漪
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i]; r.life += dt; r.r += dt * (r.max * 1.3 - r.r) * 1.6;
      const al = r.a * (1 - r.r / (r.max * 1.3));
      if (al <= 0.01) { ripples.splice(i, 1); continue; }
      wc.strokeStyle = `rgba(223,230,234,${al.toFixed(3)})`; wc.lineWidth = 1.6;
      wc.beginPath(); wc.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, 7); wc.stroke();
      if (r.r > 18) { wc.beginPath(); wc.ellipse(r.x, r.y, r.r * 0.6, r.r * 0.6 * 0.32, 0, 0, 7); wc.stroke(); }
    }
    wc.restore();
    // 岸线
    wc.beginPath(); for (let x = 0; x <= 1600; x += 20) { const y = waterTop(x); x ? wc.lineTo(x, y) : wc.moveTo(x, y); }
    wc.strokeStyle = 'rgba(185,130,90,.55)'; wc.lineWidth = 1.6; wc.stroke();
    wc.strokeStyle = 'rgba(223,230,234,.18)'; wc.lineWidth = 4; wc.stroke();

    // 上层：举起的石头、水滴、透照
    tc.clearRect(0, 0, 1600, 900);
    motes.forEach(m => {
      m.x += Math.sin(T * 0.5 + m.ph) * 6 * dt; m.y -= m.v * dt * 0.3; if (m.y < 260) m.y = 700;
      tc.fillStyle = `rgba(223,230,234,${0.12 + 0.12 * Math.sin(T * 1.7 + m.ph)})`; tc.beginPath(); tc.arc(m.x, m.y, 1.4, 0, 7); tc.fill();
    });
    stones.forEach(st => { if (st.state !== 'rest') updateStone(st, dt); });
    stones.forEach(st => { if (st.state !== 'rest') drawLifted(st); });
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.vy += 1300 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.vy > 0 && d.y >= d.land) {
        drops.splice(i, 1);
        if (d.y > waterTop(d.x) + 4) { ripple(d.x, d.y, rand(10, 22), 0.5); if (d.sound) plink(0.05); }
        continue;
      }
      tc.fillStyle = 'rgba(223,236,240,.85)';
      tc.beginPath(); tc.ellipse(d.x, d.y, d.r * 0.8, d.r * (1 + Math.min(1.5, Math.abs(d.vy) / 600)), 0, 0, 7); tc.fill();
    }
    if (win) drawWin(dt);
    raf = requestAnimationFrame(loop);
  }

  function inMoon(st) { return Math.hypot(st.x - MX, st.y - MY) < MR - 18; }
  function updateStone(st, dt) {
    if (st.state === 'held') {
      const k = Math.min(1, dt * 16);
      const nx = lerp(st.x, st.tx, k), ny = lerp(st.y, st.ty, k);
      st.rot = lerp(st.rot, Math.max(-0.35, Math.min(0.35, (nx - st.x) * 0.02)), Math.min(1, dt * 8));
      st.x = nx; st.y = ny;
      st.lift = Math.min(1, st.lift + dt * 4);
      st.s = 1 + 0.2 * easeOut(st.lift);
      // 水往下滴，越来越少
      st.wet = Math.max(0, st.wet - dt * 0.16);
      st.dripT -= dt;
      if (st.dripT <= 0 && st.wet > 0) {
        st.dripT = rand(0.12, 0.35) / st.wet;
        const bx = st.x + rand(-st.rx * 0.5, st.rx * 0.5), by = st.y + st.ry * st.s * 0.75;
        const wt = waterTop(bx);
        drops.push({ x: bx, y: by, vx: rand(-8, 8), vy: rand(0, 40), r: rand(1.6, 2.8), land: by < wt ? wt + rand(16, 80) : by + rand(30, 70), sound: true });
      }
      // 月前透照
      if (inMoon(st) && !locked) {
        st.charge = Math.min(1, st.charge + dt / CHARGE);
        if (st.charge > 0.05) startHum();
        if (st.charge >= 1 && !st.revealed) reveal(st);
      } else {
        if (st.charge > 0 && !st.revealed) stopHum();
        st.charge = Math.max(0, st.charge - dt * 3);
        if (!inMoon(st) && st.revealed) { st.revealed = false; stopHum(); }
      }
      st.lit = lerp(st.lit, st.revealed ? 1 : st.charge * 0.25, Math.min(1, dt * 7));
    } else if (st.state === 'fall') {
      st.ft += dt / 0.38;
      const t = Math.min(1, st.ft), e = t * t;
      st.x = lerp(st.fx, st.rest.x, easeOut(t)); st.y = lerp(st.fy, st.rest.y, e) - Math.sin(t * Math.PI) * 30;
      st.s = lerp(st.fs, 1, t); st.rot = lerp(st.rot, 0, t); st.lit = lerp(st.lit, 0, Math.min(1, dt * 10)); st.charge = 0;
      if (t >= 1) {
        st.state = 'rest'; st.x = st.rest.x; st.y = st.rest.y; st.s = 1; st.rot = 0; st.lift = 0; st.lit = 0;
        ripple(st.x, st.y + st.ry * 0.3, st.rx * 1.6, 0.8); ripple(st.x, st.y + st.ry * 0.3, st.rx * 0.9, 0.6);
        spray(st.x, st.y, 16, 380); splash(true);
      }
    } else if (st.state === 'win') {
      const k = Math.min(1, dt * 3);
      st.x = lerp(st.x, MX, k); st.y = lerp(st.y, MY + 4, k); st.rot = lerp(st.rot, 0, k);
      st.s = lerp(st.s, 1.45, k); st.lit = lerp(st.lit, 1, k);
    }
  }
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  function drawLifted(st) {
    const glow = st.lit;
    if (st.kind === 'yu' && glow > 0.05) {          // 玉的光晕
      const g = tc.createRadialGradient(st.x, st.y, 10, st.x, st.y, st.rx * 3 * st.s);
      g.addColorStop(0, `rgba(220,240,232,${0.55 * glow})`); g.addColorStop(1, 'rgba(220,240,232,0)');
      tc.fillStyle = g; tc.beginPath(); tc.arc(st.x, st.y, st.rx * 3 * st.s, 0, 7); tc.fill();
    }
    // 出水后的投影（在水面上）
    if (st.state === 'held' && st.y < waterTop(st.x) + 300) {
      const wy = Math.max(waterTop(st.x) + 40, st.rest.y);
      tc.fillStyle = 'rgba(10,20,22,.25)'; tc.beginPath(); tc.ellipse(st.x, Math.max(wy, st.y + 60), st.rx * 0.9, st.ry * 0.3, 0, 0, 7); tc.fill();
    }
    tc.save(); tc.translate(st.x, st.y); tc.rotate(st.rot); tc.scale(st.s, st.s);
    tc.globalAlpha = 1 - glow; tc.drawImage(st.spr, -st.sw / 2, -st.sh / 2);
    tc.globalAlpha = glow; tc.drawImage(st.lsp, -st.sw / 2, -st.sh / 2);
    tc.globalAlpha = 1;
    tc.restore();
    if (st.state === 'held' && st.charge > 0 && !st.revealed) {   // 透照的小环
      tc.lineCap = 'round';
      tc.strokeStyle = 'rgba(13,11,10,.22)'; tc.lineWidth = 7;
      tc.beginPath(); tc.arc(st.x, st.y, st.rx * st.s + 20, 0, 7); tc.stroke();
      tc.strokeStyle = '#c9a45c'; tc.lineWidth = 5;
      tc.beginPath(); tc.arc(st.x, st.y, st.rx * st.s + 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * st.charge); tc.stroke();
    }
  }

  function reveal(st) {
    st.revealed = true; stopHum(); lastReveal = performance.now();
    if (!seen.has(st)) { seen.add(st); tries++; }
    if (st.kind === 'yu') { winWith(st); return; }
    if (st.kind === 'tong') { copper = true; ping(); }
    else dull();
    U.tip(root, st.K.say, 2600);
  }

  /* ---------------- 成功 ---------------- */
  function winWith(st) {
    locked = true; held = null;
    st.state = 'win';
    root.classList.remove('grab', 'grabbing');
    A.gong(false);
    win = { st, t: 0 };
    setTimeout(() => {
      label.style.left = (MX + 150) + 'px'; label.style.top = (MY - 70) + 'px';
      label.classList.add('on');
      A.brush && A.brush();
    }, 900);
    setTimeout(() => end(), 3000);
  }
  function drawWin(dt) {
    win.t += dt;
    const st = win.st, k = Math.max(0, Math.min(1, (win.t - 0.5) / 0.7));
    if (k <= 0) return;
    const R1 = st.rx * st.s + 34, R2 = st.ry * st.s + 34;
    tc.save(); tc.lineCap = 'round';
    [[0, 8, 0.9], [0.12, 3, 0.55]].forEach(([off, lw, al]) => {
      tc.strokeStyle = `rgba(184,50,42,${al})`; tc.lineWidth = lw;
      tc.beginPath();
      const a0 = -2.2 + off, a1 = a0 + Math.PI * 2.15 * k;
      for (let a = a0; a <= a1; a += 0.04) {
        const wob = 1 + 0.04 * Math.sin(a * 3 + off * 10);
        const x = st.x + Math.cos(a) * R1 * wob * (1 + off * 0.3), y = st.y + Math.sin(a) * R2 * wob * (1 + off * 0.3);
        a === a0 ? tc.moveTo(x, y) : tc.lineTo(x, y);
      }
      tc.stroke();
    });
    tc.restore();
  }

  /* ---------------- 交互 ---------------- */
  function hit(p) {
    for (let i = stones.length - 1; i >= 0; i--) {
      const st = stones[i]; if (st.state !== 'rest') continue;
      const dx = (p.x - st.x) / (st.rx * 1.08), dy = (p.y - st.y) / (st.ry * 1.12);
      if (dx * dx + dy * dy <= 1) return st;
    }
    return null;
  }
  tCv.addEventListener('pointerdown', e => {
    if (locked || held) return;
    const p = U.toStage(e), st = hit(p);
    if (!amb) startAmb();
    if (!st) { if (p.y > waterTop(p.x) + 10) { ripple(p.x, p.y, 34, 0.55); plink(0.05); } return; }
    e.preventDefault();
    try { tCv.setPointerCapture(e.pointerId); } catch (er) { }
    held = st; st.state = 'held'; st.tx = p.x; st.ty = p.y - 10; st.wet = 1; st.dripT = 0.05; st.charge = 0; st.revealed = false;
    // 搬到最上层画
    stones.splice(stones.indexOf(st), 1); stones.push(st);
    ripple(st.x, st.y + st.ry * 0.3, st.rx * 1.4, 0.7);
    spray(st.x, st.y, 10, 300); splash(false);
    root.classList.add('grabbing');
  });
  tCv.addEventListener('pointermove', e => {
    const p = U.toStage(e);
    if (held) { held.tx = p.x; held.ty = Math.max(60, p.y - 10); return; }
    if (!locked) root.classList.toggle('grab', !!hit(p));
  });
  function drop() {
    if (!held) return;
    const st = held; held = null;
    root.classList.remove('grabbing');
    stopHum();
    st.state = 'fall'; st.ft = 0; st.fx = st.x; st.fy = st.y; st.fs = st.s; st.revealed = false;
    // 在水面上方松手就落在松手处，举在天上松手则落回原处
    const nx = Math.max(140, Math.min(1460, st.x)), ny = Math.min(850, st.y);
    const free = stones.every(o => o === st || Math.hypot(o.rest.x - nx, o.rest.y - ny) > 130);
    if (ny > waterTop(nx) + 50 && free) st.rest = { x: nx, y: ny };
    stones.sort((a, b) => (a.state === 'rest' ? 0 : 1) - (b.state === 'rest' ? 0 : 1) || a.rest.y - b.rest.y);
  }
  tCv.addEventListener('pointerup', drop);
  tCv.addEventListener('pointercancel', drop);

  const idle = setInterval(() => {
    if (done || tipped) return;
    if (performance.now() - lastReveal > 20000) { tipped = true; U.tip(root, held ? '举到月亮正当中，停一停，别晃' : '按住一块石头拖出水面，举到月亮前', 4000); }
  }, 1000);

  let resolveFn, fast = false;
  function end() {
    if (done) return; done = true;
    clearInterval(idle); stopSounds();
    BZ.Mini._active = null;
    const res = { card: 'yu', copper, tries };
    if (fast) { cancelAnimationFrame(raf); root.remove(); resolveFn(res); return; }
    root.classList.add('out');
    setTimeout(() => { cancelAnimationFrame(raf); root.remove(); }, 450);
    resolveFn(res);
  }

  raf = requestAnimationFrame(loop);
  return new Promise(res => {
    resolveFn = res;
    BZ.Mini._active = {
      name: 'moonstone',
      solve() {
        if (done) return;
        const yu = stones.find(s => s.kind === 'yu');
        if (!seen.has(yu)) { seen.add(yu); tries++; }
        fast = true; end();
      },
      // 自动化走查用：取各石头位置
      _stones: () => stones.map(s => ({ kind: s.kind, x: s.x, y: s.y, state: s.state, charge: s.charge, lit: s.lit })),
    };
  });
};
