// 溪边（月夜）分层场景生成器：node assets/scenes/stream/_gen.mjs  → 写出各层 SVG
// 透视：视平线 y=440，地面点 (X 横向, Z 纵深) 投影到屏幕 x=800+800X/Z, y=440+460/Z（Z=1 在画面底边）
// 主光=左上满月（逆光，物体顶面和左上轮廓受光，朝向镜头的面背光）；辅光=右侧山脚铜矿洞口的铜绿光
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const DIR = fileURLToPath(new URL('.', import.meta.url));
const f1 = n => Math.round(n * 10) / 10;
const fi = n => Math.round(n);
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let R = rng(11);
const rand = (a, b) => a + (b - a) * R();
const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += R(); return (s - 2) / 0.577; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const svg = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><defs>${defs}</defs>${body}</svg>\n`;
const P2 = p => fi(p[0]) + ' ' + fi(p[1]);   // 路径坐标取整（1600 宽下看不出差别，体积省一半）
const poly = (pts, close = true) => 'M' + pts.map(P2).join('L') + (close ? 'Z' : '');
function smooth(pts, closed = false) {           // Catmull-Rom → 三次贝塞尔
  const n = pts.length; if (n < 3) return poly(pts, closed);
  const g = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  let d = 'M' + P2(pts[0]);
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += 'C' + P2(c1) + ' ' + P2(c2) + ' ' + P2(p2);
  }
  return d + (closed ? 'Z' : '');
}
const lg = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1, user = false) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${user ? ' gradientUnits="userSpaceOnUse"' : ''}>` +
  stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] != null ? ` stop-opacity="${s[2]}"` : ''}/>`).join('') + '</linearGradient>';
const rg = (id, stops, cx = .5, cy = .5, r = .5, user = false, extra = '') =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"${user ? ' gradientUnits="userSpaceOnUse"' : ''}${extra}>` +
  stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] != null ? ` stop-opacity="${s[2]}"` : ''}/>`).join('') + '</radialGradient>';
// 一条起伏的山脊线：关键点之间做中点位移
function ridge(keys, rough, seed, depth = 4) {
  const r = rng(seed); let pts = keys.map(k => [...k]);
  for (let d = 0; d < depth; d++) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      out.push([(a[0] + b[0]) / 2 + (r() - .5) * len * .15, (a[1] + b[1]) / 2 + (r() - .5) * len * rough], b);
    }
    pts = out; rough *= .62;
  }
  return pts;
}
// 渐尖的叶片 / 草叶：沿二次曲线 B→C→T，宽度从 w0 收到 0
function blade(B, C, T, w0, n = 6) {
  const L = [], Rr = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const x = u * u * B[0] + 2 * u * t * C[0] + t * t * T[0], y = u * u * B[1] + 2 * u * t * C[1] + t * t * T[1];
    const dx = 2 * u * (C[0] - B[0]) + 2 * t * (T[0] - C[0]), dy = 2 * u * (C[1] - B[1]) + 2 * t * (T[1] - C[1]);
    const l = Math.hypot(dx, dy) || 1, w = w0 * Math.pow(1 - t, .85) * (t < .12 ? .6 + t * 3.3 : 1) / 2;
    L.push([x - dy / l * w, y + dx / l * w]); Rr.push([x + dy / l * w, y - dx / l * w]);
  }
  return poly([...L, ...Rr.reverse()]);
}
const q = (B, C, T) => `M${P2(B)}Q${P2(C)} ${P2(T)}`;

/* ───────────── 透视与溪水几何 ───────────── */
const H0 = 440, K = 460, F = 800, CX = 800;
const P = (X, Z, h = 0) => [CX + F * X / Z, H0 + (K - F * h) / Z];
const CTRL = [[-.42, .55], [-.34, .85], [-.27, 1.2], [-.2, 1.8], [-.05, 2.5], [.3, 3.2], [.42, 3.9], [.2, 4.6], [.25, 5.3], [1.0, 6.0], [2.2, 6.6], [3.3, 7.0], [4.4, 7.3], [5.7, 7.6]];
const WT = [[.55, .86], [1.5, .8], [3, .7], [4.5, .66], [6, .78], [7, .8], [7.6, .55]];
const widthAt = Z => { for (let i = 1; i < WT.length; i++) if (Z <= WT[i][0]) { const a = WT[i - 1], b = WT[i]; return lerp(a[1], b[1], (Z - a[0]) / (b[0] - a[0])); } return WT[WT.length - 1][1]; };
const C = [];
for (let i = 0; i < CTRL.length - 1; i++) {
  const p0 = CTRL[Math.max(0, i - 1)], p1 = CTRL[i], p2 = CTRL[i + 1], p3 = CTRL[Math.min(CTRL.length - 1, i + 2)];
  for (let s = 0; s < 16; s++) {
    const t = s / 16, t2 = t * t, t3 = t2 * t;
    C.push([0, 1].map(k => .5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
  }
}
C.push(CTRL[CTRL.length - 1]);
const S = C.map((c, i) => {           // 每个采样点：中心、左法线、宽度、左右岸
  const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)];
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
  const n = [-dz / l, dx / l], W = widthAt(c[1]);
  return { c, n, W, L: [c[0] + n[0] * W / 2, c[1] + n[1] * W / 2], R: [c[0] - n[0] * W / 2, c[1] - n[1] * W / 2] };
});
const at = (i, u) => { const s = S[i]; return [s.c[0] - s.n[0] * s.W / 2 * u, s.c[1] - s.n[1] * s.W / 2 * u]; }; // u=-1 左岸 … 1 右岸
const waterPts = [...S.map(s => P(...s.L)), ...S.slice().reverse().map(s => P(...s.R))];
const WATER = smooth(waterPts.filter((_, i) => i % 2 === 0), true);
function inWater(x, y) {                  // 屏幕点是否在水里（多边形测试）
  let c = false;
  for (let i = 0, j = waterPts.length - 1; i < waterPts.length; j = i++) {
    const [xi, yi] = waterPts[i], [xj, yj] = waterPts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const SRC = P(...S[S.length - 1].c);   // 源头（约 1400, 500）

/* ───────────── 共用画法：石头 ───────────── */
// cx 中心 x，by 底边（水线/地面）y，w 宽，h 高；light 受光强度 0~1；wet=在水里
function rock(cx, by, w, h, seed, { light = 1, wet = false, id = 'r' + seed } = {}) {
  const r = rng(seed), n = 10, cy = by - h * .5, pts = [];
  for (let i = 0; i < n; i++) {
    const a = Math.PI + i / n * Math.PI * 2;
    let x = cx + Math.cos(a) * w / 2 * (.86 + .26 * r()), y = cy + Math.sin(a) * h / 2 * (.8 + .32 * r());
    if (Math.sin(a) > 0) y = by - r() * h * .04;            // 下半截压平（入水或着地）
    if (i > 0 && i < n / 2) y -= h * .08 * Math.sin(a * 2);  // 顶面略带棱角
    pts.push([x, y]);
  }
  const top = pts.slice(0, n / 2 + 1);
  const M1 = [cx - w * .18, cy + h * .02], M2 = [cx + w * .14, cy - h * .14];
  const sc = w / 100, out = [];
  const L1 = light;
  if (wet) {   // 倒影 + 水线 AO
    out.push(`<path d="${poly(pts.slice(0, n / 2 + 1).map(p => [p[0], by + (by - p[1]) * .45]))}" fill="#0b1218" opacity=".45"/>`);
    out.push(`<ellipse cx="${f1(cx)}" cy="${f1(by)}" rx="${f1(w * .58)}" ry="${f1(Math.max(2, h * .13))}" fill="#081016" opacity=".6"/>`);
  } else {
    // 背光投影：朝镜头方向（屏幕下方、略偏右）压扁
    out.push(`<ellipse cx="${f1(cx + w * .12)}" cy="${f1(by + h * .1)}" rx="${f1(w * .62)}" ry="${f1(Math.max(2, h * .2))}" fill="#05080c" opacity=".55"/>`);
  }
  out.push(`<path d="${poly(pts)}" fill="url(#rkBase)" stroke="#06090d" stroke-width="${f1(clamp(sc, .5, 1.6))}" stroke-linejoin="round"/>`);
  out.push(`<path d="${poly([...pts.slice(n / 2 - 1, n), M2])}" fill="#070a0f" opacity=".55"/>`);                       // 右侧暗面
  out.push(`<path d="${poly([...top, M2, M1])}" fill="url(#rkTop)" opacity="${f1(.35 + .65 * L1)}"/>`);         // 顶部受光面
  const M3 = [lerp(top[1][0], top[2][0], .5), lerp(top[1][1], top[2][1], .5)];
  out.push(`<path d="${poly([top[0], top[1], M3, M1])}" fill="#a9bccb" opacity="${f1(.25 * L1)}"/>`);                  // 正对月亮的小斜面
  out.push(`<path d="${q(M1, [lerp(M1[0], M2[0], .5), M1[1] + h * .02], M2)}" stroke="#05080c" stroke-width="${f1(Math.max(.6, sc * 1.4))}" opacity=".5" fill="none"/>`); // 明暗交界
  // 裂纹/块面线（暗处深墨）
  const k1 = [cx + w * (r() - .5) * .5, cy + h * .05], k2 = [k1[0] + w * .08, by - h * .08];
  out.push(`<path d="${q(k1, [k1[0] - w * .05, (k1[1] + k2[1]) / 2], k2)}" stroke="#05080c" stroke-width="${f1(Math.max(.5, sc))}" fill="none" opacity=".7"/>`);
  // 月光边缘光（左上轮廓）
  out.push(`<path d="${poly(top.slice(0, 4), false)}" stroke="#e6edf0" stroke-width="${f1(clamp(sc * 2, .7, 3))}" stroke-linecap="round" fill="none" opacity="${f1(.5 + .45 * L1)}"/>`);
  out.push(`<path d="${poly(top.slice(3, 6), false)}" stroke="#a9bccb" stroke-width="${f1(clamp(sc * 1.3, .5, 2))}" stroke-linecap="round" fill="none" opacity="${f1(.35 + .3 * L1)}"/>`);
  if (wet) {   // 水线处的白色涟漪
    const fs = [];
    for (let k = 0; k < 3; k++) {
      const rx = w * (.58 + k * .2), ry = Math.max(1.6, h * (.1 + k * .06)), yy = by + k * h * .05;
      fs.push(`<path d="M${f1(cx - rx)} ${f1(yy)}A${f1(rx)} ${f1(ry)} 0 0 0 ${f1(cx + rx)} ${f1(yy)}" stroke="#e6edf0" stroke-width="${f1(clamp(sc * (1.8 - k * .5), .5, 2.6))}" fill="none" opacity="${f1(.75 - k * .22)}" stroke-dasharray="${f1(rx * .5)} ${f1(rx * .18)}" stroke-linecap="round"/>`);
    }
    fs.push(`<path d="M${f1(cx - w * .3)} ${f1(by + h * .05)}l${f1(-w * .25)} ${f1(h * .28)}M${f1(cx + w * .3)} ${f1(by + h * .05)}l${f1(w * .3)} ${f1(h * .3)}" stroke="#dfe6ea" stroke-width="${f1(clamp(sc, .5, 1.6))}" opacity=".4" fill="none" stroke-linecap="round"/>`);
    out.push(...fs);
  }
  return out.join('');
}
const ROCK_DEFS = lg('rkBase', [[0, '#1a2430'], [.6, '#111821'], [1, '#0a0e13']]) +
  lg('rkTop', [[0, '#8fa3b4'], [.3, '#4a5e70'], [1, '#1f2a36']], 0, 0, .8, 1);

/* ───────────── 共用画法：芦苇丛 ───────────── */
// list: [{x, by, H, lean}]；tone 0~1 受光（远处小）；dark=前景剪影
function reeds(list, { tone = 1, s = 1, dark = false, seed = 1, plumes = true, leafDir = 0 } = {}) {
  const r = rng(seed); const st = [], rim = [], lv = [], lvRim = [], pl = [], plRim = [];
  for (const it of list) {
    const { x, by, H, lean } = it, w = (it.w || 1) * s;
    const T = [x + lean * H, by - H], Cc = [x + lean * H * .15, by - H * .55];
    st.push(q([x, by], Cc, T));
    rim.push(q([x - w * .7, by], [Cc[0] - w * .7, Cc[1]], [T[0] - w * .5, T[1] + 2]));
    // 叶：2~3 片从茎下部抽出，向外拱再垂下
    const nl = 2 + (r() * 2 | 0);
    for (let k = 0; k < nl; k++) {
      const t = .08 + r() * .4, bx = lerp(x, T[0], t * t), byy = by - H * t, dir = leafDir || (r() < .5 ? -1 : 1), L = H * (.28 + r() * .3);
      const tip = [bx + dir * L * (.55 + r() * .3), byy - L * (.1 + r() * .45)], cc = [bx + dir * L * .25, byy - L * .7];
      lv.push(blade([bx, byy], cc, tip, w * (3.2 + r() * 1.8)));
      if (dir < 0 || r() < .3) lvRim.push(q([bx, byy - 1], [cc[0], cc[1] - 1], tip));
    }
    if (plumes && it.plume !== false) {   // 芦花：顶端顺着风向下垂的一束
      const d = lean >= 0 ? 1 : -1, PL = H * (.13 + r() * .06);
      const end = [T[0] + d * PL * .7, T[1] + PL * .8], c1 = [T[0] + d * PL * .75, T[1] + PL * .1];
      pl.push(blade(T, c1, end, w * 6.5, 5));
      plRim.push(q([T[0] - d * w, T[1]], [c1[0] - d * w * 0, c1[1] - w * 1.5], end));
      for (let k = 0; k < 3; k++) { const e2 = [end[0] + d * PL * (r() * .3), end[1] - PL * (.15 + r() * .35)]; plRim.push(q(T, [c1[0], c1[1] + PL * .15 * k], e2)); }
    }
  }
  const c = dark
    ? { st: '#0a0d12', rim: '#33424f', lv: '#0b1013', lvRim: '#2a3a40', pl: '#151b22', plRim: '#4a5e70' }
    : { st: '#1f2e28', rim: '#9fb3c4', lv: '#1a2823', lvRim: '#7d93a6', pl: '#8a9cab', plRim: '#e6edf0' };
  const o = [];
  o.push(`<path d="${lv.join('')}" fill="${c.lv}"/>`);
  o.push(`<path d="${st.join('')}" stroke="${c.st}" stroke-width="${f1(1.6 * s)}" fill="none" stroke-linecap="round"/>`);
  if (tone > .05) {
    o.push(`<path d="${lvRim.join('')}" stroke="${c.lvRim}" stroke-width="${f1(clamp(.7 * s, .4, 2))}" fill="none" opacity="${f1(.55 * tone)}"/>`);
    o.push(`<path d="${rim.join('')}" stroke="${c.rim}" stroke-width="${f1(clamp(.6 * s, .4, 1.6))}" fill="none" opacity="${f1(.55 * tone)}"/>`);
  }
  if (pl.length) {
    o.push(`<path d="${pl.join('')}" fill="${c.pl}" opacity="${f1(dark ? .9 : .45 + .45 * tone)}"/>`);
    o.push(`<path d="${plRim.join('')}" stroke="${c.plRim}" stroke-width="${f1(clamp(.6 * s, .4, 1.8))}" fill="none" stroke-linecap="round" opacity="${f1(dark ? .5 : .4 + .5 * tone)}"/>`);
  }
  return o.join('');
}
// 在地面世界坐标处生成一丛芦苇
function reedClump(X, Z, n, Hw, seed, opt = {}) {
  const r = rng(seed), list = [], [x0, y0] = P(X, Z), sc = F / Z;
  for (let i = 0; i < n; i++) {
    const dx = (r() - .5) * .25 * sc * (opt.spread || 1), dy = (r() - .5) * .03 * sc;
    list.push({ x: x0 + dx, by: y0 + dy, H: Hw * sc * (.6 + r() * .5), lean: (opt.lean ?? -.12) + (r() - .5) * .22, plume: r() < .8 });
  }
  list.sort((a, b) => a.by - b.by);
  return reeds(list, { tone: clamp(1.4 / Math.sqrt(Z), .15, 1), s: clamp(sc / 400, .25, 2.2), seed, ...opt });
}
// 草丛：一簇细短叶（用描边）
function tufts(list) {
  const d = [], lit = [];
  for (const t of list) {
    const r = rng(t.seed);
    for (let k = 0; k < t.n; k++) {
      const a = (r() - .5) * 1.6 - .15, L = t.h * (.5 + r() * .6), bx = t.x + (r() - .5) * t.h * .6;
      const tip = [bx + Math.sin(a) * L, t.y - Math.cos(a) * L];
      const path = `M${fi(bx)} ${fi(t.y)}q${fi(Math.sin(a) * L * .2)} ${fi(-L * .6)} ${fi(tip[0] - bx)} ${fi(tip[1] - t.y)}`;
      d.push(path); if (a < -.1 && r() < .6) lit.push(path);
    }
  }
  return [d.join(''), lit.join('')];
}

/* ════════════════ 1. 天空 sky ════════════════ */
function sky() {
  R = rng(3);
  const MX = 560, MY = 150;
  let defs = lg('sk', [[0, '#07090e'], [.2, '#0c1118'], [.38, '#141b25'], [.47, '#1f2a37'], [.5, '#2e3d4d'], [.56, '#28364a'], [1, '#1c2430']], 0, 0, 0, 900, true)
    + rg('mlum', [[0, '#7d93a6', .42], [.35, '#4a5e70', .18], [1, '#2b3a4a', 0]], MX, MY, 760, true)
    + rg('moon', [[0, '#fbf5e6'], [.6, '#efe7d4'], [.92, '#dfe3dd'], [1, '#c3ccd2']], .42, .4, .62)
    + rg('halo', [[0, '#e8eef0', .5], [.25, '#dfe6ea', .22], [.55, '#a9bccb', .07], [1, '#a9bccb', 0]])
    + lg('cl', [[0, '#141b25', .0], [.4, '#1a222d', .85], [1, '#2b3a4a', .95]])
    + lg('clLit', [[0, '#1c2430', 0], [.55, '#3d4f61', .7], [1, '#a9bccb', .9]]);
  const b = [];
  b.push(`<rect x="-60" y="-60" width="1720" height="1020" fill="url(#sk)"/>`);
  b.push(`<rect x="-60" y="-60" width="1720" height="1020" fill="url(#mlum)"/>`);
  // 星
  const st = [];
  for (let i = 0; i < 90; i++) {
    const x = rand(-40, 1640), y = Math.pow(R(), 1.6) * 400;
    if (Math.hypot(x - MX, y - MY) < 260) continue;
    st.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rand(.5, 1.4))}" opacity="${f1(rand(.15, .7))}"/>`);
  }
  b.push(`<g fill="#dfe6ea">${st.join('')}</g>`);
  // 月晕 + 满月
  b.push(`<circle cx="${MX}" cy="${MY}" r="230" fill="url(#halo)"/>`);
  b.push(`<circle cx="${MX}" cy="${MY}" r="62" fill="url(#moon)"/>`);
  b.push(`<g fill="#8a9aa6" opacity=".07"><ellipse cx="${MX - 18}" cy="${MY - 14}" rx="17" ry="12"/><ellipse cx="${MX + 16}" cy="${MY + 6}" rx="13" ry="16"/><ellipse cx="${MX - 6}" cy="${MY + 26}" rx="9" ry="6"/><ellipse cx="${MX + 26}" cy="${MY - 22}" rx="7" ry="5"/></g>`);
  b.push(`<circle cx="${MX}" cy="${MY}" r="62" fill="none" stroke="#fffaf0" stroke-width="1.5" opacity=".6"/>`);
  // 云：几缕薄长的层云，逆光——下缘被月光镶亮，离月亮越近越亮
  function cloud(x, y, w, h, lit, seed) {
    const r = rng(seed); let o = '';
    const nk = lit > .5 ? 4 : 2;
    for (let k = 0; k < nk; k++) {
      const xx = x + (r() - .3) * w * .3, ww = w * (.45 + r() * .55), yy = y + (k - nk / 2 + .5) * h * .7, hh = h * (.5 + r() * .6);
      const top = [], bot = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8, e = Math.sin(Math.PI * t); top.push([xx + ww * t, yy - hh * e * (.6 + r() * .5)]); bot.push([xx + ww * t, yy + hh * .25 * e]); }
      const d = smooth([...top, ...bot.reverse()], true);
      o += `<path d="${d}" fill="url(#cl)" opacity="${f1(.55 + r() * .4)}"/>`;
      if (lit > .3) o += `<path d="${smooth(bot.slice(1, -1))}" stroke="url(#clEdge)" stroke-width="${f1(1 + lit)}" fill="none" opacity="${f1(.15 + lit * .45)}"/>`;
    }
    return o;
  }
  defs += lg('clEdge', [[0, '#dfe6ea', 0], [.5, '#e8eef0', 1], [1, '#dfe6ea', 0]]);
  b.push(cloud(330, 222, 520, 30, .95, 4));
  b.push(cloud(800, 118, 380, 20, .45, 5));
  b.push(cloud(1060, 60, 560, 22, .2, 6));
  b.push(cloud(-120, 300, 560, 26, .35, 7));
  b.push(cloud(960, 262, 440, 18, .3, 8));
  return svg(defs, b.join(''));
}

