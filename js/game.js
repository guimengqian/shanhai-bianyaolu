/* 《山海辨妖录 · 卷一 · 钩吾诡兽》 游戏引擎与剧本流程 */
(function () {
  const D = BZ.DATA, AI = BZ.AI, AU = BZ.Audio;
  const $ = s => document.querySelector(s);
  const stage = $('#stage'), dlg = $('#dialog'), layer = $('#layer');
  const params = new URLSearchParams(location.search);

  /* ───────── 舞台缩放（统一委托给 BZ.Mobile，自动兼容横屏与竖屏90°旋转） ───────── */
  let scale = 1;
  function fit() {
    if (BZ.Mobile && BZ.Mobile.fit) { BZ.Mobile.fit(); scale = BZ.Mobile.scale(); return; }
    scale = Math.min(innerWidth / 1600, innerHeight / 900);
    stage.style.transform = `scale(${scale})`;
    stage.style.left = (innerWidth - 1600 * scale) / 2 + 'px';
    stage.style.top = (innerHeight - 900 * scale) / 2 + 'px';
  }
  addEventListener('resize', fit);
  fit();

  /* ───────── 场景氛围：视差与粒子 ───────── */
  // 鼠标移动时，背景与物件轻微反向位移，人物位移更多，制造纵深
  let par = { x: 0, y: 0, tx: 0, ty: 0 };
  stage.addEventListener('pointermove', e => {
    const p = toStageXY(e);
    par.tx = (p.x / 1600 - 0.5); par.ty = (p.y / 900 - 0.5);
  });
  const fxCanvas = document.createElement('canvas');
  fxCanvas.id = 'fx'; fxCanvas.width = 1600; fxCanvas.height = 900;
  $('#scene').insertBefore(fxCanvas, $('#hots'));
  const fx = fxCanvas.getContext('2d');
  let fxKind = null, parts = [];
  const FX = {
    // kind: [每帧生成概率, 生成函数]
    firefly: [0.12, () => ({ x: Math.random() * 1600, y: 380 + Math.random() * 480, vx: (Math.random() - .5) * .3, vy: -.1 - Math.random() * .2, r: 2 + Math.random() * 2, life: 260 + Math.random() * 200, c: [214, 232, 140], glow: 1 })],
    dust:    [0.10, () => ({ x: Math.random() * 1600, y: Math.random() * 900, vx: .05 + Math.random() * .15, vy: -.05 + Math.random() * .1, r: 1 + Math.random() * 1.5, life: 300 + Math.random() * 200, c: [239, 214, 170], glow: 0 })],
    ember:   [BZ.ART ? 0.08 : 0.30, () => ({ x: (BZ.ART ? 160 : 1040) + (Math.random() - .5) * (BZ.ART ? 20 : 120), y: BZ.ART ? 460 : 720, vx: (Math.random() - .5) * .6, vy: -.8 - Math.random() * 1.2, r: 1.5 + Math.random() * 1.5, life: 120 + Math.random() * 100, c: [255, 170, 80], glow: 1 })],
    spark:   [0.35, () => ({ x: (BZ.ART ? 1165 : 1478) + (Math.random() - .5) * 70, y: BZ.ART ? 600 : 190, vx: (Math.random() - .5) * 2, vy: -1.5 - Math.random() * 2.5, r: 1 + Math.random() * 1.5, life: 60 + Math.random() * 60, c: [255, 190, 90], glow: 1, g: .03 })],
    drip:    [0.08, () => ({ x: 500 + Math.random() * 700, y: 120 + Math.random() * 200, vx: 0, vy: 2 + Math.random() * 2, r: 1.6, life: 140, c: [140, 210, 190], glow: 0, g: .08 })],
    gold:    [0.15, () => ({ x: Math.random() * 1600, y: Math.random() * 900, vx: (Math.random() - .5) * .2, vy: -.2 - Math.random() * .3, r: 1.5 + Math.random() * 2, life: 260, c: [246, 217, 142], glow: 1 })],
  };
  const SCENE_FX = { road: 'firefly', village: 'firefly', stream: 'firefly', hunter: 'dust', shrine: 'dust', tent: 'dust', weave: 'ember', smithy: 'spark', mine: 'drip', title: 'firefly' };
  const fxCanvas2 = document.createElement('canvas');      // 前景虚化的颗粒，飘在人物前面
  fxCanvas2.id = 'fx2'; fxCanvas2.width = 1600; fxCanvas2.height = 900;
  $('#scene').appendChild(fxCanvas2);
  const fx2 = fxCanvas2.getContext('2d');
  BZ.Depth.mount($('#bg'), $('#fg'));
  // 低配机器（没有显卡加速）自动降级：前 4 秒平均帧率低于 28，就关掉纸纹、光束、前景光斑和镜头呼吸
  let perfN = 0, perfT0 = 0, lowfx = false;
  function fxLoop(now = 0) {
    if (!lowfx && perfN >= 0) {
      if (!perfT0) perfT0 = now;
      else if (++perfN && now - perfT0 > 4000) {
        if (perfN / ((now - perfT0) / 1000) < 28) { lowfx = true; stage.classList.add('lowfx'); }
        perfN = -1;
      }
    }
    // 没动鼠标时镜头也缓缓呼吸，层与层之间一直有细微的相对位移
    const sx = lowfx ? 0 : Math.sin(now / 4100) * .07, sy = lowfx ? 0 : Math.sin(now / 5300) * .05;
    // 行走时，视差跟着人走（人往右，镜头往右），不再跟鼠标
    const w = BZ.World.tick(now);
    const tx = BZ.World.active ? w.px * .9 : par.tx, ty = BZ.World.active ? .08 : par.ty;
    par.x += (tx + sx - par.x) * 0.06; par.y += (ty + sy - par.y) * 0.06;
    const m = BZ.Depth.update(par.x, par.y, now, w.camX);
    $('#hots').style.transform = `translate(${m.x}px, ${m.y}px) scale(${m.s})`;
    $('#actors').style.transform = `translate(${m.x}px, ${m.y}px) scale(${m.s})`;
    $('#npcs').style.transform = `translate(${m.x * 1.5}px, ${m.y * 1.3}px)`;
    fxCanvas.style.transform = `translate(${m.x * 1.2}px, ${m.y * 1.2}px)`;
    fxCanvas2.style.transform = `translate(${m.x * 2.2}px, ${m.y * 2}px)`;
    fx2.clearRect(0, 0, 1600, 900);
    fx.clearRect(0, 0, 1600, 900);
    const kind = $('#scene').classList.contains('dawn') ? 'gold' : fxKind;
    const F = FX[kind];
    if (F && parts.length < 90 && Math.random() < F[0] * 2) parts.push(Object.assign(F[1](), { age: 0, near: Math.random() < .12 }));
    parts = parts.filter(p => p.age < p.life);
    parts.forEach(p => {
      p.age++; p.x += p.vx + Math.sin((p.age + p.x) / 40) * (p.glow ? .25 : .05); p.y += p.vy; if (p.g) p.vy += p.g;
      const a = Math.sin(Math.PI * p.age / p.life) * (p.glow ? (.6 + .4 * Math.sin(p.age / 9)) : .55);
      const [r, g, b] = p.c;
      if (p.near) {          // 离镜头很近的颗粒：大而虚
        const R = p.r * 9, gr = fx2.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
        gr.addColorStop(0, `rgba(${r},${g},${b},${a * .35})`); gr.addColorStop(.5, `rgba(${r},${g},${b},${a * .18})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
        fx2.fillStyle = gr; fx2.beginPath(); fx2.arc(p.x, p.y, R, 0, 7); fx2.fill();
        return;
      }
      if (p.glow) {
        const gr = fx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
        gr.addColorStop(0, `rgba(${r},${g},${b},${a})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
        fx.fillStyle = gr; fx.beginPath(); fx.arc(p.x, p.y, p.r * 5, 0, 7); fx.fill();
      }
      fx.fillStyle = `rgba(${r},${g},${b},${Math.min(1, a * 1.3)})`; fx.beginPath(); fx.arc(p.x, p.y, p.r, 0, 7); fx.fill();
    });
    requestAnimationFrame(fxLoop);
  }
  requestAnimationFrame(fxLoop);

  /* ───────── 资源 ───────── */
  const ASSET = {
    scene: id => `assets/scenes/${id}.svg`,
    portrait: id => { const a = BZ.ART && BZ.ART.portraits; const k = id === 'baize_open' ? 'baize' : id; return a && a.includes(k) ? `assets/art/por/${k}.png` : `assets/portraits/${id}.svg`; },
    obj: id => `assets/objects/${id}.svg`,
    creature: id => (BZ.ART && BZ.ART.beasts && BZ.ART.beasts.includes(id)) ? `assets/art/beast/${id}.png` : `assets/creatures/${id}.svg`,
    meme: id => `assets/memes/${id}.${BZ.ART && BZ.ART.memes ? 'png' : 'svg'}`,
  };
  function setImg(el, src) {
    el.classList.remove('missing');
    el.onerror = () => el.classList.add('missing');
    el.src = src;
  }

  /* ───────── 状态 ───────── */
  let S;
  function newState() {
    S = {
      keUsed: 0, extra: 0,
      cards: [], page: {}, name: null,
      ink: 3, maxInk: 3,
      flags: {}, npc: {}, pending: [],
      loc: null, busy: false,
      gua: null, bonus: { travel: 0, talk: 0 },
      log: [], penLeft: 8, hintsLeft: 3, sui: null, inkSpent: 0,
      visited: {}, backlog: [],
    };
    if (localStorage.getItem('baize_hint') !== '0') document.body.classList.add('hint');
  }
  function npcState(id) {
    return S.npc[id] || (S.npc[id] = { level: 0, sessions: 0, turns: 0, history: [], asked: [], shown: [] });
  }
  const has = c => S.cards.includes(c);
  const dawnAt = () => D.KE_TOTAL + S.extra;
  const keLeft = () => Math.max(0, dawnAt() - S.keUsed);

  function timeLabel() {
    if (S.keUsed >= dawnAt()) return '卯时';
    const idx = Math.min(3, Math.floor(S.keUsed / D.KE_PER));
    const ke = S.keUsed - idx * D.KE_PER;
    return D.SHICHEN[idx] + ' · ' + ['初刻', '二刻', '三刻', '四刻', '五刻', '六刻', '七刻'][ke];
  }

  /* ───────── 三幕：一夜分三幕，每幕一个要追的问题，写在时辰下面 ───────── */
  const actNo = () => S.act || (S.flags.shiboGone ? 3 : S.flags.tsBack ? 2 : 1);
  function goalText() {
    if (S.retry) { const n = retryTasks().length; return n ? `补线：还差 ${n} 处 · 点这里看清单` : '线索补齐了 · 点这里再赴卯时'; }
    const a = actNo();
    if (S.flags.finale || a >= 4) return '';
    if (a === 1) return '哭声从哪来？南坡那个女人，是什么人？';
    if (a === 2) return S.flags.mineEvent ? '回来的铜生，哪里不对？' : '回来的铜生，哪里不对？山下的矿里有什么？';
    return countCorrect() >= D.PAGE.needForName ? '书页写成了。等天亮，或者现在就去呼名' : '它到底是什么？把看见的写进书页';
  }
  function updateGoal(fresh) {
    const g = $('#hud-goal'); if (!g) return;
    const t = goalText(), a = actNo();
    g.innerHTML = t ? `<i>${'壹贰叁'[a - 1] || ''}</i><span>${esc(t)}</span>` : '';
    g.classList.toggle('hidden', !t);
    g.classList.toggle('click', !!S.retry);
    g.onclick = () => { if (S.retry && canWalk()) openRetry(); };
    if (fresh && t) { g.classList.remove('new'); void g.offsetWidth; g.classList.add('new'); }
  }

  function updateHUD() {
    updateGoal();
    updateGot();
    $('#hud-time .shichen').textContent = timeLabel();
    const pct = keLeft() / dawnAt() * 100;
    $('#hud-time .stick').style.width = pct + '%';
    $('#hud-time .ember').style.left = `calc(${pct}% - 7px)`;
    $('#hud-time .left').textContent = S.flags.finale ? '天亮了' : S.retry ? '回溯 · 不耗时辰' : `距天亮 ${keLeft()} 刻`;
    $('#hud-ink').innerHTML = Array.from({ length: S.maxInk }, (_, i) => `<i class="${i < S.ink ? '' : 'used'}"></i>`).join('');
    const gb = $('#btn-gua');
    if (gb) { gb.innerHTML = S.gua ? `<span>卦</span>·${S.gua}` : '<span>起</span>卦'; gb.classList.toggle('done', !!S.gua); }
  }

  // 消耗时辰。kind: travel / talk / act
  function spend(n, kind) {
    if (S.retry) return;          // 补线：回到夜里补线索，不再计时
    if (kind === 'travel' && S.bonus.travel > 0) { S.bonus.travel--; toast('震为足：此行不耗时辰'); return; }
    if (kind === 'talk' && S.bonus.talk > 0) { S.bonus.talk--; toast('巽为入：此番交谈不耗时辰'); return; }
    S.keUsed += n;
    updateHUD();
    if (S.keUsed >= 4 && !S.flags.ziQ) { S.flags.ziQ = 1; S.pending.push('zi'); }
    if (S.keUsed >= 8 && !S.flags.chouQ) { S.flags.chouQ = 1; S.chouAt = S.keUsed; S.pending.push('chou'); }
    if (S.keUsed >= dawnAt() / 2 && !S.gua && !S.flags.guaQ) { S.flags.guaQ = 1; S.pending.push('gua'); }
    if (S.keUsed - (S.lastProg || 0) >= 3 && S.oracleAt !== (S.lastProg || 0) && S.hintsLeft > 0 && !S.flags.finale) { S.oracleAt = S.lastProg || 0; S.pending.push('oracle'); }
    if (S.keUsed >= 12 && !S.flags.yinQ) { S.flags.yinQ = 1; S.pending.push('yin'); }
    if (S.keUsed >= dawnAt() && !S.flags.maoQ) { S.flags.maoQ = 1; S.pending.push('mao'); }
  }
  function gainKe(n, why) {
    S.extra += n;
    if (S.flags.maoQ && S.keUsed < dawnAt()) { S.flags.maoQ = 0; S.pending = S.pending.filter(e => e !== 'mao'); }
    updateHUD();
    toast(why);
  }

  /* ───────── 存档：换地点、收字卡时自动存；天亮、结局后清掉 ───────── */
  const SAVE_KEY = 'baize_save';
  function save() {
    if (!S || S.busy || S.flags.over || S.flags.finale || !S.loc || params.get('nosave')) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 2, at: Date.now(), S })); } catch (e) {}
  }
  function loadSave() {
    try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return o && o.v === 2 ? o : null; } catch (e) { return null; }
  }
  const clearSave = () => localStorage.removeItem(SAVE_KEY);

  /* ───────── 小工具 ───────── */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function toast(msg) {
    // 同一句提示已经在屏上就只重新计时，不叠；最多同时三条
    const box = $('#toast');
    let d = [...box.children].find(x => x.textContent === msg);
    if (d) { clearTimeout(d._t); d.remove(); } else d = document.createElement('div');
    d.textContent = msg;
    box.appendChild(d);
    while (box.children.length > 3) box.firstChild.remove();
    d._t = setTimeout(() => d.remove(), 2900);
  }
  async function fade(fn) {
    $('#fade').classList.add('on');
    await wait(700);
    if (fn) await fn();
    $('#fade').classList.remove('on');
    await wait(500);
  }
  function openLayer(html, cls) {
    const el = document.createElement('div');
    el.className = cls || 'modal';
    if (typeof html === 'string') el.innerHTML = html; else el.appendChild(html);
    layer.appendChild(el);
    return el;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ───────── 场景与立绘 ───────── */
  // 窗口不是 16:9 时两边空出来的地方：铺一层同场景的虚化底图，代替黑边
  const BACKDROP = ['hunter', 'map', 'mine', 'road', 'shrine', 'smithy', 'stream', 'tent', 'title', 'weave'];
  function setBackdrop(id) {
    const b = $('#backdrop'); if (!b) return;
    const k = BACKDROP.includes(id) ? id : null;
    b.style.backgroundImage = k ? `url(assets/art/scene/${k}.jpg)` : 'none';
  }
  function setScene(id, cls) {
    setBackdrop(id);
    if (fxKind !== SCENE_FX[id]) parts = [];
    fxKind = SCENE_FX[id] || null;
    BZ.Depth.set(id);
    $('#scene').className = (cls || []).join(' ');
    $('#hots').innerHTML = '';
    $('#npcs').innerHTML = '';
    BZ.World.leave();
  }
  function setPortrait(id, side, emo) {
    const el = side === 'right' ? $('#portrait2') : $('#portrait');
    const other = side === 'right' ? $('#portrait') : $('#portrait2');
    const src = id.includes('/') ? 'assets/' + id + '.svg' : ASSET.portrait(id);
    if (!el.src.endsWith(src)) setImg(el, src);
    el.className = 'portrait' + (side === 'right' ? ' right' : '') + ' on' + (emo ? ' emo-' + emo : '');
    if (other.classList.contains('on')) other.classList.add('dimmed');
  }
  function setEmo(emo) {
    const el = $('#portrait');
    el.className = el.className.replace(/\s?emo-\w+/g, '') + (emo ? ' emo-' + emo : '');
  }
  function hidePortraits() {
    $('#portrait').className = 'portrait';
    $('#portrait2').className = 'portrait right';
  }
  function showArt(src) {
    const box = $('#center-art');
    box.innerHTML = '';
    const img = document.createElement('img');
    img.onerror = () => img.remove();
    img.src = src;
    box.appendChild(img);
    requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('on')));
  }
  function hideArt() { $('#center-art').innerHTML = ''; }
  function shake() {
    const sc = $('#scene');
    sc.classList.remove('shake'); void sc.offsetWidth; sc.classList.add('shake');
  }
  // 小游戏是否已加载（缺了就退回旧的文字流程）
  const mini = n => BZ.Mini && typeof BZ.Mini[n] === 'function';
  // 小游戏/浮层进行中需要播对白时，把对话框抬到浮层之上
  // 注意：say() 每句都会重设对话框的 class，所以"抬到上面"要记在变量里，每句重新加上
  let dlgTop = 0;
  async function overLayer(fn) {
    dlgTop++; dlg.classList.add('top');
    try { return await fn(); } finally { dlgTop--; if (!dlgTop) dlg.classList.remove('top'); }
  }

  /* ───────── 拖拽字卡 ─────────
   * startDrag：从某张纸签上拖起一张字卡，松手时落在哪个目标上就交给它处理。
   * targets: [{ el, drop(card) }]，没移动就松手算作点击（onClick）。
   */
  function startDrag(e, card, src, targets, onClick) {
    e.preventDefault();
    const s0 = toStageXY(e);
    let ghost = null, over = null;
    const rects = () => targets.map(t => ({ t, r: stageRect(t.el) }));
    let tr = rects();
    const move = ev => {
      const p = toStageXY(ev);
      if (!ghost) {
        if (Math.hypot(p.x - s0.x, p.y - s0.y) < 6) return;
        ghost = document.createElement('div');
        ghost.className = 'dragslip';
        ghost.textContent = D.CARDS[card].word;
        stage.appendChild(ghost);
        src.classList.add('lifted');
        tr = rects();
        targets.forEach(t => t.el.classList.add('droppable'));
        AU.brush();
      }
      ghost.style.left = p.x + 'px'; ghost.style.top = p.y + 'px';
      const hit = tr.find(({ r }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
      const nt = hit ? hit.t : null;
      if (nt !== over) {
        if (over) over.el.classList.remove('dropover');
        over = nt;
        if (over) over.el.classList.add('dropover');
      }
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      targets.forEach(t => t.el.classList.remove('droppable', 'dropover'));
      src.classList.remove('lifted');
      if (!ghost) { if (onClick) onClick(card); return; }
      if (over) { ghost.remove(); over.drop(card); return; }
      // 没落到目标上：飞回原处
      const r = stageRect(src);
      ghost.classList.add('back');
      ghost.style.left = r.x + r.w / 2 + 'px'; ghost.style.top = r.y + r.h / 2 + 'px';
      setTimeout(() => ghost.remove(), 300);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }
  function toStageXY(e) {
    if (BZ.Mobile && BZ.Mobile.toStage) return BZ.Mobile.toStage(e);
    const r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }
  // 字卡匣：一排可拖的纸签
  function cardTray(box, o) {
    box.innerHTML = '';
    const list = typeof o.cards === 'function' ? o.cards() : (o.cards || S.cards);
    if (!list.length) { box.innerHTML = `<div class="tray-empty">${o.empty || '还没有字卡。在对白里要紧的字上画个圈，把它圈下来。'}</div>`; return; }
    box.classList.toggle('dense', list.length > 18);
    const slips = list.map(c => {
      const s = document.createElement('div');
      s.className = 'trayslip' + (D.CARDS[c].lun ? ' lun' : '') + (o.used && o.used(c) ? ' used' : '');
      s.textContent = D.CARDS[c].word;
      s.title = D.CARDS[c].desc;
      s.dataset.card = c;
      box.appendChild(s);
      return s;
    });
    // 手机兜底：点一下字卡选中（高亮），再点证言出示——和拖拽并存，小屏不用长距离拖
    const selectSlip = sl => {
      const on = box._sel !== sl.dataset.card;
      slips.forEach(x => x.classList.remove('picked'));
      box._sel = on ? sl.dataset.card : null;
      if (on) sl.classList.add('picked');
      o.targets().forEach(t => t.el.classList.toggle('tapready', on));
      if (on && !S.flags.tapTaught) { S.flags.tapTaught = 1; toast('选中了。再点一下上面的证言，就出示这张字卡'); }
    };
    if (o.tapSelect) {
      box._sel = null;
      o.targets().forEach(t => {
        if (t.el._tapFn) t.el.removeEventListener('click', t.el._tapFn);
        t.el._tapFn = () => {
          if (!box.isConnected || !box._sel) return;
          const c = box._sel; box._sel = null;
          slips.forEach(x => x.classList.remove('picked'));
          o.targets().forEach(x => x.el.classList.remove('tapready'));
          t.drop(c);
        };
        t.el.addEventListener('click', t.el._tapFn);
      });
    }
    slips.forEach(s => s.addEventListener('pointerdown', e => {
      startDrag(e, s.dataset.card, s, o.targets(), c => { if (o.tapSelect) selectSlip(s); if (o.onClick) o.onClick(c); });
    }));
  }

  /* ───────── 推演：两张字卡合成一张推论卡 ───────── */
  const RECIPES = {};
  Object.entries(D.CARDS).forEach(([id, c]) => (c.lun ? c.from : []).forEach(pr => { RECIPES[pr.slice().sort().join('|')] = id; }));
  const recipe = (a, b) => RECIPES[[a, b].sort().join('|')];
  const isLun = c => !!(D.CARDS[c] && D.CARDS[c].lun);
  // 手里已经有、还没推出来的组合
  const openCombos = () => [...new Set(Object.entries(RECIPES).filter(([k, r]) => !has(r) && k.split('|').every(has)).map(([, r]) => r))];
  // 两条相关的线索都到手了：自动合成一张推论卡（不用玩家自己去叠）
  function autoMerge() {
    for (let r; (r = openCombos()[0]);) {
      const pr = D.CARDS[r].from.find(p => p.every(has));
      S.lunFrom = S.lunFrom || {};
      S.lunFrom[r] = pr;
      lunFlash(D.CARDS[pr[0]].word, D.CARDS[pr[1]].word, D.CARDS[r].word, D.CARDS[r].desc);
      addCard(r, null, true);
    }
  }
  // 合成的那一下：画面中央两张卡撞在一起，落出朱印的推论。同时合成好几张时一张一张来
  let flashAt = 0;
  function lunFlash(wa, wb, wr, desc) {
    const now = Date.now(), start = Math.max(now, flashAt), delay = start - now;
    flashAt = start + 3000;
    setTimeout(() => {
      if (!BZ.Voice.speaking) AU.gong(false);       // 正在念台词就不敲锣，不抢人声
      const d = document.createElement('div');
      d.className = 'lunflash';
      d.innerHTML = `<small>两条线索合在一起</small><span class="a">${esc(wa)}</span><i>＋</i><span class="b">${esc(wb)}</span><i>→</i><span class="r">${esc(wr)}</span><p>${esc(desc)}</p><em>已收进「已收集」</em>`;
      stage.appendChild(d);
      setTimeout(() => d.classList.add('out'), 2600);
      setTimeout(() => d.remove(), 3200);
    }, delay);
  }

  /* ───────── 可圈字的文本 ───────── */
  const WORD2CARD = {};
  Object.entries(D.CARDS).forEach(([id, c]) => { WORD2CARD[c.word] = id; });

  // 只能靠特殊玩法（小游戏、场景探索）拿到的字卡：人物说出口时只是普通的字，不能圈
  const SPECIAL_CARDS = ['renzhao', 'yu', 'shanxia', 'baimao', 'xiaoxie', 'shiri', 'tongxue', 'jiuwei', 'shiwei', 'tongpai', 'yangshen'];
  const isSpecial = w => SPECIAL_CARDS.includes(WORD2CARD[w]);
  function tokenize(text, autoWords, speech) {
    const out = [];
    const words = (autoWords || []).filter(w => !(speech && isSpecial(w))).sort((a, b) => b.length - a.length);
    const plain = seg => {
      let i = 0;
      while (i < seg.length) {
        const w = words.find(w => seg.startsWith(w, i));
        if (w) { out.push({ kw: w }); i += w.length; }
        else { out.push({ ch: seg[i] }); i++; }
      }
    };
    let last = 0;
    text.replace(/\[\[(.+?)\]\]/g, (m, w, idx) => {
      plain(text.slice(last, idx));
      if (WORD2CARD[w] && !(speech && isSpecial(w))) out.push({ kw: w }); else plain(w);
      last = idx + m.length;
    });
    plain(text.slice(last));
    return out;
  }
  const stripMarks = t => t.replace(/\[\[(.+?)\]\]/g, '$1');

  function makeSpans(container, text, autoWords, speech) {
    container.innerHTML = '';
    return tokenize(text, autoWords, speech).map(t => {
      const sp = document.createElement('span');
      if (t.kw) {
        const card = WORD2CARD[t.kw];
        sp.className = 'kw' + (has(card) ? ' got' : '');
        sp.dataset.card = card;
        sp.textContent = t.kw;
        sp.addEventListener('click', e => { if (has(card)) return; e.stopPropagation(); collect(card, sp); });
      } else {
        sp.className = 'ch';
        sp.textContent = t.ch;
      }
      container.appendChild(sp);
      return sp;
    });
  }

  function stageRect(el) {
    if (BZ.Mobile && BZ.Mobile.stageRect) return BZ.Mobile.stageRect(el);
    const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect();
    return { x: (r.left - s.left) / scale, y: (r.top - s.top) / scale, w: r.width / scale, h: r.height / scale };
  }

  function collect(card, el) {
    if (has(card)) { toast(`「${D.CARDS[card].word}」已在书中`); return; }
    addCard(card, el);
  }
  function addCard(card, el, lun) {
    if (has(card)) return;
    S.cards.push(card);
    progress();
    if (!lun) S.lastProg = S.keUsed;
    S.log.push({ card, at: timeLabel(), loc: S.loc ? D.LOCATIONS[S.loc].name : '' });
    document.querySelectorAll(`.kw[data-card="${card}"]`).forEach(s => s.classList.add('got'));
    AU.brush();
    if (el) {
      const r = stageRect(el);
      // 朱笔圈字
      const svg = $('#inklayer');
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2, rx = r.w / 2 + 16, ry = r.h / 2 + 10;
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('class', 'circ');
      p.setAttribute('d', `M ${cx + rx * 0.7} ${cy - ry} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy - ry * 0.2} L ${cx + rx * 1.05} ${cy - ry * 0.75}`);
      const len = 2 * Math.PI * Math.max(rx, ry) + 40;
      p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
      p.style.transition = 'stroke-dashoffset .45s ease-out, opacity .6s 1.2s';
      svg.appendChild(p);
      requestAnimationFrame(() => { p.style.strokeDashoffset = 0; p.style.opacity = 0; });
      setTimeout(() => p.remove(), 2000);
      // 字卡飞进书里
      const fly = document.createElement('div');
      fly.className = 'flycard';
      fly.textContent = D.CARDS[card].word;
      fly.style.left = r.x + 'px'; fly.style.top = (r.y - 20) + 'px';
      stage.appendChild(fly);
      const b = stageRect($('#btn-got'));
      setTimeout(() => { fly.style.left = b.x + 20 + 'px'; fly.style.top = b.y + 'px'; fly.style.opacity = 0; fly.style.transform = 'scale(.4)'; }, 350);
      setTimeout(() => fly.remove(), 1300);
      setTimeout(() => $('#btn-got').classList.add('pulse'), 900);
      setTimeout(() => $('#btn-got').classList.remove('pulse'), 4600);
    }
    if (!lun) toast(`字卡「${D.CARDS[card].word}」收进「已收集」`);
    updateGot();
    autoMerge();
    checkTruth();
    retryCheck();
    save();
  }

  // 在舞台某处（小游戏里拿到线索的位置）圈字入书
  function addCardAt(card, x, y) {
    const d = document.createElement('div');
    Object.assign(d.style, { position: 'absolute', left: (x - 40) + 'px', top: (y - 20) + 'px', width: '80px', height: '40px' });
    stage.appendChild(d);
    addCard(card, d);
    setTimeout(() => d.remove(), 100);
  }

  /* 朱笔圈字的手势：按住在字上画一圈，圈住的要紧字就收进书里（直接点字也行） */
  (function circleGesture() {
    const HOSTS = '#dialog, .talk .log, .cx-reply';
    let pts = null, host = null, path = null, len = 0, eatClick = false;
    stage.addEventListener('pointerdown', e => {
      if (e.button || (BZ.Mini && BZ.Mini._active && !dlg.classList.contains('top'))) return;   // 小游戏开着时，只有压在它上面的对白能画圈
      const h = e.target.closest(HOSTS);
      if (!h || e.target.closest('button, input, .trayslip')) return;
      host = h; pts = [toStageXY(e)]; len = 0;
      path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('class', 'stroke');
      $('#inklayer').appendChild(path);
    });
    addEventListener('pointermove', e => {
      if (!pts) return;
      const p = toStageXY(e), q = pts[pts.length - 1], d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < 4) return;
      len += d; pts.push(p);
      if (len > 24) path.setAttribute('d', 'M' + pts.map(o => o.x.toFixed(1) + ' ' + o.y.toFixed(1)).join(' L'));
    });
    addEventListener('pointerup', () => {
      if (!pts) return;
      const P = pts, h = host, pa = path;
      pts = null; host = null; path = null;
      if (len < 60) { pa.remove(); return; }       // 只是点了一下，交给 click
      eatClick = true; setTimeout(() => { eatClick = false; }, 60);
      // 射线法：字的中心落在笔画围出的圈里
      const inside = (x, y) => {
        let c = false;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
          const a = P[i], b = P[j];
          if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c;
        }
        return c;
      };
      const ring = [...h.querySelectorAll('.kw.v')].filter(k => { const r = stageRect(k); return r.w && inside(r.x + r.w / 2, r.y + r.h / 2); });
      const fresh = ring.filter(k => !k.classList.contains('got'));
      pa.classList.add(fresh.length ? 'hit' : 'miss');
      setTimeout(() => pa.remove(), 1100);
      if (fresh.length) [...new Set(fresh.map(k => k.dataset.card))].forEach(c => addCard(c, fresh.find(k => k.dataset.card === c)));
      else if (ring.length) toast(`「${ring[0].textContent}」已在书中`);
    });
    // 画圈松手时浏览器还会补一个 click，别让它翻过对白
    addEventListener('click', e => { if (eatClick) { eatClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
  })();

  /* ───────── 对白 ───────── */
  let typing = false, typingFinish = null, advanceResolve = null, mustCards = null;

  function typeInto(container, text, autoWords, speech, per = 55) {
    const spans = makeSpans(container, text, autoWords, speech);
    return new Promise(res => {
      let i = 0;
      typing = true;
      const done = () => { clearInterval(tm); typing = false; typingFinish = null; res(); };
      const tm = setInterval(() => {
        if (i >= spans.length) return done();
        spans[i++].classList.add('v');
      }, per);
      typingFinish = () => { spans.forEach(s => s.classList.add('v')); done(); };
    });
  }

  function advance() {
    if (typing && typingFinish) { typingFinish(); return; }
    if (!advanceResolve) return;
    if (mustCards && !mustCards.every(has)) {
      toast('先用笔把发亮的字圈起来');
      dlg.querySelectorAll('.kw:not(.got)').forEach(k => { k.style.color = '#f6d98e'; });
      return;
    }
    const r = advanceResolve; advanceResolve = null; mustCards = null; BZ.Voice.stop(); r();
  }
  dlg.addEventListener('click', advance);
  addEventListener('keydown', e => {
    if ((e.key === ' ' || e.key === 'Enter') && !layer.children.length && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); advance(); }
  });

  async function say(name, text, o) {
    o = o || {};
    if (S && S.inPrologue && S.skipPro) return;
    if (o.p) setPortrait(o.p, o.side || 'left', o.emo);
    if (o.p === null) hidePortraits();
    dlg.className = (name ? '' : 'narr') + (o.cls ? ' ' + o.cls : '') + (dlgTop ? ' top' : '');
    dlg.querySelector('.nameplate').innerHTML = name ? esc(name) + (o.role ? `<small>${esc(o.role)}</small>` : '') : '';
    if (S) { (S.backlog = S.backlog || []).push([name || '', String(text).replace(/\[\[|\]\]|\{\{|\}\}/g, ''), o.cls === 'inner' ? 1 : 0]); if (S.backlog.length > 240) S.backlog.splice(0, S.backlog.length - 240); }
    // 有配音就念出来，字跟着声音走（开场旁白也允许通过 o.voice 指定配音角色）
    const vSpk = o.voice || name;
    const vd = vSpk && !o.silent ? BZ.Voice.play(vSpk, text) : 0;
    const per = vd ? Math.max(40, Math.min(140, vd * 1000 * .88 / Math.max(1, text.replace(/\[\[|\]\]/g, '').length))) : 55;
    // 有名字、又不是阿契和白泽的，是村里人在说话
    await typeInto(dlg.querySelector('.text'), text, o.auto, !!name && name !== '阿契' && name !== '白泽', per);
    mustCards = o.must || null;
    await new Promise(r => { advanceResolve = r; });
  }
  const narrate = (t, o) => say('', t, o);
  const inner = t => say('阿契', t, { cls: 'inner' });
  const baize = (t, o) => say('白泽', t, Object.assign({ role: '笔中之声' }, o || {}));
  function hideDialog() { dlg.className = 'hidden'; }

  function choice(prompt, options) {
    return new Promise(res => {
      const el = openLayer(`<div class="choices">${prompt ? `<div class="prompt">${esc(prompt)}</div>` : ''}${options.map((o, i) =>
        `<button data-i="${i}">${esc(o.t || o)}${o.s ? `<small>${esc(o.s)}</small>` : ''}</button>`).join('')}</div>`, 'modal');
      el.style.background = 'rgba(5,4,4,.45)';
      el.querySelectorAll('button').forEach(b => b.onclick = () => { AU.clap(); el.remove(); res(+b.dataset.i); });
    });
  }

  function itemGet(big, sub, desc) {
    AU.gong(false);
    return new Promise(res => {
      const el = openLayer(`<div class="paper itemget"><div class="sub">获得</div><div class="big">${big}</div><div class="sub">${sub}</div><div class="desc">${desc}</div><div style="margin-top:28px"><button class="btn">收好</button></div></div>`);
      el.querySelector('.btn').onclick = () => { el.remove(); res(); };
    });
  }

  /* ───────── 书页判定 ───────── */
  const SLOTS = Object.keys(D.PAGE.answers);
  const countCorrect = () => SLOTS.filter(s => S.page[s] === D.PAGE.answers[s]).length;
  const isLocked = s => countCorrect() >= 3 && S.page[s] === D.PAGE.answers[s];

  /* ───────── 地点 ───────── */
  const KEY_HOTS = ['rubbing', 'jade', 'upstream', 'hair', 'shoe', 'knots', 'ingot', 'face', 'mouth', 'bones'];

  function npcPresent(id) {
    if (id === 'tongsheng') return !!S.flags.tsBack;      // 子时才"回来"
    if (id === 'shibo') return !S.flags.shiboGone;          // 丑时上山，再没回来
    return true;                                            // 绥娘一直在南坡织屋，下过矿也在
  }

  // 长街上门、人、池塘的位置：以美术画的 marks 为准
  const ROAD_MARKS = { exitL: 40, weave: 720, pond: [1120, 690, 440, 100], laosang: 2050, douzi: 2260, hunter: 3000, shrine: 3620, smithy: 4200, exitR: 4760 };
  const roadMarks = () => Object.assign({}, ROAD_MARKS, ((BZ.SCENES || {}).road || {}).marks || {});
  const roomWidth = L => L.width || (((BZ.SCENES || {})[L.scene] || {}).width) || 1600;
  // 进某处时站在哪儿
  function spawnX(locId) {
    const L = D.LOCATIONS[locId];
    if (locId === 'road') return roadMarks().laosang - 320;
    return L.back && L.back.side === 'R' ? roomWidth(L) - 140 : 140;
  }
  const canWalk = () => !S.busy && !layer.children.length && dlg.classList.contains('hidden');

  function renderLocation() {
    const L = D.LOCATIONS[S.loc];
    AU.bgm(S.loc === 'mine' ? 'bgm_mine' : S.keUsed >= 8 ? 'bgm_tense' : 'bgm_explore');
    setScene(L.scene);
    $('#scene').classList.add('tod' + Math.min(3, Math.floor(S.keUsed / D.KE_PER)));
    hidePortraits(); hideArt(); hideDialog();
    $('#hud').classList.remove('hidden');
    updateGoal();
    if ($('#loc-name').textContent !== L.name) {
      $('#loc-name').textContent = L.name;
      $('#loc-name').classList.remove('in'); void $('#loc-name').offsetWidth; $('#loc-name').classList.add('in');
    }
    updateHUD();
    const W = roomWidth(L), MK = S.loc === 'road' ? roadMarks() : {};
    const targets = [];
    const hots = $('#hots');
    const lampOn = L.lamp && mini('lamp');
    if (lampOn && !S.flags['lamp_' + S.loc]) {
      const a = document.createElement('div');
      a.className = 'act-btn';
      a.style.left = L.lamp.pos[0] + 'px'; a.style.top = L.lamp.pos[1] + 'px';
      a.innerHTML = `<i class="lampico"></i><span>${esc(L.lamp.label)}</span>`;
      hots.appendChild(a);
      const t = { id: 'lamp', kind: 'hot', x: L.lamp.pos[0], py: L.lamp.pos[1] - 80, label: L.lamp.label, verb: '', el: a };
      a.onclick = () => BZ.World.goTo(t);
      targets.push(t);
    }
    L.hots.forEach(h => {
      if (lampOn && !S.flags['lamp_' + S.loc] && L.lamp.items.includes(h.id)) return;
      const d = document.createElement('div');
      d.className = 'hot';
      const [x, y, w, hh] = (h.mark && MK[h.mark]) || h.rect;
      Object.assign(d.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: hh + 'px' });
      if (h.obj) { const im = document.createElement('img'); setImg(im, ASSET.obj(h.obj === 'rubbing' && !has('renzhao') ? 'rubbing_blank' : h.obj)); d.appendChild(im); }
      if (S.flags['seen_' + h.id]) d.classList.add('seen');
      if (S.flags.sight && KEY_HOTS.includes(h.id) && !S.flags['seen_' + h.id]) d.classList.add('shimmer');
      if (h.hiddenGlint && !S.flags.qingji) { d.classList.add('glint'); if (S.flags.reveal) d.classList.add('strong'); }
      if (!S.flags['seen_' + h.id] && !h.hiddenGlint) d.insertAdjacentHTML('beforeend', '<i class="mk"></i>');
      d.insertAdjacentHTML('beforeend', `<div class="hl">察看 · ${esc(h.label)}</div>`);
      hots.appendChild(d);
      const t = { id: h.id, kind: 'hot', x: Math.max(90, Math.min(W - 90, x + w / 2)), range: Math.max(95, w / 2 + 30), py: Math.max(165, y - 20),
        label: h.label, verb: '察看 · ', el: d };
      d.onclick = () => BZ.World.goTo(t);
      targets.push(t);
    });
    const present = L.npcs.filter(npcPresent);
    present.forEach((id, i) => {
      const n = D.NPCS[id];
      const x = L.npcMark ? MK[L.npcMark[id]] : (L.npcX ? L.npcX[i] : (present.length === 1 ? 1180 : [1180, 860][i])) + 150;
      targets.push({ id, kind: 'npc', x, figId: n.portrait, label: n.name + (S.bonus.talk > 0 ? '（不耗时）' : ''), verb: '交谈 · ',
        facing: x > W / 2 ? -1 : 1 });
    });
    (L.links || []).forEach(k => {
      const st = locStatus(k.to);
      targets.push({ id: 'go_' + k.to, kind: k.kind, x: MK[k.mark], to: k.to, toX: k.toX,
        label: k.label + (S.bonus.travel > 0 ? '（不耗时）' : ' · 一刻') + (STATUS_TXT[st] ? ` · ${STATUS_TXT[st]}` : ''), verb: '',
        tag: st === 'locked' ? null : { cls: st, text: st === 'new' ? '未至' : st === 'todo' ? '有线索' : '已查', name: D.LOCATIONS[k.to].name } });
    });
    if (L.back) {
      const back = L.back.side === 'L' ? 40 : W - 40;
      targets.push({ id: 'go_road', kind: 'exit', x: back, to: 'road', toX: roadMarks()[L.back.mark] + (L.back.mark === 'exitL' ? 140 : L.back.mark === 'exitR' ? -140 : 0),
        label: L.back.side === 'L' ? '← 回村里' : '回村里 →', verb: '' });
    }
    if (S.px == null || S.pxLoc !== S.loc) { S.px = spawnX(S.loc); S.pxLoc = S.loc; }
    BZ.World.enter({
      width: W, floorY: L.floorY || 800, x: S.px, facing: S.pface || 1, targets,
      canMove: canWalk,
      onMove: x => { S.px = x; checkQiyu(x); },
      onAct: t => {
        if (!canWalk()) return;
        if (t.to === 'mine' && !S.flags.knotsDone) { mineLocked(); return; }
        if (t.kind === 'hot') look(t.id);
        else if (t.kind === 'npc') talk(t.id);
        else goPlace(t.to, t.toX);
      },
    });
    if (!S.flags.walkTaught) {
      S.flags.walkTaught = 1;
      setTimeout(() => toast(document.body.classList.contains('touch')
        ? '点地面就走过去 · 点人或物，会走过去和它互动 · 走近后也可以点头顶的提示'
        : 'A / D 或 ← → 行走 · 按住 Shift 疾行 · 走近了按 E 互动（也可以直接点地面、点人和物）'), 900);
    }
    save();
  }

  // 祠堂的玉镯结扣没解开，铜矿口的路就是封着的
  async function mineLocked() {
    S.busy = true;
    await narrate('往铜矿口去的路口，横拉着一道结绳，绳上缠着玉镯形的结扣，是村里挂的镇物。');
    await say('', '村人说：结是在祠堂里打的，要解，也得去祠堂里解。', {});
    hideDialog();
    S.busy = false;
    renderLocation();
  }
  // 走进门、走出村道：进屋耗一刻，回村道不耗
  async function goPlace(to, toX) {
    if (S.busy) return;
    S.busy = true;
    if (to !== 'road') spend(1, 'travel');
    for (let k = 0; k < 3; k++) setTimeout(() => AU.clap(), k * 150);
    S.px = toX ?? spawnX(to); S.pxLoc = to;
    await fade(() => { S.loc = to; renderLocation(); });
    arrive(to);
  }

  /* ───────── 探索状态：没去过 / 还有线索 / 查完了，地图和村里的门上都标出来 ───────── */
  function locStatus(id) {
    if (id === 'mine' && !S.flags.knotsDone) return 'locked';
    if (!(S.visited || {})[id]) return 'new';
    const left = GOALS.some(g => g.loc === id && (!g.when || g.when()) && !g.done());
    return left ? 'todo' : 'done';
  }
  const STATUS_TXT = { new: '未至', todo: '尚有线索', done: '已查完', locked: '未开' };
  function markVisited(id) { S.visited = S.visited || {}; S.visited[id] = 1; }

  async function arrive(locId) {
    S.loc = locId;
    markVisited(locId);
    wander++;
    S.busy = true;
    renderLocation();
    const beat = await runPending(true);      // 进门：时辰到了的剧情在这里放，一次只放一段
    if (S.flags.over) return;
    if (S.loc === 'mine' && !S.flags.mineEvent) await mineEvent();
    await runPending();
    if (S.flags.over) return;
    const q = !beat && D.QIYU.find(q => qiyuOpen(q) && q.x == null && !q.mark);   // 一进门就撞上的奇遇（刚放过剧情就不叠）
    if (q) await runQiyu(q);
    await runPending();
    if (S.flags.over) return;
    S.busy = false;
    renderLocation();
  }

  /* ───────── 奇遇：特定时辰、特定地方才有；错过就没了 ───────── */
  const qiyuOpen = q => !S.flags['qy_' + q.id] && S.loc === q.loc && (S.retry || (S.keUsed >= q.from && S.keUsed < q.to));
  function qiyuX(q) {
    if (q.x != null) return q.x;
    const m = roadMarks()[q.mark];
    return Array.isArray(m) ? m[0] + m[2] / 2 : m;
  }
  // 走着走着撞上的
  async function checkQiyu(x) {
    if (!canWalk()) return;
    const q = D.QIYU.find(q => qiyuOpen(q) && (q.x != null || q.mark) && Math.abs(qiyuX(q) - x) < 200);
    if (!q) return;
    S.busy = true;
    await runQiyu(q);
    await runPending();
    if (S.flags.over) return;
    S.busy = false;
    renderLocation();
  }
  async function runQiyu(q) {
    S.flags['qy_' + q.id] = 1;
    S.qiyu = (S.qiyu || []).concat(q.id);
    S.log.push({ qiyu: q.name.replace(/\s/g, ''), at: timeLabel() });
    AU.gong(true);
    const b = document.createElement('div');
    b.className = 'qybanner';
    b.innerHTML = `<b>奇 遇</b><span>${esc(q.name)}</span>`;
    stage.appendChild(b);
    await wait(2300);
    b.remove();
    await QIYU_RUN[q.id]();
  }
  const QIYU_RUN = {
    qingji: () => pondEvent(true),
    rushui: async () => {
      $('#scene').classList.add('dim');
      await narrate('溪水里有东西在动。你屏住气，伏进芦苇丛里。');
      showArt(ASSET.creature('jiuweihu'));
      await narrate('一只雪白的狐狸，从对岸涉水而来。水不深，它走得极小心，尾巴尖还是浸湿了——它没有往南坡去，而是顺着溪水，往山下去了。');
      hideArt();
      if (!has('shiwei')) addCardAt('shiwei', 800, 420);
      await narrate('湿漉漉的爪印一路往山下延伸，一滴一滴，像是从那条[[湿尾]]上落下来的。');
      await baize('小狐汔济，濡其尾。——《易》里有这么一句。它夜夜涉水往山下去，是去做什么呢？');
      hideDialog(); $('#scene').classList.remove('dim');
    },
  };

  async function look(id) {
    S.busy = true;
    S.flags['seen_' + id] = 1;
    AU.clap();
    if (id === 'knots') await knotsPuzzle();
    else if (id === 'pond') await pondEvent();
    else if (id === 'rubbing' && mini('rub')) {
      if (has('renzhao')) await narrate(D.LOOKS.rubbing.text);
      else {
        await narrate('墙上钉着一张皮纸，早被烟熏得灰扑扑的，看上去什么也没有。你伸手去擦——');
        hideDialog();
        await BZ.Mini.rub({});
        addCardAt('renzhao', 800, 450);
        renderLocation(); S.busy = true;
        await narrate('五根指头，掌心宽厚，每根指尖带一道弯钩——不是兽掌，是[[人爪]]。');
      }
      hideDialog();
    } else if (id === 'jade' && mini('moonstone')) {
      hideDialog();
      const r = await BZ.Mini.moonstone({});
      addCardAt('yu', 800, 300);
      await narrate('月光下透亮温润——是[[玉]]。是山水从上头冲下来的。');
      if (r && r.copper) await narrate('还有那块结着铜绿的石头。这溪水，流经过[[铜]]。');
      hideDialog();
    } else if (id === 'stain' && (mini('jigsaw') || mini('soot'))) {
      await narrate('墙角散落着几块铜片，被炉烟熏得乌黑。擦开一看，每一块上都有纹路——像是一块铸了字的铜板，摔碎了。');
      hideDialog();
      if (mini('jigsaw')) await BZ.Mini.jigsaw({ firstTime: true, text: '铜穴有兽' });
      else await BZ.Mini.soot({ firstTime: true });
      addCardAt('tongxue', 800, 420);
      await narrate(mini('jigsaw') ? '铜板拼回来了，上面铸着四个小篆：铜穴有兽。这块铜，是从山下的洞里挖出来的——[[铜穴]]。' : '铜锈的脉络在板上隐隐连成一个古字——「穴」。这块铜，是从山下的洞里挖出来的：[[铜穴]]。');
      hideDialog();
    } else if (id === 'lamp') await lampSearch();
    else {
      const L = D.LOOKS[id];
      await narrate(L.text);
      hideDialog();
    }
    await runPending();
    if (S.flags.over) return;
    S.busy = false;
    renderLocation();
  }

  /* ───────── 指路：玩家打转时，用箭头指出下一步该去哪儿、找谁 ─────────
   * 按剧情顺序排的必经步骤；第一个还没做完（且眼下能做）的就是"下一步"。
   * 进门、出门三次都没有新进展，或者 35 秒没有新进展，箭头就出来；做完这一步，箭头换到下一步。 */
  const GOALS = [
    { act: 1, key: 'douzi', loc: 'road', tid: 'douzi', text: '和豆子说说话', done: () => has('dong') && has('jiejie') },
    { act: 1, key: 'rub', loc: 'hunter', tid: 'rubbing', text: '擦一擦墙上的拓片', done: () => has('renzhao') },
    { act: 1, key: 'weave', loc: 'weave', tid: () => S.flags.lamp_weave ? (has('baimao') ? 'shoe' : 'hair') : 'lamp', text: '提灯照一照屋里', done: () => has('baimao') && has('xiaoxie') },
    { act: 1, key: 'aheng', loc: 'stream', tid: 'aheng', text: '问问阿蘅那天夜里看见了什么', done: () => has('yinghai') },
    { act: 1, key: 'jade', loc: 'stream', tid: 'jade', text: '捞起水里的石头看看', done: () => has('yu') },
    { act: 1, key: 'knots', loc: 'shrine', tid: 'knots', text: '解开梁上的结绳', done: () => S.flags.knotsDone },
    { act: 1, key: 'stain', loc: 'smithy', tid: 'stain', text: '拼起墙角的碎铜片', done: () => has('tongxue') },
    { act: 1, key: 'ingot', loc: 'smithy', tid: 'ingot', text: '看看地上的铜块', done: () => has('tong') },
    { act: 2, key: 'mine', loc: 'mine', tid: null, text: '下铜矿看看', done: () => S.flags.mineEvent },
    { act: 2, key: 'ts', loc: 'smithy', tid: 'tongsheng', text: '找回来的铜生说说话，递他一碗水', when: () => S.flags.tsBack, done: () => has('yexia') && has('naisheng') },
    { act: 2, key: 'laoye', loc: 'smithy', tid: 'laoye', text: '问问老冶，儿子回来以后怎么样', when: () => S.flags.tsBack, done: () => has('banwan') },
    { act: 2, key: 'douzi2', loc: 'road', tid: 'douzi', text: '豆子好像有话想说', when: () => S.flags.tsBack, done: () => has('buzha') },
    { act: 3, key: 'page', ui: 'book', text: '把亲眼所见填进书页', done: () => countCorrect() >= D.PAGE.needForName },
  ];
  // 先指这一幕的事，再补前面落下的，最后才往后指
  const nextGoal = () => {
    const a = actNo(), open = GOALS.filter(g => (!g.when || g.when()) && !g.done());
    return open.find(g => g.act === a) || open.find(g => g.act < a) || open[0] || null;
  };
  let goalKey = null, stuckAt = Date.now(), wander = 0;
  function progress() { stuckAt = Date.now(); wander = 0; }
  function clearGuide() {
    BZ.World.unguide();
    const u = $('#uiguide'); if (u) u.remove();
  }
  function applyGuide(g) {
    if (g.ui) {
      BZ.World.unguide();
      if (!$('#uiguide')) {
        const r = stageRect($('#btn-book'));
        stage.insertAdjacentHTML('beforeend', `<div id="uiguide" style="left:${r.x + r.w / 2}px;top:${r.y + r.h + 14}px"><i></i><span>${esc(g.text)}</span></div>`);
      }
      return;
    }
    const u = $('#uiguide'); if (u) u.remove();
    let tid, text = g.text;
    if (g.loc === S.loc) tid = typeof g.tid === 'function' ? g.tid() : g.tid;
    else if (S.loc === 'road') { tid = 'go_' + g.loc; text = `去${D.LOCATIONS[g.loc].name}：${g.text}`; }
    else { tid = 'go_road'; text = `回村里，去${D.LOCATIONS[g.loc].name}`; }
    if (tid) BZ.World.guide(tid, text);
  }
  setInterval(() => {
    if (!S || S.flags.finale || S.flags.over || !BZ.World.active || !canWalk()) return;
    if (S.retry) { retryGuide(); return; }
    const g = nextGoal();
    const key = g ? g.key : null;
    if (key !== goalKey) { goalKey = key; progress(); clearGuide(); }
    if (!g || !document.body.classList.contains('hint')) return;
    // 刚开局，先给第一步指一下路；之后只在打转时指
    if (key === 'douzi' && !S.flags.guided0) { S.flags.guided0 = 1; stuckAt = 0; }
    if (Date.now() - stuckAt > 35000 || wander >= 3) applyGuide(g);
  }, 1000);

  /* ───────── 地图 ───────── */
  function openMap() {
    if (S.busy) { toast('此刻走不开'); return; }
    const ids = Object.keys(D.LOCATIONS), seen = ids.filter(id => (S.visited || {})[id]).length;
    const el = openLayer(`<div class="mapwrap"><img alt=""><div class="maptitle">往何处去？一步赶到，耗一刻（自己走过去更省）</div>
      <div class="maplegend"><b>已探 ${seen} / ${ids.length}</b><span class="lg new"><i></i>未至</span><span class="lg todo"><i></i>尚有线索</span><span class="lg done"><i></i>已查完</span></div></div><button class="close-x" style="right:30px;top:100px">×</button>`, 'modal');
    setImg(el.querySelector('img'), ASSET.scene(BZ.ART ? 'map' : 'village'));
    const wrap = el.querySelector('.mapwrap');
    Object.entries(D.LOCATIONS).forEach(([id, L]) => {
      const p = document.createElement('div');
      const st = locStatus(id);
      p.className = 'pin st-' + st + (id === S.loc ? ' here' : '');
      p.style.left = L.pin[0] + 'px'; p.style.top = L.pin[1] + 'px';
      const cost = id === S.loc ? '此处' : (S.bonus.travel > 0 ? '不耗时' : '一刻');
      const badge = st === 'new' ? '<em class="pb new">未至</em>' : st === 'todo' ? '<em class="pb todo">！</em>' : st === 'done' ? '<em class="pb done">查</em>' : '';
      p.innerHTML = `<div class="pl">${L.name}${badge}</div><span class="cost">${STATUS_TXT[st] && id !== S.loc ? STATUS_TXT[st] + ' · ' : ''}${cost}</span><div class="dot"></div>`;
      p.onclick = async () => {
        if (id === S.loc) { el.remove(); return; }
        if (id === 'mine' && !S.flags.knotsDone) { el.remove(); mineLocked(); return; }
        // 墨点脚印从此处走到目的地
        const from = D.LOCATIONS[S.loc] ? D.LOCATIONS[S.loc].pin : L.pin;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'mappath'); svg.setAttribute('viewBox', '0 0 1600 900');
        const mx = (from[0] + L.pin[0]) / 2, my = Math.min(from[1], L.pin[1]) - 60;
        const d = `M${from[0]} ${from[1]} Q${mx} ${my} ${L.pin[0]} ${L.pin[1]}`;
        svg.innerHTML = `<defs><mask id="mpm"><path class="rev" d="${d}" pathLength="100"/></mask></defs><path class="dots" d="${d}" mask="url(#mpm)"/>`;
        wrap.appendChild(svg);
        p.classList.add('going');
        for (let k = 0; k < 4; k++) setTimeout(() => AU.clap(), k * 160);
        await wait(750);
        el.remove();
        spend(1, 'travel');
        S.px = spawnX(id); S.pxLoc = id;
        await fade(() => { S.loc = id; renderLocation(); });
        arrive(id);
      };
      wrap.appendChild(p);
    });
    el.querySelector('.close-x').onclick = () => el.remove();
  }

  /* ───────── 对谈 ───────── */
  function autoWordsFor(npc, level) {
    return [].concat(...npc.facts.filter(f => f.lv <= level).map(f => f.words));
  }
  // topic.when：zi = 铜生回来以后才有，pre = 回来以前才有，chou = 石伯出事以后才有
  const topicOpen = t => !t.when || (t.when === 'zi' ? !!S.flags.tsBack : t.when === 'pre' ? !S.flags.tsBack : t.when === 'chou' ? !!S.flags.shiboGone : true);
  function matchTopic(npc, q) {
    return npc.topics.filter(topicOpen).find(t => t.kw.some(k => q.includes(k)));
  }
  const topicKey = (t, lv) => t.q + '#' + (t.lv1 && lv >= 1 ? 1 : 0);
  const requiredWords = t => (t.match(/\[\[(.+?)\]\]/g) || []).map(m => m.slice(2, -2));

  /* 溪边：阿蘅托你拼好被神逸水冲散的竹简残片，拼好了她才肯说 */
  async function ahengTask() {
    S.busy = true;
    $('#npcs').innerHTML = '';
    const ap = { p: 'aheng', side: 'right', role: '采药女' };
    await say('阿蘅', '你……你是那个小官？我、我在溪里捞到好些竹片，上头刻着字，被水泡断了。', ap);
    await say('阿蘅', '老人说，是上游漂下来的怪东西，碰了要遭殃。可我不敢扔……你识字，能帮我拼起来吗？', ap);
    await inner('（竹片上的墨迹，和《山海辨妖录》被神逸水洗掉的字，一模一样。）');
    hideDialog();
    const i = await choice('帮阿蘅拼竹简？', [{ t: '「拿来，我看看。」', s: '耗一刻' }, { t: '「等会儿再说。」' }]);
    if (i !== 0) {
      await say('阿蘅', '……那、那我先收着。', ap);
      hideDialog(); hidePortraits(); S.busy = false; renderLocation(); return;
    }
    spend(1, 'act');
    hidePortraits();
    const r = await BZ.Mini.idiom({ firstTime: true });
    S.flags.idiomDone = 1;
    S.log.push({ task: '残简连句', at: timeLabel(), mistakes: r && r.mistakes });
    AU.gong(false);
    await say('阿蘅', '拼、拼好了！原来是你那本书上冲下来的……那你一定不是坏人。', Object.assign({ emo: 'warm' }, ap));
    await say('阿蘅', '那天夜里的事，我……我都告诉你。', ap);
    hideDialog(); hidePortraits();
    S.busy = false;
    talk('aheng', true);
  }

  function talk(id, free) {
    if (id === 'aheng' && !S.flags.idiomDone && mini('idiom')) return ahengTask();
    const npc = D.NPCS[id], st = npcState(id);
    if (npc.maxSessions && st.sessions >= npc.maxSessions) { toast(`${npc.name}不肯再说了`); return; }
    S.busy = true;
    if (!free) spend(1, 'talk');
    st.sessions++;
    st.turns = npc.maxTurns;
    if (id === 'laoye' && S.flags.mouth && st.level < 1) st.level = 1;
    $('#npcs').innerHTML = '';
    $('#scene').classList.add('dim');
    setPortrait(npc.portrait, 'left');

    const el = openLayer(`<div class="talk">
      <header><b>${npc.name}</b><span>${npc.role}</span><span class="turns"></span></header>
      <div class="log"></div>
      <div class="chips"></div>
      <div class="inputrow"><input type="text" maxlength="60"><button class="btn ask">问</button>${npc.testimony ? '<button class="btn red crossbtn">对质</button>' : ''}<button class="btn bye">告辞</button></div>
      <div class="traylabel">字卡匣 · 拖一张给${npc.name}看</div>
      <div class="tray talktray"></div>
    </div><div class="npcdrop"><span>把字卡拖到这里，出示给${npc.name}</span></div>`, 'talkwrap');
    el.style.position = 'absolute'; el.style.inset = '0';
    const log = el.querySelector('.log'), input = el.querySelector('input');
    if (!AI.ready()) input.placeholder = '（接入 AI 后可自由提问；现在会按关键词匹配）';

    const addQ = t => { log.insertAdjacentHTML('beforeend', `<div class="q">${esc(t)}</div>`); log.scrollTop = 1e6; };
    const addSys = t => { log.insertAdjacentHTML('beforeend', `<div class="a sys">${esc(t)}</div>`); log.scrollTop = 1e6; };
    const addA = (t, src) => {
      if (src !== 'AI') BZ.Voice.play(id, t);
      const d = document.createElement('div');
      d.className = 'a';
      const body = document.createElement('span');
      makeSpans(body, t, autoWordsFor(npc, st.level), true).forEach(s => s.classList.add('v'));
      d.appendChild(body);
      d.insertAdjacentHTML('beforeend', `<span class="src">${src === 'AI' ? '· AI' : ''}</span>`);
      log.appendChild(d);
      log.scrollTop = 1e6;
    };
    const turnsEl = el.querySelector('.turns');
    const refresh = () => {
      turnsEl.textContent = st.turns > 0 ? `还可问 ${st.turns} 句` : '话已说尽';
      const chips = el.querySelector('.chips');
      chips.innerHTML = '';
      if (st.turns <= 0) return;
      npc.topics.forEach(t => {
        const key = topicKey(t, st.level);
        if (st.asked.includes(key) || !topicOpen(t)) return;
        const b = document.createElement('button');
        const again = t.lv1 && st.level >= 1 && st.asked.includes(t.q + '#0');
        b.textContent = (again ? '再问：' : '') + t.q;
        if (again) b.className = 'new';
        b.onclick = () => ask(t.q, t);
        chips.appendChild(b);
      });
    };

    let waiting = false;
    async function ask(q, topic) {
      if (waiting || st.turns <= 0 || !q.trim()) return;
      waiting = true;
      st.turns--;
      addQ(q);
      const t = topic || matchTopic(npc, q);
      if (t) st.asked.push(topicKey(t, st.level));
      const offline = t ? ((st.level >= 1 && t.lv1) ? t.lv1 : t.a) : npc.idle;
      let reply = null, emo = t ? t.emo : 'calm', src = '剧本';
      st.history.push({ role: 'user', text: q });
      if (AI.ready()) {
        const w = document.createElement('div'); w.className = 'wait'; w.textContent = `${npc.name}想了想……`; log.appendChild(w); log.scrollTop = 1e6;
        try {
          const out = await AI.npcReply(npc, st.level, st.history, st.shown.map(c => D.CARDS[c].word));
          // 推荐问题必须带出对应的线索词，否则退回剧本台词，保证谜题可解
          if (topic && !requiredWords(offline).every(x => out.reply.includes(x))) throw new Error('缺少线索词');
          reply = out.reply; emo = out.emotion; src = 'AI';
        } catch (e) { console.warn('[AI 对话回退剧本]', e.message); }
        w.remove();
      }
      if (!reply) reply = offline;
      st.history.push({ role: 'assistant', text: stripMarks(reply) });
      addA(reply, src);
      setEmo(emo);
      if (t && t.tell && !(st.level >= 1 && t.lv1)) { refresh(); await tellWindow(t.tell); }
      if (st.turns <= 0) finishTalk();
      refresh();
      waiting = false;
    }

    // 察言观色：说到心虚处神色一闪——趁那一下点他的眼睛，就能看破
    function tellWindow(tell) {
      st.tells = st.tells || [];
      if (st.tells.includes(tell.text)) return Promise.resolve();
      const first = !S.flags.tellTaught;
      return new Promise(res => {
        const m = document.createElement('div');
        m.className = 'tellmark';
        m.innerHTML = '<i></i><b>神色有异</b>';
        el.appendChild(m);
        const pt = $('.portrait.on');
        if (pt) { pt.classList.remove('tell'); void pt.offsetWidth; pt.classList.add('tell'); }
        AU.clap();
        if (first) toast('说到心虚处，神色会一闪——趁这几秒，点他的眼睛');
        let done = false;
        const end = hit => {
          if (done) return;
          done = true;
          m.classList.add(hit ? 'hit' : 'gone');
          if (hit) m.querySelector('b').textContent = '看 破';
          setTimeout(() => m.remove(), 800);
          if (pt) pt.classList.remove('tell');
          if (hit) {
            S.flags.tellTaught = 1;
            st.tells.push(tell.text);
            AU.brush();
            const d = document.createElement('div');
            d.className = 'a tellnote';
            d.innerHTML = '<em>看破</em>';
            const body = document.createElement('span');
            makeSpans(body, tell.text, []).forEach(x => x.classList.add('v'));
            d.appendChild(body);
            log.appendChild(d); log.scrollTop = 1e6;
            if (tell.lie != null) {
              st.sus = st.sus || [];
              if (!st.sus.includes(tell.lie)) st.sus.push(tell.lie);
              const cb = el.querySelector('.crossbtn');
              if (cb) cb.classList.add('glow');
            }
          } else addSys(`（${npc.name}神色一闪，又恢复如常。你好像错过了什么。）`);
          res();
        };
        m.onclick = e => { e.stopPropagation(); end(true); };
        setTimeout(() => end(false), first ? 10000 : 7000);
      });
    }

    function finishTalk() {
      addSys(`（${npc.name}不再多说了。）`);
      input.disabled = true;
      el.querySelector('.ask').disabled = true;
    }

    async function present(card) {
      if (waiting || !card) return;
      waiting = true;
      const word = D.CARDS[card].word;
      addQ(`（出示字卡「${word}」）`);
      if (st.shown.includes(card)) meme('huoxing', `「${word}」，${npc.name}早就看过了。`);
      if (card === 'meinv') meme('ningmeng', '"长得好看"，算不得罪证。');
      if (!st.shown.includes(card)) st.shown.push(card);
      const r = npc.present[card];
      let unlocked = false;
      if (r && r.unlock && st.level < r.unlock) { st.level = r.unlock; unlocked = true; }
      let reply = r ? r.a : npc.idle, emo = r ? r.emo : 'calm', src = '剧本';
      st.history.push({ role: 'user', text: `（阿契拿出「${word}」给你看。）` });
      if (AI.ready()) {
        const w = document.createElement('div'); w.className = 'wait'; w.textContent = `${npc.name}盯着看了一会儿……`; log.appendChild(w);
        try {
          const out = await AI.npcReply(npc, st.level, st.history, st.shown.map(c => D.CARDS[c].word));
          reply = out.reply; emo = out.emotion; src = 'AI';
        } catch (e) { console.warn('[AI 出示回退剧本]', e.message); }
        w.remove();
      }
      st.history.push({ role: 'assistant', text: stripMarks(reply) });
      addA(reply, src);
      setEmo(emo);
      if (unlocked) { toast(`${npc.name}的口风松动了`); AU.gong(false); }
      else if (r && r.tell) await tellWindow(r.tell);
      refresh(); tray();
      waiting = false;
    }

    el.querySelector('.ask').onclick = () => { ask(input.value); input.value = ''; };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { ask(input.value); input.value = ''; } });
    const tray = () => cardTray(el.querySelector('.talktray'), {
      used: c => st.shown.includes(c),
      targets: () => [{ el: el.querySelector('.npcdrop'), drop: present }, { el: log, drop: present }],
      onClick: present,
    });
    tray();
    const cb = el.querySelector('.crossbtn');
    if (cb) {
      const allBroken = () => ((S.cxBroken || {})[id] || []).length >= npc.testimony.length;
      if (!allBroken() && S.cards.length) cb.classList.add('glow');
      cb.onclick = async () => {
        if (waiting) return;
        if (allBroken()) { toast(`${npc.name}的证言都已经戳破了`); return; }
        el.style.display = 'none';
        await crossExam(id);
        el.style.display = '';
        setPortrait(npc.portrait, 'left');
        if (allBroken()) cb.classList.remove('glow');
        if (st.level >= 1) addSys(`（${npc.name}松口了。可以再问问知道的事。）`);
        if (st.patienceOut) { addSys(`（${npc.name}不肯再跟你对质了。）`); }
        refresh(); tray();
      };
    }

    // 开场白
    if (st.history.length) addSys(`（你又来找${npc.name}。）`);
    addA(st.sessions === 1 ? greet(id) : npc.idle, '剧本');
    refresh();
    if (st.turns <= 0) finishTalk();

    el.querySelector('.bye').onclick = async () => {
      if (waiting) return;
      el.remove();
      BZ.Voice.stop();
      hidePortraits();
      $('#scene').classList.remove('dim');
      await runPending();
      if (S.flags.over) return;
      S.busy = false;
      renderLocation();
    };
  }

  /* ───────── 对质：逐句证言，拖字卡戳破谎话 ───────── */
  function crossExam(id) {
    const npc = D.NPCS[id], st = npcState(id), T = npc.testimony;
    if (st.crossSession === st.sessions) { toast(`${npc.name}不肯再跟你对质了`); return Promise.resolve(); }
    st.patience = npc.patience || 3;
    S.cxBroken = S.cxBroken || {};
    const broken = S.cxBroken[id] = S.cxBroken[id] || [];
    return new Promise(res => {
      setPortrait(npc.portrait, 'left', 'evasive');
      const el = openLayer(`<div class="cross">
        <div class="cx-head"><b>对 质</b><span>${npc.name}的证言里有假话。戳破一句，就逼出一句实话——天亮公审时，那条指控也就不攻自破</span><span class="pat"></span></div>
        <div class="cx-dots"></div>
        <div class="cx-stmt"><div class="idx"></div><div class="txt"></div><div class="mark"></div></div>
        <div class="cx-nav"><button class="btn prev">‹ 上一句</button><button class="btn press">追问这一句</button><button class="btn next">下一句 ›</button><button class="btn cx-end">罢了</button></div>
        <div class="cx-reply"></div>
        <div class="traylabel">先「追问」听他多说几句——同一句追问三次，阿契会直接点出该用哪张字卡（金边那张）</div>
        <div class="tray cxtray"></div>
      </div>`, 'crosswrap');
      el.style.position = 'absolute'; el.style.inset = '0';
      let i = broken.length < T.length ? T.findIndex((_, k) => !broken.includes(k)) : 0, busy = false;
      const stmt = el.querySelector('.cx-stmt'), reply = el.querySelector('.cx-reply');
      const pressed = new Set();
      const pressN = {}, missed = {};     // 每句追问了几次 / 这句已经拖错过一次没
      const contraHeld = k => T[k].contra.filter(has);
      // 追问同一句，提示一层一层给：有没有 → 是在哪儿拿到的 → 直接把那张字卡标出来
      function hintCard(k) {
        const c = contraHeld(k)[0];
        if (!c || (pressN[k] || 0) < 3) { el.querySelectorAll('.cxtray .trayslip.aim').forEach(x => x.classList.remove('aim')); return; }
        el.querySelectorAll('.cxtray .trayslip').forEach(x => x.classList.toggle('aim', x.dataset.card === c));
      }
      const showReply = (t, cls, think) => {
        BZ.Voice.play(id, t.replace(/^（你出示「[^」]*」）/, ''));
        if (think) BZ.Voice.play('aqi', think, { queue: true });
        reply.className = 'cx-reply on ' + (cls || '');
        const sp = document.createElement('span');
        makeSpans(sp, t, autoWordsFor(npc, st.level), true).forEach(x => x.classList.add('v'));
        reply.innerHTML = ''; reply.appendChild(sp);
        if (think) reply.insertAdjacentHTML('beforeend', `<div class="cx-think">${esc(think)}</div>`);
      };
      // 追问之后阿契心里的一句：手里有能戳破它的字卡，就点出是哪件事；没有，就说先去找
      function thought(k) {
        const held = contraHeld(k);
        if (!held.length) return '（这句话不对劲，可我手里还没有能戳破它的东西。先去别处找找。）';
        const n = pressN[k] || 0;
        if (n <= 1) return T[k].think || '（这句话，和我亲眼见过的东西对不上。）';
        const C = D.CARDS[held[0]];
        if (n === 2) return `（对不上的那件事，是我在「${typeof C.from === 'string' ? C.from : '别处'}」见到的。）`;
        return `（是「${C.word}」。把它拿给他看。）`;
      }
      const draw = () => {
        el.querySelector('.pat').innerHTML = '耐心 ' + Array.from({ length: npc.patience || 3 }, (_, k) => `<i class="${k < st.patience ? '' : 'out'}"></i>`).join('');
        el.querySelector('.cx-dots').innerHTML = T.map((_, k) => `<i class="${broken.includes(k) ? 'br' : ''} ${k === i ? 'cur' : ''}">${k + 1}</i>`).join('') + `<span>已戳破 ${broken.length} / ${T.length}</span>`;
        el.querySelector('.idx').textContent = `证言 ${i + 1} / ${T.length}`;
        const txt = el.querySelector('.txt');
        txt.textContent = '「' + T[i].text + '」';
        txt.classList.remove('in'); void txt.offsetWidth; txt.classList.add('in');
        if (!broken.includes(i)) BZ.Voice.play(id, T[i].text);
        const isBroken = broken.includes(i);
        stmt.classList.toggle('broken', isBroken);
        el.querySelector('.mark').textContent = isBroken ? '已戳破' : (pressed.has(i) && contraHeld(i).length) ? '可戳破' : pressed.has(i) ? '已追问' : '';
        el.querySelector('.mark').className = 'mark' + (!isBroken && pressed.has(i) && contraHeld(i).length ? ' can' : '');
        stmt.classList.toggle('sus', !isBroken && (st.sus || []).includes(i));
        el.querySelector('.press').disabled = isBroken;
        if (isBroken) showReply(T[i].broke, 'broke');
      };
      const finish = () => { BZ.Voice.stop(); el.remove(); res(); };
      const go = d => { if (busy) return; i = (i + d + T.length) % T.length; AU.clap(); reply.className = 'cx-reply'; draw(); };
      el.querySelector('.prev').onclick = () => go(-1);
      el.querySelector('.next').onclick = () => go(1);
      el.querySelector('.press').onclick = () => {
        if (busy || broken.includes(i)) return;
        AU.clap(); pressed.add(i); pressN[i] = (pressN[i] || 0) + 1; setEmo('evasive');
        draw(); showReply(T[i].press, '', thought(i));
        hintCard(i);
        if ((pressN[i] || 0) === 2 && contraHeld(i).length) toast('再追问一次，阿契就能想起是哪一张字卡');
      };
      el.querySelector('.cx-end').onclick = () => { if (!busy) finish(); };
      async function presentAt(card) {
        if (busy) return;
        if (broken.includes(i)) { toast('这一句已经戳破了，换一句看看'); return; }
        busy = true;
        const word = D.CARDS[card].word;
        if (T[i].contra.includes(card)) {
          // 破绽
          AU.gong(true); shake(); setEmo('afraid');
          stage.insertAdjacentHTML('beforeend', '<div class="pozhan"><b>破</b><span>绽</span></div>');
          setTimeout(() => { const p = $('.pozhan'); if (p) p.remove(); }, 1800);
          broken.push(i);
          st.level = Math.max(st.level, 1);
          if (!st.shown.includes(card)) st.shown.push(card);
          await wait(400);
          draw();
          await wait(1200);
          const left = T.length - broken.length;
          if (left) reply.insertAdjacentHTML('beforeend', `<div class="cx-think">（还有 ${left} 句没戳破。换一句看看，或者先罢了，等找到别的证据再来。）</div>`);
          else {
            reply.insertAdjacentHTML('beforeend', `<div class="cx-think">（${npc.name}的证言，全都戳破了。）</div>`);
            el.querySelector('.cx-nav').innerHTML = '<button class="btn red cx-done">记下了</button>';
            el.querySelector('.cx-done').onclick = finish;
          }
          busy = false;
          return;
        }
        // 出示不对：每一句头一回拖错不扣耐心，只提醒；再错才扣
        const freebie = !missed[i];
        missed[i] = 1;
        if (!freebie) st.patience--;
        AU.drip(); setEmo('angry');
        stmt.classList.remove('wrong'); void stmt.offsetWidth; stmt.classList.add('wrong');
        const r = npc.present[card];
        draw();
        const tip = contraHeld(i).length ? '（不是这张。再「追问」这一句，我就能想起是哪一张。）' : '（不是这张。这句话我手里还没有能戳破它的东西。）';
        showReply(`（你出示「${word}」）` + (r && !r.unlock ? r.a : '这跟我说的有什么关系？'), 'wrong', tip + (freebie ? '　——这次不算。' : ''));
        hintCard(i);
        if (st.patience <= 0) {
          st.crossSession = st.sessions;
          st.patienceOut = true;
          meme('gangjing', `${npc.name}梗着脖子，越说越来劲。`);
          await wait(1400);
          showReply(`${npc.name}一甩手：「够了！你要问就问，别拿这些来唬我。」`, 'wrong', '（耐心耗尽了。下次再来找他，就能重新对质。）');
          await wait(1800);
          busy = false;
          return finish();
        }
        busy = false;
      }
      if (!S.flags.cxTaught) {
        S.flags.cxTaught = 1;
        const g = document.createElement('div');
        g.className = 'cx-guide';
        g.innerHTML = `<b>对质 · 怎么做</b>
          <p><i>一</i>用「‹ 上一句 / 下一句 ›」把${npc.name}的证言逐句看一遍。</p>
          <p><i>二</i>哪句听着不对，就按「追问这一句」——他会多说几句，阿契心里也会想：<b>手里有没有能戳破它的东西</b>。</p>
          <p><i>三</i>认准了，从下面的字卡匣里，把那张字卡<b>拖到这句证言上</b>。每一句都能戳破，戳破一句，逼出一句实话。</p>
          <p class="dim">同一句<b>多追问几次</b>，阿契会一层层想起来：先是"对不上"，再是"在哪儿见过"，最后直接点出是哪一张字卡。</p>
          <p class="dim">每一句<b>头一回拖错不算</b>；再拖错，他的耐心才会少一点。耐心耗尽，这次就不跟你对质了。标着「疑」的，是你看破过的那句。</p>
          <button class="btn red">晓得了</button>`;
        el.appendChild(g);
        g.querySelector('button').onclick = () => g.remove();
      }
      cardTray(el.querySelector('.cxtray'), {
        targets: () => [{ el: stmt, drop: presentAt }],
        tapSelect: true,
      });
      draw();
    });
  }

  function greet(id) {
    return {
      laosang: '又是你。有什么快问，天亮之前我还得挨家挨户去叫人。',
      douzi: '你就是那个史官吗？你的笔好白呀。',
      shibo: '史官？哼，写字能抓狐狸？',
      aheng: '你……你是来查那件事的吗？',
      suiniang: '小史官，深夜上坡，是来看我，还是来写我？',
      laoye: S.flags.tsBack ? '史官大人！我儿子回来了！老天开眼！' : '史官大人？铜……要铜吗？我这儿有的是好铜。',
      tongsheng: '（他咧嘴一笑，两只手夹在胳肢窝底下。）史官大人，你也是来抓那个女人的？',
    }[id];
  }

  function pickCard(title, list, current, extra) {
    return new Promise(res => {
      const used = Object.values(S.page);
      const el = openLayer(`<div class="paper picker"><button class="close-x">×</button><h3>${esc(title)}</h3><div class="slips"></div></div>`);
      const box = el.querySelector('.slips');
      if (!list.length) box.innerHTML = '<div class="slip none">书里还没有字卡。用笔圈下对话中要紧的字。</div>';
      list.forEach(c => {
        const word = extra && extra.label ? extra.label(c) : (D.CARDS[c] ? D.CARDS[c].word : c);
        const b = document.createElement('div');
        b.className = 'slip' + (extra && extra.markUsed && used.includes(c) && c !== current ? ' used' : '');
        b.textContent = word;
        b.title = D.CARDS[c] ? D.CARDS[c].desc : '';
        b.onclick = () => { el.remove(); res(c); };
        box.appendChild(b);
      });
      if (extra && extra.clear) {
        const b = document.createElement('div');
        b.className = 'slip none'; b.textContent = '清空此格';
        b.onclick = () => { el.remove(); res('__clear'); };
        box.appendChild(b);
      }
      el.querySelector('.close-x').onclick = () => { el.remove(); res(null); };
    });
  }

  /* ───────── 书：《山海辨妖录》 ───────── */
  function loadCodex() { try { return JSON.parse(localStorage.getItem('baize_codex') || '{}'); } catch (e) { return {}; } }
  function saveCodex(key, entry) { const c = loadCodex(); c[key] = entry; localStorage.setItem('baize_codex', JSON.stringify(c)); }
  function codexCount() {
    const c = loadCodex();
    const base = new Set(Object.keys(c).map(k => k.split('_')[0]));
    return base.size;
  }

  function openBook(tab, opts) {
    opts = opts || {};
    return new Promise(res => {
      const el = openLayer(`<div class="paper book"><button class="close-x">×</button>
        <div class="tabs"><button data-t="page">本卷</button><button data-t="scrolls">残卷</button><button data-t="cards">已收集</button><button data-t="truth">真相</button><button data-t="codex">图鉴</button><button data-t="yishou">逸兽</button></div>
        <div class="body"></div></div>`);
      const body = el.querySelector('.body');
      const show = t => {
        el.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
        ({ page: renderPage, scrolls: renderScrolls, cards: renderCollected, truth: renderTruth, codex: renderCodexList, yishou: renderYishou })[t](body, opts, done);
      };
      const done = val => { el.remove(); res(val); };
      el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => show(b.dataset.t));
      el.querySelector('.close-x').onclick = () => done(null);
      if (opts.finale) el.querySelector('.close-x').style.display = 'none';
      show(tab || 'page');
    });
  }

  // 书页左侧的"墨影"：每格对应精怪身上的一处，墨干定稿时那一处显形
  const PARTS = {
    up:     [{ cls: 'mt' }],
    down:   [{ cls: 'mt' }],
    shape1: [{ clip: 'inset(51% 24% 0 24%)' }, { clip: 'inset(2% 67% 70% 7%)' }, { clip: 'inset(2% 7% 70% 67%)' }],
    shape2: [{ clip: 'ellipse(19% 23% at 50% 30%)' }],
    eyes:   [{ clip: 'ellipse(9% 6.5% at 31% 61%)' }, { clip: 'ellipse(9% 6.5% at 69% 61%)' }],
    claw:   [{ clip: 'inset(25% 74% 46% 2%)' }, { clip: 'inset(25% 2% 46% 74%)' }],
  };
  function moyingHTML() {
    const st = k => isLocked(k) ? 'dry' : (S.page[k] ? 'wet' : '');
    const src = ASSET.creature('paoxiao');
    let h = `<svg class="mountain" viewBox="0 0 500 500">
      <path d="M0 470 L90 300 L150 340 L250 90 L340 280 L400 230 L500 470 Z" fill="rgba(26,20,20,.16)"/>
      <g class="mt-yu ${st('up')}"><path d="M232 128 L250 90 L268 128 Z" fill="#cfe3d6"/>
        <circle cx="244" cy="118" r="5" fill="#eaf5ee"/><circle cx="262" cy="134" r="4" fill="#eaf5ee"/><circle cx="226" cy="146" r="3" fill="#eaf5ee"/>
        <text x="282" y="112" font-size="26" fill="#2f6f7e" font-family="Kaiti SC,STKaiti,serif">玉</text></g>
      <g class="mt-tong ${st('down')}"><path d="M40 455 Q120 420 170 446 T300 430 T460 452" stroke="#5fa08a" stroke-width="7" fill="none" stroke-linecap="round"/>
        <path d="M110 470 Q170 440 230 462" stroke="#c9a45c" stroke-width="5" fill="none" stroke-linecap="round"/>
        <text x="380" y="420" font-size="26" fill="#5fa08a" font-family="Kaiti SC,STKaiti,serif">铜</text></g>
    </svg><img class="sil" src="${src}" alt="">`;
    Object.entries((BZ.ART && BZ.ART.parts) || PARTS).forEach(([k, list]) => list.forEach(pt => {
      if (pt.clip) h += `<img class="part ${st(k)}" data-k="${k}" style="clip-path:${pt.clip};-webkit-clip-path:${pt.clip}" src="${src}" alt="">`;
    }));
    return h;
  }

  function placeCard(slot, pick) {
    const before = countCorrect();
    if (pick === '__clear') delete S.page[slot];
    else {
      SLOTS.forEach(k => { if (S.page[k] === pick) delete S.page[k]; });
      S.page[slot] = pick;
    }
    AU.brush();
    const now = countCorrect();
    if (now >= 3 && before < 3) { AU.drip(); setTimeout(() => AU.gong(false), 300); toast('墨迹干透了——这几个字，对了'); return 'lock'; }
    if (now > before && now >= 3) { AU.drip(); toast('又一个字，墨干了'); return 'lock'; }
    return '';
  }

  function renderPage(body, opts, done) {
    const P = D.PAGE;
    const correct = countCorrect();
    body.innerHTML = `<div class="page2">
      <div class="vwrap"><div class="vtitle">本卷 · ${P.title}</div><div class="vcols"></div></div>
      <div class="moying">${moyingHTML()}</div>
      <div class="side"></div></div>
      <div class="tray pagetray"></div>`;
    const cols = body.querySelector('.vcols');
    let vt = null;
    const newCol = () => { vt = document.createElement('div'); vt.className = 'vtext'; cols.appendChild(vt); };
    newCol();
    const slotEls = [];
    P.parts.forEach(p => {
      if (p === '|') { newCol(); return; }
      if (typeof p === 'string') { vt.appendChild(document.createTextNode(p)); return; }
      const s = document.createElement('span');
      const c = S.page[p.slot];
      s.className = 'slot' + (c ? '' : ' empty') + (isLocked(p.slot) ? ' locked' : '');
      s.textContent = c ? D.CARDS[c].word : '空';
      s.dataset.slot = p.slot;
      s.onclick = async () => {
        if (isLocked(p.slot)) { toast('墨已干，此字已定'); return; }
        const pick = await pickCard('这一格，填哪一张字卡？', S.cards.filter(x => !isLun(x)), c, { clear: true, markUsed: true });
        if (!pick) return;
        placeCard(p.slot, pick);
        renderPage(body, opts, done);
      };
      // 悬停时在墨影上标出这一格对应的部位
      s.onmouseenter = () => body.querySelectorAll(`.moying .part[data-k="${p.slot}"]`).forEach(x => x.classList.add('peek'));
      s.onmouseleave = () => body.querySelectorAll('.moying .part.peek').forEach(x => x.classList.remove('peek'));
      vt.appendChild(s);
      if (!isLocked(p.slot)) slotEls.push(s);
    });
    vt.appendChild(document.createTextNode('名曰'));
    const nb = document.createElement('span');
    nb.className = 'slot namebox' + (S.name ? '' : ' empty');
    nb.textContent = S.name ? D.NAMES.find(n => n.id === S.name).name : '空空';
    nb.onclick = async () => {
      if (!opts.finale) { toast('天亮之时，当众落名'); return; }
      const pick = await pickCard('落名：写下它的名字', D.NAMES.map(n => n.id), S.name, { label: id => D.NAMES.find(n => n.id === id).name });
      if (!pick) return;
      S.name = pick; AU.brush();
      renderPage(body, opts, done);
    };
    vt.appendChild(nb);
    vt.appendChild(document.createTextNode('。'));

    const side = body.querySelector('.side');
    const filled = SLOTS.filter(s => S.page[s]).length;
    side.innerHTML = `
      <div class="status">${correct >= 3 ? `墨已定 ${correct} / 6` : (filled ? '墨迹未干' : '一页空白')}</div>
      <div>把下面的字卡<b>拖进</b>书页的空格。悬停空格，可以看到它写的是身上哪一处。</div>
      <div>填对三格以上，对的字墨干定稿，墨影里那一处便显出真形。</div>
      <div class="dim">残卷里有四只"其音如婴儿"的兽。哪一页与它相合？</div>
      ${opts.finale ? `<div class="status">墨尚余 ${S.ink} 滴</div><div><button class="btn red callname" ${S.name ? '' : 'disabled'}>落 笔 呼 名</button></div>` :
        (S.flags.mineEvent && S.flags.tsBack && !S.flags.finale ? `<div><button class="btn early">不等了，现在就去呼名</button></div>` : '')}`;
    const cb = side.querySelector('.callname');
    if (cb) cb.onclick = () => done({ call: S.name });
    const eb = side.querySelector('.early');
    if (eb) eb.onclick = async () => {
      done(null);
      const i = await choice('天还没亮。现在就召集众人，当面呼名吗？', ['现在就去', '再等等']);
      if (i === 0 && !S.busy) { S.flags.maoQ = 1; S.pending.push('mao'); S.busy = true; await runPending(); }
    };

    cardTray(body.querySelector('.pagetray'), {
      cards: () => S.cards.filter(x => !isLun(x)),
      used: c => Object.values(S.page).includes(c),
      empty: '还没有字卡。和村人交谈、察看物件时，在要紧的字上画个圈，把它圈下来。',
      targets: () => slotEls.map(el => ({ el, drop: card => { placeCard(el.dataset.slot, card); renderPage(body, opts, done); } })),
      onClick: c => toast(`「${D.CARDS[c].word}」：${D.CARDS[c].desc}`),
    });
  }

  // 名字显不显：写对四格以上（或已到卯时）才显出来；之前一律被墨洇住
  const namesShown = () => S && (countCorrect() >= D.PAGE.needForName || S.flags.finale);
  const SEAL_NAMES = ['狍鸮', '九尾狐', '蛊雕', '窫窳', '庆忌'];
  const hideNames = t => namesShown() ? t : SEAL_NAMES.reduce((a, n) => a.split(n).join('▣'.repeat(n.length)), t);
  function renderScrolls(body) {
    body.innerHTML = `<div class="scrolls"></div><div class="shibox hidden"></div>${namesShown() ? '' : '<div class="scroll-tip">残页上的兽名被神逸水洇掉了。书页写对四格，名字才会显出来。</div>'}`;
    const box = body.querySelector('.scrolls'), shi = body.querySelector('.shibox');
    const NO = ['其一', '其二', '其三', '其四', '散页'];
    D.SCROLLS.forEach((s, si) => {
      const d = document.createElement('div');
      d.className = 'scroll' + (s.scatter ? ' scatter' : '');
      d.innerHTML = `<span class="nm">${namesShown() ? s.name : '残页' + NO[si]}</span><span class="sr">${s.src}${s.scatter ? ' · 散页' : ''}</span>　` +
        hideNames(scrollText(s)).replace(/▣/g, '\u0001').replace(/\{(.)\}|▢|[^{}▢]/g, (m, f) => f ? `<span class="restored">${esc(f)}</span>` : m === '▢' ? '<span class="torn">缺</span>' : esc(m)).replace(/\u0001/g, '<span class="torn ink">墨</span>');
      d.onclick = () => {
        shi.classList.remove('hidden');
        shi.innerHTML = `<b>白泽释文</b>${esc(hideNames(s.shi)).replace(/▣+/g, '<span class="torn ink">墨</span>')}<div><button class="btn">问笔：再细说说这一段</button></div>`;
        shi.querySelector('.btn').onclick = () => openPen(`「${namesShown() ? s.name : '残页' + NO[si]}」这一段（${s.src}）是什么意思？`);
      };
      box.appendChild(d);
    });
  }

  /* ───────── 已收集：拿到的线索、自动合成的推论、真相和探索进度，一处都看得到 ─────────
   * o.pick：卯时陈词时用来"出示"——点哪张就出示哪张 */
  const LUN_ALL = Object.keys(D.CARDS).filter(isLun);
  function gotStats() {
    const plain = S.cards.filter(c => !isLun(c)).length, lun = S.cards.filter(isLun).length;
    const places = Object.keys(D.LOCATIONS), seen = places.filter(id => (S.visited || {})[id]).length;
    return { plain, lun, lunAll: LUN_ALL.length, truth: (S.truth || []).length, truthAll: D.TRUTH.length, seen, places: places.length };
  }
  function updateGot() {
    const b = $('#btn-got'); if (!b || !S) return;
    b.querySelector('em').textContent = S.cards.length;
  }
  function renderCollected(body, o = {}) {
    const st = gotStats();
    const pct = Math.round((st.lun / st.lunAll * .45 + st.truth / st.truthAll * .4 + st.seen / st.places * .15) * 100);
    const lunHTML = LUN_ALL.map(c => {
      const C = D.CARDS[c];
      if (has(c)) {
        const f = (S.lunFrom || {})[c] || C.from[0];
        return `<div class="col-card lun" data-card="${c}"><b>${esc(C.word)}</b><span class="col-from">${f.map(x => esc(D.CARDS[x].word)).join(' ＋ ')}</span><p>${esc(C.desc)}</p></div>`;
      }
      // 差一张就能合成的：亮出手里那一半，提示还差一条
      const half = C.from.find(p => p.some(has) && !p.every(has));
      return half ? `<div class="col-card lun none half"><b>？？</b><span class="col-from">${half.map(x => has(x) ? esc(D.CARDS[x].word) : '？').join(' ＋ ')}</span><p>还差一条线索，凑齐了自动合成。</p></div>`
                  : `<div class="col-card lun none"><b>？？</b><p>还没有头绪。</p></div>`;
    }).join('');
    const plainHTML = S.cards.filter(c => !isLun(c)).map(c => {
      const C = D.CARDS[c], used = LUN_ALL.some(r => has(r) && ((S.lunFrom || {})[r] || []).includes(c));
      return `<div class="col-card${used ? ' merged' : ''}" data-card="${c}"><b>${esc(C.word)}</b><p>${esc(C.desc)}</p>${C.from ? `<small>${esc(typeof C.from === 'string' ? C.from : '')}</small>` : ''}</div>`;
    }).join('') || '<div class="col-empty">还没有线索。和村人交谈、察看物件时，在发亮的字上画个圈。</div>';
    body.innerHTML = `<div class="collected${o.pick ? ' picking' : ''}">
      ${o.pick ? `<div class="col-pickhead">出示哪一条？<small>推论（朱红）是两件事合起来的道理，最有分量</small></div>` : `<div class="col-sum">
        <div class="col-bar"><i style="width:${pct}%"></i><span>这一夜查到 ${pct}%</span></div>
        <div class="col-nums"><span><b>${st.plain}</b>线索</span><span><b>${st.lun}<small>/${st.lunAll}</small></b>推论</span><span><b>${st.truth}<small>/${st.truthAll}</small></b>真相</span><span><b>${st.seen}<small>/${st.places}</small></b>地点</span></div></div>`}
      <div class="col-sec"><h4>推 论<small>两条相关的线索都到手，就会自动合成</small></h4><div class="col-grid">${lunHTML}</div></div>
      <div class="col-sec"><h4>线 索<small>${o.pick ? '' : '已合进推论的，标了「已合」'}</small></h4><div class="col-grid">${plainHTML}</div></div></div>`;
    body.querySelectorAll('.col-card[data-card]').forEach(d => d.onclick = () => {
      if (o.pick) { AU.clap(); o.pick(d.dataset.card); return; }
      body.querySelectorAll('.col-card.open').forEach(x => x !== d && x.classList.remove('open'));
      d.classList.toggle('open');
    });
  }
  function openCollected(o = {}) {
    return new Promise(res => {
      const el = openLayer(`<div class="paper colbox"><button class="close-x">×</button><div class="col-title">已 收 集</div><div class="body"></div></div>`, 'modal colwrap');
      const done = v => { el.remove(); res(v); };
      renderCollected(el.querySelector('.body'), Object.assign({}, o, o.pick ? { pick: done } : {}));
      el.querySelector('.close-x').onclick = () => done(null);
      el.addEventListener('pointerdown', e => { if (e.target === el) done(null); });
    });
  }

  function renderYishou(body) {
    const got = loadYishou();
    body.innerHTML = `<div class="yishou"><div class="ys-t">逸 兽 录<small>书里本没有的东西——神逸水泡出来的。已见 ${Object.keys(got).length} / ${Object.keys(D.MEMES).length}</small></div>
      <div class="ys-list">${Object.entries(D.MEMES).map(([k, M]) => got[k]
        ? `<div class="ys-it"><div class="ys-img"><img src="${ASSET.meme(k)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'${M.emoji}'}))"></div><b>${esc(M.name)}</b><p>${esc(M.jing)}</p><small>${esc(M.shi)}</small></div>`
        : `<div class="ys-it none"><div class="ys-img"><span>？</span></div><b>未见</b><small>${esc(M.when)}时，或许会冒出来。</small></div>`).join('')}</div></div>`;
  }

  function renderCodexList(body) {
    const c = loadCodex();
    body.innerHTML = `<div class="codexlist"></div><div class="count">《山海辨妖录》已录 ${codexCount()} / 11520</div>`;
    const box = body.querySelector('.codexlist');
    [['paoxiao', ['paoxiao']], ['jiuweihu', ['jiuweihu_rui', 'jiuweihu_yao']], ['qingji', ['qingji']]].forEach(([base, keys]) => {
      const key = keys.find(k => c[k]);
      const d = document.createElement('div');
      if (!key) {
        d.className = 'ce blank';
        d.innerHTML = '<span class="inkblob"></span><b>未录</b><small>一团墨影</small>';
      } else {
        const E = D.CODEX[key];
        d.className = 'ce';
        d.innerHTML = `<img alt=""><b>${E.name}</b><small>${E.kind}${E.variant ? ' · ' + E.variant : ''}</small>${E.yuan ? '<span class="seal yuan">冤</span>' : ''}`;
        setImg(d.querySelector('img'), 'assets/' + E.img);
        d.onclick = () => openCodexPage(key, c[key]);
      }
      box.appendChild(d);
    });
  }

  function openCodexPage(key, rec) {
    const E = D.CODEX[key];
    return new Promise(res => {
      const zan = rec && rec.zan ? rec.zan : null;
      const el = openLayer(`<div class="paper codexpage"><button class="close-x">×</button>
        <div class="art"><img alt=""><div class="nm">${E.name}</div><div class="kind">《山海辨妖录》${E.kind}${E.variant ? ' · ' + E.variant : ''} · ${E.juan}</div></div>
        <div class="cols">
          <div class="col"><h4>经</h4>${esc(E.jing)}</div>
          ${E.zhu ? `<div class="col"><h4>注</h4>${esc(E.zhu)}</div>` : ''}
          <div class="col"><h4>释</h4>${esc(E.shi)}</div>
          ${E.zan0 ? `<div class="col zan old"><h4>旧赞</h4><span>${E.zan0.slice(0, 2).join('　')}</span><span>${E.zan0.slice(2).join('　')}</span><small>郭璞《山海经图赞》</small></div>` : ''}
          ${zan ? `<div class="col zan"><h4>${E.zan0 ? '新赞' : '赞'}</h4>${[0, 2, 4, 6].map(i => `<span>${esc(zan[i] || '')}　${esc(zan[i + 1] || '')}</span>`).join('')}<small>${rec.zanBy === 'AI' ? '（白泽毫依此夜所见而书）' : ''}</small></div>` : ''}
          ${rec && rec.rec ? `<div class="col"><h4>录</h4>${esc(rec.rec)}</div>` : ''}
          <div class="col"><h4>系</h4>${esc(E.xi)}</div>
        </div>
        </div>`);
      el.querySelector('.art').insertAdjacentHTML('beforeend', `<div class="stamp ${E.yuan ? 'yuan' : ''}">${E.yuan ? '冤' : '正名'}</div>`);
      setImg(el.querySelector('.art img'), 'assets/' + E.img);
      el.querySelector('.close-x').onclick = () => { el.remove(); res(); };
    });
  }

  /* ───────── 笔：问白泽 ───────── */
  const PEN_LORE = [
    { q: '名字为什么能定住精怪？', a: '仓颉作书，天雨粟，鬼夜哭。汉人旧注说：鬼恐为书文所劾，故夜哭也。名字一旦写下，就成了它千年的样子。所以——看清了，再落笔。' },
    { q: '为什么是一根毫毛做的笔？', a: '那条旧注里还有一说："鬼"或作"兔"——兔恐见取毫作笔，害及其躯，故夜哭。兔子怕被拔了毛去做笔，所以夜哭。我拔下自己的一根白毫给你，可没有哭。' },
    { q: '什么是结绳？', a: '《系辞》说：上古结绳而治，后世圣人易之以书契。文字以前，人们用绳结记事。村里的祠堂，就挂着这样的绳。' },
    { q: '五行相克是怎么回事？', a: '金、木、水、火、土。金生水，水生木，木生火，火生土，土生金；金克木，木克土，土克水，水克火，火克金。万物各有所属，也各有所畏。' },
  ];
  let lastInput = Date.now();
  ['keydown', 'pointerdown', 'pointermove'].forEach(t => addEventListener(t, () => { lastInput = Date.now(); }));
  setInterval(() => {
    if (S && BZ.World.active && canWalk() && Date.now() - lastInput > 25000) { lastInput = Date.now(); meme('moyu', '你站着发了好一会儿呆。水里浮上来一团墨，墨里有一条一动不动的鱼。'); }
  }, 5000);

  /* ───────── 逸兽录：梗兽现形 ───────── */
  const loadYishou = () => { try { return JSON.parse(localStorage.getItem('baize_yishou') || '{}'); } catch (e) { return {}; } };
  async function meme(id, line) {
    const M = D.MEMES[id];
    if (!M || (S.memes || []).includes(id)) return;
    S.memes = (S.memes || []).concat(id);
    const book = loadYishou(), fresh = !book[id];
    book[id] = (book[id] || 0) + 1;
    localStorage.setItem('baize_yishou', JSON.stringify(book));
    AU.drip(); setTimeout(() => AU.clap(), 160);
    const d = document.createElement('div');
    d.className = 'memepop';
    d.innerHTML = `<div class="mp-img"><img src="${ASSET.meme(id)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'${M.emoji}'}))"></div>
      <div class="mp-t"><small>${fresh ? '逸兽现形 · 新收录' : '逸兽现形'}</small><b>${esc(M.name)}</b><p>${esc(M.jing)}</p>${line ? `<em>${esc(line)}</em>` : ''}</div>`;
    stage.appendChild(d);
    setTimeout(() => d.classList.add('out'), 5200);
    setTimeout(() => d.remove(), 5800);
    if (fresh && !S.flags.memeTaught) { S.flags.memeTaught = 1; setTimeout(() => toast('书里本没有这东西——是神逸水泡出来的。收进《逸兽录》了'), 1200); }
  }

  /* ───────── 神喻卷：卡住时白泽给一段"线索短片"——镜头推到下一步该看的地方 ───────── */
  // 卯时陈词要用的推论，按剧情先后
  const DEBATE_LUN = ['jiuzi', 'songhui', 'kuxue', 'shouxue', 'pipi', 'tonghang', 'weijin'];
  function oracleTarget() {
    S.hinted = S.hinted || [];
    const pool = DEBATE_LUN.filter(r => !has(r) && !S.hinted.includes(r));
    // 先点手里已经凑齐的，再点只差一张的，最后点两张都没有的
    const pairOf = r => D.CARDS[r].from.slice().sort((a, b) => b.filter(has).length - a.filter(has).length)[0];
    const score = r => pairOf(r).filter(has).length - (pairOf(r).some(c => isLun(c) && !has(c)) ? 1 : 0);   // 还要先推别的推论的，往后放
    const r = pool.sort((a, b) => score(b) - score(a))[0];
    if (!r) return { cards: ['书页'], lines: ['推论都想到了。', '把亲眼所见写进书页，天亮时当众说出来。'], text: hintText() };
    S.hinted.push(r);
    const pr = pairOf(r), miss = pr.filter(c => !has(c));
    const w = c => '「' + D.CARDS[c].word + '」';
    let text = `${w(pr[0])}和${w(pr[1])}两件事合在一起，就是${w(r)}——天亮时，村里人只认这样的道理。两张都到手，它会自己合成。`;
    if (miss.length) text += '\n' + miss.map(c => `${w(c)}你还没拿到：${D.CARDS[c].lun ? '先找齐' + D.CARDS[c].from[0].map(w).join('和') : D.CARDS[c].from}。`).join('\n');
    return { cards: pr.map(c => D.CARDS[c].word), result: D.CARDS[r].word, miss: miss.map(c => D.CARDS[c].word),
      lines: miss.length ? ['这两件事放在一起看。', '还缺的那一张，去找。'] : ['这两件事，放在一起看。'], text };
  }
  function playOracle(T) {
    return new Promise(res => {
      AU.gong(false);
      const inner = T.scene
        ? `<div class="or-view"><div class="or-cam"><img src="${ASSET.scene(T.scene)}" alt="">${T.obj ? `<img class="or-obj" src="${ASSET.obj(T.obj)}" alt="" style="left:${T.rect[0]}px;top:${T.rect[1]}px;width:${T.rect[2]}px;height:${T.rect[3]}px">` : ''}<svg viewBox="0 0 1600 900" width="1600" height="900"><ellipse class="or-ring" cx="${T.rect[0] + T.rect[2] / 2}" cy="${T.rect[1] + T.rect[3] / 2}" rx="${T.rect[2] / 2 + 24}" ry="${T.rect[3] / 2 + 18}" pathLength="100"/></svg></div></div>`
        : `<div class="or-view or-cards">${T.cards.map((w, i) => `<span class="or-c c${i}${(T.miss || []).includes(w) ? ' miss' : ''}">${esc(w)}</span>`).join('<i>＋</i>')}<i class="or-q">${T.lun || T.result ? `＝</i><span class="or-c c2 lun">${esc(T.result || '新线索')}</span><i style="display:none">` : '？'}</i></div>`;
      const el = openLayer(`<div class="oracle"><div class="or-scroll"><div class="or-rod l"></div>${inner}<div class="or-cap"></div><div class="or-rod r"></div></div>
        <button class="btn red or-close">收起神喻卷</button></div>`, 'modal');
      el.style.background = 'rgba(5,4,4,.82)';
      const cap = el.querySelector('.or-cap');
      let closed = false;
      const later = (fn, ms) => setTimeout(() => { if (!closed && el.isConnected) fn(); }, ms);
      // 镜头：从全景慢慢推到目标处
      if (T.scene) {
        const [x, y, w, h] = T.rect, z = Math.min(1.7, Math.max(1.2, 900 / (h * 1.9))), cx = x + w / 2, cy = y + h / 2;
        const cam = el.querySelector('.or-cam');
        const K = .625;   // 取景框 1000×563，相当于把 1600×900 缩到 0.625
        later(() => { cam.style.transform = `translate(${500 - cx * z * K}px, ${281 - cy * z * K}px) scale(${z * K})`; }, 900);
        later(() => el.querySelector('.or-ring').classList.add('on'), 4200);
      }
      let k = 0;
      const next = () => {
        if (k >= T.lines.length) return;
        const d = document.createElement('div'); d.textContent = T.lines[k++]; cap.appendChild(d); AU.brush();
        later(next, 1800);
      };
      later(next, 1500);
      el.querySelector('.or-close').onclick = () => { closed = true; el.remove(); res(); };
    });
  }

  function hintText() {
    const correct = countCorrect();
    if (!has('renzhao') && !has('shanxia')) return '村人看见的是一个女子。可哭声从哪里来？爪印往哪里去？去猎屋、去溪边看看。';
    if (!S.flags.knotsDone) return '祠堂梁上的结绳，被人和一只玉镯缠成了死结，挂在去铜矿口的路上。解不开它，就去不了山下。';
    if (!S.flags.mineEvent) return '你听见的、看见的，都指向山下。山下有什么？去铜矿口。';
    if (S.flags.tsBack && !has('pipi')) return '死在矿底的是铜生；那回来的，又是谁？去看看他的手，看看他的眼睛。';
    if (correct < 4) return '先把你亲眼所见的填进书页。再翻残卷：另外三只兽写得清清楚楚——和你见到的对得上吗？对不上的，就划掉。';
    return '形已大致分明。天亮之时，先替绥娘洗冤，再当众指认它，叫破它的名字。';
  }

  function openPen(prefill) {
    const el = openLayer(`<div class="talk" style="right:50px">
      <header><b>白泽</b><span>白泽毫 · 笔中之声</span><span class="turns"></span></header>
      <div class="log"></div><div class="chips"></div>
      <div class="inputrow"><input type="text" maxlength="80" placeholder="${AI.ready() ? '问白泽：古文的意思、精怪的习性……' : '（接入 AI 后可向白泽自由提问）'}"><button class="btn ask">问</button><button class="btn bye">收笔</button></div>
      <div class="hintline">${AI.ready() ? 'AI 已接入。白泽知道真相，但只会点拨，不会说破。' : '离线模式：可以点选上方的问题。'}</div></div>`, 'talkwrap');
    el.style.position = 'absolute'; el.style.inset = '0'; el.style.background = 'rgba(5,4,4,.6)';
    setPortrait('baize', 'left');
    const log = el.querySelector('.log'), input = el.querySelector('input');
    const history = [];
    const addQ = t => { log.insertAdjacentHTML('beforeend', `<div class="q">${esc(t)}</div>`); log.scrollTop = 1e6; };
    const addA = (t, src) => { if (src !== 'AI') BZ.Voice.play('baize', t); log.insertAdjacentHTML('beforeend', `<div class="a">${esc(t)}<span class="src">${src === 'AI' ? '· AI' : ''}</span></div>`); log.scrollTop = 1e6; };
    addA('笔尖微微发热。「阿契，你看见了什么？」');
    const turns = el.querySelector('.turns');
    const refresh = () => {
      turns.textContent = `点拨尚余 ${S.hintsLeft} 次` + (AI.ready() ? ` · 可问 ${S.penLeft} 句` : '');
      const chips = el.querySelector('.chips');
      chips.innerHTML = '';
      const hb = document.createElement('button');
      hb.textContent = `求点拨（剩 ${S.hintsLeft}）`; hb.className = 'new';
      hb.disabled = S.hintsLeft <= 0;
      hb.onclick = () => askHint();
      chips.appendChild(hb);
      PEN_LORE.forEach(l => { const b = document.createElement('button'); b.textContent = l.q; b.onclick = () => { addQ(l.q); addA(l.a); }; chips.appendChild(b); });
    };
    const ctx = () => ({ cards: S.cards.map(c => D.CARDS[c].word), correct: countCorrect(), time: timeLabel() });
    let waiting = false;
    async function askAI(q, fallback) {
      if (waiting) return;
      waiting = true;
      addQ(q);
      history.push({ role: 'user', text: q });
      let reply = null, src = '';
      if (AI.ready() && S.penLeft > 0) {
        S.penLeft--;
        const w = document.createElement('div'); w.className = 'wait'; w.textContent = '笔尖轻颤……'; log.appendChild(w);
        try { reply = (await AI.baizeReply(ctx(), history)).reply; src = 'AI'; } catch (e) { console.warn('[白泽回退]', e.message); }
        w.remove();
      }
      if (!reply) reply = fallback || '（笔尖微微发热，却没有声音。——未接入 AI 时，白泽只能回答上面的问题。）';
      history.push({ role: 'assistant', text: reply });
      addA(reply, src);
      refresh();
      waiting = false;
    }
    async function askHint() {
      if (S.hintsLeft <= 0) return;
      S.hintsLeft--;
      addQ('白泽，请点拨我一句。');
      addA('笔尖一颤，一卷神喻从笔里抖落出来。');
      el.style.display = 'none';
      const T = oracleTarget();
      await playOracle(T);
      el.style.display = '';
      (T.text || hintText()).split('\n').forEach(t => addA(t));
      refresh();
    }
    el.querySelector('.ask').onclick = () => { if (input.value.trim()) askAI(input.value.trim()); input.value = ''; };
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && input.value.trim()) { askAI(input.value.trim()); input.value = ''; } });
    el.querySelector('.bye').onclick = () => {
      el.remove();
      // 对谈中打开笔时，恢复对谈人物的立绘
      const talkOpen = layer.querySelector('.talkwrap');
      if (!talkOpen) hidePortraits();
    };
    refresh();
    if (prefill) {
      const s = D.SCROLLS.find(x => prefill.includes(x.name));
      askAI(prefill, s ? s.shi : null);
    }
  }

  /* ───────── 射覆：白泽把一只"其音如婴儿"的兽扣在碗下，问是否题把它问出来 ───────── */
  // 每射中一次，白泽替你补狍鸮那页残卷上的两个缺字（按 ▢ 出现的顺序编号：0玉 1铜 2羊 3身 4人 5面 6腋 7下 8人 9爪）
  const RESTORE = [[0, 1], [6, 7], [8, 9], [2, 3], [4, 5]];
  function scrollText(sc) {
    if (sc.id !== 'paoxiao' || !S || !S.restored) return sc.text;
    const full = D.CODEX.paoxiao.jing.replace(/^《[^》]+》：/, '');
    const fill = '玉铜羊身人面腋下人爪';
    const open = new Set([].concat(...RESTORE.slice(0, S.restored)));
    let k = -1;
    return sc.text.replace(/▢/g, () => { k++; return open.has(k) ? '{' + fill[k] + '}' : '▢'; });
  }
  /* ───────── 设置 ───────── */
  function openSettings() {
    const st = AI.settings;
    const el = openLayer(`<div class="paper settings"><button class="close-x">×</button>
      <h3>设置</h3>
      <label><input type="checkbox" class="en" ${st.enabled ? 'checked' : ''}> 接入 AI（Claude）驱动村民对话、白泽问答与图赞</label>
      <label>API 地址</label><input type="text" class="base" value="${esc(st.baseUrl)}">
      <label>API Key（只保存在本机浏览器）</label><input type="password" class="key" value="${esc(st.apiKey)}">
      <label>模型</label><input type="text" class="model" value="${esc(st.model)}">
      <label>鉴权方式</label><select class="auth"><option value="x-api-key">x-api-key（官方接口）</option><option value="bearer">Authorization: Bearer（部分网关）</option></select>
      <div class="row"><button class="btn test">测试连接</button><span class="result"></span></div>
      <div class="row"><label style="margin:0"><input type="checkbox" class="hint" ${document.body.classList.contains('hint') ? 'checked' : ''}> 圈字提示（要紧的字下方有淡淡的墨晕）</label></div>
      <div class="row"><label style="margin:0"><input type="checkbox" class="mute" ${AU.muted ? 'checked' : ''}> 静音</label></div>
      <div class="row"><label style="margin:0"><input type="checkbox" class="voice" ${BZ.Voice.on ? 'checked' : ''}> 角色配音</label></div>
      <div class="row"><button class="btn red save">保存</button><button class="btn wipe">清空图鉴记录</button></div>
      <div class="note">没有接入 AI 时，游戏会使用离线剧本，可以完整通关。接入 AI 后，村民会根据你的提问即兴作答（线索仍由剧本控制，不会被 AI 改写），白泽可以自由答疑，结局的图赞会依你这一夜的经历现写。</div>
    </div>`);
    el.querySelector('.auth').value = st.authMode;
    const read = () => ({
      enabled: el.querySelector('.en').checked, baseUrl: el.querySelector('.base').value.trim(), apiKey: el.querySelector('.key').value.trim(),
      model: el.querySelector('.model').value.trim() || 'claude-opus-5-5', authMode: el.querySelector('.auth').value,
    });
    el.querySelector('.test').onclick = async () => {
      const r = el.querySelector('.result');
      AI.save(Object.assign(read(), { enabled: true }));
      r.textContent = '连接中……';
      try { r.textContent = '连接成功：' + await AI.test(); } catch (e) { r.textContent = '连接失败：' + e.message; }
    };
    el.querySelector('.save').onclick = () => {
      AI.save(read());
      BZ.Voice.on = el.querySelector('.voice').checked;
      const hint = el.querySelector('.hint').checked;
      document.body.classList.toggle('hint', hint);
      localStorage.setItem('baize_hint', hint ? '1' : '0');
      AU.setMuted(el.querySelector('.mute').checked);
      el.remove();
      toast(AI.ready() ? 'AI 已接入' : '使用离线剧本');
      const t = $('.ai-state'); if (t) updateTitleAI();
    };
    el.querySelector('.wipe').onclick = () => { localStorage.removeItem('baize_codex'); toast('图鉴记录已清空'); };
    el.querySelector('.close-x').onclick = () => el.remove();
  }

  /* ───────── 菜单：存档、读档、对话记录、回看过场、设置、重开，都收在这一处（右上「菜单」或 Esc） ─────────
   * 读档、重开、回卷首都走"整页重载 + 点一下继续"：旧流程、旧声音一律清干净，不会两条剧情、两轨声音叠在一起。 */
  const SLOT_KEY = i => 'baize_slot_' + i, SLOTS_N = 3;
  const readSlot = i => { try { const o = JSON.parse(localStorage.getItem(SLOT_KEY(i)) || 'null'); return o && o.v === 2 ? o : null; } catch (e) { return null; } };
  const slotDesc = o => {
    if (!o) return '<span class="empty">空</span>';
    const T = o.S, d = new Date(o.at), pad = n => String(n).padStart(2, '0');
    const when = `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const t = T.keUsed >= D.KE_TOTAL + (T.extra || 0) ? '卯时' : D.SHICHEN[Math.min(3, Math.floor(T.keUsed / D.KE_PER))];
    return `<b>${t} · ${esc(D.LOCATIONS[T.loc] ? D.LOCATIONS[T.loc].name : '')}</b><span>字卡 ${T.cards.length} · 真相 ${(T.truth || []).length}/${D.TRUTH.length} · 墨 ${T.ink}</span><small>${when}</small>`;
  };
  const canSave = () => S && S.loc && !S.flags.finale && !S.flags.over && !S.busy && !S.inPrologue && !layer.querySelector(':scope > :not(.gmenu)') && dlg.classList.contains('hidden');
  function reboot(job) {
    sessionStorage.setItem('baize_boot', JSON.stringify(job));
    BZ.Voice.stop(); if (AU.stopSfx) AU.stopSfx();
    location.reload();
  }
  function openMenu(tab) {
    if (!S || $('.gmenu') || document.querySelector('.cine')) return;
    BZ.Voice.stop();
    const el = openLayer(`<div class="paper gm-box"><button class="close-x">×</button>
      <div class="gm-side"><div class="gm-title">卷 中</div>
        <button data-t="resume" class="gm-go">继 续</button>
        <button data-t="save">存 档</button><button data-t="load">读 档</button>
        <button data-t="log">对话记录</button><button data-t="replay">回 看</button>
        <button data-t="set">设 置</button>
        <div class="gm-gap"></div>
        <button data-t="restart">重开本卷</button><button data-t="title">回到卷首</button></div>
      <div class="gm-body"></div></div>`, 'modal gmenu');
    const body = el.querySelector('.gm-body');
    const close = () => { el.remove(); removeEventListener('keydown', esc2, true); };
    const esc2 = e => { if (e.key === 'Escape' && el.isConnected && el === layer.lastElementChild) { e.stopPropagation(); close(); } };
    addEventListener('keydown', esc2, true);
    el.querySelector('.close-x').onclick = close;
    el.addEventListener('pointerdown', e => { if (e.target === el) close(); });
    const confirmIn = (msg, yes, fn) => {
      body.insertAdjacentHTML('beforeend', `<div class="gm-confirm"><p>${msg}</p><div><button class="btn red y">${yes}</button><button class="btn n">算了</button></div></div>`);
      const c = body.querySelector('.gm-confirm');
      c.querySelector('.y').onclick = fn; c.querySelector('.n').onclick = () => c.remove();
    };
    const pages = {
      save() {
        const ok = canSave();
        body.innerHTML = `<h3>存档</h3><p class="gm-note">${ok ? '选一格存下眼下的进度。自动存档会在换地点、收字卡时另外记着。' : S.flags.finale ? '天亮了，卯时公审中不能存档。' : '剧情进行中——等能自由走动的时候再存。'}</p>
          <div class="gm-slots">${Array.from({ length: SLOTS_N }, (_, i) => `<button class="gm-slot" data-i="${i + 1}" ${ok ? '' : 'disabled'}><i>${'壹贰叁'[i]}</i>${slotDesc(readSlot(i + 1))}</button>`).join('')}</div>`;
        body.querySelectorAll('.gm-slot').forEach(b => b.onclick = () => {
          const i = +b.dataset.i, doIt = () => {
            try { localStorage.setItem(SLOT_KEY(i), JSON.stringify({ v: 2, at: Date.now(), S })); toast(`已存入第 ${'壹贰叁'[i - 1]} 格`); } catch (e) { toast('存档失败：浏览器存储已满'); }
            pages.save();
          };
          if (readSlot(i)) confirmIn(`第 ${'壹贰叁'[i - 1]} 格已有存档，覆盖它？`, '覆盖', doIt); else doIt();
        });
      },
      load() {
        const auto = loadSave();
        body.innerHTML = `<h3>读档</h3><p class="gm-note">读档会从那一刻接着走，眼下没存的进度会丢掉。</p>
          <div class="gm-slots"><button class="gm-slot" data-i="auto" ${auto ? '' : 'disabled'}><i>自</i>${slotDesc(auto)}</button>
          ${Array.from({ length: SLOTS_N }, (_, i) => { const o = readSlot(i + 1); return `<button class="gm-slot" data-i="${i + 1}" ${o ? '' : 'disabled'}><i>${'壹贰叁'[i]}</i>${slotDesc(o)}</button>`; }).join('')}</div>`;
        body.querySelectorAll('.gm-slot').forEach(b => b.onclick = () => confirmIn('读取这份存档？眼下没存的进度会丢掉。', '读取', () => reboot({ do: 'load', slot: b.dataset.i })));
      },
      log() {
        const L = (S.backlog || []).slice(-150);
        body.innerHTML = `<h3>对话记录</h3><div class="gm-log">${L.length ? L.map(([n, t, inner]) => `<p class="${n ? '' : 'narr'} ${inner ? 'inner' : ''}">${n ? `<b>${esc(n)}</b>` : ''}${esc(t)}</p>`).join('') : '<p class="narr">还没有对话。</p>'}</div>`;
        const g = body.querySelector('.gm-log'); g.scrollTop = g.scrollHeight;
      },
      replay() {
        const busy = S.busy || !dlg.classList.contains('hidden');
        const items = [['prologue', '序章 · 神逸水', !S.inPrologue], ['depart', '序章 · 出发', !S.inPrologue]];
        D.TRUTH.forEach(T => items.push(['truth:' + T.id, '真相 · ' + T.title, (S.truthSeen || []).includes(T.id)]));
        body.innerHTML = `<h3>回看过场</h3><p class="gm-note">${busy ? '剧情进行中，等能自由走动时再回看。' : '看过的过场可以再放一遍。放的时候能暂停、拖进度。'}</p>
          <div class="gm-replay">${items.map(([k, t, on]) => `<button data-k="${k}" ${on && !busy ? '' : 'disabled'}>${on ? '▶ ' : ''}${esc(on ? t : '？？？')}</button>`).join('')}</div>`;
        body.querySelectorAll('.gm-replay button').forEach(b => b.onclick = async () => {
          const k = b.dataset.k;
          close();
          S.busy = true;
          const loc = S.loc;
          if (k.startsWith('truth:')) await BZ.Cine.play('truth', stage, D.TRUTH.find(t => t.id === k.slice(6)));
          else await BZ.Cine.play(k, stage);
          S.busy = false;
          if (S.loc === loc) renderLocation();
        });
      },
      set() { close(); openSettings(); },
      restart() { confirmIn('从序章重新开始这一卷？眼下的进度不会自动保留（存过的档还在）。', '重开', () => reboot({ do: 'new' })); },
      title() { confirmIn('回到卷首？眼下的进度会停在最近一次自动存档。', '回卷首', () => { save(); reboot({ do: 'title' }); }); },
      resume() { close(); },
    };
    el.querySelectorAll('.gm-side button').forEach(b => b.onclick = () => {
      el.querySelectorAll('.gm-side button').forEach(x => x.classList.toggle('on', x === b));
      pages[b.dataset.t]();
    });
    const first = el.querySelector(`.gm-side button[data-t="${tab || (canSave() ? 'save' : 'log')}"]`);
    first.click();
  }
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || document.querySelector('.cine') || $('.gmenu')) return;
    if (!S || !S.loc || $('#hud').classList.contains('hidden') || document.activeElement.tagName === 'INPUT') return;
    if (layer.children.length) return;          // 别的面板开着时，Esc 留给它们
    openMenu();
  });

  $('#hud-tools').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    AU.clap();
    const act = b.dataset.act;
    if (act === 'map') openMap();
    if (act === 'book') {
      b.classList.remove('pulse');
      openBook(S.flags.finale ? 'page' : null).then(async () => {
        // 在书里推出了新东西（比如拼出一块真相）：合上书再放
        if (S.busy || S.flags.finale || !S.pending.length || layer.children.length) return;
        S.busy = true;
        await runPending();
        if (S.flags.over) return;
        S.busy = false;
        renderLocation();
      });
    }
    if (act === 'pen') openPen();
    if (act === 'settings') openSettings();
    if (act === 'menu') openMenu();
    if (act === 'got') { b.classList.remove('pulse'); openCollected(); }
    if (act === 'gua') guaButton();
  });

  /* ───────── 事件队列 ───────── */
  /* 剧情节点（子时、丑时、寅时、起卦、卯时）会打断玩家：只在进门时放，一次只放一段，其余等下一次进门。
   * 卯时例外——天亮了就得收，前面没放的剧情先补上再开公审。别的（问笔）随时可放，但刚放过剧情就不再叠。 */
  const BEATS = ['mao', 'zi', 'chou', 'yin', 'gua'];
  // 石伯出事要把人叫去溪边：只在屋外（村里、溪边）听见惨叫，别刚进屋就被拽走；一直待在屋里，过两刻也躲不过
  const chouOk = () => !(S.loc === 'mine' && !S.flags.mineEvent) && (S.loc === 'road' || S.loc === 'stream' || S.keUsed - (S.chouAt ?? 8) >= 2);
  async function runPending(door) {
    let beat = null;
    while (S.pending.length && !S.flags.over) {
      let ev = null;
      if (S.pending.includes('mao')) ev = ['zi', 'chou'].find(e => S.pending.includes(e)) || 'mao';
      else if (door && !beat) ev = BEATS.find(e => S.pending.includes(e) && (e !== 'chou' || chouOk()));
      if (!ev) ev = S.pending.find(e => !BEATS.includes(e));
      if (!ev) break;
      S.pending.splice(S.pending.indexOf(ev), 1);
      if (beat && ev === 'oracle') continue;
      if (BEATS.includes(ev)) beat = ev;
      await EVENTS[ev]();
    }
    if (!beat && !S.flags.over && !S.flags.finale) await truthOne();
    return beat;
  }
  /* 真相回溯：拼上一块，等下一个空档（进门、说完话）单独放这一块；
   * 一次只放一块，两块之间至少隔 40 秒，刚放过剧情节点也先不放——不让它们扎堆 */
  let lastTruthAt = 0;
  async function truthOne() {
    const id = (S.truth || []).find(x => !(S.truthSeen || []).includes(x));
    if (!id || Date.now() - lastTruthAt < 40000) return;
    lastTruthAt = Date.now();
    hidePortraits(); hideDialog(); BZ.World.unguide();
    await playTruthCine(D.TRUTH.find(t => t.id === id));
    await truthBoard(id);
  }

  const EVENTS = {
    async zi() {
      hidePortraits();
      $('#scene').classList.add('dark');
      AU.gong(true);
      await wait(600);
      AU.cry(3);
      await narrate('子时。哭声起来了——像婴儿，又不像。一声一声，贴着地面爬过来。');
      if (mini('listen')) {
        await narrate('全村都说，哭声是从南坡来的。你站定，闭上眼睛，转身去听。');
        hideDialog();
        const r = await BZ.Mini.listen({});
        S.flags.listenWrong = r ? r.wrong : 0;
        if (!has('shanxia')) addCardAt('shanxia', 800, 400);
        await narrate('哭声不是从南坡传来的——是从[[山下]]，贴着溪水，从铜矿那边。');
      } else {
        const i = await choice('', [{ t: '循着哭声去找', s: '不耗时辰' }, { t: '捂住耳朵，等它过去' }]);
        if (i === 0) await narrate('你循着哭声追到村边。哭声不是从南坡传来的——是从[[山下]]。', { must: has('shanxia') ? null : ['shanxia'] });
        else await narrate('哭声停了。你只记得，它好像贴着溪水，来自[[山下]]……');
      }
      $('#scene').classList.remove('dark');
      hideDialog();
      await tongshengBack();
      if (!S.gua) {
        await baize('夜半子时，一阳来复。分蓍草，揲之以四，三变成卦——卦象所示，便是天地借给你的力。');
        await baize('什么时候起卦，你自己拿主意：顶上的「起卦」随时可点。香烧过一半还没起，我便替你起。');
        $('#btn-gua').classList.add('pulse');
      }
      hideDialog();
      await actBreak(2);
    },
    // 香烧过一半还没起卦：自动弹出
    async gua() {
      if (S.gua) return;
      hidePortraits();
      await baize('香已经烧过一半了。再不起卦，天地借你的力，就用不上了。');
      hideDialog();
      await castGua();
    },
    async yin() {
      hidePortraits();
      AU.clap(); await wait(200); AU.clap();
      await narrate('寅时。远处传来人声——老桑在挨家挨户敲门，火把一支接一支亮了起来。');
      await narrate('离天亮，只剩一个时辰了。');
      meme('aoye', '你揉了揉眼睛。一夜没合眼了。');
      if (!S.flags.mineEvent) await baize('哭声从山下来，爪印往山下去。你还没去山下看过。');
      hideDialog();
    },
    async chou() { await shiboEvent(); await actBreak(3); },
    async truth() { },      // 旧存档里排着的"真相"事件：现在改到幕间统一放
    async mao() { await finale(); },
    async oracle() {
      if (S.hintsLeft <= 0) return;
      if ((S.oraclePop || 0) >= actNo()) {
        $('#btn-pen').classList.add('pulse');
        toast('笔尖微微发热。想问白泽，就点「问笔」');
        return;
      }
      S.oraclePop = actNo();
      hidePortraits();
      const i = await choice('白泽笔在你手里微微发热。——要问问白泽吗？', [{ t: '问笔', s: `白泽会给你一卷神喻 · 还剩 ${S.hintsLeft} 次` }, { t: '不用，我自己想' }]);
      if (i !== 0) return;
      S.hintsLeft--;
      const T = oracleTarget();
      await playOracle(T);
      for (const t of (T.text || hintText()).split('\n')) await baize(t);
      hideDialog();
    },
  };

  /* ───────── 真相拼图：碎片凑齐一块，放一段回溯，拼图上补一块 ───────── */
  const truthReady = T => T.need.every(g => g.some(has));
  // 线索凑齐一块：当场只亮一下，不打断；回溯动画留到这一幕收尾时连起来放
  function checkTruth() {
    if (!D.TRUTH || S.flags.finale) return;
    for (const T of D.TRUTH) {
      if ((S.truth || []).includes(T.id) || !truthReady(T)) continue;
      S.truth = (S.truth || []).concat(T.id);
      S.log.push({ truth: T.title, at: timeLabel() });
      truthPing(T);
    }
  }
  function truthPing(T) {
    const n = (S.truth || []).length;
    const d = document.createElement('div');
    d.className = 'truthping';
    d.innerHTML = `<b>真相拼图 · ${n} / ${D.TRUTH.length}</b><span>「${esc(T.title)}」拼上了</span><small>得空时放这一段回溯</small>`;
    d.style.top = (112 + stage.querySelectorAll('.truthping').length * 110) + 'px';
    stage.appendChild(d);
    setTimeout(() => d.remove(), 4200);
    $('#btn-got').classList.add('pulse');
    setTimeout(() => $('#btn-got').classList.remove('pulse'), 4200);
  }
  async function playTruthCine(T) {
    S.truthSeen = (S.truthSeen || []).concat(T.id);
    if (BZ.Cine) await BZ.Cine.play('truth', stage, T);
  }
  /* 幕间：一幕收尾，亮出下一幕要追的问题 */
  async function actBreak(next) {
    // 天亮前还有没来得及放的回溯：不再一口气全放，只亮一下拼图，回溯留在「已收集 · 真相」里随时回看
    if (next >= 4 && (S.truth || []).some(id => !(S.truthSeen || []).includes(id))) {
      hidePortraits(); BZ.World.unguide();
      const fresh = (S.truth || []).filter(id => !(S.truthSeen || []).includes(id));
      (S.truthSeen = S.truthSeen || []).push(...fresh);
      await truthBoard(fresh[fresh.length - 1]);
    }
    S.act = next;
    updateGoal(true);
  }
  // 还没发生的事，先别剧透
  const early = T => (T.id === 'pipi' && !S.flags.tsBack) || (T.id === 'shibo' && !S.flags.shiboGone);
  function boardHTML(fresh) {
    const got = S.truth || [];
    return `<div class="tb-grid">${D.TRUTH.map((T, i) => {
      const on = got.includes(T.id);
      return `<div class="tb-piece ${on ? 'on' : ''} ${T.id === fresh ? 'fresh' : ''}" style="--i:${i}">
        <b>${on ? esc(T.title) : '？'}</b><p>${on ? esc(T.sum) : early(T) ? '夜还没深到那里……' : '还缺：' + esc(T.hint)}</p><i>${'壹贰叁肆伍陆'[i]}</i>${on ? `<em class="tb-play" data-id="${T.id}">▶ 回看</em>` : ''}</div>`;
    }).join('')}</div>`;
  }
  function truthBoard(fresh) {
    return new Promise(res => {
      const n = (S.truth || []).length, all = n >= D.TRUTH.length;
      const el = openLayer(`<div class="truthboard">
        <div class="tb-head">真 相 拼 图<small>${all ? '六块都拼上了。天亮时，把它当众说出来。' : `已拼 ${n} / ${D.TRUTH.length} 块 · 碎片凑齐了，就能看清这一夜发生了什么`}</small></div>
        ${boardHTML(fresh)}
        <button class="btn red tb-ok">${all ? '等天亮' : '接着查'}</button></div>`, 'modal');
      AU.gong(false);
      el.querySelector('.tb-ok').onclick = () => { el.remove(); res(); };
    });
  }
  function renderTruth(body) {
    body.innerHTML = `<div class="truthboard inbook"><div class="tb-head">真 相 拼 图<small>已拼 ${(S.truth || []).length} / ${D.TRUTH.length} 块 · 线索凑齐一块就会拼上 · 点「回看」重放那一段</small></div>${boardHTML()}</div>`;
    // 已拼上的块随时可以回看（还没在幕间放过的，回看过就不再重复放）
    body.querySelectorAll('.tb-play').forEach(b => b.onclick = async e => {
      e.stopPropagation();
      if (S.busy && !S.flags.finale) return;
      await playTruthCine(D.TRUTH.find(t => t.id === b.dataset.id));
    });
  }

  /* ───────── 子时 · 铜生"回来"了 ───────── */
  async function tongshengBack() {
    S.flags.tsBack = 1;
    const ys = { p: 'laoye', side: 'right', role: '铜匠 · 管铜矿' }, ts = { p: 'tongsheng', role: '老冶的儿子' };
    await narrate('哭声停了。村口忽然一阵骚动，有人举着火把在喊——');
    await say('老冶', '铜生！是铜生！我儿子回来了！', Object.assign({ emo: 'warm' }, ys));
    await narrate('一个年轻人从山道上走下来，一身铜绿色的短褂，脸上挂着笑。老冶扑上去，抱着他又哭又笑。');
    await say('铜生', '爹，我没事。在矿里迷了路，从另一头钻出去，在邻村躲了两天。', Object.assign({ emo: 'calm' }, ts));
    await say('铜生', '我在山下亲眼看见了——南坡那个女人，拖着什么东西进了洞！就是她！', Object.assign({ emo: 'angry' }, ts));
    await say('老桑', '听见没有！天一亮，烧了她！', { p: 'laosang', side: 'right', emo: 'angry', role: '里正' });
    hidePortraits();
    await narrate('人群跟着嚷起来。只有你注意到：他的两只手，一直夹在胳肢窝底下。');
    if (has('tongpai')) await inner('（你攥紧了怀里那块刻着「铜生」的铜牌。矿底那具骸骨……那回来的这个，是谁？）');
    else await inner('（下矿两天没上来的人，自己走回来了。……去铜匠铺，再看看他。）');
    hideDialog();
  }

  /* ───────── 丑时 · 石伯出事 ───────── */
  async function shiboEvent() {
    hidePortraits();
    await narrate('丑时。石伯扛着弓，骂骂咧咧地上了山：「老子今晚非把那只狐狸逮着不可。」');
    AU.gong(true);
    await narrate('过了没多久——溪边方向传来一声惨叫。');
    hideDialog();
    S.flags.shiboGone = 1;
    if (S.loc !== 'stream') await choice('', [{ t: '赶去溪边', s: '不耗时辰' }]);
    markVisited('stream');
    await fade(() => { S.loc = 'stream'; S.px = 700; S.pxLoc = 'stream'; setScene('stream', ['dark']); $('#loc-name').textContent = '溪边'; });
    await narrate('你赶到溪边。石伯倒在乱石里，身边一头羊被[[啃了一半]]，血顺着溪水往下淌。', { must: ['banyang'] });
    await narrate('他身下的石头上，挂着一撮灰白的卷毛——像是从[[羊身]]上蹭下来的。', { must: ['yangshen'] });
    await say('石伯', '不是狐……是人……', { p: 'shibo', emo: 'afraid', role: '老猎户' });
    await say('石伯', '人……[[人面]]……它冲我笑……', { p: 'shibo', emo: 'afraid', role: '老猎户', must: ['renmian'] });
    hidePortraits();
    await narrate('他的手松开了。');
    await say('阿蘅', '石伯……我、我刚才看见他和铜生哥一起往山上走的。铜生哥说石伯要去南坡，他劝不住……是铜生哥[[最后见过]]他。', { p: 'aheng', side: 'right', emo: 'afraid', role: '采药女', must: ['zuihou'] });
    hidePortraits();
    await inner('（不是狐，是人脸。最后和他在一起的，是铜生。）');
    hideDialog();
    $('#scene').classList.remove('dark');
  }

  /* ───────── 起卦：玩家自己挑时机；香烧过一半还没起，自动弹出 ───────── */
  async function guaButton() {
    if (S.gua) { toast(`已得「${S.gua}」卦。一夜只起一卦`); return; }
    if (S.busy || S.flags.finale) { toast('此刻起不了卦'); return; }
    const i = await choice('现在起卦？一夜只能起一次，卦象所示的助力，从此刻起生效。', [{ t: '起卦', s: '不耗时辰' }, { t: '再等等' }]);
    if (i !== 0) return;
    S.busy = true;
    $('#btn-gua').classList.remove('pulse');
    await castGua();
    S.flags.guaQ = 1; S.pending = S.pending.filter(e => e !== 'gua');
    await runPending();
    if (S.flags.over) return;
    S.busy = false;
    renderLocation();
  }

  /* ───────── 起卦 ───────── */
  async function castGua() {
    if (mini('yarrow')) {
      const r = await BZ.Mini.yarrow({ forced: params.get('gua') || null });
      return guaResult(r.bits);
    }
    return castGuaOld();
  }
  // 三爻已定：展示卦名、《说卦》取义与助力
  function guaResult(bits) {
    return new Promise(res => {
      const T = D.TRIGRAMS[bits.join('')];
      AU.gong(false);
      const el = openLayer(`<div class="paper gua"><h3>得 卦</h3>
        <div class="lines">${bits.map(v => `<div class="yao ${v ? 'yang' : 'yin'}"><i></i>${v ? '' : '<i></i>'}</div>`).join('')}</div>
        <div class="result"><b>${T.name}</b>${T.name}为${T.xiang}，五行属${T.wx}<div class="q">《说卦》：${esc(T.shuo)}</div><div class="gift">${esc(T.gift)}</div></div>
        <div style="margin-top:20px"><button class="btn red go">受此卦</button></div></div>`);
      el.querySelector('.go').onclick = () => { el.remove(); applyGua(T); res(); };
    });
  }
  function castGuaOld() {
    return new Promise(res => {
      const forced = params.get('gua');
      const el = openLayer(`<div class="paper gua"><h3>子 夜 起 卦</h3>
        <div class="stalks">${'<i></i>'.repeat(18)}</div>
        <div class="lines"></div>
        <div class="result">三揲成卦。初爻在下，自下而上。</div>
        <div style="margin-top:20px"><button class="btn red go">揲蓍 · 初爻</button></div></div>`);
      const lines = [], linesEl = el.querySelector('.lines'), btn = el.querySelector('.go'), result = el.querySelector('.result');
      const names = ['初爻', '二爻', '三爻'];
      btn.onclick = async () => {
        if (lines.length >= 3) return;
        btn.disabled = true;
        const st = el.querySelector('.stalks'); st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake');
        AU.clap();
        await wait(500);
        const v = forced ? +forced[lines.length] : (Math.random() < 0.5 ? 1 : 0);
        lines.push(v);
        linesEl.insertAdjacentHTML('beforeend', `<div class="yao ${v ? 'yang' : 'yin'}"><i></i>${v ? '' : '<i></i>'}</div>`);
        if (lines.length < 3) {
          btn.textContent = '揲蓍 · ' + names[lines.length];
          btn.disabled = false;
          return;
        }
        const T = D.TRIGRAMS[lines.join('')];
        AU.gong(false);
        result.innerHTML = `<b>${T.name}</b>${T.name}为${T.xiang}，五行属${T.wx}<div class="q">《说卦》：${esc(T.shuo)}</div><div class="gift">${esc(T.gift)}</div>`;
        btn.textContent = '受此卦';
        btn.disabled = false;
        btn.onclick = () => {
          el.remove();
          applyGua(T);
          res();
        };
      };
    });
  }

  function applyGua(T) {
    S.gua = T.name;
    S.log.push({ gua: T.name, at: timeLabel() });
    if (T.effect === 'ink') { S.ink++; S.maxInk++; updateHUD(); toast('墨多了一滴'); }
    if (T.effect === 'ke') gainKe(1, '天亮晚了一刻');
    if (T.effect === 'travel') { S.bonus.travel = 2; toast('此后两次赶路，不耗时辰'); }
    if (T.effect === 'talk') { S.bonus.talk = 2; toast('此后两次交谈，不耗时辰'); }
    if (T.effect === 'reveal') { S.flags.reveal = 1; toast('隐伏之物，现形于前'); }
    if (T.effect === 'sight') { S.flags.sight = 1; toast('要紧之物，在你眼中发亮'); }
    if (T.effect === 'mouth') { S.flags.mouth = 1; toast('藏着话的人，会先开口'); }
  }

  /* ───────── 结绳：用手指顺着绳子往下摸，数出结 ───────── */
  function knotsPuzzle() {
    return new Promise(async res => {
      const K = D.KNOTS;
      if (S.flags.knotsDone) { await narrate('梁上的结绳静静垂着。你已经读懂了：祸，起于矿洞往深处挖的那个月。'); hideDialog(); return res(); }
      if (!S.flags.knotsPaid) { S.flags.knotsPaid = 1; spend(1, 'act'); }
      if (mini('untangle')) {
        await narrate('梁上垂着村里记事的结绳。可几根要紧的绳子，被人和一只青白玉镯死死缠成了一团，打了个死结。');
        await narrate('老人说，这是镇物：缠住了绳，就缠住了山下那东西的路。可它也缠住了去铜矿口的路——结不解，谁也下不去。');
        hideDialog();
        await BZ.Mini.untangle({ firstTime: true });
        S.flags.knotsDone = 1;
        AU.gong(false);
        await narrate('结松开了。玉镯"叮"的一声落在你手心里，几根绳子一根根垂直落下。');
        await narrate(K.rule);
        await narrate(K.right);
        addCard('shiri', dlg.querySelector('.text'));
        await narrate('你把这件事记进书里：[[时日]]。玉镯解下来了——去铜矿口的路，通了。');
        hideDialog();
        return res();
      }
      await narrate(K.intro);
      hideDialog();
      $('#scene').classList.add('dim');
      const el = openLayer(`<div class="knots2">
        <div class="mini-title">读 结 绳</div>
        <div class="kn-rule">大结为月，小结为次。<b class="chi">赤绳记祸</b>，<b class="qing">青绳记事</b>。</div>
        <div class="kn-step"></div>
        <div class="cords"></div>
      </div><button class="close-x" style="right:30px;top:100px">×</button>`, 'modal');
      el.style.background = 'rgba(5,4,4,.78)';
      const box = el.querySelector('.cords'), stepEl = el.querySelector('.kn-step');
      let step = 0; // 0：找最早的祸；1：找同月的事
      let earliest = Math.min(...K.cords.filter(c => c.color === 'chi').map(c => c.month));
      const setStep = () => {
        stepEl.innerHTML = step === 0
          ? '<b>一问：</b>祸，最早起于几月？——用手指<b>顺着绳子往下摸</b>，数一数大结，再点选那根<b class="chi">赤绳</b>。'
          : `<b>二问：</b>${earliest} 月里，村里出了什么事？——找出同样打了 ${earliest} 个大结的<b class="qing">青绳</b>，看它系着什么。`;
      };
      setStep();
      K.cords.forEach((c, i) => {
        const d = document.createElement('div');
        d.className = 'cord2 ' + c.color;
        d.style.left = (300 + i * 135) + 'px';
        let knots = '';
        for (let k = 0; k < c.month; k++) knots += `<span class="knot" data-y="${36 + k * 40}" style="top:${36 + k * 40}px"></span>`;
        for (let k = 0; k < (c.n || 0); k++) knots += `<span class="knot small" style="top:${470 - k * 22}px"></span>`;
        d.innerHTML = `<div class="rope">${knots}</div><div class="count"></div>${c.tie ? `<div class="tie">${c.tie}</div>` : ''}`;
        const felt = new Set();
        const countEl = d.querySelector('.count');
        const bigs = [...d.querySelectorAll('.knot:not(.small)')];
        // 摸绳：指针在绳上按下或移动时，经过的结亮起、发出轻响、计数（兼容旋转90°竖屏）
        const feel = e => {
          const y = toStageXY(e).y - stageRect(d).y;
          bigs.forEach((k, idx) => {
            if (!felt.has(idx) && Math.abs(+k.dataset.y - y) < 22) {
              felt.add(idx); k.classList.add('felt');
              AU.clap();
              countEl.textContent = felt.size + ' 结';
              countEl.classList.remove('pop'); void countEl.offsetWidth; countEl.classList.add('pop');
              if (felt.size === bigs.length) { d.classList.add('read'); countEl.textContent = `${bigs.length} 结 · ${bigs.length} 月`; }
            }
          });
        };
        d.addEventListener('pointerdown', feel);
        d.addEventListener('pointermove', feel);
        d.onclick = async () => {
          if (!d.classList.contains('read')) { toast('先顺着这根绳摸到底，数清它的结'); d.classList.add('nudge'); setTimeout(() => d.classList.remove('nudge'), 500); return; }
          if (step === 0) {
            if (c.color !== 'chi') { toast('这是青绳，记的是事。先找祸——赤绳。'); return; }
            if (c.month !== earliest) { toast(`这根赤绳是 ${c.month} 月的祸。还有更早的吗？`); return; }
            AU.gong(false); d.classList.add('chosen');
            step = 1; setStep();
            return;
          }
          if (c.color === 'chi') { toast('这根赤绳记的是祸。要找那个月发生了什么事——青绳。'); return; }
          if (!c.answer) { toast(`系着${c.tie}的青绳：${c.month} 月，${c.what}。${c.month === earliest ? '' : '月份对不上。'}`); return; }
          AU.gong(false); d.classList.add('chosen');
          await wait(700);
          el.remove();
          S.flags.knotsDone = 1;
          $('#scene').classList.remove('dim');
          await narrate(K.right);
          addCard('shiri', dlg.querySelector('.text'));
          await narrate('你把这件事记进书里：[[时日]]。');
          hideDialog();
          res();
        };
        box.appendChild(d);
      });
      el.querySelector('.close-x').onclick = () => { el.remove(); $('#scene').classList.remove('dim'); res(); };
    });
  }

  /* ───────── 散录：庆忌 ───────── */
  async function pondEvent(isQiyu) {
    if (S.flags.qingji) { await narrate(D.LOOKS.pond.text + '池塘里没有动静了。'); hideDialog(); return; }
    const Q = D.QIYU.find(q => q.id === 'qingji');
    if (!isQiyu) {
      if (S.keUsed < Q.from) { await narrate(D.LOOKS.pond.text + '现在还早，泥地里什么也没有。'); hideDialog(); return; }
      if (S.keUsed >= Q.to) { await narrate('涸池静悄悄的。天快亮了，泥缝里那点黄光再也没出现过。'); hideDialog(); return; }
      S.flags.qy_qingji = 1;
    }
    await narrate(D.LOOKS.pond.text);
    AU.drip();
    await narrate('忽然，龟裂的泥地上，有一点黄光一闪——飞快地跑了过去。');
    if (mini('chase')) { hideDialog(); await BZ.Mini.chase({}); }
    showArt(ASSET.creature('qingji'));
    await narrate('一个只有四寸高的小人，穿着黄衣，戴着黄冠，头顶撑着一顶黄色的伞盖，骑着一匹小马，在龟裂的泥地上飞快地奔跑。');
    hideDialog();
    let i;
    for (;;) {
      i = await choice('叫出它的名字？', [{ t: '「庆忌！」' }, { t: '「罔象！」' }, { t: '「夔！」' }, { t: '（先翻一翻书里的残卷）', s: '不耗时辰' }]);
      if (i !== 3) break;
      await openBook('scrolls');
    }
    if (i === 0) {
      AU.gong(false);
      await narrate('小人猛地勒住马，回过头来，冲你作了个揖。');
      await say('庆忌', '史官叫我？有什么差遣？千里之外，我一日便回。', { role: '涸泽之精' });
      await inner('……能替我跑一趟腿吗？');
      await say('庆忌', '去去就来！', { role: '涸泽之精' });
      hideArt();
      S.flags.qingji = 1;
      gainKe(1, '庆忌替你跑了一趟腿：天亮晚一刻');
      saveCodex('qingji', { rec: `${timeLabel()}，于丘下村涸池边呼其名而得。`, date: Date.now() });
      await narrate('《山海辨妖录》里，一页空白的散页上，晕开了一个骑马的小黄人——又收回了一只。');
      toast('《山海辨妖录》散录：庆忌');
    } else {
      hideArt();
      S.flags.qingji = -1;
      await narrate('小人一缩脖子，一溜烟钻进了泥缝，不见了。');
    }
    hideDialog();
  }

  /* ───────── 提灯搜屋 ───────── */
  async function lampSearch() {
    const L = D.LOCATIONS[S.loc], LP = L.lamp;
    if (LP.intro) { await narrate(LP.intro); hideDialog(); }
    const items = LP.items.map(id => {
      const h = L.hots.find(x => x.id === id);
      return { id, rect: h.rect, label: h.label, obj: h.obj ? 'objects/' + h.obj + '.svg' : null, need: LP.need.includes(id) };
    });
    const readIt = async id => {
      S.flags['seen_' + id] = 1;
      const t = D.LOOKS[id].text, must = requiredWords(t).map(w => WORD2CARD[w]).filter(c => !has(c));
      await overLayer(() => narrate(t, { must: must.length ? must : null }));
      hideDialog();
    };
    const r = await BZ.Mini.lamp({
      bg: 'scenes/' + L.scene + '.svg', title: LP.title, sub: LP.sub, radius: 170, items, exitLabel: '放下油灯', onFind: readIt, lights: LP.lights,
    });
    // 找到了却还没读过的（例如一键通关），补读一遍
    for (const id of (r && r.found) || []) if (!S.flags['seen_' + id]) await readIt(id);
    if (LP.need.every(id => S.flags['seen_' + id])) S.flags['lamp_' + S.loc] = 1;
  }

  /* ───────── 铜矿口 ───────── */
  async function mineEvent() {
    if (mini('lamp')) return mineEventLamp();
    S.flags.mineEvent = 1;
    $('#scene').classList.add('dim');
    await narrate('你来到山脚。矿洞口黑洞洞的，往外吹着冷风，带着一股铜锈味。');
    AU.cry(5);
    await narrate('洞深处传来哭声——像婴儿，越来越近。你手里的笔开始发抖。');
    await narrate('洞底有一具被啃了一半的骸骨，腰间挂着一块刻着「铜生」二字的[[铜牌]]。', { must: has('tongpai') ? null : ['tongpai'] });
    $('#scene').classList.add('dark');
    shake(); AU.gong(true);
    await narrate('黑暗中，有什么东西慢慢站了起来。');
    await suiRescue();
  }
  async function suiRescue() {
    await narrate('一道白影扑过来，把你拽到了岩石后面。一只手捂住了你的嘴。');
    if (mini('breath')) {
      await say('绥娘', '（别出声。它看不清，只听得见。）', { p: 'suiniang', role: '南坡的织女' });
      hidePortraits(); hideDialog();
      const r = await BZ.Mini.breath({});
      S.flags.breathHeard = r ? r.heard : 0;
      if (r && !r.ok) await narrate('它扑上岩石的那一刻，你身后猛地张开九道巨大的影子——它尖叫一声，缩回了洞里。');
      else await narrate('哭声贴着岩石绕了一圈，渐渐远了。它退回了洞里。');
    }
    $('#scene').classList.remove('dark');
    showArt(ASSET.creature('jiuweihu_shadow'));
    await narrate('月光下，拽住你的人，是绥娘。她身后的影子，拖着[[九尾]]。');
    hideArt();
    if (!mini('breath')) await say('绥娘', '别出声。它怕光，这会儿还不敢出洞。', { p: 'suiniang', role: '南坡的织女' });
    await say('绥娘', '……你看见了。是，我是狐。', { p: 'suiniang', emo: 'sad', role: '南坡的织女' });
    await say('绥娘', '我的族人感应到这里有吃人的东西，我才来守着。豆子，是我从这洞里抢出来的。', { p: 'suiniang', role: '南坡的织女' });
    if (S.flags.tsBack) {
      await say('绥娘', '它已经不在洞里了。它吃了人，就披上那人的皮——它披着一张人皮，就在你们村里。', { p: 'suiniang', role: '南坡的织女' });
    } else {
      await say('绥娘', '它吃了人，就会披上那人的皮。过不了多久，它就会混进你们村里。', { p: 'suiniang', role: '南坡的织女' });
    }
    await say('绥娘', '我认得出它，可没人会信一只狐狸的话。你会写字——你认得出。', { p: 'suiniang', emo: 'warm', role: '南坡的织女' });
    await say('绥娘', '天快亮了。他们要来烧我了。', { p: 'suiniang', role: '南坡的织女' });
    hidePortraits();
    await narrate('她转身没入夜色。岩壁上，那张巨大的脸，还在月光里盯着你。');
    hideDialog();
    $('#scene').classList.remove('dim');
  }

  // 铜矿口（新）：提灯入洞，灯油有限，哭声越来越近，最后照见它腋下的眼睛
  async function mineEventLamp() {
    const MA = (BZ.ART && BZ.ART.mineLamp) || { sound: { x: 790, y: 500 }, bones: [370, 740, 260, 140], face: [1060, 120, 460, 480], mouth: [600, 300, 380, 420], fox: [110, 210, 380, 430], eyes: [700, 380, 180, 90] };
    S.flags.mineEvent = 1;
    $('#scene').classList.add('dim');
    await narrate('你来到山脚。矿洞口黑洞洞的，往外吹着带铜锈味的冷风。');
    await narrate('你点亮油灯。灯油，只剩一点了。');
    hideDialog();
    const r = await BZ.Mini.lamp({
      bg: 'scenes/mine.svg', title: '烛 照 铜 穴', sub: '灯油有限。照见可疑之物就点它——哭声越响，它离你越近', radius: 150, oil: 50,
      sound: MA.sound, exitLabel: null,
      items: [
        { id: 'bones', rect: MA.bones, label: '地上的骨头', obj: 'objects/bones.svg' },
        { id: 'face', rect: MA.face, label: '岩壁上的巨脸' },
        { id: 'mouth', rect: MA.mouth, label: '矿洞口' },
        { id: 'fox', rect: MA.fox, label: '岩壁上的影子', obj: 'creatures/jiuweihu_shadow.svg', stare: 1.1 },
        { id: 'deep', rect: MA.eyes, label: '矿洞最深处', stare: 1.5, after: ['mouth'], auto: true, need: true },
      ],
      onFind: async id => {
        if (id === 'deep') {
          S.flags.seen_deep = 1;
          await overLayer(() => narrate('灯光照到矿洞最深处：一盏摔裂的矿灯，一具被啃了一半的骸骨。骸骨腰间，挂着一块刻着「铜生」二字的[[铜牌]]。', { must: has('tongpai') ? null : ['tongpai'] }));
          hideDialog();
          return 'end';
        }
        if (id === 'fox') {
          S.flags.foxShadow = 1;
          await overLayer(() => narrate('灯光扫过岩壁——墙上忽然映出一道狐狸的影子，身后拖着九条尾巴。一晃，就不见了。'));
          await overLayer(() => inner('（是她？……南坡那个女人，夜里到矿口来做什么？可是哭声——明明是从洞里来的。）'));
          hideDialog();
          return;
        }
        S.flags['seen_' + id] = 1;
        await overLayer(() => narrate(D.LOOKS[id].text));
        hideDialog();
      },
    });
    if (!has('tongpai')) {
      if (r && r.oilOut) await narrate('灯快灭的时候，你摸到矿洞最深处：一具被啃了一半的骸骨，腰间挂着一块刻着「铜生」二字的[[铜牌]]。', { must: ['tongpai'] });
      else addCardAt('tongpai', 800, 420);
    }
    AU.cry(4);
    await narrate('哭声，越来越近了。像婴儿，就在你身后的黑暗里。');
    $('#scene').classList.add('dark');
    shake(); AU.gong(true);
    await narrate('黑暗里有什么东西慢慢站了起来，两只手夹在胳膊底下，朝你歪了歪头。');
    await suiRescue();
  }

  /* ───────── 卯时 · 当众陈词 ───────── */
  // 村人一条条指控绥娘，玩家拖字卡反驳。驳错一次，众人不信你，墨少一滴。
  const cleared = O => (O.clearedBy || []).some(([who, i]) => ((S.cxBroken || {})[who] || []).includes(i));
  const openObjections = () => D.OBJECTIONS.filter(O => !cleared(O));
  function debate(list) {
    return new Promise(res => {
      const OB = list || openObjections();
      if (!OB.length) return res('ok');
      let i = 0, busy = false;
      const el = openLayer(`<div class="debate">
        <div class="db-torches">${OB.map(() => '<i class="torch"></i>').join('')}</div>
        <div class="db-head">当 众 陈 词<small>标红的是说不通的地方。从右边「已收集」里点一张能驳倒它的</small></div>
        <div class="db-stmt"><div class="who"></div><div class="txt"></div></div>
        <div class="db-reply"></div>
        ${AI.ready() ? `<div class="db-say"><input type="text" maxlength="140" placeholder="打字陈词：用你亲眼所见的东西驳他。点下面的字卡可以引用。"><button class="btn red db-go">陈 词</button></div>` : ''}
        <div class="db-ink"></div>
        <div class="db-cards"><div class="dbc-head">已收集<small>点一张，当众出示</small></div><div class="dbc-list"></div></div>
        <button class="btn db-skip">无言以对（扣一滴墨）</button>
      </div>`, 'debatewrap');
      el.style.position = 'absolute'; el.style.inset = '0';
      const aiMode = AI.ready();
      if (aiMode) {
        el.querySelector('.debate').classList.add('ai');
        el.querySelector('.db-head small').textContent = '标红的是说不通的地方。打字说出你的道理（要有凭据），或者从右边点一张出示';
      }
      let tries = 0, hist = [];
      const stmt = el.querySelector('.db-stmt'), reply = el.querySelector('.db-reply');
      const drawInk = () => { el.querySelector('.db-ink').textContent = `墨尚余 ${S.ink} 滴 · 驳错一次，众人便少信你一分`; updateHUD(); };
      const show = () => {
        const O = OB[i];
        setPortrait(O.who, 'right', 'angry');
        stmt.querySelector('.who').textContent = O.name;
        const t = stmt.querySelector('.txt');
        // 一段一段飘进来，破绽亮起
        t.innerHTML = '「' + O.text.split(/(\{\{.+?\}\})/).map((seg, k) => {
          const m = seg.match(/^\{\{(.+)\}\}$/);
          return m ? `<span class="wk" data-w="${esc(m[1])}" style="animation-delay:${k * .18}s">${esc(m[1])}</span>`
                   : `<span class="sg" style="animation-delay:${k * .18}s">${esc(seg)}</span>`;
        }).join('') + '」';
        stmt.classList.remove('in', 'broken'); void stmt.offsetWidth; stmt.classList.add('in');
        AU.clap();
        const myI = i;
        setTimeout(() => { if (i === myI && el.isConnected) BZ.Voice.play(O.who, O.text); }, 220);
        if (i === 0 && !S.flags.dbTaught) { S.flags.dbTaught = 1; setTimeout(() => meme('chigua', '全村人都围过来了。'), 2500); }
        reply.className = 'db-reply';
        tries = 0; hist = [];
        drawInk();
      };
      const lose = async msg => {
        S.ink--; S.inkSpent++; AU.drip(); drawInk();
        reply.className = 'db-reply on wrong'; reply.textContent = msg;
        stmt.classList.remove('wrong'); void stmt.offsetWidth; stmt.classList.add('wrong');
        if (S.ink <= 0) { await wait(1500); el.remove(); res('out'); return true; }
        return false;
      };
      const next = async () => {
        el.querySelectorAll('.torch')[i].classList.add('out');
        i++;
        await wait(1500);
        if (i >= OB.length) { el.remove(); res('ok'); return; }
        show();
      };
      async function drop(card) {
        if (busy) return;
        busy = true;
        const O = OB[i];
        const word = D.CARDS[card].word;
        if (card === 'meinv') meme('ningmeng', '"长得好看"，算不得罪证。');
        if (D.OBJECTION_TRAPS[card]) {
          setPortrait(O.who, 'right', 'angry');
          if (await lose(`（你说出「${word}」）` + D.OBJECTION_TRAPS[card])) return;
          busy = false; return;
        }
        if (O.accept.includes(card)) { await win(card, O.ok, O.after); busy = false; return; }
        if ((O.half || []).includes(card)) {
          // 说到了边上，还差一步——不扣墨
          AU.clap();
          reply.className = 'db-reply on half';
          reply.textContent = `（你出示「${word}」）众人面面相觑：「那又怎样？」——光有这一件还不够。看看右边的推论：它和别的事合在一起，才说明得了问题。`;
          busy = false; return;
        }
        setPortrait(O.who, 'right', 'angry');
        if (await lose(`（你出示「${word}」）人群里有人嗤笑：「这算什么？」`)) return;
        busy = false;
      }
      async function win(card, meText, themText) {
        const O = OB[i];
        stmt.querySelectorAll('.wk').forEach(x => x.classList.add('hit'));
        BZ.Voice.stop();
        AU.gong(false); shake();
        stage.insertAdjacentHTML('beforeend', '<div class="pozhan bo"><b>驳</b></div>');
        setTimeout(() => { const p = $('.pozhan'); if (p) p.remove(); }, 1800);
        stmt.classList.add('broken');
        reply.className = 'db-reply on ok';
        reply.innerHTML = `<div class="me">${esc(meText)}</div><div class="them">${esc(O.name)}：${esc(themText)}</div>`;
        // 锣声先落，再完整念完阿契的话和对方的回应（不再被 9 秒上限截断）
        await wait(450);
        const v1 = await BZ.Voice.playAndWait('aqi', meText);
        if (!v1.played && !v1.aborted) await wait(1600);
        const v2 = await BZ.Voice.playAndWait(O.who, themText);
        if (!v2.played && !v2.aborted) await wait(1200);
        setEmo('sad');
        setPortrait(O.who, 'right', 'sad');
        S.log.push({ rebut: O.name, rcard: card, at: '卯时' });
        await wait(aiMode ? 1600 : 0);
        await next();
      }

      /* 打字陈词（接了 AI 才有）：AI 判这段话驳没驳倒，再用手里的证据复核一遍——光嘴上说"众人都信了"没用 */
      async function speak() {
        const inp = el.querySelector('.db-say input');
        const said = inp.value.trim();
        if (busy || !said) return;
        busy = true; inp.disabled = true;
        const O = OB[i];
        reply.className = 'db-reply on'; reply.textContent = '众人屏住了气……';
        let out = null;
        try {
          out = await AI.debateJudge({
            who: O.name, accusation: O.text.replace(/\{\{|\}\}/g, ''),
            points: [{ phrase: (O.text.match(/\{\{(.+?)\}\}/g) || []).map(x => x.slice(2, -2)).join('、'), valid: O.accept.map(a => D.CARDS[a].desc).join('；或者：') }],
            evidence: S.cards.map(c => ({ id: c, word: D.CARDS[c].word, desc: D.CARDS[c].desc })),
            said, history: hist,
          });
        } catch (e) {
          // 把真正的原因摆出来：是没连上，不是你说得不对
          console.warn('[嘴炮回退]', e);
          const why = e && e.message ? String(e.message) : '不明原因';
          reply.className = 'db-reply on wrong';
          reply.innerHTML = `<div class="me">没能连上 AI：${esc(why)}</div><div class="them">这一句不算，墨也没扣。可以再说一次，或者从右边直接点一张出示。</div>`;
          toast('AI 没连上：' + why);
          busy = false; inp.disabled = false; return;
        }
        hist.push({ role: 'user', content: said }, { role: 'assistant', content: JSON.stringify(out) });
        inp.value = ''; inp.disabled = false;
        // 复核：被驳的那一处要存在；用到的证据必须真在手里，而且正是驳倒它要的那张推论，或者推出它的那两张字卡
        const cited = new Set(out.evidence.filter(has));
        S.cards.forEach(c => { if (said.includes(D.CARDS[c].word)) cited.add(c); });
        let card = null;
        if (out.verdict === 'rebut') {
          const acc = O.accept;
          card = acc.find(a => cited.has(a));
          if (!card) card = acc.find(a => D.CARDS[a].lun && D.CARDS[a].from.some(([x, y]) => cited.has(x) && cited.has(y)));
          if (card && !has(card)) { S.lunFrom = S.lunFrom || {}; S.lunFrom[card] = D.CARDS[card].from.find(([x, y]) => cited.has(x) && cited.has(y)); addCard(card, null, true); }
        }
        if (card) { await win(card, '「' + said + '」', out.reply || O.after); busy = false; return; }
        setPortrait(O.who, 'right', 'angry');
        if (out.verdict === 'harm' || [...cited].some(c => D.OBJECTION_TRAPS[c])) {
          if (await lose(`${O.name}：${out.reply}　${out.crowd ? '（' + out.crowd + '）' : ''}`)) return;
          busy = false; return;
        }
        tries++;
        if (tries >= 3) {
          if (await lose(`你说了三回，众人越听越不耐烦。${O.name}：${out.reply}`)) return;
          await next(); busy = false; return;
        }
        reply.className = 'db-reply on half';
        reply.textContent = `${O.name}：${out.reply}　${out.crowd ? '（' + out.crowd + '）' : ''}——空口无凭，拿出你看见的东西来。（还能说 ${3 - tries} 回）`;
        busy = false;
      }
      if (aiMode) {
        el.querySelector('.db-go').onclick = speak;
        el.querySelector('.db-say input').addEventListener('keydown', e => { if (e.key === 'Enter') speak(); });
      }

      const skipBtn = el.querySelector('.db-skip');
      let skipArm = 0;
      skipBtn.onclick = async () => {
        if (busy) return;
        // 防手机误触：要再点一次才算
        if (Date.now() - skipArm > 3000) {
          skipArm = Date.now();
          skipBtn.textContent = '真的不说了？再点一次（扣一滴墨）';
          skipBtn.classList.add('armed');
          setTimeout(() => { if (Date.now() - skipArm >= 3000) { skipBtn.textContent = '无言以对（扣一滴墨）'; skipBtn.classList.remove('armed'); } }, 3100);
          return;
        }
        skipArm = 0; skipBtn.textContent = '无言以对（扣一滴墨）'; skipBtn.classList.remove('armed');
        busy = true;
        if (await lose('你张了张嘴，什么也没说出来。人群更躁动了。')) return;
        await next();
        busy = false;
      };
      // 右边固定一栏：推论在上、线索在下，点哪张就出示哪张——左边那句指控一直看得见
      const cardBox = el.querySelector('.dbc-list');
      const drawCards = () => {
        const lun = S.cards.filter(isLun), plain = S.cards.filter(c => !isLun(c));
        const item = c => `<div class="dbc${isLun(c) ? ' lun' : ''}" data-card="${c}"><b>${esc(D.CARDS[c].word)}</b><p>${esc(D.CARDS[c].desc)}</p></div>`;
        cardBox.innerHTML = (lun.length ? `<div class="dbc-sec">推 论<small>两件事合起来的道理，最有分量</small></div>${lun.map(item).join('')}` : '')
          + `<div class="dbc-sec">线 索</div>${plain.map(item).join('') || '<div class="dbc-none">还没有线索</div>'}`;
        cardBox.querySelectorAll('.dbc').forEach(d => d.onclick = () => {
          if (busy) return;
          cardBox.querySelectorAll('.dbc.on').forEach(x => x.classList.remove('on'));
          d.classList.add('on');
          AU.clap();
          drop(d.dataset.card);
        });
      };
      drawCards();
      show();
    });
  }

  /* ───────── 卯时 · 呼名 ───────── */
  async function finale() {
    S.busy = true;
    layer.querySelectorAll('.talkwrap, .crosswrap').forEach(e => e.remove());
    await actBreak(4);
    finaleSnap = JSON.stringify(Object.assign({}, S, { busy: false, retry: 0, retryAt: null }));
    S.retry = 0;
    S.flags.finale = 1;
    AU.bgm('bgm_trial');
    clearSave();
    await fade(() => {
      S.loc = 'road';
      setScene('road', ['dawn']);
      $('#loc-name').textContent = '村口';
      hidePortraits(); updateHUD();
    });
    AU.gong(true);
    await narrate('卯时。天边泛起鱼肚白。全村人举着火把聚到村口，绥娘被绑在柴堆前。铜生站在人群最前头。');
    await say('老桑', '就是她！点火！', { p: 'laosang', side: 'right', emo: 'angry', role: '里正' });
    await inner('（等一等——）');
    const left = openObjections().length, done = D.OBJECTIONS.length - left;
    if (!left) {
      await inner('（这一夜，他们的话，我都已经当面一一拆穿过了。）');
      await narrate('你把夜里问出来的实话，一句一句说给众人听。人群静了下来，老桑手里的火把，慢慢垂了下去。');
    } else {
      await inner(done ? `（有 ${done} 条，夜里已经当面拆穿过了。剩下的，现在说清楚。）` : '（不能让他们烧错了人。先替她把话说清楚。）');
    }
    hideDialog();
    let r = await debate();
    hidePortraits();
    if (r === 'out') return endingShi();
    await say('老桑', '……那你说，夜夜哭的、吃人的，到底是谁？', { p: 'laosang', side: 'right', emo: 'sad', role: '里正' });
    hideDialog(); hidePortraits();

    // 当众指认
    const SUS = [['suiniang', '南坡的绥娘'], ['tongsheng', '回来的铜生'], ['laoye', '铜匠老冶'], ['aheng', '采药的阿蘅']];
    const k = await choice('它就在你们中间。——你指向谁？', SUS.map(([, t]) => ({ t })));
    const who = SUS[k][0];
    S.log.push({ accuse: SUS[k][1], at: '卯时' });
    if (who === 'suiniang') return endingYuan(true);
    if (who !== 'tongsheng') return endingCuo(SUS[k][1]);

    await narrate('你转过身，指向人群最前头的那个年轻人。');
    await inner('「是他。」');
    await narrate('人群一下子安静了。铜生脸上的笑，一点也没变。');
    hideDialog();
    r = await debate(D.OBJECTIONS2);
    hidePortraits();
    if (r === 'out') return endingShi();

    // 抬起胳膊
    await narrate('「抬起胳膊来。」你说。');
    await narrate('铜生没有动。老冶颤着手，去拉儿子的胳膊——');
    $('#scene').classList.add('dark');
    shake(); AU.gong(true);
    await wait(1400);
    AU.cry(3);
    await narrate('两条胳膊慢慢抬了起来。两边的胳肢窝底下，各睁开了一只眼睛。');
    await narrate('它笑了。嗓子里，是婴儿的哭声。');
    $('#scene').classList.remove('dark');
    if (!has('yexia')) addCardAt('yexia', 800, 420);
    await baize('名定其形。把你看见的写下来，再当众叫出它的名字。');
    hideDialog();

    for (;;) {
      const r = await openBook('page', { finale: true });
      if (!r || !r.call) continue;
      const name = r.call, nm = D.NAMES.find(n => n.id === name).name;
      S.log.push({ call: nm, at: timeLabel() });
      // 亲手落笔，再当众呼名
      if (mini('trace')) { const t = await BZ.Mini.trace({ text: nm }); S.traceQ = t && t.quality; }
      // 只有名与形都对时，才有它被扯回书里的剪影
      if (mini('call')) await BZ.Mini.call({ name: nm, beast: name === 'paoxiao' && countCorrect() >= D.PAGE.needForName });
      if (name === 'jiuweihu') return endingYuan(false);
      if (name === 'paoxiao' && countCorrect() >= D.PAGE.needForName) return endingZheng();
      S.ink--; S.inkSpent++; updateHUD(); AU.drip();
      if (!mini('call')) await inner(`「${nm}！」`);
      { const left = Object.keys(D.MEMES).filter(k => !(S.memes || []).includes(k)); if (left.length) meme(left[Math.floor(Math.random() * left.length)], '名字写错了。书页一抖，蹦出来的却是这么个东西。'); }
      if (name === 'paoxiao') {
        await narrate('它的身子晃了一下，又站稳了。');
        await baize('名虽对，形未明。名定其形——形写不准，名便立不住。再看看你的书页。');
      } else {
        const wrongArt = BZ.ART && BZ.ART.beasts && BZ.ART.beasts.includes(name) ? ASSET.creature(name) : null;
        if (wrongArt) { hidePortraits(); showArt(wrongArt); await narrate(`书页上浮出一只${nm}的影子——它和你见到的，一点也对不上。影子一晃，散了。`); hideArt(); }
        await narrate('它歪着头看你，咧嘴笑了。人群开始往后退。');
        await baize('名与形不合。再看看残卷，再看看你的字卡。');
      }
      hideDialog();
      if (S.ink <= 0) return endingShi();
    }
  }

  async function endingZheng() {
    AU.bgm('bgm_end');
    if (!mini('call')) await inner('「狍鸮！」');
    AU.gong(true); shake();
    $('#scene').classList.add('dark');
    await narrate('它尖啸一声。铜生的脸像一张泡湿的纸，从它头上滑了下来。');
    hidePortraits();
    $('#scene').classList.remove('dark');
    showArt(ASSET.creature('paoxiao'));
    AU.cry(3);
    await narrate('羊身，人面，目在腋下，虎齿人爪。');
    shake();
    $('#center-art').classList.add('suck');
    AU.gong(true);
    await narrate('你落下它的名字。它化作一道墨痕，嘶叫着，被一寸一寸吸回了书里。');
    hideArt(); $('#center-art').classList.remove('suck');
    await say('老冶', '……铜生。', { p: 'laoye', side: 'right', emo: 'sad', role: '铜匠 · 管铜矿' });
    await say('老桑', '……不是狐。', { p: 'laosang', side: 'right', emo: 'sad', role: '里正' });
    await narrate('有人解开了柴堆上的绳子。豆子从人群里钻出来，扑向绥娘：「姐姐！」');
    await say('绥娘', '你看清了。', { p: 'suiniang', emo: 'warm', role: '南坡的织女' });
    await say('绥娘', '那么——你要怎么写我？', { p: 'suiniang', role: '南坡的织女' });
    hideDialog();
    const i = await fuluPage();   // 0 如实而书 / 1 依经而书 / 2 不书
    hidePortraits();               // 副录页把绥娘立在右边，收掉再接对白，免得左右各一个
    S.sui = ['rui', 'yao', 'none'][i];
    if (i === 0) {
      AU.brush();
      await inner('九尾。其音如婴儿，不食人，救婴孩。');
      await say('绥娘', '……多谢。', { p: 'suiniang', emo: 'warm', role: '南坡的织女' });
      saveCodex('jiuweihu_rui', { rec: D.CODEX.jiuweihu_rui.rec, date: Date.now() });
    } else if (i === 1) {
      AU.brush();
      await inner('九尾。能食人。');
      await say('绥娘', '……经上，是这么写的。', { p: 'suiniang', emo: 'sad', role: '南坡的织女' });
      saveCodex('jiuweihu_yao', { rec: D.CODEX.jiuweihu_yao.rec, date: Date.now() });
    } else {
      await narrate('你合上了书。');
      await say('绥娘', '有些名字，不写下来，才是自由的。', { p: 'suiniang', emo: 'warm', role: '南坡的织女' });
    }
    hidePortraits();
    await narrate('她走到溪边，涉水而过。晨光里，她化作一只白狐——过溪的时候，尾巴尖沾湿了。');
    hideDialog();

    // 正名书页与图赞
    const zan = await makeZan();
    const rec = recordText();
    saveCodex('paoxiao', { zan: zan.lines, zanBy: zan.by, rec, date: Date.now() });
    AU.gong(false);
    await openCodexPage('paoxiao', { zan: zan.lines, zanBy: zan.by, rec });
    await sublimation();
  }

  /* 副录 · 九尾狐：书页自己誊好了经文。拿证据改掉「能食人」，或照经落印，或合上书 */
  const FULU_PROOF = ['jiejie', 'xiaoxie', 'jiuzi', 'songhui', 'shouxue'];
  function fuluPage() {
    setPortrait('suiniang', 'right', 'calm');
    return new Promise(res => {
      const el = openLayer(`<div class="fulu">
        <div class="fl-head">副 录 · 九 尾 狐<small>书页自己誊好了经文。你亲眼所见的，是这样吗？</small></div>
        <div class="fl-sheet"><div class="fl-text">
          <span class="src">《山海经·南山经》</span>青丘之山，有兽焉，其状如狐而九尾，其音如婴儿，<span class="neng">能食人</span><span class="fix"></span>；食者不蛊。
        </div><div class="fl-seal">录</div></div>
        <div class="fl-side">
          <p>把能为她作证的字卡，拖到「能食人」上——改写它。</p>
          <button class="btn fl-yao">依经落印</button>
          <button class="btn fl-none">合上书，不写她</button>
        </div>
        <div class="traylabel fl-label">字卡匣</div>
        <div class="tray fltray"></div>
      </div>`, 'fuluwrap');
      el.style.position = 'absolute'; el.style.inset = '0';
      const neng = el.querySelector('.neng'), sheet = el.querySelector('.fl-sheet');
      let busy = false;
      const end = async (k, ms) => { busy = true; await wait(ms); el.remove(); res(k); };
      async function drop(card) {
        if (busy) return;
        if (!FULU_PROOF.includes(card)) {
          AU.drip();
          neng.classList.remove('nope'); void neng.offsetWidth; neng.classList.add('nope');
          toast(`「${D.CARDS[card].word}」证明不了她不食人`);
          return;
        }
        busy = true;
        AU.brush();
        neng.classList.add('struck');
        await wait(600);
        const fix = el.querySelector('.fix');
        const fixTxt = '不食人，救婴孩';
        for (let n = 0; n < fixTxt.length; n++) { fix.textContent += fixTxt[n]; if (n === 0 || n === fixTxt.length - 1) AU.clap(); await wait(140); }
        end(0, 1400);
      }
      el.querySelector('.fl-yao').onclick = () => {
        if (busy) return;
        AU.gong(false);
        sheet.classList.add('sealed');
        end(1, 1500);
      };
      el.querySelector('.fl-none').onclick = () => {
        if (busy) return;
        AU.clap();
        sheet.classList.add('closed');
        end(2, 900);
      };
      cardTray(el.querySelector('.fltray'), {
        targets: () => [{ el: neng, drop }],
        onClick: c => toast(`「${D.CARDS[c].word}」：${D.CARDS[c].desc}`),
      });
      if (!S.cards.some(c => FULU_PROOF.includes(c))) el.querySelector('.fl-side p').textContent = '你手里没有能为她作证的字卡。';
    });
  }

  function recordText() {
    const cards = S.cards.filter(c => Object.values(D.PAGE.answers).includes(c)).map(c => {
      const l = S.log.find(x => x.card === c);
      return `「${D.CARDS[c].word}」得于${l ? l.loc || '途中' : ''}`;
    });
    return `卷一 · 丘下村。${cards.join('，')}。${S.gua ? `子夜起卦，得${S.gua}。` : ''}${S.flags.knotsDone ? '读结绳，知祸起之时。' : ''}卯时当众呼名${S.inkSpent ? `，误呼${S.inkSpent}次` : ''}。`;
  }

  async function makeZan() {
    const Z = D.ZAN;
    const offline = [Z.open[0], Z.open[1], Z.traits[0], Z.traits[1], S.gua ? Z.gua[S.gua] : Z.knot, Z.sui[S.sui || 'none'], Z.close[0], Z.close[1]];
    if (!AI.ready()) return { lines: offline, by: '剧本' };
    const el = openLayer('<div class="loading"><span class="brushing">✒</span> 白泽毫正在依你这一夜的经历落笔……</div>');
    try {
      const story = [
        '精怪：狍鸮（《山海经·北山经》：钩吾之山，其上多玉，其下多铜。有兽焉，其状如羊身人面，其目在腋下，虎齿人爪，其音如婴儿，是食人。郭璞注：为物贪惏，食人未尽，还害其身）。它是从《山海辨妖录》里逃出去的，被阿契写下名字收回了书中。',
        '这一夜的经过：',
        ...S.log.map(l => l.card ? `- ${l.at}，在${l.loc || '途中'}圈下「${D.CARDS[l.card].word}」` : l.gua ? `- ${l.at}，子夜起卦，得${l.gua}卦` : l.call ? `- ${l.at}，当众呼名「${l.call}」` : l.rebut ? `- 卯时，当众以「${D.CARDS[l.rcard].word}」驳倒${l.rebut}` : ''),
        S.flags.knotsDone ? '- 在祠堂读懂结绳，知道祸起于铜矿深挖之月。' : '',
        S.flags.qingji === 1 ? '- 在涸池边叫出了庆忌的名字。' : '',
        `- 结局：它吃了铜生，披着铜生的人皮混进村里；卯时当众驳倒众人、指认它，呼出真名，人皮剥落，狍鸮被收回书中。南坡的九尾狐绥娘，阿契选择${{ rui: '如实记为不食人、救婴孩', yao: '依经记为能食人', none: '不写下她的名字' }[S.sui]}。`,
      ].filter(Boolean).join('\n');
      const lines = await AI.writeZan(story);
      el.remove();
      return { lines, by: 'AI' };
    } catch (e) {
      console.warn('[图赞回退剧本]', e.message);
      el.remove();
      return { lines: offline, by: '剧本' };
    }
  }

  function hexHTML(bits, dimTop) {
    return `<div class="hexa">${bits.map((b, i) => `<div class="yao ${b ? 'yang' : 'yin'} ${dimTop && i >= 3 ? 'dim' : ''}"><i></i>${b ? '' : '<i></i>'}</div>`).join('')}</div>`;
  }
  function showHex(bits, name, dimTop) {
    const old = $('#hexlayer'); if (old) old.remove();
    const el = document.createElement('div');
    el.id = 'hexlayer';
    el.className = 'hexwrap';
    el.style.zIndex = 6;
    el.innerHTML = hexHTML(bits, dimTop) + (name ? `<div class="hn">${name}</div>` : '');
    stage.appendChild(el);
  }
  const hideHex = () => { const o = $('#hexlayer'); if (o) o.remove(); };

  async function sublimation() {
    $('#hud').classList.add('hidden'); hidePortraits(); hideDialog();
    if (BZ.Cine) await BZ.Cine.play('outro', stage);
    await fade(() => { setScene('tent', ['dim']); hidePortraits(); $('#loc-name').textContent = ''; $('#hud').classList.add('hidden'); });
    await say('白泽', '我说过一万一千五百二十个名字。今天是第一次，有人先看清了，才写下来。', { p: 'baize', side: 'right' });
    hidePortraits();
    showHex([0, 1, 0, 1, 0, 1], '未 济');
    AU.gong(false);
    await baize('这一卦叫「未济」：一只小狐狸过河，快到岸时，打湿了尾巴。');
    if (S.sui !== 'yao') await inner('……她过溪的时候，尾巴尖也湿了。');
    else await baize('你照着经书写了她。字没有错，可那不是这一夜发生的事。');
    hideHex();
    await narrate('白泽抚过书页上新收回的那一只。它额上那只一直闭着的竖眼，微微睁开了一条缝。');
    await say('白泽', '……我好像，也能看见一点了。等你把它们一只一只收回来，这部书，还归你掌。', { p: 'baize_open', side: 'right' });
    hideDialog();
    await playCoda('zheng');
    endCard('卷一 · 钩吾诡兽 · 完', '笔有千钧。看清了，再落笔。', `《山海辨妖录》已收回 ${recovered()} 只逸兽 · 卷二 · 待续`);
  }

  async function endingYuan(accused) {
    AU.bgm('bgm_sad');
    if (!accused && !mini('call')) await inner('「九尾狐！」');
    AU.gong(true);
    hidePortraits();
    if (accused) {
      await narrate('你指向了柴堆前的绥娘。');
      await narrate('她没有挣扎，只是看着你。老桑把火把扔进了柴堆。');
    }
    showArt(ASSET.creature('jiuweihu_shadow'));
    await narrate('火光里，绥娘身后的影子猛地裂成了九道。人群尖叫起来，火把一齐压了上去。');
    hideArt();
    await narrate('人群里，铜生咧开嘴笑了。笑声里，带着一点奶声。');
    saveCodex('jiuweihu_yao', { rec: '卷一 · 丘下村。卯时当众指认南坡之女为妖，众人以火逐之。', date: Date.now() });
    await fade(() => { setScene('village', ['dark']); });
    await narrate('第二天夜里——');
    AU.cry(5);
    await narrate('丘下村的哭声，照样响了起来。');
    await fade(() => { setScene('tent', ['dim']); $('#hud').classList.add('hidden'); $('#loc-name').textContent = ''; });
    await say('白泽', '……', { p: 'baize', side: 'right' });
    await say('白泽', '名字已经写下了。从此千年，世人说起狐，便只记得一个"妖"字。', { p: 'baize', side: 'right' });
    hidePortraits();
    showHex([0, 1, 0, 0, 1, 0], '习 坎');
    await baize('习坎，重险也。初六：习坎，入于坎窞，凶。——险上加险，掉进了坑中之坑。');
    hideHex();
    await narrate('后来，有了妲己，有了千千万万个狐妖的故事。');
    hideDialog();
    await playCoda('yuan');
    endCard('卷一 · 冤名', '被写下，就是被定义。', '重读此卷，看清了，再落笔。');
  }

  // 错认：指错了人，它趁乱跑进了山里
  async function endingCuo(whoName) {
    AU.bgm('bgm_sad');
    hidePortraits();
    await narrate(`你指向了${whoName}。人群一阵哗然，火把转了方向。`);
    await narrate('就在众人推搡的时候，铜生悄悄退出了人群。等有人想起他，山道上只剩一串脚印——往深山里去了。');
    await fade(() => { setScene('village', ['dawn']); });
    await narrate('那天以后，丘下村再没听见过哭声。可钩吾山那边的村子，开始丢羊、丢孩子了。');
    await fade(() => { setScene('tent', ['dim']); $('#hud').classList.add('hidden'); $('#loc-name').textContent = ''; });
    await say('白泽', '你指错了人。它就站在你面前，你却没有看清。', { p: 'baize', side: 'right' });
    hidePortraits();
    showHex([0, 0, 1, 1, 1, 1], '遯');
    await baize('遯者，退也，逃也。——它退进了山里。逃进山里的，不会自己回到书上。');
    hideHex();
    await narrate('这一页，依旧空白。');
    hideDialog();
    await playCoda('cuo');
    endCard('卷一 · 错认', '它逃进了深山，这一页依旧空白。', '重读此卷。它就在你们中间。');
  }

  async function endingShi() {
    AU.bgm('bgm_sad');
    await narrate('墨尽了。');
    await fade(() => { setScene('village', ['dawn']); hidePortraits(); });
    await narrate('天亮了。没人再听你说话，火把扔进了柴堆。火光里，一道白影一闪，绥娘不知去向。人群里，铜生笑了。');
    await fade(() => { setScene('tent', ['dim']); $('#hud').classList.add('hidden'); $('#loc-name').textContent = ''; });
    await say('白泽', '名不正，则言不顺。', { p: 'baize', side: 'right' });
    hidePortraits();
    showHex([0, 1, 0, 0, 0, 1], '蒙');
    await baize('蒙：初筮告，再三渎，渎则不告。——一问再问，乱问乱答，天地便不再回答你了。');
    hideHex();
    await narrate('这一页，依旧空白。');
    hideDialog();
    await playCoda('shi');
    endCard('卷一 · 失名', '这一页，依旧空白。它还在外面。', '重读此卷。');
  }

  /* 尾声：四个结局之后，从故事里站出来对玩家说几句话，再出结局卡 */
  async function playCoda(kind) {
    if (!BZ.Cine || !BZ.Cine.SCRIPTS || !BZ.Cine.SCRIPTS.coda) return;
    hideDialog(); hidePortraits(); hideArt(); hideHex();
    $('#hud').classList.add('hidden');
    BZ.Voice.stop(); if (AU.stopSfx) AU.stopSfx();
    await BZ.Cine.play('coda', stage, kind);
  }

  // 收回了几只逸兽（跨局累计，存在图鉴里）
  const recovered = () => ['paoxiao', 'qingji'].filter(k => loadCodex()[k]).length;
  function endCard(l2, l3, l4) {
    const fail = !l2.includes('完');
    S.flags.over = 1;
    clearSave();
    hideDialog(); hidePortraits(); hideArt();
    $('#hud').classList.add('hidden');
    const el = openLayer(`<div class="endcard">
      <div class="l1">《山海辨妖录》 已录 ${codexCount()} / 11520</div>
      <div class="l2">${esc(l2)}</div><div class="l3">${esc(l3)}</div><div class="l4">${esc(l4)}</div>
      ${D.TRUTH && !l2.includes('完') ? `<div class="l5">这一局拼出了 ${(S.truth || []).length} / ${D.TRUTH.length} 块真相</div>` : ''}
      ${fail && finaleSnap ? `<div class="l6">不用从头再来：回到天亮前，补上漏掉的线索，再当众说一次。</div>` : ''}
      <div class="btns">${fail && finaleSnap ? '<button class="btn red retry">回到夜里 · 补齐线索</button><button class="btn again">从头重读</button>' : '<button class="btn red again">重读此卷</button>'}<button class="btn codex">翻看图鉴</button><button class="btn home">回到卷首</button></div></div>`, 'modal');
    el.style.background = '#000';
    el.querySelector('.again').onclick = () => { el.remove(); startGame(true); };
    const rb = el.querySelector('.retry');
    if (rb) rb.onclick = () => { el.remove(); startRetry(); };
    el.querySelector('.codex').onclick = () => openBook('codex');
    el.querySelector('.home').onclick = () => { el.remove(); titleScreen(); };
  }

  /* ───────── 补线：结局没成，不用从头来——回到天亮前，系统把漏掉的线索列出来，一键赶过去补 ─────────
   * 卯时开审前存了快照（finaleSnap）；补线时不耗时辰；清单按"还缺的真相"和"公审驳不倒的那几句"算出来。 */
  let finaleSnap = null;
  // 每张基础字卡在哪儿拿：loc 地点，tid 场景里要去的人或物，ev 要补放的剧情
  const CARD_AT = {
    dong: { loc: 'road', tid: 'douzi', how: '问豆子前天去了哪儿' }, jiejie: { loc: 'road', tid: 'douzi', how: '问豆子是怎么出来的' },
    buzha: { loc: 'road', tid: 'douzi', how: '铜生回来后，再找豆子说话' },
    renzhao: { loc: 'hunter', tid: 'rubbing', how: '擦净墙上的拓片' },
    baimao: { loc: 'weave', tid: () => S.flags.lamp_weave ? 'hair' : 'lamp', how: '提灯照织机' }, xiaoxie: { loc: 'weave', tid: () => S.flags.lamp_weave ? 'shoe' : 'lamp', how: '提灯照火塘边' },
    yinghai: { loc: 'stream', tid: 'aheng', how: '问阿蘅那天夜里看见了什么' }, yu: { loc: 'stream', tid: 'jade', how: '捞起水里的石头' },
    shanxia: { loc: 'stream', tid: 'upstream', how: '顺溪水往上游走' },
    shiwei: { loc: 'stream', ev: 'rushui', how: '溪边夜里的白影（奇遇）' },
    shiri: { loc: 'shrine', tid: 'knots', how: '解开梁上的结绳' },
    tong: { loc: 'smithy', tid: 'ingot', how: '看地上的铜块' }, tongxue: { loc: 'smithy', tid: 'stain', how: '拼起墙角的碎铜片' },
    yexia: { loc: 'smithy', tid: 'tongsheng', how: '递铜生一碗水' }, naisheng: { loc: 'smithy', tid: 'tongsheng', how: '找铜生说话' },
    banwan: { loc: 'smithy', tid: 'laoye', how: '问老冶，儿子回来以后怎样' },
    tongpai: { loc: 'mine', ev: 'mine', how: '下到铜矿最深处' }, jiuwei: { loc: 'mine', ev: 'mine', how: '铜矿口，绥娘出手相救' },
    banyang: { loc: 'stream', ev: 'chou', how: '丑时，石伯出事' }, renmian: { loc: 'stream', ev: 'chou', how: '丑时，石伯出事' },
    yangshen: { loc: 'stream', ev: 'chou', how: '丑时，石伯出事' }, zuihou: { loc: 'stream', ev: 'chou', how: '丑时，石伯出事' },
  };
  // 想拿到 c（可能是推论），还缺哪些基础字卡
  function missingBase(c) {
    if (has(c)) return [];
    if (!isLun(c)) return [c];
    const opts = D.CARDS[c].from.map(p => [...new Set(p.flatMap(missingBase))]);
    return opts.sort((a, b) => a.length - b.length)[0];
  }
  function retryTasks() {
    const want = [];   // [{why, card}]
    D.TRUTH.forEach(T => { if (!truthReady(T)) T.need.forEach(g => { if (!g.some(has)) want.push({ why: '真相 · ' + T.title, card: g.slice().sort((a, b) => missingBase(a).length - missingBase(b).length)[0] }); }); });
    D.OBJECTIONS.filter(O => !cleared(O)).concat(D.OBJECTIONS2).forEach(O => {
      if (!O.accept.some(has)) want.push({ why: `公审 · 驳${O.name}`, card: O.accept.slice().sort((a, b) => missingBase(a).length - missingBase(b).length)[0] });
    });
    // 落到具体的地方
    const byKey = new Map();
    want.forEach(w => missingBase(w.card).forEach(b => {
      let at = CARD_AT[b]; if (!at) return;
      // 铜生还没"回来"：跟他有关的线索，得先把子时那一段补上
      if (!S.flags.tsBack && (['buzha', 'yexia', 'naisheng', 'banwan'].includes(b) || at.ev === 'chou')) at = { loc: S.loc, ev: 'zi', how: '子时：哭声起，铜生"回来"了' };
      const key = at.ev || (at.loc + '|' + at.how);
      const t = byKey.get(key) || { key, at, cards: [], whys: [] };
      if (!t.cards.includes(b)) t.cards.push(b);
      if (!t.whys.includes(w.why)) t.whys.push(w.why);
      byKey.set(key, t);
    }));
    return [...byKey.values()];
  }
  function startRetry() {
    if (!finaleSnap) return startGame(true);
    BZ.Voice.stop(); if (AU.stopSfx) AU.stopSfx();
    layer.innerHTML = '';
    hideDialog(); hidePortraits(); hideArt(); hideHex();
    newState();
    Object.assign(S, JSON.parse(finaleSnap), { busy: false });
    S.retry = 1; S.flags.maoQ = 0; S.flags.finale = 0; S.flags.over = 0;
    S.pending = [];
    S.retryRound = (S.retryRound || 0) + 1;
    $('#hud').classList.remove('hidden');
    updateHUD();
    toast('回到了天亮之前。补上漏掉的线索——这段时间不耗时辰');
    arrive(S.loc).then(() => openRetry());
  }
  function retryGuide() {
    const T = S.retryAt;
    if (!T) return;
    if (!retryTasks().some(t => t.key === T.key)) { S.retryAt = null; BZ.World.unguide(); return; }
    const at = T.at;
    const tid = typeof at.tid === 'function' ? at.tid() : at.tid;
    if (at.loc === S.loc && tid) BZ.World.guide(tid, at.how);
    else if (at.loc !== S.loc) BZ.World.guide(S.loc === 'road' ? 'go_' + at.loc : 'go_road', `去${D.LOCATIONS[at.loc].name}：${at.how}`);
  }
  async function retryGo(T) {
    S.retryAt = T;
    const at = T.at;
    // 要补放的剧情：直接放
    if (at.ev === 'chou' && !S.flags.shiboGone) { S.busy = true; S.flags.chouQ = 1; S.pending = S.pending.filter(e => e !== 'chou'); await shiboEvent(); await runPending(); S.busy = false; renderLocation(); return; }
    if (at.ev === 'zi' && !S.flags.tsBack) { S.busy = true; S.flags.ziQ = 1; S.pending = S.pending.filter(e => e !== 'zi'); await EVENTS.zi(); S.busy = false; renderLocation(); return; }
    if (at.loc !== S.loc || at.ev) {
      S.px = spawnX(at.loc); S.pxLoc = at.loc;
      await fade(() => { S.loc = at.loc; renderLocation(); });
      await arrive(at.loc);
    }
    if (at.ev === 'rushui') { const q = D.QIYU.find(q => q.id === 'rushui'); if (q && qiyuOpen(q)) { S.busy = true; await runQiyu(q); S.busy = false; renderLocation(); } }
    retryGuide();
  }
  function openRetry() {
    if (!S.retry || $('.retrybox')) return;
    const tasks = retryTasks(), got = (S.truth || []).length;
    const el = openLayer(`<div class="paper retrybox"><button class="close-x">×</button>
      <div class="rt-head">补 线<small>真相 ${got} / ${D.TRUTH.length} · ${tasks.length ? `还差 ${tasks.length} 处，点「去这里」直接赶过去` : '漏掉的都补上了'}</small></div>
      <div class="rt-list">${tasks.map((t, i) => `<div class="rt-item"><div class="rt-where"><b>${esc(D.LOCATIONS[t.at.loc].name)}</b><span>${esc(t.at.how)}</span></div>
        <div class="rt-cards">${t.cards.map(c => `<em>${esc(D.CARDS[c].word)}</em>`).join('')}</div><div class="rt-why">${t.whys.map(esc).join(' · ')}</div>
        <button class="btn red rt-go" data-i="${i}">去这里</button></div>`).join('') || '<div class="rt-none">线索都齐了。天亮时，把它们当众说出来。</div>'}</div>
      <div class="rt-foot"><button class="btn ${tasks.length ? '' : 'red '}rt-dawn">${tasks.length ? '不补了，直接再赴卯时' : '再赴卯时'}</button></div></div>`, 'modal');
    el.querySelector('.close-x').onclick = () => el.remove();
    el.querySelectorAll('.rt-go').forEach(b => b.onclick = () => { el.remove(); retryGo(tasks[+b.dataset.i]); });
    el.querySelector('.rt-dawn').onclick = async () => { el.remove(); S.busy = true; S.flags.maoQ = 1; await finale(); };
  }
  // 补线时每拿到一张字卡，看看清单是不是清空了
  function retryCheck() {
    if (!S.retry || S.flags.finale) return;
    updateGoal();
    if (!retryTasks().length && !S.flags.retryDoneTold) { S.flags.retryDoneTold = 1; setTimeout(() => { if (canWalk()) openRetry(); else toast('漏掉的线索都补上了。点左上角，再赴卯时'); }, 1800); }
  }

  /* ───────── 开场 ───────── */
  async function prologue() {
    setScene('title');
    $('#hud').classList.add('hidden');
    $('#loc-name').textContent = '';
    S.inPrologue = 1;
    const sk = document.createElement('button');
    sk.className = 'btn skip-btn'; sk.textContent = '跳过序章 »';
    sk.onclick = e => { e.stopPropagation(); S.skipPro = 1; sk.remove(); BZ.Voice.stop(); if (AU.stopSfx) AU.stopSfx(); if (S.riteSkip) S.riteSkip(); advance(); advance(); };
    stage.appendChild(sk);
    // 序章（上）：神逸水、异兽出逃、帝怒、白泽求情赐笔（长按可跳过）
    sk.style.display = 'none';
    if (BZ.Cine && !S.skipPro) await BZ.Cine.play('prologue', stage);
    sk.style.display = '';
    setScene('tent', ['dim']);
    hideDialog();
    // 白泽赐笔之后，就在学堂里授笔、领书，再一道墨痕送去丘下村——时间线一路往前，不回头
    if (!S.skipPro) {
      await penRite();
      if (!S.skipPro) await itemGet('《山海辨妖录》', '书', '<b>本卷</b>：被神逸水洗空的那一页。把字卡<b>拖进</b>空格，写出它的形貌。<br><b>残卷</b>：《山海经》残页，可资比对。<br>形貌写对，再用白泽笔写下它的名字，它就会被收回书中。');
      hideDialog(); hidePortraits();
      sk.style.display = 'none';
      if (BZ.Cine && !S.skipPro) await BZ.Cine.play('depart', stage);
      setScene('road', ['dark']);   // 接着就进村，别再闪回学堂
    }
    hideDialog(); hidePortraits();
    sk.remove();
    S.inPrologue = 0;
    if (S.skipPro) setScene('tent');
  }

  /* 序章 · 授笔：把白毫按进笔里，再试笔圈一个字 */
  function penRite() {
    hidePortraits();
    return new Promise(res => {
      AU.gong(false);
      setTimeout(() => { if (!S.skipPro && el.isConnected) BZ.Voice.play('baize', '把白毫按进笔里。'); }, 350);
      const el = openLayer(`<div class="rite">
        <div class="rt-tip">把白毫按进笔里</div>
        <svg class="rt-brush" viewBox="0 0 900 120" width="900" height="120">
          <defs><linearGradient id="rtbam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a3774f"/><stop offset=".5" stop-color="#7a5236"/><stop offset="1" stop-color="#4a3222"/></linearGradient></defs>
          <rect x="250" y="44" width="620" height="32" rx="12" fill="url(#rtbam)" stroke="#2a1d16" stroke-width="2"/>
          <g stroke="#3a2618" stroke-width="2">${[380, 520, 660, 800].map(x => `<line x1="${x}" y1="46" x2="${x}" y2="74"/>`).join('')}</g>
          <rect x="226" y="40" width="30" height="40" rx="5" fill="#b8322a" stroke="#2a1d16" stroke-width="2"/>
          <path class="tip" d="M228 44 C150 46 70 56 20 60 C70 64 150 74 228 76 Z" fill="#1a1414" stroke="#0d0b0a" stroke-width="2"/>
        </svg>
        <div class="rt-zone"></div>
        <svg class="rt-hair" viewBox="0 0 220 60" width="220" height="60"><path d="M6 40 C50 6 110 54 150 24 S200 16 214 30" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/></svg>
        <div class="rt-paper"><span class="c">鬼</span><span class="c">夜</span><span class="c ku">哭</span></div>
      </div>`, 'ritewrap');
      el.style.position = 'absolute'; el.style.inset = '0';
      const hair = el.querySelector('.rt-hair'), zone = el.querySelector('.rt-zone'), tip = el.querySelector('.rt-tip');
      const brush = el.querySelector('.rt-brush'), paper = el.querySelector('.rt-paper'), ku = el.querySelector('.ku');
      let hx = 1150, hy = 260, drag = null;
      const place = () => { hair.style.left = hx + 'px'; hair.style.top = hy + 'px'; };
      place();
      hair.addEventListener('pointerdown', e => { const p = toStageXY(e); drag = { dx: p.x - hx, dy: p.y - hy }; hair.classList.add('held'); e.preventDefault(); });
      const mv = e => {
        if (!drag) return;
        const p = toStageXY(e);
        hx = p.x - drag.dx; hy = p.y - drag.dy; place();
        zone.classList.toggle('over', Math.hypot(hx + 20 - 300, hy + 40 - 470) < 110);
      };
      const up = async () => {
        if (!drag) return;
        drag = null; hair.classList.remove('held');
        if (!zone.classList.contains('over')) return;
        removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
        zone.remove();
        hair.classList.add('sink');
        BZ.Voice.stop();
        AU.gong(false);
        brush.classList.add('lit');
        tip.textContent = '';
        await wait(1100);
        hair.remove();
        // 试笔
        brush.classList.add('rest');
        paper.classList.add('on');
        tip.innerHTML = '试笔：按住，在「哭」字上画一个圈<small>以后别人话里要紧的字，也这样圈下来——点一下也行</small>';
        if (!S.skipPro && el.isConnected) BZ.Voice.play('baize', '在哭字上画一个圈，以后别人话里要紧的字，也这样圈下来。');
        practice();
      };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
      S.riteSkip = () => { S.riteSkip = null; BZ.Voice.stop(); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); el.remove(); res(); };

      function practice() {
        let pts = null, path = null, len = 0;
        const ok = async () => {
          paper.onpointerdown = null; ku.onclick = null;
          ku.classList.add('got');
          BZ.Voice.stop();
          AU.gong(false);
          tip.innerHTML = '「哭」声一顿，像是被这一圈按住了。';
          await wait(350);
          if (BZ.Voice && BZ.Voice.playAndWait) await BZ.Voice.playAndWait('aqi', '「哭」声一顿，像是被这一圈按住了。');
          await wait(700);
          el.classList.add('out');
          await wait(500);
          S.riteSkip = null;
          el.remove(); res();
        };
        ku.onclick = e => { e.stopPropagation(); ok(); };
        paper.onpointerdown = e => {
          pts = [toStageXY(e)]; len = 0;
          path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          path.setAttribute('class', 'stroke keep');
          $('#inklayer').appendChild(path);
          const mv2 = ev => {
            const p = toStageXY(ev), q = pts[pts.length - 1], d = Math.hypot(p.x - q.x, p.y - q.y);
            if (d < 4) return;
            len += d; pts.push(p);
            path.setAttribute('d', 'M' + pts.map(o => o.x.toFixed(1) + ' ' + o.y.toFixed(1)).join(' L'));
          };
          const up2 = () => {
            removeEventListener('pointermove', mv2); removeEventListener('pointerup', up2);
            const r = stageRect(ku), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
            let c = false;
            for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
              const a = pts[i], b = pts[j];
              if ((a.y > cy) !== (b.y > cy) && cx < (b.x - a.x) * (cy - a.y) / (b.y - a.y) + a.x) c = !c;
            }
            if (len > 60 && c) { path.classList.add('hit'); setTimeout(() => path.remove(), 1500); ok(); }
            else { path.classList.add('miss'); setTimeout(() => path.remove(), 800); if (len > 60) toast('圈要把「哭」字围起来'); }
          };
          addEventListener('pointermove', mv2); addEventListener('pointerup', up2);
        };
      }
      BZ.debug.rite = () => { if (zone.isConnected) { hx = 280; hy = 430; zone.classList.add('over'); drag = {}; up(); } else ku.click(); };
    });
  }

  async function villageIntro() {
    await fade(() => { S.loc = 'road'; setScene('road'); $('#loc-name').textContent = '丘下村'; hidePortraits(); });
    $('#hud').classList.remove('hidden');
    $('#hud-time .shichen').textContent = '戌时';
    await narrate('戌时。钩吾山下，丘下村。', { voice: 'aqi' });
    await narrate('家家户户钉死了门窗，门上挂着桃枝。', { voice: 'aqi' });
    const lp = { p: 'laosang', side: 'right', role: '里正' };
    await say('老桑', '你就是黄帝派来的小官？来晚了。', lp);
    await say('老桑', '三夜了。一到半夜，山里就传来[[婴儿啼]]——', Object.assign({ must: ['ku'] }, lp));
    await say('老桑', '丢了三头羊，还丢了一个人——铜匠老冶的儿子铜生，下矿以后，就再没上来。', lp);
    await say('老桑', '谁干的，大家心里清楚。[[南坡]]那个女人，半年前来的，独门独户，是个[[美貌女子]]，不像凡人。', Object.assign({ emo: 'angry' }, lp));
    await say('老桑', '天一亮，我就带人去烧她的屋子。', lp);
    hidePortraits();
    await baize('顶上那炷香烧完，天就亮了。每赶一程路、每和一个人深谈，都要耗去一刻。');
    await baize('打开"地图"去各处走走。场景里闪着金圈的地方，可以动手去查。');
    hideDialog();
    updateHUD();
  }

  /* ───────── 标题 ───────── */
  function updateTitleAI() {
    const t = $('.ai-state');
    if (!t) return;
    const st = AI.settings;
    t.className = 'ai-state' + (AI.ready() ? ' on' : '');
    t.innerHTML = AI.ready() ? `AI 已接入<small>${esc(st.model)}</small>` : '离线剧本模式';
  }

  function titleScreen() {
    layer.innerHTML = '';
    newState();
    setScene('title');
    AU.bgm('bgm_title');
    hidePortraits(); hideArt(); hideDialog(); hideHex();
    $('#hud').classList.add('hidden');
    $('#loc-name').textContent = '';
    // 封面：左边一列卷签，右边竖排大字书名《山海辨妖录》（版式照美术给的封面稿）
    const sv0 = loadSave();
    const el = openLayer(`<div class="title-wrap cover">
      <div class="title-menu">${sv0 ? '<button class="tbtn main resume">续卷</button>' : ''}<button class="tbtn ${sv0 ? '' : 'main '}start">开卷</button><button class="tbtn codex">图鉴</button><button class="tbtn set">设置</button></div>
      <div class="title-sub"><span>卷一</span><span>钩吾诡兽</span><i class="tseal"><b>辨妖</b><b>山海</b></i></div>
      <div class="title-main">山海辨妖录</div>
      <div class="title-src">取材自《山海经》</div>
    </div>
    <div class="title-foot"><span>以 AI 为笔，续写千年文脉</span><em>|</em><span>已录 ${codexCount()} / 11520</span><em>|</em><span class="ai-state"></span></div>`, 'titlewrap');
    el.style.position = 'absolute'; el.style.inset = '0';
    updateTitleAI();
    el.querySelector('.start').onclick = () => { AU.ensure(); el.remove(); clearSave(); startGame(); };
    const rs = el.querySelector('.resume');
    if (rs) {
      const sv = loadSave();
      rs.title = `上次读到：${D.LOCATIONS[sv.S.loc] ? D.LOCATIONS[sv.S.loc].name : ''}`;
      rs.onclick = () => { AU.ensure(); el.remove(); resumeGame(sv); };
    }
    el.querySelector('.codex').onclick = () => { AU.ensure(); openBook('codex'); };
    el.querySelector('.set').onclick = () => openSettings();
  }

  function resumeGame(sv) {
    layer.innerHTML = '';
    newState();
    Object.assign(S, sv.S, { busy: false });
    // 旧存档没有这些：按日志补出去过的地方
    if (!S.visited) { S.visited = { road: 1, [S.loc]: 1 }; const byName = {}; Object.entries(D.LOCATIONS).forEach(([id, L]) => byName[L.name] = id); (S.log || []).forEach(l => { if (byName[l.loc]) S.visited[byName[l.loc]] = 1; }); if (S.flags.mineEvent) S.visited.mine = 1; if (S.flags.shiboGone) S.visited.stream = 1; }
    S.backlog = S.backlog || [];
    $('#hud').classList.remove('hidden');
    updateHUD();
    toast(`接着读：${timeLabel()} · ${D.LOCATIONS[S.loc].name}`);
    arrive(S.loc);
  }

  async function startGame(skipPrologue) {
    layer.innerHTML = '';
    newState();
    updateHUD();
    if (!skipPrologue && !params.get('skip')) await prologue();
    await villageIntro();
    S.busy = false;
    arrive('road');
  }

  /* ───────── 调试入口 ─────────
   * ?skip=1            跳过序章
   * ?at=mine&cards=all 直接进入某地并拿到全部字卡
   * ?finale=1          直接进入卯时呼名
   * ?gua=101           指定起卦结果（初爻在前）
   */
  async function debugStart() {
    newState();
    AU.ensure();
    if (params.get('cards') === 'all') S.cards = Object.keys(D.CARDS);
    if (params.get('ke')) S.keUsed = +params.get('ke');
    if (params.get('finale')) {
      S.cards = Object.keys(D.CARDS); S.flags.mineEvent = 1; S.flags.tsBack = 1; S.flags.shiboGone = 1;
      if (params.get('page') === 'full') Object.assign(S.page, D.PAGE.answers);
      $('#hud').classList.remove('hidden');
      return finale();
    }
    if (params.get('at')) { $('#hud').classList.remove('hidden'); updateHUD(); return arrive(params.get('at')); }
    return startGame();
  }

  const boot = (() => { try { return JSON.parse(sessionStorage.getItem('baize_boot') || 'null'); } catch (e) { return null; } })();
  sessionStorage.removeItem('baize_boot');
  if (boot && boot.do === 'title') titleScreen();
  else if (boot) {
    newState(); setScene('title');
    const sv = boot.do === 'load' ? (boot.slot === 'auto' ? loadSave() : readSlot(boot.slot)) : null;
    const g = openLayer(`<div class="bootgate"><b>${boot.do === 'load' ? '读档' : '重开本卷'}</b><span>${sv ? slotDesc(sv) : ''}</span><button class="btn red">点一下继续</button></div>`, 'modal');
    g.querySelector('.btn').onclick = () => {
      AU.ensure(); g.remove();
      if (sv) { if (boot.slot !== 'auto') try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch (e) { } resumeGame(sv); }
      else { clearSave(); startGame(); }
    };
  }
  else if (params.get('finale') || params.get('at') || params.get('skip')) debugStart();
  else titleScreen();

  window.BZ.debug = { get S() { return S; }, openBook, openPen, finale, sublimation, castGua, checkTruth, runPending,
    // 版式走查用：直接把各种面板打开来量
    truthBoard, openCollected, openMenu, openSettings, openRetry, itemGet, endCard, openCodexPage, choice, openMap, crossExam, talk,
    playOracle, oracleTarget, fuluPage, debate, titleScreen, meme, lunFlash, truthPing: id => truthPing(D.TRUTH.find(t => t.id === id)) };
})();
