/* 子时 · 循声 —— 听声辨位
 * BZ.Mini.listen(opts) → Promise<{ card:'shanxia', angle, wrong }>
 * opts.target：哭声真实方向（度，正上方为 0，顺时针）；opts.labels：[{text, angle}]
 * 玩法：绕阿契拖动"听扇"转向；越对准哭声越响、越清、声像越居中，扇里的声纹越密越亮。
 *       松手停 1 秒，或点"就是这边"确认。偏差 ≤ 20° 即成。
 */
(function () {
  const U = BZ.MiniUtil;
  const CX = 800, CY = 505, R = 350;         // 图心、图半径
  const FAN_R0 = 46, FAN_R = 292, FAN_HALF = 23; // 扇面内外半径、半张角（度）
  const LABEL_R = 300;
  const OK_DEG = 20;

  const rad = d => d * Math.PI / 180;
  const norm = d => ((d % 360) + 360) % 360;
  const diff = (a, b) => { let d = norm(a - b); if (d > 180) d -= 360; return d; }; // a 相对 b 的偏差（-180,180]
  const polar = (deg, r) => ({ x: CX + Math.sin(rad(deg)) * r, y: CY - Math.cos(rad(deg)) * r });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ───── 地名小图标（按文字里的关键字挑，画法同现有场景：平涂 + 赭石细线） ─────
  const ICON = {
    hut: `<path d="M-30 6 L-25 30 L25 30 L30 6Z" fill="#8a5a3b" stroke="#1a1414" stroke-width="1.6"/>
      <path d="M-4 30 V14 H6 V30" fill="#0d0b0a"/>
      <path d="M-38 8 Q0 -40 38 8 Q0 2 -38 8Z" fill="#2a1d16" stroke="#b9825a" stroke-width="1.3"/>
      <path d="M-22 2 L-10 -18 M-8 0 L0 -26 M8 0 L4 -24 M22 2 L12 -18" stroke="#8a5a3b" stroke-width="1" fill="none"/>`,
    weave: `<path d="M-30 6 L-25 30 L25 30 L30 6Z" fill="#8a5a3b" stroke="#1a1414" stroke-width="1.6"/>
      <path d="M-38 8 Q0 -40 38 8 Q0 2 -38 8Z" fill="#2a1d16" stroke="#b9825a" stroke-width="1.3"/>
      <path d="M-22 2 L-10 -18 M-8 0 L0 -26 M8 0 L4 -24 M22 2 L12 -18" stroke="#8a5a3b" stroke-width="1" fill="none"/>
      <rect x="-14" y="12" width="20" height="16" fill="#0d0b0a"/>
      <path d="M-12 14 V27 M-8 14 V27 M-4 14 V27 M0 14 V27 M4 14 V27" stroke="#b8322a" stroke-width="1"/>
      <path d="M-14 20 H6" stroke="#efe3cc" stroke-width="1.2"/>`,
    stream: `<path d="M-44 -8 C-24 -22 -10 4 8 -6 C24 -16 34 -2 46 -10 L46 2 C34 10 24 -4 8 6 C-10 16 -24 -10 -44 4Z" fill="#2f6f7e" stroke="#1a1414" stroke-width="1.4"/>
      <path d="M-30 -6 C-22 -10 -16 -4 -10 -6 M12 -2 C18 -6 24 -2 30 -5" stroke="#dfe6ea" stroke-width="1" fill="none" opacity=".7"/>
      <path d="M-34 14 l-2 -14 M-30 14 l2 -12 M36 16 l-3 -12 M40 16 l2 -10" stroke="#4f8a6b" stroke-width="1.4"/>`,
    shrine: `<rect x="-26" y="2" width="52" height="28" fill="#2a1d16" stroke="#1a1414" stroke-width="1.6"/>
      <path d="M-20 4 V30 M20 4 V30" stroke="#8a5a3b" stroke-width="3"/>
      <rect x="-8" y="10" width="16" height="20" fill="#0d0b0a"/>
      <path d="M-42 4 Q-30 -2 -24 -14 L24 -14 Q30 -2 42 4 Q20 0 0 0 Q-20 0 -42 4Z" fill="#2a1d16" stroke="#b9825a" stroke-width="1.4"/>
      <path d="M-24 -14 L0 -26 L24 -14" fill="#1a1414" stroke="#b9825a" stroke-width="1.2"/>
      <circle cx="-30" cy="8" r="3" fill="#c9a45c" opacity=".8"/>`,
    smithy: `<path d="M-30 6 L-25 30 L25 30 L30 6Z" fill="#8a5a3b" stroke="#1a1414" stroke-width="1.6"/>
      <path d="M-38 8 Q0 -40 38 8 Q0 2 -38 8Z" fill="#2a1d16" stroke="#b9825a" stroke-width="1.3"/>
      <rect x="14" y="-30" width="9" height="26" fill="#2a1d16" stroke="#1a1414" stroke-width="1.2"/>
      <path d="M18 -32 C10 -42 26 -46 18 -56 C12 -62 22 -66 18 -72" stroke="#8a5a3b" stroke-width="1.4" fill="none" opacity=".7"/>
      <path d="M-6 30 V16 H6 V30Z" fill="#0d0b0a"/><circle cx="0" cy="26" r="3" fill="#e8857a" opacity=".55"/>`,
    mine: `<path d="M-58 30 L-26 -22 L-10 -6 L10 -40 L58 30Z" fill="#2a1d16" stroke="#b9825a" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M-26 -22 L-30 4 M10 -40 L4 -10 M10 -40 L22 -2 M-10 -6 L-14 14" stroke="#8a5a3b" stroke-width="1" fill="none"/>
      <path d="M-14 30 C-14 12 14 12 14 30Z" fill="#0d0b0a" stroke="#5fa08a" stroke-width="1.6"/>
      <ellipse cx="0" cy="26" rx="9" ry="3" fill="#5fa08a" opacity=".7"/>`,
  };
  function iconFor(text) {
    if (/矿|山下|洞|穴/.test(text)) return 'mine';
    if (/织|南坡/.test(text)) return 'weave';
    if (/溪|河|水/.test(text)) return 'stream';
    if (/祠|庙|社/.test(text)) return 'shrine';
    if (/铜匠|铁|炉|铺/.test(text)) return 'smithy';
    return 'hut';
  }
  function feedbackFor(text) {
    if (/南坡|织/.test(text)) return '南坡那边只有风声……';
    if (/溪|水/.test(text)) return '只有溪水潺潺，哭声不在这边。';
    if (/祠/.test(text)) return '祠堂静悄悄的，连香灰都没动。';
    if (/猎/.test(text)) return '猎屋那头，只有狗在梦里哼了一声。';
    if (/铜匠|铺/.test(text)) return '近了……可哭声还在更远、更低的地方。';
    return '这边的声音发闷，不是这里。';
  }

  // 罗盘外圈：二十四山
  const SHAN = ['子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬'];
  const CLOUD = `<path d="M0 40 C22 40 32 31 50 30 C54 13 80 5 96 18 C106 1 136 1 146 20 C162 13 180 22 179 34 C194 34 206 37 222 40 C200 46 160 48 120 48 C80 48 40 46 0 40Z"/>
    <path fill="none" d="M96 18 C92 31 109 35 113 26 C115 20 107 17 104 23"/>
    <path fill="none" d="M146 20 C141 32 159 36 161 28 C162 23 155 21 153 26"/>
    <path fill="none" d="M28 43 C70 45 120 45 190 42"/>`;

  function mapSVG(labels) {
    let s = `<svg class="mini-listen-map" width="1600" height="900" viewBox="0 0 1600 900">
    <defs>
      <radialGradient id="mlDisk" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#2a1d16" stop-opacity=".95"/>
        <stop offset=".72" stop-color="#1a1414" stop-opacity=".93"/>
        <stop offset="1" stop-color="#0d0b0a" stop-opacity=".96"/>
      </radialGradient>
      <radialGradient id="mlTong"><stop offset="0" stop-color="#5fa08a" stop-opacity=".5"/><stop offset="1" stop-color="#5fa08a" stop-opacity="0"/></radialGradient>
      <radialGradient id="mlGold"><stop offset="0" stop-color="#c9a45c" stop-opacity=".55"/><stop offset=".4" stop-color="#c9a45c" stop-opacity=".14"/><stop offset="1" stop-color="#c9a45c" stop-opacity="0"/></radialGradient>
      <g id="mlCloud">${CLOUD}</g>
    </defs>
    <circle cx="${CX}" cy="${CY}" r="${R + 22}" fill="url(#mlDisk)" stroke="#8a5a3b" stroke-width="1.2"/>
    <circle cx="${CX}" cy="${CY}" r="${R - 6}" fill="none" stroke="#8a5a3b" stroke-width=".8" opacity=".7"/>
    <circle cx="${CX}" cy="${CY}" r="${R - 30}" fill="none" stroke="#2a1d16" stroke-width="1"/>`;
    // 外圈刻度与二十四山
    for (let i = 0; i < 72; i++) {
      const a = i * 5, p1 = polar(a, R - 6), p2 = polar(a, R - (i % 3 === 0 ? 16 : 11));
      s += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="#8a5a3b" stroke-width="${i % 3 === 0 ? 1.2 : .7}" opacity=".8"/>`;
    }
    SHAN.forEach((c, i) => {
      const p = polar(i * 15, R + 9);
      const main = i % 6 === 0;
      s += `<text x="${p.x.toFixed(1)}" y="${(p.y + 6).toFixed(1)}" text-anchor="middle" font-size="${main ? 19 : 14}" fill="${main ? '#e4d3b4' : '#8a5a3b'}" font-family="var(--serif)" transform="rotate(${i * 15} ${p.x.toFixed(1)} ${p.y.toFixed(1)})">${c}</text>`;
    });
    // 地势：等高的山皴、田垄
    s += `<g fill="none" stroke="#8a5a3b" stroke-linecap="round" opacity=".35">
      <path d="M${CX - 250} ${CY + 120} C${CX - 180} ${CY + 70} ${CX - 120} ${CY + 150} ${CX - 40} ${CY + 110}" stroke-width="1"/>
      <path d="M${CX - 240} ${CY + 150} C${CX - 170} ${CY + 105} ${CX - 110} ${CY + 180} ${CX - 30} ${CY + 145}" stroke-width=".8"/>
      <path d="M${CX + 60} ${CY - 220} C${CX + 120} ${CY - 260} ${CX + 170} ${CY - 200} ${CX + 230} ${CY - 230}" stroke-width="1"/>
      <path d="M${CX + 70} ${CY - 190} C${CX + 130} ${CY - 225} ${CX + 180} ${CY - 170} ${CX + 240} ${CY - 195}" stroke-width=".8"/>
      <path d="M${CX - 200} ${CY - 120} c30 -18 60 -18 90 0 M${CX - 190} ${CY - 100} c30 -18 60 -18 90 0" stroke-width=".8"/>
      <path d="M${CX + 120} ${CY + 170} c30 -18 60 -18 90 0 M${CX + 130} ${CY + 192} c30 -18 60 -18 90 0" stroke-width=".8"/>
    </g>`;
    // 小路：从村口通向各处
    labels.forEach((l, i) => {
      const a = l.angle, p1 = polar(a - 6 + (i % 2) * 12, 130), p2 = polar(a + 4 - (i % 2) * 8, 210), p3 = polar(a, LABEL_R - 42);
      s += `<path d="M${CX} ${CY} Q${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} T${p3.x.toFixed(1)} ${p3.y.toFixed(1)}" fill="none" stroke="#b9825a" stroke-width="1.2" stroke-dasharray="2 7" stroke-linecap="round" opacity=".45"/>`;
    });
    // 零星的树、草
    const trees = [[-150, 40], [130, 70], [-60, -170], [200, 10], [-230, -40], [40, 200], [-120, 230], [250, 130], [-20, -260], [170, -120]];
    trees.forEach(([dx, dy], i) => {
      const x = CX + dx, y = CY + dy;
      s += i % 2 ? `<path d="M${x} ${y} l-5 -10 M${x} ${y} l0 -12 M${x} ${y} l5 -10" stroke="#4f8a6b" stroke-width="1.3" stroke-linecap="round" opacity=".55"/>`
        : `<path d="M${x} ${y - 24} l-8 11 h4 l-7 9 h22 l-7 -9 h4Z" fill="#1a1414" stroke="#4f8a6b" stroke-width="1" stroke-linejoin="round" opacity=".7"/><path d="M${x} ${y - 4} v6" stroke="#2a1d16" stroke-width="2"/>`;
    });
    // 地名图标
    labels.forEach(l => {
      const p = polar(l.angle, LABEL_R - 14), k = iconFor(l.text);
      if (k === 'mine') s += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="70" fill="url(#mlTong)"/>`;
      s += `<g transform="translate(${p.x.toFixed(1)} ${(p.y - 6).toFixed(1)}) scale(.8)" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</g>`;
    });
    // 祥云
    s += `<g class="mini-listen-clouds" fill="#0d0b0a" stroke="#8a5a3b" stroke-linecap="round" stroke-linejoin="round">
      <use href="#mlCloud" class="c1" transform="translate(140 150) scale(1.1)" stroke-width="1.4" opacity=".55"/>
      <use href="#mlCloud" class="c2" transform="translate(1250 230) scale(-1 1)" stroke-width="1.4" opacity=".5"/>
      <use href="#mlCloud" class="c3" transform="translate(1180 760) scale(.9)" stroke-width="1.4" opacity=".45"/>
      <use href="#mlCloud" class="c1" transform="translate(120 700) scale(-.9 .9)" stroke-width="1.4" opacity=".4"/>
    </g>`;
    // 村口灯晕 + 阿契（小人提灯）
    s += `<circle cx="${CX}" cy="${CY}" r="110" fill="url(#mlGold)" class="mini-listen-glow"/>
    <g transform="translate(${CX} ${CY + 6})" stroke="#1a1414" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="0" cy="22" rx="18" ry="5" fill="#0d0b0a" opacity=".6" stroke="none"/>
      <path d="M-11 20 L-8 -4 Q0 -9 8 -4 L11 20Z" fill="#2a1d16"/>
      <path d="M-8 -4 L0 8 L8 -4" fill="none" stroke="#b8322a" stroke-width="1.6"/>
      <circle cx="0" cy="-13" r="8" fill="#ece8ee"/>
      <path d="M-8 -15 Q-8 -24 0 -24 Q8 -24 8 -15 Q4 -20 0 -19 Q-4 -20 -8 -15Z" fill="#0d0b0a"/>
      <circle cx="0" cy="-27" r="4" fill="#0d0b0a"/>
      <path d="M8 0 L19 6 L19 10" fill="none" stroke="#2a1d16" stroke-width="2"/>
      <rect x="15" y="10" width="8" height="11" rx="2" fill="#c9a45c" stroke="#2a1d16"/>
      <circle cx="19" cy="15" r="7" fill="#c9a45c" opacity=".35" stroke="none" class="mini-listen-lamp"/>
    </g></svg>`;
    return s;
  }

  BZ.Mini.listen = function (opts) {
    opts = Object.assign({
      target: 62,
      labels: [{ text: '南坡织屋', angle: 220 }, { text: '溪边', angle: 160 }, { text: '祠堂', angle: 20 },
        { text: '猎屋', angle: 290 }, { text: '铜匠铺', angle: 95 }, { text: '山下 · 铜矿', angle: 62 }],
    }, opts || {});
    const target = norm(opts.target);
    const labels = opts.labels.map(l => ({ text: l.text, angle: norm(l.angle) }));

    return new Promise(resolve => {
      let labelsHtml = '';
      labels.forEach((l, i) => {
        const p = polar(l.angle, LABEL_R - 14);
        labelsHtml += `<div class="mini-listen-label" data-i="${i}" style="left:${p.x.toFixed(0)}px;top:${(p.y + 24).toFixed(0)}px">${U.esc(l.text)}</div>`;
      });
      const root = U.root('mini-listen', `
        <img class="mini-listen-bg" src="${U.asset('scenes/village.svg')}" alt="">
        ${mapSVG(labels)}
        <canvas class="mini-listen-cv" width="1600" height="900"></canvas>
        ${labelsHtml}
        <div class="mini-listen-seal">山下</div>
        <div class="mini-title">子时 · 循声</div>
        <div class="mini-sub">拖动听扇，转向哭声最响、最清的方向</div>
        <button class="btn red mini-listen-ok">就是这边</button>`);
      const cv = root.querySelector('canvas'), g = cv.getContext('2d');
      const okBtn = root.querySelector('.mini-listen-ok');
      const labelEls = [...root.querySelectorAll('.mini-listen-label')];
      const seal = root.querySelector('.mini-listen-seal');

      // ───── 状态 ─────
      let goal = 220;        // 玩家要转到的角度
      let ang = goal;        // 显示角度（缓动跟随）
      let dragging = false, grabOff = 0, lastPtrA = 0;
      let dwellStart = 0, dwellMode = null, lastMoveA = ang; // dwellMode: 'release' | 'hold'
      let wrong = 0, done = false, solvedAt = 0, everMoved = false;
      let lastJudgeLabel = -1;
      const t0 = performance.now();
      let hintTimer = setTimeout(() => !done && U.tip(root, '慢慢转一圈：扇里声纹最密、最亮的那边，就是哭声来处', 4200), 20000);

      // ───── 声音：持续的夜啼 + 风声 ─────
      const snd = makeSound();
      // 抽泣的时间表（以 performance 秒计；无声也用它驱动画面）
      const sobs = [];
      let nextSob = performance.now() / 1000 + 0.4;
      function scheduleSobs() {
        const now = performance.now() / 1000;
        while (nextSob < now + 1.6) {
          const short = Math.random() < 0.22;
          const dur = short ? 0.42 : 0.95 + Math.random() * 0.3;
          const s = { t: nextSob, dur, lo: 480 + Math.random() * 60, hi: (short ? 640 : 720) + Math.random() * 90 };
          sobs.push(s); snd.sob(s, now);
          nextSob += dur + (short ? 0.12 : 0.3 + Math.random() * 0.45);
        }
        while (sobs.length && sobs[0].t + sobs[0].dur < now - 1) sobs.shift();
      }
      const sobTimer = setInterval(scheduleSobs, 200);
      scheduleSobs();
      function sobLevel(now) {
        for (const s of sobs) {
          if (now >= s.t && now <= s.t + s.dur) {
            const k = (now - s.t) / s.dur;
            return k < 0.18 ? k / 0.18 : Math.pow(1 - (k - 0.18) / 0.82, 1.5);
          }
        }
        return 0;
      }

      // ───── 交互 ─────
      const ptrAngle = e => { const p = U.toStage(e); return norm(Math.atan2(p.x - CX, -(p.y - CY)) * 180 / Math.PI); };
      cv.addEventListener('pointerdown', e => {
        if (done) return;
        const p = U.toStage(e);
        if (Math.hypot(p.x - CX, p.y - CY) > R + 60) return;
        BZ.Audio.ensure(); snd.start();
        dragging = true; everMoved = true;
        try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 合成事件无捕获 */ }
        root.classList.add('grabbing');
        lastPtrA = ptrAngle(e);
        // 点在扇面里：相对拖动；点在别处：扇面转过去
        const d = Math.abs(diff(lastPtrA, goal));
        grabOff = d < FAN_HALF + 8 ? diff(goal, lastPtrA) : 0;
        if (!grabOff) goal = lastPtrA;
        dwellMode = null;
      });
      cv.addEventListener('pointermove', e => {
        if (!dragging) {
          if (!done) { const p = U.toStage(e); cv.style.cursor = Math.hypot(p.x - CX, p.y - CY) < R + 60 ? 'grab' : 'default'; }
          return;
        }
        lastPtrA = ptrAngle(e);
        goal = norm(lastPtrA + grabOff);
      });
      const up = e => {
        if (!dragging) return;
        dragging = false; root.classList.remove('grabbing');
        try { cv.releasePointerCapture(e.pointerId); } catch (_) { /* 已释放 */ }
        dwellMode = 'release'; dwellStart = performance.now(); lastMoveA = goal;
      };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);
      const onKey = e => {
        if (done) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          BZ.Audio.ensure(); snd.start(); everMoved = true;
          goal = norm(goal + (e.key === 'ArrowLeft' ? -4 : 4));
          dwellMode = 'release'; dwellStart = performance.now(); lastMoveA = goal;
          e.preventDefault();
        } else if (e.key === 'Enter' || e.key === ' ') { judge(true); e.preventDefault(); }
      };
      addEventListener('keydown', onKey);
      okBtn.addEventListener('click', () => { BZ.Audio.ensure(); snd.start(); judge(true); });
      // 首次进入时尽量直接起声（游戏里已有用户手势）
      BZ.Audio.ensure(); snd.start();

      function nearestLabel(a) {
        let best = -1, bd = 999;
        labels.forEach((l, i) => { const d = Math.abs(diff(a, l.angle)); if (d < bd) { bd = d; best = i; } });
        return { i: best, d: bd };
      }
      function judge(explicit) {
        if (done) return;
        const a = norm(ang);
        if (Math.abs(diff(a, target)) <= OK_DEG) return win(a);
        const n = nearestLabel(a);
        if (!explicit && (n.d > 22 || n.i === lastJudgeLabel)) return; // 松手停在空处或同一处，不算一次猜错
        wrong++; lastJudgeLabel = n.i;
        U.tip(root, n.d <= 22 ? feedbackFor(labels[n.i].text) : '这边的声音发闷，不是这里。');
        root.classList.remove('shake'); void root.offsetWidth; root.classList.add('shake');
        if (labelEls[n.i] && n.d <= 22) { labelEls[n.i].classList.remove('no'); void labelEls[n.i].offsetWidth; labelEls[n.i].classList.add('no'); }
      }

      function win(a) {
        done = true; solvedAt = performance.now();
        dwellMode = null; dragging = false;
        root.classList.add('won'); root.classList.remove('grabbing');
        cv.style.cursor = 'default'; okBtn.disabled = true;
        clearTimeout(hintTimer);
        BZ.Audio.gong(false);
        setTimeout(() => BZ.Audio.gong(true), 650);
        const tl = labels.findIndex(l => Math.abs(diff(l.angle, target)) < 1);
        if (labelEls[tl]) labelEls[tl].classList.add('hit');
        const sp = polar(target, 440);
        seal.style.left = sp.x + 'px'; seal.style.top = sp.y + 'px';
        setTimeout(() => seal.classList.add('on'), 900);
        snd.focus();
        setTimeout(() => finish(Math.round(a)), 3200);
      }

      let finished = false;
      function finish(a) {
        if (finished) return;
        finished = true; done = true;
        cancelAnimationFrame(raf); clearInterval(sobTimer); clearTimeout(hintTimer);
        removeEventListener('keydown', onKey);
        snd.stop();
        BZ.Mini._active = null;
        root.style.transition = 'opacity .4s'; root.style.opacity = '0';
        setTimeout(() => { root.remove(); resolve({ card: 'shanxia', angle: a, wrong }); }, 400);
      }
      BZ.Mini._active = { name: 'listen', solve() { ang = goal = target; finish(Math.round(target)); } };

      // ───── 画面循环 ─────
      let raf = 0, last = performance.now();
      const ripples = []; let rippleAcc = 0;
      const motes = [];
      function frame(nowMs) {
        const dt = Math.min(0.05, (nowMs - last) / 1000); last = nowMs;
        const now = nowMs / 1000;
        if (done && !finished) goal = ang + diff(target, ang) * 0.12 + 0; // 成功后轻轻吸附到真方向
        ang = norm(ang + diff(goal, ang) * Math.min(1, dt * 14));
        const d = diff(target, ang);
        const c = Math.exp(-Math.pow(d / 34, 2));          // 0..1 对准程度
        const lv = snd.level(), sob = lv != null ? lv : sobLevel(now);   // 有真录音时，声纹跟着真哭声走
        snd.update(c, d);

        // 停留判定
        if (!done) {
          if (dragging) {
            if (Math.abs(diff(goal, lastMoveA)) > 2.5) { lastMoveA = goal; dwellStart = nowMs; dwellMode = 'hold'; }
            else if (!dwellMode) { dwellMode = 'hold'; dwellStart = nowMs; }
          }
          const ready = dwellMode === 'release' || (dwellMode === 'hold' && Math.abs(diff(target, ang)) <= OK_DEG);
          if (ready && nowMs - dwellStart > 1050) { const m = dwellMode; dwellMode = null; judge(false); if (m === 'hold' && !done) dwellMode = null; }
        }

        // 地名高亮
        labelEls.forEach((el, i) => el.classList.toggle('on', Math.abs(diff(labels[i].angle, ang)) < FAN_HALF));

        g.clearRect(0, 0, 1600, 900);
        drawFan(ang, c, sob, now);
        // 声纹涟漪：从扇口外缘往里走（声音传来）
        const rate = done ? 14 : 1.2 + 8 * c;
        rippleAcc += dt * rate;
        while (rippleAcc > 1) { rippleAcc -= 1; ripples.push({ r: FAN_R, ph: Math.random() * 6 }); }
        const speed = 70 + 120 * c;
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i]; rp.r -= speed * dt;
          if (rp.r < FAN_R0 + 6) { ripples.splice(i, 1); continue; }
          drawRipple(ang, rp, c, sob, now);
        }
        // 墨点：对准时从扇口飘进来
        if (!done && Math.random() < c * dt * 30) {
          const a = ang + (Math.random() * 2 - 1) * FAN_HALF * 0.9;
          motes.push({ a, r: FAN_R + 10, life: 1, v: 60 + Math.random() * 80 });
        }
        for (let i = motes.length - 1; i >= 0; i--) {
          const m = motes[i]; m.r -= m.v * dt; m.life -= dt * 0.7;
          if (m.r < FAN_R0 || m.life <= 0) { motes.splice(i, 1); continue; }
          const p = polar(m.a, m.r);
          g.fillStyle = `rgba(232,133,122,${(0.5 * m.life * c).toFixed(3)})`;
          g.beginPath(); g.arc(p.x, p.y, 1.6 + 1.4 * m.life, 0, Math.PI * 2); g.fill();
        }
        // 停留进度
        if (!done && dwellMode && (dwellMode === 'release' || Math.abs(diff(target, ang)) <= OK_DEG)) {
          const k = clamp((nowMs - dwellStart) / 1050, 0, 1);
          const p = polar(ang, FAN_R + 26);
          g.strokeStyle = 'rgba(201,164,92,.25)'; g.lineWidth = 3;
          g.beginPath(); g.arc(p.x, p.y, 11, 0, Math.PI * 2); g.stroke();
          g.strokeStyle = '#c9a45c';
          g.beginPath(); g.arc(p.x, p.y, 11, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke();
        }
        if (done) drawWinLine(nowMs);
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);

      function fanPath(a, r0, r1, half) {
        const s = rad(a - half - 90), e = rad(a + half - 90);
        g.beginPath();
        g.arc(CX, CY, r1, s, e);
        g.arc(CX, CY, r0, e, s, true);
        g.closePath();
      }
      function drawFan(a, c, sob, now) {
        const won = done;
        // 扇面纸
        const gr = g.createRadialGradient(CX, CY, FAN_R0, CX, CY, FAN_R);
        const base = won ? '201,164,92' : '239,227,204';
        gr.addColorStop(0, `rgba(${base},${(0.2 + 0.12 * c).toFixed(3)})`);
        gr.addColorStop(0.7, `rgba(${base},${(0.08 + 0.1 * c + 0.06 * c * sob).toFixed(3)})`);
        gr.addColorStop(1, `rgba(${base},${(0.03 + 0.05 * c).toFixed(3)})`);
        fanPath(a, FAN_R0, FAN_R, FAN_HALF);
        g.fillStyle = gr; g.fill();
        // 扇骨
        g.lineCap = 'round';
        for (let k = -FAN_HALF; k <= FAN_HALF + 0.01; k += FAN_HALF / 4) {
          const p0 = polar(a + k * 0.55, 22), p1 = polar(a + k, FAN_R);
          const edge = Math.abs(Math.abs(k) - FAN_HALF) < 0.01;
          g.strokeStyle = edge ? `rgba(185,130,90,${0.85})` : `rgba(138,90,59,${0.35 + 0.2 * c})`;
          g.lineWidth = edge ? 2.4 : 1;
          g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
        }
        // 扇缘
        g.strokeStyle = won ? '#c9a45c' : `rgba(185,130,90,.9)`; g.lineWidth = 2;
        g.beginPath(); g.arc(CX, CY, FAN_R, rad(a - FAN_HALF - 90), rad(a + FAN_HALF - 90)); g.stroke();
        g.strokeStyle = 'rgba(138,90,59,.6)'; g.lineWidth = 1;
        g.beginPath(); g.arc(CX, CY, FAN_R - 8, rad(a - FAN_HALF - 90), rad(a + FAN_HALF - 90)); g.stroke();
        g.beginPath(); g.arc(CX, CY, FAN_R0, rad(a - FAN_HALF - 90), rad(a + FAN_HALF - 90)); g.stroke();
        // 扇钉
        const pv = polar(a, 22);
        g.fillStyle = '#b8322a'; g.beginPath(); g.arc(pv.x, pv.y, 4, 0, Math.PI * 2); g.fill();
        // 扇外缘的耳形把手
        const ph = polar(a, FAN_R + 4);
        g.fillStyle = won ? '#c9a45c' : '#8a5a3b';
        g.beginPath(); g.arc(ph.x, ph.y, 5, 0, Math.PI * 2); g.fill();
      }
      function drawRipple(a, rp, c, sob, now) {
        const fade = Math.sin(Math.PI * (rp.r - FAN_R0) / (FAN_R - FAN_R0));
        const alpha = done ? 0.4 * fade : (0.12 + 0.75 * c * (0.45 + 0.55 * sob)) * fade;
        const amp = done ? 2 : (1 + 6 * c * sob);
        // 颜色：偏离时灰赭，对准时桃红→金
        const col = done ? [201, 164, 92] : [Math.round(138 + (232 - 138) * c), Math.round(110 + (133 - 110) * c), Math.round(90 + (122 - 90) * c)];
        g.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${alpha.toFixed(3)})`;
        g.lineWidth = 1 + 1.6 * c;
        g.beginPath();
        const half = FAN_HALF - 2, steps = 36;
        for (let i = 0; i <= steps; i++) {
          const k = -half + (2 * half * i) / steps;
          const w = Math.sin(k * 0.32 + now * 7 + rp.ph) * amp * (c > 0.3 ? 1 : 0.3);
          const p = polar(a + k, rp.r + w);
          i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y);
        }
        g.stroke();
      }
      function drawWinLine(nowMs) {
        const k = clamp((nowMs - solvedAt) / 1100, 0, 1), e = 1 - Math.pow(1 - k, 3);
        const rEnd = FAN_R0 + (R - 20 - FAN_R0) * e;
        g.save();
        g.shadowColor = 'rgba(201,164,92,.9)'; g.shadowBlur = 16;
        g.strokeStyle = '#efd9a0'; g.lineWidth = 2.6; g.lineCap = 'round';
        g.beginPath();
        for (let r = FAN_R0; r <= rEnd; r += 4) {
          const w = Math.sin(r * 0.09 - nowMs / 120) * 6 * (1 - r / R * 0.5);
          const p = polar(target + w * 0.25, r);
          r === FAN_R0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y);
        }
        g.stroke();
        g.restore();
        const tip = polar(target, rEnd);
        const ink = g.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 40 + 30 * k);
        ink.addColorStop(0, `rgba(95,160,138,${0.55 * (k < 1 ? 1 : 0.7)})`); ink.addColorStop(1, 'rgba(95,160,138,0)');
        g.fillStyle = ink; g.beginPath(); g.arc(tip.x, tip.y, 70, 0, Math.PI * 2); g.fill();
      }
    });
  };

  // ───── 声音：优先用真人录的婴儿哭（sfx_cry.mp3，循环放）；本地双击打开（file://）读不到录音时，退回合成的抽泣 ─────
  function makeSound() {
    let nodes = null, started = false, real = null, stopped = false;
    const A0 = BZ.Audio;
    const bufP = A0 && A0.buffer ? A0.buffer('sfx_cry').catch(() => null) : Promise.resolve(null);
    function startReal(buf) {
      const A = BZ.Audio, ctx = A.ctx;
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const vol = ctx.createGain(); vol.gain.value = 0.0001;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 0.7;
      const trim = ctx.createGain(); trim.gain.value = 0.5;          // 录音本身很响，压到和原来差不多
      const an = ctx.createAnalyser(); an.fftSize = 1024;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      src.loopStart = A.CRY_OFF || 0.55; src.loopEnd = Math.max(src.loopStart + 1, buf.duration - 0.05);
      src.connect(trim); trim.connect(an); trim.connect(lp); lp.connect(vol);
      if (panner) { vol.connect(panner); panner.connect(A.out); } else vol.connect(A.out);
      src.start(ctx.currentTime, src.loopStart);
      real = { src, an, data: new Float32Array(an.fftSize) };
      return { panner, vol, lp, extra: [trim, an], srcs: [src] };
    }
    function start() {
      if (started) return;
      const A = BZ.Audio; A.ensure();
      const ctx = A.ctx; if (!ctx) return;
      started = true;
      bufP.then(buf => {
        if (!started || nodes || stopped || !document.querySelector('.mini-listen')) return;   // 录音还没解码完就退出了：什么都不起，免得漏音
        if (buf) return startWith(ctx, A, startReal(buf));
        const E = startEl(ctx, A);
        startWith(ctx, A, null, E);
      });
    }
    // file:// 下的退路：同一段录音用 <audio> 循环，跳过开头的静音；没有左右声道，只靠音量远近
    function startEl(ctx, A) {
      try {
        const off = A.CRY_OFF || 0.55;
        const a = new Audio('assets/audio/sfx_cry.mp3');
        a.preload = 'auto'; a.playsInline = true; a.volume = 0;
        const jump = () => { try { a.currentTime = off; } catch (e) { } };
        a.addEventListener('loadedmetadata', jump, { once: true });
        a.addEventListener('ended', () => { jump(); a.play().catch(() => { }); });
        jump();
        const p = a.play();
        if (p && p.catch) p.catch(() => { });
        return a;
      } catch (e) { return null; }
    }
    function startWith(ctx, A, R, elAudio) {
      if (elAudio) {
        const { wind, wg, wl, wf, wlg } = makeWind(ctx, A);
        nodes = { ctx, panner: null, vol: null, lp: null, env: null, oscs: [], lfos: [], wind, wg, wl, elAudio, all: [wf, wg, wlg] };
        return;
      }
      if (R) {
        const { panner, vol, lp } = R;
        const { wind, wg, wl, wf, wlg } = makeWind(ctx, A);
        nodes = { ctx, panner, vol, lp, env: null, oscs: R.srcs, lfos: [], wind, wg, wl, all: [panner, vol, lp, wf, wg, wlg, ...R.extra] };
        vol.gain.setTargetAtTime(0.3, ctx.currentTime, 0.4);
        return;
      }
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const vol = ctx.createGain(); vol.gain.value = 0.0001;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 0.7;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 1.6;
      const env = ctx.createGain(); env.gain.value = 0.0001;
      const oscs = [], lfos = [];
      [0, 7].forEach(det => {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det; o.frequency.value = 520;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 6.5;
        const lg = ctx.createGain(); lg.gain.value = 22;
        lfo.connect(lg); lg.connect(o.frequency);
        o.connect(bp); o.start(); lfo.start();
        oscs.push(o); lfos.push(lfo);
      });
      bp.connect(lp); lp.connect(env); env.connect(vol);
      if (panner) { vol.connect(panner); panner.connect(A.out); } else vol.connect(A.out);
      const { wind, wg, wl, wf, wlg } = makeWind(ctx, A);
      nodes = { ctx, panner, vol, lp, env, oscs, lfos, wind, wg, wl, all: [panner, vol, lp, bp, env, wf, wg, wlg] };
      vol.gain.setTargetAtTime(0.3, ctx.currentTime, 0.4);
    }
    // 风声
    function makeWind(ctx, A) {
      const wind = ctx.createBufferSource(); wind.buffer = A.noise(3); wind.loop = true;
      const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 0.6;
      const wg = ctx.createGain(); wg.gain.value = 0.0001;
      const wl = ctx.createOscillator(); wl.frequency.value = 0.17;
      const wlg = ctx.createGain(); wlg.gain.value = 0.012;
      wl.connect(wlg); wlg.connect(wg.gain);
      wind.connect(wf); wf.connect(wg); wg.connect(A.out); wind.start(); wl.start();
      return { wind, wg, wl, wf, wlg };
    }
    // 真录音的响度（0~1），给画面上的声纹用；没有真录音时返回 null
    function level() {
      if (!real || !nodes) return null;
      real.an.getFloatTimeDomainData(real.data);
      let sum = 0; for (let i = 0; i < real.data.length; i++) sum += real.data[i] * real.data[i];
      return Math.min(1, Math.sqrt(sum / real.data.length) / 0.12);
    }
    function sob(s, perfNow) {
      if (!nodes || !nodes.env) return;
      const { ctx, env, oscs } = nodes;
      const t = ctx.currentTime + Math.max(0, s.t - perfNow);
      oscs.forEach(o => {
        o.frequency.setValueAtTime(s.lo, t);
        o.frequency.linearRampToValueAtTime(s.hi, t + s.dur * 0.3);
        o.frequency.linearRampToValueAtTime(s.lo * 0.84, t + s.dur);
      });
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(0.16, t + Math.min(0.2, s.dur * 0.3));
      env.gain.exponentialRampToValueAtTime(0.0001, t + s.dur);
    }
    let focused = false;
    function update(c, d) {
      if (!nodes) return;
      const { ctx, panner, vol, lp, wg, elAudio } = nodes, t = ctx.currentTime;
      if (focused) c = 1, d = 0;
      if (elAudio) {
        elAudio.volume = Math.max(0, Math.min(1, (0.05 + 0.95 * Math.pow(c, 1.3)) * 0.5));
        wg.gain.setTargetAtTime(0.018 + 0.05 * (1 - c), t, 0.2);
        return;
      }
      vol.gain.setTargetAtTime(0.07 + 0.93 * Math.pow(c, 1.3), t, 0.08);
      lp.frequency.setTargetAtTime(320 + 5200 * c * c, t, 0.08);
      if (panner) panner.pan.setTargetAtTime(clamp(d / 90, -1, 1) * 0.85, t, 0.08);
      wg.gain.setTargetAtTime(0.018 + 0.05 * (1 - c), t, 0.2);
    }
    function stop() {
      stopped = true;
      if (!nodes) return;
      const { ctx, vol, wg, oscs, lfos, wind, wl, elAudio } = nodes, t = ctx.currentTime;
      if (elAudio) { try { elAudio.pause(); elAudio.src = ''; } catch (e) { } }
      if (vol) { vol.gain.cancelScheduledValues(t); vol.gain.setTargetAtTime(0.0001, t, 0.08); }
      wg.gain.cancelScheduledValues(t); wg.gain.setTargetAtTime(0.0001, t, 0.08);
      const n = nodes; nodes = null;
      setTimeout(() => {
        [...oscs, ...lfos, wind, wl].forEach(o => { try { o.stop(); } catch (_) { /* 已停 */ } });
        n.all.forEach(x => x && x.disconnect());
      }, 400);
    }
    return { start, sob, update, stop, level, focus() { focused = true; } };
  }
})();
