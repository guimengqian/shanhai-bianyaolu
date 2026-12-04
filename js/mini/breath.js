/* 小游戏 · 屏息藏身：躲在岩后，狍鸮停下来嗅的时候屏住呼吸
 * BZ.Mini.breath({ sniffs:3, maxHeard:2 }) → Promise<{ ok, heard, time }>
 * 按住（鼠标/触屏/空格）= 屏息，松开 = 换气；一口气憋到底会自己喘出来。
 * 它停步、扭头、哭声一断 —— 接着就要嗅；嗅的时候你在喘气，就会被听见。
 * 躲过 sniffs 次 = 成功（它退回洞里）；被听见 maxHeard 次 = 失败（九尾之影把它吓退）。两种都继续剧情。
 */
(function () {
  const U = BZ.MiniUtil;
  const HOLD_MAX = 7, RECOVER = 2.4, GASP = 1.4;   // 一口气最多憋几秒；从空到满回气几秒；喘出来后几秒内憋不住
  const WARN = 1.7, AFTER = 1.1, BW = 640;         // 嗅前预兆时长；嗅完的余韵；怪物图基准边长
  const CAVE_X = 790, HAND = { x: 742, y: 560 };   // 洞口中线；岩边那只手（呵气从这里冒出来）
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const ease = (cur, tgt, k, dt) => cur + (tgt - cur) * (1 - Math.exp(-k * dt));

  // 前景大岩石 + 岩边握笔的手（只暗示阿契躲在这里）
  function rockSVG(uid) {
    return `<svg class="mini-breath-rock" viewBox="0 0 1600 900" width="1600" height="900">
      <defs>
        <filter id="brRough${uid}" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="7"/>
          <feDisplacementMap in="SourceGraphic" scale="9"/>
        </filter>
        <linearGradient id="brSkin${uid}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#2a1d16"/><stop offset=".55" stop-color="#6b5040"/><stop offset="1" stop-color="#8a6a54"/>
        </linearGradient>
        <linearGradient id="brArm${uid}" x1="0" y1="1" x2="1" y2="0">
          <stop offset=".25" stop-color="#0d0b0a"/><stop offset="1" stop-color="#4a3626"/>
        </linearGradient>
      </defs>
      <g filter="url(#brRough${uid})">
        <path fill="#0d0b0a" stroke="#8a5a3b" stroke-width="2" stroke-linejoin="round"
          d="M-30 920 L-30 470 C20 446 70 430 128 428 C176 392 246 366 318 372 C392 352 462 380 516 414
             C578 428 636 474 684 520 C724 558 748 598 758 648 C770 708 800 774 832 828 C850 858 862 884 868 920 Z"/>
        <path fill="none" stroke="#2a1d16" stroke-width="2.4" stroke-linecap="round"
          d="M210 470 C250 520 236 580 286 640 M286 640 C300 690 280 760 300 830 M420 440 C460 486 450 540 490 590
             M560 520 C590 580 620 610 640 700 M120 560 C150 610 140 690 176 760 M380 600 C420 640 400 720 440 780"/>
        <path fill="none" stroke="#1d1612" stroke-width="7" stroke-linecap="round" opacity=".9"
          d="M60 520 L118 506 M300 420 L372 410 M470 470 L528 488 M200 640 L240 646 M520 660 L566 676"/>
      </g>
      <!-- 岩顶几丛枯草 -->
      <g fill="none" stroke="#5a3e2c" stroke-width="1.6" stroke-linecap="round" opacity=".85">
        <path d="M300 374 C296 350 286 336 272 326 M308 372 C310 346 318 330 332 318 M316 374 C322 356 336 348 350 346"/>
        <path d="M150 430 C146 410 138 398 126 392 M158 428 C162 408 172 396 186 390"/>
        <path d="M560 432 C560 412 566 398 578 388 M552 430 C546 414 536 406 524 402"/>
      </g>
      <!-- 握笔的手：从岩后伸出来扣住岩棱，手腕隐进暗处 -->
      <g class="mini-breath-hand">
        <path d="M600 742 C632 708 664 676 698 646 L712 672 C680 700 650 728 620 760 Z" fill="url(#brArm${uid})"/>
        <path d="M660 694 C672 682 686 668 700 656 L708 672 C696 684 682 698 670 710 Z" fill="#3a2a1f" stroke="#8a5a3b" stroke-width="1.4" stroke-linejoin="round"/>
        <g class="mini-breath-brush">
          <path d="M690 660 L806 712" stroke="#1a1414" stroke-width="7" stroke-linecap="round"/>
          <path d="M690 660 L806 712" stroke="#8a5a3b" stroke-width="4" stroke-linecap="round"/>
          <path d="M804 704 C818 708 836 718 846 728 C832 728 814 724 802 718 Z" fill="#efe3cc" stroke="#1a1414" stroke-width="1.2" stroke-linejoin="round"/>
        </g>
        <path d="M698 612 C710 598 730 590 746 592 L754 652 C742 664 722 670 708 664 C698 648 694 628 698 612 Z" fill="url(#brSkin${uid})" stroke="#1a1414" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M712 616 C718 630 720 644 718 656 M724 610 C730 626 732 640 730 654" fill="none" stroke="#2a1d16" stroke-width="1" stroke-linecap="round" opacity=".7"/>
        <g class="mini-breath-fingers" fill="#7d604c" stroke="#1a1414" stroke-width="1.5" stroke-linejoin="round">
          <path d="M738 594 C748 584 764 584 770 592 C774 598 770 606 762 606 L744 608 Z"/>
          <path d="M742 610 C754 604 772 606 777 614 C779 620 774 626 766 626 L746 628 Z"/>
          <path d="M744 630 C756 624 771 628 774 636 C776 642 770 646 764 646 L748 648 Z"/>
          <path d="M746 650 C755 646 767 650 769 657 C769 663 763 665 757 665 L748 665 Z"/>
          <path d="M706 660 C722 652 744 656 752 668 C754 676 744 678 736 676 C724 674 714 670 704 670 Z"/>
        </g>
        <!-- 洞里的铜绿光擦亮指尖 -->
        <path d="M768 594 C772 598 772 602 768 605 M775 614 C778 618 777 622 773 625 M772 636 C774 640 773 643 770 645"
          fill="none" stroke="#5fa08a" stroke-width="1.4" stroke-linecap="round" opacity=".6"/>
      </g>
    </svg>`;
  }

  BZ.Mini.breath = function (opts) {
    opts = opts || {};
    const NEED = Math.max(1, opts.sniffs || 3), MAX_HEARD = Math.max(1, opts.maxHeard || 2);
    const A = window.BZ && BZ.Audio;
    const uid = (BZ.Mini.breath._n = (BZ.Mini.breath._n || 0) + 1);

    return new Promise(resolve => {
      const R = 52, L = 2 * Math.PI * R;
      const root = U.root('mini-breath', `
        <div class="mini-breath-world">
          <img class="mini-breath-bg" src="${U.asset('scenes/mine.svg')}" alt="">
          <div class="mini-breath-moon"></div>
          <div class="mini-breath-cave"></div>
          <img class="mini-breath-fox" src="${U.asset('creatures/jiuweihu_shadow.svg')}" alt="">
          <div class="mini-breath-beast"><img src="${U.asset('creatures/paoxiao.svg')}" alt=""><i class="l"></i><i class="r"></i></div>
          ${rockSVG(uid)}
          <div class="mini-breath-puffs"></div>
        </div>
        <div class="mini-breath-vig"></div>
        <div class="mini-breath-hurt"></div>
        <div class="mini-breath-qi">
          <svg width="200" height="200" viewBox="0 0 200 200">
            <defs>
              <radialGradient id="brPaper${uid}" cx=".45" cy=".4"><stop offset="0" stop-color="#efe3cc"/><stop offset=".75" stop-color="#e4d3b4"/><stop offset="1" stop-color="#c9b08a"/></radialGradient>
              <filter id="brInk${uid}" x="-10%" y="-10%" width="120%" height="120%">
                <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="3"/>
                <feDisplacementMap in="SourceGraphic" scale="6"/>
              </filter>
            </defs>
            <circle cx="100" cy="100" r="74" fill="url(#brPaper${uid})" stroke="#1a1414" stroke-width="2"/>
            <circle cx="100" cy="100" r="68" fill="none" stroke="rgba(184,50,42,.45)" stroke-width="1.2"/>
            <circle class="trk" cx="100" cy="100" r="${R}" filter="url(#brInk${uid})"/>
            <circle class="arc" cx="100" cy="100" r="${R}" transform="rotate(-90 100 100)" filter="url(#brInk${uid})"
              style="stroke-dasharray:${L.toFixed(1)} ${L.toFixed(1)}"/>
          </svg>
          <span>息</span>
        </div>
        <div class="mini-title">屏息 · 藏身</div>
        <div class="mini-sub">按住鼠标或空格屏住气，松开换气 —— 它停下来嗅时，千万别出声</div>`);
      const $ = s => root.querySelector(s);
      const world = $('.mini-breath-world'), bg = $('.mini-breath-bg'), cave = $('.mini-breath-cave'), vig = $('.mini-breath-vig');
      const beastEl = $('.mini-breath-beast'), fox = $('.mini-breath-fox'), moon = $('.mini-breath-moon'), hurt = $('.mini-breath-hurt');
      const hand = $('.mini-breath-hand'), brush = $('.mini-breath-brush'), puffs = $('.mini-breath-puffs');
      const qi = $('.mini-breath-qi'), arc = $('.mini-breath-qi .arc'), qiChar = $('.mini-breath-qi span');

      // ── 状态 ──
      const t0 = performance.now();
      let raf = 0, lastT = 0, now = 0, done = false;
      let air = 1, holding = false, holdStart = 0, gaspUntil = -9, nextPuff = 1.2;
      let heard = 0, dodged = 0, sniffIdx = 0, heardThis = false;
      let warnK = 0, beatK = 0, nextBeat = .6, bpm = 64, holdK = 0;
      const tipped = new Set();
      const timers = [];
      const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
      const tipOnce = (key, msg, ms) => { if (tipped.has(key)) return; tipped.add(key); U.tip(root, msg, ms); };

      // 怪物：x 是脚下中线，z 是远近（0 洞口 → 1 贴着岩石）
      const B = { x: CAVE_X, z: 0, tx: CAVE_X, tz: 0, op: 0, turn: 0, lean: 0, jerk: 0, jump: 0, phase: 0, dir: 0, idle: 0, cryAt: .5 };
      const S = { st: 'emerge', t: 0, dur: 2.6 };
      function setState(st, dur) { S.st = st; S.t = 0; S.dur = dur || 0; }
      // 每嗅一次、每被听见一次，它都更近一点
      const zBase = () => clamp(.1 + .25 * sniffIdx + .18 * heard, 0, .86);
      function pickTarget() {
        const tz = clamp(zBase() + rand(-.05, .08), 0, .9);
        const lo = 860 - 30 * tz, hi = 1340 - 300 * tz;
        let tx = rand(lo, hi);
        if (Math.abs(tx - B.x) < 160) tx = B.x > (lo + hi) / 2 ? lo + rand(0, 60) : hi - rand(0, 60);
        B.tx = tx; B.tz = tz;
      }

      // ── 声音：心跳、它的哭、你的喘息，全部现场合成；没有 BZ.Audio 就静默 ──
      let snd = null;
      function soundInit() {
        if (snd || !A) return;
        try {
          A.ensure(); const ac = A.ctx; if (!ac) return;
          const t = ac.currentTime;
          const master = ac.createGain(); master.gain.value = 0; master.gain.setTargetAtTime(1, t, .4); master.connect(A.out);
          // 屏息久了耳朵里嗡嗡的：外面的声音被闷住
          const muffle = ac.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 7000; muffle.connect(master);
          const cryBus = ac.createGain(); cryBus.gain.value = .4; cryBus.connect(muffle);
          // 洞里卷出来的低风
          const drone = ac.createBufferSource(); drone.buffer = A.noise(4); drone.loop = true;
          const dl = ac.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 170;
          const dg = ac.createGain(); dg.gain.value = .16;
          drone.connect(dl); dl.connect(dg); dg.connect(muffle); drone.start(t);
          snd = { ac, master, muffle, cryBus, drone, live: new Set(), cries: new Set() };
        } catch (e) { snd = null; }
      }
      function track(node, at) {
        snd.live.add(node);
        node.onended = () => { if (snd) snd.live.delete(node); };
        node.start(at);
        return node;
      }
      // 心跳：一重一轻两下闷响
      function heartbeat(vol) {
        if (!snd) return;
        const ac = snd.ac, t = ac.currentTime;
        [[0, 1], [.17, .62]].forEach(([d, k]) => {
          const o = ac.createOscillator(); o.type = 'sine';
          o.frequency.setValueAtTime(68, t + d); o.frequency.exponentialRampToValueAtTime(36, t + d + .14);
          const g = ac.createGain(); g.gain.setValueAtTime(.0001, t + d);
          g.gain.exponentialRampToValueAtTime(vol * k, t + d + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d + .22);
          o.connect(g); g.connect(snd.master); track(o, t + d); o.stop(t + d + .25);
        });
      }
      // 它的哭：仿 BZ.Audio.cry，但走自己的总线，能随远近变响、能一下掐断
      function cry(dur, vol, pitch) {
        if (!snd) return;
        const ac = snd.ac, t = ac.currentTime, p = pitch || 1;
        const out = ac.createGain(); out.gain.setValueAtTime(.0001, t); out.connect(snd.cryBus);
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100 * p; f.Q.value = 3; f.connect(out);
        const nodes = [];
        [0, 7].forEach(det => {
          const o = ac.createOscillator(); o.type = 'sawtooth'; o.detune.value = det;
          const lfo = ac.createOscillator(); lfo.frequency.value = 6.5;
          const lg = ac.createGain(); lg.gain.value = 25; lfo.connect(lg); lg.connect(o.frequency);
          for (let s = 0; s < dur; s += 1.3) {
            o.frequency.setValueAtTime(520 * p, t + s);
            o.frequency.linearRampToValueAtTime(760 * p, t + s + .35);
            o.frequency.linearRampToValueAtTime(430 * p, t + s + 1.1);
          }
          o.connect(f); track(o, t); track(lfo, t); o.stop(t + dur); lfo.stop(t + dur);
          nodes.push(o, lfo);
        });
        for (let s = 0; s < dur; s += 1.3) {
          out.gain.setValueAtTime(.0001, t + s);
          out.gain.exponentialRampToValueAtTime(.16 * vol, t + s + .2);
          out.gain.exponentialRampToValueAtTime(.0001, t + s + 1.15);
        }
        const c = { out, nodes, end: t + dur };
        snd.cries.add(c);
        nodes[0].addEventListener('ended', () => snd && snd.cries.delete(c));
      }
      // 哭声骤停
      function hush() {
        if (!snd) return;
        const t = snd.ac.currentTime;
        snd.cries.forEach(c => {
          c.out.gain.cancelScheduledValues(t); c.out.gain.setTargetAtTime(.0001, t, .04);
          c.nodes.forEach(o => { try { o.stop(t + .25); } catch (e) {} });
        });
        snd.cries.clear();
      }
      // 噪声片段：它的嗅、你的呼吸
      function noiseBurst(dur, f0, f1, q, vol, atk, dest) {
        if (!snd) return;
        const ac = snd.ac, t = ac.currentTime;
        const s = ac.createBufferSource(); s.buffer = A.noise(dur + .05);
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
        f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
        const g = ac.createGain(); g.gain.setValueAtTime(.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + dur * atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(dest || snd.master); track(s, t); s.stop(t + dur + .05);
      }
      const sniffSound = () => snd && noiseBurst(.24, 2400, 1300, 1.4, .07 + .1 * B.z, .3, snd.cryBus);
      const breathSound = v => noiseBurst(.7, 700, 450, .8, v, .35);
      function gaspSound() {
        noiseBurst(.32, 1300, 2100, 1.1, .2, .5);
        later(() => noiseBurst(.8, 900, 420, .9, .16, .2), 330);
      }
      // 被听见时的一声闷击
      function thud() {
        if (!snd) return;
        const ac = snd.ac, t = ac.currentTime;
        const o = ac.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + .4);
        const g = ac.createGain(); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.0001, t + .6);
        o.connect(g); g.connect(snd.master); track(o, t); o.stop(t + .65);
      }
      function soundTick(dt) {
        if (!snd) return;
        const t = snd.ac.currentTime;
        snd.cryBus.gain.setTargetAtTime(.3 + .9 * B.z, t, .2);
        snd.muffle.frequency.setTargetAtTime(holding ? 2200 - 1700 * holdK : 7000, t, holding ? .5 : .15);
      }
      function soundOff() {
        if (!snd) return;
        const s = snd; snd = null;
        const t = s.ac.currentTime;
        s.master.gain.cancelScheduledValues(t); s.master.gain.setTargetAtTime(0, t, .12);
        try { s.drone.stop(t + .6); } catch (e) {}
        s.live.forEach(n => { try { n.stop(t + .6); } catch (e) {} });
        setTimeout(() => { try { s.master.disconnect(); } catch (e) {} }, 900);
      }

      // ── 呵气：岩边冒出的白汽，喘得越凶越大 ──
      function puff(size, n) {
        for (let i = 0; i < (n || 1); i++) {
          const p = document.createElement('i');
          p.style.left = (HAND.x + rand(-14, 10)).toFixed(0) + 'px';
          p.style.top = (HAND.y + rand(-10, 10)).toFixed(0) + 'px';
          p.style.setProperty('--s', (size * rand(.8, 1.2)).toFixed(2));
          p.style.setProperty('--dx', rand(30, 90).toFixed(0) + 'px');
          p.style.setProperty('--dy', rand(-150, -90).toFixed(0) + 'px');
          p.style.animationDelay = (i * .14).toFixed(2) + 's';
          puffs.appendChild(p);
          later(() => p.remove(), 2600 + i * 140);
        }
      }

      // ── 输入 ──
      function press() {
        if (done || holding) return;
        soundInit();
        if (now < gaspUntil) return;              // 还在喘，憋不住
        holding = true; holdStart = now;
        root.classList.add('hold');
      }
      function release(forced) {
        if (!holding) return;
        holding = false;
        root.classList.remove('hold');
        if (forced || done) return;
        const held = now - holdStart;
        // 憋久了松口，免不了吐一口长气
        if (held > 1.2) { puff(.9 + (1 - air) * .6, 1); breathSound(.03 + (1 - air) * .05); nextPuff = now + 1.6; }
      }
      function gasp() {
        release(true);
        gaspUntil = now + GASP;
        root.classList.add('gasp');
        later(() => root.classList.remove('gasp'), GASP * 1000);
        puff(1.7, 3); gaspSound();
        nextPuff = now + GASP + .6;
        if (S.st === 'roam' && B.op > .5) {
          // 喘得太响：它停下了
          tipOnce('gasproam', '喘得太响——它停下了……', 2600);
          startWarn();
        } else if (S.st === 'roam' || S.st === 'after' || S.st === 'heard') tipOnce('gasp', '憋不住了——别一直憋着，它没停下就松口换气', 3200);
      }
      const onDown = e => {
        if (e.button > 0) return;
        e.preventDefault();
        try { root.setPointerCapture(e.pointerId); } catch (er) { /* 合成事件可能没有活动指针 */ }
        press();
      };
      const onUp = () => release();
      root.addEventListener('pointerdown', onDown);
      root.addEventListener('pointerup', onUp);
      root.addEventListener('pointercancel', onUp);
      root.addEventListener('lostpointercapture', onUp);
      root.addEventListener('contextmenu', e => e.preventDefault());
      const kd = e => { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) press(); } };
      const ku = e => { if (e.code === 'Space') { e.preventDefault(); release(); } };
      const blur = () => release();
      window.addEventListener('keydown', kd);
      window.addEventListener('keyup', ku);
      window.addEventListener('blur', blur);

      // ── 状态流转 ──
      function startWarn() {
        setState('warn', WARN);
        B.dir = 0;
        hush();
        tipOnce('warn', '哭声停了——它要嗅了，按住，屏住气！', 2800);
      }
      function startSniff() {
        setState('sniff', 2.2 + .4 * Math.min(sniffIdx, 3));
        heardThis = false; B.sniffNext = .15;
      }
      function onHeard() {
        heardThis = true; heard++;
        thud(); hush(); cry(1.6, 1.6, 1.12);
        shake(); hurt.classList.remove('on'); void hurt.offsetWidth; hurt.classList.add('on');
        if (heard >= MAX_HEARD) { startPounce(); return; }
        U.tip(root, '它转过头来——听见了！', 2400);
        // 猛地朝岩石这边逼近一步
        B.tz = clamp(zBase() + .06, 0, .9); B.tx = 900;
        setState('heard', 1.6);
      }
      function startPounce() {
        setState('pounce', 3.9);
        U.tip(root, '它扑上岩石——白影身后，九条尾巴的影子猛地张开！', 3600);
        beastEl.classList.add('front');
      }
      function shake() {
        world.classList.remove('shake'); void world.offsetWidth; world.classList.add('shake');
      }

      function step(dt) {
        S.t += dt;
        const st = S.st;
        let walk = false;
        if (st === 'emerge') {
          B.op = clamp(S.t / 1.6, 0, 1);
          B.z = ease(B.z, .06, 1.2, dt);
          if (S.t > .4 && B.cryAt >= 0) { B.cryAt = -1; cry(2.6, .9); }
          if (S.t >= S.dur) { setState('roam', 4.4); pickTarget(); B.cryAt = 2.4; }
        } else if (st === 'roam' || st === 'heard') {
          const fast = st === 'heard' ? 3.2 : 1;
          const dx = B.tx - B.x;
          if (B.idle > 0) B.idle -= dt;
          else if (Math.abs(dx) > 4) {
            const sp = (110 + 150 * B.z) * fast * dt;
            B.x += Math.sign(dx) * Math.min(Math.abs(dx), sp); B.dir = Math.sign(dx); walk = true;
          } else if (st === 'roam') {
            // 到了：偶尔原地愣一下（不是嗅，哭声不停）
            if (Math.random() < .45) B.idle = rand(.5, 1.1);
            pickTarget();
          }
          B.z = ease(B.z, B.tz, st === 'heard' ? 5 : .7, dt);
          if (st === 'roam') {
            B.cryAt -= dt;
            if (B.cryAt <= 0) { cry(rand(1.3, 2.6), rand(.7, 1.1)); B.cryAt = rand(2.4, 3.6); }
            if (holding && now - holdStart > 4 && S.t > 1.5) tipOnce('early', '它还在走，没停下——别憋早了', 2600);
            if (S.t >= S.dur) startWarn();
          } else if (S.t >= S.dur) { setState('roam', rand(3.2, 4.2)); pickTarget(); B.cryAt = rand(.8, 1.6); }
        } else if (st === 'warn') {
          if (S.t >= S.dur) startSniff();
        } else if (st === 'sniff') {
          B.sniffNext -= dt;
          if (B.sniffNext <= 0) { B.sniffNext = rand(.42, .62); B.jerk = 1; sniffSound(); }
          if (!holding && !heardThis) onHeard();
          else if (S.t >= S.dur) {
            sniffIdx++; dodged++;
            setState('after', AFTER);
            cry(1.3, 1.25);
            if (dodged === 1) tipOnce('dodge', '……它没听见。', 2000);
          }
        } else if (st === 'after') {
          if (S.t >= S.dur) {
            if (dodged >= NEED) { setState('leave', 4.2); B.tx = CAVE_X; B.tz = 0; cry(2.6, .7); U.tip(root, '它抽噎着，慢慢退回了洞里。', 3400); }
            else { setState('roam', rand(3.2, 4.4)); pickTarget(); B.cryAt = rand(1.4, 2.2); }
          }
        } else if (st === 'leave') {
          const dx = B.tx - B.x;
          if (Math.abs(dx) > 4) { B.x += Math.sign(dx) * Math.min(Math.abs(dx), 90 * dt); B.dir = Math.sign(dx); walk = true; }
          B.z = ease(B.z, 0, .9, dt);
          B.op = clamp(1 - (S.t - 1.8) / 2, 0, 1);
          if (S.t >= S.dur) finish(true);
        } else if (st === 'pounce') {
          const t = S.t;
          if (t < .55) {
            // 扑上岩石
            const k = t / .55;
            B.x = ease(B.x, 700, 9, dt); B.z = ease(B.z, 1.3, 9, dt); B.jump = -190 * Math.sin(k * Math.PI * .6);
          } else if (!B.foxed) {
            B.foxed = true;
            root.classList.add('fox'); shake();
            try { A && A.gong(true); } catch (e) {}
            hush(); cry(1.2, 1.8, 1.35);
          } else if (t > .95) {
            // 被影子吓退，连滚带爬逃回洞里
            beastEl.classList.remove('front'); beastEl.classList.add('flee');
            B.x = ease(B.x, CAVE_X, 2.6, dt); B.z = ease(B.z, 0, 2.6, dt); B.jump = ease(B.jump, 0, 6, dt);
            B.op = clamp(1 - (t - 1.4) / 1.2, 0, 1);
          }
          if (t >= S.dur) finish(false);
        }
        // 姿态：预兆时扭头朝岩石，嗅时身子前探
        const alert = st === 'warn' || st === 'sniff' || st === 'heard' || (st === 'pounce' && S.t < .95);
        B.turn = ease(B.turn, alert ? 1 : 0, alert ? 6 : 2.5, dt);
        B.lean = ease(B.lean, st === 'sniff' ? 1 : 0, 4, dt);
        B.jerk = ease(B.jerk, 0, 9, dt);
        if (walk) B.phase += dt * (5 + 2 * B.z); else B.phase = ease(B.phase, Math.round(B.phase / Math.PI) * Math.PI, 6, dt);
        const danger = st === 'warn' || st === 'sniff' || st === 'heard' || st === 'pounce';
        warnK = ease(warnK, danger ? 1 : 0, danger ? 3 : 1.2, dt);
      }

      function render(t) {
        // 怪物：越近越大、越往下；走路一颠一晃
        const s = .45 + .55 * B.z, baseY = 790 + 90 * Math.min(B.z, 1) + B.jump;
        const bob = -Math.abs(Math.sin(B.phase)) * 12 * s;
        const rot = Math.sin(B.phase) * 3 + B.dir * 1.5 - B.turn * 5 - B.lean * 7 - B.jerk * 2.5;
        const sy = 1 - B.lean * .06 + B.jerk * .025;
        beastEl.style.transform = `translate(${(B.x - BW / 2).toFixed(1)}px,${(baseY - BW + bob).toFixed(1)}px) scale(${s.toFixed(3)}) ` +
          `translateX(${(-B.turn * 14).toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scaleY(${sy.toFixed(3)})`;
        beastEl.style.opacity = B.op.toFixed(3);
        beastEl.style.setProperty('--eye', (.55 + .35 * B.turn + .25 * B.lean + .3 * B.jerk).toFixed(3));

        // 画面：预兆时四周压暗；屏息越久越像管中窥物，颜色也褪掉
        const pulse = beatK * (.06 + .14 * holdK + .08 * warnK);
        vig.style.opacity = clamp(.4 + .45 * warnK + .3 * holdK + pulse, 0, 1).toFixed(3);
        vig.style.setProperty('--r', (60 - 24 * warnK - 12 * holdK).toFixed(1) + '%');
        bg.style.filter = `brightness(${(.36 - .1 * warnK - .06 * holdK).toFixed(3)}) saturate(${(.62 - .35 * holdK).toFixed(3)})`;
        cave.style.opacity = (.55 + .2 * Math.sin(t / 470) + .25 * (1 - B.z)).toFixed(3);

        // 气：墨环随屏息一点点褪去
        arc.style.strokeDashoffset = (L * (1 - air)).toFixed(1);
        qi.classList.toggle('low', air < .28);
        qi.style.transform = `scale(${(1 + beatK * (.03 + .05 * holdK)).toFixed(3)})`;
        qiChar.textContent = now < gaspUntil ? '喘' : holding ? '屏' : '息';
        // 手：憋得越久抖得越厉害
        const tr = holding ? holdK * holdK * 2.2 : (now < gaspUntil ? 1.6 : 0);
        hand.style.transform = tr > .05 ? `translate(${((Math.random() - .5) * tr).toFixed(2)}px,${((Math.random() - .5) * tr).toFixed(2)}px)` : '';
        brush.style.transform = tr > .05 ? `rotate(${((Math.random() - .5) * tr * .8).toFixed(2)}deg)` : '';
      }

      function frame(tn) {
        raf = requestAnimationFrame(frame);
        const dt = Math.min(50, tn - (lastT || tn)) / 1000 || 1 / 60; lastT = tn;
        now = (performance.now() - t0) / 1000;
        if (done) return;

        // 气：屏着就耗，松着就回
        if (holding) {
          air = Math.max(0, air - dt / HOLD_MAX);
          if (air <= 0) gasp();
        } else if (now >= gaspUntil) air = Math.min(1, air + dt / RECOVER);
        else air = Math.min(1, air + dt / RECOVER * .4);

        // 平常的呼吸：冷，口里一团团白汽
        if (!holding && now >= gaspUntil && now >= nextPuff && S.st !== 'pounce') {
          nextPuff = now + rand(1.8, 2.4); puff(.6 + (1 - air) * .5, 1);
          breathSound(.015 + (1 - air) * .03);
        }

        step(dt);
        if (done) return;
        holdK = holding ? 1 - air : ease(holdK, 0, 3, dt);

        // 心跳：屏得越久、它越近、越是要嗅，跳得越快越响
        const tbpm = 62 + 58 * holdK + 34 * warnK + 22 * B.z;
        bpm = ease(bpm, Math.min(158, tbpm), 2, dt);
        if (now >= nextBeat) {
          nextBeat = now + 60 / bpm; beatK = 1;
          heartbeat(.16 + .3 * holdK + .14 * warnK);
        }
        beatK = ease(beatK, 0, 7, dt);
        soundTick(dt);
        render(tn);
        if (!tipped.has('start') && now > .9) tipOnce('start', '它出洞了。先松着换气，等它停下再屏住', 3000);
      }

      function finish(ok, instant) {
        if (done) return;
        done = true;
        cancelAnimationFrame(raf);
        timers.forEach(clearTimeout);
        soundOff();
        window.removeEventListener('keydown', kd);
        window.removeEventListener('keyup', ku);
        window.removeEventListener('blur', blur);
        BZ.Mini._active = null;
        const res = { ok: !!ok, heard, time: Math.round(now * 10) / 10 };
        if (instant) { root.remove(); resolve(res); return; }
        root.classList.add('out');
        setTimeout(() => { root.remove(); resolve(res); }, 400);
      }

      BZ.Mini._active = {
        name: 'breath',
        solve() { finish(true, true); },
        state() { return { st: S.st, t: +S.t.toFixed(2), air: +air.toFixed(2), holding, heard, dodged, z: +B.z.toFixed(2) }; },
      };
      soundInit();
      raf = requestAnimationFrame(frame);
    });
  };
})();
