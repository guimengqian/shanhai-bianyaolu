/* 子时起卦 · 揲蓍
 * BZ.Mini.yarrow(opts) → Promise<{ bits:[初爻, 二爻, 三爻] }>（1 阳 0 阴，自下而上）
 * opts.forced：如 '101'，强制第 i 爻的结果（暗中调整分堆，玩家看不出）
 * 每爻：分二（竖着划开蓍草）→ 挂一（自动）→ 揲四（点蓍草堆，四根一组拨开）→ 成爻（余数合五为阳、合九为阴，笔画上卦位）
 */
(function () {
  const U = BZ.MiniUtil;
  const N = 49;
  const MAT = { x0: 160, x1: 1210, y0: 222, y1: 808 };
  const SY = 528, SLEN = 372;              // 蓍草中心 y、长度
  const BUNDLE_C = 690, BUNDLE_W = 410;    // 未分时的一束
  const LEFT_C = 528, RIGHT_C = 858;       // 分开后两堆的中心
  const HANG = { x: 690, y: 278 };         // 挂一、归奇处
  const PANEL = { x: 1250, y: 140, w: 270, h: 690 };
  const YAO_Y = [548, 362, 176];           // 卦位画布内三爻的 y（自下而上）
  const NUM = ['', '一', '二', '三', '四'];
  const YAO_NAME = ['初爻', '二爻', '三爻'];

  const ease = {
    out: t => 1 - Math.pow(1 - t, 3),
    inOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    back: t => { const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;

  function tableSVG() {
    let slats = '';
    for (let y = MAT.y0 + 10, i = 0; y < MAT.y1 - 8; y += 9, i++) {
      slats += `<line x1="${MAT.x0 + 6}" y1="${y}" x2="${MAT.x1 - 6}" y2="${y}" stroke="${i % 2 ? '#8a5a3b' : '#b9825a'}" stroke-width="${i % 2 ? 1 : .7}" opacity="${i % 2 ? .28 : .16}"/>`;
    }
    let ties = '';
    for (let x = MAT.x0 + 90; x < MAT.x1 - 40; x += 130) {
      ties += `<line x1="${x}" y1="${MAT.y0 + 8}" x2="${x}" y2="${MAT.y1 - 8}" stroke="#1a1414" stroke-width="2" opacity=".35" stroke-dasharray="5 13"/>`;
    }
    const cloud = `<path d="M0 40 C22 40 32 31 50 30 C54 13 80 5 96 18 C106 1 136 1 146 20 C162 13 180 22 179 34 C194 34 206 37 222 40 C200 46 160 48 120 48 C80 48 40 46 0 40Z"/>
      <path fill="none" d="M96 18 C92 31 109 35 113 26 C115 20 107 17 104 23"/><path fill="none" d="M146 20 C141 32 159 36 161 28 C162 23 155 21 153 26"/>`;
    return `<svg class="mini-yarrow-table" width="1600" height="900" viewBox="0 0 1600 900">
      <defs>
        <linearGradient id="myWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0b0a"/><stop offset="1" stop-color="#1a1414"/></linearGradient>
        <linearGradient id="myLac" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1d16"/><stop offset=".5" stop-color="#20160f"/><stop offset="1" stop-color="#140e0b"/></linearGradient>
        <linearGradient id="myMat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3424"/><stop offset=".5" stop-color="#3d2b1e"/><stop offset="1" stop-color="#2e2017"/></linearGradient>
        <radialGradient id="myLamp"><stop offset="0" stop-color="#c9a45c" stop-opacity=".5"/><stop offset=".35" stop-color="#c9a45c" stop-opacity=".16"/><stop offset="1" stop-color="#c9a45c" stop-opacity="0"/></radialGradient>
        <radialGradient id="myVig" cx=".45" cy=".5" r=".75"><stop offset=".55" stop-color="#0d0b0a" stop-opacity="0"/><stop offset="1" stop-color="#0d0b0a" stop-opacity=".8"/></radialGradient>
        <g id="myCloud">${cloud}</g>
      </defs>
      <rect width="1600" height="900" fill="url(#myWall)"/>
      <rect x="0" y="118" width="1600" height="782" fill="url(#myLac)"/>
      <rect x="0" y="118" width="1600" height="10" fill="#5a1a15"/>
      <line x1="0" y1="128" x2="1600" y2="128" stroke="#b8322a" stroke-width="1.2" opacity=".7"/>
      <line x1="0" y1="136" x2="1600" y2="136" stroke="#8a5a3b" stroke-width=".8" opacity=".5"/>
      <g fill="none" stroke="#8a5a3b" stroke-linecap="round" stroke-linejoin="round" opacity=".22" stroke-width="1.4">
        <use href="#myCloud" transform="translate(30 820) scale(1.3)"/>
        <use href="#myCloud" transform="translate(1590 160) scale(-1 1)"/>
        <use href="#myCloud" transform="translate(500 836) scale(.9)"/>
      </g>
      <circle cx="96" cy="250" r="360" fill="url(#myLamp)" class="mini-yarrow-lampglow"/>
      <rect x="${MAT.x0 + 8}" y="${MAT.y0 + 12}" width="${MAT.x1 - MAT.x0}" height="${MAT.y1 - MAT.y0}" rx="6" fill="#0d0b0a" opacity=".5"/>
      <rect x="${MAT.x0}" y="${MAT.y0}" width="${MAT.x1 - MAT.x0}" height="${MAT.y1 - MAT.y0}" rx="5" fill="url(#myMat)" stroke="#1a1414" stroke-width="2"/>
      ${slats}${ties}
      <rect x="${MAT.x0}" y="${MAT.y0}" width="${MAT.x1 - MAT.x0}" height="12" rx="5" fill="#2a1d16" stroke="#b9825a" stroke-width=".8" opacity=".9"/>
      <rect x="${MAT.x0}" y="${MAT.y1 - 12}" width="${MAT.x1 - MAT.x0}" height="12" rx="5" fill="#2a1d16" stroke="#b9825a" stroke-width=".8" opacity=".9"/>
      <g stroke="#1a1414" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
        <ellipse cx="96" cy="356" rx="46" ry="11" fill="#0d0b0a" opacity=".6" stroke="none"/>
        <path d="M66 352 Q96 336 126 352 Q96 362 66 352Z" fill="#8a5a3b"/>
        <path d="M88 346 L84 300 L108 300 L104 346Z" fill="#b9825a"/>
        <path d="M84 312 H108 M86 326 H106" stroke="#8a5a3b" stroke-width="1"/>
        <path d="M58 294 Q96 318 134 294 Q96 284 58 294Z" fill="#8a5a3b"/>
        <path d="M66 292 Q96 302 126 292" fill="none" stroke="#2a1d16"/>
        <path d="M96 292 L100 280" stroke="#2a1d16" stroke-width="2"/>
        <g class="mini-yarrow-flame"><path d="M100 282 C88 270 96 252 102 240 C106 254 114 268 100 282Z" fill="#c9a45c" stroke="#8a5a3b" stroke-width="1"/>
        <path d="M100 279 C95 271 99 262 101 256 C104 264 106 272 100 279Z" fill="#efe3cc" stroke="none"/></g>
      </g>
      <rect width="1600" height="900" fill="url(#myVig)" pointer-events="none"/>
    </svg>`;
  }

  function panelSVG() {
    const { w, h } = PANEL;
    let marks = '';
    YAO_Y.forEach((y, i) => {
      marks += `<line x1="50" y1="${y}" x2="${w - 40}" y2="${y}" stroke="#8a5a3b" stroke-width="1" stroke-dasharray="3 8" opacity=".45"/>
        <text x="34" y="${y + 6}" text-anchor="middle" font-size="16" fill="#8a5a3b" font-family="var(--kai)" opacity=".8">${['初', '二', '三'][i]}</text>`;
    });
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="mini-yarrow-panelsvg">
      <rect x="6" y="18" width="${w - 12}" height="${h - 36}" fill="#2a1d16" stroke="#1a1414" stroke-width="2"/>
      <rect x="16" y="30" width="${w - 32}" height="${h - 60}" fill="#e4d3b4"/>
      <rect x="16" y="30" width="${w - 32}" height="${h - 60}" fill="none" stroke="#8a5a3b" stroke-width="1"/>
      <rect x="22" y="36" width="${w - 44}" height="${h - 72}" fill="none" stroke="#b9825a" stroke-width=".8" opacity=".6"/>
      <rect x="0" y="6" width="${w}" height="16" rx="7" fill="#2a1d16" stroke="#1a1414" stroke-width="1.6"/>
      <rect x="0" y="${h - 22}" width="${w}" height="16" rx="7" fill="#2a1d16" stroke="#1a1414" stroke-width="1.6"/>
      <circle cx="0" cy="14" r="8" fill="#8a5a3b" stroke="#1a1414"/><circle cx="${w}" cy="14" r="8" fill="#8a5a3b" stroke="#1a1414"/>
      <circle cx="0" cy="${h - 14}" r="8" fill="#8a5a3b" stroke="#1a1414"/><circle cx="${w}" cy="${h - 14}" r="8" fill="#8a5a3b" stroke="#1a1414"/>
      ${marks}
    </svg>`;
  }

  // ───── 声音（短促的一次性节点，结束时一并停掉） ─────
  function makeSfx() {
    const live = new Set();
    const track = n => { live.add(n); n.onended = () => live.delete(n); return n; };
    function ctx() { BZ.Audio.ensure(); return BZ.Audio.ctx; }
    // 草茎相碰的轻响
    function tick(vol, when) {
      const c = ctx(); if (!c) return;
      const t = c.currentTime + (when || 0);
      const n = track(c.createBufferSource()); n.buffer = BZ.Audio.noise(0.05);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rnd(2600, 4200); f.Q.value = 5;
      const g = c.createGain(); g.gain.setValueAtTime((vol || 0.12), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      n.connect(f); f.connect(g); g.connect(BZ.Audio.out); n.start(t);
    }
    // 四根一揲：比梆子更轻的木响
    function knock(pitch) {
      const c = ctx(); if (!c) return;
      const t = c.currentTime;
      const o = track(c.createOscillator()); o.type = 'triangle';
      const f0 = 760 * (pitch || 1);
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.6, t + 0.07);
      const g = c.createGain(); g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(g); g.connect(BZ.Audio.out); o.start(t); o.stop(t + 0.12);
      tick(0.08);
    }
    // 余数亮起：一声细铃
    function bell(hi) {
      const c = ctx(); if (!c) return;
      const t = c.currentTime;
      [1, 2.76].forEach((r, i) => {
        const o = track(c.createOscillator()); o.type = 'sine'; o.frequency.value = (hi ? 1180 : 880) * r;
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(i ? 0.03 : 0.09, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        o.connect(g); g.connect(BZ.Audio.out); o.start(t); o.stop(t + 0.95);
      });
    }
    function stopAll() { live.forEach(n => { try { n.stop(); } catch (_) { /* 已停 */ } }); live.clear(); }
    return { tick, knock, bell, stopAll };
  }

  BZ.Mini.yarrow = function (opts) {
    opts = opts || {};
    const forced = typeof opts.forced === 'string' && /^[01]{3}$/.test(opts.forced) ? opts.forced.split('').map(Number) : null;

    return new Promise(resolve => {
      const root = U.root('mini-yarrow', `
        ${tableSVG()}
        <canvas class="mini-yarrow-cv" width="1600" height="900"></canvas>
        <div class="mini-yarrow-panel" style="left:${PANEL.x}px;top:${PANEL.y}px;width:${PANEL.w}px;height:${PANEL.h}px">
          ${panelSVG()}<canvas class="mini-yarrow-ink" width="${PANEL.w}" height="${PANEL.h}"></canvas><div class="mini-yarrow-gold"></div>
        </div>
        <div class="mini-yarrow-rem l"></div><div class="mini-yarrow-rem r"></div>
        <div class="mini-title">揲蓍 · 初爻</div>
        <div class="mini-sub">从上往下划一道，把蓍草分成两堆</div>`);
      const cv = root.querySelector('.mini-yarrow-cv'), g = cv.getContext('2d');
      const ink = root.querySelector('.mini-yarrow-ink'), ig = ink.getContext('2d');
      const panel = root.querySelector('.mini-yarrow-panel');
      const titleEl = root.querySelector('.mini-title'), subEl = root.querySelector('.mini-sub');
      const remL = root.querySelector('.mini-yarrow-rem.l'), remR = root.querySelector('.mini-yarrow-rem.r');
      const sfx = makeSfx();

      // ───── 蓍草 ─────
      const COLS = ['#d8c29a', '#c9a45c', '#b9825a', '#e4d3b4', '#c7a273', '#a9794f'];
      const stalks = [];
      for (let i = 0; i < N; i++) {
        stalks.push({
          x: 0, y: SY, r: 0, alpha: 1, glow: 0, push: 0, pushT: 0,
          len: SLEN + rnd(-22, 18), bend: rnd(-7, 7), w: rnd(3, 4.2), col: COLS[i % COLS.length],
          nodes: [rnd(0.2, 0.35), rnd(0.55, 0.75)], tw: null, z: 0,
        });
      }
      const bundlePos = i => {
        const k = i / (N - 1);
        return { x: BUNDLE_C - BUNDLE_W / 2 + k * BUNDLE_W + rnd(-2.5, 2.5), y: SY + rnd(-6, 6), r: rnd(-0.035, 0.035) };
      };
      stalks.forEach((s, i) => Object.assign(s, bundlePos(i)));

      function tween(s, to, dur, delay, ez) {
        const now = performance.now();
        s.tw = { from: { x: s.x, y: s.y, r: s.r, alpha: s.alpha, glow: s.glow }, to, t0: now + (delay || 0), dur: Math.max(1, dur), ez: ez || ease.out };
      }
      function stepTweens(now) {
        for (const s of stalks) {
          const tw = s.tw; if (!tw || now < tw.t0) continue;
          const k = Math.min(1, (now - tw.t0) / tw.dur), e = tw.ez(k);
          for (const key in tw.to) s[key] = lerp(tw.from[key], tw.to[key], e);
          if (k >= 1) s.tw = null;
        }
      }

      // ───── 状态 ─────
      let yao = 0, state = 'cut', finished = false;
      const bits = [];
      let left = [], right = [], hung = null;
      let trail = [], stroke = [], drawing = false, ptr = null;
      let hintTimer = 0;
      const speed = () => [1, 0.62, 0.5][yao] || 0.5;
      const W = ms => U.wait(ms * speed());

      function setHint(msg) {
        clearTimeout(hintTimer);
        hintTimer = setTimeout(() => !finished && U.tip(root, msg, 4000), 20000);
      }
      setHint('按住鼠标，从蓍草上方直直往下拉到下方');

      // ───── 交互：分二 ─────
      const inMat = p => p.x > MAT.x0 && p.x < MAT.x1 && p.y > MAT.y0 - 40 && p.y < MAT.y1 + 40;
      const bundleRange = () => { const xs = stalks.map(s => s.x); return [Math.min(...xs), Math.max(...xs)]; };
      const pileHit = (p, pile) => {
        if (!pile.length) return false;
        const xs = pile.map(s => s.x); return p.x > Math.min(...xs) - 26 && p.x < Math.max(...xs) + 26 && p.y > SY - SLEN / 2 - 20 && p.y < SY + SLEN / 2 + 20;
      };
      cv.addEventListener('pointerdown', e => {
        if (finished) return;
        const p = U.toStage(e);
        BZ.Audio.ensure();
        if (state === 'cut' && inMat(p)) {
          drawing = true; stroke = [{ x: p.x, y: p.y }]; trail = [{ x: p.x, y: p.y, t: performance.now() }]; ptr = p;
          try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 合成事件 */ }
          root.classList.add('grabbing');
        } else if (state === 'count' && (pileHit(p, left) || pileHit(p, right))) {
          count();
        }
      });
      cv.addEventListener('pointermove', e => {
        const p = U.toStage(e);
        if (!drawing) {
          let cur = 'default';
          if (state === 'cut' && inMat(p)) cur = 'grab';
          else if (state === 'count' && (pileHit(p, left) || pileHit(p, right))) cur = 'pointer';
          cv.style.cursor = cur;
          return;
        }
        ptr = p; stroke.push({ x: p.x, y: p.y }); trail.push({ x: p.x, y: p.y, t: performance.now() });
        const v = strokeInfo();
        if (v.dy >= 230 && v.ok) endStroke(e, true);
      });
      const up = e => { if (drawing) endStroke(e, false); };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);

      function strokeInfo() {
        const xs = stroke.map(p => p.x), ys = stroke.map(p => p.y);
        const dx = Math.max(...xs) - Math.min(...xs), dy = Math.max(...ys) - Math.min(...ys);
        const crosses = Math.min(...ys) < SY - 40 && Math.max(...ys) > SY + 40;
        const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
        return { dx, dy, mx, ok: dx < Math.max(70, dy * 0.55) && crosses };
      }
      function endStroke(e, early) {
        drawing = false; root.classList.remove('grabbing');
        try { cv.releasePointerCapture(e.pointerId); } catch (_) { /* 合成事件 */ }
        ptr = null;
        stalks.forEach(s => s.pushT = 0);
        if (stroke.length < 2) return;
        const v = strokeInfo();
        const [bx0, bx1] = bundleRange();
        if (v.dy < 120) return;                       // 太短，当作没划
        if (!v.ok) return fail(v.dx > v.dy * 0.55 ? '竖着划：从上往下，一气划开' : '要从蓍草上方一直划到下方');
        if (v.mx < bx0 + 14 || v.mx > bx1 - 14) return fail('要从蓍草中间划开');
        split(v.mx);
      }
      function fail(msg) {
        U.tip(root, msg);
        cv.classList.remove('shake'); void cv.offsetWidth; cv.classList.add('shake');
        sfx.tick(0.1);
      }

      // ───── 流程 ─────
      async function split(cutX) {
        state = 'busy'; clearTimeout(hintTimer); cv.style.cursor = 'default';
        BZ.Audio.brush();
        const order = stalks.slice().sort((a, b) => a.x - b.x);
        let L = order.filter(s => s.x < cutX).length;
        L = Math.max(6, Math.min(42, L));
        if (forced) {
          const want = forced[yao];
          if (want === 0 && L % 4 !== 0) {
            const lo = L - (L % 4), hi = lo + 4;
            L = (L - lo <= hi - L ? lo : hi);
            L = Math.max(8, Math.min(40, L));
          } else if (want === 1 && L % 4 === 0) {
            L += (cutX < BUNDLE_C ? 1 : -1);
          }
        }
        left = order.slice(0, L); right = order.slice(L);
        // 分开：两堆各自散开
        const lay = (pile, c, sp) => pile.forEach((s, i) => {
          const k = pile.length > 1 ? i / (pile.length - 1) : 0.5;
          const w = (pile.length - 1) * sp;
          tween(s, { x: c - w / 2 + k * w + rnd(-1.5, 1.5), y: SY + rnd(-8, 8), r: rnd(-0.05, 0.05) + (k - 0.5) * 0.04 }, 640 * speed() + rnd(0, 120), rnd(0, 80), ease.back);
        });
        lay(left, LEFT_C, Math.min(6.2, 250 / Math.max(1, left.length)));
        lay(right, RIGHT_C, Math.min(6.2, 250 / Math.max(1, right.length)));
        for (let i = 0; i < 7; i++) sfx.tick(rnd(0.05, 0.12), rnd(0.05, 0.45));
        subEl.textContent = '分而为二以象两';
        await W(820);
        if (finished) return;
        // 挂一：从右堆靠里的一根
        hung = right.shift();
        hung.z = 2;
        tween(hung, { x: HANG.x, y: HANG.y, r: Math.PI / 2 + 0.03, glow: 0.35 }, 620 * speed(), 0, ease.inOut);
        subEl.textContent = '挂一以象三';
        sfx.tick(0.14);
        await W(760);
        if (finished) return;
        sfx.tick(0.1);
        // 揲四：第一爻要玩家点；后面两爻点一下就自动连着数
        state = 'count';
        subEl.textContent = '点一下蓍草堆，四根一揲';
        root.classList.add('counting');
        setHint('直接点一下左边或右边那堆蓍草');
      }

      async function count() {
        state = 'busy'; clearTimeout(hintTimer); cv.style.cursor = 'default';
        root.classList.remove('counting');
        subEl.textContent = '揲之以四以象四时';
        const rl = await sweep(left, -1);
        if (finished) return;
        await W(240);
        const rr = await sweep(right, 1);
        if (finished) return;
        await W(420);
        const total = rl + rr + 1, bit = total === 5 ? 1 : 0;
        subEl.textContent = `左余${NUM[rl]} · 右余${NUM[rr]} · 挂一，合${total === 5 ? '五' : '九'} —— ${bit ? '阳' : '阴'}`;
        // 归奇于扐：余数与挂一并到一处
        const gather = [...left.slice(-rl), ...right.slice(0, rr)];
        gather.forEach((s, i) => { s.z = 2; tween(s, { x: HANG.x + rnd(-6, 6), y: HANG.y + 8 + i * 5, r: Math.PI / 2 + rnd(-0.05, 0.05), glow: 0.8 }, 560 * speed(), i * 40, ease.inOut); });
        remL.classList.remove('on'); remR.classList.remove('on');
        await W(700);
        if (finished) return;
        bits.push(bit);
        await drawYao(yao, bit);
        if (finished) return;
        await W(500);
        if (yao >= 2) return complete();
        // 收回成束，进下一爻
        yao++;
        const order = stalks.slice().sort((a, b) => a.x - b.x);
        order.forEach((s, i) => { s.z = 0; tween(s, Object.assign(bundlePos(i), { alpha: 1, glow: 0 }), 600 * speed(), i * 5, ease.inOut); });
        for (let i = 0; i < 5; i++) sfx.tick(rnd(0.04, 0.09), rnd(0.1, 0.5));
        left = []; right = []; hung = null;
        await W(760);
        if (finished) return;
        titleEl.textContent = '揲蓍 · ' + YAO_NAME[yao];
        subEl.textContent = '再划一道，分作两堆';
        state = 'cut';
        setHint('按住鼠标，从蓍草上方直直往下拉到下方');
      }

      // 四根一组拨到一旁，返回余数
      async function sweep(pile, dir) {
        const n = pile.length, r = n % 4 || 4, groups = (n - r) / 4;
        // 左堆从外侧（左）开始拨，右堆从外侧（右）开始拨
        const seq = dir < 0 ? pile.slice() : pile.slice().reverse();
        const base = dir < 0 ? 372 : 1006;
        const z = dir < 0 ? -1 : 1;
        for (let gi = 0; gi < groups; gi++) {
          const grp = seq.slice(gi * 4, gi * 4 + 4);
          const gx = base + z * gi * 19;
          grp.forEach((s, j) => tween(s, { x: gx + z * j * 3, y: SY + 14 + rnd(-3, 3), r: z * 0.07 + rnd(-0.015, 0.015), alpha: 0.5 }, 230 * speed(), j * 18, ease.out));
          setTimeout(() => !finished && sfx.knock(1 + gi * 0.015), 200 * speed());
          await W(250);
          if (finished) return r;
        }
        const rest = seq.slice(groups * 4);
        // 余数：聚拢、亮起
        const c = dir < 0 ? LEFT_C : RIGHT_C;
        rest.forEach((s, j) => tween(s, { x: c + (j - (rest.length - 1) / 2) * 12, y: SY - 6, r: (j - (rest.length - 1) / 2) * 0.05, glow: 1, alpha: 1 }, 380 * speed(), j * 30, ease.back));
        // 让余数排在数组尾（左）/头（右），方便取用
        if (dir < 0) { const others = pile.filter(s => !rest.includes(s)); pile.length = 0; pile.push(...others, ...rest); }
        else { const others = pile.filter(s => !rest.includes(s)); pile.length = 0; pile.push(...rest, ...others); }
        sfx.bell(dir > 0);
        const el = dir < 0 ? remL : remR;
        el.textContent = '余' + NUM[r];
        el.style.left = c + 'px';
        el.classList.add('on');
        await W(380);
        return r;
      }

      // ───── 卦位：毛笔一笔画爻（有飞白） ─────
      function drawYao(i, bit) {
        const y = YAO_Y[i], xL = 54, xR = PANEL.w - 40;
        const strokes = bit ? [[xL, xR]] : [[xL, (xL + xR) / 2 - 20], [(xL + xR) / 2 + 20, xR]];
        return new Promise(res => {
          let si = 0;
          const next = () => {
            if (finished) return res();
            if (si >= strokes.length) return res();
            const [a, b] = strokes[si++];
            BZ.Audio.brush();
            brushStroke(a, b, y, 25, (bit ? 480 : 300) * Math.max(0.7, speed())).then(() => setTimeout(next, 90));
          };
          next();
        });
      }
      function brushStroke(x0, x1, yc, thick, dur) {
        const B = 44, len = x1 - x0, STEP = 2;
        const segs = Math.ceil(len / STEP);
        const tilt = rnd(-3, -1);
        const bristles = [];
        for (let b = 0; b < B; b++) {
          const o = (b / (B - 1) - 0.5);           // -0.5..0.5 横向位置
          const edge = Math.abs(o) * 2;            // 0 中心 → 1 边缘
          const dry = rnd(0.55, 0.9) - edge * 0.25;  // 从这里开始枯
          const startInset = edge * edge * 10 + rnd(0, 3);
          const endInset = edge * edge * 16 + rnd(0, 6);
          const noise = new Float32Array(segs + 1);
          for (let k = 0; k <= segs; k++) noise[k] = Math.random();
          bristles.push({ o, dry, startInset, endInset, inkA: rnd(0.55, 0.95), noise });
        }
        const yAt = (u, o) => {
          const w = thick * (0.88 + 0.32 * Math.exp(-u * 7) + 0.08 * Math.sin(u * Math.PI) - 0.12 * Math.max(0, u - 0.85) / 0.15);
          return yc + tilt * u + Math.sin(u * Math.PI) * -1.5 + o * w + (u < 0.08 ? (0.08 - u) * 28 * (o + 0.5) * 0.4 : 0);
        };
        let drawn = 0;
        const t0 = performance.now();
        // 先洇一层淡墨
        return new Promise(res => {
          const tick = () => {
            if (finished) return res();
            const k = Math.min(1, (performance.now() - t0) / dur), e = ease.inOut(k);
            const upto = Math.floor(e * segs);
            ig.lineCap = 'round';
            for (let sIdx = drawn; sIdx < upto; sIdx++) {
              const u0 = sIdx / segs, u1 = (sIdx + 1) / segs;
              const xa = x0 + u0 * len, xb = x0 + u1 * len;
              // 洇墨底
              if (u0 < 0.9) { ig.fillStyle = 'rgba(26,20,20,.022)'; ig.beginPath(); ig.arc(xa, yAt(u0, 0), thick * 0.56, 0, Math.PI * 2); ig.fill(); }
              for (const br of bristles) {
                if (xa < x0 + br.startInset || xb > x1 - br.endInset) continue;
                let a = br.inkA;
                if (u0 > br.dry) {
                  const dryness = (u0 - br.dry) / (1 - br.dry);
                  if (br.noise[sIdx] < dryness * 0.9) continue;     // 飞白
                  a *= 1 - dryness * 0.5;
                }
                ig.strokeStyle = `rgba(26,20,20,${a.toFixed(3)})`;
                ig.lineWidth = 1.9;
                ig.beginPath(); ig.moveTo(xa, yAt(u0, br.o)); ig.lineTo(xb + 0.6, yAt(u1, br.o)); ig.stroke();
              }
            }
            drawn = upto;
            if (k < 1) requestAnimationFrame(tick); else res();
          };
          tick();
        });
      }

      async function complete() {
        state = 'done';
        subEl.textContent = '三爻已成';
        panel.classList.add('gold');
        BZ.Audio.gong(false);
        const order = stalks.slice().sort((a, b) => a.x - b.x);
        order.forEach((s, i) => tween(s, Object.assign(bundlePos(i), { alpha: 1, glow: 0.25 }), 700, i * 6, ease.inOut));
        await U.wait(1500);
        finish(bits.slice());
      }

      function finish(result) {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(raf); clearTimeout(hintTimer);
        sfx.stopAll();
        BZ.Mini._active = null;
        root.style.transition = 'opacity .4s'; root.style.opacity = '0';
        setTimeout(() => { root.remove(); resolve({ bits: result }); }, 400);
      }
      BZ.Mini._active = {
        name: 'yarrow',
        solve() {
          const out = bits.slice();
          for (let i = out.length; i < 3; i++) out.push(forced ? forced[i] : (Math.random() < 0.75 ? 1 : 0));
          finish(out);
        },
      };

      // ───── 画面循环 ─────
      let raf = 0;
      function frame(now) {
        stepTweens(now);
        // 划的时候，指下的草茎往两边让
        if (drawing && ptr) {
          for (const s of stalks) {
            const d = s.x - ptr.x;
            const inBand = ptr.y > SY - SLEN / 2 - 30 && ptr.y < SY + SLEN / 2 + 30;
            s.pushT = inBand ? Math.sign(d) * 16 * Math.exp(-Math.pow(d / 20, 2)) : 0;
          }
        }
        for (const s of stalks) s.push += (s.pushT - s.push) * 0.25;

        g.clearRect(0, 0, 1600, 900);
        const list = stalks.slice().sort((a, b) => a.z - b.z);
        // 影子
        for (const s of list) drawStalk(s, true);
        for (const s of list) drawStalk(s, false);
        // 刀痕
        if (trail.length) {
          const life = 380;
          trail = trail.filter(p => now - p.t < life);
          if (trail.length > 1) {
            g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
            g.shadowColor = 'rgba(239,227,204,.8)'; g.shadowBlur = 14;
            for (let i = 1; i < trail.length; i++) {
              const k = 1 - (now - trail[i].t) / life;
              g.strokeStyle = `rgba(239,227,204,${(0.85 * k).toFixed(3)})`;
              g.lineWidth = 1 + 5 * k;
              g.beginPath(); g.moveTo(trail[i - 1].x, trail[i - 1].y); g.lineTo(trail[i].x, trail[i].y); g.stroke();
            }
            g.restore();
          }
        }
        // 引导：分二时在束上方轻轻闪一道虚线
        if (state === 'cut' && !drawing) {
          const a = 0.18 + 0.14 * Math.sin(now / 380);
          g.save(); g.setLineDash([6, 12]); g.strokeStyle = `rgba(239,227,204,${a.toFixed(3)})`; g.lineWidth = 2;
          g.beginPath(); g.moveTo(BUNDLE_C + 20, SY - SLEN / 2 - 34); g.lineTo(BUNDLE_C + 20, SY + SLEN / 2 + 34); g.stroke();
          g.setLineDash([]);
          g.fillStyle = `rgba(239,227,204,${(a * 1.6).toFixed(3)})`;
          g.beginPath(); g.moveTo(BUNDLE_C + 12, SY + SLEN / 2 + 30); g.lineTo(BUNDLE_C + 28, SY + SLEN / 2 + 30); g.lineTo(BUNDLE_C + 20, SY + SLEN / 2 + 44); g.fill();
          g.restore();
        }
        if (state === 'count') {
          const a = 0.25 + 0.2 * Math.sin(now / 300);
          [left, right].forEach(p => {
            if (!p.length) return;
            const xs = p.map(s => s.x), x0 = Math.min(...xs) - 18, x1 = Math.max(...xs) + 18;
            g.save(); g.strokeStyle = `rgba(201,164,92,${a.toFixed(3)})`; g.lineWidth = 2; g.setLineDash([4, 10]);
            g.strokeRect(x0, SY - SLEN / 2 - 18, x1 - x0, SLEN + 36); g.restore();
          });
        }
        raf = requestAnimationFrame(frame);
      }
      function drawStalk(s, shadow) {
        g.save();
        g.translate(s.x + s.push + (shadow ? 4 : 0), s.y + (shadow ? 5 : 0));
        g.rotate(s.r);
        const h = s.len / 2;
        g.globalAlpha = shadow ? 0.35 * s.alpha : s.alpha;
        g.lineCap = 'round';
        const path = () => { g.beginPath(); g.moveTo(0, -h); g.quadraticCurveTo(s.bend, 0, 0, h); };
        if (shadow) {
          g.strokeStyle = '#0d0b0a'; g.lineWidth = s.w + 1; path(); g.stroke();
          g.restore(); return;
        }
        if (s.glow > 0.02) { g.shadowColor = `rgba(244,215,122,${(0.9 * s.glow).toFixed(3)})`; g.shadowBlur = 16 * s.glow; }
        g.strokeStyle = '#1a1414'; g.lineWidth = s.w + 1.8; path(); g.stroke();
        g.shadowBlur = 0;
        g.strokeStyle = s.glow > 0.5 ? '#f0d68e' : s.col; g.lineWidth = s.w; path(); g.stroke();
        // 草茎上的细高光
        g.strokeStyle = 'rgba(239,227,204,.35)'; g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(-s.w * 0.2, -h + 8); g.quadraticCurveTo(s.bend - s.w * 0.2, 0, -s.w * 0.2, h - 8); g.stroke();
        // 枯梢
        g.strokeStyle = '#8a5a3b'; g.lineWidth = s.w * 0.8;
        g.beginPath(); g.moveTo(0, -h); g.quadraticCurveTo(s.bend * 0.1, -h + 12, s.bend * 0.18, -h + 22); g.stroke();
        // 茎节
        g.strokeStyle = 'rgba(42,29,22,.85)'; g.lineWidth = 1.4;
        for (const n of s.nodes) {
          const y = -h + n * s.len, bx = s.bend * 2 * (n) * (1 - n) * 2;
          g.beginPath(); g.moveTo(bx - s.w * 0.7, y); g.lineTo(bx + s.w * 0.7, y); g.stroke();
        }
        g.restore();
      }
      raf = requestAnimationFrame(frame);
    });
  };
})();
