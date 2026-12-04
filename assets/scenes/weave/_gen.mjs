// 织屋分层场景生成器：node assets/scenes/weave/_gen.mjs  → 写出本目录下 layers.json 和各层 SVG
// 之后再跑 node tools/build_scenes.mjs weave
// 一点透视：灭点 VP=(760,390)，后墙 x330-1100 / y150-600。主光=火塘 (1040,700)，辅光=左墙窗格月光
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = dirname(fileURLToPath(import.meta.url));

/* ── 工具 ── */
const r1 = v => Math.round(v * 10) / 10;
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const poly = pts => 'M' + pts.map(p => P(p[0], p[1])).join('L') + 'Z';
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + (b - a) * rnd();
const VP = [760, 390];
const ext = (p, s) => [VP[0] + (p[0] - VP[0]) * s, VP[1] + (p[1] - VP[1]) * s];
const toward = (p, t) => [p[0] + (VP[0] - p[0]) * t, p[1] + (VP[1] - p[1]) * t];
const F = [1040, 700];                  // 火光位置
const svg = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">\n<defs>${defs}</defs>\n${body}\n</svg>\n`;
const lg = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1, extra = '') =>
  `<linearGradient id="${id}"${extra || ` x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`}>` +
  stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('') + '</linearGradient>';
const rg = (id, stops, extra = '') => `<radialGradient id="${id}"${extra}>` +
  stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('') + '</radialGradient>';
const FR = 'filterUnits="userSpaceOnUse" x="-200" y="-200" width="2000" height="1300"';
const blurF = (id, sd) => `<filter id="${id}" ${FR}><feGaussianBlur stdDeviation="${sd}"/></filter>`;
// 把任何图形压成暗色剪影再模糊：用于投影
const shadowF = (id, sd, a = .75) => `<filter id="${id}" ${FR}><feColorMatrix type="matrix" values="0 0 0 0 .035 0 0 0 0 .025 0 0 0 0 .02 0 0 0 ${a} 0"/><feGaussianBlur stdDeviation="${sd}"/></filter>`;

const BW = { l: 330, r: 1100, t: 104, b: 600 };
const TL = [BW.l, BW.t], TR = [BW.r, BW.t], BL = [BW.l, BW.b], BR = [BW.r, BW.b];
const S = 3.4;
const eTL = ext(TL, S), eTR = ext(TR, S), eBL = ext(BL, S), eBR = ext(BR, S);
const LEFTWALL = [TL, eTL, eBL, BL], RIGHTWALL = [TR, eTR, eBR, BR], CEIL = [eTL, TL, TR, eTR], FLOOR = [BL, BR, eBR, eBL];

/* ════════════════ 织机（main 层用，room 层用它的剪影做墙上投影） ════════════════ */
// 前柱 x196-214 / 690-708，后柱向灭点收 16%
const L = y => 322 + (y - 232) / 324 * (234 - 322);  // 经面左缘
const R = y => 690 + (y - 232) / 324 * (672 - 690);  // 经面右缘
function loomSil() {   // 只要结构剪影
  let d = '';
  d += poly([[196, 172], [214, 172], [214, 694], [196, 694]]);
  d += poly([[690, 172], [708, 172], [708, 694], [690, 694]]);
  d += poly([[287, 206], [302, 206], [302, 645], [287, 645]]);
  d += poly([[186, 184], [718, 184], [718, 205], [186, 205]]);
  d += poly([[294, 219], [709, 219], [709, 237], [294, 237]]);
  d += poly([[214, 186], [287, 219], [287, 231], [214, 200]]);
  d += poly([[L(318), 296], [R(318), 296], [R(560), 560], [L(560), 560]]);
  d += poly([[190, 545], [714, 545], [714, 642], [190, 642]]);
  d += poly([[380, 640], [560, 640], [612, 708], [330, 708]]);
  let w = '';
  for (let i = 0; i <= 40; i++) { const u = i / 40; w += `M${r1(322 + u * 368)} 236L${r1(L(318) + u * (R(318) - L(318)))} 318`; }
  return `<path d="${d}"/><path d="${w}" stroke="#000" stroke-width="2.4" fill="none"/>`;
}

