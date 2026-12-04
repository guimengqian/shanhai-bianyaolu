// 铜矿口 分层场景生成器（美术工具脚本，不属于项目）
import { writeFileSync, mkdirSync } from 'node:fs';
const OUT = process.env.HOME + '/Desktop/白泽图_demo/assets/scenes/mine/';
mkdirSync(OUT, { recursive: true });

/* ── 工具 ── */
let seed = 7;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const R = (a, b) => a + (b - a) * rnd();
let PREC = 10;
const f1 = n => (Math.round(n * PREC) / PREC).toString();
const P = pts => 'M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';
const PL = pts => 'M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L');
const lerp = (a, b, t) => a + (b - a) * t;
const hx = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], Math.max(0, Math.min(1, t)))).toString(16).padStart(2, '0')).join(''); };
// 平滑闭合曲线（Catmull-Rom → 贝塞尔）
function smooth(pts, closed = true) {
  const n = pts.length, g = i => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}
// 把多边形的每条边打碎、抖动，得到崩口的石头轮廓
function chip(pts, amt, seg = 26) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / seg));
    const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    for (let j = 0; j < k; j++) {
      const t = j / k, o = j === 0 ? 0 : R(-amt, amt);
      out.push([lerp(a[0], b[0], t) + nx * o, lerp(a[1], b[1], t) + ny * o]);
    }
  }
  return out;
}
const svg = (body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="900" viewBox="0 0 1600 900">
<defs>${defs}</defs>
${body}
</svg>
`;
const save = (name, s) => { writeFileSync(OUT + name + '.svg', s); console.log(name, (s.length / 1024).toFixed(1) + 'KB'); };

const MOON = [215, 118];

/* ════════════ 1. 天空 sky ════════════ */
{
  seed = 11;
  let stars = '';
  for (let i = 0; i < 70; i++) {
    const x = R(-40, 900), y = R(-20, 520);
    if (Math.hypot(x - MOON[0], y - MOON[1]) < 120) continue;
    const r = R(.5, 1.5), o = R(.15, .6) * (1 - y / 700);
    stars += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="#c9d6e0" opacity="${f1(o * 10) / 10}"/>`;
  }
  // 薄云：横向的冷灰长条，上沿被月光照亮
  let clouds = '';
  const cloud = (x, y, w, h, o) => {
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push([x + w * i / 10, y - Math.sin(Math.PI * i / 10) * h * R(.6, 1.1)]);
    for (let i = 10; i >= 0; i--) pts.push([x + w * i / 10 + R(-8, 8), y + h * .25 * Math.sin(Math.PI * i / 10)]);
    const d = smooth(pts);
    return `<path d="${d}" fill="#24303d" opacity="${o}"/><path d="${d}" fill="none" stroke="#7d93a6" stroke-width="1.2" opacity="${o * .5}" transform="translate(0 -1.5)"/>`;
  };
  clouds += cloud(40, 178, 360, 16, .75) + cloud(250, 140, 260, 10, .55) + cloud(-60, 300, 420, 22, .6) + cloud(330, 250, 380, 14, .5) + cloud(700, 90, 600, 18, .45);
  const body = `
<rect x="-80" y="-80" width="1760" height="1060" fill="url(#sk)"/>
<rect x="-80" y="-80" width="1760" height="1060" fill="url(#halo)"/>
${stars}
<circle cx="${MOON[0]}" cy="${MOON[1]}" r="58" fill="url(#corona)"/>
<circle cx="${MOON[0]}" cy="${MOON[1]}" r="36" fill="url(#moon)"/>
<g fill="#9fb0bd" opacity=".35"><circle cx="203" cy="108" r="7"/><circle cx="226" cy="128" r="9"/><circle cx="214" cy="135" r="4"/><circle cx="230" cy="104" r="4"/></g>
<path d="M${MOON[0] + 36} ${MOON[1]}a36 36 0 0 1-36 36a36 36 0 0 0 0-72a36 36 0 0 1 36 36z" fill="#2b3a4a" opacity=".22"/>
${clouds}`;
  const defs = `
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#090d14"/><stop offset=".45" stop-color="#141c27"/><stop offset=".75" stop-color="#1f2a37"/><stop offset="1" stop-color="#2a3644"/></linearGradient>
<radialGradient id="halo" gradientUnits="userSpaceOnUse" cx="${MOON[0]}" cy="${MOON[1]}" r="520"><stop offset="0" stop-color="#7d93a6" stop-opacity=".45"/><stop offset=".3" stop-color="#4a5e70" stop-opacity=".18"/><stop offset="1" stop-color="#2b3a4a" stop-opacity="0"/></radialGradient>
<radialGradient id="corona"><stop offset=".55" stop-color="#dfe6ea" stop-opacity=".35"/><stop offset="1" stop-color="#dfe6ea" stop-opacity="0"/></radialGradient>
<radialGradient id="moon" cx=".4" cy=".38" r=".7"><stop offset="0" stop-color="#f4f6f2"/><stop offset=".7" stop-color="#dfe6ea"/><stop offset="1" stop-color="#b9c6cf"/></radialGradient>`;
  save('sky', svg(body, defs));
}

/* ════════════ 2. 远山 far：更远更高的一座山（高远），几乎没有线条 ════════════ */
{
  seed = 21;
  const massif = [[-80, 980], [-80, 440], [60, 414], [160, 386], [250, 346], [320, 308], [380, 290], [430, 270], [470, 262], [520, 236], [560, 244], [620, 274], [700, 320], [800, 380], [1680, 440], [1680, 980]];
  const litSide = [[160, 386], [250, 346], [320, 308], [380, 290], [376, 360], [340, 450], [260, 520], [160, 520]];
  const lit2 = [[470, 262], [520, 236], [516, 300], [500, 380], [470, 440], [450, 360]];
  const body = `
<path d="${smooth(massif)}" fill="url(#pk)"/>
<path d="${smooth(litSide)}" fill="#3a4b5c" opacity=".2"/>
<path d="${smooth(lit2)}" fill="#3a4b5c" opacity=".22"/>
<path d="M160 386C200 370 230 356 250 346S300 316 320 308S400 284 430 270M470 262C490 254 505 242 520 236" fill="none" stroke="#7d93a6" stroke-width="2" opacity=".22"/>
<path d="${smooth([[-80, 980], [-80, 490], [60, 470], [170, 488], [280, 470], [400, 512], [560, 540], [800, 570], [1680, 590], [1680, 980]])}" fill="url(#r1)"/>
<path d="M-80 490C0 478 30 470 60 470S140 490 170 488S250 466 280 470" fill="none" stroke="#7d93a6" stroke-width="1.4" opacity=".22"/>`;
  const defs = `
<linearGradient id="pk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#202b38"/><stop offset=".55" stop-color="#18212b"/><stop offset="1" stop-color="#131a22"/></linearGradient>
<linearGradient id="r1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e2834"/><stop offset=".4" stop-color="#161d26"/><stop offset="1" stop-color="#11171e"/></linearGradient>`;
  save('far', svg(body, defs));
}

