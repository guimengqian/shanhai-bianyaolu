/* 烛照搜寻：一盏油灯照亮黑暗中的一小圈，物件只有在灯下才看得见、点得到。
 * BZ.Mini.lamp(opts) → Promise<{ found:[id...], exited:bool, oilOut:bool }>
 * 见 /tmp 任务书；opts 为空时跑铜矿口演示配置。
 * 额外约定：item.art === 'eyes'（或 id 为 'eyes' 且没给 obj）时，在 rect 里画两只会慢慢睁开的金色竖瞳眼。
 */
window.BZ = window.BZ || {};
BZ.Mini = BZ.Mini || {};

BZ.Mini.lamp = function (opts) {
  const U = BZ.MiniUtil, A = BZ.Audio;
  opts = opts || {};
  if (!Object.keys(opts).length) opts = BZ.Mini.lamp.demo();
  const o = Object.assign({
    bg: 'scenes/weave.svg', title: '烛照搜寻', sub: '移动油灯，照见可疑之物，点选察看',
    radius: 160, darkness: 0.93, oil: null, sound: null, items: [], onFind: null,
    exitLabel: '离开', flicker: true, start: { x: 220, y: 700 },
    lights: [],   // 场景里本来就亮着的光（如火塘）：[{ x, y, r }]，只照亮画面，不算灯照到
  }, opts);
  const R0 = o.radius;
  const items = (o.items || []).map(it => Object.assign({ stare: 0, after: [], auto: false, need: false, label: '' }, it, {
    x: it.rect[0], y: it.rect[1], w: it.rect[2], h: it.rect[3],
    eyes: it.art === 'eyes' || (it.id === 'eyes' && !it.obj),
    found: false, prog: 0, revealed: !(it.stare > 0), avail: false, litT: 0, seen: false, open: 0, iris: { x: 0, y: 0 },
  }));
  const bgSrc = U.asset(o.bg);
  let uid = (BZ.Mini.lamp._n = (BZ.Mini.lamp._n || 0) + 1);

  // ---------- DOM ----------
  const root = U.root('mini-lamp', `
    <div class="mini-lamp-dark"><img class="mini-lamp-bg" src="${bgSrc}" alt=""><div class="mini-lamp-shade"></div></div>
    <div class="mini-lamp-lit"><img class="mini-lamp-bg" src="${bgSrc}" alt=""><div class="mini-lamp-items"></div><div class="mini-lamp-warm"></div></div>
    <div class="mini-lamp-glow"></div>
    <svg class="mini-lamp-over" viewBox="0 0 1600 900" width="1600" height="900">
      <defs>
        <radialGradient id="lmpIris${uid}"><stop offset="0" stop-color="#f6dc96"/><stop offset=".62" stop-color="#c9a45c"/><stop offset="1" stop-color="#7d5f2c"/></radialGradient>
        <radialGradient id="lmpEyeGlow${uid}"><stop offset="0" stop-color="#e2b65e" stop-opacity=".55"/><stop offset=".45" stop-color="#c9a45c" stop-opacity=".18"/><stop offset="1" stop-color="#c9a45c" stop-opacity="0"/></radialGradient>
        <linearGradient id="lmpLid${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0b0a" stop-opacity=".85"/><stop offset=".45" stop-color="#0d0b0a" stop-opacity="0"/></linearGradient>
      </defs>
      <g class="mini-lamp-eyes"></g><g class="mini-lamp-rings"></g>
    </svg>
    <div class="mini-lamp-ui"></div>
    <canvas class="mini-lamp-fx" width="1600" height="900"></canvas>
    <div class="mini-lamp-lamp">${BZ.Mini.lamp.svg(uid)}<div class="mini-lamp-oil"><i></i></div></div>
    <div class="mini-lamp-black"></div>
    <div class="mini-title">${U.esc(o.title)}</div>
    <div class="mini-sub">${U.esc(o.sub)}</div>
    ${o.exitLabel ? `<button class="btn mini-exit">${U.esc(o.exitLabel)}</button>` : ''}
  `);
  const $ = s => root.querySelector(s);
  const lit = $('.mini-lamp-lit'), glow = $('.mini-lamp-glow'), warm = $('.mini-lamp-warm'), shade = $('.mini-lamp-shade');
  const lampEl = $('.mini-lamp-lamp'), flameEl = $('.mini-lamp-flame'), oilBar = $('.mini-lamp-oil'), oilFill = $('.mini-lamp-oil i');
  const ui = $('.mini-lamp-ui'), itemsEl = $('.mini-lamp-items'), eyesG = $('.mini-lamp-eyes'), ringsG = $('.mini-lamp-rings');
  const fx = $('.mini-lamp-fx').getContext('2d');
  const blackEl = $('.mini-lamp-black');
  shade.style.opacity = o.darkness;
  if (o.oil == null) oilBar.style.display = 'none';
  const SVGNS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs, parent) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };

  items.forEach(it => {
    if (it.obj) {
      it.img = document.createElement('img');
      it.img.className = 'mini-lamp-obj';
      it.img.src = U.asset(it.obj);
      Object.assign(it.img.style, { left: it.x + 'px', top: it.y + 'px', width: it.w + 'px', height: it.h + 'px' });
      itemsEl.appendChild(it.img);
    }
    if (it.eyes) buildEyes(it);
    it.mark = document.createElement('div');
    it.mark.className = 'mini-lamp-mark';
    Object.assign(it.mark.style, { left: it.x + 'px', top: it.y + 'px', width: it.w + 'px', height: it.h + 'px' });
    it.mark.innerHTML = '<b></b><b></b><b></b><b></b>';
    ui.appendChild(it.mark);
    if (it.label) {
      it.lab = document.createElement('div');
      it.lab.className = 'mini-lamp-label';
      it.lab.textContent = it.label;
      const right = it.x + it.w + 64 < 1600;
      Object.assign(it.lab.style, { top: Math.max(20, Math.min(it.y, 900 - 40 - it.label.length * 28)) + 'px',
        left: (right ? it.x + it.w + 10 : it.x - 52) + 'px' });
      ui.appendChild(it.lab);
    }
    if (it.stare > 0) {
      const cx = it.x + it.w / 2, cy = it.y + it.h / 2, r = Math.min(Math.max(it.w, it.h) / 2 + 18, 120);
      it.ring = svgEl('g', { class: 'mini-lamp-ring', opacity: 0 }, ringsG);
      svgEl('circle', { cx, cy, r, class: 'track' }, it.ring);
      it.ringArc = svgEl('circle', { cx, cy, r, class: 'arc', transform: `rotate(-90 ${cx} ${cy})`,
        'stroke-dasharray': `0 ${2 * Math.PI * r}` }, it.ring);
      it.ringLen = 2 * Math.PI * r;
    }
  });

  // ---------- 状态 ----------
  const found = [];
  const foundSet = new Set();
  let target = { x: o.start.x, y: o.start.y }, pos = { x: o.start.x, y: o.start.y }, vel = { x: 0, y: 0 }, tilt = 0;
  let pointer = { x: o.start.x, y: o.start.y }, downAt = null, hasPointer = false;
  let paused = false, done = false, oilOut = false;
  let oil = o.oil, oilMax = o.oil;
  let t0 = performance.now(), last = t0, now = 0, raf = 0;
  let lastProgress = 0, hints = new Set(), darkTipShown = false, chimeAt = -9;
  let litR = R0, flick = 0, flickN = 0, extinguish = 0;
  let resolveFn;
  const timers = [];
  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };

  // 尘埃：只在灯光里看得见
  const motes = Array.from({ length: 46 }, () => ({ x: Math.random() * 1600, y: Math.random() * 900,
    vx: (Math.random() - .5) * 8, vy: -2 - Math.random() * 6, s: .6 + Math.random() * 1.6, ph: Math.random() * 6 }));
  const parts = [];

  // ---------- 声音 ----------
  let cry = null, hum = null;
  try { A.ensure(); } catch (e) { /* 无声环境 */ }
  if (o.sound && A.ctx) cry = makeCry(o.sound);

  // ---------- 交互 ----------
  const avail = it => !it.found && it.after.every(id => foundSet.has(id));
  const distToRect = (it, p) => {
    const dx = Math.max(it.x - p.x, 0, p.x - (it.x + it.w)), dy = Math.max(it.y - p.y, 0, p.y - (it.y + it.h));
    return Math.hypot(dx, dy);
  };
  const isLit = it => distToRect(it, pos) < litR * 0.5;
  const inRect = (it, p, pad) => p.x >= it.x - pad && p.x <= it.x + it.w + pad && p.y >= it.y - pad && p.y <= it.y + it.h + pad;
  const clickable = it => it.avail && it.revealed && !it.auto && isLit(it);
  function itemAt(p) {
    for (let i = items.length - 1; i >= 0; i--) if (items[i].avail && inRect(items[i], p, 8)) return items[i];
    return null;
  }

  root.addEventListener('pointermove', e => {
    const p = U.toStage(e);
    pointer = p;
    hasPointer = true;
    if (!paused) target = p;
  });
  root.addEventListener('pointerdown', e => {
    if (e.target.closest('.mini-exit') || paused || done) return;
    const p = U.toStage(e);
    pointer = p; target = p;
    hasPointer = true;
    try { root.setPointerCapture(e.pointerId); } catch (er) { /* 合成事件可能没有活动指针 */ }
    downAt = { x: p.x, y: p.y, type: e.pointerType };
  });
  root.addEventListener('pointerup', e => {
    if (!downAt || paused || done) { downAt = null; return; }
    const p = U.toStage(e), d = downAt; downAt = null;
    if (Math.hypot(p.x - d.x, p.y - d.y) > 14) return;
    const it = itemAt(p);
    if (!it) { inkDot(p.x, p.y); return; }
    if (clickable(it)) { discover(it); return; }
    if (!isLit(it) && !darkTipShown && d.type !== 'touch') { darkTipShown = true; U.tip(root, '太暗，看不清——把灯凑近些。'); }
    inkDot(p.x, p.y);
  });
  const exitBtn = $('.mini-exit');
  if (exitBtn) exitBtn.addEventListener('click', e => { e.stopPropagation(); if (!paused && !done) finish({ exited: true }); });

  // ---------- 发现 ----------
  async function discover(it) {
    if (it.found || done) return;
    it.found = true; foundSet.add(it.id); found.push(it.id);
    lastProgress = now;
    it.mark.classList.remove('on'); it.mark.classList.add('done');
    if (it.img) it.img.classList.remove('lit');
    if (it.lab) it.lab.classList.add('on');
    burst(it.x + it.w / 2, it.y + it.h / 2, it.eyes ? '#b8322a' : '#c9a45c');
    later(() => {
      if (!it.eyes) stamp(it);
    }, 120);
    try { A.brush(); later(() => A.clap(), 160); } catch (e) { /* */ }
    paused = true; root.classList.add('paused');
    if (cry) cry.duck(0.45);
    let r;
    try { if (typeof o.onFind === 'function') r = await o.onFind(it.id); } catch (e) { console.error(e); }
    if (done) return;
    paused = false; root.classList.remove('paused');
    if (cry) cry.duck(1);
    target = { x: pointer.x, y: pointer.y };
    if (it.lab) later(() => it.lab.classList.remove('on'), 900);
    if (r === 'end') return finish({});
    if (items.filter(x => x.need).every(x => x.found)) { paused = true; later(() => finish({}), 700); }
  }

  function stamp(it) {
    const s = document.createElement('div');
    s.className = 'mini-lamp-seal';
    s.textContent = '阅';
    Object.assign(s.style, { left: Math.min(1540, it.x + it.w - 30) + 'px', top: Math.max(6, it.y - 14) + 'px' });
    ui.appendChild(s);
  }

  // ---------- 主循环 ----------
  function frame(tn) {
    if (done) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (tn - last) / 1000); last = tn;
    now = (tn - t0) / 1000;

    // 灯跟随：有一点点延迟，像提在手里
    const k = 1 - Math.exp(-dt * 11);
    const nx = pos.x + (target.x - pos.x) * k, ny = pos.y + (target.y - pos.y) * k;
    vel.x = (nx - pos.x) / Math.max(dt, 1e-3); vel.y = (ny - pos.y) / Math.max(dt, 1e-3);
    pos.x = nx; pos.y = ny;
    const speed = Math.hypot(vel.x, vel.y);
    tilt += (Math.max(-16, Math.min(16, -vel.x * 0.018)) - tilt) * (1 - Math.exp(-dt * 6));

    // 灯油
    let f = 1;
    if (oil != null && !extinguish) {
      if (!paused) oil = Math.max(0, oil - dt * (1 + Math.min(speed / 1000, 1) * 0.8));
      f = oil / oilMax;
      oilFill.style.height = (f * 100).toFixed(1) + '%';
      oilBar.classList.toggle('low', f < 0.25);
      if (oil <= 0) { snuff(); }
      if (f < 0.25 && Math.random() < dt * 1.6) sputter();
    } else if (oil != null) f = 0;
    const low = f < 0.25 ? f / 0.25 : 1;          // 1 → 0
    const oilScale = 0.58 + 0.42 * low;

    // 摇曳
    const amp = o.flicker ? (low < 1 ? 1 + (1 - low) * 2.6 : 1) : 0;
    flickN += ((Math.random() - .5) - flickN) * Math.min(1, dt * 9);
    flick = amp * (0.022 * Math.sin(now * 7.1) + 0.016 * Math.sin(now * 12.7 + 1.3) + 0.03 * flickN);
    if (amp > 1 && Math.random() < dt * 0.9) flick -= 0.12;
    let R = R0 * oilScale * (1 + flick);
    if (extinguish) R *= Math.max(0, 1 - extinguish * 4);
    litR = R;
    const bright = Math.max(0, (0.7 + 0.3 * low) * (1 + flick * 1.5));
    drawLight(R, bright);
    shade.style.opacity = Math.min(1, o.darkness + (1 - low) * 0.04 + (extinguish ? 1 : 0)).toFixed(3);

    // 灯盏与火苗
    lampEl.style.transform = `translate(${pos.x - 36}px, ${pos.y - 30}px) rotate(${tilt.toFixed(2)}deg)`;
    const fs = extinguish ? Math.max(0, 1 - extinguish * 5) : (0.62 + 0.38 * low) * (1 + flick * 2.2);
    flameEl.style.transform = `scale(${(fs * (1 - tilt * 0.004)).toFixed(3)}, ${(fs * (1 + flick * 1.4)).toFixed(3)}) skewX(${(-tilt * 0.9 + flickN * 6).toFixed(2)}deg)`;

    // 物件
    let hover = false;
    for (const it of items) {
      if (!it.avail && avail(it)) {
        it.avail = true;
        if (it.img) it.img.classList.add('show');
        if (it.eyeLit) it.eyeLit.classList.add('show');
      }
      if (!it.avail || extinguish) { setLit(it, false); if (it.eyes) updateEyes(it, dt, false); continue; }
      const L = isLit(it);
      if (it.found) { setLit(it, false); if (it.eyes) updateEyes(it, dt, L); continue; }
      if (it.stare > 0 && !it.revealed) {
        const onIt = distToRect(it, pos) < R * 0.32;
        if (!paused && hasPointer) it.prog = Math.max(0, Math.min(1, it.prog + (onIt ? dt / it.stare : -dt / (it.stare * 2.2))));
        it.ring.setAttribute('opacity', Math.min(1, it.prog * 4).toFixed(2));
        it.ringArc.setAttribute('stroke-dasharray', `${(it.prog * it.ringLen).toFixed(1)} ${it.ringLen}`);
        if (it.prog > 0.02) lastProgress = Math.max(lastProgress, now - 12);
        if (it.prog >= 1 && !paused) {
          it.revealed = true; it.ring.classList.add('full');
          later(() => it.ring.setAttribute('opacity', 0), 500);
          if (it.eyes) wake(it);
          else { try { A.gong(false); } catch (e) { /* */ } }
          if (it.auto) { paused = true; later(() => { paused = false; discover(it); }, it.eyes ? 1100 : 250); }
        }
        if (it.eyes) updateEyes(it, dt, L);
        setLit(it, false);
        continue;
      }
      if (it.eyes) updateEyes(it, dt, L);
      if (it.auto) { if (L && !paused && hasPointer) discover(it); continue; }
      setLit(it, L);
      if (L && !it.seen) { it.seen = true; if (now - chimeAt > 0.6) { chimeAt = now; chime(); } }
      if (L && !paused && inRect(it, pointer, 8)) hover = true;
      if (L && Math.random() < dt * 5) sparkle(it);
    }
    root.style.cursor = paused ? '' : hover ? 'pointer' : 'none';

    // 声
    if (cry) cry.update(pos.x, pos.y);
    stareHum(items.reduce((m, it) => it.stare > 0 && !it.revealed && it.avail ? Math.max(m, it.prog) : m, 0));

    // 提示：卡住 20 秒
    if (!paused && now - lastProgress > 20) { lastProgress = now; giveHint(); }
    drawFx(dt, R);
  }

  function drawLight(R, b) {
    const x = pos.x.toFixed(1), y = pos.y.toFixed(1), r = R.toFixed(1);
    const fl = 1 + (o.flicker ? Math.sin(performance.now() / 90) * .04 + Math.sin(performance.now() / 37) * .03 : 0);
    const fixed = (o.lights || []).map(l => `, radial-gradient(circle ${(l.r * fl).toFixed(1)}px at ${l.x}px ${l.y}px, rgba(0,0,0,.72) 0, rgba(0,0,0,.4) 45%, rgba(0,0,0,.12) 75%, transparent 100%)`).join('');
    const m = `radial-gradient(circle ${r}px at ${x}px ${y}px, #000 0, #000 48%, rgba(0,0,0,.86) 64%, rgba(0,0,0,.48) 80%, rgba(0,0,0,.14) 92%, transparent 100%)` + fixed;
    lit.style.webkitMaskImage = m; lit.style.maskImage = m;
    lit.style.opacity = Math.min(1, b + 0.04).toFixed(3);
    warm.style.background = `radial-gradient(circle ${r}px at ${x}px ${y}px, rgba(255,200,120,.42) 0, rgba(245,160,80,.26) 45%, rgba(200,80,42,.16) 82%, transparent 100%)`;
    const G = R * 1.55;
    glow.style.background = `radial-gradient(circle ${G.toFixed(1)}px at ${x}px ${y}px, rgba(255,214,150,.10) 0, rgba(240,150,70,.07) 38%, rgba(232,120,60,.16) 60%, rgba(184,70,42,.07) 78%, transparent 100%)`;
    glow.style.opacity = Math.min(1, b).toFixed(3);
  }

  function setLit(it, on) {
    if (it._lit === on) return;
    it._lit = on;
    it.mark.classList.toggle('on', on);
    if (it.img) it.img.classList.toggle('lit', on);
    if (it.lab && !it.found) it.lab.classList.toggle('on', on);
  }

  function giveHint() {
    const st = items.find(it => it.avail && it.stare > 0 && !it.revealed);
    const cands = [];
    if (st && st.prog > 0) cands.push(['stare', '把灯稳稳停在那里，别挪开。']);
    if (st) cands.push(['stare2', '有什么东西在黑处——把灯照住它，不要动。']);
    if (cry) cands.push(['sound', '循着哭声找：哪边响，就往哪边去。']);
    cands.push(['gen', '慢慢挪灯，见到金光一闪，就点它。']);
    const c = cands.find(c => !hints.has(c[0]));
    if (!c) return;
    hints.add(c[0]);
    U.tip(root, c[1], 3600);
  }

  // ---------- 熄灭 ----------
  function snuff() {
    if (extinguish || done) return;
    extinguish = 0.0001; oilOut = true; paused = true;
    const t = performance.now();
    const step = () => { if (done) return; extinguish = Math.min(1, (performance.now() - t) / 1000); if (extinguish < 1) requestAnimationFrame(step); };
    step();
    puffSound();
    for (let i = 0; i < 22; i++) parts.push({ kind: 'smoke', x: pos.x + (Math.random() - .5) * 6, y: pos.y - 4, vx: (Math.random() - .5) * 20,
      vy: -30 - Math.random() * 40, life: 1.4 + Math.random(), age: 0, s: 4 + Math.random() * 6 });
    parts.push({ kind: 'wick', x: pos.x, y: pos.y + 16, age: 0, life: 1.2 });
    blackEl.classList.add('on');
    later(() => finish({ oilOut: true }), 800);
  }

  // ---------- 结束 ----------
  function finish(r) {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    if (cry) cry.stop();
    if (hum) { const h = hum; hum = null; try { h.g.gain.setTargetAtTime(0, A.ctx.currentTime, 0.05); setTimeout(() => { h.o.stop(); h.o2.stop(); }, 300); } catch (e) { /* */ } }
    BZ.Mini._active = null;
    const res = { found: found.slice(), exited: !!r.exited, oilOut: !!r.oilOut };
    const end = () => { root.remove(); resolveFn(res); };
    if (r.instant) end();
    else { root.classList.add('out'); setTimeout(end, 380); }
  }

  BZ.Mini._active = {
    name: 'lamp',
    solve() {
      items.forEach(it => { if (it.need && !it.found) { it.found = true; foundSet.add(it.id); found.push(it.id); } });
      finish({ instant: true });
    },
  };

  // ---------- 粒子 / 墨晕 ----------
  function burst(x, y, col) {
    parts.push({ kind: 'ring', x, y, age: 0, life: 0.9, col });
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 200;
      parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, age: 0, life: .6 + Math.random() * .6, s: 1 + Math.random() * 2.4, col });
    }
  }
  function sparkle(it) {
    const side = Math.random() * 4 | 0, u = Math.random();
    const x = side === 0 ? it.x + u * it.w : side === 1 ? it.x + it.w : side === 2 ? it.x + u * it.w : it.x;
    const y = side === 0 ? it.y : side === 1 ? it.y + u * it.h : side === 2 ? it.y + it.h : it.y + u * it.h;
    parts.push({ kind: 'glint', x, y, age: 0, life: .7, s: 5 + Math.random() * 5 });
  }
  function inkDot(x, y) { parts.push({ kind: 'ink', x, y, age: 0, life: .7 }); }

  function drawFx(dt, R) {
    fx.clearRect(0, 0, 1600, 900);
    fx.globalCompositeOperation = 'lighter';
    // 灯里的尘埃
    for (const m of motes) {
      m.x += (m.vx + Math.sin(now * .7 + m.ph) * 4) * dt; m.y += m.vy * dt;
      if (m.y < -5) { m.y = 905; m.x = Math.random() * 1600; }
      if (m.x < -5) m.x = 1605; if (m.x > 1605) m.x = -5;
      const d = Math.hypot(m.x - pos.x, m.y - pos.y);
      if (d > R) continue;
      const a = (1 - d / R) * (0.35 + 0.25 * Math.sin(now * 3 + m.ph));
      fx.fillStyle = `rgba(255,214,160,${a.toFixed(3)})`;
      fx.beginPath(); fx.arc(m.x, m.y, m.s, 0, 7); fx.fill();
    }
    // 火星
    if (!extinguish && !paused && Math.random() < dt * 2.2)
      parts.push({ kind: 'ember', x: pos.x + (Math.random() - .5) * 6, y: pos.y - 14, vx: (Math.random() - .5) * 18 - vel.x * .05, vy: -40 - Math.random() * 50, age: 0, life: .8 + Math.random() * .6, s: 1 + Math.random() });
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age += dt;
      if (p.age > p.life) { parts.splice(i, 1); continue; }
      const k = p.age / p.life;
      if (p.kind === 'spark' || p.kind === 'ember') {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy = p.vy * 0.96 + (p.kind === 'spark' ? 30 : -10) * dt;
        fx.fillStyle = p.col === '#b8322a' ? `rgba(230,90,60,${1 - k})` : `rgba(255,${p.kind === 'ember' ? 170 : 210},${p.kind === 'ember' ? 90 : 130},${(1 - k).toFixed(3)})`;
        fx.beginPath(); fx.arc(p.x, p.y, p.s * (1 - k * .5), 0, 7); fx.fill();
      } else if (p.kind === 'glint') {
        const a = Math.sin(k * Math.PI), s = p.s * a;
        fx.strokeStyle = `rgba(255,226,160,${(a * .9).toFixed(3)})`; fx.lineWidth = 1.3;
        fx.beginPath(); fx.moveTo(p.x - s, p.y); fx.lineTo(p.x + s, p.y); fx.moveTo(p.x, p.y - s); fx.lineTo(p.x, p.y + s); fx.stroke();
        fx.fillStyle = `rgba(255,240,200,${a.toFixed(3)})`; fx.beginPath(); fx.arc(p.x, p.y, 1.4, 0, 7); fx.fill();
      } else if (p.kind === 'ring') {
        const e = 1 - Math.pow(1 - k, 3);
        fx.strokeStyle = p.col === '#b8322a' ? `rgba(220,70,50,${(1 - k) * .8})` : `rgba(230,190,110,${((1 - k) * .8).toFixed(3)})`;
        fx.lineWidth = 3 * (1 - k) + .5;
        fx.beginPath(); fx.arc(p.x, p.y, 20 + e * 120, 0, 7); fx.stroke();
      }
    }
    // 墨晕与烟：正常混合
    fx.globalCompositeOperation = 'source-over';
    for (const p of parts) {
      const k = p.age / p.life;
      if (p.kind === 'ink') {
        const e = 1 - Math.pow(1 - k, 2);
        fx.strokeStyle = `rgba(10,8,7,${((1 - k) * .55).toFixed(3)})`; fx.lineWidth = 6 * (1 - k) + 1;
        fx.beginPath(); fx.arc(p.x, p.y, 6 + e * 26, 0, 7); fx.stroke();
      } else if (p.kind === 'smoke') {
        p.x += p.vx * dt + Math.sin(p.age * 4 + p.s) * 12 * dt; p.y += p.vy * dt; p.vy *= 0.98;
        const r = p.s * (1 + k * 3);
        fx.fillStyle = `rgba(170,160,150,${((1 - k) * .42).toFixed(3)})`;
        fx.beginPath(); fx.arc(p.x, p.y, r, 0, 7); fx.fill();
      } else if (p.kind === 'wick') {
        const a = (1 - k) * (0.7 + 0.3 * Math.sin(p.age * 30));
        const g = fx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 10);
        g.addColorStop(0, `rgba(255,140,60,${a.toFixed(3)})`); g.addColorStop(1, 'rgba(255,90,40,0)');
        fx.fillStyle = g; fx.beginPath(); fx.arc(p.x, p.y, 10, 0, 7); fx.fill();
      }
    }
  }

  // ---------- 眼睛（腋下之目） ----------
  function buildEyes(it) {
    const w = it.w, h = it.h;
    const ew = Math.min(w * 0.42, h * 1.3), eh = ew * 0.44;
    it.eyeDefs = [
      { cx: it.x + w * 0.24, cy: it.y + h * 0.34, rot: 16 },
      { cx: it.x + w * 0.77, cy: it.y + h * 0.68, rot: -13 },
    ];
    // 灯下才看得见的皮褶（在被遮罩的亮层里）
    const lsv = document.createElementNS(SVGNS, 'svg');
    lsv.setAttribute('class', 'mini-lamp-objsvg'); lsv.setAttribute('viewBox', '0 0 1600 900');
    lsv.setAttribute('width', 1600); lsv.setAttribute('height', 900);
    itemsEl.appendChild(lsv);
    it.eyeLit = lsv;
    lsv.innerHTML = `<defs><filter id="lmpSoft${uid}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter></defs>`;
    it.eyeDefs.forEach((E, i) => {
      const g = svgEl('g', { transform: `translate(${E.cx} ${E.cy}) rotate(${E.rot})` }, lsv);
      const s = ew / 70, sg = i ? -1 : 1;
      // 暗处一团更深的皮肉，眼上下各一道褶，几笔短毛（不画轮廓，免得像面具）
      svgEl('ellipse', { rx: 62 * s, ry: 34 * s, fill: '#0e1a17', opacity: .75, filter: `url(#lmpSoft${uid})` }, g);
      svgEl('path', { d: `M${-46 * s} ${-10 * s} C${-24 * s} ${-34 * s} ${22 * s} ${-36 * s} ${52 * s} ${-12 * s}`, fill: 'none', stroke: '#2e5a4e', 'stroke-width': 3.2, 'stroke-linecap': 'round', opacity: .85 }, g);
      svgEl('path', { d: `M${-38 * s} ${-20 * s} C${-14 * s} ${-40 * s} ${18 * s} ${-42 * s} ${40 * s} ${-26 * s}`, fill: 'none', stroke: '#5fa08a', 'stroke-width': 1.4, 'stroke-linecap': 'round', opacity: .45 }, g);
      svgEl('path', { d: `M${-34 * s} ${16 * s} C${-14 * s} ${28 * s} ${12 * s} ${28 * s} ${32 * s} ${16 * s}`, fill: 'none', stroke: '#2e5a4e', 'stroke-width': 2.4, 'stroke-linecap': 'round', opacity: .8 }, g);
      let fur = '';
      for (let k = 0; k < 7; k++) {
        const a = Math.PI * (0.15 + k * 0.12) * sg, rx = 58 * s, ry = 30 * s;
        const x1 = Math.cos(a + Math.PI) * rx, y1 = Math.sin(a + Math.PI) * ry * 1.1 + 6 * s;
        fur += `M${x1.toFixed(1)} ${y1.toFixed(1)} l${(Math.cos(a + Math.PI) * 9 * s).toFixed(1)} ${(Math.sin(a + Math.PI) * 7 * s + 3).toFixed(1)} `;
      }
      svgEl('path', { d: fur, fill: 'none', stroke: '#5fa08a', 'stroke-width': 1.2, 'stroke-linecap': 'round', opacity: .35 }, g);
    });
    // 眼本身：在黑暗之上，睁开后黑里也看得见
    it.eyeEls = it.eyeDefs.map((E, i) => {
      const g = svgEl('g', { transform: `translate(${E.cx} ${E.cy}) rotate(${E.rot})`, opacity: 0 }, eyesG);
      const glowE = svgEl('ellipse', { rx: ew * 1.05, ry: eh * 1.9, fill: `url(#lmpEyeGlow${uid})`, opacity: 0 }, g);
      const hw = ew / 2, hh = eh / 2;
      // 外眼角往外挑一笔（同 paoxiao 的画法）
      const al = `M${-hw} 0 C${-hw * .55} ${-hh * 1.55} ${hw * .5} ${-hh * 1.6} ${hw} ${-hh * .1} C${hw * .45} ${hh * 1.35} ${-hw * .5} ${hh * 1.35} ${-hw} 0Z`;
      const cid = `lmpClip${uid}_${it.id}_${i}`;
      const cp = svgEl('clipPath', { id: cid }, g);
      const cpath = svgEl('path', { d: al }, cp);
      const body = svgEl('g', { 'clip-path': `url(#${cid})` }, g);
      svgEl('path', { d: al, fill: '#e8d6a2' }, body);
      const iris = svgEl('g', {}, body);
      svgEl('circle', { r: eh * 0.62, fill: `url(#lmpIris${uid})`, stroke: '#1a1414', 'stroke-width': 1.6 }, iris);
      svgEl('circle', { r: eh * 0.62, fill: 'none', stroke: '#8c6a34', 'stroke-width': 0.8, 'stroke-dasharray': '2 3', transform: 'scale(.72)' }, iris);
      const pupil = svgEl('ellipse', { rx: eh * 0.13, ry: eh * 0.5, fill: '#0d0b0a' }, iris);
      svgEl('circle', { cx: -eh * 0.22, cy: -eh * 0.28, r: Math.max(1.4, eh * 0.09), fill: '#fff6dd' }, iris);
      svgEl('path', { d: al, fill: `url(#lmpLid${uid})` }, body);
      const lid = svgEl('path', { d: al, fill: 'none', stroke: '#0d0b0a', 'stroke-width': 2.8, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }, g);
      const tail = svgEl('path', { d: `M${hw - 2} ${-hh * .1} L${hw + 12} ${-hh * .55} L${hw + 4} ${hh * .25}Z`, fill: '#0d0b0a' }, g);
      return { g, glowE, cpath, iris, pupil, lid, tail, ew, eh };
    });
  }

  function wake(it) {
    it.wakeT = now;
    root.classList.remove('shake'); void root.offsetWidth; root.classList.add('shake');
    later(() => root.classList.remove('shake'), 700);
    try { A.gong(true); } catch (e) { /* */ }
    if (cry) cry.hush();                // 哭声戛然而止
    const E = it.eyeDefs;
    E.forEach(e => burst(e.cx, e.cy, '#b8322a'));
  }

  function updateEyes(it, dt, L) {
    if (!it.eyeEls) return;
    const p = it.prog;
    let want;
    if (!it.avail) want = 0;
    else if (it.revealed || it.found) {
      const k = Math.min(1, (now - (it.wakeT || -9)) / 0.28);
      want = 1 + 0.12 * Math.sin(k * Math.PI);          // 猛地睁开，略过头
    } else want = p < 0.12 ? 0 : 0.42 * Math.pow((p - 0.12) / 0.88, 1.3);
    it.open += (want - it.open) * (1 - Math.exp(-dt * (it.revealed ? 22 : 6)));
    // 偶尔眨一下（睁开以后）
    let blink = 1;
    if (it.revealed) { const c = (now - (it.wakeT || 0)) % 4.6; if (c > 4.35) blink = Math.abs(c - 4.475) / 0.125; }
    const op = Math.max(0, it.open * blink);
    const seen = it.revealed ? 1 : Math.min(1, p * 3) * (L ? 1 : .6);
    const dx = pos.x - it.x - it.w / 2, dy = pos.y - it.y - it.h / 2, dd = Math.hypot(dx, dy) || 1;
    it.iris.x += (dx / dd * Math.min(1, dd / 300) - it.iris.x) * Math.min(1, dt * 4);
    it.iris.y += (dy / dd * Math.min(1, dd / 300) - it.iris.y) * Math.min(1, dt * 4);
    it.eyeEls.forEach((e, i) => {
      const sc = `scale(1 ${Math.max(0.02, op).toFixed(3)})`;
      e.cpath.setAttribute('transform', sc);
      e.lid.setAttribute('transform', sc);
      e.g.setAttribute('opacity', (seen * Math.min(1, op * 6)).toFixed(3));
      e.glowE.setAttribute('opacity', (op * (it.revealed ? .95 : .5) * (0.85 + 0.15 * Math.sin(now * 3 + i))).toFixed(3));
      // 竖瞳：睁开时一下收紧
      const pr = it.revealed ? 0.09 + 0.03 * Math.sin(now * 1.7 + i) : 0.16;
      e.pupil.setAttribute('rx', (e.eh * pr).toFixed(2));
      const rad = -it.eyeDefs[i].rot * Math.PI / 180, ix = it.iris.x * Math.cos(rad) - it.iris.y * Math.sin(rad), iy = it.iris.x * Math.sin(rad) + it.iris.y * Math.cos(rad);
      e.iris.setAttribute('transform', `translate(${(ix * e.ew * 0.2).toFixed(2)} ${(iy * e.eh * 0.18).toFixed(2)})`);
    });
  }

  // ---------- 合成声音 ----------
  function chime() {
    const ctx = A.ctx; if (!ctx) return;
    const t = ctx.currentTime;
    [1760, 2637].forEach((fq, i) => {
      const os = ctx.createOscillator(); os.type = 'sine'; os.frequency.value = fq;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(i ? 0.018 : 0.035, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      os.connect(g); g.connect(A.out); os.start(t); os.stop(t + 1);
    });
  }
  function sputter() {
    const ctx = A.ctx; if (!ctx) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = A.noise(0.06);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400 + Math.random() * 1500; f.Q.value = 1.2;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(f); f.connect(g); g.connect(A.out); n.start(t);
  }
  function puffSound() {
    const ctx = A.ctx; if (!ctx) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = A.noise(0.5);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1600, t); f.frequency.exponentialRampToValueAtTime(200, t + 0.35);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    n.connect(f); f.connect(g); g.connect(A.out); n.start(t);
    const os = ctx.createOscillator(); os.type = 'sine'; os.frequency.setValueAtTime(140, t); os.frequency.exponentialRampToValueAtTime(45, t + 0.3);
    const og = ctx.createGain(); og.gain.setValueAtTime(0.3, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    os.connect(og); og.connect(A.out); os.start(t); os.stop(t + 0.4);
  }
  function stareHum(p) {
    const ctx = A.ctx; if (!ctx) return;
    if (!hum && p > 0.01) {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(A.out);
      const os = ctx.createOscillator(); os.type = 'sine'; os.frequency.value = 58;
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 87.5;
      const g2 = ctx.createGain(); g2.gain.value = 0.35;
      os.connect(g); o2.connect(g2); g2.connect(g); os.start(); o2.start();
      hum = { g, o: os, o2 };
    }
    if (!hum) return;
    const t = ctx.currentTime;
    hum.g.gain.setTargetAtTime(paused ? 0 : p * 0.16, t, 0.12);
    hum.o.frequency.setTargetAtTime(52 + p * 30, t, 0.1);
    hum.o2.frequency.setTargetAtTime(79 + p * 47, t, 0.1);
  }

  // 可循环的夜啼：两只失谐锯齿波 + 颤音，一抽一抽；音量 / 清晰度 / 声像随灯的位置变化
  function makeCry(src) {
    const ctx = A.ctx;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const vol = ctx.createGain(); vol.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.7;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 2.4;
    const env = ctx.createGain(); env.gain.value = 0.0001;
    bp.connect(env); env.connect(lp); lp.connect(vol);
    if (pan) { vol.connect(pan); pan.connect(A.out); } else vol.connect(A.out);
    const nodes = [];
    const oscs = [0, 9].map(det => {
      const os = ctx.createOscillator(); os.type = 'sawtooth'; os.detune.value = det; os.frequency.value = 500;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 6.3 + det * 0.03;
      const lg = ctx.createGain(); lg.gain.value = 24;
      lfo.connect(lg); lg.connect(os.frequency); os.connect(bp);
      os.start(); lfo.start(); nodes.push(os, lfo);
      return os;
    });
    // 一点气声
    const nz = ctx.createBufferSource(); nz.buffer = A.noise(2); nz.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1700; nf.Q.value = 1.5;
    const ng = ctx.createGain(); ng.gain.value = 0.25;
    nz.connect(nf); nf.connect(ng); ng.connect(env); nz.start(); nodes.push(nz);

    let next = ctx.currentTime + 0.3, n = 0, duck = 1, hushed = false;
    function sob(t, dur, peak) {
      oscs.forEach(os => {
        os.frequency.setValueAtTime(500, t);
        os.frequency.linearRampToValueAtTime(peak, t + dur * 0.3);
        os.frequency.linearRampToValueAtTime(420, t + dur * 0.92);
      });
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(0.13, t + Math.min(0.2, dur * 0.2));
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    }
    const timer = setInterval(() => {
      if (hushed) return;
      while (next < ctx.currentTime + 0.5) {
        n++;
        const hic = n % 4 === 3;
        const dur = hic ? 0.38 + Math.random() * 0.1 : 0.95 + Math.random() * 0.3;
        sob(next, dur, hic ? 680 : 720 + Math.random() * 90);
        next += dur + (n % 4 === 0 ? 1.1 + Math.random() * 1.2 : 0.12 + Math.random() * 0.15);
      }
    }, 100);
    return {
      update(x, y) {
        const d = Math.hypot(x - src.x, y - src.y), c = Math.max(0, 1 - d / 1150), t = ctx.currentTime;
        vol.gain.setTargetAtTime(hushed ? 0 : (0.18 + 1.25 * c * c) * duck, t, 0.12);
        lp.frequency.setTargetAtTime(380 + 5200 * c * c, t, 0.12);
        if (pan) pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, (src.x - x) / 650)) * 0.9, t, 0.12);
      },
      duck(v) { duck = v; },
      hush() { hushed = true; vol.gain.cancelScheduledValues(ctx.currentTime); vol.gain.setTargetAtTime(0, ctx.currentTime, 0.03); },
      stop() {
        clearInterval(timer);
        const t = ctx.currentTime;
        vol.gain.cancelScheduledValues(t); vol.gain.setTargetAtTime(0, t, 0.05);
        nodes.forEach(nd => { try { nd.stop(t + 0.3); } catch (e) { /* */ } });
        setTimeout(() => { try { (pan || vol).disconnect(); } catch (e) { /* */ } }, 500);
      },
    };
  }

  return new Promise(res => {
    resolveFn = res;
    raf = requestAnimationFrame(t => { last = t; t0 = t; frame(t); });
  });
};