function loom() {
  const defs = [], b = [];
  // 渐变：柱子正面（右边受火光）、柱侧面、横梁圆柱（下方受光）、布
  defs.push(lg('postF', [[0, '#120d0b'], [.5, '#2e1f16'], [.82, '#6a4228'], [1, '#a8683a']], 0, 0, 1, 0));
  defs.push(lg('postFR', [[0, '#1a1210'], [.4, '#4a2e1e'], [.8, '#a0603a'], [1, '#e08a48']], 0, 0, 1, 0));
  defs.push(lg('postS', [[0, '#8a5634'], [1, '#c98048']], 0, 0, 1, 0));
  defs.push(lg('postB', [[0, '#0f0b09'], [.6, '#241913'], [1, '#5a3a24']], 0, 0, 1, 0));
  defs.push(lg('beam', [[0, '#140e0b'], [.4, '#3a2618'], [.72, '#8a5634'], [.88, '#d08a4a'], [1, '#4a2e1e']]));
  defs.push(lg('beamB', [[0, '#100b09'], [.5, '#2a1c14'], [.85, '#6a4228'], [1, '#2a1c14']]));
  defs.push(lg('rail', [[0, '#1d1510'], [1, '#6a4228']], 0, 0, 1, 0));
  defs.push(lg('cloth', [[0, '#b9c3c8'], [.35, '#d9d6cb'], [.7, '#ecdcc0'], [1, '#f6c98e']], 0, 0, 1, .7));
  defs.push(lg('clothBand', [[0, '#c9b598'], [.35, '#f3e6cf'], [.6, '#fff1d8'], [1, '#8a7056']]));
  defs.push(lg('clothFace', [[0, '#7a6550'], [.5, '#c6ab88'], [1, '#e9c595']], 0, 0, 1, 0));
  defs.push(lg('roll', [[0, '#c7b393'], [.25, '#f4e5cb'], [.45, '#fff2db'], [.75, '#d6b98f'], [1, '#5a4634']]));
  defs.push(lg('drape', [[0, '#a59581'], [.45, '#e4d3b8'], [.8, '#f6d6a6'], [1, '#e6b47a']], 0, 0, 1, 0));
  defs.push(`<pattern id="weft" width="6" height="3" patternUnits="userSpaceOnUse"><path d="M0 .5H6" stroke="#5a4634" stroke-width=".6" opacity=".22"/></pattern>`);
  defs.push(blurF('lb1', 1.2), blurF('lb2', 2.5), blurF('lb4', 5));

  // ── 地面上的接触阴影与长投影（火在右，影子往左拖）
  let fs = '';
  for (const [x, y, w] of [[205, 694, 18], [294, 645, 14], [699, 694, 18], [709, 645, 14]]) {
    const dx = x - F[0], dy = y - F[1] - 20, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, len = 380;
    const nx = -uy, ny = ux;
    fs += poly([[x + nx * w * .6, y + ny * w * .6], [x + ux * len + nx * w * 1.8, y + uy * len + ny * w * 1.8],
      [x + ux * len - nx * w * 1.8, y + uy * len - ny * w * 1.8], [x - nx * w * .6, y - ny * w * .6]]);
  }
  b.push(`<path d="${fs}" fill="#0a0706" opacity=".38" filter="url(#lb2)"/>`);
  // 织机和布投在地上的大块影子
  b.push(`<path d="M190 700L330 716L560 720L560 650L300 640L210 650L-120 630L-120 770L120 780Z" fill="#0a0706" opacity=".42" filter="url(#lb4)"/>`);

  // ── 席子（地上，透视）
  const m0 = [150, 714], m1 = [790, 714], m2 = toward([790, 714], .2), m3 = toward([150, 714], .2);
  defs.push(lg('mat', [[0, '#2a2016'], [.5, '#4a3a28'], [1, '#7a5a38']], 0, 0, 1, 0));
  b.push(`<path d="${poly([m0, m1, m2, m3])}" fill="url(#mat)"/>`);
  let mt = '';
  for (let i = 0; i <= 52; i++) { const u = i / 52; const a = [m0[0] + (m1[0] - m0[0]) * u, 714], c = [m3[0] + (m2[0] - m3[0]) * u, m3[1]]; mt += `M${P(...a)}L${P(...c)}`; }
  b.push(`<path d="${mt}" stroke="#1a1410" stroke-width=".9" opacity=".55"/>`);
  let mh = '';
  for (let k = 1; k < 9; k++) { const t = .2 * k / 9; const a = toward(m0, t), c = toward(m1, t); mh += `M${P(...a)}L${P(...c)}`; }
  b.push(`<path d="${mh}" stroke="#c09060" stroke-width=".7" opacity=".18"/>`);
  b.push(`<path d="${poly([[150, 714], [790, 714], [790, 719], [150, 719]])}" fill="#120d0a"/>`);
  b.push(`<path d="M600 714L790 714" stroke="#e08a48" stroke-width="1" opacity=".5"/>`);

  // ── 后柱、后梁
  b.push(`<rect x="287" y="206" width="15" height="439" fill="url(#postB)"/>`);
  b.push(`<rect x="701" y="206" width="15" height="439" fill="url(#postB)"/>`);
  b.push(`<path d="M716 206V645" stroke="#c07a44" stroke-width="1.2" opacity=".6"/>`);
  // 左侧框的横档（看得到右侧受光面）
  for (const [y0, y1, yb0, yb1] of [[186, 200, 219, 231], [548, 562, 522, 534], [650, 664, 609, 620]]) {
    b.push(`<path d="${poly([[214, y0], [287, yb0], [287, yb1], [214, y1]])}" fill="url(#rail)"/>`);
    b.push(`<path d="M214 ${y1}L287 ${yb1}" stroke="#b9764a" stroke-width="1" opacity=".55"/>`);
  }
  // 脚：顺着进深往后的底桄
  b.push(`<path d="${poly([[180, 688], [234, 688], [306, 641], [282, 641]])}" fill="#22180f"/><path d="${poly([[180, 688], [234, 688], [234, 700], [180, 700]])}" fill="#3a2618"/><path d="M234 688L306 641" stroke="#b9764a" stroke-width="1.2" opacity=".6"/>`);
  b.push(`<path d="${poly([[672, 688], [728, 688], [720, 641], [698, 641]])}" fill="#2a1c14"/><path d="${poly([[672, 688], [728, 688], [728, 700], [672, 700]])}" fill="url(#postFR)"/>`);
  // 后经轴
  b.push(`<rect x="294" y="219" width="415" height="18" rx="8" fill="url(#beamB)"/>`);
  // 经线
  let w = '', w2 = '';
  for (let i = 0; i <= 92; i++) {
    const u = i / 92, xt = 322 + u * 368, xb = L(318) + u * (R(318) - L(318));
    const seg = `M${r1(xt)} 236L${r1(xb)} 318`; if (i % 2) w += seg; else w2 += seg;
  }
  b.push(`<path d="${w2}" stroke="#d8cbb4" stroke-width=".8" opacity=".55"/><path d="${w}" stroke="#a89880" stroke-width=".7" opacity=".5"/>`);
  // 综杆与吊绳
  b.push(`<path d="M336 204L338 262M664 204L662 262" stroke="#6a4a30" stroke-width="1.3"/>`);
  b.push(`<rect x="300" y="258" width="398" height="7" rx="3.5" fill="url(#beam)"/>`);
  let hd = '';
  for (let x = 306; x < 694; x += 6) hd += `M${x} 252V270`;
  b.push(`<path d="${hd}" stroke="#4a3a2a" stroke-width=".8" opacity=".7"/>`);
  // 筘（打纬的梳）和两根筘臂
  b.push(`<rect x="298" y="204" width="7" height="106" fill="#24190f"/><rect x="672" y="204" width="7" height="106" fill="url(#postFR)"/>`);
  let rd = '';
  for (let x = 296; x < 694; x += 2.6) rd += `M${r1(x)} 283V297`;
  b.push(`<rect x="292" y="279" width="404" height="4" fill="#3a2618"/><path d="${rd}" stroke="#7a5a3c" stroke-width=".6" opacity=".8"/>`);
  b.push(`<rect x="290" y="297" width="408" height="12" rx="3" fill="url(#beam)"/><path d="M560 308.5H696" stroke="#ffb35c" stroke-width="1" opacity=".6"/>`);

  // ── 绷在机上的布面
  const cq = [[L(318), 312], [R(318), 312], [R(552), 552], [L(552), 552]];
  b.push(`<path d="${poly(cq)}" fill="url(#cloth)"/><path d="${poly(cq)}" fill="url(#weft)"/>`);
  defs.push(lg('clothTop', [[0, '#1a1210', .55], [.25, '#1a1210', .15], [1, '#1a1210', 0]]));
  b.push(`<path d="${poly([cq[0], cq[1], [R(400), 400], [L(400), 400]])}" fill="url(#clothTop)"/>`);
  b.push(`<path d="${poly([[L(552), 520], [R(552), 520], [R(552), 552], [L(552), 552]])}" fill="#ffb35c" opacity=".12"/>`);
  // 布边（略暗）与细微的竖向起伏
  b.push(`<path d="M${P(L(318) + 4, 312)}L${P(L(552) + 4, 552)}M${P(R(318) - 4, 312)}L${P(R(552) - 4, 552)}" stroke="#7a6a58" stroke-width="3" opacity=".35"/>`);
  let cf = '';
  for (let i = 1; i < 12; i++) { const u = i / 12 + rr(-.02, .02); cf += `M${r1(L(318) + u * (R(318) - L(318)))} 314L${r1(L(552) + u * (R(552) - L(552)))} 550`; }
  b.push(`<path d="${cf}" stroke="#8a7a68" stroke-width="5" opacity=".07" filter="url(#lb1)"/>`);
  // 窗格月光落在布上：被窗棂切成几块的冷光
  const q0 = [300, 326], q1 = [492, 344], q2 = [520, 492], q3 = [318, 462];
  const bil = (u, v) => [q0[0] + (q1[0] - q0[0]) * u + (q3[0] - q0[0]) * v + (q0[0] - q1[0] + q2[0] - q3[0]) * u * v,
    q0[1] + (q1[1] - q0[1]) * u + (q3[1] - q0[1]) * v + (q0[1] - q1[1] + q2[1] - q3[1]) * u * v];
  let mp = '';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const u0 = i / 4 + .03, u1 = (i + 1) / 4 - .03, v0 = j / 2 + .04, v1 = (j + 1) / 2 - .04;
    mp += poly([bil(u0, v0), bil(u1, v0), bil(u1, v1), bil(u0, v1)]);
  }
  defs.push(`<clipPath id="clothClip"><path d="${poly(cq)}"/></clipPath>`);
  b.push(`<g clip-path="url(#clothClip)"><path d="${mp}" fill="#eaf3f8" opacity=".42" filter="url(#lb2)"/><path d="${mp}" fill="#f4fbff" opacity=".18"/></g>`);
  // 织口与梭子
  b.push(`<path d="M${P(L(318), 314)}L${P(R(318), 314)}" stroke="#5a4634" stroke-width="1.4" opacity=".6"/>`);
  b.push(`<path d="M420 322Q470 304 528 318Q472 334 420 322Z" fill="#3a2618"/><path d="M424 321Q470 330 524 319" stroke="#e08a48" stroke-width="1.4" fill="none" opacity=".8"/><ellipse cx="472" cy="318" rx="18" ry="3.6" fill="#efe3cc"/><path d="M455 318Q420 300 360 316" stroke="#efe3cc" stroke-width=".7" fill="none" opacity=".7"/>`);

  // ── 前上横梁
  b.push(`<rect x="186" y="184" width="532" height="21" rx="9" fill="url(#beam)"/><ellipse cx="186" cy="194.5" rx="5" ry="10.5" fill="#2a1c14"/><ellipse cx="718" cy="194.5" rx="5" ry="10.5" fill="#c98048"/>`);
  // ── 胸梁：布从上面翻过来
  b.push(`<rect x="190" y="544" width="524" height="24" rx="10" fill="url(#beam)"/>`);
  b.push(`<path d="M${P(L(552), 545)}L${P(R(552), 545)}Q${P(R(552) + 4, 556)} ${P(R(552), 568)}L${P(L(552) + 4, 568)}Q${P(L(552) - 2, 556)} ${P(L(552), 545)}Z" fill="url(#clothBand)"/>`);
  // 胸梁到卷布轴之间的布
  b.push(`<path d="M${P(L(552) + 4, 567)}L${P(R(552) - 2, 567)}L668 604L242 604Z" fill="url(#clothFace)"/>`);
  // 卷布轴（裹了很多层布）
  b.push(`<rect x="214" y="598" width="476" height="44" rx="20" fill="url(#roll)"/>`);
  let rl = '';
  for (let k = 0; k < 7; k++) { const y = 604 + k * 5.5 + rr(-1, 1); rl += `M${222 + rr(0, 30)} ${r1(y)}Q450 ${r1(y + 1.5)} ${682 - rr(0, 30)} ${r1(y)}`; }
  b.push(`<path d="${rl}" stroke="#8a7056" stroke-width=".7" fill="none" opacity=".35"/>`);
  b.push(`<ellipse cx="686" cy="620" rx="7" ry="21" fill="#d8bf98"/><path d="M686 603A3 17 0 0 1 686 637M686 608A2 12 0 0 1 686 632" stroke="#8a7056" fill="none" stroke-width=".8"/>`);
  b.push(`<path d="M228 641Q450 646 676 641" stroke="#ffb35c" stroke-width="1.3" opacity=".55" fill="none"/>`);
  // 前下横档
  b.push(`<rect x="214" y="654" width="476" height="12" fill="url(#beamB)"/>`);

  // ── 从卷布轴上放下来的一幅布，垂到地上再往前铺开一截
  defs.push(lg('clothPool', [[0, '#8a7a68'], [.5, '#d8c6a8'], [1, '#f2c890']], 0, 0, 1, 0));
  b.push(`<path d="M282 712C330 706 420 712 480 708C540 704 600 708 644 714C668 722 664 734 640 738C560 744 420 744 300 740C272 736 266 720 282 712Z" fill="url(#clothPool)"/>`);
  b.push(`<path d="M300 740C420 744 560 744 640 738" stroke="#1a1210" stroke-width="5" fill="none" opacity=".55" filter="url(#lb1)"/>`);
  b.push(`<path d="M290 728C360 724 420 732 470 726C530 720 590 730 640 726" stroke="#5a4636" stroke-width="2.5" fill="none" opacity=".35" filter="url(#lb1)"/>`);
  b.push(`<path d="M560 734C600 732 630 730 652 724" stroke="#ffb35c" stroke-width="1.4" fill="none" opacity=".7"/>`);
  const xsT = [300, 318, 350, 372, 420, 446, 488, 530, 552, 600], xsB = [290, 306, 346, 380, 428, 470, 506, 556, 586, 614];
  let hem = `M${xsB[0]} 714`;
  for (let i = 1; i < xsB.length; i++) hem += `Q${(xsB[i - 1] + xsB[i]) / 2} ${i % 2 ? 726 + (i % 3) * 3 : 704 - (i % 4) * 2} ${xsB[i]} 714`;
  b.push(`<path d="M300 638C298 664 296 690 290 714${hem.slice(hem.indexOf('Q'))}C608 690 602 664 600 638Z" fill="url(#drape)"/>`);
  let fd = '', fh = '';
  for (let i = 1; i < xsT.length - 1; i++) {
    const xt = xsT[i], xb = xsB[i], w = i % 2 ? 1 : -1, d = i % 3 ? 7 : 11, top = 640 + (i % 4) * 9;
    fd += `M${xt} ${top}C${xt} 668 ${(xt + xb) / 2 + w * 4} 690 ${xb} 718`;
    fh += `M${xt + d} ${top + 6}C${xt + d} 668 ${(xt + xb) / 2 + d + 1} 690 ${xb + d + 2} 716`;
  }
  b.push(`<path d="${fd}" stroke="#4a3a2e" stroke-width="6" fill="none" opacity=".32" filter="url(#lb2)"/>`);
  b.push(`<path d="${fh}" stroke="#fff4dc" stroke-width="2.4" fill="none" opacity=".5" filter="url(#lb1)"/>`);
  b.push(`<path d="M300 640H600" stroke="#2a1d16" stroke-width="5" opacity=".45" filter="url(#lb1)"/>`);
  b.push(`<path d="M600 640C602 664 608 690 614 714" stroke="#ffb35c" stroke-width="1.6" fill="none" opacity=".7"/>`);

  // ── 前柱（最前），正面右半受火光，左柱带一条受光侧面
  b.push(`<rect x="196" y="172" width="18" height="522" fill="url(#postF)"/>`);
  b.push(`<path d="${poly([[214, 172], [224, 176], [224, 689], [214, 694]])}" fill="url(#postS)"/>`);
  b.push(`<path d="M224 176V689" stroke="#ffb35c" stroke-width="1" opacity=".7"/>`);
  b.push(`<rect x="690" y="172" width="18" height="522" fill="url(#postFR)"/>`);
  b.push(`<path d="M708 172V694" stroke="#ffc070" stroke-width="1.6" opacity=".85"/>`);
  // 柱头
  b.push(`<path d="M192 172L218 172L214 164L196 164Z" fill="#3a2618"/><path d="M686 172L712 172L708 164L690 164Z" fill="#8a5634"/>`);
  // 木纹
  let gr = '';
  for (const x0 of [199, 203, 208, 693, 697, 702]) gr += `M${x0 + rr(-.5, .5)} ${r1(rr(176, 260))}V${r1(rr(420, 690))}`;
  b.push(`<path d="${gr}" stroke="#0d0b0a" stroke-width=".6" opacity=".45"/>`);
  return { defs: defs.join(''), body: b.join('\n') };
}

