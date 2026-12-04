// 铜匠铺分层场景生成器（输出到 assets/scenes/smithy/）
import { writeFileSync } from 'node:fs';
const OUT = process.env.HOME + '/Desktop/白泽图_demo/assets/scenes/smithy/';
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = (a, b) => a + (b - a) * rnd();
const f = v => Math.round(v * 10) / 10;
const pts = a => a.map(p => f(p[0]) + ' ' + f(p[1])).join(' ');
const svg = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="900" viewBox="0 0 1600 900"><defs>${defs}</defs>${body}</svg>\n`;
const write = (n, s) => { s = s.replace(/<filter /g, '<filter color-interpolation-filters="sRGB" '); writeFileSync(OUT + n + '.svg', s); console.log(n, (s.length / 1024).toFixed(1) + 'KB'); };

// 透视：灭点、后墙
const VX = 780, VY = 390, BL = 200, BR = 1420, BT = 110, BB = 570;
const at = (x, y, k) => [VX + (x - VX) * k, VY + (y - VY) * k];
// 炉子
const FX = 1478, FB = 690, FT = 205;
const frx = y => 112 + (y - 340) / (FB - 340) * 12;           // 炉身半径（下粗上细）
const ery = y => (y - VY) * 0.087;                             // 截面椭圆在透视下的半高

const lin = (id, x1, y1, x2, y2, stops, us) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${us ? ' gradientUnits="userSpaceOnUse"' : ''}>${stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] != null ? ` stop-opacity="${s[2]}"` : ''}/>`).join('')}</linearGradient>`;
const rad = (id, cx, cy, r, stops, extra = '') => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}" gradientUnits="userSpaceOnUse"${extra}>${stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] != null ? ` stop-opacity="${s[2]}"` : ''}/>`).join('')}</radialGradient>`;
const radB = (id, cx, cy, r, stops, extra = '') => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"${extra}>${stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] != null ? ` stop-opacity="${s[2]}"` : ''}/>`).join('')}</radialGradient>`;
const blurF = (id, s, pad = 30) => `<filter id="${id}" x="-${pad}%" y="-${pad}%" width="${100 + 2 * pad}%" height="${100 + 2 * pad}%"><feGaussianBlur stdDeviation="${s}"/></filter>`;

// 不规则块
function lump(cx, cy, rx, ry, n = 7, flat = true) {
  const a = [], o = R(0, 6.28);
  for (let i = 0; i < n; i++) {
    const t = o + i / n * 6.283 + R(-.25, .25), k = R(.78, 1.08);
    let y = cy + Math.sin(t) * ry * k;
    if (flat && y > cy + ry * .55) y = cy + ry * .55 + (y - cy - ry * .55) * .3;
    a.push([cx + Math.cos(t) * rx * k, y]);
  }
  return a;
}

/* ═════════════════ room：后墙、侧墙、地面、天花（唯一不透明层） ═════════════════ */
function room() {
  let d = '', b = '';
  d += lin('bwBase', 0, 0, 0, 1, [[0, '#1a100a'], [.5, '#22150d'], [1, '#1a100a']]);
  d += rad('bwLit', 1470, 230, 1150, [[0, '#e08440', .85], [.14, '#a8522a', .6], [.34, '#6a3018', .32], [.62, '#4a2414', .16], [1, '#2a1d16', 0]]);
  d += rad('bwCold', 205, 530, 300, [[0, '#3f7f68', .42], [.5, '#2e5a4e', .2], [1, '#2e5a4e', 0]]);
  d += lin('bwAO', 0, 520, 0, 572, [[0, '#0d0b0a', 0], [1, '#0d0b0a', .7]], 1);
  d += lin('bwTop', 0, 110, 0, 190, [[0, '#0d0b0a', .7], [1, '#0d0b0a', 0]], 1);
  d += lin('lwLit', 200, 0, -150, 0, [[0, '#7a4224', .32], [.6, '#4a2a1a', .14], [1, '#1a1414', 0]], 1);
  d += rad('lwCold', 200, 560, 320, [[0, '#4f8a6b', .4], [.5, '#2e5a4e', .2], [1, '#2e5a4e', 0]]);
  d += rad('rwLit', 1478, 180, 480, [[0, '#ff9a4a', .9], [.35, '#c0602a', .55], [1, '#5a2a14', 0]]);
  d += rad('ceLit', 1478, 130, 700, [[0, '#d0702e', .85], [.3, '#8a3a1a', .5], [.7, '#3a1e12', .2], [1, '#1a1414', 0]]);
  d += rad('flLit', 1545, 740, 1100, [[0, '#ffb060', .95], [.12, '#d06a2e', .7], [.3, '#7a3818', .35], [.55, '#3a1e12', .12], [1, '#2a1d16', 0]], ' gradientTransform="translate(1560 720) scale(1 .42) translate(-1560 -720)"');
  d += rad('flWide', 1478, 640, 1500, [[0, '#c0602a', .5], [.4, '#7a3818', .3], [.75, '#3a1e12', .12], [1, '#2a1d16', 0]], ' gradientTransform="translate(1478 640) scale(1 .3) translate(-1478 -640)"');
  d += rad('flCold', 210, 600, 330, [[0, '#3f7f68', .45], [1, '#2e5a4e', 0]], ' gradientTransform="translate(210 600) scale(1 .4) translate(-210 -600)"');
  d += lin('flDeep', 0, 570, 0, 640, [[0, '#0d0b0a', .65], [1, '#0d0b0a', 0]], 1);
  d += rad('soot', 1400, 150, 240, [[0, '#0d0b0a', .55], [1, '#0d0b0a', 0]], ' gradientTransform="translate(1430 150) scale(1 .8) translate(-1430 -150)"');
  // 夯土斑驳：低频噪声转透明度
  d += `<filter id="mott" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.02 0.06" numOctaves="4" seed="4"/><feColorMatrix values="0 0 0 0 0.05 0 0 0 0 0.035 0 0 0 0 0.025 1.9 0 0 0 -0.85"/></filter>`;
  d += `<filter id="speck" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.5 0.25" numOctaves="1" seed="9"/><feColorMatrix values="0 0 0 0 0.75 0 0 0 0 0.52 0 0 0 0 0.35 3 0 0 0 -1.9"/></filter>`;
  d += `<filter id="flmott" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.03 0.11" numOctaves="3" seed="2"/><feColorMatrix values="0 0 0 0 0.04 0 0 0 0 0.03 0 0 0 0 0.02 2 0 0 0 -0.9"/></filter>`;
  d += blurF('b2', 2) + blurF('b6', 6);
  const lw = [[BL, BT], [BL, BB], at(BL, BB, 1.6), at(BL, BT, 1.6)];
  const rw = [[BR, BT], [BR, BB], at(BR, BB, 1.6), at(BR, BT, 1.6)];
  d += `<clipPath id="cBW"><rect x="${BL}" y="${BT}" width="${BR - BL}" height="${BB - BT}"/></clipPath>`;
  d += `<clipPath id="cLW"><polygon points="${pts(lw)}"/></clipPath>`;
  d += `<clipPath id="cFL"><polygon points="${pts([[BL, BB], [BR, BB], at(BR, BB, 3.2), at(BL, BB, 3.2)])}"/></clipPath>`;

  // 天花
  b += `<rect x="-100" y="-80" width="1800" height="400" fill="#120d0b"/><rect x="-100" y="-80" width="1800" height="400" fill="url(#ceLit)"/>`;
  // 椽子：从后墙顶沿汇向灭点的反方向
  for (let x = BL + 30; x < BR; x += 64) {
    const a = [x, BT], c = at(x, BT, 1.65);
    const w0 = 3, w1 = 7;
    b += `<polygon points="${pts([[a[0] - w0, a[1]], [a[0] + w0, a[1]], [c[0] + w1, c[1]], [c[0] - w1, c[1]]])}" fill="#0d0b0a"/>`;
    b += `<line x1="${f(a[0] + w0 - .5)}" y1="${a[1]}" x2="${f(c[0] + w1 - 1)}" y2="${f(c[1])}" stroke="#b05a28" stroke-width="1.3" stroke-opacity="${f(.18 + .5 * Math.max(0, (x - 600) / 820))}"/>`;
  }
  // 檩条（平行于后墙）
  for (const k of [1.08, 1.42]) {
    const l = at(BL, BT, k), r = at(BR, BT, k), h = 9 * k;
    b += `<rect x="${f(l[0])}" y="${f(l[1] - h)}" width="${f(r[0] - l[0])}" height="${f(h)}" fill="#100b09"/><rect x="${f(l[0])}" y="${f(l[1])}" width="${f(r[0] - l[0])}" height="${f(2.5 * k)}" fill="url(#bmLit)"/>`;
  }
  d += lin('bmLit', -100, 0, 1700, 0, [[0, '#2a1a12'], [.55, '#5a2a14'], [.85, '#c0602a'], [1, '#e07a3a']], 1);
  // 大梁 k=1.25
  {
    const l = at(BL - 300, BT, 1.25), r = at(BR + 300, BT, 1.25);
    b += `<rect x="-100" y="${f(l[1] - 22)}" width="1800" height="40" fill="#140e0b"/>`;
    b += `<polygon points="-100 ${f(l[1] + 18)} 1700 ${f(l[1] + 18)} 1700 ${f(l[1] + 30)} -100 ${f(l[1] + 27)}" fill="url(#bmLit)"/>`;
    b += `<line x1="-100" y1="${f(l[1] + 18)}" x2="1700" y2="${f(l[1] + 18)}" stroke="#ffb35c" stroke-opacity=".25" stroke-width="1"/>`;
    for (let x = 0; x < 1600; x += R(40, 90)) b += `<line x1="${f(x)}" y1="${f(l[1] - 18 + R(0, 10))}" x2="${f(x + R(60, 140))}" y2="${f(l[1] - 14 + R(0, 26))}" stroke="#2a1d16" stroke-width="1" stroke-opacity=".6"/>`;
  }

  // 后墙
  b += `<rect x="${BL}" y="${BT}" width="${BR - BL}" height="${BB - BT}" fill="url(#bwBase)"/>`;
  b += `<rect x="${BL}" y="${BT}" width="${BR - BL}" height="${BB - BT}" fill="url(#bwLit)"/>`;
  b += `<g clip-path="url(#cBW)"><rect x="${BL}" y="${BT}" width="${BR - BL}" height="${BB - BT}" filter="url(#mott)" opacity=".55"/><rect x="${BL}" y="${BT}" width="${BR - BL}" height="${BB - BT}" filter="url(#speck)" opacity=".22"/>`;
  // 夯土层：每层上沿一道亮唇、下沿一道暗缝，越靠右越亮
  let y = BT + 26;
  let band = 0;
  d += lin('course', 0, 0, 0, 1, [[0, '#ffb070', .1], [.18, '#ffb070', .03], [.6, '#000', 0], [.88, '#000', .2], [1, '#000', .42]]);
  while (y < BB - 8) {
    const h = R(36, 54);
    // 每一版夯土微微鼓出：上沿受光、下沿收进阴影；边缘不齐
    let top = `M${BL} ${f(y)}`, bot = '';
    for (let x = BL; x <= BR; x += 50) top += `L${x} ${f(y + R(-2, 2))}`;
    for (let x = BR; x >= BL; x -= 50) bot += `L${x} ${f(y + h + R(-2, 2))}`;
    b += `<path d="${top}${bot}Z" fill="url(#course)"/>`;
    b += `<rect x="${BL}" y="${f(y)}" width="${BR - BL}" height="${f(h)}" fill="${band % 2 ? '#000' : '#b9825a'}" opacity="${band % 2 ? .06 : .02}"/>`;
    // 剥落的坑和夯窝
    for (let i = 0; i < 9; i++) { const x = R(BL, BR), yy = y + R(10, h - 8); b += `<path d="M${f(x)} ${f(yy)} q${f(R(4, 10))} ${f(R(-3, -1))} ${f(R(10, 22))} 0 q${f(R(-6, -2))} ${f(R(2, 5))} ${f(R(-14, -8))} 0Z" fill="#000" opacity=".28"/><path d="M${f(x)} ${f(yy)} q5 2 12 0" stroke="#d08a50" stroke-width=".8" fill="none" opacity="${x > 900 ? .35 : .1}"/>`; }
    for (let i = 0; i < 14; i++) b += `<circle cx="${f(R(BL, BR))}" cy="${f(y + R(4, h - 4))}" r="${f(R(.8, 2))}" fill="#b9825a" opacity=".18"/>`;
    y += h; band++;
  }
  // 裂缝
  for (const c of [[480, 150], [760, 300], [1010, 420], [620, 470], [1230, 250]]) {
    let p = `M${c[0]} ${c[1]}`, x = c[0], yy = c[1];
    for (let i = 0; i < 6; i++) { x += R(-9, 9); yy += R(8, 16); p += `L${f(x)} ${f(yy)}`; }
    b += `<path d="${p}" fill="none" stroke="#0d0b0a" stroke-width="1.2" stroke-opacity=".6"/>`;
  }
  for (let i = 0; i < 22; i++) { const x = R(BL + 20, BR - 20), y0 = R(BT, 300); b += `<path d="M${f(x)} ${f(y0)} q${f(R(-4, 4))} ${f(R(60, 160))} ${f(R(-3, 3))} ${f(R(120, 240))}" stroke="#000" stroke-width="${f(R(6, 18))}" stroke-opacity=".07" fill="none" stroke-linecap="round"/>`; }
  b += `<ellipse cx="1430" cy="170" rx="260" ry="210" fill="url(#soot)"/>`;
  b += `</g>`;
  d += lin('lipLit', BL, 0, BR, 0, [[0, '#b9825a', .05], [.6, '#d08a50', .14], [1, '#ffb35c', .32]], 1);
  b += `<rect x="${BL}" y="${BT}" width="${BR - BL}" height="${BB - BT}" fill="url(#bwCold)"/>`;
  b += `<rect x="${BL}" y="${BT}" width="${BR - BL}" height="80" fill="url(#bwTop)"/>`;
  b += `<rect x="${BL}" y="520" width="${BR - BL}" height="52" fill="url(#bwAO)"/>`;

  // 左墙（面向炉火，稍亮；墙角一带偏冷绿）
  b += `<polygon points="${pts(lw)}" fill="#1d1814"/><polygon points="${pts(lw)}" fill="url(#lwLit)"/><polygon points="${pts(lw)}" fill="url(#lwCold)"/>`;
  b += `<g clip-path="url(#cLW)"><rect x="-160" y="-80" width="370" height="780" filter="url(#mott)" opacity=".5"/>`;
  for (let yy = BT + 40; yy < BB; yy += R(44, 64)) {
    const e = at(BL, yy, 1.6);
    b += `<line x1="${BL}" y1="${yy}" x2="${f(e[0])}" y2="${f(e[1])}" stroke="#0d0b0a" stroke-opacity=".3" stroke-width="1.4"/><line x1="${BL}" y1="${yy + 2.4}" x2="${f(e[0])}" y2="${f(e[1] + 3.6)}" stroke="#b9825a" stroke-opacity=".1" stroke-width="1.4"/>`;
  }
  b += `</g>`;
  // 墙角阴角（AO）
  d += lin('cornAO', 170, 0, 230, 0, [[0, '#0d0b0a', 0], [.5, '#0d0b0a', .55], [1, '#0d0b0a', 0]], 1);
  b += `<rect x="176" y="${BT}" width="48" height="${BB - BT}" fill="url(#cornAO)"/>`;
  b += `<line x1="${BL}" y1="${BT}" x2="${BL}" y2="${BB}" stroke="#0d0b0a" stroke-width="2" stroke-opacity=".8"/>`;
  b += `<line x1="${BL + 1.5}" y1="${BT}" x2="${BL + 1.5}" y2="${BB}" stroke="#8a5a3b" stroke-width="1" stroke-opacity=".25"/>`;

  // 右墙（离炉口最近，烧得通红）
  b += `<polygon points="${pts(rw)}" fill="#2a1a12"/><polygon points="${pts(rw)}" fill="url(#rwLit)"/>`;
  // 右后角立柱
  d += lin('post', 1406, 0, 1438, 0, [[0, '#1a110c'], [.6, '#4a2414'], [1, '#a04a20']], 1);
  b += `<rect x="1404" y="${BT - 10}" width="34" height="${BB - BT + 14}" fill="url(#post)"/><line x1="1437" y1="${BT}" x2="1437" y2="${BB}" stroke="#ffb35c" stroke-opacity=".5" stroke-width="1.2"/>`;

  // 地面
  const fl = [[BL, BB], [BR, BB], at(BR, BB, 3.2), at(BL, BB, 3.2)];
  b += `<polygon points="${pts(fl)}" fill="#140d08"/><polygon points="${pts(fl)}" fill="url(#flWide)"/><polygon points="${pts(fl)}" fill="url(#flLit)"/><polygon points="${pts(fl)}" fill="url(#flCold)"/>`;
  b += `<g clip-path="url(#cFL)"><rect x="-100" y="560" width="1800" height="400" filter="url(#flmott)" opacity=".45"/><rect x="-100" y="560" width="1800" height="400" filter="url(#speck)" opacity=".18"/>`;
  // 地面上踩出来的纵向车辙/拖痕，汇向灭点
  for (const x0 of [330, 520, 700, 880, 1060]) {
    const a = at(x0, BB, 1.02), c = at(x0, BB, R(1.6, 2.6));
    b += `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(c[0])}" y2="${f(c[1])}" stroke="#0d0b0a" stroke-opacity=".25" stroke-width="${f(R(1.5, 3))}"/>`;
  }
  // 横向的夯土地面接缝
  for (const k of [1.12, 1.3, 1.55, 1.9, 2.4]) {
    const l = at(BL - 600, BB, k), r = at(BR + 400, BB, k);
    b += `<line x1="${f(l[0])}" y1="${f(l[1])}" x2="${f(r[0])}" y2="${f(r[1])}" stroke="#0d0b0a" stroke-opacity=".18" stroke-width="${f(k)}"/>`;
  }
  b += `<rect x="-100" y="${BB}" width="1800" height="70" fill="url(#flDeep)"/>`;
  b += `</g>`;
  // 墙脚线
  b += `<line x1="${BL}" y1="${BB}" x2="${BR}" y2="${BB}" stroke="#0d0b0a" stroke-width="2.5"/>`;
  const lb = at(BL, BB, 1.6), rb = at(BR, BB, 1.6);
  b += `<line x1="${BL}" y1="${BB}" x2="${f(lb[0])}" y2="${f(lb[1])}" stroke="#0d0b0a" stroke-width="2.5"/><line x1="${BR}" y1="${BB}" x2="${f(rb[0])}" y2="${f(rb[1])}" stroke="#0d0b0a" stroke-width="2.5"/>`;
  write('room', svg(d, b));
}