/* ════════════════ 2. 远山 far（无勾线，只有色块和渐变） ════════════════ */
function far() {
  let defs = lg('fA', [[0, '#4d6174'], [.5, '#5b7083'], [1, '#71879a']], 0, 250, 0, 520, true)
    + lg('fB', [[0, '#2f3f50'], [.55, '#3a4c5e'], [1, '#5a6f82']], 0, 320, 0, 520, true)
    + '<filter id="fBl" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="5"/></filter>' + lg('fSh', [[0, '#1c2430', .6], [.7, '#1c2430', .15], [1, '#1c2430', 0]]);
  const b = [];
  function range(keys, rough, seed, fill, shOp, rimOp) {
    const pts = ridge(keys, rough, seed);
    const d = smooth([...pts, [1700, 600], [-100, 600]], true);
    let o = `<path d="${d}" fill="${fill}"/>`;
    // 每座峰右侧的背光面
    for (let i = 1; i < keys.length - 1; i++) {
      const k = keys[i]; if (!(k[1] < keys[i - 1][1] && k[1] < keys[i + 1][1])) continue;
      const nx = keys[i + 1][0], seg = pts.filter(p => p[0] >= k[0] && p[0] <= nx);
      o += `<path d="${smooth([...seg, [nx - (nx - k[0]) * .2, 520], [k[0] + (nx - k[0]) * .45, 520], [k[0] + (nx - k[0]) * .38, k[1] + (520 - k[1]) * .7], [k[0] + (nx - k[0]) * .14, k[1] + (520 - k[1]) * .4], [k[0] + (nx - k[0]) * .04, k[1] + (520 - k[1]) * .12]], true)}" fill="url(#fSh)" opacity="${shOp}" filter="url(#fBl)"/>`;
      const lseg = pts.filter(p => p[0] >= keys[i - 1][0] && p[0] <= k[0]);
      o += `<path d="${smooth(lseg)}" stroke="#b8c8d4" stroke-width="1.6" fill="none" opacity="${rimOp}"/>`;
    }
    return o;
  }
  b.push(range([[-100, 330], [110, 286], [300, 326], [470, 262], [640, 318], [820, 280], [990, 322], [1160, 258], [1350, 300], [1520, 250], [1700, 300]], .35, 21, 'url(#fA)', .32, .3));
  b.push(range([[-100, 410], [60, 372], [210, 398], [390, 352], [560, 404], [720, 376], [880, 414], [1020, 384], [1160, 420], [1320, 392], [1500, 410], [1700, 380]], .3, 22, 'url(#fB)', .8, .4));
  // 山脚的地平线雾带（空气透视）
  defs += lg('fHz', [[0, '#7d93a6', 0], [.6, '#7d93a6', .35], [1, '#8fa3b4', .55]], 0, 330, 0, 470, true);
  b.push(`<rect x="-100" y="330" width="1800" height="270" fill="url(#fHz)"/>`);
  return svg(defs, b.join(''));
}