/* ════════════ 3. 中景 mid：左侧近一点的山梁 + 枯树 ════════════ */
{
  seed = 31;
  const top = [[-90, 560], [-20, 540], [60, 516], [130, 500], [190, 508], [250, 494], [320, 516], [380, 548], [440, 590], [500, 636], [560, 676], [640, 720], [700, 750]];
  const spur = [...top, [700, 980], [-90, 980]];
  let facets = '';
  const lit = [
    [[60, 516], [130, 500], [118, 560], [70, 600], [30, 584]],
    [[190, 508], [250, 494], [236, 548], [205, 576], [180, 548]],
    [[320, 516], [380, 548], [360, 590], [322, 600], [300, 562]],
    [[-20, 540], [60, 516], [30, 584], [-20, 600]],
  ];
  lit.forEach(p => facets += `<path d="${P(p)}" fill="#1f2935" opacity=".8"/>`);
  let tree = '';
  const branch = (x, y, ang, len, w, depth) => {
    if (depth === 0 || len < 6) return;
    const x2 = x + Math.sin(ang) * len, y2 = y - Math.cos(ang) * len;
    const mx = (x + x2) / 2 + R(-6, 6), my = (y + y2) / 2 + R(-6, 6);
    tree += `<path d="M${f1(x)} ${f1(y)}Q${f1(mx)} ${f1(my)} ${f1(x2)} ${f1(y2)}" stroke-width="${f1(w)}"/>`;
    const n = depth > 3 ? 2 : (rnd() < .5 ? 2 : 3);
    for (let i = 0; i < n; i++) branch(x2, y2, ang + R(-.7, .7) + (i - (n - 1) / 2) * .5, len * R(.6, .8), w * .62, depth - 1);
  };
  branch(160, 506, -.12, 56, 8, 6);
  const tree1 = tree; tree = '';
  branch(395, 566, .3, 34, 5, 5);
  const body = `
<path d="${smooth(spur)}" fill="url(#sp)"/>
${facets}
<path d="${PL(top.slice(0, 9))}" fill="none" stroke="#4a5e70" stroke-width="1.6" opacity=".5" stroke-linejoin="round"/>
<g stroke="#0a0e13" fill="none" stroke-linecap="round">${tree1}${tree}</g>
<g stroke="#4a5e70" fill="none" stroke-linecap="round" opacity=".35" transform="translate(-1.2 -.8)">${tree1}</g>`;
  const defs = `<linearGradient id="sp" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#121920"/><stop offset=".7" stop-color="#0d1218"/><stop offset="1" stop-color="#090c11"/></linearGradient>`;
  save('mid', svg(body, defs));
}