/* ═════════════════ mid：后墙上的工具架、架子、炭筐 ═════════════════ */
function mid() {
  let d = '', b = '';
  d += `<filter id="cast" x="-40%" y="-20%" width="180%" height="140%"><feColorMatrix values="0 0 0 0 0.03 0 0 0 0 0.02 0 0 0 0 0.015 0 0 0 .85 0"/><feGaussianBlur stdDeviation="4.5"/></filter>`;
  d += lin('wood', 0, 0, 1, 0, [[0, '#0e0806'], [.5, '#24140c'], [.72, '#6a3418'], [.9, '#c8682c'], [1, '#ffb060']]);
  d += lin('brz', 0, 0, 1, 0, [[0, '#120905'], [.42, '#2e1a0c'], [.62, '#6a3a18'], [.8, '#c87a38'], [.9, '#ffd890'], [1, '#a85a2a']]);
  d += lin('brzSide', 0, 0, 1, 0, [[0, '#e0883c'], [1, '#ffcf80']]);
  d += lin('plank', 0, 0, 0, 1, [[0, '#e08440'], [.22, '#5a2c14'], [1, '#140a06']]);
  d += lin('clay', 0, 0, 1, 0, [[0, '#0e0806'], [.45, '#24140c'], [.68, '#6a3418'], [.88, '#d0743a'], [1, '#ffb060']]);
  // 器物（挂点在 0,0）
  const hammer = (big) => {
    const L = big ? 150 : 120, W = big ? 30 : 22, H = big ? 40 : 30;
    return `<path d="M-6 0 Q0 -9 6 0 L4 10 L-4 10Z" fill="none" stroke="#3a2a1e" stroke-width="2"/>` +
      `<rect x="-4.5" y="8" width="9" height="${L}" rx="3" fill="url(#wood)"/>` +
      `<rect x="${-W}" y="${L + 2}" width="${2 * W}" height="${H}" rx="3" fill="url(#brz)"/>` +
      `<polygon points="${W} ${L + 2} ${W + 9} ${L + 6} ${W + 9} ${L + H + 3} ${W} ${L + H + 2}" fill="url(#brzSide)"/>` +
      `<rect x="${-W}" y="${L + 2}" width="${2 * W}" height="4" fill="#ffd98a" opacity=".35"/>` +
      `<line x1="${W - 7}" y1="${L + 6}" x2="${W - 7}" y2="${L + H - 3}" stroke="#fff0c8" stroke-width="2" opacity=".75"/>` +
      `<rect x="-7" y="${L - 6}" width="14" height="10" rx="2" fill="url(#brz)"/>` +
      `<circle cx="${-W + 9}" cy="${L + H - 7}" r="3" fill="#5fa08a" opacity=".55"/><circle cx="${-W + 15}" cy="${L + 12}" r="2" fill="#5fa08a" opacity=".45"/>` +
      `<path d="M${-W} ${L + 2} V${L + H + 2} H${W}" fill="none" stroke="#1a0d08" stroke-width="1" opacity=".8"/>`;
  };
  const tongs = (L) =>
    `<circle cx="0" cy="4" r="5" fill="none" stroke="#3a2a1e" stroke-width="2"/>` +
    `<path d="M-3 8 L-9 ${L * .35} L4 ${L * .8} Q9 ${L * .9} 2 ${L}" fill="none" stroke="#2a170c" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M3 8 L9 ${L * .35} L-4 ${L * .8} Q-9 ${L * .9} -2 ${L}" fill="none" stroke="#4a2a16" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M5 9 L11 ${L * .35} L-2 ${L * .8}" fill="none" stroke="#ffc070" stroke-width="1.3" opacity=".8"/>` +
    `<path d="M-1 9 L-7 ${L * .35} L6 ${L * .8} Q11 ${L * .9} 4 ${L}" fill="none" stroke="#d08a50" stroke-width="1" opacity=".6"/>` +
    `<circle cx="0" cy="${L * .58}" r="4" fill="#8a5a3b" stroke="#ffcf88" stroke-width=".8"/>`;
  const ladle = () =>
    `<circle cx="0" cy="4" r="5" fill="none" stroke="#3a2a1e" stroke-width="2"/>` +
    `<line x1="0" y1="9" x2="0" y2="150" stroke="#3a2214" stroke-width="5" stroke-linecap="round"/><line x1="1.8" y1="10" x2="1.8" y2="148" stroke="#d08a50" stroke-width="1.2" opacity=".7"/>` +
    `<path d="M-26 150 Q-26 182 0 184 Q26 182 26 150 Z" fill="url(#brz)"/><ellipse cx="0" cy="150" rx="26" ry="5" fill="#1a0d08"/><path d="M8 147 Q22 148 25 151" fill="none" stroke="#ffd98a" stroke-width="1.5"/>` +
    `<path d="M16 156 Q20 168 14 176" fill="none" stroke="#fff0c8" stroke-width="1.6" opacity=".7"/>`;
  d += `<g id="hamA">${hammer(true)}</g><g id="hamB">${hammer(false)}</g><g id="tgA">${tongs(230)}</g><g id="tgB">${tongs(190)}</g><g id="ldl">${ladle()}</g>`;
  const tools = [['hamA', 430], ['tgA', 545], ['hamB', 655], ['tgB', 760], ['ldl', 875]];
  const RY = 206;
  // 投影：光从右上来，影子往左下偏
  for (const [id, x] of tools) b += `<use href="#${id}" transform="translate(${x - 18} ${RY + 6}) skewX(-24) scale(1 1.03)" filter="url(#cast)"/>`;
  tools.forEach(([, x], i) => { const k = f(.42 + i * .14); d += `<filter id="dk${i}"><feComponentTransfer><feFuncR type="linear" slope="${k}"/><feFuncG type="linear" slope="${f(k * .92)}"/><feFuncB type="linear" slope="${f(k * .85)}"/></feComponentTransfer></filter>`; });
  // 挂杆
  b += `<rect x="360" y="${RY + 6}" width="620" height="14" fill="#0d0b0a" opacity=".45" filter="url(#cast)"/>`;
  b += `<rect x="370" y="${RY - 8}" width="620" height="14" rx="3" fill="url(#plank)"/><line x1="370" y1="${RY - 8}" x2="990" y2="${RY - 8}" stroke="url(#railLit)" stroke-width="1.5"/>`;
  d += lin('railLit', 370, 0, 990, 0, [[0, '#b9825a', .2], [1, '#ffd98a', .8]], 1);
  for (const [, x] of tools) b += `<rect x="${x - 3}" y="${RY - 12}" width="6" height="10" fill="#2a1a10"/><rect x="${x + 1}" y="${RY - 12}" width="2" height="10" fill="#c9864a"/>`;
  tools.forEach(([id, x], i) => { b += `<use href="#${id}" x="${x}" y="${RY}" filter="url(#dk${i})"/>`; });

  // 右边的木架（人物头顶以上）：坩埚、陶范
  const SY = 300, SX0 = 960, SX1 = 1170;
  b += `<rect x="${SX0 - 25}" y="${SY + 10}" width="${SX1 - SX0}" height="14" fill="#0d0b0a" opacity=".55" filter="url(#cast)"/>`;
  b += `<polygon points="${SX0} ${SY} ${SX1} ${SY} ${SX1 + 8} ${SY - 6} ${SX0 + 6} ${SY - 6}" fill="#c07a44" opacity=".8"/>`;
  b += `<rect x="${SX0}" y="${SY}" width="${SX1 - SX0}" height="10" fill="url(#plank)"/>`;
  for (const x of [SX0 + 20, SX1 - 26]) b += `<path d="M${x} ${SY + 10} L${x} ${SY + 40} L${x + 6} ${SY + 40} L${x + 6} ${SY + 10}Z" fill="#2a1a10"/><path d="M${x + 6} ${SY + 10} V${SY + 40}" stroke="#a8683c" stroke-width="1"/>`;
  const cru = (x, s) => {
    const h = 34 * s, w = 18 * s;
    return `<use href="#cruS" transform="translate(${x - 22} ${SY + 2}) scale(${s})" filter="url(#cast)"/>` +
      `<path d="M${x - w} ${SY - h} L${x - w * .6} ${SY} L${x + w * .6} ${SY} L${x + w} ${SY - h}Z" fill="url(#clay)"/>` +
      `<ellipse cx="${x}" cy="${SY - h}" rx="${w}" ry="${4 * s}" fill="#1a0d08" stroke="#e0a060" stroke-width="1"/>` +
      `<path d="M${x + w - 3} ${SY - h + 4} L${x + w * .6 - 1} ${SY - 3}" stroke="#ffcf88" stroke-width="1.4" opacity=".7"/>` +
      `<path d="M${x - w * .8} ${SY - h + 8} Q${x} ${SY - h + 12} ${x + w * .8} ${SY - h + 8}" stroke="#5fa08a" stroke-width="1.5" fill="none" opacity=".5"/>`;
  };
  d += `<path id="cruS" d="M0 -34 L7 0 L29 0 L36 -34Z"/>`;
  b += cru(995, 1) + cru(1040, .8);
  // 陶范：两半合起来的块，带浇口
  b += `<rect x="1060" y="${SY - 34}" width="60" height="34" fill="#0d0b0a" opacity=".6" filter="url(#cast)"/>`;
  b += `<rect x="1084" y="${SY - 36}" width="64" height="36" rx="4" fill="url(#clay)"/><polygon points="1148 ${SY - 36} 1158 ${SY - 41} 1158 ${SY - 4} 1148 ${SY}" fill="#d08a50"/><polygon points="1084 ${SY - 36} 1094 ${SY - 41} 1158 ${SY - 41} 1148 ${SY - 36}" fill="#e0a060"/>`;
  b += `<line x1="1116" y1="${SY - 36}" x2="1116" y2="${SY}" stroke="#1a0d08" stroke-width="1.5"/><ellipse cx="1121" cy="${SY - 39}" rx="5" ry="1.8" fill="#1a0d08"/>`;
  b += `<rect x="1090" y="${SY - 62}" width="50" height="24" rx="3" fill="url(#clay)"/><polygon points="1140 ${SY - 62} 1148 ${SY - 66} 1148 ${SY - 42} 1140 ${SY - 38}" fill="#d08a50"/>`;

  // 炭筐（靠后墙放在地上）
  const KX = 1030, KY = 588;
  d += lin('weave', 0, 0, 1, 0, [[0, '#0c0705'], [.5, '#22140a'], [.75, '#5a3418'], [.92, '#c07a3a'], [1, '#ffb060']]);
  b += `<polygon points="${KX + 56} ${KY + 2} ${KX - 56} ${KY + 4} ${KX - 190} ${KY - 8} ${KX - 150} ${KY - 30} ${KX - 60} ${KY - 14}" fill="#0d0b0a" opacity=".7" filter="url(#cast)"/>`;
  b += `<path d="M${KX - 62} ${KY - 62} L${KX - 54} ${KY} Q${KX} ${KY + 9} ${KX + 54} ${KY} L${KX + 62} ${KY - 62}Z" fill="url(#weave)"/>`;
  for (let i = 0; i < 6; i++) { const yy = KY - 56 + i * 10; b += `<path d="M${KX - 61 + i * 1.3} ${yy} Q${KX} ${yy + 9} ${KX + 61 - i * 1.3} ${yy}" fill="none" stroke="#0d0b0a" stroke-opacity=".5" stroke-width="1.2"/>`; }
  for (let x = KX - 50; x <= KX + 50; x += 14) b += `<line x1="${x}" y1="${KY - 58}" x2="${f(x * .92 + KX * .08)}" y2="${KY + 4}" stroke="#0d0b0a" stroke-opacity=".35" stroke-width="1"/>`;
  let coal = '';
  for (let i = 0; i < 26; i++) { const x = KX + R(-56, 56), yy = KY - 64 - R(0, 18) * (1 - Math.abs(x - KX) / 60); coal += `<polygon points="${pts(lump(x, yy, R(6, 11), R(4, 7), 6, false))}" fill="${rnd() < .5 ? '#0d0b0a' : '#1a1414'}"/>`; }
  b += coal + `<ellipse cx="${KX}" cy="${KY - 62}" rx="62" ry="7" fill="none" stroke="#c9864a" stroke-width="2"/><path d="M${KX + 20} ${KY - 70} l4 -3 M${KX + 38} ${KY - 66} l3 -2" stroke="#ffcf88" stroke-width="1.5"/>`;
  b += `<path d="M${KX + 61} ${KY - 60} L${KX + 54} ${KY - 2}" stroke="#ffb35c" stroke-width="1.5" opacity=".6"/>`;
  write('mid', svg(d, b));
}

