/* 白泽图 · 全身人物小人（横版行走用）
 * BZ.Figure.make(id[, opts]) → <div class="fig fig-<id>">，锚点 = 脚底中心
 *   状态类：.walk 行走 / .left 面朝左 / .hl 高亮
 *   opts.moon: 'right'(默认) | 'left'  月光边光从哪一侧来
 *   BZ.Figure.base：立绘路径前缀（tools/ 下预览时设为 '../'）
 * 头部直接复用 assets/portraits/<id>.svg（按脖颈裁切），身体为参数化手绘 SVG。
 * 动画全部在 css/figures.css 里，用 CSS 关键帧驱动内联 SVG 的 <g>。
 */
(function () {
  'use strict';
  var BZ = window.BZ = window.BZ || {};

  var INK = '#1a1414', SW = 1.2;
  var VBW = 220, PADT = 34, PADB = 16;
  var uid = 0;

  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16);
    function c(v) { return Math.max(0, Math.min(255, Math.round(v * k))); }
    return '#' + ((1 << 24) | (c(n >> 16) << 16) | (c(n >> 8 & 255) << 8) | c(n & 255)).toString(16).slice(1);
  }
  function r1(s) { return s.replace(/-?\d+\.\d{2,}/g, function (m) { return String(Math.round(+m * 10) / 10); }); }
  function pth(d, fill, ex) {
    return '<path d="' + d + '" fill="' + fill + '"' + (ex === undefined ? ' stroke="' + INK + '" stroke-width="' + SW + '" stroke-linejoin="round"' : ex) + '/>';
  }
  function line(d, col, w, op) {
    return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (op ? ' opacity="' + op + '"' : '') + '/>';
  }

  /* ---------- 角色设定 ----------
   * H 总高；s 立绘缩放；top 立绘中头顶的 y；cut 立绘裁切线（脖颈）；clip 立绘坐标下的裁切形
   * torso 领口→腰；hipD 腰→胯；hem 下摆 y（离地，负数）；sh 肩半宽；nw 颈半宽
   */
  var C = {
    aqi: {
      H: 330, s: 0.29, top: 55, clip: 'M140 0H485V452H140Z',
      torso: 58, hipD: 22, hem: -86, sh: 28, nw: 8, hemW: 39, tw: 17, kw: 13, aw: 10.5, footH: 8, footL: 13,
      coat: '#b9825a', collar: '#2a1d16', collarIn: '#b8322a', belt: '#2a1d16', trouser: '#8a5a3b',
      wrap: '#b8a17e', shoe: '#2a1d16', skin: '#ece8ee', wp: '0.55s'
    },
    laosang: {
      H: 360, s: 0.285, top: 42,
      clip: 'M140 0H460V452H360L358 560L360 640L342 652L326 612L320 690L302 704L286 692L280 610L268 656L238 642L240 560L242 452H140Z',
      torso: 66, hipD: 24, hem: -14, sh: 31, nw: 8.5, hemW: 40, tw: 16, kw: 13, aw: 11, footH: 8, footL: 14,
      coat: '#2e211a', collar: '#8a5a3b', belt: '#8a5a3b', trouser: '#2a1d16', wrap: '#5a4636',
      shoe: '#1d1512', skin: '#d8cfcb', robe: 1, wide: 1, lean: 3, st: 0.62, wp: '0.66s'
    },
    douzi: {
      H: 230, s: 0.25, top: 32, clip: 'M150 0H450V444H326V452H274V444H150Z',
      torso: 38, hipD: 12, hem: -50, sh: 21, nw: 6.5, hemW: 28, tw: 13, kw: 10.5, aw: 9, footH: 7, footL: 10,
      coat: '#b9825a', collar: '#b8322a', belt: '#8a5a3b', trouser: '#8a5a3b', wrap: '#e6dad2',
      shoe: '#b8322a', skin: '#ece8ee', bare: 1, kid: 1, st: 1.15, as: 1.2, wp: '0.42s'
    },
    shibo: {
      H: 365, s: 0.285, top: 50, clip: 'M140 0H460V452H140Z',
      torso: 70, hipD: 22, hem: -80, sh: 35, nw: 9, hemW: 44, tw: 19, kw: 15.5, aw: 13, footH: 10, footL: 15,
      coat: '#2a1d16', collar: '#8a5a3b', belt: '#5a3a26', trouser: '#3a2a20', wrap: '#8a5a3b',
      shoe: '#1d1512', skin: '#c9b3a2', furWrap: 1, wp: '0.6s'
    },
    aheng: {
      H: 345, s: 0.28, top: 72, clip: 'M145 0H475V478H372V452H228V478H145Z',
      torso: 60, hipD: 22, hem: -112, sh: 27, nw: 7.5, hemW: 36, tw: 15, kw: 12, aw: 10, footH: 8, footL: 13,
      coat: '#8f5e3e', collar: '#2a1d16', collarIn: '#b8322a', belt: '#2a1d16', trouser: '#3d2a1e',
      wrap: '#b19c7c', shoe: '#2a1d16', skin: '#ece8ee', skirt: '#3a2a22', st: 0.8, wp: '0.56s'
    },
    suiniang: {
      H: 365, s: 0.28, top: 48, clip: 'M100 0H500V400H374L332 440V452H268V440L226 400H100Z',
      torso: 66, hipD: 22, hem: -5, sh: 28, nw: 7.5, hemW: 42, tw: 14, kw: 11, aw: 9, footH: 7, footL: 13,
      coat: '#efe5cf', collar: '#b8322a', belt: '#dfe6ea', trouser: '#d9cdb4', wrap: '#d9cdb4',
      shoe: '#2a1d16', skin: '#ece8ee', robe: 1, wide: 2, as: 0.45, st: 0.55, fold: '#b9a98c', wp: '0.64s'
    },
    laoye: {
      H: 355, s: 0.285, top: 55, clip: 'M140 0H480V452H140Z',
      torso: 64, hipD: 22, hem: -86, sh: 33, nw: 9, hemW: 42, tw: 18, kw: 14.5, aw: 12.5, footH: 9, footL: 14,
      coat: '#2e211a', collar: '#8a5a3b', belt: '#6b5a44', trouser: '#3a2a20', wrap: '#7f6e5c',
      shoe: '#1d1512', skin: '#b39d8c', rolled: 1, wp: '0.56s'
    }
  };
  // 铜生：还没有专门的图，借老冶的身形换一身铜绿
  C.tongsheng = Object.assign({}, C.laoye, { H: 350, coat: '#2f4a3f', collar: '#6f8f74', trouser: '#2c3a33', skin: '#c2b6a6' });
  var IDS = ['aqi', 'laosang', 'douzi', 'shibo', 'aheng', 'suiniang', 'laoye', 'tongsheng'];

  function layout(o) {
    var L = {};
    L.neckY = -o.H + (452 - o.top) * o.s;
    L.cT = L.neckY + 0.5;
    L.shY = L.neckY + 6;
    L.wy = L.neckY + o.torso;
    L.hipY = L.wy + o.hipD;
    L.leg = -L.hipY - o.footH;
    L.T = L.leg * 0.5; L.S = L.leg - L.T;
    L.ua = (L.wy - L.shY) * (o.kid ? 0.6 : 0.62);
    L.fa = L.ua * 0.88;
    L.sw = o.kid ? 12 : (o.sh > 32 ? 16.5 : 15);
    L.hr = o.kid ? 4.6 : 5.4;
    return L;
  }

  /* ---------- 部件 ---------- */
  function legSVG(o, L, back) {
    var k = back ? 0.72 : 1;
    var tr = shade(o.robe ? o.coat : o.trouser, k * (o.robe ? 0.82 : 1)), wr = shade(o.robe ? o.coat : o.wrap, k * (o.robe ? 0.82 : 1)), sh = shade(o.shoe, k);
    var tw = o.tw, kw = o.kw, aw = o.aw, T = L.T, S = L.S, fh = o.footH, fl = o.footL;
    var thigh = pth('M' + (-tw / 2) + ' -8L' + (tw / 2) + ' -8L' + (kw / 2 + 0.5) + ' ' + (T + 2) + 'Q0 ' + (T + 5) + ' ' + (-kw / 2 - 0.5) + ' ' + (T + 2) + 'Z', tr);
    var shin = pth('M' + (-kw / 2) + ' -4L' + (kw / 2) + ' -4L' + (aw / 2) + ' ' + (S + 1) + 'L' + (-aw / 2) + ' ' + (S + 1) + 'Z', wr);
    var wl = '';
    if (o.bare) {
      // 豆子：短裤到膝，小腿光着
      shin = pth('M' + (-kw / 2 + 0.5) + ' -2L' + (kw / 2 - 0.5) + ' -2L' + (aw / 2) + ' ' + (S + 1) + 'L' + (-aw / 2) + ' ' + (S + 1) + 'Z', shade(o.skin, k * 0.92)) +
        pth('M' + (-kw / 2 - 1) + ' -6L' + (kw / 2 + 1) + ' -6L' + (kw / 2 + 0.5) + ' 5Q0 7 ' + (-kw / 2 - 0.5) + ' 5Z', tr);
    } else if (!o.robe) {
      // 行縢（绑腿）缠绕纹
      for (var y = 4; y < S - 2; y += o.furWrap ? 7 : 5.5) {
        var ww = kw / 2 - (kw - aw) / 2 * (y / S) - 1;
        wl += 'M' + (-ww) + ' ' + y + 'L' + ww + ' ' + (y + 3.2);
      }
      wl = line(wl, shade(o.furWrap ? '#2a1d16' : '#8a5a3b', k), 0.9, 0.75);
    }
    var foot = pth('M-4.5 -3C-6.5 1 -6.2 ' + fh + ' -3 ' + fh + 'L' + fl + ' ' + fh + 'C' + (fl + 2.6) + ' ' + fh + ' ' + (fl + 1.6) + ' ' + (fh - 4.6) + ' ' + (fl - 3) + ' ' + (fh - 5.6) + 'C' + (fl - 7) + ' ' + (fh - 6.6) + ' 5 -3.5 4.5 -3Z', sh) +
      line('M-4.5 ' + (fh - 1.2) + 'L' + (fl + 0.5) + ' ' + (fh - 1.2), shade('#0d0b0a', 1), 1.2, 0.6);
    return '<g class="f-th">' + thigh + '<g transform="translate(0 ' + T + ')"><g class="f-sh">' + shin + wl +
      '<g transform="translate(0 ' + S + ')">' + foot + '</g></g></g></g>';
  }

  function armSVG(o, L, back) {
    var k = back ? 0.72 : 1;
    var c = shade(o.coat, k), skin = shade(o.skin, k * 0.95);
    var sw = L.sw, ua = L.ua, fa = L.fa, hr = L.hr;
    // 上臂：只描两侧，顶端不描边，与肩部衣料融成一片
    var up = pth('M' + (-sw / 2 + 1) + ' -6Q' + (-sw / 2 - 0.5) + ' ' + (ua * 0.5) + ' ' + (-sw / 2 + 0.5) + ' ' + (ua + 2) + 'L' + (sw / 2 - 0.5) + ' ' + (ua + 2) + 'Q' + (sw / 2 + 0.5) + ' ' + (ua * 0.5) + ' ' + (sw / 2 - 1) + ' -6Q0 -10 ' + (-sw / 2 + 1) + ' -6Z', c, '') +
      line('M' + (-sw / 2 + 1.6) + ' -8Q' + (-sw / 2 - 0.5) + ' ' + (ua * 0.5) + ' ' + (-sw / 2 + 0.5) + ' ' + (ua + 2) + 'M' + (sw / 2 - 1.6) + ' -2Q' + (sw / 2 + 0.5) + ' ' + (ua * 0.5) + ' ' + (sw / 2 - 0.5) + ' ' + (ua + 2), INK, SW);
    var fore;
    if (o.wide === 2) {
      // 绥娘：长袖垂落，盖住手
      var w2 = sw + 9, f2 = fa + 12;
      var sl = 'L' + (-w2 / 2 - 1) + ' ' + (f2 - 3) + 'Q' + (-w2 / 2 + 2) + ' ' + (f2 + 3) + ' 0 ' + (f2 + 2) + 'Q' + (w2 / 2) + ' ' + (f2 + 1) + ' ' + (w2 / 2) + ' ' + (f2 - 5) + 'L' + (sw / 2 - 0.5);
      fore = pth('M' + (-sw / 2 + 0.5) + ' -6' + sl + ' -6Z', c, '') + line('M' + (-sw / 2 + 0.5) + ' 0' + sl + ' 0', INK, SW) +
        line('M' + (-w2 / 2 + 2) + ' ' + (f2 - 6) + 'Q0 ' + (f2 - 2) + ' ' + (w2 / 2 - 2) + ' ' + (f2 - 8), shade(o.fold, k), 0.8, 0.8) +
        line('M-1 4L-3 ' + (f2 - 8), shade(o.fold, k), 0.7, 0.6);
    } else if (o.rolled) {
      // 老冶：袖子挽到肘，露出熏黑的小臂
      var fw = sw - 4;
      fore = '<circle cx="0" cy="' + (fa + 3) + '" r="' + hr + '" fill="' + skin + '" stroke="' + INK + '" stroke-width="' + SW + '"/>' +
        pth('M' + (-fw / 2) + ' 0L' + (-fw / 2 + 1.2) + ' ' + (fa + 1) + 'L' + (fw / 2 - 1.2) + ' ' + (fa + 1) + 'L' + (fw / 2) + ' 0Z', skin) +
        '<ellipse cx="-1" cy="' + (fa * 0.55) + '" rx="3" ry="6" fill="#1a1414" opacity="0.22"/>' +
        pth('M' + (-sw / 2 - 0.5) + ' -4L' + (sw / 2 + 0.5) + ' -4L' + (sw / 2) + ' 4Q0 6 ' + (-sw / 2) + ' 4Z', shade('#3a2a20', k));
    } else {
      var w3 = sw + (o.wide ? 5 : 1.5), f3 = fa + (o.wide ? 3 : 0);
      fore = '<circle cx="0.5" cy="' + (f3 + 3.5) + '" r="' + hr + '" fill="' + skin + '" stroke="' + INK + '" stroke-width="' + SW + '"/>' +
        (o.kid ? line('M-3.6 ' + (f3 + 1.6) + 'Q0.5 ' + (f3 + 3.5) + ' 4.4 ' + (f3 + 1.4), '#b8322a', 1.4) : '') +
        pth('M' + (-sw / 2 + 0.5) + ' -6L' + (-w3 / 2) + ' ' + f3 + 'Q0 ' + (f3 + 3) + ' ' + (w3 / 2) + ' ' + f3 + 'L' + (sw / 2 - 0.5) + ' -6Z', c, '') +
        line('M' + (-sw / 2 + 0.5) + ' 0L' + (-w3 / 2) + ' ' + f3 + 'Q0 ' + (f3 + 3) + ' ' + (w3 / 2) + ' ' + f3 + 'L' + (sw / 2 - 0.5) + ' 0', INK, SW) +
        line('M' + (-w3 / 2 + 1) + ' ' + (f3 - 3) + 'Q0 ' + (f3 - 1) + ' ' + (w3 / 2 - 1) + ' ' + (f3 - 3), shade(o.collar, k), 1.2, 0.7);
    }
    var fold = line('M-1 ' + (ua * 0.25) + 'Q1 ' + (ua * 0.55) + ' -0.5 ' + (ua * 0.85), shade(o.fold || '#1a1414', 1), 0.7, 0.35);
    return '<g class="f-au">' + up + fold + '<g transform="translate(0 ' + ua + ')"><g class="f-af">' + fore + '</g></g></g>';
  }

  function torsoSVG(o, L) {
    var sh = o.sh, nw = o.nw, cT = L.cT, shY = L.shY, wy = L.wy, hw = o.hemW, hy = o.hem;
    var out = {};
    // 颈部与领口 V 字
    out.neck = pth('M' + (-nw + 0.5) + ' ' + (L.neckY - 8) + 'L' + (nw - 0.5) + ' ' + (L.neckY - 8) + 'L' + (nw - 0.5) + ' ' + (cT + 12) + 'L' + (-nw + 0.5) + ' ' + (cT + 12) + 'Z', o.skin, '');
    var body = 'M' + (-nw - 1) + ' ' + cT + 'C' + (-nw - 8) + ' ' + (cT + 1) + ' ' + (-sh + 3) + ' ' + (shY - 3) + ' ' + (-sh) + ' ' + (shY + 9) +
      'L' + (-sh + 1.5) + ' ' + (wy + 1) + 'L' + (sh - 1.5) + ' ' + (wy + 1) + 'L' + sh + ' ' + (shY + 9) +
      'C' + (sh - 3) + ' ' + (shY - 3) + ' ' + (nw + 8) + ' ' + (cT + 1) + ' ' + (nw + 1) + ' ' + cT + 'L4 ' + (cT + 2) + 'L0 ' + (cT + 13) + 'L-4 ' + (cT + 2) + 'Z';
    out.torso = pth(body, o.coat);
    // 下摆
    var robe = o.robe;
    var hem = 'M' + (-sh + 1.5) + ' ' + (wy - 1) + 'C' + (-sh) + ' ' + (wy + (hy - wy) * 0.4) + ' ' + (-hw + 2) + ' ' + (hy - (hy - wy) * 0.3) + ' ' + (-hw) + ' ' + hy +
      'Q0 ' + (hy + 5) + ' ' + hw + ' ' + hy + 'C' + (hw - 2) + ' ' + (hy - (hy - wy) * 0.3) + ' ' + sh + ' ' + (wy + (hy - wy) * 0.4) + ' ' + (sh - 1.5) + ' ' + (wy - 1) + 'Z';
    out.hem = pth(hem, o.coat);
    // 衣褶
    var fc = o.fold || shade(o.coat, 0.62);
    var folds = 'M' + (-sh * 0.45) + ' ' + (wy + 6) + 'Q' + (-hw * 0.5) + ' ' + ((wy + hy) / 2) + ' ' + (-hw * 0.62) + ' ' + (hy - 2) +
      'M' + (sh * 0.35) + ' ' + (wy + 6) + 'Q' + (hw * 0.38) + ' ' + ((wy + hy) / 2) + ' ' + (hw * 0.5) + ' ' + (hy - 1) +
      'M' + (sh * 0.75) + ' ' + (wy + 4) + 'Q' + (hw * 0.75) + ' ' + ((wy + hy) / 2 + 4) + ' ' + (hw * 0.86) + ' ' + (hy - 3);
    var tfold = 'M' + (-sh + 6) + ' ' + (shY + 14) + 'Q' + (-sh + 9) + ' ' + ((shY + wy) / 2) + ' ' + (-sh + 7) + ' ' + (wy - 4) +
      'M' + (sh - 7) + ' ' + (shY + 16) + 'Q' + (sh - 10) + ' ' + ((shY + wy) / 2) + ' ' + (sh - 8) + ' ' + (wy - 6);
    out.folds = line(folds, fc, 0.8, 0.7);
    out.tfolds = line(tfold, fc, 0.8, 0.6);
    // 交领右衽：领缘从右颈斜下到左腰，下摆处继续成衣襟
    var colD = 'M' + (nw + 0.5) + ' ' + (cT + 0.5) + 'C' + (nw - 2) + ' ' + (cT + 14) + ' ' + (-sh * 0.25) + ' ' + (wy - 22) + ' ' + (-sh * 0.55) + ' ' + (wy + 1);
    var colS = 'M' + (-nw - 0.5) + ' ' + (cT + 0.5) + 'Q' + (-nw + 1) + ' ' + (cT + 8) + ' 1.5 ' + (cT + 14);
    out.collar = line(colD + colS, INK, 5.4) + line(colD + colS, o.collar, 3.4) +
      (o.collarIn ? line('M' + (nw - 1.8) + ' ' + (cT + 1) + 'C' + (nw - 4) + ' ' + (cT + 10) + ' ' + (nw - 6) + ' ' + (cT + 14) + ' ' + (nw - 9) + ' ' + (cT + 20) +
        'M' + (-nw + 1.2) + ' ' + (cT + 1) + 'Q' + (-nw + 2.5) + ' ' + (cT + 6) + ' -0.5 ' + (cT + 10), o.collarIn, 1.1) : '');
    var skirtEdge = 'M' + (-sh * 0.55) + ' ' + (wy + 1) + 'Q' + (-hw * 0.45) + ' ' + ((wy + hy) / 2) + ' ' + (-hw * (robe ? 0.42 : 0.5)) + ' ' + (hy + 2.5);
    out.hemCollar = line(skirtEdge, INK, robe ? 4.6 : 2.6) + line(skirtEdge, o.collar, robe ? 2.8 : 1.2);
    // 下摆滚边
    out.hemEdge = line('M' + (-hw + 1) + ' ' + (hy - 2.5) + 'Q0 ' + (hy + 2.5) + ' ' + (hw - 1) + ' ' + (hy - 2.5), shade(o.coat, 0.6), 1.2, 0.8);
    // 腰带
    var bw = sh - 1;
    out.belt = pth('M' + (-bw) + ' ' + (wy - 3.5) + 'Q0 ' + (wy - 1.5) + ' ' + bw + ' ' + (wy - 3.5) + 'L' + bw + ' ' + (wy + 2.5) + 'Q0 ' + (wy + 4.5) + ' ' + (-bw) + ' ' + (wy + 2.5) + 'Z', o.belt) +
      line('M-6 ' + (wy + 2) + 'Q-8 ' + (wy + 10) + ' -10 ' + (wy + 16) + 'M-4 ' + (wy + 2) + 'Q-3 ' + (wy + 10) + ' -4 ' + (wy + 17), INK, 3) +
      line('M-6 ' + (wy + 2) + 'Q-8 ' + (wy + 10) + ' -10 ' + (wy + 16) + 'M-4 ' + (wy + 2) + 'Q-3 ' + (wy + 10) + ' -4 ' + (wy + 17), o.belt, 1.6) +
      '<ellipse cx="-5" cy="' + (wy + 0.5) + '" rx="3.2" ry="2.6" fill="' + o.belt + '" stroke="' + INK + '" stroke-width="1"/>';
    return out;
  }

  /* ---------- 各角色的额外部件：back(身后) mid(衣上) hemX(随下摆) top(最前) ---------- */
  var EXTRA = {
    aqi: function (o, L) {
      var wy = L.wy, x = o.sh - 9;
      return {
        // 腰间墨囊
        mid: line('M' + (x - 2) + ' ' + (wy + 1) + 'L' + (x + 1) + ' ' + (wy + 7), INK, 1) +
          pth('M' + (x - 4) + ' ' + (wy + 6) + 'Q' + (x + 1) + ' ' + (wy + 3) + ' ' + (x + 6) + ' ' + (wy + 6) + 'L' + (x + 7) + ' ' + (wy + 15) + 'Q' + (x + 1) + ' ' + (wy + 19) + ' ' + (x - 5) + ' ' + (wy + 15) + 'Z', '#4a3326') +
          line('M' + (x - 3) + ' ' + (wy + 8) + 'Q' + (x + 1) + ' ' + (wy + 10) + ' ' + (x + 6) + ' ' + (wy + 8), '#b8322a', 1.1)
      };
    },
    laosang: function (o, L) {
      return {};
    },
    douzi: function (o, L) { return {}; },
    shibo: function (o, L) {
      var sh = o.sh, shY = L.shY, wy = L.wy;
      // 兽皮披肩：锯齿边，深色斑纹
      var y0 = L.cT - 1, yb = shY + 30, d = 'M' + (-10) + ' ' + y0 + 'C' + (-sh - 2) + ' ' + (y0 + 2) + ' ' + (-sh - 8) + ' ' + (shY + 6) + ' ' + (-sh - 7) + ' ' + (shY + 24);
      var n = 9, i, x0 = -sh - 7, x1 = sh + 7;
      for (i = 1; i <= n; i++) {
        var xx = x0 + (x1 - x0) * i / n, yy = yb + (i % 2 ? 6 : -2) - Math.abs(xx) * 0.12;
        d += 'L' + (xx - (x1 - x0) / n / 2) + ' ' + (yy + (i % 2 ? -8 : 8) * 0.5) + 'L' + xx + ' ' + (i === n ? shY + 24 : yy);
      }
      d += 'C' + (sh + 8) + ' ' + (shY + 6) + ' ' + (sh + 2) + ' ' + (y0 + 2) + ' 10 ' + y0 + 'L4 ' + (y0 + 8) + 'L-4 ' + (y0 + 8) + 'Z';
      var st = '', xs = [-30, -21, -12, 13, 22, 31], ys = [6, 12, 4, 5, 12, 6];
      for (i = 0; i < xs.length; i++) st += 'M' + xs[i] + ' ' + (shY + ys[i]) + 'q' + (xs[i] < 0 ? -2 : 2) + ' 6 ' + (xs[i] < 0 ? 1 : -1) + ' 12';
      var bx = -sh - 4;
      return {
        // 背上的猎弓
        back: line('M' + (bx + 26) + ' ' + (shY - 26) + 'Q' + (bx - 30) + ' ' + (shY + 40) + ' ' + (bx + 10) + ' ' + (wy + 46), INK, 5.2) +
          line('M' + (bx + 26) + ' ' + (shY - 26) + 'Q' + (bx - 30) + ' ' + (shY + 40) + ' ' + (bx + 10) + ' ' + (wy + 46), '#6b4a30', 3.2) +
          line('M' + (bx + 26) + ' ' + (shY - 26) + 'L' + (bx + 10) + ' ' + (wy + 46), '#cdbb9c', 0.8, 0.8),
        // 腰刀
        mid: pth('M' + (sh - 12) + ' ' + (wy + 1) + 'L' + (sh - 6) + ' ' + (wy + 1) + 'L' + (sh - 4) + ' ' + (wy + 30) + 'Q' + (sh - 7) + ' ' + (wy + 34) + ' ' + (sh - 9) + ' ' + (wy + 30) + 'Z', '#3a2a20') +
          pth('M' + (sh - 13) + ' ' + (wy - 7) + 'L' + (sh - 6) + ' ' + (wy - 7) + 'L' + (sh - 6) + ' ' + (wy + 2) + 'L' + (sh - 12) + ' ' + (wy + 2) + 'Z', '#8a5a3b'),
        top: pth(d, '#b9825a') + line(st, '#2a1d16', 2.2, 0.9) +
          line('M' + (-sh + 2) + ' ' + (shY + 18) + 'L' + (-sh + 4) + ' ' + (shY + 24) + 'M' + (sh - 3) + ' ' + (shY + 18) + 'L' + (sh - 5) + ' ' + (shY + 24), '#5a3a26', 1, 0.7)
      };
    },
    aheng: function (o, L) {
      var sh = o.sh, shY = L.shY, wy = L.wy, x0 = -sh - 20, x1 = -sh + 12, y0 = shY - 6, y1 = wy + 14, i, wv = '';
      for (i = 1; i < 6; i++) { var yy = y0 + (y1 - y0) * i / 6; wv += 'M' + (x0 + 1 + i * 0.4) + ' ' + yy + 'L' + (x1 - 1) + ' ' + yy; }
      for (i = 1; i < 4; i++) { var xx = x0 + (x1 - x0) * i / 4; wv += 'M' + xx + ' ' + (y0 + 2) + 'L' + (xx + 1.5) + ' ' + (y1 - 2); }
      var skirtY = -36, hw = o.hemW + 4;
      return {
        // 背后的药篓与草药
        back: line('M' + (x0 + 6) + ' ' + (y0 + 2) + 'q-4 -16 -10 -24M' + (x0 + 10) + ' ' + (y0 + 1) + 'q2 -18 -2 -28M' + (x0 + 15) + ' ' + (y0 + 1) + 'q6 -12 12 -16', '#4f8a6b', 1.6) +
          '<path d="M' + (x0 + 4) + ' ' + (y0 - 14) + 'q-6 -2 -6 -8q6 1 6 8ZM' + (x0 + 8) + ' ' + (y0 - 24) + 'q-2 -6 2 -10q3 5 -2 10ZM' + (x0 + 24) + ' ' + (y0 - 11) + 'q4 -5 9 -4q-3 5 -9 4Z" fill="#4f8a6b" stroke="' + INK + '" stroke-width="0.7"/>' +
          pth('M' + x0 + ' ' + y0 + 'L' + x1 + ' ' + (y0 - 2) + 'L' + (x1 - 2) + ' ' + y1 + 'Q' + ((x0 + x1) / 2) + ' ' + (y1 + 4) + ' ' + (x0 + 4) + ' ' + (y1 - 1) + 'Z', '#7a5234') +
          line(wv, '#3d2a1e', 0.9, 0.85) + pth('M' + (x0 - 1) + ' ' + (y0 - 3) + 'L' + (x1 + 1) + ' ' + (y0 - 5) + 'L' + (x1 + 1) + ' ' + (y0 + 1) + 'L' + (x0 - 1) + ' ' + (y0 + 3) + 'Z', '#8a5a3b'),
        // 衣下长裙
        under: pth('M' + (-o.sh) + ' ' + (wy + 4) + 'C' + (-hw + 4) + ' ' + (wy + 40) + ' ' + (-hw) + ' ' + (skirtY - 20) + ' ' + (-hw - 1) + ' ' + skirtY +
          'Q0 ' + (skirtY + 5) + ' ' + (hw + 1) + ' ' + skirtY + 'C' + hw + ' ' + (skirtY - 20) + ' ' + (hw - 4) + ' ' + (wy + 40) + ' ' + o.sh + ' ' + (wy + 4) + 'Z', o.skirt) +
          line('M' + (-hw * 0.3) + ' ' + (wy + 30) + 'L' + (-hw * 0.4) + ' ' + (skirtY - 1) + 'M' + (hw * 0.35) + ' ' + (wy + 30) + 'L' + (hw * 0.45) + ' ' + (skirtY - 1), '#1a1414', 0.8, 0.6),
        // 药篓背带
        top: line('M' + (-sh + 1) + ' ' + (shY - 2) + 'C' + (-sh + 18) + ' ' + (shY + 14) + ' ' + (sh * 0.4) + ' ' + (wy - 14) + ' ' + (sh - 2) + ' ' + (wy + 6), INK, 5.4) +
          line('M' + (-sh + 1) + ' ' + (shY - 2) + 'C' + (-sh + 18) + ' ' + (shY + 14) + ' ' + (sh * 0.4) + ' ' + (wy - 14) + ' ' + (sh - 2) + ' ' + (wy + 6), '#a87048', 3.4)
      };
    },
    suiniang: function (o, L) {
      var ny = L.neckY, wy = L.wy, i, st = '';
      for (i = -3; i <= 3; i++) st += 'M' + (i * 12) + ' ' + (ny + 4) + 'Q' + (i * 13 + 2) + ' ' + ((ny + wy) / 2 + 8) + ' ' + (i * 11) + ' ' + (wy + 30 - Math.abs(i) * 3);
      return {
        // 长发垂到腰下
        back: pth('M-46.5 ' + (ny - 17) + 'C-51 ' + (ny + 30) + ' -46 ' + (wy - 4) + ' -37 ' + (wy + 30) + 'Q-20 ' + (wy + 38) + ' 0 ' + (wy + 35) + 'Q20 ' + (wy + 38) + ' 37 ' + (wy + 30) + 'C46 ' + (wy - 4) + ' 51 ' + (ny + 30) + ' 46.5 ' + (ny - 17) + 'Z', '#0d0b0a', ' stroke="#2a1d16" stroke-width="1"') +
          line(st, '#2e2420', 0.8, 0.8),
        // 素白深衣的细褶
        mid: line('M-12 ' + (L.shY + 14) + 'Q-14 ' + (wy - 20) + ' -12 ' + (wy - 4) + 'M14 ' + (L.shY + 18) + 'Q15 ' + (wy - 18) + ' 13 ' + (wy - 4), o.fold, 0.8, 0.7) +
          line('M-3 ' + (wy + 2) + 'Q-1 ' + (wy + 14) + ' -5 ' + (wy + 22) + 'M-1 ' + (wy + 2) + 'Q2 ' + (wy + 12) + ' 1 ' + (wy + 24), '#b8322a', 1.3)
      };
    },
    laoye: function (o, L) {
      var sh = o.sh, shY = L.shY, wy = L.wy, ay = shY + 20, ab = o.hem + 16, aw = sh - 7, bw = sh - 13;
      var stains = '<g fill="#5fa08a">' +
        '<ellipse cx="-8" cy="' + (wy + 18) + '" rx="5" ry="3.2" opacity="0.75"/><ellipse cx="9" cy="' + (wy + 30) + '" rx="3.5" ry="2.4" opacity="0.65"/>' +
        '<ellipse cx="-14" cy="' + (ab - 10) + '" rx="4.5" ry="2.6" opacity="0.6"/><ellipse cx="4" cy="' + (ay + 12) + '" rx="3" ry="2" opacity="0.6"/>' +
        '<ellipse cx="12" cy="' + (ab - 6) + '" rx="2.4" ry="1.6" opacity="0.7"/></g>';
      return {
        // 皮围裙（随下摆摆动）
        hemX: pth('M' + (-bw) + ' ' + ay + 'L' + bw + ' ' + ay + 'L' + (bw + 1) + ' ' + (wy - 2) + 'L' + aw + ' ' + (ab - 2) + 'Q0 ' + (ab + 3) + ' ' + (-aw) + ' ' + (ab - 2) + 'L' + (-bw - 1) + ' ' + (wy - 2) + 'Z', '#5a3a26') +
          line('M' + (-aw + 3) + ' ' + (ab - 5) + 'Q0 ' + (ab - 1) + ' ' + (aw - 3) + ' ' + (ab - 5) + 'M-6 ' + (wy + 8) + 'L-8 ' + (ab - 6) + 'M7 ' + (wy + 10) + 'L8 ' + (ab - 6), '#3a2418', 0.9, 0.8) + stains,
        // 围裙挂绳、腰间小锤、衣上铜绿
        mid: line('M' + (-bw + 1) + ' ' + (ay + 1) + 'L' + (-o.nw - 2) + ' ' + (L.cT + 4) + 'M' + (bw - 1) + ' ' + (ay + 1) + 'L' + (o.nw + 2) + ' ' + (L.cT + 4), '#6b5a44', 1.6) +
          '<g fill="#5fa08a"><ellipse cx="' + (-sh + 7) + '" cy="' + (shY + 16) + '" rx="3.4" ry="2.2" opacity="0.7"/><ellipse cx="' + (sh - 6) + '" cy="' + (shY + 26) + '" rx="2.4" ry="1.6" opacity="0.6"/></g>' +
          pth('M' + (sh - 6) + ' ' + (wy - 1) + 'L' + (sh - 3) + ' ' + (wy - 1) + 'L' + (sh - 3) + ' ' + (wy + 26) + 'L' + (sh - 6) + ' ' + (wy + 26) + 'Z', '#8a5a3b') +
          pth('M' + (sh - 11) + ' ' + (wy + 24) + 'L' + (sh + 2) + ' ' + (wy + 24) + 'L' + (sh + 3) + ' ' + (wy + 31) + 'L' + (sh - 12) + ' ' + (wy + 31) + 'Z', '#6f8a78')
      };
    }
  };

  /* ---------- 组装 ---------- */
  function svgFor(id, opts) {
    var o = C[id], L = layout(o), ex = (EXTRA[id] || EXTRA.laoye)(o, L), t = torsoSVG(o, L), n = ++uid;
    var moonL = opts && opts.moon === 'left';
    var top = -o.H - PADT, h = o.H + PADT + PADB;
    var base = (BZ.Figure && BZ.Figure.base) || '';
    var s = o.s, cut = 452;
    var hip = L.hipY, lx = o.kid ? 6 : 7.5;

    // 夜景光照：整体压暗偏冷；背光侧内阴影；月光一侧冷色细边光；另一侧极淡的火光暖边
    var dx = moonL ? 1.7 : -1.7;
    var filt = '<filter id="fzN' + n + '" filterUnits="userSpaceOnUse" x="' + (-VBW / 2) + '" y="' + top + '" width="' + VBW + '" height="' + h + '" color-interpolation-filters="sRGB">' +
      '<feColorMatrix in="SourceGraphic" type="matrix" values="0.66 0.02 0 0 0  0 0.68 0.02 0 0.004  0 0.02 0.72 0 0.018  0 0 0 1 0" result="d"/>' +
      '<feGaussianBlur in="SourceAlpha" stdDeviation="7" result="b"/>' +
      '<feOffset in="b" dx="' + (moonL ? -10 : 10) + '" dy="-4" result="bo"/>' +
      '<feComposite in="SourceAlpha" in2="bo" operator="out" result="sh"/>' +
      '<feFlood flood-color="#0a0e18" flood-opacity="0.42"/><feComposite in2="sh" operator="in" result="shc"/>' +
      '<feOffset in="SourceAlpha" dx="' + dx + '" dy="1.3" result="o"/>' +
      '<feComposite in="SourceAlpha" in2="o" operator="out" result="e"/>' +
      '<feGaussianBlur in="e" stdDeviation="0.45" result="eb"/>' +
      '<feFlood flood-color="#c4d6e4" flood-opacity="0.75"/><feComposite in2="eb" operator="in"/>' +
      '<feComposite in2="SourceAlpha" operator="in" result="rim"/>' +
      '<feOffset in="SourceAlpha" dx="' + (-dx * 0.7) + '" dy="-1" result="o2"/>' +
      '<feComposite in="SourceAlpha" in2="o2" operator="out" result="e2"/>' +
      '<feFlood flood-color="#ffb35c" flood-opacity="0.07"/><feComposite in2="e2" operator="in" result="warm"/>' +
      '<feMerge><feMergeNode in="d"/><feMergeNode in="shc"/><feMergeNode in="warm"/><feMergeNode in="rim"/></feMerge></filter>';

    var head = '<g transform="translate(0 ' + L.neckY + ')"><g class="f-hd">' +
      '<g transform="translate(' + (-300 * s) + ' ' + (-cut * s) + ') scale(' + s + ')">' +
      '<image href="' + base + 'assets/portraits/' + id + '.svg" x="0" y="0" width="600" height="800" clip-path="url(#fzC' + n + ')" preserveAspectRatio="none"/>' +
      '</g></g></g>';

    var up = (ex.back || '') +
      '<g transform="translate(' + (o.sh - 4) + ' ' + (L.shY + 5) + ')" class="f-armB">' + armSVG(o, L, true) + '</g>' +
      t.neck + t.torso + t.tfolds +
      '<g class="f-hem">' + (ex.under || '') + t.hem + t.folds + t.hemEdge + t.hemCollar + (ex.hemX || '') + '</g>' +
      t.collar + t.belt + (ex.mid || '') +
      '@@HEAD@@' +
      '<g transform="translate(' + (-o.sh + 4) + ' ' + (L.shY + 5) + ')" class="f-armF">' + armSVG(o, L, false) + '</g>' +
      (ex.top || '');

    var body = '<g class="f-walk">' +
      '<g transform="translate(' + lx + ' ' + hip + ')" class="f-legB">' + legSVG(o, L, true) + '</g>' +
      '<g transform="translate(' + (-lx) + ' ' + hip + ')" class="f-legF">' + legSVG(o, L, false) + '</g>' +
      '<g class="f-up">' + up + '</g></g>';

    var svg = '<svg class="fig-svg" xmlns="http://www.w3.org/2000/svg" viewBox="' + (-VBW / 2) + ' ' + top + ' ' + VBW + ' ' + h + '" width="' + VBW + '" height="' + h + '"' +
      ' style="left:' + (-VBW / 2) + 'px;top:' + top + 'px;--hip:' + f(hip) + 'px;--waist:' + f(L.wy) + 'px;--neck:' + f(L.neckY) + 'px;--bob:' + f(L.leg * (o.st || 1) * (o.st || 1)) + 'px">' +
      '<defs>' + filt + '<clipPath id="fzC' + n + '"><path d="' + o.clip + '"/></clipPath></defs>' +
      '<g filter="url(#fzN' + n + ')"><g class="f-flip">' + body + '</g></g></svg>';
    return r1(svg).replace('@@HEAD@@', head);
  }
  function f(v) { return Math.round(v * 10) / 10; }

  function make(id, opts) {
    if (!C[id]) throw new Error('BZ.Figure: unknown id ' + id);
    var o = C[id];
    var el = document.createElement('div');
    el.className = 'fig fig-' + id;
    el.setAttribute('data-id', id);
    var rx = o.sh + (o.robe ? 16 : 12), ry = Math.max(5, rx * 0.2);
    el.style.setProperty('--wp', o.wp);
    el.style.setProperty('--as', o.as || 1);
    el.style.setProperty('--st', o.st || 1);
    el.style.setProperty('--lean', (o.lean || 0) + 'deg');
    el.style.setProperty('--ph', (-Math.random() * 4).toFixed(2) + 's');
    el.innerHTML =
      (id === 'suiniang' ? '<div class="fig-aura" style="width:' + (o.sh * 5) + 'px;height:' + (o.H * 0.9) + 'px;left:' + (-o.sh * 2.5) + 'px;top:' + (-o.H * 0.95) + 'px"></div>' : '') +
      '<div class="fig-ring" style="width:' + (rx * 2 + 30) + 'px;height:' + (ry * 2 + 10) + 'px;left:' + (-rx - 15) + 'px;top:' + (-ry - 5) + 'px"></div>' +
      '<div class="fig-shadow" style="width:' + (rx * 2) + 'px;height:' + (ry * 2) + 'px;left:' + (-rx) + 'px;top:' + (-ry) + 'px"></div>' +
      svgFor(id, opts);
    return el;
  }

  BZ.Figure = BZ.Figure || {};
  BZ.Figure.make = make;
  BZ.Figure.ids = IDS.slice();
  BZ.Figure.heights = (function () { var r = {}; IDS.forEach(function (k) { r[k] = C[k].H; }); return r; })();
  if (BZ.Figure.base === undefined) BZ.Figure.base = '';
})();