/* ════════════════ 3. 中景 mid：钩吾山 + 左岸远丘与树 ════════════════ */
function mid() {
  R = rng(31);
  let defs = lg('mLit', [[0, '#4a5e70'], [.45, '#33445a'], [1, '#202b38']], 0, 150, 0, 540, true)
    + lg('mSh', [[0, '#121820'], [1, '#18202a']], 0, 150, 0, 540, true)
    + lg('mHz', [[0, '#6b8092', 0], [.6, '#6b8092', .3], [1, '#7d93a6', .7]], 0, 300, 0, 520, true)
    + lg('hill', [[0, '#202a36'], [1, '#2a3846']], 0, 380, 0, 520, true)
    + `<clipPath id="mc"><path id="mtn" d=""/></clipPath>`;
  const b = [];
  // 钩吾山主体
  const keys = [[900, 560], [960, 500], [1030, 450], [1110, 380], [1180, 312], [1240, 250], [1300, 196], [1345, 162], [1385, 150], [1425, 168], [1470, 210], [1520, 236], [1580, 228], [1640, 258], [1720, 300]];
  const rp = ridge(keys, .18, 33, 4);
  const mtnD = smooth([...rp, [1720, 580], [900, 580]], true);
  defs = defs.replace('<path id="mtn" d=""/>', `<path d="${mtnD}"/>`);
  b.push(`<path d="${mtnD}" fill="url(#mLit)"/>`);
  const g = [];
  // 山梁：从主脊向左下伸出的几道支脉，每道右侧是背光面，脊上有月光边
  const spurs = [
    [[1385, 152], [1350, 230], [1290, 320], [1230, 400], [1170, 470], [1120, 540]],
    [[1300, 200], [1270, 260], [1220, 330], [1150, 420], [1080, 500]],
    [[1470, 212], [1450, 280], [1410, 360], [1370, 430], [1340, 520]],
    [[1580, 230], [1560, 300], [1530, 380], [1500, 460], [1480, 540]],
    [[1200, 290], [1170, 340], [1120, 400], [1060, 470]],
  ];
  // 主峰右侧整片背光
  const rightSide = rp.filter(p => p[0] >= 1385);
  g.push(`<path d="${smooth([...rightSide, [1720, 580], [1360, 580], [1350, 360], [1385, 152]], true)}" fill="url(#mSh)" opacity=".9"/>`);
  spurs.forEach((sp, i) => {
    const sh = sp.map((p, k) => [p[0] + 30 + k * 16, p[1] + 6 + k * 4]);
    const shPts = [...sp, ...sh.slice().reverse()];
    g.push(`<path d="${smooth(shPts, true)}" fill="#10161e" opacity="${i === 0 ? .75 : .6}"/>`);
    g.push(`<path d="${smooth(sp)}" stroke="#8fa3b4" stroke-width="${i === 0 ? 1.8 : 1.3}" fill="none" opacity=".45" stroke-linecap="round"/>`);
  });
  // 披麻皴：顺坡的细线，亮面淡、暗面几乎不见
  const tx = [];
  for (let i = 0; i < 46; i++) {
    const x = rand(1000, 1660), y0 = rand(220, 500);
    const L = rand(30, 80), dx = rand(-.55, -.25) * L;
    tx.push(q([x, y0], [x + dx * .4, y0 + L * .5], [x + dx, y0 + L]));
  }
  g.push(`<path d="${tx.join('')}" stroke="#7d93a6" stroke-width=".8" fill="none" opacity=".18"/>`);
  // 山脚铜锈的暗示
  const cu = [];
  for (let i = 0; i < 14; i++) { const x = rand(1300, 1600), y = rand(380, 470); cu.push(q([x, y], [x - 4, y + 15], [x - 6, y + rand(25, 50)])); }
  g.push(`<path d="${cu.join('')}" stroke="#3f7a68" stroke-width="2" fill="none" opacity=".25" stroke-linecap="round"/>`);
  // 主脊月光边（只描朝月亮的左坡）
  g.push(`<path d="${smooth(rp.filter(p => p[0] <= 1390))}" stroke="#c9d6df" stroke-width="2" fill="none" opacity=".55" stroke-linecap="round"/>`);
  g.push(`<path d="${smooth(rp.filter(p => p[0] >= 1385))}" stroke="#4a5e70" stroke-width="1.2" fill="none" opacity=".5"/>`);
  b.push(`<g clip-path="url(#mc)">${g.join('')}<rect x="880" y="140" width="840" height="440" fill="url(#mHz)"/></g>`);
  // 左岸远丘
  const hk = [[-100, 430], [40, 404], [200, 418], [360, 396], [520, 420], [680, 410], [820, 428], [960, 440]];
  const hp = ridge(hk, .2, 34, 3);
  b.push(`<path d="${smooth([...hp, [960, 540], [-100, 540]], true)}" fill="url(#hill)"/>`);
  b.push(`<path d="${smooth(hp)}" stroke="#7d93a6" stroke-width="1.2" fill="none" opacity=".45"/>`);
  b.push(`<rect x="-100" y="380" width="1080" height="160" fill="url(#mHz)" opacity=".8"/>`);
  // 远处的几棵树（剪影，月光边），避开阿蘅身后
  function tree(x, y, h, seed) {
    const r = rng(seed), lean = (r() - .5) * h * .3;
    let o = `<path d="M${f1(x - h * .03)} ${y}L${f1(x + lean * .5)} ${f1(y - h * .55)}L${f1(x + h * .03)} ${y}Z" fill="#141b24"/>`;
    const cl = [];
    for (let i = 0; i < 4; i++) {          // 几团扁平的树冠（像点出来的墨团）
      const cx = x + lean + (r() - .5) * h * .55, cy = y - h * (.55 + r() * .4), rw = h * (.18 + r() * .16), pts = [];
      for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; pts.push([cx + Math.cos(a) * rw * (.7 + r() * .5), cy + Math.sin(a) * rw * .55 * (.7 + r() * .5)]); }
      cl.push(smooth(pts, true));
      o += `<path d="M${f1(cx - rw * .9)} ${f1(cy - rw * .2)}Q${f1(cx - rw * .3)} ${f1(cy - rw * .7)} ${f1(cx + rw * .4)} ${f1(cy - rw * .5)}" stroke="#7d93a6" stroke-width="1" fill="none" opacity=".35"/>`;
    }
    return `<path d="${cl.join('')}" fill="#18212b"/>` + o;
  }
  b.push(tree(580, 452, 56, 41), tree(622, 455, 40, 42), tree(712, 450, 48, 43), tree(-10, 446, 50, 44), tree(866, 452, 32, 45), tree(48, 450, 34, 46));
  return svg(defs, b.join(''));
}