/* ════════════════ room：后墙、侧墙、天花、地面（不透明底层） ════════════════ */
function room() {
  const defs = [], b = [];
  defs.push(`<radialGradient id="L" gradientUnits="userSpaceOnUse" cx="1030" cy="640" r="1150"><stop offset="0" stop-color="#b8743f"/><stop offset=".12" stop-color="#8a5532"/><stop offset=".3" stop-color="#5a3826"/><stop offset=".5" stop-color="#33241b"/><stop offset=".72" stop-color="#1c1613"/><stop offset="1" stop-color="#110e0d"/></radialGradient>`);
  defs.push(`<radialGradient id="Lf" gradientUnits="userSpaceOnUse" cx="1040" cy="720" r="760" gradientTransform="translate(0 395) scale(1 .45)"><stop offset="0" stop-color="#8a5634"/><stop offset=".2" stop-color="#5e3a24"/><stop offset=".5" stop-color="#33241a"/><stop offset="1" stop-color="#140f0c"/></radialGradient>`);
  defs.push(lg('cool', [[0, '#2b3a4a', .75], [.45, '#1c2430', .35], [1, '#1c2430', 0]], 0, 0, 1, .55));
  defs.push(lg('rwShade', [[0, '#000', 0], [1, '#000', .45]], 0, 0, 1, 0, ' gradientUnits="userSpaceOnUse" x1="1100" x2="1660" y1="0" y2="0"'));
  defs.push(lg('lwShade', [[0, '#000', .72], [1, '#000', .2]], 0, 0, 1, 0, ' gradientUnits="userSpaceOnUse" x1="-80" x2="330" y1="0" y2="0"'));
  defs.push(lg('flShade', [[0, '#000', 0], [.4, '#000', .1], [1, '#000', .55]], 0, 0, 0, 1, ' gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="600" y2="900"'));
  defs.push(lg('ceil', [[0, '#0e0a08'], [1, '#22170f']], 0, 0, 0, 1));
  defs.push(`<filter id="mott" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".006 .028" numOctaves="4" seed="5"/><feColorMatrix values="0 0 0 0 .05 0 0 0 0 .035 0 0 0 0 .025 0 0 0 -2.2 1.35"/></filter>`);
  defs.push(`<filter id="mott2" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".05 .09" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .75 0 0 0 0 .55 0 0 0 0 .38 0 0 0 1.6 -.95"/></filter>`);
  defs.push(blurF('b3', 3), blurF('b8', 8), blurF('b30', 30), shadowF('lsh', 3, .9));
  defs.push(`<clipPath id="walls"><path d="${poly([TL, TR, BR, BL])}${poly(LEFTWALL)}${poly(RIGHTWALL)}"/></clipPath>`);
  defs.push(`<clipPath id="lwall"><path d="${poly(LEFTWALL)}"/></clipPath><clipPath id="rwall"><path d="${poly(RIGHTWALL)}"/></clipPath><clipPath id="floor"><path d="${poly(FLOOR)}"/></clipPath><clipPath id="ceilC"><path d="${poly(CEIL)}"/></clipPath>`);

  b.push(`<rect x="-80" y="-60" width="1760" height="1020" fill="#120e0c"/>`);
  // 墙面
  b.push(`<path d="${poly([TL, TR, BR, BL])}${poly(LEFTWALL)}${poly(RIGHTWALL)}" fill="url(#L)"/>`);
  b.push(`<path d="${poly(LEFTWALL)}" fill="url(#lwShade)"/><path d="${poly(RIGHTWALL)}" fill="url(#rwShade)"/>`);
  // 夯土分层：后墙横带，侧墙的横带汇向灭点
  const ys = [150]; let y = 150; while (y < 590) { y += rr(30, 44); ys.push(Math.min(600, r1(y))); } ys[ys.length - 1] = 600;
  let band = '', dk = '', lt = '';
  for (let k = 0; k < ys.length - 1; k++) {
    const a = ys[k], c = ys[k + 1];
    if (k % 2 === 0) {
      band += poly([[BW.l, a], [BW.r, a], [BW.r, c], [BW.l, c]]);
      band += poly([[BW.l, a], ext([BW.l, a], S), ext([BW.l, c], S), [BW.l, c]]);
      band += poly([[BW.r, a], ext([BW.r, a], S), ext([BW.r, c], S), [BW.r, c]]);
    }
    if (k > 0) {
      let path = `M${BW.l} ${a}`;
      for (let x = BW.l + 40; x <= BW.r; x += 40) path += `L${x} ${r1(a + rr(-1.4, 1.4))}`;
      dk += path + `M${P(...ext([BW.l, a], S))}L${BW.l} ${a}M${BW.r} ${a}L${P(...ext([BW.r, a], S))}`;
      lt += `M${BW.l} ${a + 2}L${BW.r} ${a + 2}M${P(...ext([BW.l, a + 2], S))}L${BW.l} ${a + 2}M${BW.r} ${a + 2}L${P(...ext([BW.r, a + 2], S))}`;
    }
  }
  b.push(`<path d="${band}" fill="#000" opacity=".085"/>`);
  b.push(`<g clip-path="url(#walls)"><path d="${dk}" stroke="#0d0b0a" stroke-width="1.3" fill="none" opacity=".35"/><path d="${lt}" stroke="#d8955a" stroke-width="1" fill="none" opacity=".08"/>`);
  b.push(`<rect x="-80" y="-60" width="1760" height="1020" filter="url(#mott)" opacity=".55"/><rect x="-80" y="-60" width="1760" height="1020" filter="url(#mott2)" opacity=".18"/></g>`);
  // 墙上几处剥落的泥皮
  let pt = '';
  for (let i = 0; i < 14; i++) { const x = rr(360, 1080), yy = rr(170, 580); pt += `M${r1(x)} ${r1(yy)}l${r1(rr(8, 22))} ${r1(rr(-3, 3))}l${r1(rr(-2, 4))} ${r1(rr(3, 8))}l${r1(rr(-20, -8))} ${r1(rr(-1, 3))}Z`; }
  b.push(`<path d="${pt}" fill="#0d0b0a" opacity=".18"/>`);
  // 冷色环境光压在左上暗部
  b.push(`<path d="${poly([TL, TR, BR, BL])}${poly(LEFTWALL)}" fill="url(#cool)" opacity=".8"/>`);

  // 火光在后墙、右墙上的暖色光斑（引擎再叠一层会闪的辉光）
  b.push(`<ellipse cx="1000" cy="500" rx="300" ry="230" fill="#ffa050" opacity=".13" filter="url(#b30)"/>`);
  b.push(`<g clip-path="url(#rwall)"><ellipse cx="1150" cy="560" rx="140" ry="220" fill="#ffb35c" opacity=".12" filter="url(#b30)"/><path d="M1100 380L1300 60L1560 40L1500 330L1260 420Z" fill="#d08a4a" opacity=".2" filter="url(#b30)"/></g>`);

  b.push(`<path d="M640 104L1100 104L1100 600L640 600Z" fill="#e08a48" opacity=".09" filter="url(#b30)"/>`);
  // 织机被火光投到墙上的大影子（从火的位置放大）
  const k = 1.17;
  b.push(`<g clip-path="url(#walls)"><g transform="translate(${F[0]} ${F[1]}) scale(${k} ${k * 1.06}) translate(${-F[0]} ${-F[1]})" filter="url(#lsh)">${loomSil()}</g></g>`);

  // 天花：椽子汇向灭点，底面被火光从下往上照亮
  b.push(`<path d="${poly(CEIL)}" fill="url(#ceil)"/>`);
  let thatch = '';
  for (let i = 0; i < 260; i++) {
    const u = rnd(), s0 = rr(1.02, 3.2), x0 = BW.l + u * (BW.r - BW.l), pA = ext([x0, BW.t], s0), pB = ext([x0 + rr(-6, 6), BW.t], s0 + rr(.08, .22));
    thatch += `M${P(...pA)}L${P(...pB)}`;
  }
  b.push(`<g clip-path="url(#ceilC)"><path d="${thatch}" stroke="#4a3220" stroke-width="1.1" opacity=".45"/>`);
  let rafD = '', rafL = '';
  for (let i = 0; i <= 11; i++) {
    const x0 = BW.l + i * (BW.r - BW.l) / 11;
    const a = [x0 - 4, BW.t], c = [x0 + 4, BW.t];
    rafD += poly([a, c, ext(c, S), ext(a, S)]);
    const lit = x0 > 760 ? [x0 - 4, BW.t] : [x0 + 4, BW.t];
    rafL += `M${P(...lit)}L${P(...ext(lit, S))}`;
  }
  b.push(`<path d="${rafD}" fill="#2a1c13"/><path d="${rafL}" stroke="#c07a44" stroke-width="1.2" opacity=".35"/></g>`);
  // 中间一道横梁（看得到底面，底面受火光）
  const cb = 1.17, cbY = 390 - (390 - BW.t) * cb, cbL = 760 - 430 * cb, cbR = 760 + 340 * cb;
  defs.push(lg('cbeam', [[0, '#120d0a'], [.7, '#2a1c13'], [1, '#3a2618']]));
  defs.push(lg('cbeamU', [[0, '#5a3a24'], [.6, '#9a6038'], [1, '#c98048']], 0, 0, 1, 0));
  b.push(`<path d="${poly([[cbL, cbY], [cbR, cbY], [cbR, cbY + 46], [cbL, cbY + 46]])}" fill="url(#cbeam)"/>`);
  b.push(`<path d="${poly([[cbL, cbY + 46], [cbR, cbY + 46], [cbR - 4, cbY + 56], [cbL + 6, cbY + 56]])}" fill="url(#cbeamU)"/>`);
  b.push(`<path d="M${r1(cbL)} ${r1(cbY + 56)}L${r1(cbR)} ${r1(cbY + 56)}" stroke="#0d0b0a" stroke-width="2" opacity=".5"/>`);
  // 墙与天花交界的檩子（沿侧墙往里收）
  const plate = (p, sgn) => { const a = [p[0], p[1] - 6], c = [p[0], p[1] + 10]; return poly([a, c, ext(c, S), ext(a, S)]); };
  b.push(`<path d="${plate(TL)}${plate(TR)}" fill="#24180f"/><path d="M${P(TL[0], TL[1] + 10)}L${P(...ext([TL[0], TL[1] + 10], S))}M${P(TR[0], TR[1] + 10)}L${P(...ext([TR[0], TR[1] + 10], S))}" stroke="#b9764a" stroke-width="1.2" opacity=".4"/>`);
  b.push(`<rect x="${BW.l}" y="${BW.t - 8}" width="${BW.r - BW.l}" height="18" fill="#24180f"/><path d="M${BW.l} ${BW.t + 10}H${BW.r}" stroke="#c07a44" stroke-width="1.2" opacity=".45"/>`);
  // 墙角立柱
  defs.push(lg('cpL', [[0, '#120d0a'], [.6, '#2a1c13'], [1, '#7a4a2c']], 0, 0, 1, 0), lg('cpR', [[0, '#a86a3e'], [.35, '#5a3a24'], [1, '#1a120d']], 0, 0, 1, 0));
  b.push(`<rect x="320" y="${BW.t}" width="18" height="452" fill="url(#cpL)"/><rect x="1090" y="${BW.t}" width="20" height="452" fill="url(#cpR)"/>`);

  // 左墙小窗：窗棂、窗洞的厚度、外面的月夜
  const w0 = [30, 134], w1 = [175, 185], w2 = [175, 320], w3 = [30, 303];
  defs.push(lg('sky', [[0, '#4a5e70'], [.5, '#2b3a4a'], [1, '#1c2430']]));
  defs.push(`<clipPath id="win"><path d="${poly([w0, w1, w2, w3])}"/></clipPath>`);
  b.push(`<path d="${poly([[w0[0] - 10, w0[1] - 10], [w1[0] + 10, w1[1] - 6], [w2[0] + 10, w2[1] + 7], [w3[0] - 10, w3[1] + 10]])}" fill="#1a120d"/>`);
  b.push(`<g clip-path="url(#win)"><rect x="0" y="100" width="200" height="240" fill="url(#sky)"/>`);
  b.push(`<circle cx="70" cy="178" r="30" fill="#dfe6ea"/><circle cx="70" cy="178" r="48" fill="#dfe6ea" opacity=".18"/>`);
  b.push(`<path d="M20 300L60 262L84 276L120 240L160 266L190 250L190 340L20 340Z" fill="#141a22"/>`);
  b.push(`<path d="M20 210Q70 196 112 214M60 205l-8 -12M78 203l4 -14M96 208l10 -10" stroke="#141a22" stroke-width="3" fill="none"/>`);
  // 窗洞上沿和远侧的厚度（墙有体积）
  b.push(`<path d="${poly([w0, w1, [w1[0] - 12, w1[1] + 10], [w0[0], w0[1] + 12]])}" fill="#1c2430"/>`);
  b.push(`<path d="${poly([w1, w2, [w2[0] - 12, w2[1] - 3], [w1[0] - 12, w1[1] + 10]])}" fill="#2b3a4a"/></g>`);
  // 窗棂
  let mu = '';
  for (const x of [66, 102, 138]) { const ty = w0[1] + (w1[1] - w0[1]) * (x - 30) / 145, by = w3[1] + (w2[1] - w3[1]) * (x - 30) / 145; mu += poly([[x - 2.5, ty], [x + 2.5, ty], [x + 2.5, by], [x - 2.5, by]]); }
  const mid = t => [30 + 145 * t, (w0[1] + w3[1]) / 2 + ((w1[1] + w2[1]) / 2 - (w0[1] + w3[1]) / 2) * t];
  mu += poly([[mid(0)[0], mid(0)[1] - 2.5], [mid(1)[0], mid(1)[1] - 2.5], [mid(1)[0], mid(1)[1] + 2.5], [mid(0)[0], mid(0)[1] + 2.5]]);
  b.push(`<path d="${mu}" fill="#140e0b"/><path d="M68.5 150V306M104.5 162V310M140.5 174V314" stroke="#a9bccb" stroke-width="1" opacity=".55"/>`);
  b.push(`<path d="${poly([w0, w1, w2, w3])}" fill="none" stroke="#2a1c13" stroke-width="7"/><path d="M${P(...w3)}L${P(...w2)}" stroke="#7d93a6" stroke-width="1.5" opacity=".6"/>`);
  // 窗下墙面被月光擦亮一点
  b.push(`<path d="${poly([[30, 312], [175, 328], [175, 420], [30, 420]])}" fill="#7d93a6" opacity=".08" filter="url(#b8)"/>`);

  // 地面：木板汇向灭点，横缝错开
  b.push(`<path d="${poly(FLOOR)}" fill="url(#Lf)"/>`);
  let pl = '', tone = '', cross = '';
  const xsB = []; for (let x = -1400; x <= 2900; x += 58) xsB.push(x);
  for (let i = 0; i < xsB.length - 1; i++) {
    const a = [xsB[i], BW.b], c = [xsB[i + 1], BW.b];
    pl += `M${P(...a)}L${P(...ext(a, S))}`;
    if (rnd() < .5) tone += poly([a, c, ext(c, S), ext(a, S)]);
    let s0 = 1 + rr(0, .3);
    while (s0 < 3.2) { const s1 = s0 + rr(.35, .8); const p1 = ext(a, s1), p2 = ext(c, s1); cross += `M${P(...p1)}L${P(...p2)}`; s0 = s1; }
  }
  b.push(`<g clip-path="url(#floor)"><path d="${tone}" fill="#000" opacity=".12"/><path d="${pl}" stroke="#0a0706" stroke-width="1.6" opacity=".55"/><path d="${cross}" stroke="#0a0706" stroke-width="1.2" opacity=".45"/>`);
  // 板缝靠火一侧的亮边
  let plL = '';
  for (let i = 0; i < xsB.length; i++) { const a = [xsB[i] + 2, BW.b]; plL += `M${P(...ext(a, 1.2))}L${P(...ext(a, 2.2))}`; }
  b.push(`<path d="${plL}" stroke="#e08a48" stroke-width="1" opacity=".12"/>`);
  b.push(`<rect x="-80" y="590" width="1760" height="380" filter="url(#mott2)" opacity=".12"/>`);
  b.push(`<rect x="-80" y="590" width="1760" height="380" fill="url(#flShade)"/></g>`);
  // 墙脚接触阴影（AO）
  b.push(`<path d="M${BW.l} ${BW.b}H${BW.r}M${P(...BL)}L${P(...ext(BL, S))}M${P(...BR)}L${P(...ext(BR, S))}" stroke="#0a0706" stroke-width="14" opacity=".5" filter="url(#b8)"/>`);
  b.push(`<path d="M${BW.l} ${BW.b}H${BW.r}" stroke="#0a0706" stroke-width="3" opacity=".6"/>`);
  return svg(defs.join(''), b.join('\n'));
}