/* ════════════ 4. 行动层 main ════════════ */
const CX = 790, VP = [790, 470];
const MOUTH = [[616, 718], [606, 664], [614, 606], [608, 548], [622, 494], [632, 446], [656, 408], [674, 374], [708, 354], [740, 334], [782, 322], [814, 330], [846, 324], [880, 344], [906, 368], [930, 390], [944, 430], [958, 476], [954, 522], [966, 568], [964, 634], [976, 718]];
const scaleTo = (pts, k, c = VP) => pts.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k]);
const norm3 = v => { const l = Math.hypot(...v); return v.map(a => a / l); };
const LIGHT = norm3([-.55, -.6, .58]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function clipHalf(poly, nx, ny, c) {          // 保留 nx*x+ny*y <= c 的部分
  const out = [], f = p => p[0] * nx + p[1] * ny - c;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], fp = f(p), fq = f(q);
    if (fp <= 0) out.push(p);
    if ((fp <= 0) !== (fq <= 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}
const centroid = p => { let x = 0, y = 0; p.forEach(q => { x += q[0]; y += q[1]; }); return [x / p.length, y / p.length]; };
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; };
const inPoly = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
{
  seed = 43; PREC = 1;
  const tfilter = (id, mat, freq = '.022 .05', oct = 4, sd = 5, scale = 4) => `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${oct}" seed="${sd}"/>
  <feDiffuseLighting surfaceScale="${scale}" lighting-color="#fff" diffuseConstant="1.1"><feDistantLight azimuth="225" elevation="38"/></feDiffuseLighting>
  <feColorMatrix type="matrix" values="${mat}"/><feComposite in2="SourceAlpha" operator="in"/></filter>`;
  let defs = `
${tfilter('tex', '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.2 0 0 0 .8')}
${tfilter('texHi', '0 0 0 0 .66  0 0 0 0 .74  0 0 0 0 .8  1.8 0 0 0 -1.2')}
<filter id="rust" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".03 .045" numOctaves="3" seed="9"/>
  <feColorMatrix type="matrix" values="0 0 0 0 .27  0 0 0 0 .52  0 0 0 0 .44  0 9 0 0 -5.0"/><feComposite in2="SourceAlpha" operator="in"/></filter>
<filter id="rust2" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".05 .08" numOctaves="3" seed="13"/>
  <feColorMatrix type="matrix" values="0 0 0 0 .3  0 0 0 0 .58  0 0 0 0 .48  0 10 0 0 -6.1"/><feComposite in2="SourceAlpha" operator="in"/></filter>
<filter id="sb" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="sb2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.5"/></filter>
<filter id="sb10" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>
<linearGradient id="seep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fa08a" stop-opacity=".9"/><stop offset=".3" stop-color="#3f7f6c" stop-opacity=".6"/><stop offset="1" stop-color="#2e5a4e" stop-opacity="0"/></linearGradient>
`;
  /* ── 岩壁外形 ── */
  const cliffL = [[462, 734], [470, 700], [486, 672], [490, 630], [508, 596], [512, 552], [534, 520], [540, 474], [530, 446], [552, 420], [560, 380], [574, 352], [570, 318], [590, 290], [598, 246], [614, 220], [612, 188], [632, 160], [640, 120], [662, 92], [664, 52], [684, 20], [690, -70]];
  const cliff = [...cliffL, [1690, -70], [1690, 740], [1500, 744], [1300, 734], [1100, 740], [980, 730], [780, 726], [600, 732]];
  defs += `<clipPath id="cl"><path d="${P(cliff)}"/></clipPath>`;
  const moonK = (x, y) => {
    const dx = x - MOON[0], dy = y - MOON[1], ang = Math.atan2(dy, dx), dist = Math.hypot(dx, dy);
    const base = Math.max(.12, 1.05 - dist / 1500), beam = Math.exp(-Math.pow((ang - .32) / .2, 2));
    return Math.min(1, base * (.6 + .55 * beam));
  };
  const caveK = (x, y) => Math.max(0, 1 - Math.hypot((x - CX) * .9, (y - 640) * 1.4) / 360);

  /* ── 岩体：Voronoi 切成大块，每块再劈成两三个朝向不同的面 ── */
  const sites = [];
  const SX = 150, SY = 140;
  // 仰视：越往上石块越小（透视往上收），越往下越大
  let rowY = 800, gy = 0;
  while (rowY > -160) {
    const t = Math.max(0, Math.min(1, rowY / 800)), sy = lerp(92, 175, t), sx = sy * 1.08;
    for (let x = 400 + (gy % 2 ? sx * .5 : 0); x < 1760; x += sx) sites.push([x + R(-.3, .3) * sx, rowY + R(-.28, .28) * sy]);
    rowY -= sy; gy++;
  }
  // 洞口一圈加密，碎石更多
  for (let i = 0; i < 14; i++) { const a = Math.PI * (1.05 + i / 13 * .9) , r = R(230, 270); sites.push([CX + Math.cos(a) * r * 1.0, 520 + Math.sin(a) * r * 1.05]); }
  const cells = [];
  sites.forEach((s, i) => {
    let poly = [[380, -120], [1760, -120], [1760, 800], [380, 800]];
    sites.forEach((t, j) => {
      if (i === j || Math.hypot(t[0] - s[0], t[1] - s[1]) > 480) return;
      const nx = t[0] - s[0], ny = (t[1] - s[1]) * 1.15;   // 竖向略拉长，像节理
      const mx = (s[0] + t[0]) / 2, my = (s[1] + t[1]) / 2;
      poly = clipHalf(poly, nx, ny, nx * mx + ny * my);
    });
    if (poly.length < 3) return;
    const c = centroid(poly);
    // 缩一点留出石缝
    const g = R(3, 6);
    const sh = poly.map(([x, y]) => { const dx = x - c[0], dy = y - c[1], L = Math.hypot(dx, dy) || 1; return [x - dx / L * g, y - dy / L * g]; });
    cells.push({ poly: sh, c });
  });
  const inMouthC = c => inPoly(c, MOUTH) || (c[0] > 600 && c[0] < 990 && c[1] > 330);
  const inFaceC = c => c[0] > 1080 && c[0] < 1500 && c[1] > 130 && c[1] < 600;
  let defsCells = '', shadows = '', unders = '', sides = '', faces = '', rims = '';
  const crackPts = [];
  cells.forEach((cell, i) => {
    const { c } = cell;
    if (inMouthC(c)) return;
    if (c[0] < 380 || c[1] > 790) return;
    const pts = chip(cell.poly, 4.5, 24);
    if (area(pts) < 0) pts.reverse();
    const id = 'c' + i;
    defsCells += `<path id="${id}" d="${P(pts)}"/>`;
    const m = moonK(c[0], c[1]), cv = caveK(c[0], c[1]);
    shadows += `<use href="#${id}" transform="translate(12 16)"/>`;
    unders += `<use href="#${id}" transform="translate(3 ${f1(R(7, 12))})" fill="${mix('#04070a', '#1c4a3e', cv * 1.5)}"/>`;
    sides += `<use href="#${id}" transform="translate(-5 -3)" fill="${mix('#1c2530', '#7d93a6', m)}" opacity="${f1(.25 + m * .45)}"/>`;
    // 劈面：一条穿过中心附近的棱线
    const ang = R(0, Math.PI), nx = Math.cos(ang), ny = Math.sin(ang), off = R(-18, 18);
    const cc = nx * c[0] + ny * c[1] + off;
    const A = clipHalf(pts, nx, ny, cc), B = clipHalf(pts, -nx, -ny, -cc);
    // 哪一半在左上，哪一半就朝光
    const ulA = (nx * -1 + ny * -1) < 0;     // 向左上移动时 nx*x+ny*y 变小 → A 侧在左上
    const tilt = () => [R(.15, .8), R(.15, .8)];
    [[A, ulA], [B, !ulA]].forEach(([poly, toLight]) => {
      if (poly.length < 3) return;
      const [a, b] = tilt();
      const n = toLight ? norm3([-a, -b, 1]) : norm3([a * R(.3, 1.2), b * R(-.4, 1.1), 1]);
      const lam = Math.max(0, dot(n, LIGHT));
      let col = mix('#06090c', '#5f7589', Math.pow(lam, 2) * m * 1.2);
      // 洞口附近：朝下、朝洞的面泛铜绿
      if (cv > 0) col = mix(col, '#2b5f50', cv * (.35 + Math.max(0, n[1]) * .5));
      faces += `<path d="${P(poly)}" fill="${col}"/>`;
    });
    // 边缘光：法线朝左上的边
    let rd = '';
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k], q = pts[(k + 1) % pts.length], ex = q[0] - p[0], ey = q[1] - p[1], L = Math.hypot(ex, ey);
      const onx = ey / L, ony = -ex / L;      // 外法线（逆时针在 y 向下坐标中是顺时针……统一按面积为正时）
      if (-onx * .6 - ony * .8 > .45) rd += `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`;
    }
    if (rd && m > .25) rims += `<path d="${rd}" stroke-width="${f1(.8 + m * 1.3)}" opacity="${f1(Math.min(.85, m * .9))}"/>`;
    crackPts.push({ x: c[0], y: Math.max(...pts.map(p => p[1])), w: Math.max(...pts.map(p => p[0])) - Math.min(...pts.map(p => p[0])), cv, m });
  });
  defs += defsCells;

  /* ── 石缝里渗出的铜锈 ── */
  let seeps = '';
  const seep = (x, y, len, w, o) => {
    const L = [], Rr = [];
    let cx = x;
    for (let i = 0; i <= 4; i++) { cx += i ? R(-3, 3) : 0; const hw = w / 2 * (1 - i / 5) * (i === 0 ? 1.6 : 1); L.push([cx - hw, y + len * i / 4]); Rr.push([cx + hw, y + len * i / 4]); }
    seeps += `<path d="${P([...L, ...Rr.reverse()])}" fill="url(#seep)" opacity="${f1(o)}"/>`;
  };
  crackPts.forEach(p => {
    const pr = .45 + p.cv * 1.2 + (p.x > 1040 && p.y < 660 ? .35 : 0);
    if (rnd() < pr) seep(p.x + R(-p.w / 3, p.w / 3), p.y - 4, R(50, 170), R(5, 12), R(.45, .85));
    if (rnd() < pr * .6) seep(p.x + R(-p.w / 2, p.w / 2), p.y - 2, R(25, 90), R(3, 7), R(.35, .7));
  });
  let crust = '';
  crackPts.forEach(p => {
    const n = Math.round(1 + p.cv * 6 + rnd() * 2);
    for (let i = 0; i < n; i++) {
      const x = p.x + R(-p.w / 2, p.w / 2), y = p.y + R(-8, 2), r = R(2, 6.5), pts = [];
      for (let k = 0; k < 4; k++) pts.push([x + Math.cos(k / 4 * 6.28 + .4) * r * R(.6, 1.3), y + Math.sin(k / 4 * 6.28 + .4) * r * R(.4, .9)]);
      crust += `<path d="${P(pts)}" fill="${rnd() < .6 ? '#4f8a6b' : '#5fa08a'}" opacity="${f1(R(.4, .85))}"/>`;
    }
  });

  /* ── 洞：洞壁一圈圈往里收，按朝向受光，越深越暗，最里面纯黑 ── */
  const KS = [1, .86, .77, .7, .66];
  let tunnel = '';
  for (let s = 0; s < KS.length - 1; s++) {
    const A = scaleTo(MOUTH, KS[s]), B = scaleTo(MOUTH, KS[s + 1]);
    for (let i = 0; i < MOUTH.length - 1; i++) {
      const q = [A[i], A[i + 1], B[i + 1], B[i]];
      const mx = (A[i][0] + A[i + 1][0]) / 2, my = (A[i][1] + A[i + 1][1]) / 2;
      const dx = mx - VP[0], dy = my - VP[1], L = Math.hypot(dx, dy);
      const n = norm3([-dx / L, -dy / L, .35]);
      const occl = Math.max(0, 1 - s * .55);                    // 越往里，月光越被门楣挡住
      const lam = Math.max(0, dot(n, LIGHT)) * occl * .9;
      const bounce = Math.max(0, (my - 520) / 200) * .6 + Math.max(0, n[1]) * .35;   // 洞底的绿光映到下半截洞壁和洞顶
      const dark = Math.pow(1 - s / 4, 2.2);
      let col = mix('#020303', '#1f2b29', Math.pow(1 - s / 4, 1.4) * (.55 + (i % 2) * .15));
      col = mix(col, '#5d7385', lam * .8 * dark);
      col = mix(col, '#2c5e50', bounce * dark * .9);
      tunnel += `<path d="${P(q)}" fill="${col}" stroke="${col}" stroke-width="1"/>`;
    }
    // 两圈之间一道暗缝，洞壁一节一节
    tunnel += `<path d="${PL(B)}" fill="none" stroke="#000" stroke-width="${f1(3 - s * .5)}" opacity=".85"/>`;
    // 每一节洞壁的棱：右壁上半截接月光，下半截和洞顶接洞底的绿光
    const li = B.map((p, i) => [p, i]).filter(([p, i]) => i > 0);
    const right = B.slice(Math.floor(B.length * .62)), low = [B[1], B[2], B[3]];
    const dk = Math.pow(1 - s / 4, 1.6);
    tunnel += `<path d="${PL(right.map(([x, y]) => [x - 2, y]))}" fill="none" stroke="#7d93a6" stroke-width="1.4" opacity="${f1(.5 * dk)}"/>`;
    tunnel += `<path d="${PL(B.slice(4, 15).map(([x, y]) => [x, y + 2]))}" fill="none" stroke="#3f7f6c" stroke-width="1.2" opacity="${f1(.45 * dk)}"/>`;
  }
  defs += `<clipPath id="mc"><path d="${P(MOUTH)}"/></clipPath>`;
  tunnel += `<g clip-path="url(#mc)"><rect x="590" y="300" width="400" height="430" fill="#000" filter="url(#tex)" opacity=".7"/><rect x="590" y="300" width="400" height="430" fill="#fff" filter="url(#texHi)" opacity=".25"/></g>`;
  const core = scaleTo(MOUTH, .66);
  tunnel += `<path d="${P(core)}" fill="#000"/>`;
  tunnel += `<path d="${smooth([[684, 608], [668, 520], [674, 440], [690, 392], [722, 364], [790, 350], [860, 360], [894, 392], [908, 440], [912, 520], [902, 608]])}" fill="#000"/>`;
  // 洞底：湿，铜绿反光，从洞口往里收
  const fl0 = [MOUTH[0], MOUTH[MOUTH.length - 1]], fl1 = [core[0], core[core.length - 1]];
  defs += `<linearGradient id="fl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#24483f"/><stop offset=".5" stop-color="#10211d"/><stop offset="1" stop-color="#000"/></linearGradient>`;
  tunnel += `<path d="${P([fl0[0], fl0[1], fl1[1], fl1[0]])}" fill="url(#fl)"/>`;
  for (let i = 0; i < 8; i++) {
    const t = i / 7, yy = lerp(712, 640, t), half = lerp(160, 95, t) * R(.35, .85), cx = CX + R(-30, 30);
    tunnel += `<path d="M${f1(cx - half)} ${f1(yy)}h${f1(half * 2)}" stroke="#8cc8b0" stroke-width="${f1(lerp(2.4, .8, t))}" opacity="${f1(lerp(.4, .06, t))}" stroke-linecap="round"/>`;
  }
  // 洞底碎石
  [[660, 700, 14], [700, 690, 9], [905, 702, 16], [870, 676, 8], [736, 660, 6]].forEach(([x, y, r]) => {
    tunnel += `<path d="M${x - r} ${y}q${f1(r * .4)} ${f1(-r * .9)} ${r} ${f1(-r * .8)}q${f1(r * .7)} ${f1(r * .1)} ${r} ${f1(r * .8)}z" fill="#0b1513"/><path d="M${x - r} ${y}q${f1(r * .4)} ${f1(-r * .9)} ${r} ${f1(-r * .8)}" fill="none" stroke="#5fa08a" stroke-width="1" opacity=".45"/>`;
  });
  // 支护木：两道歪斜的原木框，一道比一道暗；立柱避开 [700,380,180,90]
  const frame = (k, o, wood, lit) => {
    const l = VP[0] - 172 * k, r = VP[0] + 170 * k, t = VP[1] - 138 * k, b = VP[1] + 246 * k, pw = 15 * k, bh = 16 * k;
    return `<g opacity="${o}">
<path d="M${f1(l)} ${f1(t + bh)}L${f1(l + pw)} ${f1(t + bh)}L${f1(l + pw + 3 * k)} ${f1(b)}L${f1(l - 3 * k)} ${f1(b)}Z" fill="${wood}"/>
<path d="M${f1(r - pw)} ${f1(t + bh + 6 * k)}L${f1(r)} ${f1(t + bh + 4 * k)}L${f1(r + 6 * k)} ${f1(b)}L${f1(r - pw + 2 * k)} ${f1(b)}Z" fill="${wood}"/>
<path d="M${f1(l - 14 * k)} ${f1(t + 4 * k)}Q${f1(VP[0])} ${f1(t - 6 * k)} ${f1(r + 16 * k)} ${f1(t + 10 * k)}L${f1(r + 15 * k)} ${f1(t + bh + 12 * k)}Q${f1(VP[0])} ${f1(t + bh)} ${f1(l - 14 * k)} ${f1(t + bh + 4 * k)}Z" fill="${wood}"/>
<path d="M${f1(r - pw + 1)} ${f1(t + bh + 8 * k)}L${f1(r - pw + 3 * k)} ${f1(b)}" stroke="${lit}" stroke-width="${f1(1.8 * k)}"/>
<path d="M${f1(l + pw)} ${f1(b - 60 * k)}L${f1(l + pw + 3 * k)} ${f1(b)}" stroke="#5fa08a" stroke-width="${f1(1.5 * k)}" opacity=".6"/>
<path d="M${f1(l - 14 * k)} ${f1(t + 4 * k)}Q${f1(VP[0])} ${f1(t - 6 * k)} ${f1(r + 16 * k)} ${f1(t + 10 * k)}" fill="none" stroke="${lit}" stroke-width="${f1(1.2 * k)}" opacity=".7"/>
<path d="M${f1(l - 3 * k)} ${f1(b)}h${f1(pw + 18 * k)}M${f1(r - pw)} ${f1(b)}h${f1(pw + 16 * k)}" stroke="#000" stroke-width="${f1(5 * k)}" opacity=".7"/>
</g>`;
  };
  tunnel += frame(.8, .18, '#0e0b09', '#24352f');
  // 洞口内侧一根歪倒的旧支柱
  tunnel += `<path d="M632 714L652 718L692 528L684 518L678 530L672 522Z" fill="#1e1610"/><path d="M644 716L684 524" stroke="#3a2a1e" stroke-width="4"/><path d="M652 718L692 528" stroke="#5fa08a" stroke-width="1.6" opacity=".55"/><path d="M640 650l6 3M650 600l6 3M662 556l6 3" stroke="#0a0806" stroke-width="2"/><path d="M622 718h44" stroke="#000" stroke-width="6" opacity=".7"/>`;

  /* ── 门楣：悬挑的厚石，下沿参差，仰视能看到它的底面 ── */
  const lintelTop = [[540, 300], [552, 270], [586, 250], [630, 246], [668, 232], [714, 238], [760, 224], [806, 230], [846, 220], [890, 236], [936, 240], [978, 256], [1016, 268], [1048, 296]];
  const lintelBot = [[1040, 322], [1010, 316], [990, 330], [968, 318], [930, 310], [900, 322], [872, 306], [832, 310], [800, 324], [778, 306], [740, 308], [708, 320], [684, 310], [650, 318], [620, 334], [590, 328], [548, 336]];
  const lintelFront = chip([...lintelTop, ...lintelBot], 4, 22);
  const lintelUnder = [...lintelBot, [560, 352], [590, 362], [640, 372], [680, 356], [720, 342], [770, 334], [820, 336], [870, 344], [915, 360], [955, 372], [1000, 360], [1040, 340]];
  defs += `<linearGradient id="lf" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="#4e6173"/><stop offset=".3" stop-color="#344250"/><stop offset=".75" stop-color="#1e2730"/><stop offset="1" stop-color="#121820"/></linearGradient>
<linearGradient id="lt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fa4b5"/><stop offset="1" stop-color="#4a5e70"/></linearGradient>
<linearGradient id="lu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#030506"/><stop offset=".6" stop-color="#12302a"/><stop offset="1" stop-color="#2d6455"/></linearGradient>`;
  // 门楣上面那一条受光的顶面（略微看得到一点，被月光照亮）
  const lintelCapUnused = [...lintelTop, ...lintelTop.slice().reverse().map(([x, y]) => [x + 4, y + 14 - (x - 800) * .004])];
  // 门楣的块面：左块朝左上受光，中块平，右块背光
  const lchunks = `<path d="${P([[540, 300], [552, 270], [586, 250], [630, 246], [668, 232], [690, 270], [700, 314], [650, 318], [620, 334], [590, 328], [548, 336]])}" fill="#6f8496" opacity=".28"/>`
    + `<path d="${P([[668, 232], [714, 238], [760, 224], [740, 262], [700, 314], [690, 270]])}" fill="#8fa4b5" opacity=".18"/>`
    + `<path d="${P([[890, 236], [936, 240], [978, 256], [1016, 268], [1048, 296], [1040, 322], [1010, 316], [990, 330], [968, 318], [930, 310], [900, 322], [912, 280]])}" fill="#05080b" opacity=".5"/>`
    + `<path d="${P([[806, 230], [846, 220], [890, 236], [912, 280], [900, 322], [872, 306], [858, 262]])}" fill="#05080b" opacity=".25"/>`;
  // 门楣上的竖向裂缝
  const lcracks = [[[668, 232], [690, 270], [700, 314]], [[846, 222], [858, 262], [872, 306]], [[890, 236], [912, 280], [900, 322]], [[760, 224], [740, 262], [700, 314]]];
  // 洞口一圈带铜锈的石头（洞口唇边）
  let lip = '';
  for (let i = 0; i < MOUTH.length - 1; i++) {
    const [x, yy] = MOUTH[i], [x2, y2] = MOUTH[i + 1];
    const mx = (x + x2) / 2, my = (yy + y2) / 2, dx = mx - VP[0], dy = my - VP[1], L = Math.hypot(dx, dy);
    if (my < 330 || i % 2) continue;
    const ox = mx + dx / L * 18, oy = my + dy / L * 18, r = R(14, 22);
    const pts = [];
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + R(-.35, .35); pts.push([ox + Math.cos(a) * r * R(.7, 1.25), oy + Math.sin(a) * r * R(.6, 1)]); }
    const d = P(pts), m = moonK(ox, oy), side = dx > 0 ? 1 : 0;   // 右侧唇石朝左，接到月光
    const base = side ? mix('#1c2530', '#4e6173', m) : mix('#10151b', '#2b3a4a', m * .6);
    lip += `<path d="${d}" transform="translate(6 9)" fill="#000" opacity=".6"/><path d="${d}" transform="translate(-3 -2)" fill="#8fa4b5" opacity="${f1(m * .8)}"/><path d="${d}" fill="${base}"/><path d="${d}" fill="#4f8a6b" filter="url(#rust)" opacity=".8"/><path d="${d}" fill="#2e5a4e" opacity="${f1(.15 + caveK(ox, oy) * .4)}"/>`;
  }

  /* ── 饕餮面：中轴 x=1290，只画左半，右半镜像 ── */
  const AX = 1290, mirror = `matrix(-1 0 0 1 ${AX * 2} 0)`;
  const horn = () => {
    const c = [1158, 236], outer = [], inner = [], ridges = [];
    const a0 = -.35, a1 = -.35 - Math.PI * 1.55;
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, a = lerp(a0, a1, t), r = lerp(98, 40, t), w = lerp(46, 6, Math.pow(t, 1.2));
      const dx = Math.cos(a), dy = Math.sin(a);
      outer.push([c[0] + dx * (r + w / 2), c[1] + dy * (r + w / 2) * .95]);
      inner.push([c[0] + dx * (r - w / 2), c[1] + dy * (r - w / 2) * .95]);
      if (i % 3 === 1 && t < .8) ridges.push([[c[0] + dx * (r - w / 2 + 3), c[1] + dy * (r - w / 2 + 3) * .95], [c[0] + dx * (r + w / 2 - 3), c[1] + dy * (r + w / 2 - 3) * .95]]);
    }
    return { d: P([[1272, 178], ...outer, ...inner.reverse(), [1272, 226]]), ridges };
  };
  const H = horn();
  const brow = `M1284 272C1252 250 1206 242 1170 254C1144 264 1128 284 1130 304C1132 318 1146 320 1150 310C1154 294 1170 284 1196 280C1228 276 1258 284 1284 298Z`;
  const eyeOuter = `M1272 342C1250 306 1206 296 1172 306C1148 314 1134 332 1130 354C1128 366 1138 372 1146 364C1152 356 1160 354 1172 362C1198 378 1242 376 1272 342Z`;
  const cheek = `M1198 432C1174 406 1134 406 1118 430C1102 454 1114 486 1142 490C1164 492 1178 476 1168 460C1160 448 1144 452 1144 464C1134 454 1144 438 1162 436C1178 434 1190 442 1198 432Z`;
  const nostril = `M1290 412C1270 404 1246 410 1238 428C1232 444 1244 460 1262 458C1276 456 1280 442 1270 436C1262 432 1254 438 1258 446C1246 440 1250 424 1266 422C1276 421 1284 424 1290 430Z`;
  const ear = `M1098 300C1078 314 1072 350 1078 386C1084 420 1096 440 1108 442C1118 442 1120 430 1112 422C1100 406 1096 372 1102 346C1106 330 1114 318 1114 308C1112 300 1104 296 1098 300Z`;
  const upperLip = `M1290 484C1250 476 1204 482 1170 478C1146 476 1128 462 1124 444C1122 436 1112 438 1112 448C1114 478 1138 498 1170 502C1210 506 1252 500 1290 506Z`;
  const jaw = `M1290 578C1246 578 1200 570 1168 552C1146 538 1136 514 1142 500L1158 506C1158 526 1176 542 1206 550C1234 556 1262 558 1290 558Z`;
  const facePlane = `M1290 160C1246 162 1206 172 1176 196C1136 230 1102 270 1090 322C1080 372 1082 432 1096 484C1110 536 1146 580 1196 600C1230 612 1262 616 1290 616Z`;
  const mouthIn = `M1290 504C1250 500 1206 504 1166 498C1152 496 1146 502 1150 510C1160 530 1190 544 1230 550C1256 554 1274 556 1290 556Z`;
  const teethU = [[1278, 504, 11, 24], [1252, 503, 11, 22], [1226, 504, 11, 20], [1200, 503, 10, 18]].map(([x, y, w, h]) => `M${x - w} ${y}L${x + w} ${y}L${x + 1} ${y + h}Z`).join('');
  const teethD = [[1270, 556, 10, 18], [1240, 553, 10, 17], [1212, 548, 9, 15]].map(([x, y, w, h]) => `M${x - w} ${y}L${x + w} ${y}L${x - 1} ${y - h}Z`).join('');
  const tusk = `M1184 500C1182 530 1172 560 1150 584C1172 576 1190 552 1198 502Z`;
  const ridge = `M1290 150L1302 166L1300 196L1306 206L1300 236L1306 246L1300 276L1306 286L1300 316L1306 326L1300 356L1306 366L1300 404L1290 418L1280 404L1274 366L1280 356L1274 326L1280 316L1274 286L1280 276L1274 246L1280 236L1274 206L1280 196L1278 166Z`;
  const raisedL = [H.d, brow, eyeOuter, cheek, nostril, ear, upperLip, jaw].map(d => `<path d="${d}"/>`).join('');
  defs += `<g id="rl">${raisedL}</g>
<pattern id="lei" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M3 3H21V21H7V7H17V17H11V11H14" fill="none" stroke="#040607" stroke-width="2.2"/><path d="M4 4.4H22V22.4H8V8.4H18V18.4H12V12.4H15" fill="none" stroke="#6a8f84" stroke-width=".9" opacity=".3"/></pattern>
<linearGradient id="fb" gradientUnits="userSpaceOnUse" x1="1080" y1="130" x2="1500" y2="610"><stop offset="0" stop-color="#5f9583"/><stop offset=".3" stop-color="#3e6e60"/><stop offset=".7" stop-color="#25453d"/><stop offset="1" stop-color="#14261f"/></linearGradient>
<linearGradient id="fh" gradientUnits="userSpaceOnUse" x1="1080" y1="130" x2="1500" y2="560"><stop offset="0" stop-color="#e0c88a"/><stop offset=".45" stop-color="#b8954f"/><stop offset="1" stop-color="#5e4b2a"/></linearGradient>
<linearGradient id="fp" gradientUnits="userSpaceOnUse" x1="1090" y1="160" x2="1490" y2="620"><stop offset="0" stop-color="#34454d"/><stop offset=".5" stop-color="#1f2c32"/><stop offset="1" stop-color="#0d1316"/></linearGradient>
<linearGradient id="slab" gradientUnits="userSpaceOnUse" x1="1030" y1="100" x2="1550" y2="640"><stop offset="0" stop-color="#3a4a5b"/><stop offset=".4" stop-color="#232e39"/><stop offset="1" stop-color="#0e1318"/></linearGradient>
<radialGradient id="eb" cx=".42" cy=".38" r=".65"><stop offset="0" stop-color="#7fb39d"/><stop offset=".55" stop-color="#3f7464"/><stop offset="1" stop-color="#1a352d"/></radialGradient>
<clipPath id="fpc"><path d="${facePlane}"/><path d="${facePlane}" transform="${mirror}"/></clipPath>`;
  const both = id => `<use href="#${id}"/><use href="#${id}" transform="${mirror}"/>`;
  const slab_unused = chip([[1040, 108], [1180, 92], [1300, 86], [1420, 94], [1540, 112], [1552, 250], [1546, 400], [1556, 520], [1544, 630], [1420, 644], [1290, 652], [1150, 642], [1032, 632], [1040, 500], [1028, 370], [1036, 230]], 10, 34);
  defs += `<mask id="fmask" maskUnits="userSpaceOnUse" x="1000" y="60" width="600" height="640"><g fill="#fff" filter="url(#sb10)"><path d="${facePlane}"/><path d="${facePlane}" transform="${mirror}"/>${both('rl')}</g></mask>
<linearGradient id="fbv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a988a"/><stop offset=".45" stop-color="#365f53"/><stop offset="1" stop-color="#132219"/></linearGradient>
<linearGradient id="tooth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5e5c4e"/><stop offset=".5" stop-color="#9d9884"/><stop offset="1" stop-color="#6f6b5a"/></linearGradient>`;
  const hornRidges = H.ridges.map(([a, b]) => `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}`).join('');
  // 穿过整张脸的几道裂缝（像天然的石纹，把脸和岩壁连在一起）
  const fcracks = ['M1150 120L1170 160L1160 196', 'M1480 140L1452 180L1470 230', 'M1040 260L1100 276L1150 268L1186 300L1230 312', 'M1552 390L1500 400L1462 430L1430 470L1440 520L1420 560', 'M1300 652L1296 620L1310 600L1302 560', 'M1036 520L1080 512L1110 540L1150 548'];
  const faceSvg = `
<g>
<!-- 面板：整张脸是一块浅浮雕的凹面，边缘虚进岩石里 -->
<g mask="url(#fmask)">
<rect x="1040" y="100" width="500" height="560" fill="#000" opacity=".55"/>
<g transform="translate(-3 -3)" fill="#6f8496" opacity=".35"><path d="${facePlane}"/><path d="${facePlane}" transform="${mirror}"/></g>
<g fill="url(#fp)"><path d="${facePlane}"/><path d="${facePlane}" transform="${mirror}"/></g>
<g clip-path="url(#fpc)"><rect x="1080" y="150" width="420" height="470" fill="url(#lei)" opacity=".85"/></g>
<rect x="1040" y="100" width="500" height="560" fill="#000" filter="url(#tex)" opacity=".5"/>
</g>
<!-- 高浮雕：投影 / 下沿暗边 / 受光沿 / 本体 -->
<g transform="translate(8 12)" fill="#010203" opacity=".9" filter="url(#sb2)">${both('rl')}<path d="${ridge}"/></g>
<g transform="translate(2.5 4.5)" fill="#060c0b">${both('rl')}<path d="${ridge}"/></g>
<g transform="translate(-2.5 -2.5)" fill="url(#fh)">${both('rl')}<path d="${ridge}"/></g>
<g fill="url(#fbv)">${both('rl')}<path d="${ridge}"/></g>
<g fill="url(#fb)" opacity=".4">${both('rl')}<path d="${ridge}"/></g>
<g fill="#000" filter="url(#tex)" opacity=".55">${both('rl')}</g>
<g fill="#cfe0d6" filter="url(#texHi)" opacity=".3">${both('rl')}</g>
<g stroke="#0b1a16" stroke-width="2.6" opacity=".85"><path d="${hornRidges}"/><path d="${hornRidges}" transform="${mirror}"/></g>
<g stroke="#b8954f" stroke-width="1" opacity=".35" transform="translate(-1.5 -1.5)"><path d="${hornRidges}"/></g>
<!-- 嘴里黑，獠牙 -->
<path d="${mouthIn}" fill="#020303"/><path d="${mouthIn}" transform="${mirror}" fill="#020303"/>
<g fill="url(#tooth)"><path d="${teethU}${teethD}${tusk}"/><path d="${teethU}${teethD}${tusk}" transform="${mirror}"/></g>
<g fill="#4f8a6b" opacity=".45"><path d="${tusk}"/><path d="${tusk}" transform="${mirror}"/></g>
<path d="M1180 502C1178 532 1168 560 1150 584" fill="none" stroke="#d8d0b0" stroke-width="1.4" opacity=".5"/>
<!-- 眼：凸出的眼珠，瞳仁里一点暗金 -->
<circle cx="1212" cy="346" r="27" fill="#020404" opacity=".9"/><circle cx="1376" cy="346" r="27" fill="#020404" opacity=".9"/>
<circle cx="1206" cy="338" r="23" fill="url(#eb)"/><circle cx="1374" cy="338" r="23" fill="url(#eb)"/>
<circle cx="1208" cy="341" r="11.5" fill="#030505"/><circle cx="1372" cy="341" r="11.5" fill="#030505"/>
<circle cx="1203" cy="334" r="3" fill="#e6cf8f"/><circle cx="1367" cy="334" r="2.6" fill="#c9a45c"/>
<path d="M1186 330A23 23 0 0 1 1216 316" stroke="#e0c88a" stroke-width="2" fill="none" opacity=".75"/><path d="M1352 330A23 23 0 0 1 1382 316" stroke="#c9a45c" stroke-width="1.6" fill="none" opacity=".5"/>
<!-- 风化：铜锈斑、岩石的裂缝从脸上穿过去 -->
<g mask="url(#fmask)">
<rect x="1040" y="100" width="500" height="560" fill="#000" filter="url(#rust)" opacity=".4"/>
<rect x="1040" y="100" width="500" height="560" fill="#000" filter="url(#rust2)" opacity=".5"/>
<rect x="1040" y="100" width="500" height="560" fill="url(#fshade)"/>
</g>
<g fill="none" stroke-linecap="round"><path d="${fcracks.join('')}" stroke="#020304" stroke-width="3"/><path d="${fcracks.join('')}" stroke="#7d93a6" stroke-width="1" opacity=".3" transform="translate(-1.5 -1.5)"/></g>
</g>`;
  defs += `<linearGradient id="fshade" gradientUnits="userSpaceOnUse" x1="1060" y1="120" x2="1540" y2="640"><stop offset=".35" stop-color="#05080a" stop-opacity="0"/><stop offset="1" stop-color="#05080a" stop-opacity=".55"/></linearGradient>`;
  // 脸下沿往下淌的铜锈（从嘴角、下颌）
  let faceSeeps = '';
  const fsp = (x, y, len, w, o) => { const L = [], Rr = []; let cx = x; for (let i = 0; i <= 7; i++) { cx += i ? R(-2, 2) : 0; const hw = w / 2 * (1 - i / 8.5); L.push([cx - hw, y + len * i / 7]); Rr.push([cx + hw, y + len * i / 7]); } faceSeeps += `<path d="${P([...L, ...Rr.reverse()])}" fill="url(#seep)" opacity="${o}"/>`; };
  [[1150, 586, 120, 9, .8], [1430, 586, 130, 9, .8], [1290, 616, 110, 12, .7], [1220, 600, 70, 6, .6], [1360, 600, 80, 6, .6], [1100, 500, 90, 6, .5], [1480, 500, 100, 6, .5], [1060, 640, 80, 8, .6], [1530, 640, 70, 8, .6]].forEach(a => fsp(...a));

  /* ── 地面：湿，有积水反光 ── */
  defs += `<linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1115"/><stop offset=".2" stop-color="#151c22"/><stop offset="1" stop-color="#090c0f"/></linearGradient>
<radialGradient id="gm" gradientUnits="userSpaceOnUse" cx="${CX}" cy="738" r="440" gradientTransform="matrix(1 0 0 .26 0 546)"><stop offset="0" stop-color="#2e5a4e" stop-opacity=".95"/><stop offset=".45" stop-color="#1c3a33" stop-opacity=".45"/><stop offset="1" stop-color="#1c3a33" stop-opacity="0"/></radialGradient>
<radialGradient id="gl" gradientUnits="userSpaceOnUse" cx="500" cy="810" r="220" gradientTransform="matrix(1 0 0 .4 0 486)"><stop offset="0" stop-color="#4a5e70" stop-opacity=".35"/><stop offset="1" stop-color="#4a5e70" stop-opacity="0"/></radialGradient>
<linearGradient id="pw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3a4a"/><stop offset="1" stop-color="#0e141b"/></linearGradient>
<linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#23463d"/><stop offset=".5" stop-color="#3b7563"/><stop offset="1" stop-color="#14261f"/></linearGradient>`;
  let gnd = `<path d="${smooth([[-90, 722], [200, 712], [470, 728], [700, 722], [1000, 730], [1300, 724], [1690, 732], [1690, 980], [-90, 980]])}" fill="url(#gd)"/>
<rect x="300" y="700" width="980" height="200" fill="url(#gm)"/>
<rect x="250" y="700" width="500" height="200" fill="url(#gl)"/>`;
  for (let i = 0; i < 26; i++) {
    const yy = 738 + Math.pow(rnd(), 1.5) * 160, x0 = R(-60, 1600), len = R(60, 220) * (1 + (yy - 738) / 140);
    if (x0 + len > 350 && x0 < 650 && yy > 735) continue;
    gnd += `<path d="M${f1(x0)} ${f1(yy)}q${f1(len / 2)} ${f1(R(-6, 6))} ${f1(len)} ${f1(R(-4, 4))}" stroke="#040608" stroke-width="${f1(1 + (yy - 738) / 70)}" fill="none" opacity=".85"/><path d="M${f1(x0)} ${f1(yy - 1.8)}q${f1(len / 2)} ${f1(R(-6, 6))} ${f1(len)} 0" stroke="#4a5e70" stroke-width=".9" fill="none" opacity=".3"/>`;
  }
  const puddle = (cx, cy, rx, ry, n) => { const pts = []; for (let k = 0; k < n; k++) { const a = k / n * 6.28; pts.push([cx + Math.cos(a) * rx * R(.8, 1.1), cy + Math.sin(a) * ry * R(.7, 1.1)]); } return smooth(pts); };
  const pud1 = puddle(800, 756, 230, 24, 12), pud2 = puddle(1310, 792, 200, 26, 12), pud3 = puddle(150, 800, 150, 20, 10), pud4 = puddle(1010, 852, 130, 18, 9);
  defs += `<clipPath id="pc1"><path d="${pud1}"/></clipPath><clipPath id="pc2"><path d="${pud2}"/></clipPath><clipPath id="pc3"><path d="${pud3}"/></clipPath>`;
  gnd += `
<path d="${pud1}" fill="#0a1311"/>
<g clip-path="url(#pc1)">
  <path d="M${CX - 160} 734h320l-30 40h-260z" fill="url(#pg)" opacity=".8"/>
  <path d="M${CX - 120} 738L${CX - 60} 790L${CX + 70} 790L${CX + 130} 738z" fill="#000" opacity=".5"/>
  <path d="M672 742h40M880 744h50M690 752h26M890 756h30M660 764h40M900 768h44" stroke="#8cc8b0" stroke-width="1.8" opacity=".5"/>
  <path d="M560 748h70M1000 750h60M580 762h40" stroke="#7d93a6" stroke-width="1.2" opacity=".35"/>
</g>
<path d="${pud1}" fill="none" stroke="#8fa4b5" stroke-width="1" opacity=".35" transform="translate(0 -1.2)"/>
<path d="${pud2}" fill="url(#pw)" opacity=".9"/>
<g clip-path="url(#pc2)"><path d="M1210 778q60-5 140 0M1236 792q50-4 110 0M1256 804h70" stroke="#c9a45c" stroke-width="2" opacity=".3"/><path d="M1130 784h70M1150 796h40M1420 786h50" stroke="#a9bccb" stroke-width="1.5" opacity=".45"/></g>
<path d="${pud2}" fill="none" stroke="#a9bccb" stroke-width="1" opacity=".4" transform="translate(0 -1.2)"/>
<path d="${pud3}" fill="url(#pw)" opacity=".95"/>
<g clip-path="url(#pc3)"><path d="M70 790h150M100 801h100M120 811h60" stroke="#dfe6ea" stroke-width="2" opacity=".45"/></g>
<path d="${pud3}" fill="none" stroke="#a9bccb" stroke-width="1" opacity=".45" transform="translate(0 -1.2)"/>
<path d="${pud4}" fill="url(#pw)" opacity=".75"/><path d="${pud4}" fill="none" stroke="#7d93a6" stroke-width="1" opacity=".3" transform="translate(0 -1)"/>
<g fill="none" stroke="#a9bccb" opacity=".4"><ellipse cx="740" cy="757" rx="28" ry="4"/><ellipse cx="740" cy="757" rx="13" ry="2" opacity=".6"/><ellipse cx="866" cy="752" rx="18" ry="3"/><ellipse cx="1330" cy="794" rx="22" ry="3.5"/><ellipse cx="1060" cy="854" rx="16" ry="2.5"/></g>
<path d="M-90 722L200 712L470 728L700 722L1000 730L1300 724L1690 732L1690 764L-90 756Z" fill="#000" opacity=".6" filter="url(#sb)"/>`;
  let rocks = '';
  const rock = (x, y, r, tone = .5, rust = 0) => {
    const pts = [];
    for (let k = 0; k < 7; k++) { const a = Math.PI + k / 6 * Math.PI + R(-.15, .15); pts.push([x + Math.cos(a) * r * R(.8, 1.2), y + Math.sin(a) * r * R(.6, 1)]); }
    const d = P(pts.concat([[x + r * 1.05, y + r * .12], [x - r * 1.05, y + r * .12]]));
    const m = moonK(x, y);
    const split = P([[x - r * .2, y - r * .8], [x + r * 1.05, y - r * .3], [x + r * 1.05, y + r * .12], [x + r * .1, y + r * .12]]);
    rocks += `<ellipse cx="${f1(x + r * .5)}" cy="${f1(y + r * .16)}" rx="${f1(r * 1.7)}" ry="${f1(r * .28)}" fill="#000" opacity=".65"/>`
      + `<path d="${d}" transform="translate(-${f1(r * .1)} -${f1(r * .09)})" fill="#8fa4b5" opacity="${f1(.25 + m * .55)}"/><path d="${d}" fill="${mix('#11171e', '#3e4f60', tone * m * 1.3)}"/><path d="${split}" fill="#05080b" opacity=".45"/>`
      + (rust ? `<path d="${d}" fill="#4f8a6b" opacity="${rust}" filter="url(#rust2)"/>` : '');
  };
  [[420, 731, 34, .9], [470, 725, 26, .7], [508, 736, 40, .7, .9], [562, 732, 30, .6, 1], [374, 734, 20, .9], [300, 728, 26, .9], [250, 735, 16, .7], [456, 741, 13, .6]].forEach(a => rock(...a));
  [[1040, 744, 28, .5, 1], [1100, 737, 40, .5, .7], [1162, 746, 22, .4], [1470, 748, 34, .4], [1532, 740, 46, .4], [1592, 754, 30, .4], [1222, 744, 16, .4, 1]].forEach(a => rock(...a));
  [[60, 884, 64, .5], [1170, 894, 72, .35], [705, 904, 52, .3], [1460, 884, 52, .3]].forEach(a => rock(...a));
  let ore = '';
  [[540, 750], [588, 754], [1010, 762], [1062, 774], [924, 747], [662, 746], [1232, 762], [160, 762], [690, 820], [960, 800]].forEach(([x, yy]) => {
    ore += `<path d="M${x} ${yy}l5-6 6 2 2 6-6 3z" fill="#5fa08a" opacity=".85"/><path d="M${x} ${yy}l5-6 3 1" stroke="#a6d8c2" stroke-width=".8" fill="none" opacity=".6"/>`;
  });

  const body = `
<path d="${P(cliff)}" fill="#06090c"/>
<g clip-path="url(#cl)">
<g fill="#000" opacity=".55" filter="url(#sb2)">${shadows}</g>
${unders}
${sides}
${faces}
<g fill="none" stroke="#b4c6d4" stroke-linecap="round">${rims}</g>
${seeps}
${crust}
<rect x="440" y="-70" width="1260" height="820" fill="#000" filter="url(#tex)" opacity=".6"/>
<rect x="440" y="-70" width="1260" height="820" fill="#fff" filter="url(#texHi)" opacity=".22"/>
<rect x="440" y="-70" width="1260" height="820" fill="url(#cshade)"/>
</g>
<path d="${PL(cliffL.slice().reverse())}" fill="none" stroke="#a9bccb" stroke-width="2.4" opacity=".55"/>
<path d="${PL(cliffL.slice().reverse())}" fill="none" stroke="#dfe6ea" stroke-width="1" opacity=".55" transform="translate(-1.2 0)"/>
${faceSvg}
${faceSeeps}
<path d="${smooth(MOUTH)}" transform="translate(12 8)" fill="#000" opacity=".7" filter="url(#sb)"/>
${tunnel}
${lip}
<path d="${P(lintelFront)}" transform="translate(10 30)" fill="#000" opacity=".7" filter="url(#sb)"/>
<path d="${P(lintelUnder)}" fill="url(#lu)"/>
<path d="${P(lintelFront)}" fill="url(#lf)"/>
${lchunks}
<path d="${P(lintelFront)}" fill="#000" filter="url(#tex)" opacity=".55"/>
<path d="${P(lintelFront)}" fill="#fff" filter="url(#texHi)" opacity=".45"/>
<path d="${P(lintelFront)}" fill="#000" filter="url(#rust)" opacity=".4"/>

<path d="${PL(lintelTop.slice(0, 6))}" fill="none" stroke="#c9d6e0" stroke-width="1.8" opacity=".55"/>
<g fill="none" stroke-linecap="round">${lcracks.map(c => `<path d="${PL(c)}" stroke="#05080a" stroke-width="2.6"/><path d="${PL(c)}" stroke="#8fa4b5" stroke-width=".9" opacity=".35" transform="translate(-1.5 0)"/>`).join('')}</g>
<path d="${PL(lintelBot)}" fill="none" stroke="#5fa08a" stroke-width="1.6" opacity=".6"/>
${(() => { let s = ''; for (let i = 0; i < 16; i++) { const x = R(560, 1030), y0 = R(310, 330), lim = (x > 680 && x < 900) ? 372 - y0 : 90, L = Math.min(lim, R(25, 90)); s += `<path d="M${f1(x)} ${f1(y0)}q${f1(R(-3, 3))} ${f1(L * .5)} ${f1(R(-2, 2))} ${f1(L)}" stroke="#5fa08a" stroke-width="${f1(R(1.5, 4))}" opacity="${f1(R(.3, .65))}" fill="none" stroke-linecap="round"/>`; } return s; })()}
${gnd}
${rocks}
${ore}`;
  defs += `<linearGradient id="cshade" gradientUnits="userSpaceOnUse" x1="500" y1="0" x2="1600" y2="760"><stop offset=".3" stop-color="#030507" stop-opacity="0"/><stop offset="1" stop-color="#030507" stop-opacity=".5"/></linearGradient>`;
  save('main', svg(body, defs));
}

