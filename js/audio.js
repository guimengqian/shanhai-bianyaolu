/* 音效与背景音乐：单轨 BGM（先淡出再淡入，不混叠）+ 单通道音效（不叠加杂音）+ 说话时柔和压低配乐。
 * 已移除会造成"擦擦/沙沙"干扰的 sfx_brush / amb_night 叠轨。HTTP 下音效优先走 Web Audio（防手机拦截、无咔嗒声），
 * file:// 本地双击时自动回退到单一可复用 <audio> 元素。 */
window.BZ = window.BZ || {};

BZ.Audio = (function () {
  let ctx = null, master = null;
  let muted = localStorage.getItem('baize_muted') === '1';
  let ducked = false, bgmPaused = false;
  let bgmName = null, bgmEl = null, bgmSeq = 0, bgmFadeRaf = 0;
  let sfxSrc = null, sfxGain = null, sfxEl = null, sfxCutTimer = null, sfxSeq = 0;
  const sfxCache = new Map();
  const sfxInflight = new Map();
  const FILES = () => BZ.AUDIO_FILES || {};
  const vol = { sfx: 0.58, bgm: 0.26 };
  const useWebAudio = () => location.protocol !== 'file:' && !!(window.AudioContext || window.webkitAudioContext);
  const voiceSpeaking = () => !!(BZ.Voice && BZ.Voice.speaking);

  function ensure() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.65;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && !held) ctx.resume().catch(() => { });
    if (BZ.Voice && BZ.Voice.unlock) BZ.Voice.unlock();
    return ctx;
  }

  // 过场暂停：整个声音一起停住（Web Audio 挂起 + 配乐/音效元素暂停），继续时原样接着放
  let held = false, heldBgm = false, heldSfx = false;
  function hold(on) {
    on = !!on;
    if (on === held) return;
    held = on;
    if (on) {
      if (ctx && ctx.state === 'running') ctx.suspend().catch(() => { });
      heldBgm = !!(bgmEl && !bgmEl.paused); if (heldBgm) try { bgmEl.pause(); } catch (e) { }
      heldSfx = !!(sfxEl && !sfxEl.paused); if (heldSfx) try { sfxEl.pause(); } catch (e) { }
    } else {
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => { });
      if (heldBgm && bgmEl && !bgmPaused && !muted) bgmEl.play().catch(() => { });
      if (heldSfx && sfxEl) sfxEl.play().catch(() => { });
      heldBgm = heldSfx = false;
    }
  }

  function noiseBuffer(sec) {
    ensure();
    const b = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * sec)), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function targetBgmVol() {
    if (muted || bgmPaused) return 0;
    return ducked ? vol.bgm * 0.22 : vol.bgm;
  }

  function rampBgm(to, ms, then) {
    if (bgmFadeRaf) { cancelAnimationFrame(bgmFadeRaf); bgmFadeRaf = 0; }
    if (!bgmEl) { if (then) then(); return; }
    const v0 = bgmEl.volume, t0 = performance.now();
    if (ms <= 0 || Math.abs(v0 - to) < 0.002) {
      bgmEl.volume = Math.max(0, Math.min(1, to));
      if (then) then();
      return;
    }
    const step = () => {
      if (!bgmEl) { bgmFadeRaf = 0; if (then) then(); return; }
      const p = Math.min(1, (performance.now() - t0) / ms);
      bgmEl.volume = Math.max(0, Math.min(1, v0 + (to - v0) * p));
      if (p < 1) bgmFadeRaf = requestAnimationFrame(step);
      else { bgmFadeRaf = 0; if (then) then(); }
    };
    bgmFadeRaf = requestAnimationFrame(step);
  }

  function ensureBgmEl() {
    if (!bgmEl) {
      bgmEl = new Audio();
      bgmEl.loop = true;
      bgmEl.playsInline = true;
      bgmEl.volume = 0;
    }
    return bgmEl;
  }

  /* 背景音乐：同一时刻只有一首，先淡出停稳再淡入新曲，避免两首音乐重合打架 */
  function bgm(name) {
    if (name === bgmName) return;
    bgmName = name;
    const mySeq = ++bgmSeq;
    const switchTo = () => {
      if (mySeq !== bgmSeq) return;
      if (bgmEl) { try { bgmEl.pause(); } catch (e) { } }
      if (!name || !FILES()[name]) return;
      const a = ensureBgmEl();
      a.src = `assets/audio/${name}.mp3`;
      a.loop = true;
      a.volume = 0;
      const go = () => {
        if (mySeq !== bgmSeq || muted || bgmPaused) return;
        a.play().then(() => {
          if (mySeq !== bgmSeq) return;
          rampBgm(targetBgmVol(), 650);
        }).catch(() => {
          addEventListener('pointerdown', () => { ensure(); go(); }, { once: true });
        });
      };
      go();
    };
    if (bgmEl && !bgmEl.paused && bgmEl.volume > 0.005) {
      rampBgm(0, 420, switchTo);
    } else {
      switchTo();
    }
  }

  // 说话时平滑压低背景乐，不出现突兀跳变
  function duck(on) {
    ducked = !!on;
    if (on) tailDown();
    if (bgmEl && !muted && !bgmPaused && !bgmEl.paused) {
      rampBgm(targetBgmVol(), on ? 220 : 380);
    }
  }

  // 有人开口时，还在响的音效（锣的余音、哭声的尾巴）压到很低，不和人声抢
  function tailDown() {
    try {
      if (sfxSrc && sfxGain && ctx) {
        const t = ctx.currentTime, v = Math.max(0.0001, sfxGain.gain.value);
        sfxGain.gain.cancelScheduledValues(t);
        sfxGain.gain.setValueAtTime(v, t);
        sfxGain.gain.linearRampToValueAtTime(Math.max(0.0001, v * 0.18), t + 0.3);
      }
      if (sfxEl && !sfxEl.paused) sfxEl.volume = Math.min(sfxEl.volume, 0.08);
    } catch (e) { }
  }

  // 过场动画临时静默背景乐（不改动用户静音开关与 localStorage）
  function pauseBgm(paused) {
    bgmPaused = !!paused;
    if (!bgmEl) return;
    if (bgmPaused) {
      rampBgm(0, 220, () => { if (bgmPaused && bgmEl) try { bgmEl.pause(); } catch (e) { } });
    } else if (!muted && bgmName) {
      bgmEl.volume = 0;
      bgmEl.play().then(() => rampBgm(targetBgmVol(), 450)).catch(() => { });
    }
  }

  function stopSfx() {
    sfxSeq++;
    clearTimeout(sfxCutTimer); sfxCutTimer = null;
    if (sfxSrc) {
      const src = sfxSrc, g = sfxGain;
      sfxSrc = null; sfxGain = null;
      try {
        if (ctx && g) {
          const t = ctx.currentTime;
          g.gain.cancelScheduledValues(t);
          g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
          g.gain.linearRampToValueAtTime(0.0001, t + 0.05);
          src.stop(t + 0.06);
        } else src.stop();
      } catch (e) { }
    }
    if (sfxEl) {
      try { sfxEl.pause(); } catch (e) { }
    }
  }

  function loadSfxBuffer(name) {
    if (sfxCache.has(name)) return Promise.resolve(sfxCache.get(name));
    if (sfxInflight.has(name)) return sfxInflight.get(name);
    const c = ensure();
    const p = fetch(`assets/audio/${name}.mp3`)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => c.decodeAudioData(ab))
      .then(buf => { sfxCache.set(name, buf); sfxInflight.delete(name); return buf; })
      .catch(() => { sfxInflight.delete(name); return null; });
    sfxInflight.set(name, p);
    return p;
  }

  // 单通道音效播放：新音效会先平滑收掉旧音效，避免多层音效堆叠刺耳
  function sample(name, v = vol.sfx, o = {}) {
    if (!FILES()[name]) return false;
    if (muted) return true;
    // 正在念台词时，压低非关键音效，不抢人声
    const gainVal = Math.max(0.0001, Math.min(1, voiceSpeaking() && !o.overVoice ? v * 0.35 : v));
    stopSfx();
    const mySeq = ++sfxSeq;
    const playEl = () => {
      if (mySeq !== sfxSeq || muted) return;
      if (!sfxEl) { sfxEl = new Audio(); sfxEl.playsInline = true; }
      sfxEl.src = `assets/audio/${name}.mp3`;
      sfxEl.volume = gainVal;
      if (o.off) { try { sfxEl.currentTime = o.off; } catch (e) { } }
      if (o.cut) sfxCutTimer = setTimeout(() => { if (mySeq === sfxSeq) stopSfx(); }, o.cut * 1000);
      sfxEl.play().catch(() => { });
    };
    if (useWebAudio()) {
      const c = ensure();
      loadSfxBuffer(name).then(buf => {
        if (mySeq !== sfxSeq || muted) return;
        if (!buf) return playEl();
        try {
          const src = sysNode(() => c.createBufferSource());
          const g = c.createGain();
          src.buffer = buf;
          const t = c.currentTime;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(gainVal, t + 0.01);
          src.connect(g); g.connect(c.destination);
          sfxSrc = src; sfxGain = g;
          src.onended = () => { if (sfxSrc === src) { sfxSrc = null; sfxGain = null; } };
          src.start(t, o.off || 0);          // 先 start 再排 stop：反过来浏览器会报错，退回 <audio> 元素
          if (o.cut && o.cut < buf.duration - (o.off || 0)) {
            const cutAt = Math.max(0.15, o.cut);
            g.gain.setValueAtTime(gainVal, t + cutAt);
            g.gain.linearRampToValueAtTime(0.0001, t + cutAt + 0.45);
            src.stop(t + cutAt + 0.48);
          }
        } catch (e) { playEl(); }
      });
      return true;
    }
    playEl();
    return true;
  }

  // 锣 / 小钟
  function gong(big) {
    if (sample(big ? 'sfx_gong_big' : 'sfx_gong_small', big ? 0.52 : 0.42)) return;
    if (muted) return;
    ensure();
    const t = ctx.currentTime;
    const base = big ? 110 : 330;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(big ? 0.35 : 0.22, t + 0.015);
    out.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 3.2 : 1.1));
    out.connect(master);
    [1, 1.48, 2.03, 2.74].forEach((r, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(base * r, t);
      o.frequency.exponentialRampToValueAtTime(base * r * (big ? 0.95 : 0.98), t + 1.2);
      const g = ctx.createGain();
      g.gain.value = 1 / (i + 1.6);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + (big ? 3.3 : 1.2));
    });
  }

  // 梆子 / 按钮轻敲：正在配音时静音，避免打断听感
  function clap(force) {
    if (muted || (voiceSpeaking() && !force)) return;
    if (sample('sfx_clap', 0.36)) return;
    ensure();
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(840, t); o.frequency.exponentialRampToValueAtTime(480, t + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.12);
  }

  // 落笔轻音：彻底取消原噪点摩擦声（caxa），改为极轻柔的纯音点触，且配音期间不抢声
  function brush() {
    if (muted || voiceSpeaking()) return;
    ensure();
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(380, t + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.06, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.12);
  }

  // 墨滴 / 水滴：纯净单滴正弦，无爆点杂音
  function drip() {
    if (muted) return;
    ensure();
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(1080, t); o.frequency.exponentialRampToValueAtTime(360, t + 0.13);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(voiceSpeaking() ? 0.1 : 0.24, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.21);
  }

  // 夜啼：只保留单一清晰采样，不叠合成噪音
  // 婴儿哭：用真人录音（sfx_cry.mp3，原样未转码）。开头 0.55 秒是静音，从哭声起处放；录音比旧的响三倍，音量相应压低
  const CRY_OFF = 0.55, CRY_GAIN = 0.16;
  function cry(dur) {
    dur = dur || 3.2;
    if (sample('sfx_cry', CRY_GAIN, { cut: Math.min(dur + 0.6, 6), off: CRY_OFF })) return;
    if (muted) return;
    ensure();
    const t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.connect(master);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1050; f.Q.value = 3;
    f.connect(out);
    const o = ctx.createOscillator(); o.type = 'sine';
    for (let s = 0; s < dur; s += 1.3) {
      o.frequency.setValueAtTime(520, t + s);
      o.frequency.linearRampToValueAtTime(740, t + s + 0.35);
      o.frequency.linearRampToValueAtTime(440, t + s + 1.1);
      out.gain.setValueAtTime(0.0001, t + s);
      out.gain.linearRampToValueAtTime(0.09, t + s + 0.22);
      out.gain.linearRampToValueAtTime(0.0001, t + s + 1.15);
    }
    o.connect(f); o.start(t); o.stop(t + dur);
  }

  /* 小游戏音频隔离：小游戏开着时，它自己合成的声音都走一条独立总线（BZ.Audio.out 指向它），
   * 创建的振荡器/循环噪声节点都登记下来；退出时总线淡出、所有登记节点 stop、总线断开——绝不漏音、不叠轨。
   * 自带循环氛围或要听声辨位的小游戏（听声、提灯、屏息、呼名、辨玉）进入时暂停配乐，退出时恢复。 */
  let miniBus = null, miniNodes = [], miniPausedBgm = false, sysDepth = 0, patched = false;
  const QUIET_MINIS = /mini-(listen|lamp|breath|call|moonstone)\b/;
  function patchCtx() {
    if (patched || !ctx) return;
    patched = true;
    ['createOscillator', 'createBufferSource'].forEach(fn => {
      const orig = ctx[fn].bind(ctx);
      ctx[fn] = function () { const n = orig(); if (miniBus && !sysDepth) miniNodes.push(n); return n; };
    });
  }
  // 配音、音效自己创建的节点不归小游戏管
  function sysNode(make) { sysDepth++; try { return make(); } finally { sysDepth--; } }
  function miniEnter(cls) {
    miniExit(true);
    ensure(); patchCtx();
    miniBus = ctx.createGain(); miniBus.gain.value = 1; miniBus.connect(master);
    miniNodes = [];
    if (QUIET_MINIS.test(cls || '')) { miniPausedBgm = true; pauseBgm(true); }
  }
  function miniExit(now) {
    const bus = miniBus, nodes = miniNodes;
    miniBus = null; miniNodes = [];
    if (bus) {
      const kill = () => { nodes.forEach(n => { try { n.stop(); } catch (e) { } try { n.disconnect(); } catch (e) { } }); try { bus.disconnect(); } catch (e) { } };
      if (now || !ctx) kill();
      else {
        const t = ctx.currentTime;
        bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0.0001, t + 0.35);
        setTimeout(kill, 420);
      }
    }
    if (miniPausedBgm) { miniPausedBgm = false; pauseBgm(false); }
  }

  // 不再额外叠加底噪环境轨（避免与 BGM、人声重叠产生沙沙杂音）
  function startAmbience() { ensure(); }

  function setMuted(m) {
    muted = !!m;
    localStorage.setItem('baize_muted', muted ? '1' : '0');
    if (master) master.gain.value = muted ? 0 : 0.65;
    if (muted) {
      stopSfx();
      if (BZ.Voice && BZ.Voice.stop) BZ.Voice.stop();
      if (bgmEl) { if (bgmFadeRaf) { cancelAnimationFrame(bgmFadeRaf); bgmFadeRaf = 0; } bgmEl.volume = 0; try { bgmEl.pause(); } catch (e) { } }
    } else if (bgmEl && bgmName && !bgmPaused) {
      bgmEl.volume = 0;
      bgmEl.play().then(() => rampBgm(targetBgmVol(), 450)).catch(() => { });
    }
  }

  return {
    ensure, hold, gong, clap, buffer: name => useWebAudio() ? loadSfxBuffer(name) : Promise.resolve(null), CRY_OFF, CRY_GAIN, brush, drip, cry, startAmbience, setMuted, bgm, duck, pauseBgm, sample, stopSfx, miniEnter, miniExit, sysNode,
    get muted() { return muted; },
    _dbg: () => ({ bgmPaused, bus: !!miniBus, nodes: miniNodes.length, bgmVol: bgmEl ? +bgmEl.volume.toFixed(2) : null, bgmOn: bgmEl ? !bgmEl.paused : false }),
    get ctx() { return ctx; }, get out() { return miniBus || master; }, noise: sec => noiseBuffer(sec),
  };
})();