/* ════════════════ 4. 行动层 main：地面、溪水、石头、芦苇、山脚、矿洞 ════════════════ */
function main() {
  R = rng(51);
  let defs = lg('gr', [[0, '#3a4a59'], [.04, '#2b3947'], [.12, '#212c38'], [.3, '#18212b'], [.6, '#121920'], [1, '#0d1218']], 0, 440, 0, 960, true)
    + lg('wt', [[0, '#a6b8c6'], [.05, '#7f97a8'], [.14, '#4f7484'], [.32, '#2f6f7e'], [.6, '#22566a'], [1, '#143444']], 0, 495, 0, 960, true)
    + rg('wGreen', [[0, '#7fcfb0', .75], [.3, '#5fa08a', .4], [1, '#5fa08a', 0]], SRC[0], SRC[1], 420, true, ' gradientTransform="translate(0 ' + f1(SRC[1]) + ') scale(1 .25) translate(0 ' + f1(-SRC[1]) + ')"')
    + rg('wMoon', [[0, '#dfe6ea', .38], [.4, '#a9bccb', .14], [1, '#a9bccb', 0]], 560, 760, 200, true, ' gradientTransform="translate(560 0) scale(.55 1) translate(-560 0)"')
    + lg('bf', [[0, '#0b1016'], [1, '#121a22']])
    + lg('slab', [[0, '#3b4c5c'], [.35, '#283644'], [1, '#161e27']], 1100, 340, 1500, 520, true)
    + lg('slabSh', [[0, '#0e141b', .9], [1, '#0e141b', .6]])
    + rg('cave', [[0, '#a8f0d0'], [.25, '#5fa08a'], [.6, '#24493f'], [1, '#0a1210']], .5, .8, .75)
    + rg('caveSpill', [[0, '#5fa08a', .55], [1, '#5fa08a', 0]])
    + `<path id="wp" d="${WATER}"/><clipPath id="wc"><use href="#wp"/></clipPath>`
    + `<filter id="rough" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.08" numOctaves="4" seed="7" result="n"/><feDiffuseLighting in="n" surfaceScale="5" lighting-color="#c9d6df" result="l"><feDistantLight azimuth="225" elevation="38"/></feDiffuseLighting><feColorMatrix type="matrix" values="0 0 0 0 .78  0 0 0 0 .85  0 0 0 0 .9  1.6 0 0 0 -.9"/></filter>`
    + ROCK_DEFS;
  const b = [];
  // ── 地面 ──
  const gTop = ridge([[-100, 447], [200, 443], [500, 448], [800, 444], [1000, 450], [1090, 470]], .15, 52, 3);
  b.push(`<path d="${smooth([...gTop, [1120, 500], [1700, 500], [1700, 980], [-100, 980]], true)}" fill="url(#gr)"/>`);
  // 月光在地面上的反光：月亮正下方的远中景地面最亮，近处沉进暗部
  defs += rg('gSheen', [[0, '#7d93a6', .38], [.5, '#4a5e70', .14], [1, '#4a5e70', 0]], 600, 470, 520, true, ' gradientTransform="translate(0 470) scale(1 .3) translate(0 -470)"')
    + lg('gDark', [[0, '#05080c', 0], [1, '#05080c', .55]], 0, 640, 0, 960, true);
  b.push(`<rect x="-100" y="440" width="1800" height="540" fill="url(#gSheen)"/>`);
  b.push(`<rect x="-100" y="640" width="1800" height="340" fill="url(#gDark)"/>`);
  // 地面的斑驳：横向拉长的低频噪声（暗草片和亮的湿地）
  defs += `<filter id="patch" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.0035 0.016" numOctaves="3" seed="4"/><feColorMatrix type="matrix" values="0 0 0 0 .03  0 0 0 0 .05  0 0 0 0 .06  -2.4 0 0 0 1.25"/></filter>`
    + `<filter id="patchL" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.006 0.03" numOctaves="2" seed="9"/><feColorMatrix type="matrix" values="0 0 0 0 .5  0 0 0 0 .6  0 0 0 0 .68  2.6 0 0 0 -1.55"/></filter>`;
  b.push(`<rect x="-100" y="446" width="1800" height="520" filter="url(#patch)" opacity=".7"/>`);
  b.push(`<rect x="-100" y="446" width="1800" height="520" filter="url(#patchL)" opacity=".2"/>`);
  // 远处地平线的一缕亮雾线
  b.push(`<path d="${smooth(gTop)}" stroke="#8fa3b4" stroke-width="1.4" fill="none" opacity=".35"/>`);
  // ── 山脚岩壁（行动层，热点「溪水的来处」的主体）──
  const slabTop = ridge([[1060, 506], [1120, 478], [1185, 452], [1240, 428], [1300, 410], [1360, 398], [1430, 382], [1510, 370], [1590, 360], [1700, 348]], .25, 53, 3);
  const slabD = smooth([...slabTop, [1700, 512], [1520, 508], [1440, 500], [1380, 502], [1300, 506], [1200, 510], [1060, 512]], true);
  b.push(`<path d="${slabD}" fill="url(#slab)"/>`);
  defs += `<clipPath id="sc"><path d="${slabD}"/></clipPath>`;
  const sg = [];
  // 岩块：受光的左上斜面 + 正面暗部，块面清楚
  const blocks = [[1150, 470, 1215, 440, 1250, 505], [1250, 430, 1330, 408, 1340, 505], [1330, 408, 1400, 395, 1395, 500], [1495, 372, 1580, 362, 1600, 510], [1600, 360, 1700, 350, 1700, 512]];
  blocks.forEach(([x1, y1, x2, y2, x3, y3], i) => {
    sg.push(`<path d="M${x2} ${y2}L${x2 + 18} ${y2 + 30}L${x3 - 6} ${y3}L${x3 + 40} ${y3}L${x3 + 30} ${y2 + 10}Z" fill="#0d131a" opacity=".55"/>`);
    sg.push(`<path d="M${x1} ${y1}L${x2} ${y2}L${x2 + 18} ${y2 + 30}L${x1 + 20} ${y1 + 26}Z" fill="#6f8597" opacity=".35"/>`);
    sg.push(`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#c9d6df" stroke-width="1.6" opacity=".6"/>`);
  });
  sg.push(`<rect x="1050" y="340" width="660" height="180" filter="url(#rough)" opacity=".45"/>`);
  // 铜锈：从矿洞两侧往下淌的铜绿
  const cu = [];
  for (let i = 0; i < 22; i++) { const x = rand(1395, 1530), y = rand(410, 460); cu.push(q([x, y], [x + rand(-4, 4), y + 18], [x + rand(-6, 6), y + rand(25, 50)])); }
  sg.push(`<path d="${cu.join('')}" stroke="#5fa08a" stroke-width="2.2" fill="none" opacity=".35" stroke-linecap="round"/>`);
  sg.push(`<path d="${cu.slice(0, 10).join('')}" stroke="#2e5a4e" stroke-width="4" fill="none" opacity=".4" stroke-linecap="round"/>`);
  // 基部接触阴影
  sg.push(`<rect x="1050" y="488" width="660" height="30" fill="#05080c" opacity=".55"/>`);
  b.push(`<g clip-path="url(#sc)">${sg.join('')}</g>`);
  b.push(`<path d="${smooth(slabTop.filter(p => p[0] < 1640))}" stroke="#b8c8d4" stroke-width="1.8" fill="none" opacity=".55"/>`);
  // ── 矿洞口（铜绿光，带木支架）──
  const cx = 1462, cb = 494, cw = 74, ch = 64;
  b.push(`<path d="M${cx - cw / 2 - 14} ${cb + 2}Q${cx - cw / 2 - 10} ${cb - ch - 10} ${cx} ${cb - ch - 14}Q${cx + cw / 2 + 12} ${cb - ch - 8} ${cx + cw / 2 + 16} ${cb + 2}Z" fill="#0b1014"/>`);
  b.push(`<path d="M${cx - cw / 2} ${cb}Q${cx - cw / 2 + 2} ${cb - ch} ${cx} ${cb - ch - 2}Q${cx + cw / 2 - 2} ${cb - ch} ${cx + cw / 2} ${cb}Z" fill="url(#cave)"/>`);
  // 洞内纵深：内壁一圈暗、远处一点亮
  b.push(`<ellipse cx="${cx + 4}" cy="${cb - 18}" rx="14" ry="18" fill="#c8ffe6" opacity=".35"/>`);
  b.push(`<path d="M${cx - cw / 2 + 2} ${cb - 4}Q${cx - cw / 2 + 4} ${cb - ch + 4} ${cx} ${cb - ch + 2}" stroke="#9fe0c0" stroke-width="2" fill="none" opacity=".7"/>`);
  // 木支架
  b.push(`<g stroke-linecap="round"><path d="M${cx - 30} ${cb + 1}L${cx - 27} ${cb - 50}M${cx + 30} ${cb + 1}L${cx + 27} ${cb - 50}M${cx - 38} ${cb - 50}L${cx + 38} ${cb - 52}" stroke="#2a1d16" stroke-width="6"/>` +
    `<path d="M${cx - 25} ${cb}L${cx - 23} ${cb - 47}M${cx + 26} ${cb}L${cx + 24} ${cb - 47}M${cx - 30} ${cb - 47}L${cx + 30} ${cb - 49}" stroke="#7fcfb0" stroke-width="1.4" opacity=".75"/>` +
    `<path d="M${cx - 38} ${cb - 54}L${cx + 38} ${cb - 56}" stroke="#8a5a3b" stroke-width="1.2" opacity=".6"/></g>`);
  b.push(`<ellipse cx="${cx}" cy="${cb + 6}" rx="70" ry="9" fill="url(#caveSpill)"/>`);
  // ── 源头：岩缝渗水 + 小水潭 ──
  const [sx, sy] = SRC;
  b.push(`<path d="M${f1(sx - 30)} ${f1(sy - 30)}L${f1(sx - 12)} ${f1(sy - 18)}L${f1(sx - 4)} ${f1(sy - 8)}L${f1(sx + 10)} ${f1(sy - 26)}L${f1(sx + 26)} ${f1(sy - 34)}" stroke="#05080c" stroke-width="3.5" fill="none"/>`);
  b.push(`<path d="M${f1(sx - 12)} ${f1(sy - 17)}q2 8 1 15M${f1(sx - 5)} ${f1(sy - 9)}q1 5 0 8M${f1(sx + 8)} ${f1(sy - 24)}q3 10 0 22" stroke="#cfe9df" stroke-width="1.3" fill="none" opacity=".8" stroke-linecap="round"/>`);
  b.push(`<ellipse cx="${f1(sx + 4)}" cy="${f1(sy + 1)}" rx="40" ry="6" fill="#6f8fa0"/>`);
  b.push(`<ellipse cx="${f1(sx + 10)}" cy="${f1(sy + 1)}" rx="40" ry="6" fill="#7fcfb0" opacity=".45"/>`);
  // 洞口铜绿光照到的近旁石头（绿色边缘光）
  [[1392, 506, 30, 14, 101], [1432, 509, 22, 10, 102], [1356, 508, 18, 9, 103], [1505, 505, 34, 16, 104]].forEach(([x, y, w, h, sd]) => {
    b.push(rock(x, y, w, h, sd, { light: .4 }));
    b.push(`<path d="M${fi(x - w * .1)} ${fi(y - h * .95)}Q${fi(x + w * .35)} ${fi(y - h * .9)} ${fi(x + w * .48)} ${fi(y - h * .3)}" stroke="#8fe0bf" stroke-width="1.3" fill="none" opacity=".7"/>`);
  });
  // ── 岸边草丛（远小近大；阿蘅身后只放暗草）──
  const tl = [];
  for (let i = 0; i < 200; i++) {
    const Z = Math.pow(rand(0, 1), 1.6) * 6.5 + .95, X = rand(-1.6, 1.8) * Z * .55 + rand(-.3, .3);
    const [x, y] = P(X, Z); if (x < -40 || x > 1660 || y > 960) continue;
    if (inWater(x, y) || inWater(x, y + 6) || inWater(x + 10, y) || inWater(x - 10, y)) continue;
    if (x > 1050 && y < 515) continue;
    tl.push({ x, y, h: 70 / Z * rand(.6, 1.3), n: 3 + (R() * 4 | 0), seed: i + 900 });
  }
  const [tufD, tufLit] = tufts(tl);
  b.push(`<path d="${tufD}" stroke="#1f2e28" stroke-width="1.2" fill="none"/>`);
  b.push(`<path d="${tufLit}" stroke="#7d93a6" stroke-width=".7" fill="none" opacity=".5"/>`);
  // ── 溪水 ──
  b.push(`<use href="#wp" fill="url(#wt)"/>`);
  const wg = [];
  // 远处水面倒映天光，近处透出石青；岸影（近岸一侧暗）
  wg.push(`<rect x="0" y="480" width="1600" height="480" fill="url(#wMoon)"/>`);
  wg.push(`<rect x="850" y="470" width="750" height="80" fill="url(#wGreen)"/>`);
  // 水下暗影（水深处）
  const deep = S.filter((_, i) => i % 3 === 0).map((s, i) => P(...at(S.indexOf(s), .35)));
  wg.push(`<path d="${smooth(deep)}" stroke="#0f2a36" stroke-width="40" fill="none" opacity=".25" stroke-linecap="round"/>`);
  // 顺流的水纹线：沿溪方向，近粗远细
  const fl = [[], [], []];
  for (const u of [-.75, -.45, -.1, .2, .5, .8]) {
    let i = (R() * 10) | 0;
    while (i < S.length - 3) {
      const len = 4 + (R() * 8 | 0), seg = [];
      for (let k = i; k < Math.min(S.length, i + len); k += 2) seg.push(P(...at(k, u + Math.sin(k * .7) * .05)));
      const Z = S[i].c[1], bucket = Z < 1.6 ? 0 : Z < 3.5 ? 1 : 2;
      fl[bucket].push(smooth(seg)); i += len + 2 + (R() * 6 | 0);
    }
  }
  wg.push(`<path d="${fl[0].join('')}" stroke="#a9c8cf" stroke-width="2" fill="none" opacity=".22" stroke-linecap="round"/>`);
  wg.push(`<path d="${fl[1].join('')}" stroke="#a9c8cf" stroke-width="1.3" fill="none" opacity=".26" stroke-linecap="round"/>`);
  wg.push(`<path d="${fl[2].join('')}" stroke="#c9d6df" stroke-width=".8" fill="none" opacity=".32" stroke-linecap="round"/>`);
  // 横向细波纹（透视：远处密而短，近处疏而长）
  const rp = [[], [], []];
  for (let n = 0; n < 420; n++) {
    const i = (Math.pow(R(), .8) * (S.length - 2)) | 0, u = rand(-.92, .92);
    const [X, Z] = at(i, u), [x, y] = P(X, Z), L = rand(.03, .12) * F / Z;
    const bucket = Z < 1.6 ? 0 : Z < 3.5 ? 1 : 2;
    rp[bucket].push(`M${fi(x - L / 2)} ${f1(y)}q${fi(L / 2)} -1 ${fi(L)} 0`);
  }
  wg.push(`<path d="${rp[0].join('')}" stroke="#dfe6ea" stroke-width="1.6" fill="none" opacity=".2"/>`);
  wg.push(`<path d="${rp[1].join('')}" stroke="#dfe6ea" stroke-width="1.1" fill="none" opacity=".26"/>`);
  wg.push(`<path d="${rp[2].join('')}" stroke="#e6edf0" stroke-width=".8" fill="none" opacity=".38"/>`);
  // 月光倒影带：月亮正下方 x≈560 的一条碎金带，越近越宽
  const gl = [], gl2 = [];
  for (let n = 0; n < 260; n++) {
    const y = 470 + Math.pow(R(), .9) * 440, k = (y - 440) / 460;
    const x = 560 + gauss() * (6 + k * 60), L = (2 + k * 26) * rand(.4, 1.2), th = .6 + k * 2.6;
    const bright = Math.exp(-Math.pow((y - 760) / 150, 2));
    (R() < .3 + bright * .5 ? gl : gl2).push(`M${fi(x - L / 2)} ${fi(y)}h${fi(Math.max(1, L))}`);
  }
  wg.push(`<path d="${gl2.join('')}" stroke="#c9d6df" stroke-width="1.6" fill="none" opacity=".45" stroke-linecap="round"/>`);
  wg.push(`<path d="${gl.join('')}" stroke="#fbf5e6" stroke-width="2.4" fill="none" opacity=".75" stroke-linecap="round"/>`);
  // 玉所在处（热点「水里的石头」）：一圈静水涟漪，引擎会把玉贴在这里
  for (let k = 0; k < 3; k++) wg.push(`<ellipse cx="720" cy="${712 + k * 3}" rx="${84 + k * 20}" ry="${16 + k * 5}" fill="none" stroke="#dfe6ea" stroke-width="${1.6 - k * .4}" opacity="${f1(.38 - k * .1)}" stroke-dasharray="${40 + k * 10} ${14 + k * 6}"/>`);
  wg.push(`<ellipse cx="720" cy="712" rx="66" ry="12" fill="#0d2430" opacity=".35"/>`);
  b.push(`<g clip-path="url(#wc)">${wg.join('')}</g>`);
  // ── 岸：对岸看得见的土壁（暗）、近岸遮住水边的岸沿（亮边）──
  const HB = .035, faces = [], occl = [], rims = [[], [], [], []], foam = [[], [], []];
  for (const side of ['L', 'R']) {
    let run = [], vis = null;
    const flush = () => {
      if (run.length < 2) return;
      const pts = [...run.map(([X, Z]) => P(X, Z)), ...run.slice().reverse().map(([X, Z]) => P(X, Z, HB))];
      (vis ? faces : occl).push(poly(pts));
    };
    S.forEach((s, i) => {
      const E = s[side], nn = side === 'L' ? [-s.n[0], -s.n[1]] : s.n;   // 指向水里的法线
      const v = (-E[0]) * nn[0] + (-E[1]) * nn[1] > 0;
      if (vis !== null && v !== vis) { run.push(E); flush(); run = [run[run.length - 1]]; }
      vis = v; run.push(E);
    });
    flush();
    // 岸沿亮边 + 水边白沫，按远近分粗细
    for (let i = 0; i < S.length - 3; i += 3) {
      const seg = S.slice(i, i + 4).map(s => s[side]), Z = S[i].c[1];
      const bk = Z < 1.3 ? 0 : Z < 2.5 ? 1 : Z < 4.5 ? 2 : 3;
      rims[bk].push(smooth(seg.map(([X, Zz]) => P(X, Zz, HB))));
      if (bk < 3) foam[bk].push(smooth(seg.map(([X, Zz]) => P(X, Zz))));
    }
  }
  b.push(`<path d="${foam[0].join('')}" stroke="#dfe6ea" stroke-width="2.4" fill="none" opacity=".35" stroke-dasharray="30 12 8 14"/>`);
  b.push(`<path d="${foam[1].join('')}" stroke="#dfe6ea" stroke-width="1.6" fill="none" opacity=".4" stroke-dasharray="18 8 5 10"/>`);
  b.push(`<path d="${foam[2].join('')}" stroke="#dfe6ea" stroke-width="1" fill="none" opacity=".45" stroke-dasharray="10 6"/>`);
  b.push(`<path d="${faces.join('')}" fill="#0d131a"/>`);
  b.push(`<path d="${occl.join('')}" fill="url(#gr)"/>`);
  [2.6, 1.8, 1.2, .8].forEach((w, k) => b.push(`<path d="${rims[k].join('')}" stroke="#9fb3c4" stroke-width="${w}" fill="none" opacity="${[.45, .5, .55, .55][k]}" stroke-linecap="round"/>`));
  // ── 岸边卵石（近水处，受光顶面）──
  const pb = [], pbLit = [];
  for (let n = 0; n < 120; n++) {
    const i = (Math.pow(R(), .7) * (S.length - 4)) | 0, side = R() < .5 ? 'L' : 'R', s = S[i];
    const out = (side === 'L' ? 1 : -1) * rand(.03, .16);
    const X = s[side][0] + s.n[0] * out, Z = s[side][1] + s.n[1] * out, [x, y] = P(X, Z);
    if (Z < .9 || y > 940 || inWater(x, y)) continue;
    const w = rand(.015, .04) * F / Z, h = w * rand(.35, .55);
    pb.push(`M${f1(x - w / 2)} ${f1(y)}a${f1(w / 2)} ${f1(h)} 0 0 1 ${f1(w)} 0z`);
    pbLit.push(`M${f1(x - w * .42)} ${f1(y - h * .3)}a${f1(w * .4)} ${f1(h * .85)} 0 0 1 ${f1(w * .5)} ${f1(-h * .55)}`);
  }
  b.push(`<path d="${pb.join('')}" fill="#1a232d"/><path d="${pbLit.join('')}" stroke="#a9bccb" stroke-width="1" fill="none" opacity=".6"/>`);
  // ── 水里的石头（屏幕坐标：中心 x，水线 y，宽，高）──
  const wr = [[1080, 506, 14, 7, 61], [930, 520, 12, 6, 62], [872, 554, 22, 12, 63], [806, 600, 30, 16, 64], [880, 640, 26, 13, 65], [566, 684, 50, 26, 66], [478, 760, 56, 28, 67], [912, 770, 52, 26, 68], [835, 838, 140, 66, 69]];
  wr.sort((a, b) => a[1] - b[1]).forEach(([x, y, w, h, s]) => b.push(rock(x, y, w, h, s, { wet: true, light: x < 700 ? 1 : .75 })));
  // ── 岸上的石头 ──
  const lr = [[1010, 590, 64, 34, 71], [1060, 612, 40, 22, 72], [470, 610, 44, 22, 73], [1150, 540, 46, 24, 74], [610, 556, 28, 14, 75]];
  lr.sort((a, b) => a[1] - b[1]).forEach(([x, y, w, h, s]) => b.push(rock(x, y, w, h, s, { light: .9 })));
  // ── 芦苇丛（中景，左右岸）──
  b.push(reedClump(-1.05, 6.2, 9, .4, 81, { lean: -.1 }));
  b.push(reedClump(1.15, 6.4, 8, .38, 82, { lean: -.15 }));
  b.push(reedClump(1.0, 4.2, 9, .42, 83, { lean: -.18 }));
  b.push(reedClump(-.95, 3.0, 10, .48, 84, { lean: -.08, spread: .9 }));
  b.push(reedClump(.62, 2.25, 12, .55, 85, { lean: -.2, spread: 1.1 }));
  return svg(defs, b.join(''));
}

