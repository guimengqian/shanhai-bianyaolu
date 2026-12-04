/* 过场动画引擎：镜头推拉、竖排墨字、配音与画面严格同步——等每一句念完并留足呼吸停顿，绝不抢跑、绝不叠杂音。
 * BZ.Cine.play(name) → Promise。像视频一样能暂停、上一段/下一段、拖进度条跳段；长按屏幕或 Esc 0.8 秒跳过。
 * 跳段的做法：从头快进（不出声、不过渡）演到目标段开头，再正常播放，所以每段开头的画面都和顺着看时一样。 */
window.BZ = window.BZ || {};
BZ.Cine = (function () {
  const AU = () => BZ.Audio || {};
  const ease = {
    io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    out: t => 1 - Math.pow(1 - t, 3),
    in: t => t * t * t,
    lin: t => t,
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  let windN = null;
  // 尾声用的一点风声：别的声音一律不开，收尾时一定停掉
  function windOn(on, lv) {
    const A = AU();
    if (!on) {
      if (!windN) return;
      const w = windN; windN = null;
      try {
        w.g.gain.cancelScheduledValues(w.ctx.currentTime);
        w.g.gain.setTargetAtTime(0.0001, w.ctx.currentTime, 0.25);
        setTimeout(() => { try { w.src.stop(); } catch (e) { } try { w.g.disconnect(); w.f.disconnect(); } catch (e) { } }, 900);
      } catch (e) { }
      return;
    }
    if (windN || !A.ensure || !A.noise) return;
    try {
      const ctx = A.ensure(); if (!ctx) return;
      const src = A.sysNode ? A.sysNode(() => ctx.createBufferSource()) : ctx.createBufferSource();
      src.buffer = A.noise(3); src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 360; f.Q.value = 0.55;
      const g = ctx.createGain(); g.gain.value = 0.0001;
      src.connect(f); f.connect(g); g.connect(A.out);
      src.start();
      g.gain.setTargetAtTime(lv || 0.035, ctx.currentTime, 1.4);
      windN = { ctx, src, f, g };
    } catch (e) { }
  }
  /* 每放一遍（含拖动进度后重放）都是一个独立的 run：
   *   end    跳过 / 被新一遍顶掉，剩下的等待全部立刻结束
   *   ff     快进：拖到第 N 段时，从头"瞬间"演到第 N 段开头（画面状态一致），再恢复正常速度
   *   dry    预演：开播前瞬间跑一遍，数出分段并估每段时长，给进度条用
   *   paused 暂停：时钟冻结，等待和补间都停住 */
  function newRun(o = {}) {
    return Object.assign({ end: false, ff: false, dry: false, paused: false, waiters: [], pausedAt: 0, pausedTotal: 0,
      chap: 0, cur: -1, target: 0, chapT0: 0, est: [], titles: [], onChap: null }, o);
  }
  function timeOf(R) {
    const fast = () => R.end || R.ff;
    const clock = () => (R.paused ? R.pausedAt : performance.now()) - R.pausedTotal;
    function wait(ms) {
      if (R.dry && !R.end && ms > 0 && R.cur >= 0) R.est[R.cur] = (R.est[R.cur] || 0) + ms;
      if (fast() || ms <= 0) return Promise.resolve();
      return new Promise(res => {
        const due = clock() + ms; let tm;
        const done = () => { clearTimeout(tm); const i = R.waiters.indexOf(done); if (i >= 0) R.waiters.splice(i, 1); res(); };
        const check = () => { if (fast()) return done(); const left = due - clock(); if (left <= 0 && !R.paused) return done(); tm = setTimeout(check, R.paused ? 120 : left); };
        R.waiters.push(done);
        tm = setTimeout(check, ms);
      });
    }
    function tween(ms, fn, e = ease.io) {
      if (fast() || ms <= 0) { fn(1); return Promise.resolve(); }
      return new Promise(res => {
        const t0 = clock();
        const step = () => {
          if (fast()) { fn(1); return res(); }
          if (!R.paused) { const p = Math.min(1, (clock() - t0) / ms); fn(e(p)); if (p >= 1) return res(); }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }
    return { fast, clock, wait, tween };
  }
  function endRun(R) {
    if (R.end) return;
    R.end = true;
    if (!R.dry) { if (BZ.Voice) BZ.Voice.stop(); if (AU().stopSfx) AU().stopSfx(); }
    R.waiters.splice(0).forEach(fn => fn());
  }

  function build(host) {
    const el = document.createElement('div');
    el.className = 'cine';
    el.innerHTML = `<div class="cn-cam"><div class="cn-world"></div><canvas class="cn-ink" width="800" height="450"></canvas><div class="cn-over"></div><canvas class="cn-fx" width="1600" height="900"></canvas></div>
      <div class="cn-tint"></div><div class="cn-vig"></div>
      <div class="cn-bar t"></div><div class="cn-bar b"></div>
      <div class="cn-cap"></div><div class="cn-title"></div><div class="cn-texts"></div><div class="cn-coda"></div>
      <div class="cn-skip"><i></i>长按跳过</div>`;
    if (!host) return el;
    host.appendChild(el);
    return el;
  }

  // 播放控制条：上一段 / 暂停 / 下一段 / 分段进度条（可拖） / 跳过
  function controls(chaps) {
    const el = document.createElement('div');
    el.className = 'cn-ctl';
    const total = chaps.reduce((a, c) => a + c.est, 0) || 1;
    el.innerHTML = `<button class="cc-prev" title="上一段（←）">◀◀</button><button class="cc-play" title="暂停（空格）">❚❚</button><button class="cc-next" title="下一段（→）">▶▶</button>
      <div class="cc-bar">${chaps.map((c, i) => `<div class="cc-seg" style="flex:${Math.max(.04, c.est / total)}"><i></i></div>`).join('')}<div class="cc-tip"></div></div>
      <span class="cc-lab"></span><button class="cc-skip">跳过 ▶|</button>`;
    const pz = document.createElement('div');
    pz.className = 'cn-paused'; pz.innerHTML = '<b>▶</b><span>已暂停 · 点一下继续</span>';
    return { el, pz, segs: [...el.querySelectorAll('.cc-seg')], bar: el.querySelector('.cc-bar'), tip: el.querySelector('.cc-tip'), lab: el.querySelector('.cc-lab'), play: el.querySelector('.cc-play') };
  }

  // 估算无配音时的舒适阅读时长（避免文字一闪而过）
  function readMs(text, minMs = 2400) {
    const n = String(text || '').replace(/[《》「」『』，。、：；！？—…·\s]/g, '').length;
    return Math.max(minMs, n * 240 + 950);
  }
  function voiceDurMs(spk, text, minMs = 2400) {
    const d = BZ.Voice && BZ.Voice.has ? BZ.Voice.has(spk, text) : 0;
    return d > 0 ? Math.max(minMs, Math.round(d * 1000)) : readMs(text, minMs);
  }

  function kit(el, R) {
    const { wait, tween, clock } = timeOf(R);
    const cam = el.querySelector('.cn-cam'), world = el.querySelector('.cn-world'), over = el.querySelector('.cn-over');
    const fx = el.querySelector('.cn-fx').getContext('2d');
    const inkC = el.querySelector('.cn-ink'), ink = inkC.getContext('2d');
    const cap = el.querySelector('.cn-cap'), ttl = el.querySelector('.cn-title'), tint = el.querySelector('.cn-tint');
    let C = { x: 800, y: 450, z: 1, r: 0 }, shakeA = 0;
    let parts = [], partsOn = true;
    const applyCam = () => {
      const sx = shakeA ? (Math.random() - .5) * shakeA : 0, sy = shakeA ? (Math.random() - .5) * shakeA : 0;
      cam.style.transform = `translate(${800 - C.x * C.z + sx}px, ${450 - C.y * C.z + sy}px) scale(${C.z}) rotate(${C.r}deg)`;
    };
    (function loop() {
      if (!el.isConnected) return;
      fx.clearRect(0, 0, 1600, 900);
      if (!R.paused) parts = parts.filter(p => (p.age += p.ts || 1) < p.life);
      for (const p of parts) {
        const ts = R.paused ? 0 : p.ts || 1;
        p.vy += (p.g || 0) * ts; p.x += p.vx * ts; p.y += p.vy * ts;
        const a = p.fade === false ? 1 : Math.min(1, (p.life - p.age) / 20) * Math.min(1, p.age / 6 + .2);
        fx.globalAlpha = a * (p.a ?? 1);
        if (p.glow) { const g = fx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4); g.addColorStop(0, p.c); g.addColorStop(1, 'transparent'); fx.fillStyle = g; fx.beginPath(); fx.arc(p.x, p.y, p.r * 4, 0, 7); fx.fill(); }
        else if (p.streak) { fx.strokeStyle = p.c; fx.lineWidth = p.r; fx.lineCap = 'round'; fx.beginPath(); fx.moveTo(p.x, p.y); fx.lineTo(p.x - p.vx * p.streak, p.y - p.vy * p.streak); fx.stroke(); }
        else { fx.fillStyle = p.c; fx.beginPath(); fx.arc(p.x, p.y, p.r, 0, 7); fx.fill(); }
      }
      fx.globalAlpha = 1;
      if (shakeA && !R.paused) applyCam();
      requestAnimationFrame(loop);
    })();

    const k = {
      wait,
      tween, ease, lerp,
      voiceDurMs,
      get ended() { return R.end; },
      // 分段标记：进度条上的一格。快进到目标段时在这里恢复正常速度
      chapter(title) {
        if (R.end) return;
        const i = R.chap++;
        R.titles[i] = title; R.cur = i;
        if (R.ff && i >= R.target) {
          R.ff = false;
          el.style.setProperty('--bo', '1ms');
          el.querySelectorAll('.cn-vtext span, .cn-seal').forEach(s => { s.style.animation = 'none'; s.style.opacity = 1; });
          el.classList.remove('ff');
        }
        R.chapT0 = clock();
        if (R.onChap) R.onChap(i);
      },
      cam(to, ms = 0, e = ease.io) {
        const f = Object.assign({}, C), t = Object.assign({}, C, to);
        if (!ms) { C = t; applyCam(); return Promise.resolve(); }
        return tween(ms, p => { C = { x: lerp(f.x, t.x, p), y: lerp(f.y, t.y, p), z: lerp(f.z, t.z, p), r: lerp(f.r, t.r, p) }; applyCam(); }, e);
      },
      shake(amp, ms) { shakeA = amp; return wait(ms).then(() => { shakeA = 0; applyCam(); }); },
      img(src, o = {}) {
        const im = document.createElement('img');
        im.src = src; im.className = 'cn-obj ' + (o.cls || '');
        Object.assign(im.style, { left: (o.x ?? 0) + 'px', top: (o.y ?? 0) + 'px', width: o.w ? o.w + 'px' : '', height: o.h ? o.h + 'px' : '', opacity: o.op ?? 1 });
        if (o.filter) im.style.filter = o.filter;
        (o.top ? over : world).appendChild(im);
        return im;
      },
      scene(id, o = {}) { world.innerHTML = ''; over.innerHTML = ''; parts = []; return k.img(`assets/art/scene/${id}.jpg`, Object.assign({ x: 0, y: 0, w: 1600, h: 900, cls: 'cn-bg' }, o)); },
      glow(x, y, r, color, op = .6, o = {}) {
        const g = document.createElement('div');
        g.className = 'cn-glow' + (o.flicker ? ' flicker' : '');
        Object.assign(g.style, { left: x - r + 'px', top: y - r + 'px', width: r * 2 + 'px', height: r * 2 + 'px', opacity: op,
          background: `radial-gradient(circle, ${color} 0, ${color.replace(/[\d.]+\)$/, '.35)')} 30%, transparent 70%)` });
        world.appendChild(g);
        return g;
      },
      node(html, cls, top) { const d = document.createElement('div'); d.className = 'cn-obj ' + (cls || ''); d.innerHTML = html; (top ? over : world).appendChild(d); return d; },
      fly(node, from, ctrl, to, ms, o = {}) {
        return tween(ms, p => {
          const x = (1 - p) * (1 - p) * from[0] + 2 * (1 - p) * p * ctrl[0] + p * p * to[0];
          const y = (1 - p) * (1 - p) * from[1] + 2 * (1 - p) * p * ctrl[1] + p * p * to[1];
          const s = lerp(o.s0 ?? 1, o.s1 ?? 1, p), r = lerp(o.r0 ?? 0, o.r1 ?? 0, p);
          node.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s}) rotate(${r}deg)`;
          node.style.opacity = o.fade ? Math.min(1, (1 - p) * 3, p * 6) : 1;
          if (o.trail && Math.random() < .8) k.emit(1, () => ({ x: x + (Math.random() - .5) * 30, y: y + (Math.random() - .5) * 30, vx: 0, vy: -.2, r: 2 + Math.random() * 3, life: 50, c: o.trail, glow: true }));
        }, o.e || ease.in);
      },
      emit(n, make) { if (!partsOn) return; for (let i = 0; i < n; i++) parts.push(Object.assign({ age: 0 }, make(i))); },
      slowmo(ts) { parts.forEach(p => { p.ts = ts; }); k._ts = ts; },
      tint(bg, ms = 600) { tint.style.transition = `opacity ${ms}ms, background ${ms}ms`; tint.style.background = bg || 'transparent'; return wait(ms); },
      filter(f, ms = 600) { world.style.transition = `filter ${ms}ms`; world.style.filter = f; return wait(ms); },
      async inkBloom(cx, cy, ms, reveal, maxR = 1.25) {
        const W = 800, H = 450, blobs = [];
        for (let i = 0; i < 26; i++) blobs.push({ a: Math.random() * 6.3, d: Math.random() * .35, r: .2 + Math.random() * .5, w: .5 + Math.random() });
        inkC.style.opacity = 1;
        await tween(ms, p => {
          ink.globalCompositeOperation = 'source-over';
          ink.clearRect(0, 0, W, H);
          if (reveal) { ink.fillStyle = '#060504'; ink.fillRect(0, 0, W, H); ink.globalCompositeOperation = 'destination-out'; }
          ink.fillStyle = reveal ? '#000' : 'rgba(6,5,4,.97)';
          const R = p * maxR * W;
          ink.beginPath();
          for (const b of blobs) {
            const bx = cx / 2 + Math.cos(b.a) * b.d * R, by = cy / 2 + Math.sin(b.a) * b.d * R, br = R * b.r * (0.6 + 0.4 * Math.sin(p * 9 * b.w + b.a));
            ink.moveTo(bx + br, by); ink.arc(bx, by, Math.max(0, br), 0, 7);
          }
          ink.fill();
        }, ease.out);
        if (reveal) inkC.style.opacity = 0;
      },
      async inkSpread(cx, cy, ms, R = 380) {
        const blots = [], hairs = [];
        for (let i = 0; i < 34; i++) blots.push({ a: Math.random() * 6.3, d: Math.pow(Math.random(), .7), s: .25 + Math.random() * .45, t: Math.random() * .45 });
        for (let i = 0; i < 14; i++) hairs.push({ a: Math.random() * 6.3, l: .6 + Math.random() * .7, w: 1 + Math.random() * 2.5, bend: (Math.random() - .5) * 1.4, t: Math.random() * .3 });
        inkC.style.opacity = 1;
        await tween(ms, p => {
          ink.globalCompositeOperation = 'source-over';
          ink.clearRect(0, 0, 800, 450);
          const X = cx / 2, Y = cy / 2, RR = R / 2;
          for (const b of blots) {
            const q = Math.max(0, (p - b.t) / (1 - b.t)); if (!q) continue;
            const bx = X + Math.cos(b.a) * b.d * RR * q, by = Y + Math.sin(b.a) * b.d * RR * q * .7, br = RR * b.s * (.3 + .7 * q);
            const g = ink.createRadialGradient(bx, by, 0, bx, by, br);
            g.addColorStop(0, `rgba(10,8,7,${.62 * q})`); g.addColorStop(.6, `rgba(10,8,7,${.36 * q})`); g.addColorStop(1, 'rgba(10,8,7,0)');
            ink.fillStyle = g; ink.beginPath(); ink.arc(bx, by, br, 0, 7); ink.fill();
          }
          for (const h of hairs) {
            const q = Math.max(0, (p - h.t) / (1 - h.t)); if (!q) continue;
            const L = RR * h.l * q, ex = X + Math.cos(h.a) * L, ey = Y + Math.sin(h.a) * L * .7;
            const mx = X + Math.cos(h.a + h.bend) * L * .5, my = Y + Math.sin(h.a + h.bend) * L * .35;
            ink.strokeStyle = `rgba(10,8,7,${.6 * q})`; ink.lineWidth = h.w * (1 - q * .5); ink.lineCap = 'round';
            ink.beginPath(); ink.moveTo(X, Y); ink.quadraticCurveTo(mx, my, ex, ey); ink.stroke();
          }
        }, ease.out);
      },
      clearInk() { ink.clearRect(0, 0, 800, 450); inkC.style.transition = ''; inkC.style.opacity = 0; },
      inkFade(op, ms = 500) { inkC.style.transition = `opacity ${ms}ms`; inkC.style.opacity = op; },
      /* 仅显示字幕文本，不再偷偷乱排队抢音轨 */
      cap(t) { cap.textContent = t || ''; cap.classList.toggle('on', !!t); },
      /* 核心台词同步方法：播放配音并等待完整念完 + 舒适呼吸停顿；若关闭配音则按舒适阅读时长停留 */
      async speak(text, o = {}) {
        if (R.dry && !R.end && R.cur >= 0) R.est[R.cur] = (R.est[R.cur] || 0) + voiceDurMs(o.spk || 'aqi', text, o.minMs || 2400) + (o.pause ?? 650) + (o.keep ? 0 : o.fadeMs ?? 380);
        if (R.end || R.ff) return;
        const spk = o.spk || 'aqi';
        const showSub = o.subtitle !== false;
        const pause = o.pause ?? 650;
        const keep = !!o.keep;
        if (showSub) { cap.textContent = text; cap.classList.add('on'); }
        const t0 = clock();
        let res = { played: false, aborted: false, dur: 0 };
        if (BZ.Voice && BZ.Voice.playAndWait) {
          res = await BZ.Voice.playAndWait(spk, text);
        }
        if (R.end || res.aborted) {
          if (showSub && !keep) cap.classList.remove('on');
          return;
        }
        const elapsed = clock() - t0;
        const target = res.played ? Math.max(o.minMs || 0, elapsed) : readMs(text, o.minMs || 2400);
        if (target > elapsed) await wait(target - elapsed);
        if (!R.end && pause > 0) await wait(pause);
        if (showSub && !keep) {
          cap.classList.remove('on');
          await wait(o.fadeMs ?? 380);
        }
      },
      say(t, ms = 2400) { return k.speak(t, { minMs: ms, pause: 650 }); },
      fig(id, x, y, o = {}) {
        const w = document.createElement('div');
        w.className = 'cn-fig2' + (o.sil ? ' sil' : '') + (o.cls ? ' ' + o.cls : '');
        const f = BZ.Figure ? BZ.Figure.make(id) : document.createElement('div');
        if (o.flip) f.classList.add('left');
        w.appendChild(f);
        w.style.transform = `translate(${x}px, ${y}px) scale(${o.s || 1})`;
        w.style.opacity = o.op ?? 1;
        (o.top ? over : world).appendChild(w);
        return w;
      },
      title(main, sub, on = true) { ttl.innerHTML = on ? `<b>${main}</b>${sub ? `<small>${sub}</small>` : ''}` : ''; ttl.classList.toggle('on', on); },
      /* 竖排墨字：一字一字柔和洇出，不再叠加"caxa"毛笔摩擦杂音 */
      inkShow(text, o = {}) {
        const col = document.createElement('div');
        col.className = 'cn-vtext' + (o.big ? ' big' : '') + (o.red ? ' red' : '');
        Object.assign(col.style, { left: (o.x ?? 800) + 'px', top: (o.y ?? 150) + 'px' });
        const per = o.per ?? 130;
        const delay0 = o.delay ?? 0;
        col.innerHTML = [...text].map((ch, i) => `<span style="animation-delay:${(delay0 + i * per) / 1000}s">${ch}</span>`).join('')
          + (o.seal ? `<i class="cn-seal" style="animation-delay:${(delay0 + text.length * per + 260) / 1000}s">${o.seal}</i>` : '');
        el.querySelector('.cn-texts').appendChild(col);
        // 竖排一列放不下（换了字体、字更大）时整列等比缩小，绝不折成第二列压到别的字上，也不压字幕
        const room = (o.bottom ?? 670) - (o.y ?? 150), h = col.offsetHeight;
        if (h > room && room > 0) { col.style.transformOrigin = '50% 0'; col.style.transform = `scale(${(room / h).toFixed(3)})`; }
        return col;
      },
      async ink(text, o = {}) {
        const col = k.inkShow(text, o);
        await wait((o.delay ?? 0) + text.length * (o.per ?? 130) + (o.hold ?? 800));
        return col;
      },
      clearText(ms = 650) {
        const cols = el.querySelectorAll('.cn-vtext');
        if (!cols.length) return Promise.resolve();
        cols.forEach(c => { c.style.transition = `opacity ${ms}ms`; c.style.opacity = 0; setTimeout(() => c.remove(), ms); });
        return wait(ms);
      },
      wind(on, lv) { if (R.dry) return; windOn(on, lv); },
      music(name) { if (R.end || R.dry) return; try { const A = AU(); if (A.pauseBgm) A.pauseBgm(false); if (A.bgm) A.bgm(name); } catch (e) { } },
      /* 尾声：从故事里站出来对玩家说话。横排居中、一句一句洇出，一段说完整段淡掉——
       * 和戏里的竖排墨字刻意不一样，提示"说话的已经不是戏里的人了" */
      async coda(lines, o = {}) {
        const box = el.querySelector('.cn-coda');
        if (R.dry) { for (const t of lines) await wait(readMs(t, 1600) * (o.rate ?? .8)); await wait(o.hold ?? 1800); return; }
        box.className = 'cn-coda on' + (o.big ? ' big' : '') + (o.quote ? ' quote' : '');
        box.innerHTML = lines.map(t => `<p>${t}</p>`).join('');
        for (const pEl of [...box.children]) {
          if (R.end) break;
          pEl.classList.add('in');
          await wait(readMs(pEl.textContent, 1600) * (o.rate ?? .8));
        }
        await wait(o.hold ?? 1800);
        if (o.keep) return;
        box.classList.add('out');
        await wait(600);
        box.className = 'cn-coda';
        box.innerHTML = '';
      },
      bars(on) { el.classList.toggle('bars', on); },
      black(on, ms = 500) { el.classList.toggle('blackout', on); el.style.setProperty('--bo', ms + 'ms'); return wait(ms); },
      sound(name, ...a) { if (R.end || R.ff) return; try { AU()[name] && AU()[name](...a); } catch (e) { } },
      pauseBgm(p) { if (R.end || R.dry) return; try { AU().pauseBgm && AU().pauseBgm(p); } catch (e) { } },
      clear() { over.innerHTML = ''; k.clearInk(); world.innerHTML = ''; parts = []; world.style.filter = ''; tint.style.background = 'transparent'; },
    };
    return k;
  }

  const realDur = {};   // 本次打开游戏里实际放完过的分段时长，下次进度条更准
  const stageX = e => BZ.Mobile && BZ.Mobile.toStage ? BZ.Mobile.toStage(e).x
    : (e.clientX - e.currentTarget.closest('.cine').getBoundingClientRect().left) / (e.currentTarget.closest('.cine').getBoundingClientRect().width / 1600);
  const offX = (n, root) => { let x = 0; for (; n && n !== root; n = n.offsetParent) x += n.offsetLeft; return x; };

  // 开播前瞬间预演一遍：数出分段，估每段多长
  async function dryRun(name, arg) {
    const R = newRun({ dry: true, ff: true, target: 1e9 });
    try { await SCRIPTS[name](kit(build(null), R), arg); } catch (e) { }
    R.end = true;
    const rd = realDur[name] || [];
    return R.titles.map((t, i) => ({ title: t, est: rd[i] || Math.max(2500, R.est[i] || 0) }));
  }

  const CODA_SEEN = 'baize_coda_seen';
  async function play(name, host, arg) {
    host = host || document.getElementById('layer') || document.body;
    // 尾声：第一遍从头看完，不出控制条、不能跳；看过一次之后就和别的过场一样可跳可拖
    let locked = false;
    try { locked = name === 'coda' && !localStorage.getItem(CODA_SEEN); } catch (e) { locked = name === 'coda'; }
    const chaps = await dryRun(name, arg);
    const N = chaps.length;
    const C = controls(chaps);
    let R = null, el = null, target = 0, seekTo = null, finished = false, hideT = null, dragI = -1;
    const rd = realDur[name] = realDur[name] || [];

    const showCtl = (ms = 3000) => {
      if (!el) return;
      el.classList.add('ctl');
      clearTimeout(hideT);
      if (!R || !R.paused) hideT = setTimeout(() => { if (dragI < 0 && R && !R.paused && el) el.classList.remove('ctl'); }, ms);
    };
    const setPaused = p => {
      if (!R || R.end || R.paused === p) return;
      if (p) { R.pausedAt = performance.now(); R.paused = true; }
      else { R.pausedTotal += performance.now() - R.pausedAt; R.paused = false; }
      el.classList.toggle('paused', p);
      C.play.textContent = p ? '▶' : '❚❚'; C.play.title = p ? '继续（空格）' : '暂停（空格）';
      if (AU().hold) AU().hold(p);
      if (BZ.Voice && BZ.Voice.hold) BZ.Voice.hold(p);
      showCtl();
    };
    const seek = i => {
      if (!R) return;
      i = Math.max(0, Math.min(N - 1, i));
      setPaused(false);
      seekTo = i; endRun(R);
    };
    const skipAll = () => { setPaused(false); finished = true; if (R) endRun(R); };
    const prev = () => { if (!R) return; const cur = Math.max(0, R.cur); seek(R.chapT0 && (timeOf(R).clock() - R.chapT0 > 2500) ? cur : cur - 1); };
    const next = () => { if (!R) return; if (R.cur >= N - 1) skipAll(); else seek(R.cur + 1); };
    const paint = () => {
      if (!R || !el || !el.isConnected) return;
      const cur = dragI >= 0 ? dragI : R.cur;
      const frac = R.cur >= 0 && R.cur < N ? Math.min(.98, (timeOf(R).clock() - R.chapT0) / chaps[R.cur].est) : 0;
      C.segs.forEach((sg, i) => {
        sg.classList.toggle('cur', i === cur);
        sg.firstChild.style.width = (i < R.cur ? 100 : i === R.cur ? (R.ff ? 0 : frac * 100) : 0) + '%';
      });
      if (cur >= 0) C.lab.textContent = `${cur + 1} / ${N}　${chaps[cur].title}`;
    };
    const paintT = setInterval(paint, 150);

    // 进度条：按下/拖动看分段名，松手跳到那一段开头
    const segAt = e => {
      const x = stageX(e) - offX(C.bar, el), W = C.bar.offsetWidth;
      let acc = 0;
      for (let i = 0; i < N; i++) { acc += C.segs[i].offsetWidth; if (x < acc || i === N - 1) return i; }
      return 0;
    };
    const tipAt = i => { C.tip.textContent = chaps[i].title; C.tip.style.left = (C.segs[i].offsetLeft + C.segs[i].offsetWidth / 2) + 'px'; C.tip.classList.add('on'); paint(); };
    C.bar.addEventListener('pointerdown', e => { e.stopPropagation(); dragI = segAt(e); tipAt(dragI); showCtl(); try { C.bar.setPointerCapture(e.pointerId); } catch (er) { } });
    C.bar.addEventListener('pointermove', e => { if (dragI < 0) return; const i = segAt(e); if (i !== dragI) { dragI = i; tipAt(i); } });
    const barUp = e => { if (dragI < 0) return; e.stopPropagation(); const i = dragI; dragI = -1; C.tip.classList.remove('on'); seek(i); };
    C.bar.addEventListener('pointerup', barUp); C.bar.addEventListener('pointercancel', () => { dragI = -1; C.tip.classList.remove('on'); });
    const btn = (sel, fn) => { const b = C.el.querySelector(sel); b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('click', e => { e.stopPropagation(); fn(); }); };
    btn('.cc-prev', prev); btn('.cc-next', next); btn('.cc-skip', skipAll);
    btn('.cc-play', () => setPaused(!(R && R.paused)));
    C.el.addEventListener('pointerdown', e => e.stopPropagation());
    C.pz.addEventListener('pointerdown', e => { e.stopPropagation(); setPaused(false); });

    // 画面：点一下呼出控制条；长按 0.8 秒跳过
    let holdT = null;
    const down = () => { if (locked) return; showCtl(); const sk = el.querySelector('.cn-skip'); sk.classList.add('show', 'hold'); holdT = setTimeout(() => { sk.classList.remove('hold'); skipAll(); }, 800); };
    const up = () => { clearTimeout(holdT); if (!el) return; const sk = el.querySelector('.cn-skip'); sk.classList.remove('hold'); setTimeout(() => sk.classList.remove('show'), 1500); };
    const move = e => { if (e.pointerType === 'mouse') showCtl(); };
    addEventListener('pointerup', up);
    const kd = e => {
      if (locked) return;
      if (e.code === 'Escape') { if (!e.repeat) down(); }
      else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) setPaused(!(R && R.paused)); }
      else if (e.code === 'ArrowLeft') { e.preventDefault(); prev(); }
      else if (e.code === 'ArrowRight') { e.preventDefault(); next(); }
    };
    const ku = e => { if (e.code === 'Escape') up(); };
    addEventListener('keydown', kd); addEventListener('keyup', ku);

    while (true) {
      const old = el;
      R = newRun({ ff: target > 0, target });
      R.onChap = i => { if (i > 0 && rd[i - 1] == null && !R.ff && R._t0s && R._t0s[i - 1] != null) rd[i - 1] = Math.round(timeOf(R).clock() - R._t0s[i - 1]); (R._t0s = R._t0s || [])[i] = timeOf(R).clock(); paint(); };
      el = build(host);
      if (target > 0) el.classList.add('ff');
      if (locked) el.classList.add('locked'); else { el.appendChild(C.el); el.appendChild(C.pz); }
      el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
      if (old) { old.remove(); el.style.animation = 'none'; }
      showCtl(target > 0 || old ? 2500 : 4000);
      seekTo = null;
      try { await SCRIPTS[name](kit(el, R), arg); } catch (e) { console.error('[Cine]', e); }
      if (seekTo != null && !finished) { target = seekTo; if (AU().pauseBgm && AU()._dbg && AU()._dbg().bgmPaused) AU().pauseBgm(false); continue; }
      break;
    }
    clearInterval(paintT); clearTimeout(hideT);
    windOn(false);
    if (name === 'coda') { try { localStorage.setItem(CODA_SEEN, '1'); } catch (e) { } }
    removeEventListener('pointerup', up); removeEventListener('keydown', kd); removeEventListener('keyup', ku);
    if (AU().hold) AU().hold(false);
    if (BZ.Voice && BZ.Voice.hold) BZ.Voice.hold(false);
    if (BZ.Voice) BZ.Voice.stop();
    if (AU().stopSfx) AU().stopSfx();
    if (AU().pauseBgm) AU().pauseBgm(false);
    el.classList.add('out');
    await new Promise(r => setTimeout(r, 500));
    el.remove();
  }

  /* ───────── 剧本 ───────── */
  const SCRIPTS = {
    /* 序章 · 神逸水：每一句配音完整念完、画面与文字顺着配音节奏舒展，不抢跑、不叠杂音 */
    async prologue(k) {
      const A = 'assets/';
      const beast = id => BZ.ART && BZ.ART.beasts && BZ.ART.beasts.includes(id) ? A + `art/beast/${id}.png` : A + `creatures/${id}.svg`;
      // 提前预加载序章全部配音，手机网络下衔接顺滑无卡顿
      const preloadList = [
        ['baize', '黄帝得白泽于海滨，令以图写之。'],
        ['aqi', '我叫阿契，在神兽白泽身边，掌管《山海辨妖录》。'],
        ['aqi', '书里画着天下的精怪，每一只，都被它的名字定在纸上。'],
        ['aqi', '那天夜里，我端着一盏神逸水，从书案边走过——'],
        ['aqi', '神逸水泼上书页，字，全化开了。'],
        ['aqi', '书里的异兽，一只接一只，逃到了人间。'],
        ['aqi', '黄帝震怒，要治我的罪。'],
        ['aqi', '白泽替我求情：书是他弄丢的，就让他去找回来。'],
        ['aqi', '它拔下一根白毫给我做笔：看清它是什么，写下它的名字，它就回到书里。'],
      ];
      if (BZ.Voice && BZ.Voice.preload) preloadList.forEach(([s, t]) => BZ.Voice.preload(s, t));

      k.bars(true);
      k.chapter('白泽学堂');
      // 1 墨中洇出白泽学堂：先听一声远锣定场，再由白泽沉稳诵出古籍引文
      k.scene('tent', { filter: 'brightness(.85)' });
      const lamp = k.glow(560, 470, 190, 'rgba(255,190,100,.55)', .9, { flicker: true });
      const bookGlow = k.glow(742, 596, 120, 'rgba(160,220,200,.35)', 0);
      k.cam({ x: 1180, y: 420, z: 1.35 });
      k.sound('gong', true);
      await k.inkBloom(800, 450, 2200, true);
      k.emit(40, () => ({ x: 300 + Math.random() * 900, y: 200 + Math.random() * 600, vx: (Math.random() - .5) * .2, vy: -.15, r: 1.2 + Math.random(), life: 900, c: 'rgba(255,220,160,.8)', glow: true, a: .5 }));
      await k.wait(450);

      // 古籍开篇引文：竖排墨字配合白泽配音完整读完
      const qDur = k.voiceDurMs('baize', '黄帝得白泽于海滨，令以图写之。', 3800);
      const qPan = k.cam({ x: 1020, y: 470, z: 1.48 }, qDur + 900);
      k.inkShow('黄帝得白泽于海滨', { x: 1290, y: 150, per: 150, delay: 120 });
      k.inkShow('令以图写之', { x: 1210, y: 150, per: 160, delay: Math.round(qDur * 0.48), seal: '志' });
      await k.speak('黄帝得白泽于海滨，令以图写之。', { spk: 'baize', subtitle: false, pause: 750, minMs: 3600 });
      await k.clearText(700);
      await qPan;

      // 阿契自述：镜头顺着两句配音总时长从容推向书案
      const introDur = k.voiceDurMs('aqi', '我叫阿契，在神兽白泽身边，掌管《山海辨妖录》。') + k.voiceDurMs('aqi', '书里画着天下的精怪，每一只，都被它的名字定在纸上。') + 1900;
      const p1 = k.cam({ x: 760, y: 560, z: 1.75 }, introDur);
      await k.speak('我叫阿契，在神兽白泽身边，掌管《山海辨妖录》。', { pause: 650 });
      bookGlow.style.transition = 'opacity 1.4s'; bookGlow.style.opacity = .9;
      await k.speak('书里画着天下的精怪，每一只，都被它的名字定在纸上。', { pause: 750 });
      await p1;

      k.chapter('端水走过');
      // 2 阿契端着神逸水走过书案：行走时长与台词严格一致
      const fig = k.node('', 'cn-fig');
      const aqi = BZ.Figure ? BZ.Figure.make('aqi') : document.createElement('div');
      aqi.classList.add('walk', 'left'); fig.appendChild(aqi);
      fig.style.transform = 'translate(1240px, 790px)';
      const walkDur = k.voiceDurMs('aqi', '那天夜里，我端着一盏神逸水，从书案边走过——', 3400);
      const cam2 = k.cam({ x: 860, y: 600, z: 1.45 }, walkDur + 300);
      const walkP = k.tween(walkDur, p => { fig.style.transform = `translate(${k.lerp(1240, 930, p)}px, 790px)`; }, k.ease.lin);
      await k.speak('那天夜里，我端着一盏神逸水，从书案边走过——', { pause: 350 });
      await Promise.all([cam2, walkP]);
      aqi.classList.remove('walk');

      k.chapter('打翻神逸水');
      // 一绊：先静场、慢镜头泼水，水落书页后一声清脆水滴，再接台词（音轨绝不打架）
      k.sound('clap', true);
      await k.tween(280, p => { fig.style.transform = `translate(${930 - p * 30}px, 790px) rotate(${-p * 14}deg)`; }, k.ease.out);
      k.pauseBgm(true);
      k.slowmo(.25);
      k.emit(55, () => ({ x: 885 + Math.random() * 16, y: 625 + Math.random() * 10, vx: -1.8 - Math.random() * 2.6, vy: -2.6 - Math.random() * 2.2, g: .16, r: 1.6 + Math.random() * 2.4,
        life: 320, c: 'rgba(205,238,248,.95)', streak: 1.6, ts: .25 }));
      k.emit(18, () => ({ x: 885, y: 625, vx: -1 - Math.random() * 3, vy: -3.2 - Math.random() * 2, g: .16, r: 5 + Math.random() * 4, life: 320, c: 'rgba(190,230,245,.7)', glow: true, a: .35, ts: .25 }));
      await k.cam({ x: 760, y: 590, z: 2.25 }, 2100);

      // 3 水落书页——清滴落纸、墨渍晕开，然后阿契开口
      k.slowmo(1);
      await k.wait(280);
      k.sound('drip');
      k.shake(12, 480);
      bookGlow.style.opacity = 0;
      await k.wait(380);
      k.pauseBgm(false);
      const spreadDur = k.voiceDurMs('aqi', '神逸水泼上书页，字，全化开了。', 2600) + 700;
      const spreadP = k.inkSpread(742, 600, spreadDur, 420);
      await k.speak('神逸水泼上书页，字，全化开了。', { pause: 700 });
      await spreadP;

      k.chapter('异兽出逃');
      // 4 异兽逐只逃出：三只黑影顺着台词节奏起飞（不再叠三声毛笔杂音，也不叠夜啼抢台词）
      const flyers = [
        { src: beast('paoxiao'), to: [140, 140], c: [420, 300], s1: 2.4, r1: -18 },
        { src: beast('jiuweihu'), to: [1500, 120], c: [1100, 260], s1: 2.6, r1: 16 },
        { src: beast('qingji'), to: [1350, 20], c: [900, 200], s1: 1.8, r1: 30 },
      ];
      const escDur = k.voiceDurMs('aqi', '书里的异兽，一只接一只，逃到了人间。', 3000);
      const escCam = k.cam({ x: 780, y: 470, z: 1.05 }, escDur + 700, k.ease.out);
      // 墨渍别把飞出的影子吞掉：墨淡一些、书房留一层光
      k.inkFade(.55, 600);
      k.filter('brightness(.72) saturate(.8)', 500);
      const flyTask = (async () => {
        const gap = Math.max(550, Math.round(escDur / 3.6));
        for (const f of flyers) {
          if (k.ended) break;
          const im = k.img(f.src, { cls: 'cn-shadow bright', w: 250, top: true });
          k.fly(im, [742, 590], f.c, f.to, 1500, { s0: .15, s1: f.s1, r0: 0, r1: f.r1, fade: true, trail: 'rgba(95,160,138,.8)', e: k.ease.in });
          await k.wait(gap);
        }
      })();
      await k.speak('书里的异兽，一只接一只，逃到了人间。', { pause: 650 });
      await Promise.all([escCam, flyTask]);
      lamp.style.transition = 'opacity .35s'; lamp.style.opacity = 0;
      k.filter('brightness(.5) saturate(.6) hue-rotate(-8deg)', 400);
      k.sound('clap', true);
      await k.wait(850);

      k.chapter('黄帝震怒');
      // 5 黄帝震怒：先一声沉锣立威，待余韵稍缓再出竖排红字并同步配音，停留足够从容
      await k.black(true, 380);
      k.clearInk(); k.clear();
      k.scene('tent', { filter: 'brightness(.18) sepia(.6) hue-rotate(-30deg) saturate(2)' });
      k.cam({ x: 800, y: 450, z: 1.1 });
      await k.black(false, 80);
      k.sound('gong', true); k.shake(16, 550);
      k.tint('radial-gradient(ellipse at 50% 50%, rgba(184,50,42,.35), rgba(60,8,6,.75))', 260);
      await k.wait(650);
      const wrathDur = Math.max(3000, k.voiceDurMs('aqi', '黄帝震怒，要治我的罪。', 2600));
      const wrathCam = k.cam({ x: 800, y: 450, z: 1.24 }, wrathDur + 800, k.ease.out);
      k.inkShow('黄帝震怒', { big: true, red: true, x: 930, y: 170, per: 160, delay: 0 });
      k.inkShow('欲罚阿契', { x: 760, y: 250, per: 140, delay: 900 });
      await k.speak('黄帝震怒，要治我的罪。', { minMs: 2800, pause: 850 });
      await k.clearText(650);
      await wrathCam;

      k.chapter('白泽赐笔');
      // 6 白泽求情、赐笔：两句配音各带一组竖排墨字，从容展开、说完再淡出
      k.tint('', 600);
      k.clear();
      const bz = k.img(A + 'art/por/baize.png', { x: 659, y: 148, w: 440, cls: 'cn-baize', op: 0 });
      k.cam({ x: 800, y: 380, z: 1.18 });
      bz.style.transition = 'opacity 1.6s'; bz.style.opacity = .68;
      await k.wait(500);
      const eye = k.glow(800, 300, 40, 'rgba(255,230,170,.95)', 0);
      eye.style.transition = 'opacity .7s'; eye.style.opacity = 1;
      k.sound('gong', false);
      await k.wait(650);

      const d6a = k.voiceDurMs('aqi', '白泽替我求情：书是他弄丢的，就让他去找回来。', 4000);
      const d6b = k.voiceDurMs('aqi', '它拔下一根白毫给我做笔：看清它是什么，写下它的名字，它就回到书里。', 5800);
      const bzCam = k.cam({ x: 800, y: 330, z: 1.48 }, d6a + d6b + 2600);

      k.inkShow('白泽求情', { x: 1200, y: 160, per: 140, delay: 80 });
      k.inkShow('书是他弄丢的', { x: 1110, y: 200, per: 120, delay: Math.round(d6a * 0.34) });
      k.inkShow('便让他去找回来', { x: 1030, y: 200, per: 120, delay: Math.round(d6a * 0.64) });
      await k.speak('白泽替我求情：书是他弄丢的，就让他去找回来。', { pause: 800 });
      await k.clearText(550);

      k.inkShow('赐白泽笔一支', { x: 480, y: 180, per: 140, delay: 120, seal: '笔' });
      k.inkShow('看清其形　写定其名', { x: 390, y: 180, per: 130, delay: Math.round(d6b * 0.42) });
      await k.speak('它拔下一根白毫给我做笔：看清它是什么，写下它的名字，它就回到书里。', { pause: 850 });
      await k.clearText(650);
      await bzCam;

      await k.black(true, 700);
    },

    /* 序章（下）：授笔、领书之后，一道墨痕落进钩吾山脚——出发去丘下村，定下这一夜的题目 */
    async depart(k) {
      ['第一只的踪迹，落在钩吾山下的丘下村。', '天亮之前，查清它是什么，写下它的名字。'].forEach(t => BZ.Voice && BZ.Voice.preload && BZ.Voice.preload('aqi', t));
      k.bars(true);
      k.chapter('墨痕落村');
      // 7 夜空下的群山：墨痕落入钩吾山脚——丘下村，钟声落地后再报地名并缓缓亮出卷题
      k.clear();
      k.scene('map', { filter: 'brightness(1.05)' });
      k.cam({ x: 700, y: 320, z: 1.35 });
      k.glow(1050, 190, 140, 'rgba(223,230,234,.5)', .5);
      await k.black(false, 550);
      const star = k.node('', 'cn-dot', true); star.style.opacity = 1;
      const d7 = k.voiceDurMs('aqi', '第一只的踪迹，落在钩吾山下的丘下村。', 3400);
      const pan7 = k.cam({ x: 1080, y: 520, z: 1.15 }, d7 + 2600);
      await k.fly(star, [600, 150], [1150, 200], [1262, 612], 1600, { s0: 1, s1: .6, trail: 'rgba(120,200,170,.9)', e: k.ease.in });
      k.sound('gong', false);
      k.glow(1262, 612, 90, 'rgba(120,210,180,.8)', .9, { flicker: true });
      k.shake(6, 300);
      await k.wait(450);
      k.title('钩吾山 · 丘下村', '《山海经 · 北次二经》', true);
      await k.speak('第一只的踪迹，落在钩吾山下的丘下村。', { pause: 1100 });
      k.title('', '', false);
      await pan7;
      await k.wait(400);

      k.chapter('天亮之前');
      // 收束定题：配完整配音 + 竖排大字
      await k.black(true, 550);
      k.clear();
      await k.black(false, 80);
      k.sound('gong', true);
      await k.wait(650);
      k.title('天亮之前', '查清它是什么 · 写下它的名字', true);
      await k.speak('天亮之前，查清它是什么，写下它的名字。', { subtitle: false, pause: 950, minMs: 3200 });
      k.title('', '', false);
      await k.black(true, 700);
    },

    /* 尾声：四个结局之后都放。从丘下村走出来，直接对玩家说话——
     * arg 是结局代号 zheng / yuan / cuo / shi，只决定开头和结尾那两段怎么接。
     * 刻意不配音、不配乐、不要立绘，只有黑底、白字和一点风声。 */
    async coda(k, kind) {
      const OPEN = {
        zheng: ['你看清了，才落的笔。', '——可大多数名字，不是这么写下来的。'],
        yuan: ['你写下的每一个字都是真的：她是九尾狐。', '——她也救了那个孩子。'],
        cuo: ['你指错了人。', '它还站在村里，笑着，跟大家一起举火把。'],
        shi: ['你没能写下它的名字。', '可村里人已经写好了一个——写在绥娘身上。'],
      };
      const LAST = kind === 'zheng' ? '一万一千五百二十个名字。今夜，收回一个。' : '一万一千五百二十个名字。今夜，一个也没有收回。';

      // 不用黑底：钩吾山的夜景压暗、慢慢往前推，起一点雾和萤火；字就浮在山水上
      k.bars(false);
      k.clear();
      k.scene('title', { filter: 'brightness(.42) saturate(.75) blur(1.5px)' });
      k.cam({ x: 800, y: 460, z: 1.04 });
      k.tint('radial-gradient(ellipse at 50% 55%, rgba(0,0,0,.05) 30%, rgba(0,0,0,.62) 100%)', 1);
      k.emit(26, () => ({ x: 100 + Math.random() * 1400, y: 300 + Math.random() * 500, vx: (Math.random() - .5) * .25, vy: -.12 - Math.random() * .1,
        r: 1.4 + Math.random() * 1.2, life: 2400, c: 'rgba(210,235,170,.85)', glow: true, a: .55 }));
      // 配乐不停：接着放结局那首（正名是 bgm_end，其余是 bgm_sad），风声压得很低垫在底下
      k.music(kind === 'zheng' ? 'bgm_end' : 'bgm_sad');
      k.wind(true, .012);
      await k.black(false, 700);
      const drift = k.cam({ x: 820, y: 430, z: 1.16 }, 42000, k.ease.lin);

      k.chapter('尾声');
      await k.coda(OPEN[kind] || OPEN.zheng, { rate: .62, hold: 1300 });

      k.chapter('听来的书');
      await k.coda([
        '《山海经》里，每只兽只有一两句话。',
        '写下它们的人，多半没有亲眼见过——那是听来的。',
        '一句听来的话，就定住了一只兽一千年的样子。',
      ], { quote: false, rate: .62, hold: 1500 });

      k.chapter('你也在写');
      await k.coda([
        '你也在写。',
        '一句「我听说」，一条转发，一个「他就是那种人」。',
        '看清了，再落笔。',
      ], { big: true, rate: .7, hold: 2000 });

      k.chapter('一万一千五百二十');
      await k.coda([LAST], { rate: .7, hold: 1600 });

      k.wind(false);
      await Promise.race([drift, k.wait(600)]);
    },

    /* 回溯：真相拼图凑齐一块时放；arg 是 BZ.DATA.TRUTH 里的一条 */
    async truth(k, T) {
      if (BZ.Voice && BZ.Voice.preload) {
        (T.shots || []).forEach(sh => (sh.lines || []).forEach(l => BZ.Voice.preload('aqi', l)));
      }
      k.bars(true);
      k.chapter('卷题');
      k.title('真相 · ' + T.title, '拼图 ' + (BZ.DATA.TRUTH.indexOf(T) + 1) + ' / ' + BZ.DATA.TRUTH.length, true);
      k.sound('gong', false);
      await k.wait(2000);
      k.title('', '', false);
      await k.wait(450);
      await SCRIPTS.shots(k, T.shots);
      await k.black(true, 600);
    },

    // 一组镜头：镜头推拉与物件位移自动匹配该镜所有台词的实际配音总时长，绝不抢跑、不叠刷纸杂音
    async shots(k, list) {
      for (const sh of list) {
        if (k.ended) break;
        k.chapter((sh.lines && sh.lines[0] || '').replace(/[，。——].*$/, '').slice(0, 10) || '镜头');
        await k.black(true, 380);
        k.clear();
        k.scene(sh.bg, { filter: sh.filter || '' });
        (sh.glow || []).forEach(g => k.glow(g[0], g[1], g[2], g[3], g[4] ?? .7, { flicker: true }));
        const imgs = (sh.imgs || []).map(m => Object.assign(k.img('assets/' + m.src, { x: m.x, y: m.y, w: m.w, cls: m.cls, op: m.op }), { _m: m }));
        (sh.figs || []).forEach(f => k.fig(f.id, f.x, f.y, f));
        k.cam(sh.cam[0]);
        await k.black(false, 380);
        // 如有镜头音效，先留短暂空档响起再念台词，避免撞音
        let lead = 0;
        if (sh.sound) { k.sound(sh.sound, 2.2); lead = sh.sound === 'cry' ? 1400 : 550; await k.wait(lead); }
        const totalLineMs = (sh.lines || []).reduce((sum, l) => sum + k.voiceDurMs('aqi', l, 2400) + 950, 0);
        const spanMs = Math.max(sh.ms || 4000, totalLineMs);
        const moves = imgs.filter(im => im._m.move).map(im => k.tween(spanMs, p => { im.style.transform = `translate(${im._m.move[0] * p}px, ${im._m.move[1] * p}px)`; }, k.ease.lin));
        const pan = k.cam(sh.cam[1], spanMs, k.ease.lin);
        for (const l of (sh.lines || [])) {
          if (k.ended) break;
          await k.speak(l, { pause: 600 });
        }
        await pan; await Promise.all(moves);
        k.cap('');
      }
    },

    /* 收束：正名之后，把整件事从头到尾串一遍，再回到白泽身边 */
    async outro(k) {
      const outroLines = [
        '十月，铜矿挖穿了一口老洞。洞里，藏着从书里逃出来的东西。',
        '豆子掉进洞里，是绥娘——一只九尾狐——把他救了出来。',
        '它披着铜生的脸回到村里，嫁祸给绥娘，又害了石伯。',
        '羊身人面，目在腋下——它叫狍鸮。',
        '我用眼睛去看了。看清了，才落笔。',
      ];
      if (BZ.Voice && BZ.Voice.preload) outroLines.forEach(l => BZ.Voice.preload('aqi', l));

      k.bars(true);
      k.chapter('真相');
      k.title('真相', '这一夜发生的事', true);
      k.sound('gong', true);
      await k.wait(1400);
      k.title('', '', false);
      const T = BZ.DATA.TRUTH;
      const pick = id => T.find(t => t.id === id);
      // 收束只留四个快镜头：祸起 → 救子 → 披皮 → 揭脸，最后一句压在揭脸那一镜上
      await SCRIPTS.shots(k, [
        Object.assign({}, pick('kuang').shots[1], { ms: 3200, lines: ['十月，铜矿挖穿了一口老洞。洞里，藏着从书里逃出来的东西。'] }),
        Object.assign({}, pick('douzi').shots[1], { ms: 3000, lines: ['豆子掉进洞里，是绥娘——一只九尾狐——把他救了出来。'] }),
        Object.assign({}, pick('pipi').shots[1], { ms: 3200, lines: ['它披着铜生的脸回到村里，嫁祸给绥娘，又害了石伯。'] }),
        { bg: 'road', filter: 'brightness(1.05) sepia(.25)', cam: [{ x: 800, y: 450, z: 1.05 }, { x: 800, y: 380, z: 1.3 }], ms: 4200,
          imgs: [{ src: 'art/beast/paoxiao.png', x: 560, y: 120, w: 480 }],
          lines: ['羊身人面，目在腋下——它叫狍鸮。', '我用眼睛去看了。看清了，才落笔。'] },
      ]);
      await k.black(true, 650);
    },
  };
  return { play, SCRIPTS };
})();
