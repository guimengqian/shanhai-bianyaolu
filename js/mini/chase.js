/* 小游戏 · 村口涸池追光：点中在龟裂泥地上疾驰的庆忌
 * BZ.Mini.chase(opts) → Promise<{ caught:true, misses, time }>
 * 命中三次（判定半径 45px）它就停下现形；点空只有涟漪，不罚；久点不中会自己慢下来。
 */
(function () {
  const U = BZ.MiniUtil;
  const W = 1600, H = 900, HIT = 45, NEED = 3;
  const BOX = { x0: 110, x1: 1490, y0: 250, y1: 830 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

  // ── 背景：月下龟裂的老池底 ──
  function paintGround(c) {
    const x = c.getContext('2d');
    const sky = x.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0d0b0a'); sky.addColorStop(.25, '#15100d'); sky.addColorStop(1, '#0f0b09');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    // 透视网格上的泥块：v=0 远（上），v=1 近（下）
    const NU = 22, NV = 14, top = 150;
    const proj = (u, v) => {
      const vv = Math.max(0, v);
      const y = top + (H + 90 - top) * Math.pow(vv, 1.55);
      const w = W * (.75 + 1.25 * vv);
      return { x: W / 2 + (u - .5) * w, y };
    };
    const P = [];
    for (let j = 0; j <= NV; j++) {
      P[j] = [];
      for (let i = 0; i <= NU; i++) {
        const ju = (i > 0 && i < NU) ? rnd(-.36, .36) : 0, jv = (j > 0 && j < NV) ? rnd(-.3, .3) : 0;
        P[j][i] = proj((i + ju) / NU * 1.3 - .15, (j + jv) / NV);
      }
    }
    const plates = [];
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      const a = P[j][i], b = P[j][i + 1], cc = P[j + 1][i + 1], d = P[j + 1][i];
      const v = (j + .5) / NV;
      if (Math.random() < .3) {
        if (Math.random() < .5) { plates.push({ pts: [a, b, cc], v }, { pts: [a, cc, d], v }); }
        else { plates.push({ pts: [a, b, d], v }, { pts: [b, cc, d], v }); }
      } else if (Math.random() < .25) {
        // 一条斜裂把泥块劈成两半
        const m1 = { x: (a.x + b.x) / 2 + rnd(-8, 8), y: (a.y + b.y) / 2 }, m2 = { x: (d.x + cc.x) / 2 + rnd(-8, 8), y: (d.y + cc.y) / 2 };
        plates.push({ pts: [a, m1, m2, d], v }, { pts: [m1, b, cc, m2], v });
      } else plates.push({ pts: [a, b, cc, d], v });
    }
    // 裂缝底色
    x.fillStyle = '#0a0807'; x.fillRect(0, top - 10, W, H);
    for (const pl of plates) {
      const cx = pl.pts.reduce((s, p) => s + p.x, 0) / pl.pts.length, cy = pl.pts.reduce((s, p) => s + p.y, 0) / pl.pts.length;
      const gap = 1.1 + pl.v * 3.2;
      // 裂缝不是直的：每条边上加两个抖动的折点
      const raw = [];
      pl.pts.forEach((p0, k) => {
        const p1 = pl.pts[(k + 1) % pl.pts.length];
        const ex = p1.x - p0.x, ey = p1.y - p0.y, L = Math.hypot(ex, ey) || 1;
        raw.push(p0);
        [.34, .67].forEach(t => {
          const j = rnd(-1, 1) * L * .07;
          raw.push({ x: p0.x + ex * t - ey / L * j, y: p0.y + ey * t + ex / L * j });
        });
      });
      const pts = raw.map(p => {
        const dx = p.x - cx, dy = p.y - cy, L = Math.hypot(dx, dy) || 1;
        return { x: p.x - dx / L * gap, y: p.y - dy / L * gap * .8 };
      });
      // 泥块边缘略微翘起：用二次曲线让角变圆
      const path = () => {
        x.beginPath();
        pts.forEach((p, k) => k ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y));
        x.closePath();
      };
      const lit = .55 + pl.v * .45;
      const tint = rnd(-6, 9);
      const r = Math.round((60 + tint) * lit), g = Math.round((43 + tint * .75) * lit), b = Math.round((31 + tint * .5) * lit);
      path();
      const gr = x.createLinearGradient(cx + 30, cy - 30, cx - 30, cy + 30);
      gr.addColorStop(0, `rgb(${r + 14},${g + 12},${b + 12})`); gr.addColorStop(1, `rgb(${r - 6},${g - 5},${b - 4})`);
      x.fillStyle = gr; x.fill();
      x.lineJoin = 'round'; x.strokeStyle = 'rgba(26,20,20,.9)'; x.lineWidth = .7 + pl.v * .8; x.stroke();
      // 月光勾出的上沿
      x.save(); path(); x.clip();
      x.strokeStyle = `rgba(223,230,234,${.06 + pl.v * .08})`; x.lineWidth = 2 + pl.v * 2;
      x.beginPath(); x.moveTo(pts[0].x, pts[0].y + 2); x.lineTo(pts[1].x, pts[1].y + 2); x.lineTo(pts[2].x, pts[2].y + 2); x.lineTo(pts[3].x, pts[3].y + 2); x.stroke();
      // 细小的次级裂纹
      if (Math.random() < .55) {
        x.strokeStyle = 'rgba(13,11,10,.55)'; x.lineWidth = .7 + pl.v * .5;
        x.beginPath(); x.moveTo(cx + rnd(-20, 20), cy + rnd(-12, 12));
        for (let k = 0; k < 3; k++) x.lineTo(cx + rnd(-50, 50) * (.5 + pl.v), cy + rnd(-25, 25) * (.5 + pl.v));
        x.stroke();
      }
      // 泥面上的小麻点
      x.fillStyle = 'rgba(13,11,10,.25)';
      for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(cx + rnd(-40, 40) * (.4 + pl.v), cy + rnd(-20, 20) * (.4 + pl.v), rnd(.5, 1.6), 0, 7); x.fill(); }
      x.restore();
    }
    // 远处的雾与池岸
    const fog = x.createLinearGradient(0, top - 20, 0, top + 260);
    fog.addColorStop(0, 'rgba(13,11,10,1)'); fog.addColorStop(.35, 'rgba(26,22,22,.75)'); fog.addColorStop(1, 'rgba(26,22,22,0)');
    x.fillStyle = fog; x.fillRect(0, 0, W, top + 260);
    const mist = x.createLinearGradient(0, top + 10, 0, top + 120);
    mist.addColorStop(0, 'rgba(223,230,234,0)'); mist.addColorStop(.5, 'rgba(223,230,234,.06)'); mist.addColorStop(1, 'rgba(223,230,234,0)');
    x.fillStyle = mist; x.fillRect(0, top + 10, W, 110);
    // 岸边石头
    const stone = (sx, sy, rx, ry) => {
      x.beginPath(); x.ellipse(sx, sy, rx, ry, rnd(-.2, .2), 0, 7);
      x.fillStyle = '#2a1d16'; x.fill(); x.strokeStyle = '#1a1414'; x.lineWidth = 1.6; x.stroke();
      x.beginPath(); x.ellipse(sx - rx * .15, sy - ry * .35, rx * .6, ry * .3, 0, Math.PI, 0);
      x.strokeStyle = 'rgba(185,130,90,.35)'; x.lineWidth = 1.2; x.stroke();
    };
    for (let i = 0; i < 26; i++) {
      const t = i / 25, sx = t * W + rnd(-20, 20), sy = top + 18 + Math.sin(t * Math.PI) * -26 + rnd(-6, 6);
      stone(sx, sy, rnd(18, 34), rnd(8, 13));
    }
    // 枯草
    const tuft = (tx, ty, s) => {
      x.lineCap = 'round';
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + rnd(-.9, .9), L = rnd(20, 54) * s;
        x.strokeStyle = Math.random() < .5 ? 'rgba(138,90,59,.85)' : 'rgba(185,130,90,.7)';
        x.lineWidth = rnd(1, 2.2) * s;
        x.beginPath(); x.moveTo(tx + rnd(-6, 6) * s, ty);
        x.quadraticCurveTo(tx + Math.cos(a) * L * .5, ty + Math.sin(a) * L * .6, tx + Math.cos(a + rnd(-.4, .4)) * L, ty + Math.sin(a) * L);
        x.stroke();
      }
    };
    [[70, 880, 1.6], [180, 850, 1.1], [1500, 870, 1.5], [1390, 860, .9], [40, 520, 1], [1560, 560, 1.1], [300, 330, .6], [1250, 300, .55], [820, 870, .8], [620, 300, .5]]
      .forEach(([tx, ty, s]) => tuft(tx, ty, s));
    // 月光：右上方的冷光，左下压暗
    const moon = x.createRadialGradient(1380, -60, 50, 1200, 200, 1100);
    moon.addColorStop(0, 'rgba(223,230,234,.2)'); moon.addColorStop(.5, 'rgba(47,111,126,.07)'); moon.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = moon; x.fillRect(0, 0, W, H);
    const vig = x.createRadialGradient(W / 2, H * .55, 300, W / 2, H * .55, 1000);
    vig.addColorStop(0, 'rgba(13,11,10,0)'); vig.addColorStop(1, 'rgba(13,11,10,.78)');
    x.fillStyle = vig; x.fillRect(0, 0, W, H);
  }

  BZ.Mini.chase = function (opts) {
    opts = opts || {};
    return new Promise(resolve => {
      const root = U.root('mini-chase', `
        <div class="mini-chase-bg"></div>
        <canvas class="mini-chase-fx" width="${W}" height="${H}"></canvas>
        <div class="mini-title">村口涸池 · 追光</div>
        <div class="mini-sub">泥地上有一点黄光在疾驰——点中它三次</div>
        <div class="mini-chase-pips">${'<i></i>'.repeat(NEED)}</div>`);
      const bgC = document.createElement('canvas'); bgC.width = W * 1.5; bgC.height = H * 1.5;
      bgC.style.width = W + 'px'; bgC.style.height = H + 'px';
      bgC.getContext('2d').setTransform(1.5, 0, 0, 1.5, 0, 0);
      paintGround(bgC);
      root.querySelector('.mini-chase-bg').appendChild(bgC);
      const fx = root.querySelector('.mini-chase-fx'), x = fx.getContext('2d');
      const pips = root.querySelectorAll('.mini-chase-pips i');
      const sprite = new Image(); sprite.src = U.asset('creatures/qingji.svg');

      const q = { x: 240, y: 700, ang: -.4, speed: 0, mode: 'run', until: 0, burst: 0, bob: 0, turnBoost: 0, face: 1 };
      let target = { x: 700, y: 480 };
      let base = 460, hits = 0, misses = 0, done = false, ended = false, raf = 0, lastT = 0;
      const t0 = performance.now();
      let lastHitT = t0, hinted = false, dustT = 0, gallop = 0;
      const trail = [], parts = [], rings = [];
      const timers = [];

      // ── 声音 ──
      function hoof(vol) {
        try {
          BZ.Audio.ensure(); const ac = BZ.Audio.ctx, t = ac.currentTime;
          const s = ac.createBufferSource(); s.buffer = hoofBuf || (hoofBuf = BZ.Audio.noise(.05));
          const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rnd(1800, 2600); f.Q.value = 3;
          const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .04);
          s.connect(f); f.connect(g); g.connect(BZ.Audio.out); s.start(t); s.stop(t + .05);
        } catch (e) {}
      }
      let hoofBuf = null;
      function chime(freqs, vol, dur) {
        try {
          BZ.Audio.ensure(); const ac = BZ.Audio.ctx, t = ac.currentTime;
          freqs.forEach((f, i) => {
            const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f;
            const g = ac.createGain(); const st = t + i * .07;
            g.gain.setValueAtTime(.0001, st); g.gain.exponentialRampToValueAtTime(vol, st + .01); g.gain.exponentialRampToValueAtTime(.0001, st + dur);
            o.connect(g); g.connect(BZ.Audio.out); o.start(st); o.stop(st + dur + .05);
          });
        } catch (e) {}
      }

      // ── 行为 ──
      function pickTarget(sharp) {
        for (let k = 0; k < 20; k++) {
          const t = { x: rnd(BOX.x0, BOX.x1), y: rnd(BOX.y0, BOX.y1) };
          const d = Math.hypot(t.x - q.x, t.y - q.y);
          if (d < 260 || d > 800) continue;
          const da = Math.abs(angDiff(q.ang, Math.atan2(t.y - q.y, t.x - q.x)));
          if (sharp ? da > 1.9 : da < 1.6) { target = t; return; }
        }
        target = { x: rnd(BOX.x0 + 200, BOX.x1 - 200), y: rnd(BOX.y0 + 80, BOX.y1 - 80) };
      }
      function curSpeed(now) {
        // 久点不中，它自己就跑累了
        const idle = (now - lastHitT) / 1000;
        const tired = idle > 20 ? Math.max(.5, 1 - (idle - 20) / 16 * .5) : 1;
        return base * tired;
      }

      function update(now, dt) {
        const s = dt / 1000;
        if (q.mode === 'rest' || q.mode === 'startle') {
          q.speed = Math.max(0, q.speed - 2400 * s);
          if (now > q.until) {
            q.mode = 'run';
            if (q.burst > now) pickTarget(false); else pickTarget(Math.random() < .45);
          }
        } else if (q.mode === 'run') {
          const want = curSpeed(now) * (q.burst > now ? 1.35 : 1);
          q.speed += (want - q.speed) * Math.min(1, s * 4);
          const da = angDiff(q.ang, Math.atan2(target.y - q.y, target.x - q.x));
          const turn = (q.turnBoost > now ? 10 : 3.6) * s;
          q.ang += clamp(da, -turn, turn);
          if (Math.abs(da) > 2) q.speed *= Math.pow(.2, s);   // 急转时收一收
          const d = Math.hypot(target.x - q.x, target.y - q.y);
          if (d < 50) {
            const r = Math.random();
            if (r < .3) { q.mode = 'rest'; q.until = now + rnd(550, 1000); }
            else if (r < .62) { pickTarget(true); q.turnBoost = now + 280; }
            else pickTarget(false);
          }
        }
        q.x += Math.cos(q.ang) * q.speed * s; q.y += Math.sin(q.ang) * q.speed * s;
        // 撞到边就拐回来
        if (q.x < BOX.x0 || q.x > BOX.x1 || q.y < BOX.y0 || q.y > BOX.y1) {
          q.x = clamp(q.x, BOX.x0, BOX.x1); q.y = clamp(q.y, BOX.y0, BOX.y1);
          if (q.mode === 'run') { pickTarget(true); q.turnBoost = now + 300; }
        }
        if (Math.abs(Math.cos(q.ang)) > .2 && q.speed > 30) q.face = Math.cos(q.ang) > 0 ? 1 : -1;
        q.bob += s * (q.speed > 40 ? 26 : 6);
        // 马蹄扬起的细尘 + 蹄声
        if (q.speed > 60) {
          dustT -= dt;
          if (dustT <= 0) {
            dustT = 34;
            const side = Math.random() < .5 ? -1 : 1, bx = q.x - Math.cos(q.ang) * 12, by = q.y + 10 - Math.sin(q.ang) * 6;
            parts.push({ x: bx + Math.sin(q.ang) * 4 * side, y: by, vx: rnd(-14, 14) - Math.cos(q.ang) * 20, vy: rnd(-30, -8), life: 0, max: rnd(.35, .7), r: rnd(1, 2.4), c: '201,164,120' });
          }
          gallop += s * q.speed / 120;
          if (gallop > 1) { gallop -= 1; const v = clamp(q.speed / 2400, .015, .05); hoof(v); setTimeout(() => !ended && hoof(v * .7), 55); setTimeout(() => !ended && hoof(v * .85), 120); }
        }
        trail.push({ x: q.x, y: q.y + Math.sin(q.bob) * 2, t: now });
        while (trail.length && now - trail[0].t > 380) trail.shift();
      }

      function draw(now, dt) {
        const s = dt / 1000;
        x.clearRect(0, 0, W, H);
        // 涟漪（点空）与黄尘圈（命中）
        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i]; r.life += s;
          const k = r.life / r.max;
          if (k >= 1) { rings.splice(i, 1); continue; }
          const e = 1 - Math.pow(1 - k, 3);
          if (r.kind === 'ink') {
            for (let j = 0; j < 3; j++) {
              const kk = clamp(e - j * .16, 0, 1); if (kk <= 0) continue;
              x.beginPath(); x.ellipse(r.x, r.y, 8 + kk * 70, (8 + kk * 70) * .42, 0, 0, 7);
              x.strokeStyle = `rgba(13,11,10,${(1 - k) * .75})`; x.lineWidth = 3.4 * (1 - kk) + .6; x.stroke();
              x.beginPath(); x.ellipse(r.x, r.y - 1.5, 8 + kk * 70, (8 + kk * 70) * .42, 0, Math.PI * 1.05, Math.PI * 1.95);
              x.strokeStyle = `rgba(223,230,234,${(1 - k) * .3})`; x.lineWidth = 1; x.stroke();
            }
          } else {
            x.beginPath(); x.ellipse(r.x, r.y + 8, 14 + e * 120, (14 + e * 120) * .45, 0, 0, 7);
            x.strokeStyle = `rgba(232,196,120,${(1 - k) * .7})`; x.lineWidth = 6 * (1 - k) + 1; x.stroke();
          }
        }
        // 尘粒
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i]; p.life += s;
          if (p.life >= p.max) { parts.splice(i, 1); continue; }
          p.x += p.vx * s; p.y += p.vy * s; p.vx *= Math.pow(.2, s); p.vy = p.vy * Math.pow(.3, s) + 10 * s;
          x.fillStyle = `rgba(${p.c},${(1 - p.life / p.max) * .85})`;
          x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill();
        }
        if (q.mode === 'gone') return;
        const by = q.y + Math.sin(q.bob) * (q.speed > 40 ? 2.2 : .8);
        const reveal = q.mode === 'caught' ? clamp((now - q.until) / 700, 0, 1) : 0;
        // 地上的一圈光
        x.globalCompositeOperation = 'lighter';
        const pool = x.createRadialGradient(q.x, q.y + 14, 2, q.x, q.y + 14, 70 + reveal * 120);
        pool.addColorStop(0, `rgba(201,164,92,${.32 * (1 - reveal * .5)})`); pool.addColorStop(1, 'rgba(201,164,92,0)');
        x.fillStyle = pool; x.save(); x.translate(q.x, q.y + 14); x.scale(1, .45); x.translate(-q.x, -(q.y + 14));
        x.beginPath(); x.arc(q.x, q.y + 14, 70 + reveal * 120, 0, 7); x.fill(); x.restore();
        // 拖尾
        if (trail.length > 2) {
          x.lineCap = 'round'; x.lineJoin = 'round';
          [[16, .07], [7, .2], [2.4, .55]].forEach(([lw, a]) => {
            for (let i = 1; i < trail.length; i++) {
              const k = i / trail.length;
              x.strokeStyle = `rgba(244,215,122,${a * k})`; x.lineWidth = lw * (.3 + .7 * k);
              x.beginPath(); x.moveTo(trail[i - 1].x, trail[i - 1].y); x.lineTo(trail[i].x, trail[i].y); x.stroke();
            }
          });
        }
        // 光晕
        const gr = 44 + Math.sin(now / 90) * 3 + reveal * 160;
        const glow = x.createRadialGradient(q.x, by, 0, q.x, by, gr);
        glow.addColorStop(0, `rgba(255,240,190,${.95 * (1 - reveal)})`); glow.addColorStop(.25, `rgba(244,215,122,${.55 * (1 - reveal)})`);
        glow.addColorStop(1, 'rgba(201,164,92,0)');
        x.fillStyle = glow; x.beginPath(); x.arc(q.x, by, gr, 0, 7); x.fill();
        x.globalCompositeOperation = 'source-over';
        // 小小的骑者
        if (sprite.complete && sprite.naturalWidth && reveal < 1) {
          const sz = 50, j = q.mode === 'startle' ? rnd(-2, 2) : 0;
          x.save(); x.globalAlpha = 1 - reveal;
          x.translate(q.x + j, by - 6); x.scale(q.face, 1);
          x.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
          x.restore();
        }
        x.globalCompositeOperation = 'lighter';
        const core = x.createRadialGradient(q.x, by - 4, 0, q.x, by - 4, 14);
        core.addColorStop(0, `rgba(255,248,220,${.45 * (1 - reveal)})`); core.addColorStop(1, 'rgba(255,248,220,0)');
        x.fillStyle = core; x.beginPath(); x.arc(q.x, by - 4, 14, 0, 7); x.fill();
        x.globalCompositeOperation = 'source-over';
      }

      function frame(now) {
        raf = requestAnimationFrame(frame);
        const dt = Math.min(50, now - (lastT || now)) || 16; lastT = now;
        if (!done) update(now, dt);
        draw(now, dt);
        if (!done && !hinted && now - t0 > 20000 && hits < NEED) {
          hinted = true; U.tip(root, '它停步喘气时最好点——点在光上就算', 3600);
        }
      }

      function burstDust(px, py, n, col, sp) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, v = rnd(sp * .4, sp);
          parts.push({ x: px, y: py + 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .45 - 20, life: 0, max: rnd(.5, 1), r: rnd(1.4, 3.2), c: col });
        }
      }

      fx.addEventListener('pointerdown', e => {
        if (done) return;
        e.preventDefault();
        const p = U.toStage(e), now = performance.now();
        if (Math.hypot(p.x - q.x, p.y - q.y) <= HIT) {
          hits++; lastHitT = now;
          pips[hits - 1] && pips[hits - 1].classList.add('on');
          rings.push({ x: q.x, y: q.y, life: 0, max: .9, kind: 'dust' });
          burstDust(q.x, q.y, 28, '226,190,120', 150);
          chime([1568, 2349], .14, .7);
          BZ.Audio.clap();
          root.classList.remove('jolt'); void root.offsetWidth; root.classList.add('jolt');
          if (hits >= NEED) return caught(now);
          base *= .78;
          q.mode = 'startle'; q.until = now + 520; q.burst = now + 1100;
          // 吓得往点击的反方向窜
          q.ang = Math.atan2(q.y - p.y, q.x - p.x) || q.ang;
        } else {
          misses++;
          rings.push({ x: p.x, y: p.y, life: 0, max: 1.1, kind: 'ink' });
          for (let i = 0; i < 7; i++) {
            const a = Math.random() * Math.PI * 2, v = rnd(30, 90);
            parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .5 - 30, life: 0, max: rnd(.3, .6), r: rnd(1, 2.4), c: '13,11,10' });
          }
          BZ.Audio.drip();
        }
      });

      async function caught(now) {
        done = true;
        q.mode = 'caught'; q.until = now; q.speed = 0;
        const time = Math.round((now - t0) / 100) / 10;
        burstDust(q.x, q.y, 46, '244,215,122', 260);
        BZ.Audio.gong(false);
        timers.push(setTimeout(() => chime([1046, 1318, 1568, 2093], .1, 1.2), 250));
        // 光散开，露出庆忌本体
        const SZ = 260;
        const cx = clamp(q.x, SZ / 2 + 20, W - SZ / 2 - 20), cy = clamp(q.y - 70, SZ / 2 + 120, H - SZ / 2 - 100);
        const box = document.createElement('div');
        box.className = 'mini-chase-qj';
        box.style.left = (cx - SZ / 2) + 'px'; box.style.top = (cy - SZ / 2) + 'px';
        box.style.transformOrigin = `${q.x - (cx - SZ / 2)}px ${q.y - (cy - SZ / 2)}px`;
        box.innerHTML = `<div class="flip" style="transform:scaleX(${q.face})"><img src="${U.asset('creatures/qingji.svg')}" alt=""></div>
          <div class="cap">庆 忌<small>涸泽之精</small></div>`;
        root.appendChild(box);
        void box.offsetWidth;
        box.classList.add('on');
        await U.wait(1150);
        if (ended) return;
        // 回头看你
        box.querySelector('.flip').style.transform = `scaleX(${-q.face})`;
        box.classList.add('look');
        q.mode = 'gone';
        await U.wait(1500);
        finish({ caught: true, misses, time });
      }

      function finish(res) {
        if (ended) return;
        ended = true; done = true;
        cancelAnimationFrame(raf);
        timers.forEach(clearTimeout);
        BZ.Mini._active = null;
        root.remove();
        resolve(res);
      }

      BZ.Mini._active = {
        name: 'chase',
        solve() { finish({ caught: true, misses, time: Math.round((performance.now() - t0) / 100) / 10 }); },
        state() { return { x: q.x, y: q.y, mode: q.mode, speed: q.speed, hits, misses }; },
      };
      pickTarget(false);
      raf = requestAnimationFrame(frame);
    });
  };
})();