/* ════════════════ mid：靠后墙的陈设 ════════════════ */
function mid() {
  const defs = [], b = [];
  defs.push(shadowF('msh', 5, .55), blurF('mb2', 2));
  defs.push(`<radialGradient id="jar" cx=".7" cy=".62" r=".75"><stop offset="0" stop-color="#b9764a"/><stop offset=".35" stop-color="#7a4a2c"/><stop offset=".8" stop-color="#2e1f16"/><stop offset="1" stop-color="#1a1210"/></radialGradient>`);
  defs.push(`<radialGradient id="jar2" cx=".72" cy=".6" r=".8"><stop offset="0" stop-color="#9a6a4a"/><stop offset=".4" stop-color="#5a3a28"/><stop offset="1" stop-color="#1a1210"/></radialGradient>`);
  defs.push(`<radialGradient id="ball" cx=".68" cy=".62" r=".7"><stop offset="0" stop-color="#f6dcb0"/><stop offset=".5" stop-color="#c9b89c"/><stop offset="1" stop-color="#4a4036"/></radialGradient>`);
  const items = [];
  // 两只大陶瓮靠着后墙
  const jarD = (cx, by, w, h) => `M${cx - w * .22} ${by - h}L${cx + w * .22} ${by - h}L${cx + w * .26} ${by - h * .93}C${cx + w * .62} ${by - h * .78} ${cx + w * .56} ${by - h * .2} ${cx + w * .3} ${by}L${cx - w * .3} ${by}C${cx - w * .56} ${by - h * .2} ${cx - w * .62} ${by - h * .78} ${cx - w * .26} ${by - h * .93}Z`;
  items.push(`<path d="${jarD(800, 602, 118, 128)}" fill="url(#jar)"/>`);
  items.push(`<path d="${jarD(878, 606, 78, 76)}" fill="url(#jar2)"/>`);
  // 架子与线绞
  let shelf = `<path d="M752 300H976V308H752Z" fill="#2a1c13"/><path d="M752 308H976L972 313H756Z" fill="#a86a3e"/><path d="M770 308l6 26M958 308l-6 26" stroke="#24180f" stroke-width="5"/>`;
  for (const [x, r] of [[792, 15], [822, 13], [852, 16], [818, 10]]) {
    const cy = 300 - r - (x === 818 ? 24 : 0);
    shelf += `<circle cx="${x}" cy="${cy}" r="${r}" fill="url(#ball)"/><path d="M${x - r * .9} ${cy - r * .3}Q${x} ${cy + r * .5} ${x + r * .8} ${cy - r * .6}M${x - r * .7} ${cy + r * .6}Q${x - r * .1} ${cy - r * .6} ${x + r * .9} ${cy + r * .2}M${x - r * .2} ${cy - r}Q${x + r * .3} ${cy} ${x + r * .1} ${cy + r}" stroke="#7a6a58" stroke-width=".8" fill="none" opacity=".7"/>`;
  }
  shelf += `<path d="M868 300C900 300 900 286 884 282C870 280 862 292 888 298" stroke="#d9cdb6" stroke-width="1" fill="none" opacity=".7"/>`;
  shelf += `<path d="M914 300C906 288 910 270 926 268C942 270 946 288 938 300Z" fill="url(#jar2)"/>`;
  items.push(shelf);
  // 墙角斜靠的柴枝
  items.push(`<path d="M1098 616L1150 470M1112 618L1172 480M1124 620L1160 500" stroke="#2a1c13" stroke-width="7" stroke-linecap="round"/><path d="M1096 614L1148 468M1110 616L1170 478" stroke="#a86a3e" stroke-width="1.4" opacity=".7"/>`);
  // 后墙上挂的一只葫芦瓢
  items.push(`<path d="M985 352V366" stroke="#2a1c13" stroke-width="1.5"/><path d="M985 366C973 366 976 384 970 394C960 410 968 432 986 432C1004 432 1012 410 1000 394C994 384 997 366 985 366Z" fill="url(#jar)"/>`);
  const g = items.join('\n');
  // 先画它们被火光投到墙上的影子（向左上）
  b.push(`<g transform="translate(${F[0]} ${F[1]}) scale(1.14) translate(${-F[0]} ${-F[1]})" filter="url(#msh)">${g}</g>`);
  b.push(g);
  // 罐底接触阴影
  b.push(`<ellipse cx="830" cy="603" rx="110" ry="8" fill="#0a0706" opacity=".6" filter="url(#mb2)"/>`);
  b.push(`<path d="M846 492C860 520 862 570 848 600M908 548C916 570 914 590 906 604" stroke="#ffb35c" stroke-width="1.4" fill="none" opacity=".55"/>`);
  return svg(defs.join(''), b.join('\n'));
}

