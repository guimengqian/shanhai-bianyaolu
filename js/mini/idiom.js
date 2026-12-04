/* 小游戏 · 残简连句：溪里捞起的竹简残片，每片只剩半截四字词，从上半截拖墨线连到下半截
 * BZ.Mini.idiom({ firstTime }) → Promise<{ ok: true, mistakes, pairs: [词…] }>
 *   - 左列五片上半截，右列六片下半截（多一片干扰项「射日」：射日的是羿，羲和是给太阳驾车的）；
 *   - 连对：两片合成整简飞进中间的简册，墨迹晕开，浮出出处小注；连错：墨线断开、竹简轻抖，只记 mistakes 不扣分；
 *   - 五简俱全：竹简飞回《山海辨妖录》书页化作墨字，然后 resolve；
 *   - 也支持点选：先点一片，再点另一列的一片。久不连或连错多了，会让一对竹简微微发光提示，保证不会卡住。
 */
(function () {
  const U = BZ.MiniUtil;
  const W = 60, H = 112, B = 10;            // 半截竹简宽、高、断口带深（上下两截在断口处重叠 B）；高度与 idiom.css 的 .ix-slip 一致
  // 字格：合成整简长 2H-B，四字按同一字距 FP 排开、以整简中点对称，断口带正好落在第二、三字的字缝里
  const FS = 32, FP = 52;                   // 字号、字距（相邻两字中心距）
  const charTop = i => (2 * H - B) / 2 + (i - 1.5) * FP - FS / 2;   // 第 i 字（0..3）在整简上的顶 y
  const LX = 300, RX = 1300;                // 左右两列中心 x
  const LY = [212, 360, 508, 656, 804];     // 左列五个位置的中心 y
  const RY = [196, 318, 440, 562, 684, 806];// 右列六个位置的中心 y
  const SLOT_Y = 170, SLOT_DX = 88;         // 中间简册：顶 y、简距（第一简在最右，自右向左排）
  const SLOT_X = i => 800 + (2 - i) * SLOT_DX;
  const BOOK = { x: 500, y: 452, w: 600, h: 340 };

  /* 词条与出处。原句均于 2026-12-02 按维基文库（zh.wikisource.org，取 action=raw 原稿）逐字核对，下面先录繁体原文，游戏里显示简体。
   * 1. 望帝啼鵑 ——《華陽國志·蜀志》（https://zh.wikisource.org/wiki/華陽國志/卷三）：
   *    「後有王曰杜宇，教民務農。……杜宇稱帝，號曰望帝，更名蒲卑。……會有水災，其相開明，決玉壘山以除水害。
   *      帝遂委以政事，法堯舜禪授之義，禪位於開明。帝升西山隱焉。時適二月，子鵑鳥鳴。故蜀人悲子鵑鳥鳴也。」
   *    （子鵑即杜鵑、子規。）
   * 2. 刑天舞戚 ——《山海經·海外西經》（https://zh.wikisource.org/wiki/山海經/海外西經）：
   *    「刑天與帝爭神，帝斷其首，葬之常羊之山，乃以乳為目，以臍為口，操干戚以舞。」
   *    （維基文庫此處注異文：「刑」一作「形」，「爭神」一作「至此爭神」。干＝盾，戚＝大斧。）
   * 3. 大禹治水 ——《山海經·海內經》（https://zh.wikisource.org/wiki/山海經/海內經）：
   *    「洪水滔天。鯀竊帝之息壤以堙洪水，不待帝命。帝令祝融殺鯀于羽郊。鯀復生禹。帝乃命禹卒布土以定九州。」
   * 4. 羲和御日 ——《楚辭·離騷》（https://zh.wikisource.org/wiki/離騷）：「吾令羲和弭節兮，望崦嵫而勿迫。」
   *    王逸注（《楚詞章句》四庫全書本卷一，https://zh.wikisource.org/wiki/楚詞章句_(四庫全書本)/卷01）：
   *    「羲和日御也弭按也按節徐步也」；四庫本正文作「望崦嵫而未迫」，此從通行本作「勿迫」。
   *    另《山海經·大荒南經》：「有女子名曰羲和，方浴日於甘淵。羲和者，帝俊之妻，生十日。」
   * 5. 共工觸山 ——《淮南子·天文訓》（https://zh.wikisource.org/wiki/淮南子/天文訓）：
   *    「昔者共工與顓頊爭為帝，怒而觸不周之山，天柱折，地維絕。天傾西北，故日月星辰移焉；地不滿東南，故水潦塵埃歸焉。」
   */
  const WORDS = [
    { a: '望帝', b: '啼鹃', src: '《华阳国志·蜀志》', quote: '帝升西山隐焉。时适二月，子鹃鸟鸣。故蜀人悲子鹃鸟鸣也。',
      plain: '蜀王杜宇号望帝，让位给治水的开明，隐入西山；正逢二月杜鹃啼叫，蜀人听了便想起他，心中悲切。' },
    { a: '刑天', b: '舞戚', src: '《山海经·海外西经》', quote: '乃以乳为目，以脐为口，操干戚以舞。',
      plain: '刑天与天帝争神位，被砍了头，仍以双乳作眼、肚脐作口，挥着盾和大斧起舞。' },
    { a: '大禹', b: '治水', src: '《山海经·海内经》', quote: '鲧复生禹。帝乃命禹卒布土以定九州。',
      plain: '鲧偷天帝的息壤去堵洪水，被杀于羽郊，腹中生出禹；天帝命禹终于铺土平水，定下九州。' },
    { a: '羲和', b: '御日', src: '《楚辞·离骚》', quote: '吾令羲和弭节兮，望崦嵫而勿迫。',
      plain: '王逸注：「羲和，日御也。」羲和是给太阳驾车的神；屈原请她按辔慢行，别让太阳急着落进崦嵫山。' },
    { a: '共工', b: '触山', src: '《淮南子·天文训》', quote: '昔者共工与颛顼争为帝，怒而触不周之山。',
      plain: '共工与颛顼争帝位，一怒撞断撑天的不周山，从此天倾西北、地陷东南。' },
  ];
  const DECOY = '射日';                      // 干扰：太阳像是羲和的事，可射日的是羿，羲和是给太阳驾车的

  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  // 断口轮廓：上半截的下沿与下半截的上沿共用同一组起伏，合起来严丝合缝
  function breakProfile() { return Array.from({ length: 7 }, () => rnd(1, B - 1)); }
  // grow：合成后让上半截往下多伸一点、垫在下半截底下，免得两道裁切边的抗锯齿在缝上漏出一线底色
  function clipUpper(p, grow = 0) {
    const pts = ['0px 2px', '2px 0px', `${W - 2}px 0px`, `${W}px 2px`];
    for (let i = p.length - 1; i >= 0; i--) pts.push(`${(i * W / (p.length - 1)).toFixed(1)}px ${(H - B + p[i] + grow).toFixed(1)}px`);
    return `polygon(${pts.join(',')})`;
  }
  function clipLower(p) {
    const pts = p.map((v, i) => `${(i * W / (p.length - 1)).toFixed(1)}px ${v.toFixed(1)}px`);
    pts.push(`${W}px ${H - 2}px`, `${W - 2}px ${H}px`, `2px ${H}px`, `0px ${H - 2}px`);
    return `polygon(${pts.join(',')})`;
  }

  // 宣纸：底色、晕斑、纤维
  function paintPaper(c, w, h) {
    const x = c.getContext('2d');
    const g = x.createRadialGradient(w * .5, h * .45, 80, w * .5, h * .5, w * .62);
    g.addColorStop(0, '#f1e6d0'); g.addColorStop(.7, '#ead9bb'); g.addColorStop(1, '#d9c3a0');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 50; i++) {
      const cx = Math.random() * w, cy = Math.random() * h, r = 40 + Math.random() * 150;
      const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, 'rgba(185,130,90,.05)'); rg.addColorStop(1, 'rgba(185,130,90,0)');
      x.fillStyle = rg; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    // 水渍：纸边几圈浅褐的水痕（竹简是从溪里捞上来的），中间透、边缘深
    for (let i = 0; i < 6; i++) {
      const cx = Math.random() < .5 ? rnd(0, w * .18) : rnd(w * .82, w), cy = rnd(0, h), r = rnd(50, 110);
      x.save(); x.translate(cx, cy); x.scale(1, rnd(.65, .9));
      const rg = x.createRadialGradient(0, 0, 0, 0, 0, r);
      rg.addColorStop(0, 'rgba(185,130,90,.03)'); rg.addColorStop(.86, 'rgba(185,130,90,.05)');
      rg.addColorStop(.95, 'rgba(138,90,59,.12)'); rg.addColorStop(1, 'rgba(138,90,59,0)');
      x.fillStyle = rg; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill(); x.restore();
    }
    x.lineCap = 'round';
    for (let i = 0; i < 1500; i++) {
      const px = Math.random() * w, py = Math.random() * h, a = Math.random() * Math.PI * 2, l = 4 + Math.random() * 24;
      x.strokeStyle = Math.random() < .5 ? 'rgba(138,90,59,.08)' : 'rgba(255,250,240,.22)';
      x.lineWidth = .6 + Math.random() * .8;
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + .4) * l * .5, py + Math.sin(a + .4) * l * .5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
    }
  }

  function bookSVG() {
    const { w, h } = BOOK, m = w / 2;
    // 左页淡淡几笔山形与一只兽影（不写字）
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <defs>
        <linearGradient id="ixSpine" x1="0" x2="1">
          <stop offset="0" stop-color="#8a5a3b" stop-opacity="0"/><stop offset=".44" stop-color="#8a5a3b" stop-opacity=".28"/>
          <stop offset=".5" stop-color="#2a1d16" stop-opacity=".45"/><stop offset=".56" stop-color="#8a5a3b" stop-opacity=".28"/>
          <stop offset="1" stop-color="#8a5a3b" stop-opacity="0"/></linearGradient>
        <linearGradient id="ixPage" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1e6d0"/><stop offset="1" stop-color="#e4d3b4"/></linearGradient>
      </defs>
      <rect x="6" y="14" width="${w - 12}" height="${h - 18}" rx="6" fill="#1f4f5a" stroke="#1a1414" stroke-width="2"/>
      <path d="M${m},${h - 14} Q${m - 150},${h - 30} 20,${h - 16} L20,${h - 10} Q${m - 150},${h - 22} ${m},${h - 6} Q${m + 150},${h - 22} ${w - 20},${h - 10} L${w - 20},${h - 16} Q${m + 150},${h - 30} ${m},${h - 14}Z" fill="#d9c3a0" stroke="#8a5a3b" stroke-width="1"/>
      <path d="M${m},22 Q${m - 150},4 26,18 L26,${h - 22} Q${m - 150},${h - 36} ${m},${h - 16} Q${m + 150},${h - 36} ${w - 26},${h - 22} L${w - 26},18 Q${m + 150},4 ${m},22Z"
        fill="url(#ixPage)" stroke="#8a5a3b" stroke-width="1.4"/>
      <rect x="${m - 60}" y="10" width="120" height="${h - 20}" fill="url(#ixSpine)"/>
      <line x1="${m}" y1="22" x2="${m}" y2="${h - 16}" stroke="#8a5a3b" stroke-width="1" opacity=".6"/>
      <g fill="none" stroke="#8a5a3b" stroke-linecap="round" stroke-linejoin="round" opacity=".42">
        <path d="M54,236 L96,170 L120,198 L160,124 L204,206 L232,178 L268,236" stroke-width="1.6"/>
        <path d="M70,250 Q160,240 262,252" stroke-width="1"/>
        <path d="M110,152 Q118,140 128,150 M150,140 Q160,128 172,138" stroke-width="1"/>
        <path d="M92,104 q16,-18 34,-6 q10,-14 26,-4 q14,6 4,16 q-6,8 -18,4 q-4,10 -18,8 q-14,0 -18,-8 q-14,0 -10,-10z" stroke-width="1.2"/>
        <path d="M150,290 q20,-22 46,-14 q14,-12 26,0 l8,-10 l2,14 q6,10 -6,18 l4,14 m-20,-10 l-2,12 m-30,-14 l-4,14 m-16,-16 l-6,14" stroke-width="1.4"/>
      </g>
    </svg>`;
  }

  BZ.Mini.idiom = function (opts) {
    opts = opts || {};
    return new Promise(resolve => {
      const leftOrder = shuffle([0, 1, 2, 3, 4]);
      const rightOrder = shuffle([0, 1, 2, 3, 4, -1]);
      const slips = [];   // { side:'L'|'R', k(词序号，干扰为 -1), text, cx, cy, r, el, matched }
      const profiles = WORDS.map(breakProfile);

      const slipHTML = (s, i) => {
        const prof = s.k >= 0 ? profiles[s.k] : breakProfile();
        const up = s.side === 'L', clip = up ? clipUpper(prof) : clipLower(prof);
        // 每个字单独定位到字格上：上半截是第 0、1 字，下半截是第 2、3 字（换算到下半截自己的坐标）
        const chars = [...s.text].map((ch, j) => `<span class="ix-ch" style="top:${(charTop(up ? j : j + 2) - (up ? 0 : H - B)).toFixed(1)}px">${U.esc(ch)}</span>`).join('');
        // 水渍斑只落在远离断口的一侧，免得合成后一块斑被断口齐齐切开
        const sy = up ? rnd(18, 52) : rnd(48, 82);
        return `<div class="ix-slip ${s.side}" data-i="${i}" style="left:${(s.cx - W / 2).toFixed(1)}px;top:${(s.cy - H / 2).toFixed(1)}px;rotate:${s.r.toFixed(2)}deg">
          <div class="ix-body" style="clip-path:${clip};--sx:${rnd(20, 80).toFixed(0)}%;--sy:${sy.toFixed(0)}%"><span class="ix-txt">${chars}</span></div></div>`;
      };
      leftOrder.forEach((k, j) => slips.push({ side: 'L', k, text: WORDS[k].a, cx: LX + rnd(-16, 16), cy: LY[j], r: rnd(-3, 3) }));
      rightOrder.forEach((k, j) => slips.push({ side: 'R', k, text: k >= 0 ? WORDS[k].b : DECOY, cx: RX + rnd(-16, 16), cy: RY[j], r: rnd(-3, 3) }));

      const slotsHTML = WORDS.map((_, i) => `<div class="ix-slot" style="left:${SLOT_X(i) - W / 2}px;top:${SLOT_Y}px;height:${2 * H - B}px"></div>`).join('');
      // 两道编绳穿在第一、二字和第三、四字的字缝里
      const cordY = [charTop(0) + (FS + FP) / 2, charTop(2) + (FS + FP) / 2].map(Math.round);
      const root = U.root('mini-idiom', `
        <img class="ix-bg" src="${U.asset('scenes/stream.svg')}" alt="">
        <div class="ix-shade"></div>
        <div class="ix-paper"><canvas width="1360" height="744"></canvas></div>
        <div class="ix-rod l"></div><div class="ix-rod r"></div>
        <div class="ix-colname l">上半截</div><div class="ix-colname r">下半截</div>
        <div class="ix-cords" style="top:${SLOT_Y}px;height:${2 * H - B}px;--c1:${cordY[0]}px;--c2:${cordY[1]}px"></div>${slotsHTML}
        <div class="ix-note"></div><div class="ix-dim"></div>
        <div class="ix-book" style="left:${BOOK.x}px;top:${BOOK.y}px;width:${BOOK.w}px;height:${BOOK.h}px">${bookSVG()}</div>
        ${slips.map(slipHTML).join('')}
        <canvas class="ix-ink" width="1600" height="900"></canvas>
        <div class="mini-title">残简连句</div>
        <div class="mini-sub">把上半截竹简，连到能接上的下半截</div>
        <div class="ix-intro"></div>`);
      paintPaper(root.querySelector('.ix-paper canvas'), 1360, 744);
      slips.forEach((s, i) => { s.el = root.querySelector(`.ix-slip[data-i="${i}"]`); s.matched = false; });
      const ink = root.querySelector('.ix-ink'), g = ink.getContext('2d');
      const noteEl = root.querySelector('.ix-note'), bookEl = root.querySelector('.ix-book');
      const subEl = root.querySelector('.mini-sub'), introEl = root.querySelector('.ix-intro');

      // 书页上的五列字（自右向左），竹简飞进去后显形
      const cols = WORDS.map(() => { const d = document.createElement('div'); d.className = 'ix-col'; bookEl.appendChild(d); return d; });

      let finished = false, locked = !!opts.firstTime, ending = false;
      let mistakes = 0, sinceHint = 0, placed = 0;
      const done = [];          // 已连好的词（按完成顺序）
      let drag = null, sel = null, ptr = null, over = null;
      let lastAct = performance.now();
      const fx = [];            // 墨线特效：{ a, b, t0, kind:'snap'|'bloom'|'retract', seed, drops }
      const timers = new Set();
      const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
      const W8 = ms => new Promise(r => later(r, ms));

      // ───── 判定 ─────
      const anchor = s => ({ x: s.cx + (s.side === 'L' ? W / 2 + 4 : -W / 2 - 4), y: s.cy });
      function hit(p) {
        for (const s of slips) {
          if (s.matched) continue;
          if (Math.abs(p.x - s.cx) < W / 2 + 18 && Math.abs(p.y - s.cy) < H / 2 + 10) return s;
        }
        return null;
      }
      function setSel(s) {
        if (sel) sel.el.classList.remove('sel');
        sel = s;
        if (s) s.el.classList.add('sel');
      }
      function setOver(s) {
        if (over === s) return;
        if (over) over.el.classList.remove('over');
        over = s;
        if (s) s.el.classList.add('over');
      }

      function judge(x, y) {
        const L = x.side === 'L' ? x : y, R = x.side === 'L' ? y : x;
        setSel(null); setOver(null);
        lastAct = performance.now();
        if (L.k === R.k) return join(L, R);
        // 连错：墨线断开，两片竹简轻抖
        mistakes++; sinceHint++;
        fx.push({ a: anchor(L), b: anchor(R), t0: performance.now(), kind: 'snap', seed: Math.random(), drops: null });
        snapSound();
        [L, R].forEach(s => { s.el.classList.remove('shake'); void s.el.offsetWidth; s.el.classList.add('shake'); });
        if (R.k < 0) U.tip(root, L.k === 3 ? '「羲和射日」？射日的是羿——王逸注「羲和，日御也」，她是给太阳驾车的' : `「${L.text}射日」……读不通，这片怕是混进来的`, 3200);
        else U.tip(root, `「${L.text}${R.text}」……读不通，断口也对不上`, 2600);
        if (sinceHint >= 3) later(hint, 900);
      }

      async function join(L, R) {
        L.matched = R.matched = true;
        const w = WORDS[L.k], n = placed++;
        fx.push({ a: anchor(L), b: anchor(R), t0: performance.now(), kind: 'bloom', seed: Math.random() });
        BZ.Audio.drip();
        [L, R].forEach(s => s.el.classList.remove('hint'));
        await W8(240);
        if (finished) return;
        const tx = SLOT_X(n) - W / 2;
        L.el.classList.add('fly'); R.el.classList.add('fly');
        L.el.style.left = R.el.style.left = tx + 'px';
        L.el.style.top = SLOT_Y + 'px'; R.el.style.top = (SLOT_Y + H - B) + 'px';
        L.el.style.rotate = R.el.style.rotate = '0deg';
        await W8(740);
        if (finished) return;
        BZ.Audio.clap();
        L.el.querySelector('.ix-body').style.clipPath = clipUpper(profiles[L.k], 2);
        L.el.classList.add('whole'); R.el.classList.add('whole');
        const bloom = document.createElement('div');
        bloom.className = 'ix-bloom';
        bloom.style.left = (SLOT_X(n) - 50) + 'px'; bloom.style.top = (SLOT_Y + H - B / 2 - 50) + 'px';
        root.appendChild(bloom);
        later(() => bloom.remove(), 1400);
        showNote(w);
        done.push({ word: w.a + w.b, k: L.k, L, R, slot: n });
        if (done.length === WORDS.length) finale();
      }

      function showNote(w) {
        noteEl.innerHTML = `<div class="ix-note-word">${w.a}${w.b}</div>
          <div class="ix-note-q">「${U.esc(w.quote)}」<span>——${U.esc(w.src)}</span></div>
          <div class="ix-note-p">${U.esc(w.plain)}</div>`;
        noteEl.classList.remove('on'); void noteEl.offsetWidth; noteEl.classList.add('on');
      }

      // 提示：让一对还没连上的竹简微微发光
      function hint() {
        if (finished || ending || locked) return;
        const L = slips.find(s => s.side === 'L' && !s.matched);
        if (!L) return;
        const R = slips.find(s => s.side === 'R' && s.k === L.k);
        sinceHint = 0; lastAct = performance.now();
        [L, R].forEach(s => { s.el.classList.remove('hint'); void s.el.offsetWidth; s.el.classList.add('hint'); });
        later(() => [L, R].forEach(s => s.el.classList.remove('hint')), 3600);
        U.tip(root, `「${L.text}」……断口像是和「${R.text}」那片对得上`, 3400);
      }
      const idleTimer = setInterval(() => {
        if (!finished && !ending && !locked && !drag && performance.now() - lastAct > 24000) hint();
      }, 1000);

      // ───── 收尾：竹简飞回书里 ─────
      async function finale() {
        ending = true;
        setSel(null); setOver(null); drag = null;
        await W8(2600);
        if (finished) return;
        noteEl.classList.remove('on');
        subEl.textContent = '五简俱全，收回书中';
        bookEl.classList.add('on');
        root.classList.add('ending');
        slips.forEach(s => { if (!s.matched) s.el.classList.add('drift'); });   // 多余那片随水漂走
        await W8(800);
        const order = done.slice().sort((a, b) => a.slot - b.slot);
        for (let i = 0; i < order.length; i++) {
          if (finished) return;
          const d = order[i], col = cols[i];
          const cx = BOOK.x + BOOK.w - 70 - i * 44, cy = BOOK.y + 120;
          col.textContent = d.word;
          col.style.left = (cx - BOOK.x - 17) + 'px'; col.style.top = '74px';
          [d.L, d.R].forEach((s, j) => {
            s.el.classList.add('home');
            s.el.style.left = (cx - W / 2) + 'px';
            s.el.style.top = (cy - H / 2 + (j ? 30 : -30)) + 'px';
          });
          BZ.Audio.brush();
          later(() => { col.classList.add('on'); BZ.Audio.drip(); }, 620);
          await W8(420);
        }
        await W8(700);
        if (finished) return;
        bookEl.classList.add('glow');
        BZ.Audio.gong(false);
        await W8(1900);
        finish();
      }

      function finish(rest) {
        if (finished) return;
        finished = true;
        const pairs = done.map(d => d.word);
        if (rest) WORDS.forEach(w => { if (!pairs.includes(w.a + w.b)) pairs.push(w.a + w.b); });
        cancelAnimationFrame(raf); clearInterval(idleTimer);
        timers.forEach(clearTimeout); timers.clear();
        removeEventListener('pointermove', onMove);
        removeEventListener('pointerup', onUp);
        removeEventListener('pointercancel', onUp);
        BZ.Mini._active = null;
        root.style.transition = 'opacity .4s'; root.style.opacity = '0';
        setTimeout(() => { root.remove(); resolve({ ok: true, mistakes, pairs }); }, 400);
      }
      BZ.Mini._active = { name: 'idiom', solve() { finish(true); } };

      // ───── 交互 ─────
      root.addEventListener('pointerdown', e => {
        if (finished || ending || locked) return;
        BZ.Audio.ensure();
        const p = U.toStage(e), s = hit(p);
        lastAct = performance.now();
        if (!s) { setSel(null); return; }
        if (sel && sel !== s && sel.side !== s.side) return judge(sel, s);   // 点选：先点一片，再点另一列
        setSel(s);
        drag = { from: s, p0: p, moved: false };
        ptr = p;
        root.classList.add('dragging');
        BZ.Audio.brush();
        e.preventDefault();
      });
      function onMove(e) {
        const p = U.toStage(e);
        if (!drag) {
          if (!finished && !ending && !locked) root.style.cursor = hit(p) ? 'grab' : '';
          return;
        }
        ptr = p;
        if (Math.hypot(p.x - drag.p0.x, p.y - drag.p0.y) > 12) drag.moved = true;
        const t = hit(p);
        setOver(t && t.side !== drag.from.side ? t : null);
      }
      function onUp(e) {
        if (!drag) return;
        const d = drag; drag = null;
        root.classList.remove('dragging');
        setOver(null);
        if (finished || ending) return;
        const p = e.type === 'pointercancel' ? ptr : U.toStage(e);   // 取消时没有坐标，用最后的指针位置
        const t = hit(p);
        if (t && t.side !== d.from.side) return judge(d.from, t);
        if (!d.moved) return;                         // 只是点了一下：保持选中，等点另一列
        fx.push({ a: anchor(d.from), b: { x: p.x, y: p.y }, t0: performance.now(), kind: 'retract', seed: d.seed || 0.5 });
        setSel(null);
      }
      addEventListener('pointermove', onMove);
      addEventListener('pointerup', onUp);
      addEventListener('pointercancel', onUp);

      // ───── 断线声：一记闷闷的木响加一点纸裂声 ─────
      function snapSound() {
        BZ.Audio.ensure(); const c = BZ.Audio.ctx; if (!c) return;
        const t = c.currentTime;
        const o = c.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(120, t + .12);
        const og = c.createGain(); og.gain.setValueAtTime(.22, t); og.gain.exponentialRampToValueAtTime(.0001, t + .18);
        o.connect(og); og.connect(BZ.Audio.out); o.start(t); o.stop(t + .2);
        const n = c.createBufferSource(); n.buffer = BZ.Audio.noise(.12);
        const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2400;
        const ng = c.createGain(); ng.gain.setValueAtTime(.08, t); ng.gain.exponentialRampToValueAtTime(.0001, t + .1);
        n.connect(f); f.connect(ng); ng.connect(BZ.Audio.out); n.start(t);
      }

      // ───── 墨线 ─────
      function curve(a, b, seed) {
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const sag = clamp(d * .07, 0, 46) * (seed < .5 ? 1 : -1);
        const c = { x: mx - dy / d * sag, y: my + dx / d * sag + d * .02 };
        return t => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });
      }
      // 从 k0 画到 k1；width 为主笔宽，alpha 为浓淡。主笔是一条有粗细起伏的填充带（起笔重、收笔尖），上面再擦出几缕飞白
      function stroke(a, b, k0, k1, width, alpha, seed) {
        if (k1 - k0 < .005 || alpha <= .01) return;
        const f = curve(a, b, seed), N = 40, L = [], R = [], mid = [];
        for (let i = 0; i <= N; i++) {
          const t = k0 + (k1 - k0) * i / N, p = f(t), q = f(Math.min(1, t + .005)), o = f(Math.max(0, t - .005));
          const dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1;
          const w = width * (.5 + .38 * Math.sin(Math.PI * t) + (t < .08 ? .55 * (1 - t / .08) : 0) + .1 * Math.sin(t * 23 + seed * 7)) / 2;
          const nx = -dy / d, ny = dx / d;
          L.push([p.x + nx * w, p.y + ny * w]); R.push([p.x - nx * w, p.y - ny * w]); mid.push({ p, nx, ny, w });
        }
        g.fillStyle = `rgba(13,11,10,${alpha.toFixed(3)})`;
        g.beginPath(); g.moveTo(L[0][0], L[0][1]);
        L.forEach(v => g.lineTo(v[0], v[1]));
        for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]);
        g.closePath(); g.fill();
        g.lineCap = 'round';
        g.strokeStyle = `rgba(239,227,204,${(alpha * .45).toFixed(3)})`; g.lineWidth = .9;
        for (let s = 0; s < 2; s++) {          // 飞白：笔带中间断续的浅痕
          const off = (s ? .38 : -.3);
          g.beginPath();
          let pen = false;
          for (let i = 0; i <= N; i++) {
            const m = mid[i], on = Math.sin(i * .9 + s * 4 + seed * 30) > .2 && i / N > .25;
            const x = m.p.x + m.nx * m.w * off, y = m.p.y + m.ny * m.w * off;
            if (!on) { pen = false; continue; }
            if (!pen) { g.moveTo(x, y); pen = true; } else g.lineTo(x, y);
          }
          g.stroke();
        }
      }
      function blot(p, r, alpha) {
        const rg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        rg.addColorStop(0, `rgba(13,11,10,${alpha.toFixed(3)})`); rg.addColorStop(.55, `rgba(13,11,10,${(alpha * .6).toFixed(3)})`); rg.addColorStop(1, 'rgba(13,11,10,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill();
      }

      let raf = 0;
      function frame(now) {
        g.clearRect(0, 0, 1600, 900);
        if (drag && drag.moved && ptr) {
          if (!drag.seed) drag.seed = Math.random();
          const a = anchor(drag.from), b = over ? anchor(over) : ptr;
          blot(a, 8, .85);
          stroke(a, b, 0, 1, 7, .92, drag.seed);
        }
        for (let i = fx.length - 1; i >= 0; i--) {
          const f = fx[i], t = now - f.t0;
          if (f.kind === 'snap') {
            const k = clamp(t / 650, 0, 1), e = ease(k);
            const mid = curve(f.a, f.b, f.seed)(.5);
            stroke(f.a, f.b, 0, .5 - .5 * e, 6, .92 * (1 - k), f.seed);
            stroke(f.a, f.b, .5 + .5 * e, 1, 6, .92 * (1 - k), f.seed);
            if (!f.drops) f.drops = Array.from({ length: 7 }, () => ({ vx: rnd(-90, 90), vy: rnd(-140, -20), r: rnd(1.5, 4) }));
            const s = t / 1000;
            for (const d of f.drops) {
              const x = mid.x + d.vx * s, y = mid.y + d.vy * s + 520 * s * s;
              g.fillStyle = `rgba(13,11,10,${(.85 * (1 - k)).toFixed(3)})`;
              g.beginPath(); g.arc(x, y, d.r, 0, Math.PI * 2); g.fill();
            }
            if (k >= 1) fx.splice(i, 1);
          } else if (f.kind === 'bloom') {
            const k = clamp(t / 700, 0, 1);
            stroke(f.a, f.b, 0, 1, 6 + 6 * ease(Math.min(1, k * 2)), .92 * (1 - ease(Math.max(0, k * 1.6 - .6))), f.seed);
            blot(f.a, 8 + 26 * k, .7 * (1 - k)); blot(f.b, 8 + 26 * k, .7 * (1 - k));
            if (k >= 1) fx.splice(i, 1);
          } else {
            const k = clamp(t / 260, 0, 1);
            stroke(f.a, f.b, 0, 1 - ease(k), 6, .92 * (1 - k * .5), f.seed);
            if (k >= 1) fx.splice(i, 1);
          }
        }
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);

      // ───── 第一次：一屏说明 ─────
      if (opts.firstTime) {
        introEl.innerHTML = `<div class="ix-intro-card">
          <div class="ix-intro-title">残 简 连 句</div>
          <div class="ix-intro-sub">溪水冲来的竹简，每片只剩半截</div>
          <ul><li>从左边的<b>上半截</b>拖一道墨线，连到右边能接上的<b>下半截</b>；点一片、再点一片也行。</li>
          <li>五句都出自上古神话。右边混进了一片多余的，看仔细。</li></ul>
          <button class="btn red ix-intro-go">接 简</button></div>`;
        introEl.classList.add('on');
        introEl.querySelector('.ix-intro-go').addEventListener('click', () => {
          BZ.Audio.ensure(); BZ.Audio.brush();
          introEl.classList.remove('on');
          locked = false; lastAct = performance.now();
        });
      }
    });
  };
})();