/* ════════════ 5. 前景 front ════════════ */
{
  seed = 51;
  // 左下嶙峋岩石剪影（x<330），右下一块（x>1400, y>700）
  const rockL = [[-120, 980], [-120, 560], [-60, 540], [-10, 580], [40, 600], [90, 640], [130, 660], [170, 700], [220, 720], [260, 770], [300, 820], [320, 880], [330, 980]];
  const rockL2 = [[-120, 980], [-120, 420], [-80, 400], [-40, 450], [-10, 520], [20, 600], [-20, 700], [-50, 980]];
  const rockR = [[1700, 980], [1700, 640], [1650, 650], [1600, 700], [1560, 740], [1500, 790], [1440, 840], [1420, 900], [1400, 980]];
  // 垂藤：从画面上沿垂下的枯藤，弯弯曲曲，带小枯叶
  let vines = '';
  const vine = (x, len, sway, w) => {
    const pts = [[x, -40]];
    for (let i = 1; i <= 8; i++) pts.push([x + Math.sin(i * .8 + sway) * 10 * i / 8 + R(-4, 4), -40 + len * i / 8]);
    vines += `<path d="${smooth(pts, false)}" stroke-width="${w}"/>`;
    for (let i = 2; i <= 8; i++) if (rnd() < .6) { const [px, py] = pts[i]; const s = rnd() < .5 ? -1 : 1; vines += `<path d="M${f1(px)} ${f1(py)}q${f1(s * 8)} ${f1(2)} ${f1(s * 12)} ${f1(10)}q${f1(-s * 6)} -2 ${f1(-s * 12)} ${f1(-10)}z" fill="#0b0f12" stroke="none"/>`; }
  };
  [[30, 300, 0, 3], [70, 220, 1, 2.2], [130, 360, 2, 2.6], [190, 160, .5, 1.8], [250, 250, 3, 2], [320, 140, 1.5, 1.6], [400, 120, 2.2, 1.4],
   [1550, 420, 1.2, 3], [1600, 300, .3, 2.4], [1640, 520, 2, 2.6], [1580, 200, 2.6, 1.8]].forEach(a => vine(...a));
  // 上沿的岩檐（左上角压暗的岩石，像镜头在山坳里）
  const ledge = [[-120, -80], [520, -80], [480, -40], [420, -10], [340, 10], [260, 30], [170, 26], [90, 50], [20, 46], [-120, 70]];
  const ledgeR = [[1700, -80], [1500, -80], [1530, -40], [1560, 0], [1600, 20], [1640, 60], [1700, 80]];
  // 底部枯草
  let grass = '';
  const tuft = (x, y, n, h) => { for (let i = 0; i < n; i++) { const a = R(-.6, .6), l = h * R(.6, 1.1); grass += `<path d="M${f1(x + R(-8, 8))} ${y}q${f1(Math.sin(a) * l * .4)} ${f1(-l * .6)} ${f1(Math.sin(a) * l)} ${f1(-l)}" stroke-width="${f1(R(1.2, 2.4))}"/>`; } };
  tuft(260, 780, 9, 50); tuft(330, 905, 12, 70); tuft(1420, 850, 10, 60); tuft(1360, 920, 8, 50); tuft(120, 640, 7, 40);
  const body = `
<path d="${smooth(rockL2)}" fill="#07090c"/>
<path d="${smooth(rockL)}" fill="#0a0d11"/>
<path d="M-60 540L-10 580L40 600L90 640L130 660L170 700L220 720L260 770" fill="none" stroke="#4a5e70" stroke-width="2.5" opacity=".6"/>
<path d="M-80 400L-40 450L-10 520L20 600" fill="none" stroke="#4a5e70" stroke-width="2" opacity=".45"/>
<path d="${P([[40, 600], [90, 640], [70, 720], [20, 760], [-20, 700], [20, 640]])}" fill="#1a222c" opacity=".7"/>
<path d="${smooth(rockR)}" fill="#090c10"/>
<path d="M1650 650L1600 700L1560 740L1500 790L1440 840" fill="none" stroke="#3a4a5b" stroke-width="2" opacity=".5"/>
<path d="${smooth(ledge)}" fill="#07090c"/>
<path d="M480 -40L420 -10L340 10L260 30L170 26L90 50L20 46" fill="none" stroke="#4a5e70" stroke-width="2" opacity=".45"/>
<path d="${smooth(ledgeR)}" fill="#07090c"/>
<g stroke="#0b0f12" fill="none" stroke-linecap="round">${vines}</g>
<g stroke="#0b0f12" fill="none" stroke-linecap="round">${grass}</g>`;
  save('front', svg(body));
}