/* ════════════════ main：织机、火塘、草药 ════════════════ */
function hearth() {
  const defs = [], b = [];
  const C = [1040, 722], RX = 136, RY = 40;
  defs.push(`<radialGradient id="pool" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb35c" stop-opacity=".42"/><stop offset=".45" stop-color="#e07a3a" stop-opacity=".16"/><stop offset="1" stop-color="#e07a3a" stop-opacity="0"/></radialGradient>`);
  defs.push(`<radialGradient id="pit" cx=".5" cy=".42" r=".55"><stop offset="0" stop-color="#e07a3a"/><stop offset=".35" stop-color="#a04a20"/><stop offset=".7" stop-color="#4a2014"/><stop offset="1" stop-color="#1a0f0b"/></radialGradient>`);
  defs.push(lg('stB', [[0, '#ffc27a'], [.35, '#c07a44'], [1, '#5a3424']]));
  defs.push(lg('stF', [[0, '#c98048'], [.18, '#4a3024'], [1, '#1a1210']]));
  defs.push(lg('fl1', [[0, '#a04a20', 0], [.25, '#c0582a', .7], [1, '#e07a3a', .95]]));
  defs.push(lg('fl2', [[0, '#e07a3a', 0], [.3, '#ffb35c', .85], [1, '#ffcf7a']]));
  defs.push(lg('fl3', [[0, '#ffd98a', .2], [.5, '#ffe6a8'], [1, '#fff6dc']]));
  defs.push(blurF('hb1', 1.7), blurF('hb3', 3), blurF('hb8', 9));
  // 地上的火光光池
  b.push(`<ellipse cx="1030" cy="728" rx="380" ry="105" fill="url(#pool)"/>`);
  // 火塘坑
  b.push(`<ellipse cx="${C[0]}" cy="${C[1]}" rx="${RX - 14}" ry="${RY - 9}" fill="url(#pit)"/>`);
  const stones = [];
  const N = 19;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2 + rr(-.08, .08), sn = Math.sin(a);
    const x = C[0] + RX * Math.cos(a), y = C[1] + RY * sn;
    const sc = .8 + .4 * (sn + 1) / 2, w = rr(34, 46) * sc, h = rr(20, 28) * sc;
    stones.push({ x, y, w, h, sn, a });
  }
  const stoneD = s => { const { x, y, w, h } = s; return `M${r1(x - w / 2)} ${r1(y)}C${r1(x - w / 2)} ${r1(y - h * .9)} ${r1(x - w * .2)} ${r1(y - h)} ${r1(x + rr(-3, 3))} ${r1(y - h)}C${r1(x + w * .3)} ${r1(y - h)} ${r1(x + w / 2)} ${r1(y - h * .7)} ${r1(x + w / 2)} ${r1(y)}C${r1(x + w * .3)} ${r1(y + h * .32)} ${r1(x - w * .3)} ${r1(y + h * .32)} ${r1(x - w / 2)} ${r1(y)}Z`; };
  const back = stones.filter(s => s.sn < -.15).sort((p, q) => p.y - q.y), front = stones.filter(s => s.sn >= -.15).sort((p, q) => p.y - q.y);
  b.push(`<path d="${back.map(stoneD).join('')}" fill="url(#stB)"/>`);
  b.push(`<path d="${back.map(s => `M${r1(s.x - s.w * .4)} ${r1(s.y - s.h * .82)}Q${r1(s.x)} ${r1(s.y - s.h * 1.05)} ${r1(s.x + s.w * .4)} ${r1(s.y - s.h * .7)}`).join('')}" stroke="#ffd98a" stroke-width="1.2" fill="none" opacity=".6"/>`);
  // 炭火、余烬
  let em = '';
  for (let i = 0; i < 40; i++) { const t = rnd() * Math.PI * 2, r = Math.sqrt(rnd()); em += `M${r1(C[0] + Math.cos(t) * r * 100)} ${r1(C[1] + 4 + Math.sin(t) * r * 22)}h${r1(rr(2, 6))}v${r1(rr(1.5, 3))}h${r1(-rr(2, 6))}Z`; }
  b.push(`<path d="${em}" fill="#ffb35c" opacity=".75"/>`);
  // 柴：焦黑，裂缝里透红
  const logs = [[958, 740, 1082, 704], [1124, 742, 1004, 702], [1000, 748, 1066, 708], [1092, 728, 1040, 698]];
  b.push(`<path d="${logs.map(l => `M${l[0]} ${l[1]}L${l[2]} ${l[3]}`).join('')}" stroke="#1d1410" stroke-width="15" stroke-linecap="round"/>`);
  b.push(`<path d="${logs.map(l => `M${l[0]} ${l[1] - 6}L${l[2]} ${l[3] - 6}`).join('')}" stroke="#7a3a1c" stroke-width="3" stroke-linecap="round" opacity=".8"/>`);
  b.push(`<path d="${logs.map(l => `M${l[0]} ${l[1]}L${l[2]} ${l[3]}`).join('')}" stroke="#ff9a48" stroke-width="2" stroke-dasharray="5 9 2 12" opacity=".9"/>`);
  // 火焰
  const tongue = (x, base, w, h, lean) => `M${x - w / 2} ${base}C${x - w * .55} ${base - h * .35} ${x - w * .1 + lean * .3} ${base - h * .55} ${x - w * .12 + lean * .6} ${base - h * .75}C${x + lean * .7} ${base - h * .88} ${x + lean} ${base - h * .95} ${x + lean * 1.1} ${base - h}C${x + w * .2 + lean * .5} ${base - h * .72} ${x + w * .45} ${base - h * .6} ${x + w * .38} ${base - h * .4}C${x + w * .55} ${base - h * .3} ${x + w * .52} ${base - h * .1} ${x + w / 2} ${base}Z`;
  b.push(`<ellipse cx="1040" cy="660" rx="90" ry="70" fill="#ff9a48" opacity=".35" filter="url(#hb8)"/>`);
  let o1 = '', o2 = '', o3 = '';
  for (const [x, w, h, l] of [[982, 50, 84, -16], [1006, 62, 128, -10], [1036, 74, 168, 4], [1066, 60, 140, 14], [1098, 46, 92, 18], [1050, 40, 196, 10]]) o1 += tongue(x, 718, w, h, l);
  for (const [x, w, h, l] of [[1000, 48, 92, -10], [1030, 62, 132, -2], [1062, 50, 112, 10], [1086, 36, 70, 12]]) o2 += tongue(x, 716, w, h, l);
  for (const [x, w, h, l] of [[1022, 40, 74, -4], [1048, 44, 90, 6]]) o3 += tongue(x, 716, w, h, l);
  b.push(`<path d="${o1}" fill="#c0582a" opacity=".55" filter="url(#hb3)"/>`);
  b.push(`<g filter="url(#hb1)"><path d="${o1}" fill="url(#fl1)"/><path d="${o2}" fill="url(#fl2)"/><path d="${o3}" fill="url(#fl3)"/></g>`);
  b.push(`<path d="${tongue(1058, 532, 12, 26, 4)}${tongue(1016, 566, 10, 20, -3)}" fill="#ffb35c" opacity=".7" filter="url(#hb1)"/>`);
  // 烟
  b.push(`<path d="M1046 566C1030 530 1066 496 1046 456C1030 424 1054 392 1044 360" stroke="#9a8a80" stroke-width="16" fill="none" opacity=".06" filter="url(#hb8)"/>`);
  // 前排石头（背光，只有顶边亮）
  b.push(`<path d="${front.map(stoneD).join('')}" fill="url(#stF)"/>`);
  b.push(`<path d="${front.map(s => `M${r1(s.x - s.w * .42)} ${r1(s.y - s.h * .78)}Q${r1(s.x)} ${r1(s.y - s.h * 1.04)} ${r1(s.x + s.w * .42)} ${r1(s.y - s.h * .72)}`).join('')}" stroke="#e08a48" stroke-width="2" fill="none" opacity=".8"/>`);
  b.push(`<path d="${front.map(s => `M${r1(s.x - s.w * .35)} ${r1(s.y - s.h * .1)}Q${r1(s.x)} ${r1(s.y + s.h * .22)} ${r1(s.x + s.w * .4)} ${r1(s.y - s.h * .05)}`).join('')}" stroke="#0a0706" stroke-width="3" fill="none" opacity=".5"/>`);
  b.push(`<ellipse cx="${C[0]}" cy="${C[1] + RY + 6}" rx="${RX + 12}" ry="10" fill="#0a0706" opacity=".55" filter="url(#hb3)"/>`);
  return { defs: defs.join(''), body: b.join('\n') };
}

