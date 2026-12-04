/* 横版行走：阿契在场景里左右走，镜头跟着横移，走近人或物就能互动（学《燕云十六声》的"能走的世界"）
 * BZ.World.enter(def) 进入一个房间：
 *   def = { width, floorY, x, facing, targets: [{ id, kind:'hot'|'npc'|'door'|'exit', x, label, verb, el?, figId?, facing? }],
 *           onAct(target), onMove(x), canMove() }
 * BZ.World.tick(now) 每帧调用，返回 { camX, px }：camX 给景深引擎，px ∈ [-0.5, 0.5] 是人物在画面里的位置（窄场景做视差用）。
 * 操作：A/D 或 ←/→ 走，按住 Shift 疾行（轻功），E / 空格 / 回车 互动；鼠标点地面走过去，点人或物走过去并互动。
 */
window.BZ = window.BZ || {};
BZ.World = (() => {
  const SPEED = 300, RUN = 760, NEAR = 95;
  let def = null, actors = null, me = null, prompt = null;
  let x = 800, dir = 1, cam = 0, goal = null, moving = false, running = false, last = 0, dustT = 0;
  const keys = {};
  let near = null, active = false;
  let guideT = null, guideEl = null, edgeEl = null;   // 指路箭头：世界里的那支 + 目标在画面外时贴在屏幕边上的那支

  const stage = () => document.getElementById('stage');
  function figure(id, cls) {
    if (BZ.Figure && BZ.Figure.make) { const f = BZ.Figure.make(id); if (cls) f.classList.add(cls); return f; }
    const f = document.createElement('div');          // 人物美术还没到位时的占位剪影
    f.className = 'fig fig-stub fig-' + id + (cls ? ' ' + cls : '');
    f.innerHTML = '<i></i>';
    return f;
  }

  function enter(d) {
    def = d;
    actors = document.getElementById('actors');
    actors.innerHTML = '';
    active = true; goal = null; moving = false; near = null;
    x = clamp(d.x ?? 160); dir = d.facing || 1;
    // 场景里的人
    d.targets.filter(t => t.kind === 'npc').forEach(t => {
      const f = figure(t.figId || t.id, 'npc');
      f.style.left = t.x + 'px'; f.style.top = (t.y || d.floorY) + 'px';
      if ((t.facing || -1) < 0) f.classList.add('left');
      f.addEventListener('click', e => { e.stopPropagation(); goTo(t); });
      actors.appendChild(f);
      t.el = f;
    });
    // 门口的状态牌：没去过 / 还有线索 / 查完了
    d.targets.filter(t => t.tag).forEach(t => {
      const g = document.createElement('div');
      g.className = 'wtag ' + t.tag.cls;
      g.innerHTML = `<b>${t.tag.name}</b><span>${t.tag.text}</span>`;
      // 贴着门楣挂；出口在画面最边上的，往里收一点，别被切掉
      g.style.left = Math.max(110, Math.min(d.width - 110, t.x)) + 'px'; g.style.top = (d.floorY - (t.tag.y || 300)) + 'px';
      g.addEventListener('click', e => { e.stopPropagation(); goTo(t); });
      actors.appendChild(g);
      const hw = g.offsetWidth / 2 + 10;
      g.style.left = Math.max(hw, Math.min(d.width - hw, t.x)) + 'px';
      t.tagEl = g;
    });
    me = figure('aqi', 'me');
    me.style.top = d.floorY + 'px';
    actors.appendChild(me);
    prompt = document.createElement('div');
    prompt.className = 'wprompt';
    // 手机上：头顶的提示本身就能点
    prompt.addEventListener('pointerdown', e => { e.stopPropagation(); if (near && canMove()) act(near); });
    actors.appendChild(prompt);
    cam = camFor(x);
    guideT = null; guideEl = null; clearEdge();
    place();
  }
  function leave() { active = false; def = null; guideT = null; clearEdge(); if (actors) actors.innerHTML = ''; }

  /* 指路：在目标头上挂一支上下跳的箭头；目标不在画面里时，箭头贴在屏幕左右边上 */
  function guide(id, text) {
    if (!active || !def) return false;
    const t = def.targets.find(t => t.id === id);
    if (!t) { unguide(); return false; }
    if (guideT === t && guideEl && guideEl.dataset.text === text) return true;
    unguide();
    if (guideT && guideT.tagEl) guideT.tagEl.classList.remove('hide');
    guideT = t;
    if (t.tagEl) t.tagEl.classList.add('hide');
    guideEl = document.createElement('div');
    guideEl.className = 'wguide';
    guideEl.dataset.text = text;
    guideEl.innerHTML = `<span>${text}</span><i></i>`;
    actors.appendChild(guideEl);
    edgeEl = document.createElement('div');
    edgeEl.className = 'wguide-edge';
    edgeEl.innerHTML = `<i></i><span>${text}</span>`;
    edgeEl.addEventListener('pointerdown', e => { e.stopPropagation(); if (guideT && canMove()) goTo(guideT); });
    stage().appendChild(edgeEl);
    placeGuide();
    return true;
  }
  function clearEdge() { if (edgeEl) edgeEl.remove(); edgeEl = null; }
  function unguide() { if (guideT && guideT.tagEl) guideT.tagEl.classList.remove('hide'); if (guideEl) guideEl.remove(); guideEl = null; guideT = null; clearEdge(); }
  function placeGuide() {
    if (!guideT || !guideEl) return;
    const t = guideT;
    const top = t.kind === 'npc' ? def.floorY - (t.figId === 'douzi' ? 300 : 430) : t.kind === 'hot' ? (t.py || def.floorY - 380) - 40 : def.floorY - 360;
    guideEl.style.left = t.x + 'px'; guideEl.style.top = top + 'px';
    const sx = t.x - cam, off = sx < 90 ? 'L' : sx > 1510 ? 'R' : '';
    guideEl.classList.toggle('hide', near === t || !!off);  // 已经走到跟前（头顶有互动提示），或目标在画面外（只留屏幕边那支）
    if (edgeEl) { edgeEl.className = 'wguide-edge' + (off ? ' on ' + off : ''); }
  }
  const clamp = v => Math.max(40, Math.min((def ? def.width : 1600) - 40, v));
  const camFor = px => Math.max(0, Math.min((def ? def.width : 1600) - 1600, px - 800));

  // 走到某个目标跟前；到了就互动
  function goTo(t) {
    if (!active || !canMove()) return;
    const stand = t.kind === 'exit' ? t.x : t.x + (x < t.x ? -60 : 60) * (t.kind === 'npc' ? 1 : .4);
    goal = { x: clamp(stand), t };
  }
  function walkTo(px) { if (active && canMove()) goal = { x: clamp(px), t: null }; }
  const canMove = () => !def || !def.canMove || def.canMove();

  function act(t) {
    if (!t || !def) return;
    goal = null; moving = false;
    if (t.kind === 'npc' || t.kind === 'hot') dir = t.x >= x ? 1 : -1;
    place();
    def.onAct(t);
  }

  function tick(now) {
    if (!active || !def) return { camX: 0, px: 0 };
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    let v = 0;
    const free = canMove();
    if (free) {
      const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
      if (kx) { goal = null; v = kx; }
      else if (goal) {
        const d = goal.x - x;
        if (Math.abs(d) < 6) { const t = goal.t; goal = null; if (t) { act(t); return { camX: cam, px: (x - cam) / 1600 - .5 }; } }
        else v = Math.sign(d);
      }
    } else goal = null;
    running = !!(keys.ShiftLeft || keys.ShiftRight) || (goal && Math.abs(goal.x - x) > 900);
    if (v) {
      dir = v;
      const nx = clamp(x + v * (running ? RUN : SPEED) * dt);
      // 走到房间边上：有出口就出去
      if (nx === x || nx <= 40 || nx >= def.width - 40) {
        const ex = def.targets.find(t => t.kind === 'exit' && Math.abs(t.x - nx) < 60);
        if (ex && free && (keys.ArrowRight || keys.KeyD || keys.ArrowLeft || keys.KeyA)) {
          keys.ArrowLeft = keys.ArrowRight = keys.KeyA = keys.KeyD = false;
          act(ex);
          return { camX: cam, px: (x - cam) / 1600 - .5 };     // 已经换场景了，这一帧别再动
        }
      }
      x = nx;
      if (running && now - dustT > 70) { dustT = now; dust(); }
      if (def.onMove) def.onMove(x);
    }
    moving = !!v;
    cam += (camFor(x) - cam) * Math.min(1, dt * 6);
    place();
    // 走近了什么
    let best = null, bd = 1e9;
    def.targets.forEach(t => {
      const r = t.range || (t.kind === 'npc' ? NEAR + 20 : t.kind === 'exit' ? 120 : NEAR);
      const dd = Math.abs(t.x - x) - (t.kind === 'npc' ? 40 : 0);   // 人和物挨着时，先和人说话
      if (dd < r && dd < bd) { best = t; bd = dd; }
    });
    if (best !== near) {
      if (near && near.el) near.el.classList.remove('hl', 'near');
      if (near && near.tagEl) near.tagEl.classList.remove('nearhide');
      near = best;
      if (near && near.el) near.el.classList.add(near.kind === 'npc' ? 'hl' : 'near');
      if (near && near.tagEl) near.tagEl.classList.add('nearhide');      // 走到门口有提示了，门牌先收起来，不重复
    }
    if (near && free) {
      prompt.innerHTML = `<b>${document.body.classList.contains('touch') ? '点' : 'E'}</b>${near.verb || ''}<span>${near.label || ''}</span>`;
      // 出口在最边上时，提示按自己的宽度往里收，别被切掉（手机上字大，提示更宽）
      const hw = prompt.offsetWidth / 2 + 12;
      prompt.style.left = Math.max(cam + hw, Math.min(cam + 1600 - hw, near.x)) + 'px';
      prompt.style.top = (near.kind === 'npc' ? def.floorY - (near.figId === 'douzi' ? 270 : 400) : near.kind === 'hot' ? (near.py || def.floorY - 380) : def.floorY - 330) + 'px';
      prompt.classList.add('on');
    } else prompt.classList.remove('on');
    placeGuide();
    return { camX: cam, px: (x - cam) / 1600 - .5 };
  }
  function place() {
    if (!me) return;
    me.style.left = x + 'px';
    me.classList.toggle('walk', moving);
    me.classList.toggle('run', moving && running);
    me.classList.toggle('left', dir < 0);
  }
  // 疾行时脚下扬起的墨尘
  function dust() {
    const d = document.createElement('i');
    d.className = 'wdust';
    d.style.left = (x - dir * 30) + 'px'; d.style.top = (def.floorY - 6) + 'px';
    actors.appendChild(d);
    setTimeout(() => d.remove(), 700);
  }

  /* ── 输入 ── */
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
  addEventListener('keydown', e => {
    if (!active || typing()) return;
    keys[e.code] = true;
    if ((e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') && near && canMove()) {
      e.preventDefault(); e.stopPropagation();
      act(near);
    }
  }, true);
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  // 点地面走过去（点到热点、人、按钮的交给它们自己；坐标统一走 BZ.Mobile.toStage 兼容旋转竖屏）
  document.addEventListener('pointerdown', e => {
    if (!active || !canMove() || e.button) return;
    if (!e.target.closest('#scene') || e.target.closest('.hot, .fig, .act-btn, .wprompt, .wguide-edge, button')) return;
    const sx = BZ.Mobile && BZ.Mobile.toStage
      ? BZ.Mobile.toStage(e).x
      : (e.clientX - stage().getBoundingClientRect().left) / (stage().getBoundingClientRect().width / 1600);
    walkTo(sx + cam);
  });

  return {
    enter, leave, tick, goTo, walkTo, guide, unguide,
    get guiding() { return guideT ? guideT.id : null; },
    get active() { return active; },
    get x() { return x; },
    get cam() { return cam; },
    setX(v) { x = clamp(v); cam = camFor(x); place(); },
  };
})();
