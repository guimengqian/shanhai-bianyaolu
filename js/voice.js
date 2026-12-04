/* 配音：台词念出来。音频是离线用开源 Spark-TTS 生成的（tools/voice/），按"角色_台词哈希"找文件。
 * 优先走解锁后的 Web Audio API（HTTP/HTTPS 下手机端不被自动播放拦截、启停平滑无咔嗒声、结束时机精确）；
 * 本地双击 file:// 打开时自动回退到单一可复用 <audio> 元素。
 * 清洗规则、哈希要和 tools/voice/gen_lines.py 一致。 */
window.BZ = window.BZ || {};
BZ.Voice = (() => {
  const NAME = { 老桑: 'laosang', 豆子: 'douzi', 石伯: 'shibo', 阿蘅: 'aheng', 绥娘: 'suiniang', 老冶: 'laoye', 铜生: 'tongsheng', 阿契: 'aqi', 白泽: 'baize' };
  const clean = t => String(t).replace(/（[^）]*）|\([^)]*\)/g, '').replace(/\[\[|\]\]|\{\{|\}\}/g, '').replace(/[「」『』]/g, '')
    .replace(/——/g, '，').replace(/……/g, '…').replace(/^[\s，。、…]+|[\s，。、…]+$/g, '');
  const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
  const clean2 = t => clean(t) || clean(String(t).replace(/[（）()]/g, ''));
  const keyOf = (spk, text) => { spk = NAME[spk] || spk; const c = clean2(text); return c ? spk + '_' + fnv(spk + '|' + c) : null; };
  function has(spk, text) { const k = keyOf(spk, text); return k && BZ.VOICE_INDEX && BZ.VOICE_INDEX[k] ? BZ.VOICE_INDEX[k] : 0; }

  let on = localStorage.getItem('baize_voice') !== '0';
  let vol = +(localStorage.getItem('baize_voice_vol') || 1);
  let seq = 0, speaking = false, queue = [];
  let curSrc = null, curGain = null, curTimer = null, waitDone = null, curEnd = 0, held = false;
  let fallbackEl = null, fallbackUnlocked = false;
  const bufCache = new Map();
  const inflight = new Map();
  const useWebAudio = () => location.protocol !== 'file:' && !!(window.AudioContext || window.webkitAudioContext);

  function getCtx() {
    if (BZ.Audio && BZ.Audio.ensure) return BZ.Audio.ensure();
    return null;
  }

  function unlock() {
    try { getCtx(); } catch (e) { }
    if (!fallbackEl) {
      fallbackEl = new Audio();
      fallbackEl.preload = 'auto';
      fallbackEl.playsInline = true;
    }
    if (!fallbackUnlocked) {
      fallbackUnlocked = true;
      try {
        fallbackEl.muted = true;
        fallbackEl.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        const p = fallbackEl.play();
        if (p && p.then) p.then(() => { fallbackEl.pause(); fallbackEl.muted = false; }).catch(() => { fallbackEl.muted = false; });
        else { fallbackEl.pause(); fallbackEl.muted = false; }
      } catch (e) { fallbackEl.muted = false; }
    }
  }

  function duck(flag) { if (BZ.Audio && BZ.Audio.duck) BZ.Audio.duck(flag); }

  function fetchBuffer(k) {
    if (bufCache.has(k)) return Promise.resolve(bufCache.get(k));
    if (inflight.has(k)) return inflight.get(k);
    const ctx = getCtx();
    if (!ctx) return Promise.resolve(null);
    const p = fetch(`assets/voice/${k}.mp3`)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => ctx.decodeAudioData(ab))
      .then(buf => {
        if (bufCache.size >= 36) bufCache.delete(bufCache.keys().next().value);
        bufCache.set(k, buf);
        inflight.delete(k);
        return buf;
      })
      .catch(() => { inflight.delete(k); return null; });
    inflight.set(k, p);
    return p;
  }

  function preload(spk, text) {
    if (!on || !useWebAudio()) return;
    const k = keyOf(spk, text);
    if (k && BZ.VOICE_INDEX && BZ.VOICE_INDEX[k]) fetchBuffer(k);
  }

  function finishCurrent(aborted) {
    clearTimeout(curTimer); curTimer = null;
    const res = waitDone; waitDone = null;
    if (curSrc) {
      const src = curSrc, g = curGain;
      curSrc = null; curGain = null;
      try { src.onended = null; } catch (e) { }
      try {
        const ctx = getCtx();
        if (ctx && g) {
          const t = ctx.currentTime;
          g.gain.cancelScheduledValues(t);
          g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
          g.gain.linearRampToValueAtTime(0.0001, t + 0.025);
          src.stop(t + 0.03);
        } else src.stop();
      } catch (e) { }
    }
    if (fallbackEl) {
      fallbackEl.onended = null;
      fallbackEl.onerror = null;
      try { fallbackEl.pause(); } catch (e) { }
    }
    if (aborted) {
      speaking = false;
      duck(false);
    }
    if (res) res({ played: !aborted, aborted: !!aborted });
  }

  function onTrackEnded(mySeq) {
    if (mySeq !== seq) return;
    clearTimeout(curTimer); curTimer = null;
    curSrc = null; curGain = null;
    const res = waitDone; waitDone = null;
    const next = queue.shift();
    if (next) {
      start(next.k, next.d, next.resolve);
    } else {
      speaking = false;
      duck(false);
    }
    if (res) res({ played: true, aborted: false });
  }

  function playViaEl(k, d, mySeq) {
    if (!fallbackEl) { fallbackEl = new Audio(); fallbackEl.playsInline = true; }
    fallbackEl.onended = () => onTrackEnded(mySeq);
    fallbackEl.onerror = () => onTrackEnded(mySeq);
    fallbackEl.muted = false;
    fallbackEl.volume = Math.max(0, Math.min(1, vol));
    fallbackEl.src = `assets/voice/${k}.mp3`;
    curTimer = setTimeout(() => onTrackEnded(mySeq), Math.max(2500, d * 1000 + 3500));
    fallbackEl.play().catch(() => onTrackEnded(mySeq));
  }

  function start(k, d, resolve) {
    const mySeq = ++seq;
    waitDone = resolve || null;
    speaking = true;
    duck(true);
    if (useWebAudio()) {
      const ctx = getCtx();
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume().catch(() => { });
        fetchBuffer(k).then(buf => {
          if (mySeq !== seq) return;
          if (!buf) return playViaEl(k, d, mySeq);
          try {
            const src = BZ.Audio && BZ.Audio.sysNode ? BZ.Audio.sysNode(() => ctx.createBufferSource()) : ctx.createBufferSource();
            const g = ctx.createGain();
            src.buffer = buf;
            const t = ctx.currentTime;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(Math.max(0.0001, vol), t + 0.012);
            src.connect(g);
            g.connect(ctx.destination);
            curSrc = src; curGain = g;
            const durMs = Math.max(500, buf.duration * 1000);
            curEnd = t + buf.duration;
            curTimer = setTimeout(() => onTrackEnded(mySeq), durMs + 2000);
            src.onended = () => onTrackEnded(mySeq);
            src.start(t);
          } catch (e) {
            playViaEl(k, d, mySeq);
          }
        });
        return;
      }
    }
    playViaEl(k, d, mySeq);
  }

  function play(spk, text, o = {}) {
    if (!on || (BZ.Audio && BZ.Audio.muted)) return 0;
    const k = keyOf(spk, text), d = k && BZ.VOICE_INDEX && BZ.VOICE_INDEX[k];
    if (!d) return 0;
    if (o.queue && speaking) { queue.push({ k, d, resolve: null }); return d; }
    stop();
    start(k, d, null);
    return d;
  }

  function playAndWait(spk, text, o = {}) {
    if (!on || (BZ.Audio && BZ.Audio.muted)) return Promise.resolve({ played: false, aborted: false, dur: 0 });
    const k = keyOf(spk, text), d = k && BZ.VOICE_INDEX && BZ.VOICE_INDEX[k];
    if (!d) return Promise.resolve({ played: false, aborted: false, dur: 0 });
    return new Promise(res => {
      const wrap = info => res(Object.assign({ dur: d }, info));
      if (o.queue && speaking) { queue.push({ k, d, resolve: wrap }); return; }
      stop();
      start(k, d, wrap);
    });
  }

  // 过场暂停：声音本身由 BZ.Audio.hold 挂起；这里只把"念完兜底"的计时器停住，继续时按剩余时长重设
  function hold(on) {
    on = !!on;
    if (on === held) return;
    held = on;
    const mySeq = seq;
    if (on) {
      clearTimeout(curTimer); curTimer = null;
      if (fallbackEl && !curSrc && speaking) try { fallbackEl.pause(); } catch (e) { }
    } else if (speaking) {
      const ctx = curSrc ? getCtx() : null;
      const left = curSrc && ctx ? Math.max(0, curEnd - ctx.currentTime) * 1000 + 2000
        : fallbackEl && fallbackEl.duration ? Math.max(0, fallbackEl.duration - fallbackEl.currentTime) * 1000 + 3500 : 3500;
      if (fallbackEl && !curSrc) fallbackEl.play().catch(() => onTrackEnded(mySeq));
      clearTimeout(curTimer); curTimer = setTimeout(() => onTrackEnded(mySeq), left);
    }
  }

  function stop() {
    seq++;
    const oldQ = queue; queue = [];
    finishCurrent(true);
    oldQ.forEach(item => { if (item.resolve) item.resolve({ played: false, aborted: true }); });
  }

  return {
    play, playAndWait, stop, hold, has, preload, unlock, clean: clean2, keyOf,
    get speaking() { return speaking; },
    get on() { return on; },
    set on(v) { on = !!v; localStorage.setItem('baize_voice', on ? '1' : '0'); if (!on) stop(); },
    get vol() { return vol; },
    set vol(v) {
      vol = v;
      localStorage.setItem('baize_voice_vol', v);
      if (curGain) { try { curGain.gain.value = Math.max(0.0001, v); } catch (e) { } }
      if (fallbackEl) fallbackEl.volume = Math.max(0, Math.min(1, v));
    },
  };
})();