function herbs() {
  const defs = [], b = [], sh = [];
  defs.push(shadowF('hsh', 2, .88));
  const N1 = [1104, 180], N2 = [1522, 98], Cq = [1300, 236];
  const q = t => [(1 - t) ** 2 * N1[0] + 2 * (1 - t) * t * Cq[0] + t * t * N2[0], (1 - t) ** 2 * N1[1] + 2 * (1 - t) * t * Cq[1] + t * t * N2[1]];
  const rope = `M${P(...N1)}Q${P(...Cq)} ${P(...N2)}`;
  const kinds = [
    { leaf: ['#4f6f58', '#2f4a3c', '#6a7f58'], stem: '#3a3022' },
    { leaf: ['#8a6a3b', '#6a4a2a', '#a07a48'], stem: '#4a3422' },
    { leaf: ['#5a6a4a', '#3f5444', '#7d8a6a'], stem: '#3a3022', flower: '#c9c2d6' },
  ];
  const ts = [.07, .2, .34, .48, .62, .76, .9];
  const groups = [];
  ts.forEach((t, bi) => {
    const [x, y] = q(t), k = (x - 760) / 340, len = 74 * k, kd = kinds[bi % 3];
    const T = [x, y + 7 * k];
    let stems = '', leaves = {}, flw = '', rim = '';
    const n = 8;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1) - .5, ex = x + u * 36 * k + rr(-3, 3) * k, ey = T[1] + len * rr(.82, 1);
      stems += `M${P(...T)}Q${P(x + u * 10 * k, T[1] + len * .4)} ${P(ex, ey)}`;
      for (let j = 0; j < 5; j++) {
        const f = .3 + j * .15, px = T[0] + (ex - T[0]) * f * f * .9 + u * 6 * k * f, py = T[1] + (ey - T[1]) * f;
        const side = j % 2 ? 1 : -1, ll = rr(8, 12) * k, lw = 3.4 * k;
        const tx = px + side * ll * .55, ty = py + ll * .8;
        const c = kd.leaf[Math.floor(rnd() * 3)];
        leaves[c] = (leaves[c] || '') + `M${P(px, py)}Q${P(px + side * lw * 1.4, py + ll * .25)} ${P(tx, ty)}Q${P(px - side * lw * .3, py + ll * .6)} ${P(px, py)}Z`;
        if (side < 0 && rnd() < .6) rim += `M${P(px, py)}Q${P(px - lw * 1.2, py + ll * .3)} ${P(tx, ty)}`;
      }
      if (kd.flower) for (let j = 0; j < 3; j++) { const fx = ex + rr(-4, 4) * k, fy = ey - j * 5 * k; flw += `M${r1(fx)} ${r1(fy)}m-${r1(2 * k)} 0a${r1(2 * k)} ${r1(2 * k)} 0 1 0 ${r1(4 * k)} 0a${r1(2 * k)} ${r1(2 * k)} 0 1 0 -${r1(4 * k)} 0`; }
    }
    let g = `<path d="M${P(x, y)}L${P(...T)}" stroke="#2a1d16" stroke-width="${r1(1.2 * k)}"/>`;
    g += `<path d="${stems}" stroke="${kd.stem}" stroke-width="${r1(1.1 * k)}" fill="none"/>`;
    for (const c in leaves) g += `<path d="${leaves[c]}" fill="${c}"/>`;
    if (flw) g += `<path d="${flw}" fill="${kd.flower}" opacity=".85"/>`;
    g += `<path d="${rim}" stroke="#e08a48" stroke-width="${r1(.9 * k)}" fill="none" opacity=".55"/>`;
    g += `<path d="M${P(T[0] - 4 * k, T[1])}h${r1(8 * k)}v${r1(5 * k)}h${r1(-8 * k)}Z" fill="#8a3a2a"/><path d="M${P(T[0] - 4 * k, T[1] + 5 * k)}h${r1(8 * k)}" stroke="#d07a4a" stroke-width="1" opacity=".6"/>`;
    groups.push({ id: 'hb' + bi, g, T, k });
  });
  defs.push(groups.map(o => `<g id="${o.id}">${o.g}</g>`).join(''));
  // 影子：沿"火→草药"方向推开并拉长
  for (const o of groups) {
    const dx = o.T[0] - F[0], dy = o.T[1] - F[1], l = Math.hypot(dx, dy), off = 34 * o.k;
    const ox = dx / l * off, oy = dy / l * off;
    sh.push(`<use href="#${o.id}" transform="translate(${r1(o.T[0] + ox)} ${r1(o.T[1] + oy)}) rotate(${r1(-8 - o.k * 3)}) scale(1.1 1.4) translate(${r1(-o.T[0])} ${r1(-o.T[1])})" filter="url(#hsh)"/>`);
  }
  b.push(`<path d="${rope}" stroke="#000" stroke-width="2" fill="none" transform="translate(12 -22)" filter="url(#hsh)"/>`);
  b.push(sh.join(''));
  b.push(`<path d="${rope}" stroke="#5a3a24" stroke-width="2.4" fill="none"/><path d="${rope}" stroke="#d08a4a" stroke-width=".8" fill="none" opacity=".6" transform="translate(0 1)"/>`);
  b.push(`<circle cx="${N1[0]}" cy="${N1[1]}" r="3.5" fill="#2a1c13"/><circle cx="${N2[0]}" cy="${N2[1]}" r="5" fill="#2a1c13"/>`);
  b.push(groups.map(o => `<use href="#${o.id}"/>`).join(''));
  return { defs: defs.join(''), body: b.join('\n') };
}