/* ════════════ layers.json ════════════ */
const layers = {
  layers: [
    { name: 'sky', depth: 0.06 },
    { name: 'far', depth: 0.25, blur: 1.4 },
    { fog: true, depth: 0.35, top: 330, height: 260, color: '#4a5e70', opacity: 0.3, speed: 10, seed: 3 },
    { name: 'mid', depth: 0.55, blur: 0.6 },
    { fog: true, depth: 0.7, top: 520, height: 220, color: '#3f6f62', opacity: 0.3, speed: 16, seed: 5 },
    { name: 'main', depth: 1 },
    { fog: true, depth: 1.05, top: 650, height: 200, color: '#5fa08a', opacity: 0.22, speed: 20, seed: 8 },
    { name: 'front', depth: 1.8, blur: 3, front: true },
  ],
  glows: [
    { x: MOON[0], y: MOON[1], r: 200, color: '#dfe6ea', opacity: 0.35, flicker: 0, depth: 0.06 },
    { x: 790, y: 690, r: 230, color: '#5fa08a', opacity: 0.3, flicker: 0, depth: 1 },
    { x: 790, y: 740, r: 160, color: '#7fc0a8', opacity: 0.18, flicker: 0, depth: 1 },
  ],
  rays: [
    { x: MOON[0], y: MOON[1], angle: 100, spread: 18, length: 1500, color: '#a9bccb', opacity: 0.09, depth: 0.2 },
  ],
  vignette: 1, grain: 0.14,
};
writeFileSync(OUT + 'layers.json', JSON.stringify(layers, null, 2) + '\n');
console.log('layers.json');
