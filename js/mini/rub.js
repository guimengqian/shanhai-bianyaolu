/* 小游戏：猎屋 · 拓爪印（rub）
 * 第一段「拓」：在雪地里的纸上来回擦炭，拓出爪印（负形：爪印处留白）。
 * 第二段「辨」：只给四个文字签（虎爪/狐爪/鸟爪/人爪），点选认定。
 *   选错：把那种爪样的图示叠到拓片上，朱笔圈出对不上的地方，约 2 秒后淡去，可再选；
 *   选对：人爪图示叠上去严丝合缝，墨色一亮、盖朱印。
 * BZ.Mini.rub(opts) → Promise<{ card:'renzhao', tries }>
 *   opts.skipRub：直接进入第二段（调试用）
 */
window.BZ = window.BZ || {};
BZ.Mini = BZ.Mini || {};

BZ.Mini.rub = function (opts) {
  opts = opts || {};
  const U = BZ.MiniUtil, P = U.PALETTE;
  const W = 500, H = 620, PX = 550, PY = 168;          // 纸的大小与位置（舞台坐标）
  const CELL = 10, GW = W / CELL, GH = H / CELL;
  const GOAL = 0.65;
  // 第二段拓片挪到左边
  const P2 = { tx: -380, ty: 6, s: 0.86 };

  /* ---------------- 爪样几何（纸面坐标） ---------------- */
  // 人爪：五指、掌心宽厚、指尖带钩
  const HAND = {
    palm: 'M168 318 C196 300 292 296 334 312 C352 340 350 420 334 458 C318 492 282 512 246 512 C206 512 178 492 168 462 C156 420 154 350 168 318Z',
    fingers: [
      { pts: [[186, 410], [134, 372], [100, 320]], w: [46, 38], side: -1 },  // 拇指
      { pts: [[192, 330], [174, 256], [160, 196]], w: [42, 36], side: -1 },
      { pts: [[240, 318], [240, 236], [240, 166]], w: [44, 38], side: -1 },
      { pts: [[288, 322], [304, 250], [316, 192]], w: [42, 36], side: 1 },
      { pts: [[326, 346], [352, 296], [374, 254]], w: [36, 31], side: 1 },
    ],
    creases: [
      'M184 366 C222 352 280 350 326 360',
      'M212 336 C200 380 204 430 236 486',
      'M262 396 C282 404 300 418 316 440',
    ],
  };
  function claw(f, len, bend) {
    const n = f.pts.length, T = f.pts[n - 1], A = f.pts[n - 2];
    let dx = T[0] - A[0], dy = T[1] - A[1];
    const L = Math.hypot(dx, dy); dx /= L; dy /= L;
    const nx = -dy * f.side, ny = dx * f.side;            // 弯钩朝向
    const bw = f.w[f.w.length - 1] * 0.62;
    const b0 = [T[0] - nx * bw / 2 - dx * 4, T[1] - ny * bw / 2 - dy * 4];
    const b1 = [T[0] + nx * bw / 2 - dx * 4, T[1] + ny * bw / 2 - dy * 4];
    const p = [T[0] + dx * len + nx * bend, T[1] + dy * len + ny * bend];
    const c0 = [T[0] - nx * bw * 0.25 + dx * len * 0.95, T[1] - ny * bw * 0.25 + dy * len * 0.95];
    const c1 = [T[0] + nx * bw * 0.45 + dx * len * 0.42, T[1] + ny * bw * 0.45 + dy * len * 0.42];
    const r = v => v.map(q => q.toFixed(1)).join(' ');
    return `M${r(b0)} Q${r(c0)} ${r(p)} Q${r(c1)} ${r(b1)}Z`;
  }
  HAND.claws = HAND.fingers.map(f => claw(f, 50, 22));

  // 虎爪：圆掌垫 + 四趾
  const TIGER = {
    pads: 'M250 352 C292 352 312 384 334 410 C356 436 350 488 314 494 C290 498 274 484 250 484 C226 484 210 498 186 494 C150 488 144 436 166 410 C188 384 208 352 250 352Z',
    toes: [[150, 318, 32, 44, -28], [210, 262, 34, 48, -10], [290, 262, 34, 48, 10], [350, 318, 32, 44, 28]],
  };
  // 狐爪：窄小椭圆、四趾
  const FOX0 = {
    pads: 'M250 372 C272 372 286 392 290 410 C294 430 280 444 264 442 C256 441 252 436 250 436 C248 436 244 441 236 442 C220 444 206 430 210 410 C214 392 228 372 250 372Z',
    toes: [[214, 344, 15, 21, -18], [236, 306, 15, 23, -4], [264, 306, 15, 23, 4], [286, 344, 15, 21, 18]],
    nails: 'M214 318 l-3 -9 M236 278 l-1 -10 M264 278 l1 -10 M286 318 l3 -9',
  };
  const sc = (t, k, cx, cy) => [cx + (t[0] - cx) * k, cy + (t[1] - cy) * k, t[2] * k, t[3] * k, t[4]];
  const FOX = {
    pads: FOX0.pads.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (m, x, y) => `${(250 + (x - 250) * 1.3).toFixed(1)} ${(380 + (y - 380) * 1.3).toFixed(1)}`),
    toes: FOX0.toes.map(t => sc(t, 1.3, 250, 380)),
    nails: 'M207 312 l-4 -11 M235 262 l-1 -12 M265 262 l1 -12 M293 312 l4 -11',
  };
  // 鸟爪：三前一后
  const BIRD = {
    toes: [
      { pts: [[250, 430], [196, 330], [150, 246]], w: [20, 15], side: -1 },
      { pts: [[250, 430], [250, 316], [250, 200]], w: [20, 15], side: -1 },
      { pts: [[250, 430], [304, 330], [350, 246]], w: [20, 15], side: 1 },
      { pts: [[250, 430], [250, 490], [252, 548]], w: [18, 14], side: 1 },
    ],
  };
  BIRD.claws = BIRD.toes.map(f => claw(f, 26, 10));

  function fingerSvg(f, extra, stroke) {
    let s = '';
    for (let i = 0; i < f.pts.length - 1; i++) {
      const a = f.pts[i], b = f.pts[i + 1];
      s += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${stroke}" stroke-width="${f.w[i] + extra}" stroke-linecap="round"/>`;
    }
    return s;
  }
  const ell = (t, fill, stroke, sw, extra) => `<ellipse cx="${t[0]}" cy="${t[1]}" rx="${t[2] + (extra || 0)}" ry="${t[3] + (extra || 0)}" transform="rotate(${t[4]} ${t[0]} ${t[1]})" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;

  // 爪样实形；g>0 时整体外扩 g（描边、做轮廓用）
  function shape(kind, c, g) {
    g = g || 0;
    if (kind === 'renzhao') return HAND.fingers.map(f => fingerSvg(f, g, c)).join('') + `<path d="${HAND.palm}" fill="${c}" stroke="${c}" stroke-width="${g}" stroke-linejoin="round"/>` + HAND.claws.map(p => `<path d="${p}" fill="${c}" stroke="${c}" stroke-width="${g}" stroke-linejoin="round"/>`).join('');
    if (kind === 'huzhao') return `<path d="${TIGER.pads}" fill="${c}" stroke="${c}" stroke-width="${g}"/>` + TIGER.toes.map(t => ell(t, c, c, g)).join('');
    if (kind === 'huli') return `<path d="${FOX.pads}" fill="${c}" stroke="${c}" stroke-width="${g}"/>` + FOX.toes.map(t => ell(t, c, c, g)).join('') + `<path d="${FOX.nails}" stroke="${c}" stroke-width="${4 + g}" stroke-linecap="round"/>`;
    return BIRD.toes.map(f => fingerSvg(f, g, c)).join('') + `<circle cx="250" cy="430" r="16" fill="${c}" stroke="${c}" stroke-width="${g}"/>` + BIRD.claws.map(p => `<path d="${p}" fill="${c}" stroke="${c}" stroke-width="${g}" stroke-linejoin="round"/>`).join('');
  }
  // 叠到拓片上的图示：淡淡的实形 + 一圈轮廓线
  function figure(kind, c) {
    const id = 'rubCut-' + kind;
    return `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-60" y="-60" width="620" height="740"><rect x="-60" y="-60" width="620" height="740" fill="#fff"/>${shape(kind, '#000')}</mask></defs>
      <g class="mini-rub-fig-fill">${shape(kind, c)}</g>
      <g class="mini-rub-fig-line" mask="url(#${id})">${shape(kind, c, 7)}</g>`;
  }
  // 选错时圈出对不上的地方：e=[cx,cy,rx,ry]，t=标签，at=标签位置
  const THUMB = { e: [92, 318, 50, 56], t: '多一指', at: [92, 404] };
  const CARDS = [
    { id: 'huzhao', name: '虎爪', why: '虎爪是圆掌四趾，没有这么长的指头',
      miss: [{ e: [250, 172, 168, 62], t: '无此长指', at: [250, 84] }, THUMB] },
    { id: 'huli', name: '狐爪', why: '狐爪窄小，只有四趾——拓片上是五指，掌也宽得多',
      miss: [THUMB, { e: [252, 412, 112, 116], t: '掌太宽', at: [420, 520] }] },
    { id: 'niao', name: '鸟爪', why: '鸟爪三前一后，细如枝杈，哪来这么厚的掌心',
      miss: [{ e: [252, 410, 104, 112], t: '有掌心', at: [420, 470] }, { e: [252, 548, 30, 44], t: '无后趾', at: [252, 612] }] },
    { id: 'renzhao', name: '人爪', why: '' },
  ];
  function missSvg(m) {
    return m.map((k, i) => {
      const w = k.t.length * 25 + 20;
      return `<g class="mini-rub-miss" style="animation-delay:${0.25 + i * 0.22}s">
        <ellipse cx="${k.e[0]}" cy="${k.e[1]}" rx="${k.e[2]}" ry="${k.e[3]}" fill="none" stroke="${P.red}" stroke-width="4.5" stroke-dasharray="12 8" stroke-linecap="round"/>
        <g transform="translate(${k.at[0]} ${k.at[1]})"><rect x="${-w / 2}" y="-19" width="${w}" height="38" rx="3" fill="${P.red}"/>
          <text text-anchor="middle" y="9" font-size="25" fill="${P.paper}">${k.t}</text></g></g>`;
    }).join('');
  }

  /* ---------------- 场景 ---------------- */
  function rand(a, b) { return a + Math.random() * (b - a); }
  // 有新美术时：背景换成压暗的猎屋墙面（拓片钉在墙上，擦去灰渍）
  function wallBg() {
    return `<img class="mini-rub-bg" src="${U.asset('art/scene/hunter.jpg')}" alt="" style="width:1600px;height:900px;object-fit:cover;filter:brightness(.32) saturate(.7) blur(2px)">`;
  }
  function snowBg() {
    if (window.BZ && BZ.ART) return wallBg();
    let grains = '', grass = '', mounds = '';
    for (let i = 0; i < 140; i++) {
      const x = rand(0, 1600), y = rand(120, 900), r = rand(0.8, 2.6);
      grains += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#dfe6ea" opacity="${rand(0.12, 0.45).toFixed(2)}"/>`;
    }
    const tuft = (x, y, s, flip) => {
      let g = '';
      for (let k = 0; k < 7; k++) {
        const a = (-0.9 + k * 0.28 + rand(-0.1, 0.1)) * (flip ? -1 : 1), L = rand(50, 110) * s;
        const ex = x + Math.sin(a) * L, ey = y - Math.cos(a) * L;
        g += `<path d="M${x + k * 3} ${y} Q${(x + ex) / 2 + 6} ${(y + ey) / 2} ${ex.toFixed(0)} ${ey.toFixed(0)}" fill="none" stroke="${k % 2 ? '#8a5a3b' : '#b9825a'}" stroke-width="${rand(1.4, 2.4).toFixed(1)}" stroke-linecap="round" opacity=".8"/>`;
      }
      return g + `<path d="M${x - 30} ${y + 4} C${x - 10} ${y - 12} ${x + 30} ${y - 12} ${x + 52} ${y + 4}Z" fill="#cfd9de" opacity=".55"/>`;
    };
    grass = tuft(120, 820, 1.2) + tuft(250, 880, 0.9, 1) + tuft(1400, 840, 1.1, 1) + tuft(1500, 760, 0.8) + tuft(80, 520, 0.7, 1) + tuft(1530, 470, 0.7);
    mounds = `<path d="M0 640 C160 600 330 650 470 620 L470 900 L0 900Z" fill="#26303a" opacity=".55"/>
      <path d="M1130 660 C1280 610 1440 650 1600 610 L1600 900 L1130 900Z" fill="#26303a" opacity=".55"/>
      <path d="M0 640 C160 600 330 650 470 620" fill="none" stroke="#5a6a76" stroke-width="1.4" opacity=".6"/>
      <path d="M1130 660 C1280 610 1440 650 1600 610" fill="none" stroke="#5a6a76" stroke-width="1.4" opacity=".6"/>`;
    // 雪里还有几个旧脚窝
    let steps = '';
    [[1240, 360, -12], [1300, 470, 8], [1250, 580, -10], [300, 300, 14], [350, 420, -6]].forEach(s => {
      steps += `<ellipse cx="${s[0]}" cy="${s[1]}" rx="26" ry="44" transform="rotate(${s[2]} ${s[0]} ${s[1]})" fill="#141a20" opacity=".55"/><path d="M${s[0] - 24} ${s[1] - 8} C${s[0] - 20} ${s[1] - 44} ${s[0] + 18} ${s[1] - 50} ${s[0] + 24} ${s[1] - 12}" transform="rotate(${s[2]} ${s[0]} ${s[1]})" fill="none" stroke="#7d8d98" stroke-width="1.2" opacity=".5"/>`;
    });
    return `<svg class="mini-rub-bg" width="1600" height="900" viewBox="0 0 1600 900">
      <defs>
        <linearGradient id="rubSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151b21"/><stop offset=".35" stop-color="#1d252c"/><stop offset="1" stop-color="#2a333b"/></linearGradient>
        <radialGradient id="rubLamp" cx="140" cy="40" r="700" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#c9a45c" stop-opacity=".32"/><stop offset=".4" stop-color="#8a5a3b" stop-opacity=".1"/><stop offset="1" stop-color="#8a5a3b" stop-opacity="0"/></radialGradient>
        <radialGradient id="rubVig" cx=".5" cy=".5" r=".75"><stop offset=".5" stop-color="#0d0b0a" stop-opacity="0"/><stop offset="1" stop-color="#0d0b0a" stop-opacity=".85"/></radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#rubSnow)"/>
      ${mounds}${steps}${grains}
      <!-- 猎屋的门槛与木墙一角 -->
      <path d="M0 0 H1600 V58 C1200 70 400 70 0 62Z" fill="#22170f"/>
      <path d="M0 62 C400 70 1200 70 1600 58" fill="none" stroke="#8a5a3b" stroke-width="2"/>
      <path d="M0 74 C400 82 1200 82 1600 70" fill="none" stroke="#dfe6ea" stroke-width="5" opacity=".35" stroke-linecap="round"/>
      <path d="M0 0 H60 V64 H0Z M230 0 H300 V68 H230Z" fill="#2a1d16"/>
      <rect width="1600" height="900" fill="url(#rubLamp)"/>
      ${grass}
      <rect width="1600" height="900" fill="url(#rubVig)"/>
    </svg>`;
  }
  function pebble(x, y, r, seed) {
    const pts = [];
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, rr = r * (0.82 + ((seed * 7 + i * 13) % 10) / 40);
      pts.push([x + Math.cos(a) * rr * 1.2, y + Math.sin(a) * rr * 0.85]);
    }
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      d += ` Q${a[0].toFixed(1)} ${a[1].toFixed(1)} ${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
    }
    return `<g class="mini-rub-pebble"><ellipse cx="${x + 4}" cy="${y + r * 0.7}" rx="${r * 1.3}" ry="${r * 0.4}" fill="#0d0b0a" opacity=".45"/>
      <path d="${d}Z" fill="${['#4a4540', '#5a5048', '#3d3a38', '#554b42'][seed % 4]}" stroke="#1a1414" stroke-width="2" stroke-linejoin="round"/>
      <path d="M${x - r * 0.7} ${y - r * 0.35} C${x - r * 0.3} ${y - r * 0.85} ${x + r * 0.4} ${y - r * 0.85} ${x + r * 0.8} ${y - r * 0.4}" fill="none" stroke="#dfe6ea" stroke-width="3" stroke-linecap="round" opacity=".55"/>
      <path d="M${x - r * 0.2} ${y + r * 0.1} l${r * 0.3} ${r * 0.15}" stroke="#2a1d16" stroke-width="1.4" stroke-linecap="round"/></g>`;
  }

  const order = CARDS.slice();
  for (let i = order.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  const slipHtml = order.map(c => `<div class="mini-rub-slip" data-id="${c.id}"><span>${c.name}</span></div>`).join('');

  const root = U.root('mini-rub', `
    ${snowBg()}
    <canvas class="mini-rub-fx" width="1600" height="900"></canvas>
    <div class="mini-rub-paper" style="left:${PX}px;top:${PY}px;width:${W}px;height:${H}px">
      <div class="mini-rub-shadow"></div>
      <canvas class="mini-rub-base" width="${W}" height="${H}"></canvas>
      <canvas class="mini-rub-ink" width="${W}" height="${H}"></canvas>
      <canvas class="mini-rub-final" width="${W}" height="${H}"></canvas>
      <svg class="mini-rub-over" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
        <path class="mini-rub-prog" d="" fill="none"/>
        <g class="mini-rub-overlay"></g>
        <g class="mini-rub-circle"></g>
      </svg>
      <svg class="mini-rub-pebbles" viewBox="-30 -30 ${W + 60} ${H + 60}" width="${W + 60}" height="${H + 60}">
        ${pebble(8, 10, 22, 1)}${pebble(W - 6, 4, 19, 2)}${pebble(4, H - 10, 20, 3)}${pebble(W - 10, H - 4, 24, 4)}
      </svg>
      <div class="mini-rub-seal"><span>人爪</span></div>
    </div>
    <div class="mini-rub-book">
      <div class="mini-rub-book-head">白泽图 · 残页</div>
      <div class="mini-rub-cards">${slipHtml}</div>
    </div>
    <div class="mini-rub-stick"><svg width="120" height="40" viewBox="0 0 120 40">
      <path d="M6 22 L14 12 C40 8 80 6 112 10 C118 14 118 26 112 30 C80 33 40 32 14 30Z" fill="#1a1414" stroke="#0d0b0a" stroke-width="1.5"/>
      <path d="M20 14 C50 11 80 10 108 13" fill="none" stroke="#6d625a" stroke-width="2" stroke-linecap="round" opacity=".7"/>
      <path d="M30 26 l10 1 M60 25 l14 0 M86 26 l8 0" stroke="#3a322d" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M6 22 L14 12 L14 30Z" fill="#2a2420"/>
    </svg></div>
    <div class="mini-title">${window.BZ && BZ.ART ? '拭 · 墙 上 拓 片' : '拓 · 雪 中 爪 印'}</div>
    <div class="mini-sub">${window.BZ && BZ.ART ? '按住，在拓片上来回擦，擦去灰渍，露出底下的爪印' : '按住，在纸上来回擦炭，把雪里的爪印拓出来'}</div>
  `);

  const $ = s => root.querySelector(s);
  const paperEl = $('.mini-rub-paper'), baseCv = $('.mini-rub-base'), inkCv = $('.mini-rub-ink'), finCv = $('.mini-rub-final');
  const fxCv = $('.mini-rub-fx'), fx = fxCv.getContext('2d');
  const stick = $('.mini-rub-stick'), progEl = $('.mini-rub-prog');
  const titleEl = $('.mini-title'), subEl = $('.mini-sub');

  /* ---------------- 纸、隐藏的爪印 ---------------- */
  // 纸的毛边轮廓
  const edge = [];
  (function () {
    const m = 6, pts = [];
    const side = (x0, y0, x1, y1, n) => { for (let i = 0; i < n; i++) { const t = i / n; pts.push([x0 + (x1 - x0) * t + rand(-2, 2), y0 + (y1 - y0) * t + rand(-2.5, 2.5)]); } };
    side(m, m, W - m, m, 30); side(W - m, m, W - m, H - m, 36); side(W - m, H - m, m, H - m, 30); side(m, H - m, m, m, 36);
    edge.push(...pts);
  })();
  function paperPath(c) { c.beginPath(); edge.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); }
  const edgeD = 'M' + edge.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + 'Z';
  progEl.setAttribute('d', edgeD);
  progEl.style.strokeDasharray = progEl.style.strokeDashoffset = 2300;

  (function drawPaper() {
    const c = baseCv.getContext('2d');
    paperPath(c);
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#efe4cf'); g.addColorStop(1, '#e2d3b6');
    c.fillStyle = g; c.fill();
    c.save(); paperPath(c); c.clip();
    // 纤维
    for (let i = 0; i < 900; i++) {
      const x = rand(0, W), y = rand(0, H), a = rand(0, Math.PI * 2), L = rand(4, 22);
      c.strokeStyle = Math.random() < 0.6 ? 'rgba(160,130,95,.16)' : 'rgba(255,250,238,.45)';
      c.lineWidth = rand(0.4, 1.1);
      c.beginPath(); c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(a) * L / 2 + rand(-3, 3), y + Math.sin(a) * L / 2 + rand(-3, 3), x + Math.cos(a) * L, y + Math.sin(a) * L);
      c.stroke();
    }
    for (let i = 0; i < 14; i++) {
      c.strokeStyle = 'rgba(150,118,84,.12)'; c.lineWidth = 0.8;
      const y = rand(0, H);
      c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * 0.3, y + rand(-20, 20), W * 0.7, y + rand(-20, 20), W, y + rand(-10, 10)); c.stroke();
    }
    const vg = c.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.75);
    vg.addColorStop(0, 'rgba(120,90,60,0)'); vg.addColorStop(1, 'rgba(120,90,60,.22)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
    c.restore();
    paperPath(c); c.strokeStyle = 'rgba(138,90,59,.55)'; c.lineWidth = 1.2; c.stroke();
  })();

  function handShape(c, grow) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    HAND.fingers.forEach(f => {
      for (let i = 0; i < f.pts.length - 1; i++) {
        c.lineWidth = f.w[i] + grow;
        c.beginPath(); c.moveTo(f.pts[i][0], f.pts[i][1]); c.lineTo(f.pts[i + 1][0], f.pts[i + 1][1]); c.stroke();
      }
    });
    const pp = new Path2D(HAND.palm); c.fill(pp);
    if (grow) { c.lineWidth = grow; c.stroke(pp); }
    HAND.claws.forEach(d => { const q = new Path2D(d); c.fill(q); if (grow) { c.lineWidth = grow; c.stroke(q); } });
  }
  // 遮罩：alpha=能吃上炭的程度。雪面凸起处吃炭，爪印凹处不吃。
  const maskCv = document.createElement('canvas'); maskCv.width = W; maskCv.height = H;
  maskCv.addEventListener('contextrestored', () => { drawMask(); dirty = true; });   // 被浏览器回收后重画
  drawMask();
  function drawMask() {
    const c = maskCv.getContext('2d');
    const img = c.createImageData(W, H), d = img.data;
    for (let i = 0; i < W * H; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = 196 + Math.random() * 56; }
    c.putImageData(img, 0, 0);
    // 雪粒：几处浅坑
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 150; i++) { c.fillStyle = `rgba(0,0,0,${rand(0.15, 0.45)})`; c.beginPath(); c.arc(rand(0, W), rand(0, H), rand(0.8, 2.6), 0, 7); c.fill(); }
    // 爪印四周挤起的雪棱：更黑
    const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
    const t = tmp.getContext('2d');
    t.fillStyle = t.strokeStyle = '#fff'; handShape(t, 16);
    c.globalCompositeOperation = 'source-over';
    c.filter = 'blur(6px)'; c.globalAlpha = 0.8; c.drawImage(tmp, 0, 0);
    // 爪印本身：凹下去，留白
    t.clearRect(0, 0, W, H); handShape(t, 0);
    c.globalCompositeOperation = 'destination-out';
    c.filter = 'blur(1.4px)'; c.globalAlpha = 0.96; c.drawImage(tmp, 0, 0);
    c.filter = 'none'; c.globalAlpha = 1;
    // 掌纹：凹里微微凸起的细棱
    c.globalCompositeOperation = 'source-over';
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.lineCap = 'round';
    HAND.creases.forEach(s => c.stroke(new Path2D(s)));
    for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(rand(170, 330), rand(320, 500), rand(1, 3), rand(1, 3)); }
    // 只留纸面
    c.globalCompositeOperation = 'destination-in'; paperPath(c); c.fillStyle = '#fff'; c.fill();
    c.globalCompositeOperation = 'source-over';
  }

  /* ---------------- 擦炭 ---------------- */
  const ink = inkCv.getContext('2d');
  const inkBuf = document.createElement('canvas'); inkBuf.width = W; inkBuf.height = H;
  const ib = inkBuf.getContext('2d');
  const cov = new Float32Array(GW * GH);
  const inside = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = i * CELL + 5, y = j * CELL + 5; inside[j * GW + i] = (x > 14 && x < W - 14 && y > 14 && y < H - 14) ? 1 : 0; }
  const totalCells = inside.reduce((a, b) => a + b, 0);
  let coveredCells = 0, progress = 0, dirty = false;
  function dab(x, y, dir, strength) {
    const R = 30, n = 18;
    for (let k = 0; k < n; k++) {
      const r = R * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.85;
      const al = strength * rand(0.12, 0.38) * (1 - r / R * 0.6);
      ib.fillStyle = `rgba(14,11,10,${al.toFixed(3)})`;
      if (Math.random() < 0.55) {
        const L = rand(2, 7);
        ib.save(); ib.translate(px, py); ib.rotate(dir + rand(-0.3, 0.3)); ib.fillRect(-L / 2, -0.7, L, rand(1, 2)); ib.restore();
      } else ib.fillRect(px, py, rand(1, 2.6), rand(1, 2.6));
      const gi = px / CELL | 0, gj = py / CELL | 0;
      if (gi >= 0 && gj >= 0 && gi < GW && gj < GH) {
        const id = gj * GW + gi;
        if (inside[id] && cov[id] < 1.6) { cov[id] += al * 1.2; if (cov[id] >= 1.6) coveredCells++; }
      }
    }
    dirty = true;
  }
  function composite() {
    ink.clearRect(0, 0, W, H);
    ink.globalCompositeOperation = 'source-over'; ink.drawImage(inkBuf, 0, 0);
    ink.globalCompositeOperation = 'destination-in'; ink.drawImage(maskCv, 0, 0);
    ink.globalCompositeOperation = 'source-over';
  }
  function setProgress() {
    progress = coveredCells / totalCells;
    const k = Math.min(1, progress / GOAL);
    const len = progEl.getTotalLength ? progEl.getTotalLength() : 2200;
    progEl.style.strokeDasharray = len;
    progEl.style.strokeDashoffset = len * (1 - k);
  }

  /* ---------------- 声音 ---------------- */
  const A = BZ.Audio;
  let rubSnd = null;
  function rubSound() {
    if (rubSnd) return rubSnd;
    try {
      A.ensure();
      const ctx = A.ctx;
      const src = ctx.createBufferSource(); src.buffer = A.noise(2); src.loop = true;
      // 擦纸声调暖：低通 ≤1600Hz、去掉低频闷响，音量压柔，不出"沙沙"刺耳的高频
      const bp = ctx.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 1100; bp.Q.value = 0.4;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(A.out); src.start();
      rubSnd = { src, g, bp, ctx };
    } catch (e) { rubSnd = null; }
    return rubSnd;
  }
  function rubLevel(v) {
    if (!rubSnd) return;
    const t = rubSnd.ctx.currentTime;
    rubSnd.g.gain.setTargetAtTime(Math.min(0.09, v * 0.05), t, 0.06);
    rubSnd.bp.frequency.setTargetAtTime(900 + Math.min(700, v * 280), t, 0.08);
  }
  function stopSounds() {
    if (rubSnd) { try { rubSnd.g.gain.setTargetAtTime(0, rubSnd.ctx.currentTime, 0.03); const s = rubSnd.src; setTimeout(() => { try { s.stop(); } catch (e) { } }, 200); } catch (e) { } rubSnd = null; }
  }
  function breath() { // 吹灰
    try {
      A.ensure(); const ctx = A.ctx, t = ctx.currentTime;
      const s = ctx.createBufferSource(); s.buffer = A.noise(1.4);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1600, t + 0.4); f.frequency.linearRampToValueAtTime(400, t + 1.2);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
      s.connect(f); f.connect(g); g.connect(A.out); s.start(t); s.stop(t + 1.4);
    } catch (e) { }
  }
  function thud() {
    try {
      A.ensure(); const ctx = A.ctx, t = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.18);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.connect(g); g.connect(A.out); o.start(t); o.stop(t + 0.3);
    } catch (e) { }
  }

  /* ---------------- 粒子 ---------------- */
  const parts = [], flakes = [];
  for (let i = 0; i < 46; i++) flakes.push({ x: rand(0, 1600), y: rand(0, 900), r: rand(0.8, 2.4), v: rand(12, 34), ph: rand(0, 6) });
  function dust(x, y, n, spread, wind) {
    for (let i = 0; i < n; i++) parts.push({ x: x + rand(-spread, spread), y: y + rand(-spread, spread), vx: rand(-20, 20) + (wind || 0) * rand(0.6, 1.4), vy: wind ? rand(-60, -10) : rand(10, 50), r: rand(0.6, 2.2), life: 0, max: rand(0.6, wind ? 2.2 : 1.1), c: Math.random() < 0.7 ? '40,34,30' : '90,82,76' });
  }

  /* ---------------- 主循环 ---------------- */
  let raf = 0, last = performance.now(), done = false, finalAlpha = 0, finalTarget = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (dirty) { composite(); dirty = false; setProgress(); }
    if (finalAlpha !== finalTarget) { finalAlpha += Math.sign(finalTarget - finalAlpha) * dt * 1.4; if (Math.abs(finalAlpha - finalTarget) < 0.02) finalAlpha = finalTarget; finCv.style.opacity = finalAlpha; }
    fx.clearRect(0, 0, 1600, 900);
    fx.fillStyle = '#dfe6ea';
    flakes.forEach(f => {
      f.y += f.v * dt; f.x += Math.sin(now / 1400 + f.ph) * 8 * dt;
      if (f.y > 905) { f.y = -5; f.x = rand(0, 1600); }
      fx.globalAlpha = 0.5; fx.beginPath(); fx.arc(f.x, f.y, f.r, 0, 7); fx.fill();
    });
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life += dt;
      if (p.life > p.max) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx += Math.sin(p.y / 30 + p.life * 3) * 20 * dt;
      fx.globalAlpha = (1 - p.life / p.max) * 0.8;
      fx.fillStyle = `rgb(${p.c})`; fx.beginPath(); fx.arc(p.x, p.y, p.r, 0, 7); fx.fill();
    }
    fx.globalAlpha = 1;
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  /* ---------------- 第一段交互 ---------------- */
  let phase = 1, down = null, lastAct = performance.now(), tipped1 = false, tipped2 = false, tries = 0;
  const local = e => { const s = U.toStage(e); return { x: s.x - PX, y: s.y - PY, sx: s.x, sy: s.y }; };
  const onPaper = p => p.x > 0 && p.y > 0 && p.x < W && p.y < H;
  function moveStick(p, pressed) {
    stick.style.transform = `translate(${p.sx - 8}px, ${p.sy - 26}px) rotate(${pressed ? -28 : -38}deg)`;
  }
  root.addEventListener('pointermove', e => {
    if (phase !== 1) return;
    const p = local(e);
    stick.classList.toggle('on', onPaper(p) || !!down);
    moveStick(p, !!down);
    if (!down) return;
    const now = performance.now(), dtm = Math.max(1, now - down.t);
    const dx = p.x - down.x, dy = p.y - down.y, L = Math.hypot(dx, dy);
    if (L < 1) return;
    const speed = L / dtm;                                  // px/ms
    down.v = down.v * 0.7 + speed * 0.3;
    const strength = Math.max(0.3, Math.min(1, 1.25 - down.v * 0.35));
    const dir = Math.atan2(dy, dx), steps = Math.ceil(L / 3);
    for (let k = 1; k <= steps; k++) dab(down.x + dx * k / steps, down.y + dy * k / steps, dir, strength);
    if (Math.random() < 0.5) dust(p.sx, p.sy + 8, 2, 14);
    rubLevel(down.v);
    down.x = p.x; down.y = p.y; down.t = now;
    lastAct = now;
    if (progress >= GOAL) finishRub();
  });
  inkCv.parentNode.addEventListener('pointerdown', e => {
    if (phase !== 1) return;
    const p = local(e);
    if (!onPaper(p)) return;
    e.preventDefault();
    try { paperEl.setPointerCapture(e.pointerId); } catch (er) { }
    down = { x: p.x, y: p.y, t: performance.now(), v: 0 };
    rubSound(); dab(p.x, p.y, 0, 0.8);
    moveStick(p, true); stick.classList.add('on');
  });
  const up = () => { down = null; rubLevel(0); };
  paperEl.addEventListener('pointerup', up);
  paperEl.addEventListener('pointercancel', up);
  root.addEventListener('pointerleave', () => stick.classList.remove('on'));

  const idle = setInterval(() => {
    if (done) return;
    const t = performance.now() - lastAct;
    if (phase === 1 && !tipped1 && t > 20000) { tipped1 = true; U.tip(root, '按住鼠标不放，在整张纸上来回擦——纸边朱线走满一圈便成', 4200); }
    if (phase === 2 && !tipped2 && t > 20000) { tipped2 = true; U.tip(root, '数一数拓片上的指头：五指，指尖带钩', 4200); }
  }, 1000);

  let finishing = false;
  async function finishRub(instant) {
    if (finishing) return; finishing = true;
    phase = 1.5; down = null; rubLevel(0); stopSounds();
    stick.classList.remove('on');
    // 自动补全剩下的部分，叠成一张清楚的成品
    const f = finCv.getContext('2d');
    f.fillStyle = 'rgba(16,13,12,.93)'; f.fillRect(0, 0, W, H);
    for (let i = 0; i < 12000; i++) { f.fillStyle = `rgba(${Math.random() < 0.6 ? '6,5,5' : '58,52,48'},${rand(0.2, 0.5)})`; f.fillRect(rand(0, W), rand(0, H), rand(1, 3.5), rand(0.8, 1.6)); }
    f.globalCompositeOperation = 'destination-in'; f.drawImage(maskCv, 0, 0); f.globalCompositeOperation = 'source-over';
    progEl.style.strokeDashoffset = 0;
    if (instant) { finCv.style.opacity = 1; finalAlpha = finalTarget = 1; return; }
    A.brush && A.brush();
    // 横扫几道，把空处补上
    for (let row = 0; row < 14; row++) {
      const y = 20 + row * 44;
      for (let x = 10; x < W - 10; x += 6) dab(x, y + Math.sin(x / 40 + row) * 10, 0, 0.9);
      await U.wait(28);
    }
    finalTarget = 1;
    await U.wait(450);
    // 吹去浮灰
    breath();
    for (let k = 0; k < 6; k++) { for (let j = 0; j < 40; j++) dust(PX + rand(0, W), PY + rand(0, H), 1, 4, 140 + k * 30); await U.wait(90); }
    paperEl.classList.add('blown');
    await U.wait(900);
  }

  /* ---------------- 第二段：辨 ---------------- */
  const overlay = $('.mini-rub-overlay');
  function toPhase2() {
    phase = 2; lastAct = performance.now();
    root.classList.add('p2');
    paperEl.style.transform = `translate(${P2.tx}px, ${P2.ty}px) scale(${P2.s})`;
    titleEl.textContent = '辨 · 何 物 之 爪';
    subEl.textContent = '看拓片上的印子：这是什么的爪？';
    titleEl.classList.add('mini-rub-swap'); subEl.classList.add('mini-rub-swap');
    A.brush && A.brush();
  }
  let busy = false, guessT = [];
  root.querySelectorAll('.mini-rub-slip').forEach(slip => {
    slip.addEventListener('click', () => guess(slip.dataset.id, slip));
  });

  function shake(el, a) {
    el.animate([{ marginLeft: '0px' }, { marginLeft: -a + 'px' }, { marginLeft: a * 0.8 + 'px' }, { marginLeft: -a * 0.5 + 'px' }, { marginLeft: a * 0.25 + 'px' }, { marginLeft: '0px' }], { duration: 480, easing: 'ease-out' });
  }
  function guess(id, slip) {
    if (phase !== 2 || busy || done) return;
    lastAct = performance.now();
    if (id === 'renzhao') { win(false); return; }
    const c = CARDS.find(k => k.id === id);
    busy = true; tries++;
    root.classList.add('busy');
    slip.classList.add('wrong', 'tried');
    overlay.innerHTML = `<g class="mini-rub-guess">${figure(id, P.gold)}</g>${missSvg(c.miss)}`;
    overlay.classList.remove('match'); overlay.classList.add('on');
    BZ.Audio.drip && BZ.Audio.drip();
    guessT.push(setTimeout(() => { thud(); shake(paperEl, 8); shake(slip, 10); }, 420));
    U.tip(root, c.why, 2600);
    guessT.push(setTimeout(() => overlay.classList.remove('on'), 2100));
    guessT.push(setTimeout(() => {
      if (done) return;
      overlay.innerHTML = '';
      slip.classList.remove('wrong');
      root.classList.remove('busy');
      busy = false; lastAct = performance.now();
    }, 2550));
  }

  let resolveFn;
  async function win(instant) {
    if (done) return; done = true;
    phase = 3;
    guessT.forEach(clearTimeout); busy = true;
    root.classList.add('busy');
    root.querySelectorAll('.mini-rub-slip').forEach(k => { k.classList.remove('wrong'); k.classList.toggle('chosen', k.dataset.id === 'renzhao'); });
    if (!instant) {
      // 人爪图示叠上去，严丝合缝
      overlay.innerHTML = `<g class="mini-rub-guess">${figure('renzhao', P.gold)}</g>`;
      overlay.classList.add('on', 'match');
      BZ.Audio.drip && BZ.Audio.drip();
      await U.wait(750);
      paperEl.classList.add('lit');
      A.clap && A.clap();
      await U.wait(650);
      // 朱笔一圈
      const circ = $('.mini-rub-circle');
      circ.innerHTML = `<path class="mini-rub-ring" d="M250 94 C401 85 453 217 447 352 C440 484 358 587 239 583 C110 578 36 471 45 329 C53 188 138 99 263 101 C336 103 382 128 410 166" />
        <path class="mini-rub-ring thin" d="M246 108 C390 99 440 224 434 354 C427 477 354 574 241 571 C118 567 49 466 58 329 C66 199 142 112 259 112" />`;
      A.brush && A.brush();
      await U.wait(900);
      overlay.classList.add('settle');
      paperEl.classList.add('sealed');
      A.gong(false);
      for (let i = 0; i < 24; i++) dust(PX + P2.tx + W * P2.s * 0.78, PY + P2.ty + H * P2.s * 0.84, 1, 30);
      await U.wait(1900);
    }
    finish();
  }
  function finish() {
    clearInterval(idle); cancelAnimationFrame(raf); stopSounds();
    BZ.Mini._active = null;
    root.classList.add('out');
    setTimeout(() => root.remove(), instantEnd ? 0 : 400);
    resolveFn({ card: 'renzhao', tries });
  }
  let instantEnd = false;

  return new Promise(res => {
    resolveFn = res;
    BZ.Mini._active = {
      name: 'rub',
      solve() {
        if (done) return;
        instantEnd = true;
        finishRub(true);
        win(true);
      },
    };
    (async () => {
      if (opts.skipRub) { await finishRub(true); paperEl.classList.add('blown'); toPhase2(); return; }
      // 等第一段完成
      while (phase === 1 || (phase === 1.5 && !paperEl.classList.contains('blown'))) { await U.wait(100); if (done) return; }
      await U.wait(300);
      if (!done) toPhase2();
    })();
  });
};