function main() {
  const lo = loom(), he = hearth(), hr = herbs();
  return svg(lo.defs + he.defs + hr.defs, [hr.body, lo.body, he.body].join('\n'));
}

/* ════════════════ front：框景（会被放大 ~8% 并虚化） ════════════════ */
function front() {
  const defs = [], b = [];
  defs.push(lg('gauze', [[0, '#dfe6ea', .34], [.6, '#a9bccb', .26], [1, '#7d93a6', .1]]));
  defs.push(lg('fbeam', [[0, '#0b0908'], [.75, '#15100d'], [.9, '#3a2014'], [1, '#6a3a20']]));
  defs.push(lg('bask', [[0, '#0b0908'], [.75, '#15100d'], [1, '#3a2218']], 0, 0, 1, 0));
  defs.push(`<radialGradient id="fjar" cx=".15" cy=".55" r=".8"><stop offset="0" stop-color="#6a3a20"/><stop offset=".3" stop-color="#2a1a12"/><stop offset="1" stop-color="#0b0908"/></radialGradient>`);
  // 左上垂下的一角纱帘，被月光从后面打亮，束在左边（挂在一根细竿上）
  b.push(`<path d="M-120 58L300 72" stroke="#120d0a" stroke-width="9" stroke-linecap="round"/><path d="M-120 62L300 76" stroke="#7d93a6" stroke-width="1.5" opacity=".4"/>`);
  b.push(`<path d="M-120 60C0 64 120 68 236 74C226 150 186 214 132 264C104 292 90 320 92 348C74 362 56 370 30 374C10 470 22 560 60 650C20 660 -40 664 -120 660Z" fill="url(#gauze)"/>`);
  b.push(`<path d="M-30 64C-24 200 0 300 34 372M40 68C40 190 50 280 70 350M120 70C110 170 96 240 84 320M190 72C170 150 140 204 110 252M30 380C26 470 34 560 52 646M0 380C-10 470 -6 560 10 656" stroke="#eaf1f4" stroke-width="2" fill="none" opacity=".35"/>`);
  b.push(`<path d="M236 74C226 150 186 214 132 264C104 292 90 320 92 348" stroke="#eaf1f4" stroke-width="2.4" fill="none" opacity=".6"/>`);
  b.push(`<path d="M20 354C46 354 78 358 96 364L92 384C72 378 44 376 18 378Z" fill="#7a3a28" opacity=".9"/><path d="M60 380C62 412 56 442 50 468M72 380C78 406 80 432 76 452" stroke="#7a3a28" stroke-width="2" fill="none"/>`);
  // 左下：近处的线筐，筐里插着纺锤、放着线团
  b.push(`<path d="M150 812L330 708M206 820L270 680M260 826L430 760" stroke="#1d1611" stroke-width="5" stroke-linecap="round"/>`);
  b.push(`<ellipse cx="300" cy="726" rx="16" ry="6" fill="#2a1d16"/><ellipse cx="262" cy="700" rx="13" ry="5" fill="#2a1d16"/><ellipse cx="392" cy="782" rx="14" ry="5" fill="#2a1d16"/>`);
  b.push(`<path d="M316 726A16 6 0 0 1 300 732M275 700A13 5 0 0 1 262 705M406 782A14 5 0 0 1 392 787M330 708L150 812M430 760L260 826" stroke="#e08a48" stroke-width="1.5" fill="none" opacity=".6"/>`);
  b.push(`<circle cx="120" cy="800" r="40" fill="#4a4036"/><circle cx="196" cy="806" r="32" fill="#6a5a48"/><circle cx="56" cy="812" r="30" fill="#2e2620"/>`);
  b.push(`<path d="M86 784Q120 820 156 790M90 812Q124 778 158 808M170 792Q196 830 224 798M172 818Q196 784 226 812" stroke="#3a3026" stroke-width="1.5" fill="none" opacity=".7"/><path d="M150 778A40 40 0 0 1 160 812M218 790A32 32 0 0 1 226 818" stroke="#ffb35c" stroke-width="2" fill="none" opacity=".55"/>`);
  b.push(`<path d="M-120 820C-80 794 120 786 270 790C330 792 352 800 356 812C362 880 340 940 320 1000H-120Z" fill="url(#bask)"/>`);
  let wv = '';
  for (let x = -100; x < 350; x += 15) wv += `M${x} ${r1(810 + Math.abs(x - 120) * .02)}L${x + 12 - (x - 120) * .08} 1000`;
  let wh = '';
  for (let y = 828; y < 1000; y += 14) wh += `M-120 ${y}C40 ${y - 6} 240 ${y - 6} ${r1(356 - (y - 812) * .2)} ${y}`;
  b.push(`<path d="${wv}" stroke="#2e231a" stroke-width="2.2" opacity=".85"/><path d="${wh}" stroke="#0b0908" stroke-width="1.5" fill="none" opacity=".7"/>`);
  b.push(`<path d="M-120 820C-80 794 120 786 270 790C330 792 352 800 356 812" stroke="#a06034" stroke-width="4" fill="none" opacity=".35"/><path d="M356 812C362 880 340 940 320 1000" stroke="#e08a48" stroke-width="3" fill="none" opacity=".35"/>`);
  // 右下：近处一只陶瓮的轮廓，左缘被火光勾亮
  b.push(`<path d="M1560 1000C1520 940 1520 860 1580 820C1600 806 1620 800 1640 798H1720V1000Z" fill="url(#fjar)"/>`);
  b.push(`<path d="M1562 990C1526 930 1530 862 1584 822" stroke="#e08a48" stroke-width="3" fill="none" opacity=".55"/>`);
  return svg(defs.join(''), b.join('\n'));
}

