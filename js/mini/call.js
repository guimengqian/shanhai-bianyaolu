/* 小游戏 · 卯时呼名：按住「呼」蓄足气力，当众叫破它的真名
 * BZ.Mini.call({ name:'狍鸮' }) → Promise<{ ok:true }>
 * 按住（鼠标/触屏/空格）约 1.8 秒蓄满；松手后力道慢慢回落，可再按。
 */
(function () {
  const U = BZ.MiniUtil;
  const HOLD = 1800, LEAK = .42;          // 蓄满所需毫秒；松手后回落速度（相对蓄力）
  const BEAMS = 6, RINGS = 3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  BZ.Mini.call = function (opts) {
    opts = opts || {};
    const name = Array.from(String(opts.name || '狍鸮')).slice(0, 3);
    const n = name.length || 1;
    const fs = n >= 3 ? 112 : 132, lh = fs + 18;
    const sheetH = n * lh + 56, sheetTop = 372 - sheetH / 2;

    return new Promise(resolve => {
      const rings = Array.from({ length: RINGS }, (_, i) => {
        const r = 86 + i * 13;
        return `<circle class="trk" cx="130" cy="130" r="${r}"/><circle class="arc" data-r="${r}" cx="130" cy="130" r="${r}" transform="rotate(-90 130 130)"/>`;
      }).join('');
      const root = U.root('mini-call', `
        <div class="mini-call-world">
          <img class="mini-call-bg" src="${U.asset('scenes/mine.svg')}" alt="">
          <div class="mini-call-cave"></div>
          <div class="mini-call-beast" style="${opts.beast === false ? 'display:none' : ''}"><img src="${U.asset('creatures/paoxiao.svg')}" alt=""><i class="l"></i><i class="r"></i></div>
          <div class="mini-call-dawn"></div>
          <div class="mini-call-beams">${Array.from({ length: BEAMS }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
          <div class="mini-call-scroll" style="top:${sheetTop - 22}px">
            <div class="rod"></div>
            <div class="sheet" style="height:${sheetH}px">${name.map(c => `<span style="font-size:${fs}px;height:${lh}px">${U.esc(c)}</span>`).join('')}</div>
            <div class="rod"></div>
          </div>
          <div class="mini-call-motes"></div>
        </div>
        <div class="mini-call-flash"></div>
        <div class="mini-title">卯时 · 呼名</div>
        <div class="mini-sub">按住「呼」（或空格）蓄足一口气，叫破它的真名</div>
        <div class="mini-call-btn">
          <svg width="260" height="260" viewBox="0 0 260 260">${rings}</svg>
          <div class="seal"><span>呼</span></div>
        </div>`);
      const $ = s => root.querySelector(s);
      const world = $('.mini-call-world'), bg = $('.mini-call-bg'), dawn = $('.mini-call-dawn'), cave = $('.mini-call-cave');
      const beast = $('.mini-call-beast'), scroll = $('.mini-call-scroll'), sheet = $('.mini-call-scroll .sheet');
      const btn = $('.mini-call-btn'), flash = $('.mini-call-flash');
      const beams = root.querySelectorAll('.mini-call-beams i');
      const arcs = Array.from(root.querySelectorAll('.arc')).map(c => {
        const L = 2 * Math.PI * +c.dataset.r; c.style.strokeDasharray = `${L} ${L}`; c.style.strokeDashoffset = L; return { c, L };
      });

      // 光里浮动的尘
      $('.mini-call-motes').innerHTML = Array.from({ length: 34 }, () =>
        `<b style="left:${(Math.random() * 1600).toFixed(0)}px;top:${(Math.random() * 600).toFixed(0)}px;` +
        `animation-duration:${(4 + Math.random() * 5).toFixed(1)}s;animation-delay:-${(Math.random() * 8).toFixed(1)}s;` +
        `transform:scale(${(.5 + Math.random()).toFixed(2)})"></b>`).join('');

      let p = 0, holding = false, done = false, raf = 0, lastT = 0, rippleT = 0, t0 = performance.now();
      let hinted = false, leakTipped = false, maxP = 0;
      const beamOn = new Array(BEAMS).fill(false);
      const timers = [];

      // ── 声音：锣的泛音 + 人声共鸣，按住时升高，松手渐弱 ──
      let snd = null;
      function soundInit() {
        if (snd) return;
        try {
          BZ.Audio.ensure(); const ac = BZ.Audio.ctx, t = ac.currentTime;
          const master = ac.createGain(); master.gain.value = 0; master.connect(BZ.Audio.out);
          const nodes = [];
          const partials = [1, 1.48, 2.03, 2.74, 3.6].map((r, i) => {
            const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = 98 * r;
            const g = ac.createGain(); g.gain.value = .32 / (i + 1.3);
            // 慢慢拍动的泛音
            const lfo = ac.createOscillator(); lfo.frequency.value = .7 + i * .37;
            const lg = ac.createGain(); lg.gain.value = .1 / (i + 1.3);
            lfo.connect(lg); lg.connect(g.gain);
            o.connect(g); g.connect(master); o.start(t); lfo.start(t);
            nodes.push(o, lfo);
            return { o, r };
          });
          const voice = ac.createOscillator(); voice.type = 'sawtooth'; voice.frequency.value = 110;
          const vib = ac.createOscillator(); vib.frequency.value = 5.4;
          const vg = ac.createGain(); vg.gain.value = 2.5; vib.connect(vg); vg.connect(voice.frequency);
          const vgain = ac.createGain(); vgain.gain.value = .5;
          const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
          voice.connect(lp);
          const formants = [[520, 6, .9], [880, 7, .55], [2400, 9, .18]].map(([f, q, a]) => {
            const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
            const g = ac.createGain(); g.gain.value = a;
            lp.connect(b); b.connect(g); g.connect(vgain);
            return b;
          });
          vgain.connect(master);
          // 风声：从洞口卷出来的气流
          const wind = ac.createBufferSource(); wind.buffer = BZ.Audio.noise(3); wind.loop = true;
          const wf = ac.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = .6;
          const wg = ac.createGain(); wg.gain.value = 0;
          wind.connect(wf); wf.connect(wg); wg.connect(BZ.Audio.out);
          voice.start(t); vib.start(t); wind.start(t);
          nodes.push(voice, vib, wind);
          snd = { ac, master, partials, voice, formants, lp, wf, wg, nodes };
        } catch (e) { snd = null; }
      }
      function soundTick() {
        if (!snd) return;
        const t = snd.ac.currentTime, k = p;
        const lvl = holding ? .06 + .34 * k * k + .06 * k : 0;
        snd.master.gain.setTargetAtTime(lvl, t, holding ? .07 : .35);
        snd.partials.forEach(({ o, r }) => o.frequency.setTargetAtTime(98 * r * (1 + k * .9), t, .06));
        snd.voice.frequency.setTargetAtTime(104 + k * 120, t, .06);
        snd.lp.frequency.setTargetAtTime(900 + k * 2600, t, .08);
        snd.formants[0].frequency.setTargetAtTime(480 + k * 260, t, .1);
        snd.formants[1].frequency.setTargetAtTime(820 + k * 420, t, .1);
        snd.wf.frequency.setTargetAtTime(380 + k * 1400, t, .1);
        snd.wg.gain.setTargetAtTime(holding ? .02 + k * .16 : 0, t, holding ? .1 : .4);
      }
      function whoosh() {
        if (!snd) return;
        const ac = snd.ac, t = ac.currentTime;
        const s = ac.createBufferSource(); s.buffer = BZ.Audio.noise(.7);
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
        f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(400, t + .6);
        const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .08); g.gain.exponentialRampToValueAtTime(.0001, t + .65);
        s.connect(f); f.connect(g); g.connect(BZ.Audio.out); s.start(t); s.stop(t + .7);
      }
      function soundOff(fade) {
        if (!snd) return;
        const s = snd; snd = null;
        const t = s.ac.currentTime;
        s.master.gain.cancelScheduledValues(t); s.master.gain.setTargetAtTime(0, t, fade ? .25 : .02);
        s.wg.gain.cancelScheduledValues(t); s.wg.gain.setTargetAtTime(0, t, fade ? .3 : .02);
        const stopAt = t + (fade ? 1.4 : .1);
        s.nodes.forEach(o => { try { o.stop(stopAt); } catch (e) {} });
      }

      // ── 输入 ──
      function press() {
        if (done || holding) return;
        soundInit();
        holding = true; btn.classList.add('hold');
        BZ.Audio.clap();
      }
      function release() {
        if (!holding) return;
        holding = false; btn.classList.remove('hold');
        if (!done && p > .25 && !leakTipped) { leakTipped = true; U.tip(root, '气泄了——再按住，一口气呼到底'); }
      }
      btn.addEventListener('pointerdown', e => {
        e.preventDefault();
        try { btn.setPointerCapture(e.pointerId); } catch (er) {}
        press();
      });
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
      const kd = e => { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) press(); } };
      const ku = e => { if (e.code === 'Space') { e.preventDefault(); release(); } };
      window.addEventListener('keydown', kd);
      window.addEventListener('keyup', ku);

      // 呼气的涟漪
      function ripple() {
        const r = document.createElement('i'); r.className = 'mini-call-ripple';
        r.style.setProperty('--s', (1.6 + p * 1.8).toFixed(2));
        root.appendChild(r);
        timers.push(setTimeout(() => r.remove(), 1100));
      }

      function frame(t) {
        raf = requestAnimationFrame(frame);
        const dt = Math.min(50, t - (lastT || t)) || 16; lastT = t;
        if (!done) {
          if (holding) p = Math.min(1, p + dt / HOLD);
          else p = Math.max(0, p - dt / HOLD * LEAK);
          maxP = Math.max(maxP, p);
        }
        const k = p, e2 = k * k;
        // 圆环一圈圈填满
        arcs.forEach(({ c, L }, i) => {
          const f = clamp(k * RINGS - i, 0, 1);
          c.style.strokeDashoffset = (L * (1 - f)).toFixed(1);
          c.classList.toggle('full', f >= 1);
        });
        // 晨光一道道压下来
        beams.forEach((b, i) => {
          const on = k > (i + .6) / (BEAMS + .6);
          if (on !== beamOn[i]) { beamOn[i] = on; b.classList.toggle('on', on); if (on && holding) whoosh(); }
        });
        root.style.setProperty('--p', k.toFixed(3));
        bg.style.filter = `brightness(${(.42 + .5 * k).toFixed(3)}) saturate(${(.75 + .35 * k).toFixed(3)})`;
        dawn.style.opacity = (.45 + .55 * k).toFixed(3);
        cave.style.opacity = ((1 - k) * (.75 + .25 * Math.sin(t / 380))).toFixed(3);
        const bk = clamp((k - .2) / .8, 0, 1);
        if (!done) {
          beast.style.opacity = (bk * .92).toFixed(3);
          beast.style.transform = `translate(-50%,0) translateY(${((1 - bk) * 150).toFixed(1)}px) scale(${(.82 + .18 * bk).toFixed(3)})`;
        }
        sheet.style.transform = `scale(${(1 + .2 * e2).toFixed(3)})`;
        scroll.style.setProperty('--glow', (k * 46).toFixed(1) + 'px');
        // 震动随蓄力加剧
        const amp = done ? 0 : (holding ? .6 + e2 * 10 : e2 * 3);
        world.style.transform = amp > .05 ? `translate(${((Math.random() - .5) * 2 * amp).toFixed(1)}px,${((Math.random() - .5) * 2 * amp).toFixed(1)}px)` : '';
        if (holding && t - rippleT > 300 - 140 * k) { rippleT = t; ripple(); }
        soundTick();
        if (!done && p >= 1) burst();
        if (!done && !hinted && performance.now() - t0 > 20000) {
          hinted = true; U.tip(root, '按住「呼」别松手，等三圈都满', 3600);
        }
      }

      async function burst() {
        done = true; holding = false;
        btn.classList.remove('hold'); btn.classList.add('fire');
        BZ.Audio.gong(true);
        soundOff(true);
        flash.classList.add('on');
        root.classList.add('fired');
        beast.style.transition = 'opacity 1.2s, transform 1.4s, filter 1.4s';
        beast.style.transform = 'translate(-50%,0) translateY(-10px) scale(1.02)';
        beast.style.opacity = '1';
        await U.wait(1500);
        finish();
      }

      function finish() {
        if (root.dataset.end) return;
        root.dataset.end = 1;
        done = true;
        cancelAnimationFrame(raf);
        timers.forEach(clearTimeout);
        soundOff(false);
        window.removeEventListener('keydown', kd);
        window.removeEventListener('keyup', ku);
        BZ.Mini._active = null;
        root.remove();
        resolve({ ok: true });
      }

      BZ.Mini._active = {
        name: 'call',
        solve() { finish(); },
        state() { return { p, holding, done }; },
      };
      raf = requestAnimationFrame(frame);
    });
  };
})();