/* ════════════════ 5. 近景 near：脚下的岸、右下大石（在人物后面） ════════════════ */
function near() {
  R = rng(61);
  let defs = lg('ng', [[0, '#141b23'], [1, '#0b0f14']], 0, 760, 0, 960, true) + ROCK_DEFS;
  const b = [];
  // 左下：阿蘅脚下的岸沿（低矮、暗，身后安静）
  const lt = ridge([[-100, 790], [120, 786], [300, 792], [420, 800], [500, 830], [540, 880], [560, 980]], .2, 62, 3);
  b.push(`<path d="${smooth([...lt, [-100, 980]], true)}" fill="url(#ng)"/>`);
  b.push(`<path d="${smooth(lt.slice(0, -2))}" stroke="#9fb3c4" stroke-width="2.4" fill="none" opacity=".45"/>`);
  // 右下：近岸地面 + 大石
  const rt = ridge([[1700, 720], [1500, 728], [1300, 744], [1150, 770], [1070, 820], [1040, 980]], .2, 63, 3);
  b.push(`<path d="${smooth([...rt, [1700, 980]], true)}" fill="url(#ng)"/>`);
  b.push(`<path d="${smooth(rt.slice(1, -2))}" stroke="#9fb3c4" stroke-width="2.2" fill="none" opacity=".4"/>`);
  b.push(rock(1310, 800, 250, 120, 91, { light: .1 }));
  b.push(rock(1530, 772, 200, 96, 92, { light: 0 }));
  b.push(rock(1180, 826, 110, 52, 93, { light: .2 }));
  const tl = [];
  for (let i = 0; i < 40; i++) { const x = rand(1080, 1680), y = rand(790, 900); tl.push({ x, y, h: rand(16, 34), n: 5, seed: 300 + i }); }
  for (let i = 0; i < 30; i++) { const x = rand(-60, 500), y = rand(800, 900); tl.push({ x, y, h: rand(14, 28), n: 4, seed: 400 + i }); }
  const [d, lit] = tufts(tl);
  b.push(`<path d="${d}" stroke="#16211d" stroke-width="2" fill="none"/><path d="${lit}" stroke="#7d93a6" stroke-width="1" fill="none" opacity=".45"/>`);
  // 右侧近处一丛高芦苇（在热点框左下外侧）
  R = rng(64);
  const list = [];
  for (let i = 0; i < 9; i++) list.push({ x: rand(1090, 1160), by: rand(790, 820), H: rand(200, 300), lean: rand(-.22, -.08) });
  b.push(reeds(list.sort((a, b) => a.by - b.by), { tone: 1, s: 1.6, seed: 65 }));
  return svg(defs, b.join(''));
}