const layers = {
  layers: [
    { name: 'room', depth: 0.42, blur: 0.5 },
    { fog: true, depth: 0.55, top: 20, height: 300, color: '#6a4a36', opacity: 0.14, speed: 6, seed: 3 },
    { name: 'mid', depth: 0.7, blur: 0.3 },
    { fog: true, depth: 0.85, top: 360, height: 260, color: '#8a5a3b', opacity: 0.05, speed: 9, seed: 5 },
    { name: 'main', depth: 1 },
    { fog: true, depth: 1.06, top: 640, height: 220, color: '#7a5a44', opacity: 0.1, speed: 14, seed: 7 },
    { name: 'front', depth: 1.8, blur: 3, front: true },
  ],
  glows: [
    { x: 1040, y: 650, r: 300, color: '#ffb35c', opacity: 0.45, flicker: 0.55, depth: 1 },
    { x: 1040, y: 680, r: 110, color: '#ffd98a', opacity: 0.55, flicker: 0.6, depth: 1 },
    { x: 1000, y: 520, r: 460, color: '#e07a3a', opacity: 0.13, flicker: 0.45, depth: 0.42 },
    { x: 100, y: 230, r: 150, color: '#a9bccb', opacity: 0.3, flicker: 0, depth: 0.42 },
    { x: 420, y: 400, r: 170, color: '#dfe6ea', opacity: 0.1, flicker: 0, depth: 1 },
  ],
  rays: [
    { x: 104, y: 232, angle: 114, spread: 24, length: 900, color: '#bfd0dc', opacity: 0.14, depth: 0.6 },
  ],
  vignette: 1, grain: 0.13,
};

const out = { 'room.svg': room(), 'mid.svg': mid(), 'main.svg': main(), 'front.svg': front(), 'layers.json': JSON.stringify(layers, null, 2) + '\n' };
for (const [f, s] of Object.entries(out)) { writeFileSync(join(DIR, f), s); console.log(f, (s.length / 1024).toFixed(1) + 'KB'); }
