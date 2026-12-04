// 分层景深场景：视差、入场推镜、层间雾、光源辉光、光束、颗粒
// 场景清单在 js/scenes.js（由 tools/build_scenes.mjs 从 assets/scenes/<id>/layers.json 生成）
// depth 约定：1 = 行动层（热点、人物所在的平面，和 #hots 同步移动）；<1 越远越不动；>1 为前景，移动更多
// 横卷：layers.json 顶层 width > 1600 时是可横移的长场景，镜头横坐标 camX ∈ [0, width-1600]，每层位移 -camX × depth，
//       每层图片宽 = 1600 + (width-1600) × depth（写在该层的 width 字段）。长场景不做推镜和缩放。
window.BZ = window.BZ || {};
BZ.Depth = (() => {
  const PX = 22, PY = 12;            // depth=1 时鼠标从中心到边缘的最大位移
  const ORIGIN = '800px 560px';
  let back, front, opts = { base: 'assets/' };
  let items = [];                    // [{el, d, scale, glow?, fog?}]
  let push = 0, pushT0 = 0, cur = null, W = 1600, M = null;

  /* ── 程序生成的纹理：可横向平铺的雾、纸纹颗粒 ── */
  const texCache = {};
  function hash(x, y, s) { let h = x * 374761393 + y * 668265263 + s * 2147483647; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  function noise(x, y, per, s) {     // 周期为 per 的值噪声
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(((xi % per) + per) % per, yi, s), b = hash(((xi + 1) % per + per) % per, yi, s);
    const c = hash(((xi % per) + per) % per, yi + 1, s), d = hash(((xi + 1) % per + per) % per, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fogTex(color, seed) {
    const key = color + seed;
    if (texCache[key]) return texCache[key];
    const W = 512, H = 128, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), img = g.createImageData(W, H);
    const [r, gg, b] = hex(color);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let n = 0, amp = .5, f = 1;
      for (let o = 0; o < 5; o++) { n += amp * noise(x / W * 6 * f, y / H * 3 * f + o * 7, 6 * f, seed + o); amp *= .5; f *= 2; }
      const edge = Math.sin(Math.PI * y / H);                 // 上下边缘淡出
      const a = Math.max(0, Math.min(1, (n - .32) * 2.2)) * edge * edge;
      const i = (y * W + x) * 4;
      img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
    return (texCache[key] = cv.toDataURL());
  }
  function grainTex() {
    if (texCache.grain) return texCache.grain;
    const S = 256, cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g = cv.getContext('2d'), img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      // 细颗粒 + 横向的纸纤维
      const n = hash(x, y, 7) * .7 + noise(x / 24, y / 2.5, S / 24, 3) * .3;
      const v = 128 + (n - .5) * 120, i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return (texCache.grain = cv.toDataURL());
  }
  function hex(c) { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgba(c, a) { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; }

  /* ── 搭建 ── */
  function mount(backEl, frontEl, o) {
    back = backEl; front = frontEl; Object.assign(opts, o || {});
  }
  function el(tag, cls, parent) { const e = document.createElement(tag); e.className = cls; parent.appendChild(e); return e; }

  function set(id, o = {}) {
    cur = id;
    back.innerHTML = ''; front.innerHTML = ''; items = [];
    M = (BZ.SCENES || {})[id];
    W = (M && M.width) || 1600;
    const lw = d => Math.ceil(1600 + (W - 1600) * d);
    if (!M) {                                   // 没有分层的场景：整张图当作行动层
      const im = el('img', 'dl', back);
      im.src = opts.base + 'scenes/' + id + '.svg';
      items.push({ el: im, d: 1 });
    } else {
      M.layers.forEach(L => {
        const host = L.front ? front : back;
        if (L.fog) {
          // 雾带：外层跟着视差走，里层是两倍宽的平铺条，用 transform 平移（不触发重绘）
          const f = el('div', 'dfog', host), tile = L.scaleX || 1800;
          f.style.top = (L.top ?? 400) + 'px'; f.style.height = (L.height ?? 240) + 'px';
          if (W > 1600) f.style.width = lw(L.depth ?? 1) + 400 + 'px';
          f.style.opacity = L.opacity ?? .4;
          if (L.blend) f.style.mixBlendMode = L.blend;
          const strip = el('div', 'dfog-i', f);
          strip.style.width = ((W > 1600 ? lw(L.depth ?? 1) + 400 : 2000) + tile) + 'px';
          strip.style.backgroundImage = `url(${fogTex(L.color || '#dfe6ea', L.seed || 1)})`;
          strip.style.backgroundSize = `${tile}px 100%`;
          items.push({ el: f, d: L.depth ?? 1, fog: L.speed ?? 30, strip, tile, off: Math.random() * tile });
          return;
        }
        const im = el('img', 'dl', host);
        im.src = L.file ? opts.base + L.file : opts.base + 'scenes/' + id + '/' + (L.src || L.name) + '.svg';
        im.onerror = () => im.remove();
        if (L.blur && !L.src) im.style.filter = `blur(${L.blur}px)`;   // 没烘焙过的才用 CSS 模糊
        if (L.opacity != null) im.style.opacity = L.opacity;
        if (L.width) im.style.width = L.width + 'px';
        items.push({ el: im, d: L.depth ?? 1, scale: L.scale });
      });
      (M.rays || []).forEach(R => {
        const r = el('div', 'drays', back);
        const len = R.length || 1100, sp = R.spread || 40;
        Object.assign(r.style, { left: R.x - len + 'px', top: R.y - len + 'px', width: len * 2 + 'px', height: len * 2 + 'px' });
        const stops = [];
        for (let a = -sp / 2; a <= sp / 2; a += sp / 9) {
          const w = 1 + Math.random() * 3.5, c = rgba(R.color || '#dfe6ea', (R.opacity || .14) * (.5 + Math.random() * .5));
          stops.push(`transparent ${a}deg`, `${c} ${a + w * .65}deg`, `transparent ${a + w * 1.3}deg`);
        }
        r.style.background = `conic-gradient(from ${R.angle ?? 200}deg at 50% 50%, ${stops.join(',')}, transparent ${sp}deg)`;
        r.style.webkitMaskImage = r.style.maskImage = `radial-gradient(circle at 50% 50%, #000 0, #000 ${R.fade || 25}%, transparent 50%)`;
        items.push({ el: r, d: R.depth ?? .6, ray: R, ph: Math.random() * 9 });
      });
      (M.glows || []).forEach(G => {
        const host = (G.depth ?? 1) > 1.2 ? front : back;
        const g = el('div', 'dglow', host);
        Object.assign(g.style, { left: G.x - G.r + 'px', top: G.y - G.r + 'px', width: G.r * 2 + 'px', height: G.r * 2 + 'px',
          background: `radial-gradient(circle, ${rgba(G.color, G.opacity ?? .5)} 0, ${rgba(G.color, (G.opacity ?? .5) * .35)} 35%, transparent 70%)` });
        items.push({ el: g, d: G.depth ?? 1, glow: G, ph: Math.random() * 99 });
      });
    }
    const vg = el('div', 'dvig', front);
    if (M && M.vignette != null) vg.style.opacity = M.vignette;
    const gr = el('div', 'dgrain', front);
    gr.style.backgroundImage = `url(${grainTex()})`;
    if (M && M.grain != null) gr.style.opacity = M.grain;
    // 入场推镜：近处的层推得多，远处的少
    push = o.still || W > 1600 ? 0 : 1; pushT0 = performance.now();
  }

  /* ── 每帧更新：px, py ∈ [-0.5, 0.5]；camX 是横卷镜头位置 ── */
  function update(px, py, t, camX) {
    if (W > 1600) return updateWide(camX || 0, t);
    if (push > 0) { const k = Math.min(1, (t - pushT0) / 2600); push = Math.pow(1 - k, 3); }
    for (const it of items) {
      const d = it.d, s = (it.scale || (d > 1 ? 1.035 + (d - 1) * .06 : 1.035)) + push * .07 * d;
      const x = -px * PX * d, y = -py * PY * d + push * 14 * d;
      it.el.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
      if (it.fog) it.strip.style.transform = `translateX(${-((it.off + t / 1000 * it.fog) % it.tile)}px)`;
      if (it.glow && it.glow.flicker) {
        const f = it.glow.flicker, p = t / 1000 + it.ph;
        it.el.style.opacity = 1 - f * (.25 + .25 * Math.sin(p * 7.3) * Math.sin(p * 2.9) + .12 * Math.sin(p * 17));
      }
      if (it.ray) {
        const p = t / 1000 + it.ph;
        it.el.style.opacity = .75 + .25 * Math.sin(p * .5);
        it.el.style.transform += ` rotate(${Math.sin(p * .21) * 1.6}deg)`;
      }
    }
    return { x: -px * PX, y: -py * PY + push * 14, s: 1.035 + push * .07 };   // 行动层的变换，给热点层用
  }
  function updateWide(camX, t) {
    for (const it of items) {
      const x = -camX * it.d;
      it.el.style.transform = `translate(${x}px, 0px)`;
      if (it.fog) it.strip.style.transform = `translateX(${-((it.off + t / 1000 * it.fog) % it.tile)}px)`;
      if (it.glow && it.glow.flicker) {
        const f = it.glow.flicker, p = t / 1000 + it.ph;
        it.el.style.opacity = 1 - f * (.25 + .25 * Math.sin(p * 7.3) * Math.sin(p * 2.9) + .12 * Math.sin(p * 17));
      }
      if (it.ray) {
        const p = t / 1000 + it.ph;
        it.el.style.opacity = .75 + .25 * Math.sin(p * .5);
        it.el.style.transform += ` rotate(${Math.sin(p * .21) * 1.6}deg)`;
      }
    }
    return { x: -camX, y: 0, s: 1 };
  }
  return { mount, set, update, get current() { return cur; }, get width() { return W; }, get marks() { return (M && M.marks) || {}; } };
})();