/* ════════════════ 6. 前景 fg（front，引擎虚化）：画框边缘的芦苇剪影 ════════════════ */
function fg() {
  R = rng(71);
  const b = [];
  const L = [];
  for (let i = 0; i < 9; i++) L.push({ x: rand(-70, 90), by: 960, H: rand(520, 820), lean: rand(.02, .16), w: 1.4 });
  const Rr = [];
  for (let i = 0; i < 8; i++) Rr.push({ x: rand(1585, 1690), by: 960, H: rand(500, 800), lean: rand(-.12, -.02), w: 1.4 });
  b.push(reeds(L, { dark: true, s: 2.6, seed: 72, tone: .6, leafDir: -1 }));
  b.push(reeds(Rr, { dark: true, s: 2.6, seed: 73, tone: .6, leafDir: 1 }));
  // 底边：大片虚化的草叶从画框外伸进来（避开 y<780 的人物与热点）
  const bl = [];
  const add = (x, tx, ty, w) => bl.push(blade([x, 990], [lerp(x, tx, .3), ty + 60], [tx, ty], w));
  add(-40, 260, 800, 38); add(30, 380, 850, 30); add(120, 520, 880, 26); add(-60, 160, 760, 30);
  add(1660, 1240, 830, 40); add(1600, 1120, 880, 30); add(1700, 1380, 790, 34); add(1500, 1020, 910, 24);
  b.push(`<path d="${bl.join('')}" fill="#080b0f"/>`);
  b.push(`<path d="M-40 990Q140 860 260 800M1660 990Q1380 880 1240 830M1700 990Q1500 850 1380 790" stroke="#4a5e70" stroke-width="2" fill="none" opacity=".4"/>`);
  // 左下、右下角的暗岸石剪影
  b.push(`<path d="M-80 980L-80 850Q-20 820 60 838Q120 860 150 920L170 980Z" fill="#06080b"/>`);
  b.push(`<path d="M1680 980L1680 820Q1610 800 1540 830Q1480 870 1460 980Z" fill="#06080b"/>`);
  b.push(`<path d="M-80 850Q-20 820 60 838M1680 820Q1610 800 1540 830" stroke="#4a5e70" stroke-width="2.5" fill="none" opacity=".45"/>`);
  return svg('', b.join(''));
}

const out = { sky: sky(), far: far(), mid: mid(), main: main(), near: near(), fg: fg() };
for (const [k, v] of Object.entries(out)) { writeFileSync(DIR + k + '.svg', v); console.log(k, (v.length / 1024).toFixed(1) + 'KB'); }