// 小油灯：陶豆 + 火苗（火苗中心在 (36,30)）
BZ.Mini.lamp.svg = function (uid) {
  return `<svg class="mini-lamp-svg" viewBox="0 0 72 110" width="72" height="110">
  <defs>
    <radialGradient id="lmpHalo${uid}"><stop offset="0" stop-color="#ffe6b0" stop-opacity=".9"/><stop offset=".35" stop-color="#f0a050" stop-opacity=".35"/><stop offset="1" stop-color="#e8857a" stop-opacity="0"/></radialGradient>
    <linearGradient id="lmpFl${uid}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#b8322a"/><stop offset=".22" stop-color="#e0773a"/><stop offset=".6" stop-color="#f0b456"/><stop offset="1" stop-color="#f8dc9a"/></linearGradient>
    <linearGradient id="lmpBowl${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9825a"/><stop offset="1" stop-color="#6e4630"/></linearGradient>
  </defs>
  <g class="mini-lamp-flame">
    <circle cx="36" cy="28" r="24" fill="url(#lmpHalo${uid})"/>
    <path d="M36 4 C40 14 47 22 46 32 C45 40 40 44 36 44 C31 44 26 40 26 33 C26 25 33 19 36 4Z" fill="url(#lmpFl${uid})" stroke="#1a1414" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M36 18 C38 24 41 29 40 35 C39 39 37 41 36 41 C34 41 32 39 32 35 C32 30 35 26 36 18Z" fill="#fff6e0"/>
    <ellipse cx="36" cy="42" rx="3" ry="2.2" fill="#2f6f7e" opacity=".8"/>
  </g>
  <path d="M36 44 L36 49" stroke="#1a1414" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M6 50 C8 64 22 70 36 70 C50 70 64 64 66 50Z" fill="url(#lmpBowl${uid})" stroke="#1a1414" stroke-width="2" stroke-linejoin="round"/>
  <path d="M12 58 C22 64 50 64 60 58" fill="none" stroke="#b8322a" stroke-width="2.2"/>
  <path d="M20 62 c2-3 6-3 6 0 c0 2-3 2-3 0 M46 62 c2-3 6-3 6 0 c0 2-3 2-3 0" fill="none" stroke="#efe3cc" stroke-width="1" opacity=".7"/>
  <ellipse cx="36" cy="50" rx="30" ry="5" fill="#2a1d16" stroke="#1a1414" stroke-width="2"/>
  <ellipse cx="36" cy="50" rx="24" ry="3" fill="#5c3a1c"/>
  <path d="M14 49 C22 47 30 46.5 36 46.5" fill="none" stroke="#e9c27a" stroke-width="1.2" opacity=".8"/>
  <path d="M31 70 L32 90 L40 90 L41 70Z" fill="#8a5a3b" stroke="#1a1414" stroke-width="2" stroke-linejoin="round"/>
  <path d="M32.5 78 L39.5 78 M32.8 83 L39.2 83" stroke="#2a1d16" stroke-width="1.4"/>
  <path d="M18 104 C20 94 28 90 36 90 C44 90 52 94 54 104Z" fill="url(#lmpBowl${uid})" stroke="#1a1414" stroke-width="2" stroke-linejoin="round"/>
  <path d="M24 99 C30 96 42 96 48 99" fill="none" stroke="#2a1d16" stroke-width="1.4"/>
  </svg>`;
};

// 铜矿口演示配置
BZ.Mini.lamp.demo = () => ({
  bg: 'scenes/mine.svg', title: '烛照铜穴', sub: '移动油灯，循着哭声照见可疑之物，点选察看',
  radius: 170, darkness: 0.93, oil: 40, sound: { x: 790, y: 500 },
  items: [
    { id: 'bones', rect: [370, 740, 260, 140], label: '一堆碎骨', obj: 'objects/bones.svg', need: true },
    { id: 'face', rect: [1060, 120, 460, 480], label: '石壁上的巨脸', need: true },
    { id: 'mouth', rect: [600, 300, 380, 420], label: '漆黑的洞口', need: true },
    { id: 'eyes', rect: [700, 380, 180, 90], label: '黑暗中的眼', stare: 1.5, after: ['bones', 'face', 'mouth'], auto: true, need: true },
  ],
  onFind: async () => {},
  exitLabel: '离开', flicker: true,
});
