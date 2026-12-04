/* 手机端适配：自动横屏（含系统竖屏锁/微信飞书内自动顺时针90°旋转铺满）、统一坐标换算、防误触（不吞轻触点击）、小屏放大字
 * 必须早于 game.js / world.js / mini/common.js 加载。 */
window.BZ = window.BZ || {};
(function () {
  const body = document.body;
  const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
  if (touch) body.classList.add('touch');

  let scale = 1, rot90 = false;
  const stageEl = () => document.getElementById('stage');

  function viewport() {
    const vv = window.visualViewport;
    return { w: vv ? vv.width : innerWidth, h: vv ? vv.height : innerHeight };
  }

  function fitStage() {
    const st = stageEl();
    if (!st) return;
    // 手机上弹出输入法时窗口会变矮，这时不重排，免得画面一下缩成一小块
    const a = document.activeElement;
    if (body.classList.contains('touch') && a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return;
    const { w, h } = viewport();
    const isSmall = Math.min(w, h) < 620 || (touch && Math.min(screen.width, screen.height) < 700);
    body.classList.toggle('small', isSmall);

    // 手机竖屏（含系统开启竖屏锁定 / 微信飞书内置浏览器）时，顺时针旋转 90° 自动铺满全屏，不再黑屏锁死
    rot90 = touch && h > w;
    body.classList.toggle('rot90', rot90);
    body.classList.remove('is-portrait');

    if (rot90) {
      scale = Math.min(h / 1600, w / 900);
      st.style.transform = `rotate(90deg) scale(${scale})`;
      st.style.left = ((w + 900 * scale) / 2) + 'px';
      st.style.top = ((h - 1600 * scale) / 2) + 'px';
    } else {
      scale = Math.min(w / 1600, h / 900);
      st.style.transform = `scale(${scale})`;
      st.style.left = ((w - 1600 * scale) / 2) + 'px';
      st.style.top = ((h - 900 * scale) / 2) + 'px';
    }
  }

  function toStage(e) {
    const st = stageEl();
    const r = st.getBoundingClientRect();
    const p = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
    if (rot90) {
      const s = r.height / 1600 || scale || 1;
      return { x: (p.clientY - r.top) / s, y: (r.right - p.clientX) / s };
    }
    const s = r.width / 1600 || scale || 1;
    return { x: (p.clientX - r.left) / s, y: (p.clientY - r.top) / s };
  }

  function stageRect(el) {
    const er = el.getBoundingClientRect();
    const sr = stageEl().getBoundingClientRect();
    if (rot90) {
      const s = sr.height / 1600 || scale || 1;
      return { x: (er.top - sr.top) / s, y: (sr.right - er.right) / s, w: er.height / s, h: er.width / s };
    }
    const s = sr.width / 1600 || scale || 1;
    return { x: (er.left - sr.left) / s, y: (er.top - sr.top) / s, w: er.width / s, h: er.height / s };
  }

  fitStage();
  addEventListener('resize', fitStage);
  addEventListener('orientationchange', () => { fitStage(); setTimeout(fitStage, 160); setTimeout(fitStage, 420); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitStage);

  /* 防误触：只拦截双指缩放与非滚动区的大幅下拉拖动；绝不拦截 10px 内的轻触微抖，保证手机端合成 click 稳定触发 */
  if (touch) {
    const SCROLLABLE = '.log, .scrolls, .cardgrid, .lb-list, .nt-list, .ys-list, .yishou, .tray, .codexlist, .cols, .sp-items, .bd-list, .cb-list, .picker, .chips, textarea, input';
    ['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
    let tx0 = 0, ty0 = 0;
    document.addEventListener('touchstart', e => {
      if (e.touches.length === 1) { tx0 = e.touches[0].clientX; ty0 = e.touches[0].clientY; }
    }, { passive: true });
    document.addEventListener('touchmove', e => {
      if (e.touches.length > 1) { e.preventDefault(); return; }
      const dx = e.touches[0].clientX - tx0, dy = e.touches[0].clientY - ty0;
      if (dx * dx + dy * dy < 100) return;   // 10px 内属于手指轻触微抖，放行让 click 正常触发
      if (!e.target.closest(SCROLLABLE)) e.preventDefault();
    }, { passive: false });
    addEventListener('contextmenu', e => e.preventDefault());
  }

  BZ.Mobile = {
    touch,
    fit: fitStage,
    toStage,
    stageRect,
    scale: () => {
      const st = stageEl();
      if (!st) return scale;
      const r = st.getBoundingClientRect();
      return (rot90 ? r.height : r.width) / 1600 || scale;
    },
    get rot90() { return rot90; },
    get small() { return body.classList.contains('small'); },
  };
})();