/* ═════════════════ main：炉子、铜块孔雀石、墙角污渍、水瓮（行动层） ═════════════════ */
function main() {
  let d = '', b = '';
  d += blurF('b1', 1.2) + blurF('b3', 3) + blurF('b6', 6, 60) + blurF('b12', 12, 80);
  d += `<filter id="hot" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  // ——— 墙角的污渍 rect [80,360,260,260]：从两面墙交接的阴角渗出，顺两面墙往下淌，在墙脚积成一滩 ———
  d += `<filter id="rag" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="7"/><feDisplacementMap in="SourceGraphic" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter>`;
  d += `<filter id="ragS" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="7" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".6"/></filter>`;
  d += lin('stB', 0, 360, 0, 600, [[0, '#1f3a32', .55], [.4, '#1a342c', .85], [1, '#10221c', .95]], 1);
  d += lin('stL', 0, 360, 0, 600, [[0, '#2e5a4e', .1], [.3, '#2e5a4e', .65], [1, '#1f3a32', .9]], 1);
  d += radB('pud', .5, .45, .6, [[0, '#0c1714', .95], [.7, '#16302a', .9], [1, '#2e5a4e', .5]]);
  // 一团团洇开的湿斑：后墙这面正对镜头，斑块宽；左墙那面是斜着的，斑块被透视压窄、并顺着左墙墙脚线往外淌
  const blobs = [[201, 372, 7, 14], [204, 404, 16, 22], [198, 446, 22, 30], [214, 488, 38, 34], [196, 520, 30, 36], [236, 540, 56, 30], [168, 548, 30, 34], [286, 556, 46, 18], [140, 574, 26, 22], [118, 590, 18, 12], [262, 504, 22, 20], [178, 470, 14, 26]];
  const blobPath = (g) => blobs.map(([x, y, rx, ry]) => { const k = x < 200 ? .7 : 1; return `<ellipse cx="${x}" cy="${y}" rx="${f(rx * k + g)}" ry="${f(ry + g)}"/>`; }).join('');
  d += `<clipPath id="stWall"><polygon points="${pts([[-160, 300], [BR, 300], [BR, BB], [BL, BB], at(BL, BB, 1.6)])}"/></clipPath>`;
  b += `<g clip-path="url(#stWall)"><g filter="url(#rag)">`;
  b += `<g fill="#5fa08a" opacity=".1">${blobPath(14)}</g><g fill="#4f8a6b" opacity=".38">${blobPath(5)}</g>`;
  b += `<g fill="url(#stB)">${blobPath(0)}</g><g fill="#0c1a16" opacity=".55">${blobs.slice(1, 7).map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y + ry * .25}" rx="${f(rx * .45)}" ry="${f(ry * .6)}"/>`).join('')}</g>`;
  b += `</g></g>`;
  // 左墙那面整体略亮一档（它朝着炉火），让两面墙在污渍里也能分开
  d += `<clipPath id="stLW"><polygon points="${pts([[BL, 300], [BL, BB], at(BL, BB, 1.6), [-160, 300]])}"/></clipPath>`;
  b += `<g clip-path="url(#stLW)"><rect x="-160" y="300" width="360" height="320" fill="#5fa08a" opacity=".1"/></g>`;
  const drips = [[206, 410, 556], [228, 470, 566], [262, 516, 568], [190, 430, 562], [160, 520, 586], [244, 492, 520]];
  let dr = '';
  for (const [x, y0, y1] of drips) {
    const w = f(R(2, 3.6));
    dr += `<path d="M${x} ${y0} C${x + 1} ${(y0 + y1) / 2} ${x - 1} ${y1 - 20} ${x} ${y1}" stroke="#0c1a16" stroke-width="${w}" fill="none" stroke-linecap="round" opacity=".85"/><circle cx="${x}" cy="${y1}" r="${f(w * .9)}" fill="#0c1a16"/>`;
    dr += `<path d="M${f(x + w * .4)} ${y0 + 8} C${x + 2} ${(y0 + y1) / 2} ${x} ${y1 - 26} ${f(x + w * .3)} ${y1 - 10}" stroke="#9ad8b8" stroke-width=".8" fill="none" opacity="${x < 200 ? .3 : .5}"/>`;
  }
  b += `<g filter="url(#ragS)">${dr}</g>`;
  // 阴角线重新压一道，保证一眼看出是两面墙的交接
  b += `<line x1="200" y1="350" x2="200" y2="571" stroke="#050807" stroke-width="2.4" opacity=".75"/><line x1="201.6" y1="380" x2="201.6" y2="568" stroke="#5fa08a" stroke-width=".8" opacity=".4"/>`;
  // 源头的裂缝
  b += `<path d="M200 338 L203 350 L198 362 L202 374 L199 388" stroke="#050807" stroke-width="3.2" fill="none"/><path d="M202 352 L196 364" stroke="#9ad8b8" stroke-width=".9" opacity=".55"/>`;
  // 结晶颗粒
  for (let i = 0; i < 18; i++) { const x = R(140, 310), y = R(440, 566); b += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(R(.7, 1.8))}" fill="#8fcfae" opacity="${f(R(.25, .55))}"/>`; }
  // 半个手掌印（后墙上，污渍边上）
  b += `<g transform="translate(290 458) rotate(12)" filter="url(#ragS)"><g fill="#0f201b" opacity=".85"><path d="M0 0 C8 -2 18 2 20 14 C22 26 16 36 4 38 C-4 38 -6 30 -6 22Z"/><path d="M4 -2 C4 -14 6 -24 9 -30 C11 -32 13 -30 12 -26 L11 -2Z"/><path d="M12 0 C14 -12 17 -22 21 -27 C23 -28 24 -26 23 -22 L18 2Z"/><path d="M17 6 C21 -2 26 -10 30 -13 C32 -13 32 -11 31 -9 L21 12Z"/></g>`;
  b += `<g fill="none" stroke="#7fbfa0" stroke-width=".8" opacity=".5"><path d="M20 14 C22 26 16 36 4 38"/><path d="M12 -26 L11 -2"/><path d="M23 -22 L18 2"/></g></g>`;
  // 地上的一滩：沿两条墙脚线流出来，压扁成透视，水面映着远处炉火
  b += `<g filter="url(#ragS)"><path d="M92 606 C112 592 150 580 200 572 C240 572 300 574 338 576 C356 584 342 598 312 604 C282 612 240 606 214 613 C180 620 130 622 100 616 C88 614 86 610 92 606Z" fill="#2e5a4e" opacity=".5" transform="translate(-4 2) scale(1.02)"/><path d="M92 606 C112 592 150 580 200 572 C240 572 300 574 338 576 C356 584 342 598 312 604 C282 612 240 606 214 613 C180 620 130 622 100 616 C88 614 86 610 92 606Z" fill="url(#pud)"/></g>`;
  b += `<path d="M232 589 C256 586 284 586 306 589" stroke="#ffb35c" stroke-width="2.2" fill="none" opacity=".5" filter="url(#b1)"/><path d="M250 588 L284 587" stroke="#ffd98a" stroke-width="1" opacity=".85"/>`;
  b += `<path d="M140 603 C152 600 166 600 176 602" stroke="#a9e0c4" stroke-width="1.2" fill="none" opacity=".45"/>`;

  // ——— 地面投影（先画，被物件压住） ———
  d += lin('shL', 1, 0, 0, 0, [[0, '#050302', .9], [.5, '#050302', .55], [1, '#050302', 0]]);
  b += `<polygon points="300 648 735 648 720 630 520 610 330 602 60 612 70 640" fill="url(#shL)" filter="url(#b3)"/>`;
  b += `<polygon points="802 620 902 620 892 600 740 586 560 584 590 612" fill="url(#shL)" filter="url(#b3)"/>`;
  // 炉子挡住炉门光，往左背后投下大片暗（人物背后）
  b += `<polygon points="1340 700 1470 690 1290 630 1110 610 1050 640 1170 690" fill="#0d0b0a" opacity=".55" filter="url(#b12)"/>`;

  // ——— 水瓮（淬火用） ———
  d += lin('jar', 0, 0, 1, 0, [[0, '#080504'], [.48, '#1a0e08'], [.68, '#4a2410'], [.85, '#a8522a'], [.94, '#f09a50'], [1, '#6a3018']]);
  b += `<ellipse cx="850" cy="620" rx="56" ry="9" fill="#0d0b0a" opacity=".8" filter="url(#b3)"/>`;
  b += `<path d="M818 520 C800 540 792 560 798 586 C802 604 818 618 850 619 C882 618 898 604 902 586 C908 560 900 540 882 520Z" fill="url(#jar)"/>`;
  b += `<path d="M900 548 C906 566 904 590 894 606" stroke="#ffb35c" stroke-width="1.6" fill="none" opacity=".75"/><path d="M886 540 C894 556 896 574 892 590" stroke="#ffe2a8" stroke-width="1.2" fill="none" opacity=".45"/>`;
  b += `<path d="M806 560 C830 566 872 566 898 558" stroke="#0d0b0a" stroke-width="1.2" fill="none" opacity=".5"/><path d="M800 580 C830 588 872 588 902 578" stroke="#0d0b0a" stroke-width="1.2" fill="none" opacity=".5"/>`;
  b += `<ellipse cx="850" cy="520" rx="36" ry="7" fill="#3a2414" stroke="#d08a50" stroke-width="2"/><ellipse cx="850" cy="521" rx="30" ry="5" fill="#0a0d0c"/><path d="M856 520 Q866 519 874 521" stroke="#ffb35c" stroke-width="1.5" opacity=".8"/>`;

  // ——— 地上的铜块和孔雀石 rect [300,560,430,90] ———
  d += lin('cu', 0, 1, 1, 0, [[0, '#140805'], [.45, '#3e1c0c'], [.68, '#7a3a18'], [.84, '#c8723a'], [.94, '#f2a65a'], [1, '#ffd890']]);
  d += radB('mal', .2, .9, .11, [[0, '#0f2a20'], [.2, '#1f4a3a'], [.42, '#2f6f5a'], [.55, '#4f8a6b'], [.62, '#86c8a6'], [.7, '#2f6f5a'], [.86, '#173a2e'], [1, '#0f2a20']], ' spreadMethod="repeat"');
  d += lin('malSh', 0, 1, 1, 0, [[0, '#050403', .85], [.5, '#0d0b0a', .45], [.82, '#0d0b0a', 0], [1, '#ffb35c', .3]]);
  d += lin('bask', 0, 0, 1, 0, [[0, '#0a0604'], [.5, '#1e120a'], [.78, '#4a2c14'], [.94, '#a06a34'], [1, '#d09050']]);
  let pile = '', uid = 0;
  const cuLump = (a) => {
    const top = a.reduce((m, p) => (p[0] - p[1] > m[0] - m[1] ? p : m));
    return `<polygon points="${pts(a)}" fill="url(#cu)" stroke="#1a0d08" stroke-width=".8" stroke-opacity=".8"/>` +
      `<path d="M${f(top[0] - 7)} ${f(top[1] + 2)} Q${f(top[0] - 1)} ${f(top[1] + 1)} ${f(top[0] + 1)} ${f(top[1] + 6)}" stroke="#fff0c8" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".9"/>`;
  };
  const malLump = (a) => {
    const id = 'm' + uid++;
    d += `<polygon id="${id}" points="${pts(a)}"/>`;
    const top = a.reduce((m, p) => (p[0] - p[1] > m[0] - m[1] ? p : m));
    return `<use href="#${id}" fill="url(#mal)"/><use href="#${id}" fill="url(#malSh)" stroke="#0d1a14" stroke-width=".8"/>` +
      `<path d="M${f(top[0] - 6)} ${f(top[1] + 2)} L${f(top[0])} ${f(top[1] + 4)}" stroke="#d8ffe8" stroke-width="1.2" opacity=".7"/>`;
  };
  // 筐里的孔雀石
  const KX = 362, KY = 646;
  pile += `<ellipse cx="${KX}" cy="${KY + 1}" rx="62" ry="8" fill="#0d0b0a" opacity=".85" filter="url(#b1)"/>`;
  pile += `<path d="M${KX - 58} ${KY - 52} L${KX - 50} ${KY - 4} Q${KX} ${KY + 6} ${KX + 50} ${KY - 4} L${KX + 58} ${KY - 52}Z" fill="url(#bask)"/>`;
  for (let i = 0; i < 5; i++) { const yy = KY - 46 + i * 9.5; pile += `<path d="M${f(KX - 57 + i * 1.5)} ${f(yy)} Q${KX} ${f(yy + 9)} ${f(KX + 57 - i * 1.5)} ${f(yy)}" fill="none" stroke="#0d0b0a" stroke-opacity=".5" stroke-width="1.2"/>`; }
  for (let x = KX - 48; x <= KX + 48; x += 12) pile += `<line x1="${x}" y1="${KY - 50}" x2="${f(x * .9 + KX * .1)}" y2="${KY}" stroke="#0d0b0a" stroke-opacity=".3" stroke-width="1"/>`;
  pile += `<path d="M${KX + 57} ${KY - 50} L${KX + 50} ${KY - 6}" stroke="#ffb35c" stroke-width="1.6" opacity=".6"/>`;
  const inB = [];
  for (let i = 0; i < 9; i++) { const x = KX + R(-48, 48); inB.push([x, KY - 54 - R(0, 14) * (1 - Math.abs(x - KX) / 55)]); }
  inB.sort((p, q) => p[1] - q[1]).forEach(([x, y]) => { pile += malLump(lump(x, y, R(11, 17), R(8, 12), 7, false)); });
  pile += `<path d="M${KX - 58} ${KY - 52} Q${KX} ${KY - 42} ${KX + 58} ${KY - 52}" fill="none" stroke="#a87a48" stroke-width="2.5"/>`;
  // 铜块堆
  const heap = [];
  for (let i = 0; i < 80; i++) {
    const x = R(430, 655), top = 646 - 78 * (1 - ((x - 542) / 114) ** 2);
    const y = R(Math.max(top, 568) + 5, 642);
    heap.push([x, y, rnd() < .16]);
  }
  heap.sort((p, q) => p[1] - q[1]).forEach(([x, y, m]) => {
    const a = lump(x, y, R(8, 17), R(6, 11), 5 + Math.floor(R(0, 3)));
    pile += m ? malLump(a) : cuLump(a);
  });
  // 铜饼（平底凸面的圆饼锭）
  const cake = (x, y, rx, h) => `<ellipse cx="${x - 6}" cy="${y + 2}" rx="${rx + 8}" ry="${rx * .28}" fill="#0d0b0a" opacity=".7" filter="url(#b1)"/>` +
    `<path d="M${x - rx} ${y} A${rx} ${f(rx * .3)} 0 0 0 ${x + rx} ${y} C${x + rx * .9} ${f(y - rx * .3 - h)} ${x - rx * .9} ${f(y - rx * .3 - h)} ${x - rx} ${y}Z" fill="url(#cu)" stroke="#1a0d08" stroke-width=".8"/>` +
    `<path d="M${f(x + rx * .15)} ${f(y - rx * .3 - h * .7)} Q${f(x + rx * .6)} ${f(y - rx * .3 - h * .55)} ${f(x + rx * .82)} ${f(y - rx * .1)}" stroke="#fff0c8" stroke-width="2" fill="none" stroke-linecap="round"/>` +
    `<ellipse cx="${x}" cy="${f(y - rx * .12 - h * .5)}" rx="${f(rx * .55)}" ry="${f(rx * .14)}" fill="none" stroke="#1a0904" stroke-width="1.2" opacity=".7"/>` +
    `<path d="M${f(x + rx * .55)} ${f(y - rx * .12 - h * .5)} A${f(rx * .55)} ${f(rx * .14)} 0 0 1 ${f(x)} ${f(y - rx * .26 - h * .5)}" stroke="#ffe2a8" stroke-width="1" fill="none" opacity=".7"/>` +
    `<path d="M${f(x + rx * .3)} ${f(y + rx * .27)} A${rx} ${f(rx * .3)} 0 0 0 ${x + rx} ${y}" stroke="#ffd890" stroke-width="1.6" fill="none" opacity=".85"/>`;
  pile += cake(478, 642, 34, 3) + cake(606, 644, 38, 4);
  // 散落的孔雀石和铜粒
  const loose = [[668, 638, 0], [700, 642, 1], [684, 618, 1], [722, 636, 0], [420, 640, 1], [650, 612, 0]];
  for (const [x, y, m] of loose) { const a = lump(x, y, R(10, 16), R(7, 10), 7); pile += `<ellipse cx="${x - 4}" cy="${y + 6}" rx="16" ry="4" fill="#0d0b0a" opacity=".6" filter="url(#b1)"/>` + (m ? malLump(a) : cuLump(a)); }
  b += pile;

  // ——— 炉子：有体积的圆柱炉身 + 穹顶 + 炉口 ———
  const xl = y => FX - frx(y), xr = y => FX + frx(y);
  let body = `M${f(xl(FB))} ${FB}`;
  for (let y = FB; y >= 340; y -= 50) body += `L${f(xl(y))} ${y}`;
  body += `C${FX - 110} 280 ${FX - 80} 246 ${FX - 60} 238 L${FX - 52} ${FT} A52 8 0 0 1 ${FX + 52} ${FT} L${FX + 60} 238 C${FX + 80} 246 ${FX + 110} 280 ${f(xr(340))} 340`;
  for (let y = 390; y <= FB; y += 50) body += `L${f(xr(y))} ${y}`;
  body += `A${f(frx(FB))} ${f(ery(FB))} 0 0 1 ${f(xl(FB))} ${FB}Z`;
  d += `<clipPath id="fc"><path d="${body}"/></clipPath>`;
  d += lin('fB', FX - 126, 0, FX + 126, 0, [[0, '#0e0806'], [.3, '#1a0f0a'], [.56, '#33190f'], [.76, '#5a2814'], [.9, '#7a3216'], [1, '#2e140b']], 1);
  d += rad('fDoor', 1545, 545, 190, [[0, '#ff7a30', .85], [.35, '#c0441c', .55], [.7, '#5a2a14', .2], [1, '#5a2a14', 0]]);
  d += rad('fTop', FX, 210, 160, [[0, '#ff9a4a', .8], [.5, '#a04a20', .35], [1, '#a04a20', 0]]);
  d += lin('fAO', 0, 600, 0, 700, [[0, '#0d0b0a', 0], [1, '#0d0b0a', .7]], 1);
  d += lin('fRimL', 0, 0, 0, 1, [[0, '#7d93a6', .1], [.6, '#4a5e70', .45], [1, '#4a5e70', .1]]);
  d += radB('door', .42, .55, .62, [[0, '#fff4cc'], [.25, '#ffe29a'], [.5, '#ffb35c'], [.78, '#e07a3a'], [1, '#a04a20']]);
  d += lin('flame', 0, 1, 0, 0, [[0, '#fff0b8'], [.35, '#ffb35c', .95], [.75, '#e07a3a', .6], [1, '#a04a20', 0]]);
  d += lin('smoke', 0, 1, 0, 0, [[0, '#a04a20', .55], [.35, '#4a2a1e', .55], [1, '#2a1d16', 0]]);
  // 炉台：一圈石板，前沿有厚度
  b += `<ellipse cx="${FX + 10}" cy="${FB + 8}" rx="185" ry="36" fill="#0d0b0a" opacity=".8" filter="url(#b6)"/>`;
  b += `<path d="M${FX - 170} ${FB} A170 30 0 0 0 ${FX + 170} ${FB} L${FX + 170} ${FB + 10} A170 30 0 0 1 ${FX - 170} ${FB + 10}Z" fill="#2a1810"/>`;
  b += `<ellipse cx="${FX}" cy="${FB}" rx="170" ry="30" fill="url(#hearth)"/>`;
  d += rad('hearth', 1550, 690, 240, [[0, '#c0602a'], [.4, '#6a3018'], [1, '#2a1a12']], ' gradientTransform="translate(1550 690) scale(1 .25) translate(-1550 -690)"');
  for (const t of [-.8, -.45, -.1, .25, .6, .9]) { const x = FX + 170 * Math.sin(t * 1.3), y = FB + 30 * Math.cos(t * 1.3); b += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(FX + (x - FX) * .72)}" y2="${f(FB + (y - FB) * .72)}" stroke="#0d0b0a" stroke-width="1.5" opacity=".7"/>`; }
  b += `<path d="M${FX - 170} ${FB} A170 30 0 0 0 ${FX + 170} ${FB}" stroke="#ffb35c" stroke-width="1.2" fill="none" opacity=".4"/>`;
  // 炉身
  b += `<path d="${body}" fill="url(#fB)"/>`;
  b += `<g clip-path="url(#fc)">`;
  b += `<rect x="1340" y="160" width="330" height="560" fill="url(#fDoor)"/><rect x="1340" y="160" width="330" height="240" fill="url(#fTop)"/>`;
  // 泥条盘筑的环纹：视平线以下往下弯，以上往上弯（体积感的关键）
  for (let y = 650; y >= 300; y -= 38) {
    const ry = ery(y), x0 = xl(y), x1 = xr(y);
    b += `<path d="M${f(x0)} ${y} Q${FX} ${f(y + 2 * ry)} ${f(x1)} ${y}" fill="none" stroke="#0d0b0a" stroke-width="2" stroke-opacity=".55"/>`;
    b += `<path d="M${f(FX + 20)} ${f(y + 1.6 * ry - 3)} Q${f(x1 - 40)} ${f(y + 1.1 * ry - 3)} ${f(x1 - 4)} ${y - 3}" fill="none" stroke="#ff9a4a" stroke-width="1.3" stroke-opacity=".28"/>`;
  }
  // 草泥的竖向抹痕
  for (let i = 0; i < 70; i++) { const x = R(1370, 1592), y = R(260, 680); b += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x + R(-2, 2))}" y2="${f(y + R(6, 16))}" stroke="${x > 1505 ? '#c06a34' : '#0d0b0a'}" stroke-width="1" stroke-opacity="${x > 1505 ? .35 : .4}"/>`; }
  // 烧红的裂纹
  for (const [x0, y0] of [[1586, 468], [1574, 420], [1592, 560], [1522, 300], [1446, 262], [1580, 640]]) {
    let p = `M${x0} ${y0}`, x = x0, y = y0;
    for (let i = 0; i < 5; i++) { x += R(-8, 8); y += R(-14, -4); p += `L${f(x)} ${f(y)}`; }
    b += `<path d="${p}" stroke="#ff8a3a" stroke-width="1.6" fill="none" filter="url(#hot)" opacity=".85"/>`;
  }
  b += `<rect x="1340" y="600" width="330" height="100" fill="url(#fAO)"/>`;
  b += `</g>`;
  // 左缘冷色轮廓（环境冷光），右缘火光轮廓
  let lEdge = `M${f(xl(FB))} ${FB}`; for (let y = FB; y >= 340; y -= 50) lEdge += `L${f(xl(y) + 1)} ${y}`;
  lEdge += `C${FX - 109} 280 ${FX - 80} 247 ${FX - 60} 239`;
  b += `<path d="${lEdge}" stroke="url(#fRimL)" stroke-width="2.2" fill="none"/>`;
  b += `<path d="M${FX + 60} 239 C${FX + 80} 247 ${FX + 110} 280 ${f(xr(340))} 340 L${f(xr(FB))} ${FB}" stroke="#ff9a4a" stroke-width="2" fill="none" opacity=".55"/>`;
  // 炉顶颈圈：在视平线以上，只能看到上弧（看不进炉口），火苗从口沿窜出
  b += `<path d="M${FX - 60} 238 L${FX - 52} ${FT} A52 8 0 0 1 ${FX + 52} ${FT} L${FX + 60} 238 A60 ${f(-ery(238))} 0 0 0 ${FX - 60} 238Z" fill="url(#neck)"/>`;
  d += lin('neck', FX - 60, 0, FX + 60, 0, [[0, '#2a140c'], [.5, '#7a3216'], [.8, '#c0602a'], [1, '#5a2814']], 1);
  b += `<path d="M${FX - 52} ${FT} A52 8 0 0 1 ${FX + 52} ${FT}" stroke="#ffd98a" stroke-width="2.5" fill="none"/>`;
  b += `<path d="M${FX - 60} 238 A60 ${f(-ery(238))} 0 0 1 ${FX + 60} 238" stroke="#0d0b0a" stroke-width="2" fill="none" opacity=".6"/>`;
  // 烟柱和火苗
  b += `<path d="M${FX - 50} ${FT - 4} C${FX - 80} 150 ${FX - 40} 90 ${FX - 70} 20 L${FX + 60} 0 C${FX + 40} 80 ${FX + 70} 150 ${FX + 50} ${FT - 4}Z" fill="url(#smoke)" filter="url(#b12)"/>`;
  const flames = [[FX - 30, 58, 16], [FX - 6, 92, 20], [FX + 16, 70, 16], [FX + 34, 44, 12], [FX - 44, 34, 10]];
  let fl = '';
  for (const [x, h, w] of flames) fl += `<path d="M${x - w} ${FT - 2} C${x - w} ${FT - h * .5} ${x - 4} ${FT - h * .7} ${x + 3} ${FT - h} C${x + 5} ${FT - h * .6} ${x + w} ${FT - h * .45} ${x + w} ${FT - 2}Z" fill="url(#flame)"/>`;
  b += `<g filter="url(#b6)">${fl}</g><g filter="url(#b1)" opacity=".85">${fl}</g>`;
  // 炉门（在炉身右前方，人物外侧）
  const D0 = 1508, D1 = 1582, DT = 466, DBt = 612;
  b += `<path d="M${D0 - 10} ${DBt + 6} L${D0 - 10} 506 Q${D0 - 10} ${DT - 12} 1545 ${DT - 13} Q${D1 + 12} ${DT - 10} ${D1 + 11} 506 L${D1 + 11} ${DBt + 9} Q1545 ${DBt + 18} ${D0 - 10} ${DBt + 6}Z" fill="#3a1a0e" stroke="#ffb35c" stroke-width="1.4" stroke-opacity=".7"/>`;
  b += `<path d="M${D0} ${DBt} L${D0} 506 Q${D0} ${DT} 1545 ${DT - 2} Q${D1} ${DT} ${D1} 506 L${D1} ${DBt + 3} Q1545 ${DBt + 9} ${D0} ${DBt}Z" fill="url(#door)"/>`;
  // 门洞右侧内壁（厚度）
  b += `<path d="M${D1} 506 Q${D1} ${DT} 1545 ${DT - 2} Q${D1 - 8} ${DT + 6} ${D1 - 12} 510 L${D1 - 12} ${DBt + 1} L${D1} ${DBt + 3}Z" fill="#b8501e" opacity=".85"/>`;
  // 炭火
  for (let i = 0; i < 9; i++) { const x = R(D0 + 4, D1 - 14), y = R(DBt - 20, DBt - 4); b += `<polygon points="${pts(lump(x, y, R(6, 10), R(3, 6), 6))}" fill="${rnd() < .4 ? '#7a2a10' : '#ffcf70'}" stroke="#a03a14" stroke-width=".8"/>`; }
  b += `<path d="M${D0 + 10} ${DBt - 14} C${D0 + 6} 560 ${D0 + 22} 530 ${D0 + 18} 500 C${D0 + 34} 530 ${D0 + 30} 560 ${D0 + 40} ${DBt - 16}Z" fill="#fff7d8" opacity=".75" filter="url(#b1)"/>`;
  // 门槛石
  b += `<path d="M${D0 - 18} ${DBt + 6} Q1545 ${DBt + 20} ${D1 + 18} ${DBt + 10} L${D1 + 16} ${DBt + 22} Q1545 ${DBt + 32} ${D0 - 16} ${DBt + 18}Z" fill="#5a2a14"/><path d="M${D0 - 18} ${DBt + 6} Q1545 ${DBt + 20} ${D1 + 18} ${DBt + 10}" stroke="#ffd98a" stroke-width="2" fill="none"/>`;
  // 炉门前地上的散炭和炉渣
  for (let i = 0; i < 26; i++) { const x = R(1280, 1680), y = R(712, 760); b += `<polygon points="${pts(lump(x, y, R(4, 9), R(2.5, 5), 6))}" fill="${rnd() < .15 ? '#e07a3a' : '#120c09'}" stroke="#8a4a24" stroke-width=".6" stroke-opacity=".6"/>`; }
  for (let i = 0; i < 14; i++) { const x = R(740, 1150), y = R(600, 660); b += `<polygon points="${pts(lump(x, y, R(3, 6), R(2, 3.5), 6))}" fill="#120c09"/>`; }
  write('main', svg(d, b));
}

