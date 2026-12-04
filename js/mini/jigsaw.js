/* 小游戏：铜匠铺 · 铜片拼字（jigsaw）
 * BZ.Mini.jigsaw({ firstTime, text }) → Promise<{ ok:true, card:'tongxue', moves, time }>（time 单位：秒）
 * 墙角散落着九块铜片，拼回一块 3×3 的铜板。铜板上凹铸着小篆「銅穴有獸」四个大字（2×2，字形见 SEAL），
 * 字跨过拼块的边界，要看笔画怎么接。铜面的锤痕、铜锈每局随机生成。
 * 拖一块铜片放进格子：放对 → 吸附、咔一声、边缘亮一下，此后锁定；放错 → 落进格子摇一摇、边缘发红，再弹回原处；
 * 放在铜板外 → 就留在那里（可以自己理一理）。30 秒没进展，一块没放对的铜片和它的目标格一起闪一下。
 * 全部拼好：接缝消失，金光从笔画里流过，浮出注语、盖朱印「铜穴」，约 3 秒后结束。
 * moves = 往铜板上放的次数（放对放错都算）。
 * 自动化：BZ.Mini._active.solve() 把所有铜片归位并播收尾；_active.debug() 返回当前局面。
 */
(function () {
  const U = BZ.MiniUtil;
  const S = 600, CELL = 200, N = 3;               // 铜板（字面）大小、格子
  const BX = 500, BY = 166;                       // 铜板左上角（舞台坐标）
  const M = 28;                                   // 底座比字面多出的一圈边
  const SR = 2;                                   // 画布超采样
  const TRAY_SCALE = 0.8;                         // 散落在两边时略小一点
  const HINT_MS = 30000;
  const rand = (a, b) => a + Math.random() * (b - a);
  const cellXY = i => ({ x: BX + (i % N) * CELL, y: BY + Math.floor(i / N) * CELL });
  const FONT = '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif';   // 没有篆形的字才用楷体兜底

  /* ---------------- 小篆字形：照《说文》篆形手绘的笔画中线 ----------------
   * 单位框宽 100 × 高 130（篆字修长），笔画是中线，统一粗细、圆头圆转地描出来（玉箸篆的笔意）。
   * 本机没有篆书字体，所以四个字直接画成路径。 */
  const SEAL_W = 100, SEAL_H = 130, SEAL_LW = 8;
  const SEAL = {
    '銅': [                                         // 左「金」：亼顶、一横、土、两点；右「同」：冂内一横一口
      'M2 46 C10 36 18 20 22 4 C26 20 34 36 42 46',
      'M8 54 L36 54',
      'M22 54 L22 124',
      'M5 84 L39 84',
      'M10 96 L14 110', 'M34 96 L30 110',
      'M2 124 L42 124',
      'M52 128 L52 20 Q52 6 66 6 L84 6 Q98 6 98 20 L98 128',
      'M64 32 L86 32',
      'M68 50 L82 50 Q86 50 86 54 L86 78 Q86 82 82 82 L68 82 Q64 82 64 78 L64 54 Q64 50 68 50 Z',
    ],
    '穴': [                                         // 宀：顶上一点、圆拱屋顶；下「八」两笔外撇后垂下
      'M50 2 L50 16',
      'M8 68 L8 46 Q8 16 50 16 Q92 16 92 46 L92 68',
      'M44 40 Q44 66 26 80 Q16 88 16 104 L16 128',
      'M56 40 Q56 66 74 80 Q84 88 84 104 L84 128',
    ],
    '有': [                                         // 上「又」（手：指、掌、臂），下「月」
      'M22 6 Q34 16 42 30',
      'M6 34 Q50 24 94 32',
      'M68 4 Q66 36 40 62 Q16 86 14 128',
      'M42 128 L42 74 Q42 60 56 60 L80 60 Q94 60 94 74 L94 120 Q94 128 84 128',
      'M56 84 L80 84',
      'M56 106 L80 106',
    ],
    '獸': [                                         // 左「嘼」：两口、田、一、口；右「犬」：头、脊、前腿、后腿、卷尾、耳
      'M4 4 L22 4 L22 22 L4 22 Z', 'M30 4 L48 4 L48 22 L30 22 Z',
      'M5 36 L47 36 L47 74 L5 74 Z', 'M26 22 L26 90', 'M5 55 L47 55',
      'M2 90 L50 90',
      'M8 104 L44 104 L44 126 L8 126 Z',
      'M66 12 Q74 4 78 14 L78 92 Q78 120 92 120 Q100 120 100 108',
      'M60 40 L92 40',
      'M78 60 Q64 72 63 92 L63 128',
      'M95 10 L95 30',
    ],
  };
  SEAL['铜'] = SEAL['銅']; SEAL['兽'] = SEAL['獸'];
  // 在 (cx, cy) 处画一个高 h 的篆字（白色，画进蒙版）；没有篆形返回 false
  function drawSeal(m, ch, cx, cy, h) {
    const strokes = SEAL[ch];
    if (!strokes) return false;
    const k = h / SEAL_H;
    m.save();
    m.translate(cx, cy); m.scale(k, k); m.translate(-SEAL_W / 2, -SEAL_H / 2);
    m.lineWidth = SEAL_LW; m.lineCap = 'round'; m.lineJoin = 'round';
    strokes.forEach(d => m.stroke(new Path2D(d)));
    m.restore();
    return true;
  }

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * SR); c.height = Math.round(h * SR);
    c.style.width = w + 'px'; c.style.height = h + 'px';
    const x = c.getContext('2d'); x.setTransform(SR, 0, 0, SR, 0, 0);
    return c;
  }
  function blankLike(c) { const t = document.createElement('canvas'); t.width = c.width; t.height = c.height; return t; }

  /* ---------------- 铜面纹理：大片明暗、锤痕、划痕、铜锈 ---------------- */
  function copperTexture(c, w, h, o) {
    o = o || {};
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, o.c0 || '#b47a4c'); g.addColorStop(0.45, o.c1 || '#c08a58'); g.addColorStop(1, o.c2 || '#8a5a3b');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < (o.blots || 34); i++) {
      const x = rand(0, w), y = rand(0, h), r = rand(50, 170), dark = Math.random() < 0.55;
      const rg = c.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, dark ? 'rgba(90,52,30,.24)' : 'rgba(222,178,112,.18)'); rg.addColorStop(1, 'rgba(90,52,30,0)');
      c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < (o.dents || 110); i++) {    // 锤痕：浅而扁的凹坑，左上背光、右下受光
      const x = rand(6, w - 6), y = rand(6, h - 6), r = rand(8, 22), ry = r * rand(0.45, 0.8), rot = rand(-0.7, 0.7);
      c.save(); c.translate(x, y); c.rotate(rot);
      const rg = c.createRadialGradient(-r * 0.3, -ry * 0.3, 0, 0, 0, r);
      rg.addColorStop(0, 'rgba(70,40,22,.16)'); rg.addColorStop(1, 'rgba(70,40,22,0)');
      c.fillStyle = rg; c.beginPath(); c.ellipse(0, 0, r, ry, 0, 0, 7); c.fill();
      c.lineWidth = rand(0.8, 1.4);
      c.strokeStyle = 'rgba(66,38,20,.24)'; c.beginPath(); c.ellipse(0, 0, r, ry, 0, Math.PI * 1.0, Math.PI * 1.5); c.stroke();
      c.strokeStyle = 'rgba(255,226,170,.2)'; c.beginPath(); c.ellipse(0, 0, r, ry, 0, 0, Math.PI * 0.5); c.stroke();
      c.restore();
    }
    c.lineCap = 'round';
    for (let i = 0; i < (o.scratch || 140); i++) {
      const x = rand(0, w), y = rand(0, h), a = rand(-0.5, 0.5) + (Math.random() < 0.5 ? 0 : Math.PI / 2), L = rand(8, 46);
      c.strokeStyle = Math.random() < 0.5 ? 'rgba(255,220,170,.14)' : 'rgba(60,35,20,.18)'; c.lineWidth = rand(0.5, 1.2);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke();
    }
    for (let i = 0; i < (o.rust || 14); i++) {      // 铜锈斑
      const x = rand(0, w), y = rand(0, h), r = rand(24, 90), rg = c.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, `rgba(95,160,138,${rand(0.16, 0.36).toFixed(2)})`); rg.addColorStop(0.6, 'rgba(46,90,78,.12)'); rg.addColorStop(1, 'rgba(46,90,78,0)');
      c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
      for (let k = 0; k < 36; k++) {
        c.fillStyle = Math.random() < 0.6 ? 'rgba(95,160,138,.55)' : 'rgba(46,90,78,.5)';
        const a = rand(0, 7), rr = r * Math.sqrt(Math.random()) * 0.8;
        c.fillRect(x + Math.cos(a) * rr, y + Math.sin(a) * rr, rand(1, 3), rand(1, 3));
      }
    }
  }

  /* ---------------- 凹铸：给一张白色字形蒙版，铸进铜面 ---------------- */
  function castInto(c, mask, depth) {
    const W = mask.width, H = mask.height, d = depth * SR;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    // 槽底：更暗的铜，积着铜锈
    const t1 = blankLike(mask), x1 = t1.getContext('2d');
    x1.drawImage(mask, 0, 0);
    x1.globalCompositeOperation = 'source-in';
    const g = x1.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#4b2b18'); g.addColorStop(1, '#6a4024');
    x1.fillStyle = g; x1.fillRect(0, 0, W, H);
    x1.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < W * H / 900; i++) {
      x1.fillStyle = Math.random() < 0.55 ? 'rgba(95,160,138,.5)' : (Math.random() < 0.5 ? 'rgba(46,90,78,.55)' : 'rgba(30,16,8,.35)');
      const s = rand(1, 4) * SR; x1.fillRect(rand(0, W), rand(0, H), s, s);
    }
    for (let i = 0; i < 10; i++) {                  // 几团积锈
      const x = rand(0, W), y = rand(0, H), r = rand(30, 90) * SR, rg = x1.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(95,160,138,.45)'); rg.addColorStop(1, 'rgba(95,160,138,0)');
      x1.fillStyle = rg; x1.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.drawImage(t1, 0, 0);
    // 左上内壁背光（字形减去往右下挪的字形）
    const edge = (dx, dy, col, blur) => {
      const t = blankLike(mask), x = t.getContext('2d');
      x.drawImage(mask, 0, 0);
      x.globalCompositeOperation = 'destination-out'; x.drawImage(mask, dx, dy);
      x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, W, H);
      if (blur) c.filter = `blur(${blur}px)`;
      c.drawImage(t, 0, 0);
      c.filter = 'none';
    };
    edge(d, d, 'rgba(22,11,5,.85)', SR * 1.2);
    // 右下内壁受光
    edge(-d * 0.7, -d * 0.7, 'rgba(255,214,150,.6)', SR * 0.6);
    // 字口外沿：左上一线亮（刃口）
    const t2 = blankLike(mask), x2 = t2.getContext('2d');
    x2.drawImage(mask, -SR * 1.4, -SR * 1.4);
    x2.globalCompositeOperation = 'destination-out'; x2.drawImage(mask, 0, 0);
    x2.globalCompositeOperation = 'source-in'; x2.fillStyle = 'rgba(255,228,180,.45)'; x2.fillRect(0, 0, W, H);
    c.drawImage(t2, 0, 0);
    c.restore();
  }

  /* ---------------- 整张铜板（拼好后的样子） ---------------- */
  function drawPlate(text) {
    const cv = canvas(S, S), c = cv.getContext('2d');
    copperTexture(c, S, S);
    // 字形蒙版
    const mask = canvas(S, S), m = mask.getContext('2d');
    m.fillStyle = '#fff'; m.strokeStyle = '#fff';
    m.textAlign = 'center'; m.textBaseline = 'middle';
    const chars = Array.from(text).slice(0, 4);
    while (chars.length < 4) chars.push('');
    const SZ = 262, SEAL_SZ = 236;                  // 篆字高 236，宽约 180（4:3）
    const centers = [[155, 160], [445, 158], [155, 442], [445, 440]];
    chars.forEach((ch, i) => {
      if (!ch) return;
      const [cx, cy] = centers[i];
      m.save(); m.translate(cx + rand(-3, 3), cy + rand(-3, 3)); m.rotate(rand(-0.015, 0.015));
      if (!drawSeal(m, ch, 0, 0, SEAL_SZ)) {
        m.font = `bold ${SZ}px ${FONT}`;
        m.lineJoin = 'round'; m.lineWidth = 9;       // 描粗一圈，像铸出来的肥笔
        m.strokeText(ch, 0, 8); m.fillText(ch, 0, 8);
      }
      m.restore();
    });
    // 外框：一道阴线框 + 回纹带
    m.lineWidth = 4; m.strokeRect(22, 22, S - 44, S - 44);
    m.lineWidth = 2.4;
    const u = 18;
    const band = (S - 2 * 22) - ((S - 2 * 22) % u);
    const off = (S - band) / 2;
    // 回纹带：四边各一圈方折纹（让每块边上的纹不同）
    const hw = (sx, sy, L, horiz) => {
      m.lineCap = 'square';
      for (let s = 0; s + u <= L + 0.1; s += u) {
        const P = (a, b) => horiz ? [sx + s + a, sy + b] : [sx + b, sy + s + a];
        m.beginPath(); [P(1, 0), P(u - 3, 0), P(u - 3, 11), P(4, 11), P(4, 4), P(u - 8, 4), P(u - 8, 7.5)].forEach(([X, Y], i) => i ? m.lineTo(X, Y) : m.moveTo(X, Y)); m.stroke();
      }
    };
    hw(off, 5, band, true); hw(off, S - 16, band, true);
    hw(5, off, band, false); hw(S - 16, off, band, false);
    // 砂眼：蒙版上打些小洞，笔画边缘不那么规整
    m.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) { m.beginPath(); m.arc(rand(0, S), rand(0, S), rand(0.8, 2.6), 0, 7); m.fill(); }
    m.globalCompositeOperation = 'source-over';
    castInto(c, mask, 4.5);
    // 再撒一层锈，盖住一点字口，免得太干净
    for (let i = 0; i < 6; i++) {
      const x = rand(0, S), y = rand(0, S), r = rand(30, 70), rg = c.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(95,160,138,.22)'); rg.addColorStop(1, 'rgba(95,160,138,0)');
      c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const vg = c.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.74);
    vg.addColorStop(0, 'rgba(40,22,12,0)'); vg.addColorStop(1, 'rgba(40,22,12,.4)');
    c.fillStyle = vg; c.fillRect(0, 0, S, S);
    return { cv, mask };
  }

  // 金光层：字形描金带辉光
  function drawGold(mask, soft) {
    const cv = canvas(S, S), c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    const t = blankLike(mask), x = t.getContext('2d');
    x.drawImage(mask, 0, 0);
    x.globalCompositeOperation = 'source-in';
    const g = x.createLinearGradient(0, 0, t.width, t.height);
    if (soft) { g.addColorStop(0, '#d9a24a'); g.addColorStop(1, '#b8823a'); }
    else { g.addColorStop(0, '#fff2c8'); g.addColorStop(0.5, '#f0cf80'); g.addColorStop(1, '#e2b964'); }
    x.fillStyle = g; x.fillRect(0, 0, t.width, t.height);
    c.shadowColor = soft ? 'rgba(226,170,80,.7)' : 'rgba(240,200,110,.95)'; c.shadowBlur = (soft ? 5 : 18) * SR;
    c.drawImage(t, 0, 0);
    if (!soft) { c.shadowBlur = 6 * SR; c.drawImage(t, 0, 0); }
    return cv;
  }

  /* ---------------- 底座：带锤痕的厚铜板，3×3 浅槽 ---------------- */
  function drawBase() {
    const W = S + M * 2, cv = canvas(W, W), c = cv.getContext('2d');
    const chamfer = 16;
    const path = (ins) => {
      const a = ins, b = W - ins, k = chamfer;
      c.beginPath(); c.moveTo(a + k, a); c.lineTo(b - k, a); c.lineTo(b, a + k); c.lineTo(b, b - k);
      c.lineTo(b - k, b); c.lineTo(a + k, b); c.lineTo(a, b - k); c.lineTo(a, a + k); c.closePath();
    };
    c.save(); path(0); c.clip();
    copperTexture(c, W, W, { c0: '#8f5f3c', c1: '#9c6a44', c2: '#6a4329', dents: 140, rust: 18 });
    c.restore();
    // 格子区域整体压下去一层
    c.fillStyle = 'rgba(28,16,9,.62)'; c.fillRect(M - 4, M - 4, S + 8, S + 8);
    c.strokeStyle = 'rgba(255,214,150,.28)'; c.lineWidth = 2;   // 下沉区右下受光
    c.beginPath(); c.moveTo(M + S + 4, M - 4); c.lineTo(M + S + 4, M + S + 4); c.lineTo(M - 4, M + S + 4); c.stroke();
    c.strokeStyle = 'rgba(10,5,2,.8)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(M - 4, M + S + 4); c.lineTo(M - 4, M - 4); c.lineTo(M + S + 4, M - 4); c.stroke();
    // 每格：浅凹槽
    for (let i = 0; i < 9; i++) {
      const x = M + (i % N) * CELL, y = M + Math.floor(i / N) * CELL;
      const g = c.createLinearGradient(x, y, x + CELL, y + CELL);
      g.addColorStop(0, 'rgba(18,10,5,.55)'); g.addColorStop(1, 'rgba(60,36,20,.35)');
      c.fillStyle = g; c.fillRect(x + 5, y + 5, CELL - 10, CELL - 10);
      c.strokeStyle = 'rgba(8,4,2,.75)'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(x + 5, y + CELL - 5); c.lineTo(x + 5, y + 5); c.lineTo(x + CELL - 5, y + 5); c.stroke();
      c.strokeStyle = 'rgba(230,180,120,.32)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(x + CELL - 5, y + 5); c.lineTo(x + CELL - 5, y + CELL - 5); c.lineTo(x + 5, y + CELL - 5); c.stroke();
    }
    // 四角铜钉
    [[M / 2 + 4, M / 2 + 4], [W - M / 2 - 4, M / 2 + 4], [M / 2 + 4, W - M / 2 - 4], [W - M / 2 - 4, W - M / 2 - 4]].forEach(([x, y]) => {
      const rg = c.createRadialGradient(x - 2, y - 2, 0, x, y, 7);
      rg.addColorStop(0, '#f0cf9a'); rg.addColorStop(0.5, '#a8734a'); rg.addColorStop(1, '#3a2414');
      c.fillStyle = rg; c.beginPath(); c.arc(x, y, 6.5, 0, 7); c.fill();
    });
    path(1.5); c.lineWidth = 3; c.strokeStyle = '#1a1010'; c.stroke();
    path(6); c.lineWidth = 1.4; c.strokeStyle = 'rgba(232,190,130,.3)'; c.stroke();
    return cv;
  }

  /* ---------------- 每一块铜片 ---------------- */
  function drawPiece(plate, i) {
    const cv = canvas(CELL, CELL), c = cv.getContext('2d');
    const sx = (i % N) * CELL, sy = Math.floor(i / N) * CELL;
    const r = 4;
    c.save();
    c.beginPath(); c.moveTo(r, 0); c.arcTo(CELL, 0, CELL, CELL, r); c.arcTo(CELL, CELL, 0, CELL, r); c.arcTo(0, CELL, 0, 0, r); c.arcTo(0, 0, CELL, 0, r); c.closePath();
    c.clip();
    c.drawImage(plate, sx * SR, sy * SR, CELL * SR, CELL * SR, 0, 0, CELL, CELL);
    // 断口：边缘一圈，左上亮、右下暗
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(255,222,170,.5)';
    c.beginPath(); c.moveTo(1.5, CELL - 3); c.lineTo(1.5, 1.5); c.lineTo(CELL - 3, 1.5); c.stroke();
    c.strokeStyle = 'rgba(40,20,10,.75)';
    c.beginPath(); c.moveTo(CELL - 1.5, 3); c.lineTo(CELL - 1.5, CELL - 1.5); c.lineTo(3, CELL - 1.5); c.stroke();
    c.restore();
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(20,10,6,.85)';
    c.strokeRect(0.6, 0.6, CELL - 1.2, CELL - 1.2);
    return cv;
  }

  /* ---------------- 声音 ---------------- */
  function makeSfx() {
    const live = new Set();
    const track = n => { live.add(n); n.onended = () => live.delete(n); return n; };
    const ctx = () => { try { BZ.Audio.ensure(); return BZ.Audio.ctx; } catch (e) { return null; } };
    function noise(dur, f0, q, vol, f1, type) {
      const c = ctx(); if (!c) return;
      const t = c.currentTime;
      const n = track(c.createBufferSource()); n.buffer = BZ.Audio.noise(dur + 0.02);
      const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = q;
      f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.006, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      n.connect(f); f.connect(g); g.connect(BZ.Audio.out); n.start(t); n.stop(t + dur + 0.02);
    }
    function tone(type, f0, f1, dur, vol, delay) {
      const c = ctx(); if (!c) return;
      const t = c.currentTime + (delay || 0);
      const o = track(c.createOscillator()); o.type = type;
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(BZ.Audio.out); o.start(t); o.stop(t + dur + 0.02);
    }
    return {
      grab() { noise(0.12, 2600, 1.2, 0.08, 1400); tone('triangle', 1500, 1380, 0.08, 0.025); },   // 铜片从地上拈起
      scrape() { noise(0.06, 3200 + Math.random() * 1500, 4, 0.03); },
      snap() {                                                          // 咔：一记脆响 + 铜的余音
        noise(0.035, 4200, 0.9, 0.32, null, 'highpass');
        tone('square', 1900, 1500, 0.03, 0.05);
        [[1244, 0.07, 0.5], [1876, 0.04, 0.35], [2930, 0.025, 0.25]].forEach(([f, v, d]) => tone('sine', f, f * 0.995, d, v, 0.012));
      },
      bad() { tone('triangle', 170, 120, 0.16, 0.16); noise(0.12, 420, 1.4, 0.12); },                 // 闷的一声：卡不进去
      back() { noise(0.18, 1800, 1.6, 0.05, 900); },
      hint() { tone('sine', 1568, 1566, 0.5, 0.04); tone('sine', 2349, 2346, 0.4, 0.025, 0.12); },
      shimmer() {                                                       // 金光流过
        [1046, 1318, 1568, 2093, 2637].forEach((f, i) => tone('sine', f, f * 0.998, 1.1, 0.045, i * 0.13));
      },
      stopAll() { live.forEach(n => { try { n.stop(); } catch (e) { /* 已停 */ } }); live.clear(); },
    };
  }

  BZ.Mini.jigsaw = function (opts) {
    opts = opts || {};
    const firstTime = opts.firstTime !== false;
    const text = opts.text || '铜穴有兽';

    return new Promise(resolve => {
      const root = U.root('mini-jigsaw', `
        <img class="jg-bg" src="${U.asset('art/scene/smithy.jpg')}" alt="">
        <div class="jg-dim"></div>
        <div class="jg-world">
          <div class="jg-base" style="left:${BX - M}px;top:${BY - M}px"></div>
          <div class="jg-cells" style="left:${BX}px;top:${BY}px"></div>
          <div class="jg-pieces"></div>
          <div class="jg-top" style="left:${BX}px;top:${BY}px">
            <div class="jg-full"></div>
            <div class="jg-goldlit"></div>
            <div class="jg-sweep"></div>
            <div class="jg-seal"><span>铜穴</span></div>
          </div>
        </div>
        <div class="jg-note">
          <div class="jg-note-ch">${U.esc(text)}</div>
          <div class="jg-note-t">——铜里的洞中，藏着东西</div>
          <div class="jg-note-card">得字卡 · 铜穴</div>
        </div>
        <div class="jg-count"><span>已拼</span><b>0</b><span>/ 9</span></div>
        <div class="mini-title">拼 · 铜 片</div>
        <div class="mini-sub">墙角散落的铜片上，铸着断开的纹路</div>`);
      const $ = s => root.querySelector(s);
      const piecesEl = $('.jg-pieces'), cellsEl = $('.jg-cells'), countNum = $('.jg-count b');
      const titleEl = $('.mini-title'), subEl = $('.mini-sub');
      const sfx = makeSfx();

      const plate = drawPlate(text);
      $('.jg-base').appendChild(drawBase());
      $('.jg-full').appendChild(plate.cv);
      const gold = drawGold(plate.mask);
      const sweepCv = canvas(S, S), sweepX = sweepCv.getContext('2d');
      sweepX.setTransform(1, 0, 0, 1, 0, 0);
      $('.jg-sweep').appendChild(sweepCv);
      $('.jg-goldlit').appendChild(drawGold(plate.mask, true));

      const cells = [];
      for (let i = 0; i < 9; i++) {
        const el = document.createElement('div');
        el.className = 'jg-cell'; el.dataset.i = i;
        el.style.left = (i % N) * CELL + 'px'; el.style.top = Math.floor(i / N) * CELL + 'px';
        cellsEl.appendChild(el); cells.push(el);
      }

      // 散落的位置：两侧各一片 2 列 × 3 行的空地，挑 9 个，抖一抖
      const spots = [];
      [[150, 365], [1235, 1450]].forEach(cols => [282, 470, 662].forEach(y => cols.forEach(x => spots.push({ x, y }))));
      spots.sort(() => Math.random() - 0.5);
      const order = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - 0.5);
      let zTop = 10;
      const pieces = order.map((target, k) => {
        const sp = spots[k];
        const p = { i: target, x: sp.x + rand(-18, 18), y: sp.y + rand(-16, 16), rot: rand(-14, 14) * (Math.random() < 0.5 ? -1 : 1), placed: false };
        p.home = { x: p.x, y: p.y, rot: p.rot };
        p.el = document.createElement('div'); p.el.className = 'jg-pc'; p.el.dataset.i = target;
        p.inner = document.createElement('div'); p.inner.className = 'jg-in';
        p.inner.appendChild(drawPiece(plate.cv, target));
        p.el.appendChild(p.inner);
        piecesEl.appendChild(p.el);
        p.el.style.zIndex = ++zTop;
        return p;
      });
      function place(p, x, y, rot, scale, anim) {
        p.x = x; p.y = y;
        p.el.classList.toggle('anim', !!anim);
        p.el.style.transform = `translate(${(x - CELL / 2).toFixed(1)}px, ${(y - CELL / 2).toFixed(1)}px)`;
        if (rot != null) p.inner.style.transform = `rotate(${rot.toFixed(2)}deg) scale(${scale})`;
      }
      pieces.forEach(p => place(p, p.x, p.y, p.rot, TRAY_SCALE, false));

      let state = 'play', finished = false, moves = 0, placedN = 0;
      const t0 = performance.now();
      let drag = null, hintAt = t0 + HINT_MS, hintTimer = 0, scrapeAcc = 0;
      const timers = new Set();
      const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!finished) fn(); }, ms); timers.add(id); return id; };
      const pulse = (el, cls, ms) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); later(() => el.classList.remove(cls), ms); };

      /* ---------------- 拖 ---------------- */
      function onDown(e) {
        if (state !== 'play' || drag) return;
        const p = pieces.find(q => q.inner === e.currentTarget);
        if (!p || p.placed || p.busy) return;
        e.preventDefault();
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) { /* 合成事件没有活动指针 */ }
        const q = U.toStage(e);
        drag = { p, id: e.pointerId, dx: p.x - q.x, dy: p.y - q.y, sx: p.x, sy: p.y };
        p.el.style.zIndex = ++zTop;
        p.el.classList.add('drag');
        place(p, p.x, p.y, p.rot * 0.25, 1.04, false);
        sfx.grab();
      }
      function onMove(e) {
        if (!drag || (e.pointerId !== undefined && drag.id !== undefined && e.pointerId !== drag.id)) return;
        const q = U.toStage(e), p = drag.p;
        const x = Math.max(20, Math.min(1580, q.x + drag.dx)), y = Math.max(40, Math.min(880, q.y + drag.dy));
        scrapeAcc += Math.hypot(x - p.x, y - p.y);
        if (scrapeAcc > 140) { scrapeAcc = 0; sfx.scrape(); }
        place(p, x, y, null, null, false);
        // 悬在哪一格上：轻轻描一下
        const ci = cellAt(x, y);
        cells.forEach((c, k) => c.classList.toggle('over', k === ci && !pieceIn(k)));
      }
      function onUp(e) {
        if (!drag || (e && e.pointerId !== undefined && drag.id !== undefined && e.pointerId !== drag.id)) return;
        const p = drag.p, moved = Math.hypot(p.x - drag.sx, p.y - drag.sy) > 6;
        drag = null;
        p.el.classList.remove('drag');
        cells.forEach(c => c.classList.remove('over'));
        const ci = cellAt(p.x, p.y);
        if (ci < 0) {
          // 落在铜板外：就留在那里
          const sp = clearOfBoard(p.x, p.y);
          if (moved) { p.home = { x: sp.x, y: sp.y, rot: p.home.rot * 0.6 + rand(-6, 6) }; sfx.back(); }
          place(p, sp.x, sp.y, p.home.rot, TRAY_SCALE, true);
          return;
        }
        moves++;
        const c = cellXY(ci), cx = c.x + CELL / 2, cy = c.y + CELL / 2;
        if (ci === p.i) lock(p, true);
        else {
          // 放错：落进格子，摇一摇、发红，再弹回去
          p.busy = true;
          place(p, cx, cy, 0, 1, true);
          later(() => {
            sfx.bad();
            pulse(p.inner, 'bad', 520);
            if (!pieceIn(ci)) pulse(cells[ci], 'bad', 520);
          }, 120);
          later(() => {
            p.busy = false;
            place(p, p.home.x, p.home.y, p.home.rot, TRAY_SCALE, true);
            sfx.back();
          }, 620);
        }
      }
      function cellAt(x, y) {
        if (x < BX - 24 || x > BX + S + 24 || y < BY - 24 || y > BY + S + 24) return -1;
        const cx = Math.max(0, Math.min(N - 1, Math.floor((x - BX) / CELL))), cy = Math.max(0, Math.min(N - 1, Math.floor((y - BY) / CELL)));
        return cy * N + cx;
      }
      const pieceIn = k => pieces.find(q => q.placed && q.i === k);
      // 落在铜板边上（不算格子）的，推到铜板外面
      function clearOfBoard(x, y) {
        const L = BX - M - 70, R = BX + S + M + 70, T = BY - M - 70, B = BY + S + M + 70;
        if (x > L && x < R && y > T && y < B) x = x < 800 ? L : R;
        return { x: Math.max(80, Math.min(1520, x)), y: Math.max(210, Math.min(790, y)) };
      }
      function lock(p, byHand) {
        const c = cellXY(p.i);
        p.placed = true;
        p.el.classList.add('placed');
        p.el.style.zIndex = 2;
        place(p, c.x + CELL / 2, c.y + CELL / 2, 0, 1, true);
        placedN++;
        countNum.textContent = placedN;
        if (byHand) {
          hintAt = performance.now() + HINT_MS;
          later(() => { sfx.snap(); pulse(p.inner, 'snap', 700); }, 150);
          if (placedN === 9) later(win, 520);
        }
      }
      pieces.forEach(p => p.inner.addEventListener('pointerdown', onDown));
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);

      /* ---------------- 提示 ---------------- */
      hintTimer = setInterval(() => {
        if (state !== 'play' || drag || performance.now() < hintAt) return;
        hintAt = performance.now() + HINT_MS;
        const left = pieces.filter(p => !p.placed && !p.busy);
        if (!left.length) return;
        const p = left[Math.floor(Math.random() * left.length)];
        p.el.style.zIndex = ++zTop;
        pulse(p.inner, 'hint', 1900);
        pulse(cells[p.i], 'hint', 1900);
        sfx.hint();
      }, 500);

      /* ---------------- 收尾 ---------------- */
      function win() {
        if (state === 'win') return;
        state = 'win';
        clearInterval(hintTimer);
        root.classList.add('p1');                   // 接缝消失
        BZ.Audio.gong(false);
        titleEl.textContent = '铜 穴 有 兽';
        subEl.textContent = '断开的纹路接上了';
        later(() => { root.classList.add('p2'); sfx.shimmer(); sweep(); }, 550);   // 金光流过笔画
        later(() => root.classList.add('p3'), 1750);                        // 铜板退到左边，浮出注
        later(() => { root.classList.add('p4'); BZ.Audio.clap(); }, 2600);  // 盖印
        later(finish, 3700);
      }
      // 一道斜光带从左上扫到右下，只在笔画里亮
      let raf = 0;
      function sweep() {
        const W = sweepCv.width, T0 = performance.now(), DUR = 1150, band = W * 0.3;
        const step = tn => {
          if (finished) return;
          const k = Math.min(1, (tn - T0) / DUR), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          const d = -band + e * (W * 2 + band * 2);          // 光带中心沿对角线走（x + y = d）
          sweepX.globalCompositeOperation = 'source-over';
          sweepX.clearRect(0, 0, W, W);
          sweepX.drawImage(gold, 0, 0);
          sweepX.globalCompositeOperation = 'lighter';
          sweepX.drawImage(gold, 0, 0);
          sweepX.globalCompositeOperation = 'destination-in';
          const g = sweepX.createLinearGradient((d - band) / 2, (d - band) / 2, (d + band) / 2, (d + band) / 2);
          g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          sweepX.fillStyle = g; sweepX.fillRect(0, 0, W, W);
          if (k < 1) raf = requestAnimationFrame(step);
          else sweepX.clearRect(0, 0, W, W);
        };
        raf = requestAnimationFrame(step);
      }
      function finish() {
        if (finished) return;
        finished = true;
        cleanup();
        const time = Math.round((performance.now() - t0) / 100) / 10;
        root.style.transition = 'opacity .45s'; root.style.opacity = '0';
        setTimeout(() => { sfx.stopAll(); root.remove(); resolve({ ok: true, card: 'tongxue', moves, time }); }, 450);
      }
      function cleanup() {
        BZ.Mini._active = null;
        cancelAnimationFrame(raf);
        clearInterval(hintTimer);
        timers.forEach(clearTimeout); timers.clear();
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      }
      BZ.Mini._active = {
        name: 'jigsaw',
        solve() {
          if (state !== 'play') return;
          state = 'solving';
          if (drag) { drag.p.el.classList.remove('drag'); drag = null; }
          const left = pieces.filter(p => !p.placed);
          left.forEach((p, k) => later(() => { p.busy = false; p.el.style.zIndex = ++zTop; lock(p, false); if (k % 3 === 0) sfx.snap(); }, k * 70));
          later(win, left.length * 70 + 520);
        },
        debug() {
          return { state, placed: placedN, moves, pieces: pieces.map(p => ({ i: p.i, x: Math.round(p.x), y: Math.round(p.y), placed: p.placed })) };
        },
      };

      if (firstTime) later(() => state === 'play' && U.tip(root, '把散落的铜片拼回去，看笔画怎么接', 4200), 600);
    });
  };
})();
