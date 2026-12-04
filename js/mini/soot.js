/* 小游戏：铜匠铺 · 拭灰描纹（soot）
 * 第一段「拭」：按住来回擦，擦去铜板上的炉烟，露出锤痕与铜锈脉络。擦净约 65% 后脉络亮一下，余灰自褪。
 * 第二段「描」：脉络里几道粗纹合成古体「穴」字。按笔顺顺着发亮的纹描过去，大致沿着走就算；每成一笔变金。
 * BZ.Mini.soot({ firstTime }) → Promise<{ ok:true, card:'tongxue', time }>
 *
 * 成字后的注「穴，土室也。」出自《说文解字·卷七·穴部》，原文：
 *   「穴，土室也。从宀八聲。凡穴之屬皆从穴。」
 *   核对来源：chinesenotes.com《说文·穴部》（shuowen008_42xue）、shuowen.org 穴部、国学大师说文条目，三处一致。
 *   （维基文库 說文解字/07 当时网络不通，未能直接打开核对。）
 */
window.BZ = window.BZ || {};
BZ.Mini = BZ.Mini || {};

BZ.Mini.soot = function (opts) {
  opts = opts || {};
  const U = BZ.MiniUtil, A = BZ.Audio;
  const W = 900, H = 560, PX = 350, PY = 170;    // 铜板大小与位置（舞台坐标）
  const SR = 0.5;                                 // 烟灰、辉光、轨迹几层降采样，低端机擦起来也不卡
  const SW = W * SR, SH = H * SR;
  const GOAL = 0.65;                              // 擦净多少后自动褪灰
  const MW = 90, MH = 56;                         // 统计擦净比例用的小网格
  const TOL = 46;                                 // 描纹判定半径（舞台像素），比 trace.js 宽松得多
  const first = opts.firstTime !== false;
  const t0 = performance.now();
  const rand = (a, b) => a + Math.random() * (b - a);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  /* ---------------- 铜板轮廓：铸出来的厚板，四角有缺 ---------------- */
  const edge = [];
  (function () {
    const m = 8, c = 26;
    const cs = [[m + c, m], [W - m - c * 0.6, m], [W - m, m + c * 0.8], [W - m, H - m - c], [W - m - c * 1.2, H - m],
      [m + c * 0.5, H - m], [m, H - m - c * 0.7], [m, m + c * 1.1]];
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i], b = cs[(i + 1) % cs.length];
      const n = Math.max(2, Math.round(dist(a, b) / 24));
      for (let k = 0; k < n; k++) { const t = k / n; edge.push([a[0] + (b[0] - a[0]) * t + rand(-1.8, 1.8), a[1] + (b[1] - a[1]) * t + rand(-1.8, 1.8)]); }
    }
  })();
  function platePath(c, inset) {
    const kx = inset ? (W / 2 - inset) / (W / 2) : 1, ky = inset ? (H / 2 - inset) / (H / 2) : 1;
    c.beginPath();
    edge.forEach((p, i) => { const x = W / 2 + (p[0] - W / 2) * kx, y = H / 2 + (p[1] - H / 2) * ky; i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.closePath();
  }

  /* ---------------- 「穴」字的四道纹（铜板坐标，三次贝塞尔首尾相接） ----------------
   * 仿小篆：顶上一点；宀作一道圆拱屋顶，自左脚翻过屋脊落到右脚；屋下两笔往外撇的「八」。 */
  const GLYPH = [
    { w: 10, pts: [[450, 74], [452, 96], [451, 118], [449, 142]] },
    { w: 11, pts: [[284, 470], [280, 380], [279, 300], [293, 250], [307, 202], [380, 172], [450, 166],
      [520, 172], [593, 202], [607, 250], [621, 300], [620, 380], [616, 470]] },
    { w: 10, pts: [[420, 232], [421, 302], [404, 374], [344, 452]] },
    { w: 10, pts: [[480, 232], [479, 302], [496, 374], [556, 452]] },
  ];
  function bez(p0, p1, p2, p3, t) {
    const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
  }
  function buildStroke(g) {
    const fine = [];
    for (let i = 0; i + 3 < g.pts.length; i += 3) for (let k = i ? 1 : 0; k <= 60; k++) fine.push(bez(g.pts[i], g.pts[i + 1], g.pts[i + 2], g.pts[i + 3], k / 60));
    // 等距重采样
    const D = 6, eq = [fine[0]];
    let acc = 0;
    for (let i = 1; i < fine.length; i++) {
      let a = fine[i - 1]; const b = fine[i];
      let L = dist(a, b);
      while (acc + L >= D) {
        const t = (D - acc) / L, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        eq.push(p); a = p; L = dist(a, b); acc = 0;
      }
      acc += L;
    }
    if (dist(eq[eq.length - 1], fine[fine.length - 1]) > 2) eq.push(fine[fine.length - 1]);
    // 顺法线方向抖一抖，像铜锈自己长出来的
    const n = eq.length, ph = [rand(0, 7), rand(0, 7)];
    const pts = eq.map((p, i) => {
      const a = eq[Math.max(0, i - 1)], b = eq[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1];
      const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const s = i * D, env = 0.4 + 0.6 * Math.min(1, Math.min(i, n - 1 - i) / 4);
      const off = (3.2 * Math.sin(s / 26 + ph[0]) + 1.5 * Math.sin(s / 9 + ph[1]) + rand(-0.5, 0.5)) * env;
      return [p[0] - ty * off, p[1] + tx * off];
    });
    const cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
    const d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
    return { pts, cum, len: cum[n - 1], w: g.w, d, hit: new Uint8Array(n), travel: 0, done: false };
  }
  const S = GLYPH.map(buildStroke);

  /* ---------------- 铜锈脉络：随机游走、分叉 ---------------- */
  const veins = [];   // { pts, w, glyph }
  function grow(x, y, a, len, w, depth) {
    const pts = [[x, y]];
    let curve = rand(-0.04, 0.04);
    for (let s = 0; s < len; s += 5) {
      curve += rand(-0.05, 0.05); curve *= 0.9; a += curve + rand(-0.12, 0.12);
      x += Math.cos(a) * 5; y += Math.sin(a) * 5;
      if (x < 16 || y < 16 || x > W - 16 || y > H - 16) break;
      pts.push([x, y]);
      if (depth < 3 && Math.random() < 0.035) grow(x, y, a + (Math.random() < 0.5 ? -1 : 1) * rand(0.5, 1.2), len * rand(0.25, 0.5), w * rand(0.45, 0.7), depth + 1);
    }
    if (pts.length > 2) veins.push({ pts, w });
  }
  for (let i = 0; i < 16; i++) {                     // 从板边往里长
    const side = i % 4;
    const x = side === 0 ? rand(20, 60) : side === 1 ? rand(W - 60, W - 20) : rand(40, W - 40);
    const y = side === 2 ? rand(20, 50) : side === 3 ? rand(H - 50, H - 20) : rand(40, H - 40);
    grow(x, y, Math.atan2(H / 2 - y, W / 2 - x) + rand(-0.9, 0.9), rand(160, 420), rand(2, 3.4), 0);
  }
  for (let i = 0; i < 10; i++) grow(rand(80, W - 80), rand(60, H - 60), rand(0, 7), rand(80, 240), rand(1.4, 2.6), 1);
  // 从「穴」字的纹上分出细枝、两头接进网里，看上去是同一张网里长出来的
  S.forEach(st => {
    const n = st.pts.length;
    for (let i = 4; i < n - 4; i += 7) {
      if (Math.random() > 0.5) continue;
      const a = st.pts[i - 1], b = st.pts[i + 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      grow(st.pts[i][0], st.pts[i][1], ang + (Math.random() < 0.5 ? -1 : 1) * rand(0.6, 1.3), rand(30, 110), rand(2, 3.4), 2);
    }
    [[0, 1], [n - 1, n - 2]].forEach(([e, f]) => {
      const p = st.pts[e], q = st.pts[f];
      grow(p[0], p[1], Math.atan2(p[1] - q[1], p[0] - q[0]) + rand(-0.5, 0.5), rand(40, 90), 2.6, 2);
    });
  });

  /* ---------------- DOM ---------------- */
  const glowDefs = id => `<defs><filter id="${id}" filterUnits="userSpaceOnUse" x="-40" y="-40" width="${W + 80}" height="${H + 80}"><feGaussianBlur stdDeviation="6"/></filter></defs>`;
  const glowPaths = (list, w, cls) => list.map(st => `<path class="${cls}" d="${st.d}" stroke-width="${(st.w * w).toFixed(1)}"/>`).join('');
  const root = U.root('mini-soot', `
    <img class="soot-bg" src="${U.asset('scenes/smithy.svg')}" alt="">
    <div class="soot-dim"></div>
    <div class="soot-plate" style="left:${PX}px;top:${PY}px;width:${W}px;height:${H}px">
      <div class="soot-shadow"></div>
      <canvas class="soot-base" width="${W}" height="${H}"></canvas>
      <svg class="soot-gall" viewBox="0 0 ${W} ${H}">${glowDefs('bzSootBlurA')}<g filter="url(#bzSootBlurA)">${glowPaths(S, 2.4, 'soot-gl')}</g></svg>
      <svg class="soot-gcur" viewBox="0 0 ${W} ${H}">${glowDefs('bzSootBlurC')}<g filter="url(#bzSootBlurC)"></g></svg>
      <svg class="soot-halo" viewBox="0 0 ${W} ${H}">${glowDefs('bzSootBlurH')}<g filter="url(#bzSootBlurH)">${glowPaths(S, 3.6, 'soot-hl')}</g></svg>
      <svg class="soot-gold" viewBox="0 0 ${W} ${H}">
        <defs><filter id="bzSootGold" filterUnits="userSpaceOnUse" x="-40" y="-40" width="${W + 80}" height="${H + 80}">
          <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
        <g filter="url(#bzSootGold)">${S.map(st => `<path class="soot-au" d="${st.d}" stroke-width="${(st.w * 0.85).toFixed(1)}"/>`).join('')}</g>
        <g>${S.map(st => `<path class="soot-au2" d="${st.d}" stroke-width="${(st.w * 0.3).toFixed(1)}"/>`).join('')}</g>
      </svg>
      <canvas class="soot-soot" width="${SW}" height="${SH}"></canvas>
      <canvas class="soot-glow" width="${SW}" height="${SH}"></canvas>
      <canvas class="soot-trail" width="${SW}" height="${SH}"></canvas>
      <div class="soot-ghost"></div>
      <div class="soot-seal"><span>铜穴</span></div>
    </div>
    <canvas class="soot-fx" width="800" height="450"></canvas>
    <div class="soot-rag"><svg width="96" height="78" viewBox="0 0 96 78">
      <path d="M12 34 C6 18 24 6 46 10 C64 3 88 12 86 32 C92 50 78 68 56 66 C40 74 16 68 12 54 C4 48 6 40 12 34Z" fill="#6b5a4c" stroke="#1a1414" stroke-width="2" stroke-linejoin="round"/>
      <path d="M22 26 C34 20 50 22 60 30 M30 44 C44 38 60 42 72 50 M50 14 C54 22 52 30 46 36" fill="none" stroke="#4a3c32" stroke-width="2" stroke-linecap="round"/>
      <path d="M26 22 C38 15 52 16 62 22" fill="none" stroke="#8f7c6a" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
      <path d="M16 52 C30 64 52 66 74 58 C70 66 56 70 42 70 C28 70 18 62 16 52Z" fill="#0d0b0a" opacity=".55"/>
      <path d="M84 34 L94 30 L90 40Z M10 40 L2 44 L8 48Z" fill="#6b5a4c" stroke="#1a1414" stroke-width="1.5" stroke-linejoin="round"/>
    </svg></div>
    <div class="soot-finger"></div>
    <div class="soot-note">
      <div class="soot-note-ch">穴</div>
      <div class="soot-note-t">穴，土室也。</div>
      <div class="soot-note-s">——《说文解字》</div>
      <div class="soot-note-card">得字卡 · 铜穴</div>
    </div>
    <div class="mini-title">拭 · 灰</div>
    <div class="mini-sub">老冶不让人碰的那块铜板，被炉烟熏得乌黑</div>
  `);
  const $ = s => root.querySelector(s);
  const plate = $('.soot-plate'), baseCv = $('.soot-base'), glowCv = $('.soot-glow'), sootCv = $('.soot-soot'), trailCv = $('.soot-trail');
  const gcurG = $('.soot-gcur g'), gallEl = $('.soot-gall'), gcurEl = $('.soot-gcur'), haloEl = $('.soot-halo');
  const goldPaths = [...root.querySelectorAll('.soot-au')], gold2Paths = [...root.querySelectorAll('.soot-au2')], glPaths = [...root.querySelectorAll('.soot-gl')];
  const rag = $('.soot-rag'), finger = $('.soot-finger'), ghostEl = $('.soot-ghost');
  const titleEl = $('.mini-title'), subEl = $('.mini-sub');
  const fxCv = $('.soot-fx'), fx = fxCv.getContext('2d');
  fx.setTransform(0.5, 0, 0, 0.5, 0, 0);

  /* ---------------- 铜面（只画一次） ---------------- */
  function drawVein(c, v, colors, glyph) {
    const pts = v.pts, n = pts.length;
    c.lineCap = 'round'; c.lineJoin = 'round';
    colors.forEach(([col, k]) => {                   // 不透明色逐段画，粗细才能变而不起珠子
      c.strokeStyle = col;
      for (let i = 1; i < n; i++) {
        const t = i / (n - 1);
        const taper = glyph ? Math.min(1, Math.min(i, n - i) / 4) * 0.6 + 0.4 : Math.min(1, i / 4) * (1 - 0.7 * t);
        c.lineWidth = Math.max(0.6, v.w * k * taper * (0.8 + 0.2 * Math.sin(i * 0.37 + v.w * 3)));
        c.beginPath(); c.moveTo(pts[i - 1][0], pts[i - 1][1]); c.lineTo(pts[i][0], pts[i][1]); c.stroke();
      }
    });
    c.strokeStyle = glyph ? 'rgba(200,236,220,.4)' : 'rgba(176,220,200,.3)';   // 一线高光
    c.lineWidth = Math.max(0.5, v.w * (glyph ? 0.22 : 0.3));
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0] - 0.7, p[1] - 0.7) : c.moveTo(p[0] - 0.7, p[1] - 0.7)); c.stroke();
  }
  (function drawCopper() {
    const c = baseCv.getContext('2d');
    platePath(c);
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#b47a4c'); g.addColorStop(0.45, '#c08a58'); g.addColorStop(1, '#8a5a3b');
    c.fillStyle = g; c.fill();
    c.save(); platePath(c); c.clip();
    for (let i = 0; i < 40; i++) {                   // 大片明暗起伏
      const x = rand(0, W), y = rand(0, H), r = rand(60, 200), dark = Math.random() < 0.55;
      const rg = c.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, dark ? 'rgba(90,52,30,.2)' : 'rgba(222,178,112,.16)'); rg.addColorStop(1, 'rgba(90,52,30,0)');
      c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 320; i++) {                  // 锤痕：凹坑左上背光、右下受光
      const x = rand(10, W - 10), y = rand(10, H - 10), r = rand(5, 15), ry = r * rand(0.7, 1), rot = rand(-0.6, 0.6);
      c.save(); c.translate(x, y); c.rotate(rot);
      c.fillStyle = 'rgba(80,48,28,.1)'; c.beginPath(); c.ellipse(0, 0, r, ry, 0, 0, 7); c.fill();
      c.lineWidth = rand(1, 1.8);
      c.strokeStyle = 'rgba(66,38,20,.38)'; c.beginPath(); c.ellipse(0, 0, r, ry, 0, Math.PI * 0.9, Math.PI * 1.65); c.stroke();
      c.strokeStyle = 'rgba(255,226,170,.34)'; c.beginPath(); c.ellipse(0, 0, r, ry, 0, -Math.PI * 0.1, Math.PI * 0.6); c.stroke();
      c.restore();
    }
    c.lineCap = 'round';
    for (let i = 0; i < 160; i++) {                  // 细划痕
      const x = rand(0, W), y = rand(0, H), a = rand(-0.4, 0.4) + (Math.random() < 0.5 ? 0 : Math.PI / 2), L = rand(8, 40);
      c.strokeStyle = Math.random() < 0.5 ? 'rgba(255,220,170,.13)' : 'rgba(60,35,20,.16)'; c.lineWidth = rand(0.5, 1.1);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke();
    }
    for (let i = 0; i < 22; i++) {                   // 铜锈斑，多在板边
      const nearEdge = Math.random() < 0.7;
      const x = nearEdge ? (Math.random() < 0.5 ? rand(0, 120) : rand(W - 120, W)) : rand(0, W), y = nearEdge ? rand(0, H) : (Math.random() < 0.5 ? rand(0, 90) : rand(H - 90, H));
      const r = rand(30, 110), rg = c.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, `rgba(95,160,138,${rand(0.18, 0.38).toFixed(2)})`); rg.addColorStop(0.6, 'rgba(46,90,78,.12)'); rg.addColorStop(1, 'rgba(46,90,78,0)');
      c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
      for (let k = 0; k < 40; k++) { c.fillStyle = Math.random() < 0.6 ? 'rgba(95,160,138,.55)' : 'rgba(46,90,78,.5)'; const a = rand(0, 7), rr = r * Math.sqrt(Math.random()) * 0.8; c.fillRect(x + Math.cos(a) * rr, y + Math.sin(a) * rr, rand(1, 3), rand(1, 3)); }
    }
    const VC = [['#2e5a4e', 1.7], ['#5fa08a', 1]];
    veins.forEach(v => drawVein(c, v, VC, false));
    S.forEach(st => drawVein(c, st, [['#2e5a4e', 1.5], ['#5fa08a', 1], ['#7db8a2', 0.4]], true));
    veins.concat(S).forEach(v => {                   // 脉络边上结的锈粒
      for (let k = 0; k < v.pts.length; k += 2) {
        if (Math.random() < 0.5) continue;
        const p = v.pts[k];
        c.fillStyle = Math.random() < 0.5 ? 'rgba(95,160,138,.6)' : 'rgba(46,90,78,.55)';
        c.beginPath(); c.arc(p[0] + rand(-2, 2) * v.w, p[1] + rand(-2, 2) * v.w, rand(0.5, 1.8), 0, 7); c.fill();
      }
    });
    const vg = c.createRadialGradient(W / 2, H / 2, W * 0.28, W / 2, H / 2, W * 0.62);
    vg.addColorStop(0, 'rgba(40,22,12,0)'); vg.addColorStop(1, 'rgba(40,22,12,.45)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
    c.restore();
    platePath(c); c.lineWidth = 6; c.strokeStyle = '#2a1d16'; c.stroke();
    platePath(c, 7); c.lineWidth = 1.6; c.strokeStyle = 'rgba(232,190,130,.35)'; c.stroke();
  })();

  // 脉络亮起时的辉光层
  (function drawGlow() {
    const c = glowCv.getContext('2d');
    c.setTransform(SR, 0, 0, SR, 0, 0);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.shadowColor = 'rgba(95,200,160,.95)'; c.shadowBlur = 8;
    veins.concat(S).forEach(v => {
      c.strokeStyle = v.d ? 'rgba(200,245,225,.95)' : 'rgba(160,230,205,.8)';
      c.lineWidth = v.w * (v.d ? 1.3 : 1);
      c.beginPath(); v.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
    });
  })();

  /* ---------------- 烟灰 ---------------- */
  const sx = sootCv.getContext('2d');
  (function drawSoot() {
    sx.setTransform(SR, 0, 0, SR, 0, 0);
    platePath(sx, 3); sx.fillStyle = '#16110e'; sx.fill();
    sx.save(); platePath(sx, 3); sx.clip();
    const tg = sx.createLinearGradient(0, 0, 0, H);   // 烟往上走，上头更黑
    tg.addColorStop(0, 'rgba(0,0,0,.35)'); tg.addColorStop(0.55, 'rgba(0,0,0,0)');
    sx.fillStyle = tg; sx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const x = rand(0, W), y = rand(0, H), dark = Math.random() < 0.6, r = dark ? rand(30, 150) : rand(20, 90);
      const rg = sx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, dark ? `rgba(4,3,3,${rand(0.2, 0.45).toFixed(2)})` : `rgba(62,50,42,${rand(0.08, 0.2).toFixed(2)})`);
      rg.addColorStop(1, 'rgba(4,3,3,0)');
      sx.fillStyle = rg; sx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 14; i++) {                    // 一道道熏上去的烟舌
      const x = rand(30, W - 30), w = rand(20, 60), h = rand(160, 380);
      const lg = sx.createLinearGradient(0, H, 0, H - h);
      lg.addColorStop(0, 'rgba(4,3,3,.3)'); lg.addColorStop(1, 'rgba(4,3,3,0)');
      sx.fillStyle = lg;
      sx.beginPath(); sx.moveTo(x - w, H); sx.bezierCurveTo(x - w * 0.6, H - h * 0.5, x + rand(-20, 20), H - h * 0.8, x + rand(-10, 10), H - h);
      sx.bezierCurveTo(x + w * 0.3, H - h * 0.6, x + w * 0.7, H - h * 0.3, x + w, H); sx.fill();
    }
    sx.restore();
    sx.setTransform(1, 0, 0, 1, 0, 0);
    const img = sx.getImageData(0, 0, SW, SH), d = img.data;   // 颗粒
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const n = (Math.random() - 0.5) * 26 + (Math.random() < 0.035 ? 38 : 0);
      d[i] += n; d[i + 1] += n * 0.92; d[i + 2] += n * 0.85;
    }
    sx.putImageData(img, 0, 0);
  })();

  // 擦子：用一张对齐铜板的颗粒图案去擦——有的灰粒粘得牢、有的一抹就掉，边缘自然是一粒粒的
  const RUB_R = 21;                                  // 烟灰层像素
  const grain = document.createElement('canvas'); grain.width = grain.height = 128;
  (function () {
    const g = grain.getContext('2d'), img = g.createImageData(128, 128), d = img.data;
    for (let i = 0; i < 128 * 128; i++) {
      const r = Math.random();
      d[i * 4 + 3] = 255 * (r < 0.2 ? rand(0.01, 0.04) : r < 0.86 ? rand(0.05, 0.12) : rand(0.16, 0.3));
    }
    g.putImageData(img, 0, 0);
  })();
  const grainPat = sx.createPattern(grain, 'repeat');
  let dirty = false;
  function wipe(x0, y0, x1, y1) {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / 6));
    sx.globalCompositeOperation = 'destination-out';
    sx.fillStyle = grainPat;
    for (let k = 1; k <= n; k++) {
      const x = (x0 + (x1 - x0) * k / n) * SR, y = (y0 + (y1 - y0) * k / n) * SR;
      sx.beginPath(); sx.arc(x, y, RUB_R * rand(0.65, 1), 0, 7);
      for (let j = 0; j < 2; j++) {                  // 旁边带两小团，边缘参差
        const a = rand(0, 7), r = RUB_R * rand(0.2, 0.4), dd = RUB_R * rand(0.6, 1);
        sx.moveTo(x + Math.cos(a) * dd + r, y + Math.sin(a) * dd); sx.arc(x + Math.cos(a) * dd, y + Math.sin(a) * dd, r, 0, 7);
      }
      sx.fill();
    }
    sx.globalCompositeOperation = 'source-over';
    dirty = true;
  }
  // 统计擦净的比例：把烟灰层缩到 90×56 读 alpha
  const meas = document.createElement('canvas'); meas.width = MW; meas.height = MH;
  const mx = meas.getContext('2d', { willReadFrequently: true });
  mx.setTransform(MW / W, 0, 0, MH / H, 0, 0); platePath(mx, 16); mx.fillStyle = '#fff'; mx.fill();
  mx.setTransform(1, 0, 0, 1, 0, 0);
  const inside = new Uint8Array(MW * MH);
  (function () { const d = mx.getImageData(0, 0, MW, MH).data; for (let i = 0; i < MW * MH; i++) inside[i] = d[i * 4 + 3] > 200 ? 1 : 0; })();
  const insideN = inside.reduce((a, b) => a + b, 0) || 1;
  function measure() {
    mx.clearRect(0, 0, MW, MH); mx.drawImage(sootCv, 0, 0, MW, MH);
    const d = mx.getImageData(0, 0, MW, MH).data;
    let k = 0;
    for (let i = 0; i < MW * MH; i++) if (inside[i] && d[i * 4 + 3] < 70) k++;
    return k / insideN;
  }

  /* ---------------- 声音 ---------------- */
  let scrub = null;
  function scrubSound() {
    if (scrub) return scrub;
    try {
      A.ensure();
      const ctx = A.ctx;
      const src = ctx.createBufferSource(); src.buffer = A.noise(2); src.loop = true;
      // 擦铜锈声调暖：低通 ≤1600Hz，音量压柔
      const bp = ctx.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 1100; bp.Q.value = 0.4;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 200;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(A.out); src.start();
      scrub = { src, g, bp, ctx };
    } catch (e) { scrub = null; }
    return scrub;
  }
  let lastBrush = 0;
  function scrubLevel(v) {
    if (!scrub) {                                    // 合成不了时退回节流的 brush
      const now = performance.now();
      if (v > 0.3 && now - lastBrush > 200) { lastBrush = now; try { A.brush(); } catch (e) { } }
      return;
    }
    const t = scrub.ctx.currentTime;
    scrub.g.gain.setTargetAtTime(Math.min(0.08, v * 0.045), t, 0.06);
    scrub.bp.frequency.setTargetAtTime(900 + Math.min(700, v * 280), t, 0.08);
  }
  function stopScrub() {
    if (!scrub) return;
    try { scrub.g.gain.setTargetAtTime(0, scrub.ctx.currentTime, 0.03); const s = scrub.src; setTimeout(() => { try { s.stop(); } catch (e) { } }, 200); } catch (e) { }
    scrub = null;
  }
  function ting(k) {                                  // 成一笔：清脆的一声
    try {
      A.ensure(); const ctx = A.ctx, t = ctx.currentTime, f = [659, 784, 880, 1047][k % 4];
      [[1, 0.16, 1.1], [2.76, 0.04, 0.5]].forEach(([r, v, len]) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * r;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g); g.connect(A.out); o.start(t); o.stop(t + len + 0.05);
      });
    } catch (e) { }
  }

  /* ---------------- 粒子 ---------------- */
  const parts = [];
  function soot(x, y, n, spread, up) {
    for (let i = 0; i < n; i++) parts.push({ x: x + rand(-spread, spread), y: y + rand(-spread, spread), vx: rand(-25, 25), vy: up ? rand(-50, -10) : rand(0, 40), g: up ? -10 : 160, r: rand(0.8, 2.6), life: 0, max: rand(0.5, up ? 2 : 1.1), c: Math.random() < 0.7 ? '22,18,15' : '70,62,56' });
  }
  function spark(x, y, n, spread) {
    for (let i = 0; i < n; i++) parts.push({ x: x + rand(-spread, spread), y: y + rand(-spread, spread), vx: rand(-20, 20), vy: rand(-70, -20), g: 20, r: rand(1, 2.6), life: 0, max: rand(0.6, 1.4), c: Math.random() < 0.6 ? '243,217,145' : '201,164,92', glow: true });
  }

  /* ---------------- 描纹 ---------------- */
  let cur = 0;
  function dashFor(st) {
    const n = st.pts.length, runs = [];
    const a = i => i === 0 ? 0 : (st.cum[i - 1] + st.cum[i]) / 2, b = i => i === n - 1 ? st.len : (st.cum[i] + st.cum[i + 1]) / 2;
    for (let k = 0; k < n;) { const v = st.hit[k]; let j = k; while (j + 1 < n && st.hit[j + 1] === v) j++; runs.push([v, a(k), b(j)]); k = j + 1; }
    const arr = runs[0][0] ? [] : [0];
    runs.forEach(r => arr.push((r[2] - r[1]).toFixed(1)));
    if (arr.length % 2) arr.push((st.len + 20).toFixed(0));   // 末尾留一段长空白，图案不会从头再来一遍
    else arr[arr.length - 1] = (+arr[arr.length - 1] + st.len + 20).toFixed(0);
    return arr.join(' ');
  }
  function paintGold(i) {
    const st = S[i], any = st.hit.some(v => v);
    [goldPaths[i], gold2Paths[i]].forEach(p => {
      p.style.display = any ? '' : 'none';
      p.setAttribute('stroke-dasharray', dashFor(st));
      p.classList.toggle('lit', st.done);
    });
  }
  S.forEach((st, i) => paintGold(i));
  function setCur() {
    gcurG.innerHTML = cur < S.length ? `<path class="soot-gc" d="${S[cur].d}" stroke-width="${(S[cur].w * 2.6).toFixed(1)}"/>` : '';
    glPaths.forEach((p, i) => p.classList.toggle('lit', i < cur));
  }
  function nearStroke(st, x, y) {
    for (let i = 0; i < st.pts.length; i += 2) { const q = st.pts[i]; if ((q[0] - x) ** 2 + (q[1] - y) ** 2 < TOL * TOL) return true; }
    return false;
  }
  function traceSeg(a, b) {
    if (cur >= S.length) return;
    const st = S[cur], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(L / 8));
    let changed = false;
    for (let k = 0; k <= n; k++) {
      const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n;
      let near = false;
      for (let i = 0; i < st.pts.length; i++) {
        const q = st.pts[i];
        if ((q[0] - x) ** 2 + (q[1] - y) ** 2 < TOL * TOL) { near = true; if (!st.hit[i]) { st.hit[i] = 1; changed = true; } }
      }
      const seg = k ? L / n : 0;
      if (near) { st.travel += seg; down.near += seg; }
      else if (S.some((o, j) => j > cur && nearStroke(o, x, y))) down.other += seg;
    }
    if (changed) paintGold(cur);
    checkStroke();
  }
  function checkStroke() {
    const st = S[cur], n = st.pts.length, e = Math.max(2, Math.round(n * 0.12));
    let c = 0; for (let i = 0; i < n; i++) c += st.hit[i];
    let h0 = 0, h1 = 0; for (let i = 0; i < e; i++) { h0 |= st.hit[i]; h1 |= st.hit[n - 1 - i]; }
    if (c / n < 0.8 || !h0 || !h1 || st.travel < Math.min(st.len * 0.5, 260)) return;
    st.done = true; st.hit.fill(1);
    paintGold(cur);
    ting(cur);
    st.pts.forEach((p, i) => { if (i % 3 === 0) spark(PX + p[0], PY + p[1], 1, 6); });
    cur++; ghost = null; wrong = 0;
    setCur();
    if (cur >= S.length) win();
  }
  // 轨迹
  const tx = trailCv.getContext('2d');
  tx.setTransform(SR, 0, 0, SR, 0, 0); tx.lineCap = 'round'; tx.lineJoin = 'round';
  let trailLive = 0;
  function drawTrail(a, b) {
    tx.strokeStyle = 'rgba(248,226,160,.5)'; tx.lineWidth = 12;
    tx.beginPath(); tx.moveTo(a.x, a.y); tx.lineTo(b.x + 0.01, b.y); tx.stroke();
    tx.strokeStyle = 'rgba(255,246,214,.7)'; tx.lineWidth = 4;
    tx.beginPath(); tx.moveTo(a.x, a.y); tx.lineTo(b.x + 0.01, b.y); tx.stroke();
    trailLive = 1.4;
  }
  // 提示：一粒光沿着当前那一笔走一遍
  let ghost = null, wrong = 0;
  function runGhost() { if (cur < S.length) ghost = { t: 0, rep: 0 }; }

  /* ---------------- 主循环 ---------------- */
  let raf = 0, last = performance.now(), lastMeasure = 0, fxLive = false, phase = 'wipe', progress = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (dirty && phase === 'wipe' && now - lastMeasure > 160) {
      lastMeasure = now; dirty = false;
      progress = measure();
      if (progress >= GOAL) reveal();
    }
    if (trailLive > 0) {
      trailLive -= dt;
      tx.save(); tx.setTransform(1, 0, 0, 1, 0, 0);
      if (trailLive <= 0) tx.clearRect(0, 0, SW, SH);
      else { tx.globalCompositeOperation = 'destination-out'; tx.fillStyle = 'rgba(0,0,0,.09)'; tx.fillRect(0, 0, SW, SH); }
      tx.restore();
    }
    if (parts.length || fxLive) {
      fx.clearRect(0, 0, 1600, 900);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life += dt;
        if (p.life > p.max) { parts.splice(i, 1); continue; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        const k = 1 - p.life / p.max;
        if (p.glow) { fx.globalAlpha = k * 0.35; fx.fillStyle = `rgb(${p.c})`; fx.beginPath(); fx.arc(p.x, p.y, p.r * 3, 0, 7); fx.fill(); }
        fx.globalAlpha = k * 0.85; fx.fillStyle = `rgb(${p.c})`; fx.beginPath(); fx.arc(p.x, p.y, p.r, 0, 7); fx.fill();
      }
      fx.globalAlpha = 1;
      fxLive = parts.length > 0;
    }
    if (ghost && phase === 'trace') {
      ghost.t += dt / 1.7;
      if (ghost.t >= 1) { ghost.t = 0; if (++ghost.rep >= 2) ghost = null; }
      if (ghost) {
        const st = S[cur], i = Math.min(st.pts.length - 1, Math.floor(ghost.t * st.pts.length)), p = st.pts[i];
        ghostEl.style.transform = `translate(${p[0]}px, ${p[1]}px)`;
        ghostEl.style.opacity = Math.min(1, Math.min(ghost.t, 1 - ghost.t) * 8).toFixed(2);
      }
    }
    if (!ghost) ghostEl.style.opacity = 0;
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  /* ---------------- 交互 ---------------- */
  let down = null, lastAct = performance.now();
  const local = e => { const s = U.toStage(e); return { x: s.x - PX, y: s.y - PY, sx: s.x, sy: s.y }; };
  const onPlate = p => p.x > 0 && p.y > 0 && p.x < W && p.y < H;
  function moveCursor(p) {
    const over = onPlate(p) || !!down;
    rag.classList.toggle('on', phase === 'wipe' && over);
    finger.classList.toggle('on', phase === 'trace' && over);
    if (phase === 'wipe') rag.style.transform = `translate(${p.sx - 48}px, ${p.sy - 39}px) rotate(${down ? -8 + Math.sin(p.sx / 30) * 6 : -14}deg) scale(${down ? 0.94 : 1})`;
    else finger.style.transform = `translate(${p.sx}px, ${p.sy}px)`;
  }
  root.addEventListener('pointermove', e => moveCursor(local(e)));
  root.addEventListener('pointerleave', () => { rag.classList.remove('on'); finger.classList.remove('on'); });
  plate.addEventListener('pointerdown', e => {
    if (phase !== 'wipe' && phase !== 'trace') return;
    const p = local(e);
    if (!onPlate(p)) return;
    e.preventDefault();
    try { plate.setPointerCapture(e.pointerId); } catch (er) { }
    down = { x: p.x, y: p.y, t: performance.now(), v: 0, near: 0, other: 0 };
    lastAct = performance.now();
    if (phase === 'wipe') { scrubSound(); wipe(p.x, p.y, p.x, p.y); }
    else { drawTrail(p, p); traceSeg(p, p); }
    moveCursor(p);
  });
  plate.addEventListener('pointermove', e => {
    if (!down) return;
    const p = local(e), now = performance.now();
    const dx = p.x - down.x, dy = p.y - down.y, L = Math.hypot(dx, dy);
    if (L < 1) return;
    down.v = down.v * 0.7 + L / Math.max(1, now - down.t) * 0.3;
    lastAct = now;
    if (phase === 'wipe') {
      wipe(down.x, down.y, p.x, p.y);
      scrubLevel(down.v);
      if (Math.random() < 0.5) soot(p.sx, p.sy + 10, 2, 22);
    } else if (phase === 'trace') {
      drawTrail(down, p); traceSeg(down, p);
    }
    if (down) { down.x = p.x; down.y = p.y; down.t = now; }
  });
  const up = () => {
    if (!down) return;
    if (phase === 'trace' && down.near < 30 && down.other > 100) {
      wrong++;
      U.tip(root, '笔顺不对——先描最亮的那一道', 2400);
      if (wrong >= 2) runGhost();
    }
    down = null; scrubLevel(0);
  };
  plate.addEventListener('pointerup', up);
  plate.addEventListener('pointercancel', up);

  let tipped = false, ghostAt = 0;
  const idle = setInterval(() => {
    const t = performance.now() - lastAct;
    if (phase === 'wipe' && !tipped && t > 18000) { tipped = true; U.tip(root, '按住鼠标不放，在铜板上来回擦', 3600); }
    if (phase === 'trace' && !down && !ghost && t > 9000 && performance.now() - ghostAt > 12000) { ghostAt = performance.now(); runGhost(); }
  }, 1000);

  /* ---------------- 段落切换 ---------------- */
  let ended = false, instantEnd = false, resolveFn;
  async function reveal() {
    if (phase !== 'wipe') return;
    phase = 'reveal'; down = null; stopScrub();
    rag.classList.remove('on');
    glowCv.classList.add('flash');
    try { A.brush(); } catch (e) { }
    await U.wait(700); if (ended) return;
    sootCv.classList.add('gone');
    for (let k = 0; k < 8; k++) { for (let j = 0; j < 22; j++) soot(PX + rand(20, W - 20), PY + rand(20, H - 20), 1, 4, true); await U.wait(110); if (ended) return; }
    await U.wait(600); if (ended) return;
    phase = 'trace'; lastAct = performance.now();
    titleEl.textContent = '描 · 纹'; subEl.textContent = '铜锈的脉络里，有几道在隐隐发亮';
    titleEl.classList.add('soot-swap'); subEl.classList.add('soot-swap');
    root.classList.add('p2');
    setCur();
    if (first) U.tip(root, '顺着发亮的纹路描', 3200);
  }
  async function win() {
    phase = 'done'; down = null; ghost = null;
    finger.classList.remove('on');
    root.classList.add('p3');
    try { A.gong(false); } catch (e) { }
    S.forEach(st => st.pts.forEach((p, i) => { if (i % 4 === 0) spark(PX + p[0], PY + p[1], 1, 10); }));
    await U.wait(1100); if (ended) return;
    root.classList.add('p4');
    titleEl.textContent = '得 · 铜 穴'; subEl.textContent = '这块铜板，是从矿洞最深处挖出来的';
    try { A.brush(); } catch (e) { }
    await U.wait(3600); if (ended) return;
    finish();
  }
  function finish() {
    if (ended) return; ended = true;
    cancelAnimationFrame(raf); clearInterval(idle); stopScrub();
    BZ.Mini._active = null;
    root.classList.add('out');
    setTimeout(() => root.remove(), instantEnd ? 0 : 400);
    resolveFn({ ok: true, card: 'tongxue', time: Math.round((performance.now() - t0) / 100) / 10 });
  }

  return new Promise(res => {
    resolveFn = res;
    BZ.Mini._active = {
      name: 'soot',
      solve() { if (ended) return; instantEnd = true; finish(); },
    };
    if (first) setTimeout(() => { if (!ended && phase === 'wipe') U.tip(root, '按住来回擦，擦掉烟灰', 3200); }, 600);
  });
};
