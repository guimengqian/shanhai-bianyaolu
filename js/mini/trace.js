/* 小游戏 · 卯时落笔：用白泽毫在《白泽图》上描出精怪之名
 * BZ.Mini.trace({ text:'狍鸮' }) → Promise<{ text, quality }>
 * 每个字一个米字格，按住拖动描红；覆盖够、出格不多即成字，字干透后收进右侧一列，全部写完盖朱印。
 */
(function () {
  const U = BZ.MiniUtil;
  const FONT = '"Kaiti SC","STKaiti","KaiTi",serif';
  const S = 500, R = 2;                 // 米字格边长（舞台像素）、画布倍率
  const GX = 340, GY = 196;             // 米字格左上角（舞台坐标）
  const FS = 360;                       // 描红字号
  const COLX = 1092, COLY = 214, SLOT = 132, SGAP = 16; // 右侧成字列
  const MAXR = 19, NB = 18;             // 笔锋最大半径、笔毫根数
  const N = 125;                        // 判定用的低分辨率网格
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function canvas(w, h, r, cls) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * r); c.height = Math.round(h * r);
    c.style.width = w + 'px'; c.style.height = h + 'px';
    if (cls) c.className = cls;
    const x = c.getContext('2d', { willReadFrequently: r === 1 && w <= N });
    x.setTransform(r, 0, 0, r, 0, 0);
    return c;
  }

  // 宣纸：底色、纤维、斑点、朱丝栏
  function paintPaper(c, w, h) {
    const x = c.getContext('2d');
    const g = x.createRadialGradient(w * .45, h * .4, 60, w * .5, h * .5, w * .7);
    g.addColorStop(0, '#f1e6d0'); g.addColorStop(.7, '#ead9bb'); g.addColorStop(1, '#d9c3a0');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {           // 大片的浅褐晕斑
      const cx = Math.random() * w, cy = Math.random() * h, r = 40 + Math.random() * 140;
      const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, 'rgba(185,130,90,.05)'); rg.addColorStop(1, 'rgba(185,130,90,0)');
      x.fillStyle = rg; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    x.lineCap = 'round';
    for (let i = 0; i < 1400; i++) {         // 纤维
      const px = Math.random() * w, py = Math.random() * h, a = Math.random() * Math.PI * 2, l = 4 + Math.random() * 26;
      x.strokeStyle = Math.random() < .65 ? `rgba(138,90,59,${.04 + Math.random() * .07})` : `rgba(255,251,240,${.2 + Math.random() * .3})`;
      x.lineWidth = .4 + Math.random() * .6;
      x.beginPath(); x.moveTo(px, py);
      x.quadraticCurveTo(px + Math.cos(a + .6) * l * .5, py + Math.sin(a + .6) * l * .5, px + Math.cos(a) * l, py + Math.sin(a) * l);
      x.stroke();
    }
    for (let i = 0; i < 380; i++) {
      x.fillStyle = `rgba(42,29,22,${.05 + Math.random() * .12})`;
      x.beginPath(); x.arc(Math.random() * w, Math.random() * h, .4 + Math.random() * 1.1, 0, 7); x.fill();
    }
    // 四边微焦
    [[0, 0, 0, 40], [0, h, 0, h - 40], [0, 0, 40, 0], [w, 0, w - 40, 0]].forEach(([a, b, c2, d]) => {
      const lg = x.createLinearGradient(a, b, c2, d);
      lg.addColorStop(0, 'rgba(138,90,59,.28)'); lg.addColorStop(1, 'rgba(138,90,59,0)');
      x.fillStyle = lg; x.fillRect(0, 0, w, h);
    });
    // 左侧装订处的阴影
    const sg = x.createLinearGradient(0, 0, 70, 0);
    sg.addColorStop(0, 'rgba(42,29,22,.42)'); sg.addColorStop(1, 'rgba(42,29,22,0)');
    x.fillStyle = sg; x.fillRect(0, 0, 70, h);
    // 朱丝栏：版框与行线
    x.strokeStyle = 'rgba(184,50,42,.42)';
    x.lineWidth = 2.2; x.strokeRect(46, 30, w - 92, h - 60);
    x.lineWidth = 1; x.strokeRect(52, 36, w - 104, h - 72);
    x.strokeStyle = 'rgba(184,50,42,.3)'; x.lineWidth = 1.1;
    [680, 740, 780, 828, 988].forEach(lx => { x.beginPath(); x.moveTo(lx, 36); x.lineTo(lx, h - 36); x.stroke(); });
    // 版心小字
    x.fillStyle = 'rgba(138,90,59,.55)'; x.font = '22px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    Array.from('白澤圖').forEach((ch, i) => x.fillText(ch, 760, 130 + i * 30));
    x.beginPath(); x.moveTo(752, 80); x.lineTo(760, 92); x.lineTo(768, 80); x.fillStyle = 'rgba(184,50,42,.5)'; x.fill();
    Array.from('卷一').forEach((ch, i) => x.fillText(ch, 760, 260 + i * 30));
  }

  function paintGrid(x) {
    x.save();
    x.strokeStyle = 'rgba(184,50,42,.85)'; x.lineWidth = 2.4; x.strokeRect(3, 3, S - 6, S - 6);
    x.strokeStyle = 'rgba(184,50,42,.45)'; x.lineWidth = 1; x.strokeRect(10, 10, S - 20, S - 20);
    x.setLineDash([9, 7]); x.strokeStyle = 'rgba(184,50,42,.34)'; x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(S / 2, 10); x.lineTo(S / 2, S - 10); x.moveTo(10, S / 2); x.lineTo(S - 10, S / 2);
    x.moveTo(10, 10); x.lineTo(S - 10, S - 10); x.moveTo(S - 10, 10); x.lineTo(10, S - 10);
    x.stroke();
    x.restore();
  }

  // 把单字按视觉中心放进 S×S 的格子
  function glyphAt(x, ch, size) {
    x.font = `${size}px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    const m = x.measureText(ch);
    let w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    if (!w || !h) { w = size; h = size; }
    const k = Math.min(1, 400 / Math.max(w, h));
    if (k < 1) return glyphAt(x, ch, size * k);
    return { x: S / 2 - w / 2 + m.actualBoundingBoxLeft, y: S / 2 - h / 2 + m.actualBoundingBoxAscent, size };
  }

  const BRUSH_SVG = `<svg width="46" height="270" viewBox="0 0 46 270">
    <defs>
      <linearGradient id="mtr-hair" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#efe3cc"/><stop offset=".45" stop-color="#dfe6ea"/>
        <stop class="mtr-wet" offset=".62" stop-color="#2a2420"/><stop offset="1" stop-color="#0d0b0a"/></linearGradient>
      <linearGradient id="mtr-shaft" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#6e4630"/><stop offset=".4" stop-color="#b9825a"/><stop offset="1" stop-color="#5a3a28"/></linearGradient>
    </defs>
    <path d="M23 18 C14 8 16 0 23 2 C30 0 32 8 23 18" fill="none" stroke="#b8322a" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="16" y="16" width="14" height="172" rx="6" fill="url(#mtr-shaft)" stroke="#1a1414" stroke-width="1.4"/>
    <path d="M16.5 74 H29.5 M16.5 132 H29.5" stroke="#1a1414" stroke-width="1.2"/>
    <path d="M18 70 C21 66 25 66 28 70 M18 128 C21 124 25 124 28 128" stroke="#e2c886" stroke-width=".9" fill="none" opacity=".7"/>
    <rect x="13.5" y="184" width="19" height="20" rx="3" fill="#c9a45c" stroke="#1a1414" stroke-width="1.4"/>
    <path d="M14 190 H32 M14 198 H32" stroke="#8a5a3b" stroke-width="1"/>
    <g class="mtr-hairg"><path d="M14.5 204 C11 224 16 248 23 270 C30 248 35 224 31.5 204Z" fill="url(#mtr-hair)" stroke="#1a1414" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M19 210 C18 228 20 244 23 258 M27 210 C28 226 26 242 23.5 256" stroke="#c9c4bc" stroke-width=".7" fill="none" opacity=".7"/></g>
  </svg>`;

  const INKSTONE_SVG = `<svg width="190" height="250" viewBox="0 0 190 250">
    <defs>
      <radialGradient id="mtr-pool" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#3b3330"/><stop offset=".5" stop-color="#14100e"/><stop offset="1" stop-color="#0d0b0a"/></radialGradient>
      <linearGradient id="mtr-stone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2e2420"/><stop offset="1" stop-color="#1a1414"/></linearGradient>
    </defs>
    <ellipse cx="96" cy="236" rx="86" ry="10" fill="#000" opacity=".45"/>
    <rect x="12" y="10" width="166" height="220" rx="20" fill="url(#mtr-stone)" stroke="#1a1414" stroke-width="2.4"/>
    <rect x="12" y="10" width="166" height="220" rx="20" fill="none" stroke="#8a5a3b" stroke-width="1.2" opacity=".7"/>
    <rect x="24" y="22" width="142" height="196" rx="14" fill="#241a16" stroke="#0d0b0a" stroke-width="1.6"/>
    <path d="M40 40 C48 28 64 30 66 40 C72 30 92 30 94 42 C100 34 118 34 120 44 C130 38 146 42 150 52" fill="none" stroke="#8a5a3b" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>
    <path d="M62 40 C60 46 68 48 70 43 M92 42 C90 48 98 50 100 45" fill="none" stroke="#8a5a3b" stroke-width="1.1" opacity=".7"/>
    <ellipse cx="95" cy="82" rx="58" ry="26" fill="#0d0b0a" stroke="#3a2c24" stroke-width="1.4"/>
    <ellipse class="mtr-pool" cx="95" cy="84" rx="52" ry="21" fill="url(#mtr-pool)"/>
    <path class="mtr-shine" d="M66 76 C78 70 96 69 112 72" stroke="#dfe6ea" stroke-width="2" fill="none" stroke-linecap="round" opacity=".35"/>
    <path d="M44 124 C44 114 52 110 62 110 H128 C138 110 146 114 146 124 V192 C146 200 140 206 132 206 H58 C50 206 44 200 44 192Z" fill="#2c221d" stroke="#0d0b0a" stroke-width="1.4"/>
    <path class="mtr-sheen" d="M54 132 C80 122 112 124 136 136 C138 160 134 184 126 196 C104 200 80 200 60 194 C52 176 50 154 54 132Z" fill="#0d0b0a" opacity=".85"/>
    <path d="M64 140 C84 134 104 134 122 140" stroke="#dfe6ea" stroke-width="1.4" fill="none" opacity=".18"/>
    <g transform="rotate(-24 150 170)">
      <rect x="138" y="108" width="24" height="112" rx="3" fill="#14100e" stroke="#8a5a3b" stroke-width="1.2"/>
      <path d="M144 134 C146 128 154 128 156 134 C156 140 146 140 144 134Z M150 150 V190" stroke="#c9a45c" stroke-width="1.2" fill="none"/>
      <path d="M140 216 H160" stroke="#3b3330" stroke-width="3"/>
    </g>
  </svg>`;

  BZ.Mini.trace = function (opts) {
    opts = opts || {};
    const chars = Array.from(String(opts.text || '狍鸮')).slice(0, 3);
    if (!chars.length) chars.push('狍');
    const text = chars.join('');

    return new Promise(resolve => {
      const root = U.root('mini-trace', `
        <div class="mini-trace-desk"></div>
        <div class="mini-trace-paper"></div>
        <div class="mini-trace-col"></div>
        <div class="mini-trace-stone" title="蘸墨">${INKSTONE_SVG}<div class="mini-trace-stonelbl">蘸 墨</div></div>
        <div class="mini-trace-dawn"></div>
        <div class="mini-title">卯时 · 落笔</div>
        <div class="mini-sub">按住拖动，用白泽毫顺着淡朱字样描出它的名字</div>
        <button class="btn mini-trace-redo">重写此字</button>
        <div class="mini-trace-area"></div>
        <div class="mini-trace-brush">${BRUSH_SVG}</div>`);
      const $ = s => root.querySelector(s);
      const paperEl = $('.mini-trace-paper'), colEl = $('.mini-trace-col'), area = $('.mini-trace-area');
      const brushEl = $('.mini-trace-brush'), redoBtn = $('.mini-trace-redo'), stone = $('.mini-trace-stone');
      const pool = $('.mtr-pool'), sheen = $('.mtr-sheen'), wetStop = $('.mtr-wet');

      const PW = 1080, PH = 724;
      const paperC = canvas(PW, PH, 1.5); paintPaper(paperC, PW, PH);
      paperEl.appendChild(paperC);
      const gridC = canvas(S, S, R, 'mini-trace-grid'); paintGrid(gridC.getContext('2d'));
      root.insertBefore(gridC, colEl);

      // 成字列里的空格位
      chars.forEach((_, i) => {
        const s = document.createElement('div'); s.className = 'mini-trace-slot';
        s.style.top = (COLY + i * (SLOT + SGAP)) + 'px'; s.style.left = COLX + 'px';
        colEl.appendChild(s);
      });
      const slots = colEl.querySelectorAll('.mini-trace-slot');

      // ── 状态 ──
      let idx = -1, cell = null, guide = null, halo = null, inkC = null, ix = null, hx = null;
      let gMask = null, dMask = null, gCount = 1, glyphPos = null;
      let ink = 1, busy = true, done = false, down = false, raf = 0, lastT = 0;
      const ptr = { x: 800, y: 450 }, tip = { x: 800, y: 450 }, cur = { x: 800, y: 450 };
      let r = MAXR, speedS = 0, vx = 0, vy = 0, travel = 0, strokeT = 0, dry = 0, overUI = false, inside = false;
      let bristles = [];
      const qual = [];
      let hintT = 0, hinted = false, spillWarned = false, lowInkWarned = false;
      const timers = [];
      const later = (fn, ms) => timers.push(setTimeout(fn, ms));

      // ── 声音：笔毫擦纸的沙沙声，随速度与干湿变化 ──
      let snd = null;
      function soundOn() {
        if (snd) return;
        try {
          BZ.Audio.ensure(); const ac = BZ.Audio.ctx;
          const src = ac.createBufferSource(); src.buffer = BZ.Audio.noise(2); src.loop = true;
          // 运笔声调暖：低通 ≤1600Hz + 去低频，音量压柔
          const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1000; f.Q.value = .4;
          const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 200;
          const g = ac.createGain(); g.gain.value = 0;
          src.connect(f); f.connect(hp); hp.connect(g); g.connect(BZ.Audio.out); src.start();
          snd = { src, f, g, ac };
        } catch (e) { snd = null; }
      }
      function soundSet(level, d) {
        if (!snd) return;
        const t = snd.ac.currentTime;
        snd.g.gain.setTargetAtTime(Math.min(0.07, level * 0.45), t, .06);
        snd.f.frequency.setTargetAtTime(Math.min(1600, 850 + d * 700), t, .1);
      }
      function soundOff() { if (snd) { try { snd.src.stop(); snd.g.disconnect(); } catch (e) {} snd = null; } }

      function thump() {
        try {
          BZ.Audio.ensure(); const ac = BZ.Audio.ctx, t = ac.currentTime;
          const o = ac.createOscillator(); o.type = 'sine';
          o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(48, t + .25);
          const g = ac.createGain(); g.gain.setValueAtTime(.55, t); g.gain.exponentialRampToValueAtTime(.0001, t + .4);
          o.connect(g); g.connect(BZ.Audio.out); o.start(t); o.stop(t + .45);
        } catch (e) {}
        BZ.Audio.clap();
      }

      // ── 砚台 ──
      function showInk() {
        pool.setAttribute('ry', (5 + 16 * ink).toFixed(1));
        pool.setAttribute('rx', (30 + 22 * ink).toFixed(1));
        sheen.setAttribute('opacity', (.25 + .6 * ink).toFixed(2));
        wetStop.setAttribute('offset', (.92 - .34 * ink).toFixed(2));
        stone.classList.toggle('low', ink < .3);
      }
      function refill(silent) {
        ink = 1; lowInkWarned = false; showInk();
        if (!silent) {
          BZ.Audio.drip();
          stone.classList.remove('dip'); void stone.offsetWidth; stone.classList.add('dip');
        }
      }

      // ── 一个字 ──
      function newCell() {
        idx++;
        const ch = chars[idx];
        cell = document.createElement('div'); cell.className = 'mini-trace-cell';
        guide = canvas(S, S, R, 'mtr-guide');
        halo = canvas(S, S, R, 'mtr-halo');
        inkC = canvas(S, S, R, 'mtr-ink');
        cell.append(guide, halo, inkC);
        root.insertBefore(cell, colEl);
        ix = inkC.getContext('2d'); hx = halo.getContext('2d');
        const gx = guide.getContext('2d');
        glyphPos = glyphAt(gx, ch, FS);
        gx.font = `${glyphPos.size}px ${FONT}`;
        gx.fillStyle = 'rgba(232,133,122,.5)'; gx.fillText(ch, glyphPos.x, glyphPos.y);
        gx.strokeStyle = 'rgba(184,50,42,.28)'; gx.lineWidth = 1.2; gx.strokeText(ch, glyphPos.x, glyphPos.y);
        // 判定蒙版：字形本体 与 放宽后的字形
        const big = canvas(S, S, 1), bx = big.getContext('2d');
        bx.font = `${glyphPos.size}px ${FONT}`; bx.fillStyle = '#000'; bx.fillText(ch, glyphPos.x, glyphPos.y);
        gMask = downMask(big, 110);
        bx.strokeStyle = '#000'; bx.lineWidth = 30; bx.lineJoin = 'round'; bx.strokeText(ch, glyphPos.x, glyphPos.y);
        dMask = downMask(big, 30);
        gCount = gMask.reduce((a, b) => a + b, 0) || 1;
        slots.forEach((s, i) => s.classList.toggle('cur', i === idx));
        hintT = performance.now(); hinted = false; spillWarned = false;
        refill(true);
        cell.classList.add('in');
        busy = false;
      }

      const small = canvas(N, N, 1), sx = small.getContext('2d', { willReadFrequently: true });
      function downMask(src, th) {
        sx.setTransform(1, 0, 0, 1, 0, 0);
        sx.clearRect(0, 0, N, N); sx.imageSmoothingQuality = 'high';
        sx.drawImage(src, 0, 0, N, N);
        const d = sx.getImageData(0, 0, N, N).data, m = new Uint8Array(N * N);
        for (let i = 0; i < N * N; i++) m[i] = d[i * 4 + 3] > th ? 1 : 0;
        return m;
      }
      function judge() {
        const m = downMask(inkC, 60);
        const dil = new Uint8Array(N * N);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          if (!m[y * N + x]) continue;
          for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
            const xx = x + ox, yy = y + oy;
            if (xx >= 0 && yy >= 0 && xx < N && yy < N) dil[yy * N + xx] = 1;
          }
        }
        let cov = 0, I = 0, out = 0;
        for (let i = 0; i < N * N; i++) {
          if (gMask[i] && dil[i]) cov++;
          if (m[i]) { I++; if (!dMask[i]) out++; }
        }
        return { cov: cov / gCount, spill: I ? out / I : 0, I };
      }

      // ── 笔触 ──
      function resetBristles() {
        bristles = [];
        for (let i = 0; i < NB; i++) {
          const o = -1 + 2 * (i + .5) / NB + (Math.random() - .5) * .06;
          bristles.push({ o, len: 1 - Math.random() * .12 * Math.abs(o), ph: Math.random() * 7, dry: false });
        }
      }
      function tone(d) {
        const k = clamp(d + Math.sin(travel / 85) * .06, 0, 1);
        return `rgb(${Math.round(lerp(14, 66, k))},${Math.round(lerp(11, 56, k))},${Math.round(lerp(10, 50, k))})`;
      }
      function seg(a, b, ra, rb, d) {
        const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
        if (L < .01) return;
        const nx = -dy / L, ny = dx / L, col = tone(d);
        ix.globalCompositeOperation = 'darken';
        ix.fillStyle = col; ix.strokeStyle = col;
        if (d < .55) {               // 湿润时的实心墨芯
          const k = (1 - d * 1.5) * .9;
          ix.beginPath();
          ix.moveTo(a.x + nx * ra * k, a.y + ny * ra * k); ix.lineTo(b.x + nx * rb * k, b.y + ny * rb * k);
          ix.lineTo(b.x - nx * rb * k, b.y - ny * rb * k); ix.lineTo(a.x - nx * ra * k, a.y - ny * ra * k);
          ix.closePath(); ix.fill();
          ix.beginPath(); ix.arc(b.x, b.y, rb * k, 0, 7); ix.fill();
        }
        // 笔毫：干了会一根根断开，形成飞白
        const pDry = d * d * .05, pWet = (1 - d) * .06;
        ix.lineCap = 'round';
        const w0 = Math.max(.9, (ra + rb) / NB * 1.2);
        for (let pass = 0; pass < 2; pass++) {   // 两遍：粗细不一的毫
          ix.lineWidth = w0 * (pass ? .7 : 1.25);
          ix.beginPath();
          for (let i = pass; i < bristles.length; i += 2) {
            const br = bristles[i];
            const edge = .55 + Math.abs(br.o) * .9;
            if (!br.dry && Math.random() < pDry * L * edge) br.dry = true;
            else if (br.dry && Math.random() < pWet * L / edge) br.dry = false;
            if (br.dry) continue;
            // 每根毫的张开程度随行笔慢慢起伏，边缘因此不齐
            const wob = 1 + Math.sin(travel / 23 + br.ph) * .07 * Math.abs(br.o);
            const oa = br.o * br.len * wob, ob = br.o * br.len * (1 + Math.sin((travel + L) / 23 + br.ph) * .07 * Math.abs(br.o));
            ix.moveTo(a.x + nx * oa * ra, a.y + ny * oa * ra);
            ix.lineTo(b.x + nx * ob * rb, b.y + ny * ob * rb);
          }
          ix.stroke();
        }
        // 慢处墨晕
        if (d < .4 && speedS < .14) {
          hx.fillStyle = 'rgba(20,16,14,.05)';
          hx.beginPath(); hx.arc(b.x, b.y, rb * 1.45, 0, 7); hx.fill();
        }
      }
      function head(p) {
        // 起笔：斜切入纸的一个圆头，带一圈晕
        hx.fillStyle = 'rgba(20,16,14,.1)';
        hx.beginPath(); hx.arc(p.x - 2, p.y - 2, MAXR * 1.5, 0, 7); hx.fill();
        ix.globalCompositeOperation = 'darken'; ix.fillStyle = tone(dry);
        ix.save(); ix.translate(p.x - 3, p.y - 3); ix.rotate(-.75);
        ix.beginPath(); ix.ellipse(0, 0, MAXR * .9, MAXR * .66, 0, 0, 7); ix.fill();
        for (let i = 0; i < 14; i++) {     // 毛边
          const a = Math.random() * 7, rr = MAXR * (.7 + Math.random() * .3);
          ix.beginPath(); ix.arc(Math.cos(a) * rr * .45, Math.sin(a) * rr * .32, rr * .4, 0, 7); ix.fill();
        }
        ix.restore();
      }
      function tail() {
        const sp = Math.hypot(vx, vy);
        if (sp < .1 || r < 2) return;      // 慢收：回锋，不出锋
        const ux = vx / sp, uy = vy / sp, L = clamp(sp * 60, 14, 64), steps = 10;
        let a = { x: tip.x, y: tip.y }, ra = r;
        const curl = (Math.random() - .5) * .25;
        for (let i = 1; i <= steps; i++) {
          const t = i / steps, ang = curl * t;
          const b = { x: tip.x + (ux * Math.cos(ang) - uy * Math.sin(ang)) * L * t, y: tip.y + (uy * Math.cos(ang) + ux * Math.sin(ang)) * L * t };
          const rb = r * Math.pow(1 - t, 1.5) + .4;
          seg(a, b, ra, rb, clamp(dry + t * .55, 0, .95));
          a = b; ra = rb;
        }
      }

      function frame(t) {
        raf = requestAnimationFrame(frame);
        const dt = Math.min(50, t - (lastT || t)) || 16; lastT = t;
        const k = 1 - Math.pow(1 - (down ? .34 : .45), dt / 16.7);
        const px = tip.x, py = tip.y;
        tip.x += (ptr.x - tip.x) * k; tip.y += (ptr.y - tip.y) * k;
        if (down && cell) {
          const dx = tip.x - px, dy = tip.y - py, L = Math.hypot(dx, dy);
          const sp = L / dt;
          speedS = lerp(speedS, sp, .22);
          vx = lerp(vx, dx / dt, .3); vy = lerp(vy, dy / dt, .3);
          const age = t - strokeT;
          const press = age < 140 ? lerp(.82, 1, age / 140) : 1;
          const target = MAXR * clamp(1.1 - speedS * .62, .26, 1.04) * press;
          const r0 = r; r = lerp(r, target, .2);
          dry = clamp(.04 + speedS * .26 + (1 - ink) * .62 + clamp(travel / 1500, 0, .3), 0, .93);
          if (L > .3) {
            seg({ x: px - GX, y: py - GY }, { x: tip.x - GX, y: tip.y - GY }, r0, r, dry);
            travel += L;
            ink = Math.max(.04, ink - L / 2400);
          } else if (speedS < .05) {
            hx.fillStyle = 'rgba(20,16,14,.025)';
            hx.beginPath(); hx.arc(tip.x - GX, tip.y - GY, r * 1.6, 0, 7); hx.fill();
          }
          soundSet(Math.min(.16, speedS * .2) * (.6 + dry), dry);
          if (Math.random() < .1) showInk();
          if (ink < .2 && !lowInkWarned) { lowInkWarned = true; U.tip(root, '墨快干了——点一下砚台蘸墨'); }
        }
        // 笔杆：比笔尖再慢半拍
        const kc = 1 - Math.pow(1 - .5, dt / 16.7);
        cur.x += (tip.x - cur.x) * kc; cur.y += (tip.y - cur.y) * kc;
        const lean = clamp((tip.x - cur.x) * -.5, -14, 14) + 16;
        brushEl.style.transform = `translate(${tip.x - 23}px,${tip.y - 270}px) rotate(${lean}deg)`;
        brushEl.classList.toggle('hide', overUI || !inside);
        if (!busy && !hinted && performance.now() - hintT > 20000) {
          hinted = true; U.tip(root, '顺着淡红字样一笔笔描，墨要盖住字形', 3600);
        }
      }

      // ── 输入 ──
      const onMove = e => {
        const p = U.toStage(e); ptr.x = p.x; ptr.y = p.y; inside = true;
        overUI = !!(e.target.closest && e.target.closest('.btn'));
      };
      root.addEventListener('pointermove', onMove);
      root.addEventListener('pointerleave', () => { inside = false; });
      root.addEventListener('pointerenter', () => { inside = true; });
      area.addEventListener('pointerdown', e => {
        if (busy || done || e.button > 0) return;
        e.preventDefault();
        try { area.setPointerCapture(e.pointerId); } catch (er) {}
        onMove(e);
        tip.x = ptr.x; tip.y = ptr.y;
        down = true; strokeT = performance.now(); travel = 0; speedS = 0; vx = vy = 0; r = MAXR * .9;
        dry = clamp(.04 + (1 - ink) * .62, 0, .9);
        resetBristles();
        head({ x: tip.x - GX, y: tip.y - GY });
        brushEl.classList.add('down');
        soundOn(); BZ.Audio.brush();
        hintT = Math.min(hintT, performance.now());
      });
      const up = e => {
        if (!down) return;
        down = false; brushEl.classList.remove('down');
        try { area.releasePointerCapture(e.pointerId); } catch (er) {}
        if (cell) tail();
        soundSet(0, 0); showInk();
        if (busy || done) return;
        const j = judge();
        if (j.cov >= .6 && j.spill <= .45) charDone(j);
        else if (!spillWarned && j.spill > .45 && (j.cov > .4 || j.I > gCount * .5)) {
          spillWarned = true;
          U.tip(root, '落笔太散，字不成形', 3000);
          redoBtn.classList.add('pulse');
          cell.classList.add('shake'); later(() => cell && cell.classList.remove('shake'), 450);
        }
      };
      area.addEventListener('pointerup', up);
      area.addEventListener('pointercancel', up);
      area.addEventListener('lostpointercapture', up);

      stone.addEventListener('pointerdown', e => { if (!done) { e.preventDefault(); refill(); } });
      redoBtn.addEventListener('click', () => {
        if (busy || done || !cell) return;
        redoBtn.classList.remove('pulse'); spillWarned = false;
        BZ.Audio.brush();
        const c1 = inkC, c2 = halo;
        [c1, c2].forEach(c => c.classList.add('wash'));
        later(() => {
          [c1, c2].forEach(c => { const x = c.getContext('2d'); x.clearRect(0, 0, S, S); c.classList.remove('wash'); });
        }, 380);
        refill(true);
      });

      // ── 成字 ──
      async function charDone(j) {
        busy = true; soundSet(0, 0);
        redoBtn.classList.remove('pulse');
        qual.push((Math.min(1, j.cov) + (1 - j.spill)) / 2);
        const ch = chars[idx], c = cell;
        BZ.Audio.drip();
        // 收进字形内的那部分墨
        const trim = canvas(S, S, R, 'mtr-trim'), tx = trim.getContext('2d');
        tx.drawImage(inkC, 0, 0, S, S);
        tx.globalCompositeOperation = 'destination-in';
        tx.font = `${glyphPos.size}px ${FONT}`; tx.fillStyle = '#000'; tx.strokeStyle = '#000';
        tx.lineWidth = 14; tx.lineJoin = 'round';
        tx.fillText(ch, glyphPos.x, glyphPos.y); tx.strokeText(ch, glyphPos.x, glyphPos.y);
        // 字形本身化作浓墨，带一点纸纹
        const gl = canvas(S, S, R, 'mtr-glyph'), gx = gl.getContext('2d');
        gx.font = `${glyphPos.size}px ${FONT}`; gx.fillStyle = '#120e0c';
        gx.fillText(ch, glyphPos.x, glyphPos.y);
        gx.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 700; i++) {
          gx.fillStyle = `rgba(0,0,0,${Math.random() * .25})`;
          gx.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, .6 + Math.random());
        }
        c.insertBefore(gl, inkC); c.insertBefore(trim, inkC);
        void c.offsetWidth;
        c.classList.add('dry');
        await U.wait(1250);
        if (done) return;
        c.classList.add('glow');
        BZ.Audio.gong(false);
        await U.wait(650);
        if (done) return;
        // 飞入右侧成字列
        const sy = COLY + idx * (SLOT + SGAP);
        c.style.transform = `translate(${COLX - GX}px,${sy - GY}px) scale(${SLOT / S})`;
        c.classList.add('fly');
        slots[idx].classList.add('filled');
        await U.wait(950);
        if (done) return;
        c.classList.remove('glow');
        if (idx + 1 < chars.length) newCell();
        else finale();
      }

      async function finale() {
        slots.forEach(s => s.classList.remove('cur'));
        gridC.classList.add('fade'); redoBtn.classList.add('gone');
        root.classList.add('allglow');
        await U.wait(900);
        if (done) return;
        const seal = document.createElement('div');
        seal.className = 'mini-trace-seal';
        seal.style.left = (COLX + SLOT / 2 - 46) + 'px';
        seal.style.top = (COLY + chars.length * (SLOT + SGAP) + 4) + 'px';
        seal.innerHTML = `<svg width="92" height="92" viewBox="0 0 92 92">
          <defs><filter id="mtr-rough"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/>
          <feDisplacementMap in="SourceGraphic" scale="3.5"/></filter>
          <mask id="mtr-sealmask"><rect width="92" height="92" fill="#fff"/>
          <g fill="#000">${Array.from({ length: 40 }, () => `<circle cx="${(Math.random() * 92).toFixed(1)}" cy="${(Math.random() * 92).toFixed(1)}" r="${(.5 + Math.random() * 1.6).toFixed(1)}"/>`).join('')}</g></mask></defs>
          <g filter="url(#mtr-rough)" mask="url(#mtr-sealmask)">
            <rect x="3" y="3" width="86" height="86" rx="6" fill="#b8322a"/>
            <rect x="9" y="9" width="74" height="74" rx="3" fill="none" stroke="#efe3cc" stroke-width="2.4"/>
            <text x="46" y="40" text-anchor="middle" font-size="31" fill="#efe3cc" font-family='"Kaiti SC","STKaiti",serif'>白</text>
            <text x="46" y="74" text-anchor="middle" font-size="31" fill="#efe3cc" font-family='"Kaiti SC","STKaiti",serif'>澤</text>
          </g></svg>`;
        root.insertBefore(seal, $('.mini-trace-dawn'));
        later(thump, 260);
        await U.wait(260 + 800 + 400);
        if (done) return;
        const q = qual.length ? qual.reduce((a, b) => a + b, 0) / qual.length : 1;
        finish({ text, quality: Math.round(clamp(q, 0, 1) * 100) / 100 });
      }

      function finish(res) {
        if (done) return;
        done = true; busy = true;
        cancelAnimationFrame(raf);
        timers.forEach(clearTimeout);
        soundOff();
        BZ.Mini._active = null;
        root.remove();
        resolve(res);
      }

      BZ.Mini._active = {
        name: 'trace',
        solve() { finish({ text, quality: 1 }); },
        // 自测用：当前字序号与判定
        state() { return { idx, busy, ink, ...(cell && !busy ? judge() : {}) }; },
      };

      showInk();
      raf = requestAnimationFrame(frame);
      const ready = document.fonts && document.fonts.load
        ? Promise.race([document.fonts.load(`${FS}px ${FONT}`, text).catch(() => {}), U.wait(1500)])
        : Promise.resolve();
      ready.then(() => { if (!done) newCell(); });
    });
  };
})();