/* ═════════════════ front：近景剪影（虚化） ═════════════════ */
function front() {
  let d = '', b = '';
  const K = '#0a0807';
  d += lin('beamU', -100, 0, 1700, 0, [[0, '#1a0f0a'], [.6, '#3a1a0e'], [.9, '#8a3a16'], [1, '#c0602a']], 1);
  d += lin('anv', 0, 0, 1, 0, [[0, '#070505'], [.8, '#0e0907'], [1, '#2a140c']]);
  d += lin('anvT', 0, 0, 1, 0, [[0, '#0e0907'], [.7, '#1e120c'], [1, '#5a2a14']]);
  d += lin('bag', 0, 0, 0, 1, [[0, '#4a2414'], [.3, '#22120a'], [1, '#0a0605']]);
  // 最近的一道梁：正面压黑，底面被炉火照亮
  b += `<rect x="-120" y="-60" width="1840" height="80" fill="${K}"/><path d="M-120 20 L1720 20 L1720 36 L-120 30Z" fill="url(#beamU)"/>`;
  for (let x = -80; x < 1700; x += 120 + (x % 70)) b += `<path d="M${x} -40 Q${x + 60} -30 ${x + 140} -36" stroke="#1e130d" stroke-width="2" fill="none"/>`;
  // 左侧近处的门柱
  b += `<path d="M-120 -60 L44 -60 L40 960 L-120 960Z" fill="${K}"/><path d="M43 30 L39 960" stroke="url(#postRim)" stroke-width="3.5"/>`;
  d += lin('postRim', 0, 0, 0, 900, [[0, '#c0602a', .6], [.5, '#a04a20', .3], [1, '#5fa08a', .25]], 1);
  // 梁上垂下来的大钳子：钳把朝上挂在钩上，下面是销轴和两片弯钳口
  b += `<path d="M112 20 L112 104" stroke="${K}" stroke-width="4"/><path d="M112 104 q-10 8 0 16 q10 8 0 16" stroke="${K}" stroke-width="4" fill="none"/>`;
  b += `<path d="M104 132 C100 190 104 240 114 276" stroke="${K}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M122 132 C128 190 124 240 114 276" stroke="${K}" stroke-width="8" fill="none" stroke-linecap="round"/>`;
  b += `<path d="M114 276 C128 290 134 306 118 326" stroke="${K}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M114 276 C100 290 96 306 110 326" stroke="${K}" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="114" cy="276" r="7" fill="${K}"/>`;
  b += `<path d="M126 134 C132 190 128 240 118 274 M120 280 C132 292 138 306 124 324" stroke="#e07a3a" stroke-width="1.8" fill="none" opacity=".6"/>`;
  // 左下：石砧（一块顶面磨平的大圆石），砧面朝炉火一侧亮；砧上横着一把锤
  b += `<path d="M-120 960 L-110 820 C-90 786 -30 776 40 778 C120 770 220 762 290 772 C336 780 356 812 360 860 L370 960Z" fill="url(#anv)"/>`;
  b += `<path d="M-60 800 C-20 784 60 780 140 776 C210 770 270 768 300 776 C320 782 332 794 332 804 C260 816 120 820 -20 818 C-50 816 -66 810 -60 800Z" fill="url(#anvT)"/>`;
  b += `<path d="M290 772 C336 780 356 812 360 860" stroke="#ff9a4a" stroke-width="3" fill="none" opacity=".75"/><path d="M140 776 C210 770 270 768 300 776" stroke="#ffb35c" stroke-width="1.6" fill="none" opacity=".5"/>`;
  b += `<path d="M30 806 L230 790" stroke="${K}" stroke-width="10" stroke-linecap="round"/><path d="M212 774 L262 768 L268 798 L218 804Z" fill="#140c08"/><path d="M262 768 L268 798" stroke="#ffcf88" stroke-width="2.6" opacity=".9"/><path d="M218 774 L262 768" stroke="#e07a3a" stroke-width="1.4" opacity=".7"/>`;
  // 右下：皮橐风箱（鼓起的皮囊 + 上口木板 + 伸向炉子的陶管），正在炉门下方，顶上被照得很亮
  b += `<path d="M1470 960 C1464 890 1490 834 1560 812 C1630 792 1700 796 1720 806 L1720 960Z" fill="url(#bag)"/>`;
  b += `<path d="M1500 850 C1560 836 1640 834 1720 846 M1484 904 C1560 888 1650 886 1720 896" stroke="#000" stroke-width="3" fill="none" opacity=".7"/><path d="M1500 852 C1560 838 1640 836 1720 848" stroke="#e07a3a" stroke-width="1.2" fill="none" opacity=".35"/>`;
  b += `<path d="M1470 960 C1464 890 1490 834 1560 812 C1630 792 1700 796 1720 806" stroke="#ffa050" stroke-width="3.5" fill="none" opacity=".85"/>`;
  b += `<path d="M1530 806 L1720 786 L1720 804 L1532 822Z" fill="#4a2414"/><path d="M1530 806 L1720 786" stroke="#ffd98a" stroke-width="2.4" opacity=".9"/>`;
  b += `<path d="M1540 812 L1500 790 L1494 800 L1534 824Z" fill="#3a1a0e"/><path d="M1500 790 L1540 812" stroke="#ffb35c" stroke-width="1.6" opacity=".8"/>`;
  write('front', svg(d, b));
}

room(); mid(); main(); front();
