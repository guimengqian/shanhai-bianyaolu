/* 小游戏公共约定
 * 每个小游戏是 BZ.Mini.<名字>(opts) → Promise<结果>：
 *   - 自己在 #layer 里建一个 1600×900 的根节点（BZ.MiniUtil.root），结束前自己移除；
 *   - 指针坐标一律用 BZ.MiniUtil.toStage(e) 换算成舞台坐标（舞台是缩放过的）；
 *   - 运行时把 BZ.Mini._active 设成 { solve() }，供自动化走查一键通关；结束时清空。
 *   - 不读写 game.js 的状态，只通过 opts 进、结果出。
 */
window.BZ = window.BZ || {};
BZ.Mini = BZ.Mini || {};
// 小游戏结束（_active 置空）时，收掉它的全部声音、恢复配乐
(function () {
  let act = null;
  Object.defineProperty(BZ.Mini, '_active', {
    configurable: true,
    get() { return act; },
    set(v) { act = v; if (!v && BZ.Audio && BZ.Audio.miniExit) BZ.Audio.miniExit(); },
  });
})();

BZ.MiniUtil = (function () {
  const stage = () => document.getElementById('stage');
  function scale() {
    if (BZ.Mobile && BZ.Mobile.scale) return BZ.Mobile.scale();
    return stage().getBoundingClientRect().width / 1600;
  }
  function toStage(e) {
    if (BZ.Mobile && BZ.Mobile.toStage) return BZ.Mobile.toStage(e);
    const r = stage().getBoundingClientRect(), s = r.width / 1600;
    const p = e.touches ? e.touches[0] : e;
    return { x: (p.clientX - r.left) / s, y: (p.clientY - r.top) / s };
  }
  function root(cls, html) {
    const el = document.createElement('div');
    el.className = 'mini ' + (cls || '');
    if (html) el.innerHTML = html;
    document.getElementById('layer').appendChild(el);
    if (BZ.Audio && BZ.Audio.miniEnter) BZ.Audio.miniEnter(el.className);
    return el;
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 小游戏内部的提示条（不依赖 game.js 的 toast）
  function tip(rootEl, msg, ms) {
    let box = rootEl.querySelector('.mini-tip');
    if (!box) { box = document.createElement('div'); box.className = 'mini-tip'; rootEl.appendChild(box); }
    box.textContent = msg;
    box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
    clearTimeout(box._t);
    box._t = setTimeout(() => box.classList.remove('on'), ms || 2600);
  }
  const PALETTE = {
    ink: '#0d0b0a', ink2: '#1a1414', brown: '#2a1d16', ochre: '#8a5a3b', ochre2: '#b9825a',
    paper: '#efe3cc', paper2: '#e4d3b4', peach: '#e8857a', red: '#b8322a', cyan: '#2f6f7e',
    green: '#4f8a6b', rust: '#5fa08a', gold: '#c9a45c', moon: '#dfe6ea',
  };
  // 资源路径：游戏里是 assets/...，单测页（tools/mini.html）会把 assetBase 设成 '../'
  const api = { stage, scale, toStage, root, wait, esc, tip, PALETTE, assetBase: '' };
  api.asset = p => api.assetBase + 'assets/' + p;
  return api;
})();
