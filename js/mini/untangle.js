/* 解结 · 玉镯结扣
 * BZ.Mini.untangle({ firstTime }) → Promise<{ ok:true, moves, time }>（time 单位：秒）
 * 祠堂梁上的结绳被缠成一团乱结，中间系着一只青白玉镯。拖动绳结，让所有绳子都不再交叉。
 * 玩法即经典 Untangle：先在一张平面图上布点连线（解），再把可动的绳结打乱。
 * 玉镯是图里一个固定不动的枢纽：有 2～3 根赤绳穿过玉镯，系在镯心的结上。
 * 交叉的绳子绷直、发红、微微颤；不交叉的松垂。全部不交叉时结松开，玉镯叮的一声落下。
 * 自动化：BZ.Mini._active.solve() 把绳结移到内部保存的解位置并播收尾；_active.debug() 返回当前局面。
 * 生成器单独暴露为 BZ.Mini.untangle._gen(rand) 供测试。
 */
(function () {
  const U = BZ.MiniUtil;
  const C = { x: 800, y: 500 };            // 玉镯中心（固定）
  const RING_R = 68;                        // 玉镯中心线半径
  const RING_KEEP = 128;                    // 绳结不能拖进玉镯这么近
  const BOUND = { x0: 70, x1: 1530, y0: 160, y1: 850 };
  const HIT_R = 52;

  // ───── 几何 ─────
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const orient = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  function segX(a, b, c, d) {
    const d1 = orient(c, d, a), d2 = orient(c, d, b), d3 = orient(a, b, c), d4 = orient(a, b, d);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }
  function segPt(a, b, c, d) {
    const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y };
    const den = r.x * s.y - r.y * s.x;
    if (!den) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
    return { x: a.x + r.x * t, y: a.y + r.y * t };
  }
  function segDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
  }
  // 交叉的边对（共端点的不算）
  function crossPairs(pos, edges) {
    const out = [];
    for (let i = 0; i < edges.length; i++) {
      const [a, b] = edges[i];
      for (let j = i + 1; j < edges.length; j++) {
        const [c, d] = edges[j];
        if (a === c || a === d || b === c || b === d) continue;
        if (segX(pos[a], pos[b], pos[c], pos[d])) out.push([i, j]);
      }
    }
    return out;
  }

  // ───── 出题：平面图（解）→ 打乱 ─────
  // 位置数组 pos[0..n-1] 是可动的绳结，pos[n] 是玉镯（固定在 C）
  function samplePts(n, R) {
    for (let t = 0; t < 40; t++) {
      const pts = [];
      for (let k = 0; k < 3000 && pts.length < n; k++) {
        const p = { x: 250 + R() * 1100, y: 215 + R() * 585 };
        if (Math.hypot(p.x - C.x, (p.y - C.y) * 1.25) < 215) continue;
        if (pts.some(q => dist(p, q) < 180)) continue;
        pts.push(p);
      }
      if (pts.length === n) return pts;
    }
    return null;
  }
  function connected(n, edges) {
    const adj = Array.from({ length: n + 1 }, () => []);
    edges.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
    const seen = new Set([0]), st = [0];
    while (st.length) for (const v of adj[st.pop()]) if (!seen.has(v)) { seen.add(v); st.push(v); }
    return seen.size === n + 1;
  }
  function buildEdges(pts, R) {
    const n = pts.length, H = n, all = pts.concat([C]);
    const edges = [];
    const ok = (a, b) => {
      const A = all[a], B = all[b];
      for (let k = 0; k <= n; k++) if (k !== a && k !== b && segDist(all[k], A, B) < 58) return false;
      if (b !== H && segDist(C, A, B) < RING_KEEP + 12) return false;
      for (const [c, d] of edges) if (c !== a && c !== b && d !== a && d !== b && segX(A, B, all[c], all[d])) return false;
      return true;
    };
    // 穿过玉镯的绳：挑离玉镯最近、方向错开的 2～3 个结
    const hubK = R() < 0.5 ? 2 : 3, hubAng = [];
    const byD = [...Array(n).keys()].sort((i, j) => dist(all[i], C) - dist(all[j], C));
    for (const i of byD) {
      if (hubAng.length >= hubK) break;
      const a = Math.atan2(all[i].y - C.y, all[i].x - C.x);
      if (hubAng.some(b => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 1.0)) continue;
      if (!ok(i, H)) continue;
      edges.push([i, H]); hubAng.push(a);
    }
    if (hubAng.length < 2) return null;
    // 贪心连出尽量多的不交叉的边，再随机删到目标数
    const cand = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const L = dist(all[i], all[j]);
      if (L < 600) cand.push({ i, j, w: L * (0.75 + 0.5 * R()) });
    }
    cand.sort((p, q) => p.w - q.w);
    for (const c of cand) if (ok(c.i, c.j)) edges.push([c.i, c.j]);
    const target = Math.round(n * 1.3) + (R() < 0.5 ? 0 : 1) + hubAng.length;
    const deg = Array(n + 1).fill(0);
    edges.forEach(([a, b]) => { deg[a]++; deg[b]++; });
    const order = edges.filter(e => e[1] !== H).sort(() => R() - 0.5);
    for (const e of order) {
      if (edges.length <= target) break;
      const [a, b] = e;
      if (deg[a] <= 2 || deg[b] <= 2) continue;
      const rest = edges.filter(x => x !== e);
      if (!connected(n, rest)) continue;
      edges.splice(edges.indexOf(e), 1); deg[a]--; deg[b]--;
    }
    if (edges.length > target + 1) return null;
    for (let i = 0; i < n; i++) if (deg[i] < 2) return null;
    if (!connected(n, edges)) return null;
    return edges;
  }
  function scramble(n, edges, R, want) {
    let best = null, bestX = -1;
    for (let t = 0; t < 400; t++) {
      const pos = [];
      for (let k = 0; k < 4000 && pos.length < n; k++) {
        const a = R() * Math.PI * 2, r = 0.25 + 0.75 * Math.sqrt(R());
        const p = { x: C.x + Math.cos(a) * r * 470, y: C.y + Math.sin(a) * r * 290 };
        if (dist(p, C) < RING_KEEP + 22) continue;
        if (pos.some(q => dist(p, q) < 110)) continue;
        pos.push(p);
      }
      if (pos.length < n) continue;
      // 交叉数落在 [want, cap] 最好：太少没意思，太多一眼看去像一团麻、劝退
      const x = crossPairs(pos.concat([C]), edges).length, cap = want + 8;
      const score = v => v < want ? v : v <= cap ? 1000 : 1000 - (v - cap);
      if (score(x) > score(bestX)) { bestX = x; best = pos; }
      if (x >= want && x <= cap) break;
    }
    return bestX >= 5 ? { pos: best, cross: bestX } : null;
  }
  // 保底题（生成器连续失败时用，几乎不会发生）
  const FALLBACK = {
    sol: [{ x: 470, y: 300 }, { x: 800, y: 250 }, { x: 1130, y: 300 }, { x: 1250, y: 560 }, { x: 1010, y: 760 },
      { x: 600, y: 760 }, { x: 350, y: 560 }, { x: 800, y: 790 }],
    edges: [[0, 8], [3, 8], [7, 8], [0, 1], [1, 2], [2, 3], [3, 4], [4, 7], [7, 5], [5, 6], [6, 0], [1, 3], [5, 0]],
  };
  function gen(R) {
    R = R || Math.random;
    for (let attempt = 0; attempt < 80; attempt++) {
      const n = 7 + Math.floor(R() * 3);
      const sol = samplePts(n, R); if (!sol) continue;
      const edges = buildEdges(sol, R); if (!edges) continue;
      const st = scramble(n, edges, R, Math.max(7, Math.round(edges.length * 0.6))); if (!st) continue;
      return { n, sol, edges, start: st.pos, cross: st.cross };
    }
    const n = FALLBACK.sol.length, edges = FALLBACK.edges.map(e => e.map(v => v === 8 ? n : v));
    const st = scramble(n, edges, R, 7) || { pos: FALLBACK.sol.map((p, i) => ({ x: 1600 - p.x, y: FALLBACK.sol[(i + 3) % n].y })), cross: -1 };
    return { n, sol: FALLBACK.sol.map(p => ({ ...p })), edges, start: st.pos, cross: st.cross, fallback: true };
  }

  // ───── 美术 ─────
  const ROPE = {
    red: { base: '#b8322a', fiber: '#e8857a', dark: '#5a1a15' },
    cyan: { base: '#2f6f7e', fiber: '#7fb0b8', dark: '#173a42' },
    hemp: { base: '#b9825a', fiber: '#e4d3b4', dark: '#5a3b26' },
  };
  const KNOT = `<g class="ut-knot">
      <circle r="18" fill="#b9825a" stroke="#1a1414" stroke-width="2.2"/>
      <path d="M-14 -9 Q0 -2 14 -9 M-17 0 Q0 9 17 0 M-13 9 Q0 16 13 9" fill="none" stroke="#8a5a3b" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M-7 -16 Q-11 0 -6 16 M7 -16 Q11 0 6 16" fill="none" stroke="#2a1d16" stroke-width="1.5" stroke-linecap="round" opacity=".75"/>
      <path d="M-9 -10 Q-5 -14 1 -14" fill="none" stroke="#efe3cc" stroke-width="2" stroke-linecap="round" opacity=".45"/>
    </g>`;
  const L = 'stroke="#1a1414" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
  const CHARMS = {
    copper: `<path d="M-15 32 L-4 25 L12 28 L17 41 L7 52 L-10 49 L-18 39Z" fill="#5fa08a" ${L}/>
      <path d="M-4 25 L-2 38 L17 41 M-2 38 L-10 49" fill="none" stroke="#2e5a4e" stroke-width="1.6"/>
      <path d="M-2 38 L7 52 L17 41Z" fill="#2e5a4e" opacity=".7"/>
      <circle cx="-8" cy="35" r="1.8" fill="#c9a45c"/><circle cx="6" cy="33" r="1.4" fill="#c9a45c"/>`,
    millet: `<path d="M0 22 Q4 40 -2 62" fill="none" stroke="#8a5a3b" stroke-width="2.4" stroke-linecap="round"/>
      ${[[2, 30], [-3, 36], [4, 40], [-2, 46], [3, 51], [-3, 56], [1, 61]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3.6" fill="#c9a45c" stroke="#1a1414" stroke-width="1.3"/>`).join('')}
      <path d="M2 26 Q14 30 18 42" fill="none" stroke="#b9825a" stroke-width="1.8" stroke-linecap="round"/>`,
    whitehair: `<path d="M-2 22 C-12 34 -2 46 -10 62 M0 22 C4 36 -4 48 4 64 M2 22 C12 32 6 46 14 58" fill="none" stroke="#1a1414" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M-2 22 C-12 34 -2 46 -10 62 M0 22 C4 36 -4 48 4 64 M2 22 C12 32 6 46 14 58" fill="none" stroke="#dfe6ea" stroke-width="2.4" stroke-linecap="round"/>`,
    antler: `<path d="M0 22 L0 36 Q-2 50 -12 60 M0 36 Q8 44 16 46 M-3 48 Q-14 46 -18 38 M-7 55 Q-4 62 2 64" fill="none" stroke="#1a1414" stroke-width="7" stroke-linecap="round"/>
      <path d="M0 22 L0 36 Q-2 50 -12 60 M0 36 Q8 44 16 46 M-3 48 Q-14 46 -18 38 M-7 55 Q-4 62 2 64" fill="none" stroke="#e4d3b4" stroke-width="4" stroke-linecap="round"/>`,
    cowrie: `<path d="M0 22 L0 28" stroke="#8a5a3b" stroke-width="3"/>
      <ellipse cx="0" cy="42" rx="12" ry="16" fill="#efe3cc" ${L}/>
      <path d="M0 29 Q-3 42 0 55" fill="none" stroke="#1a1414" stroke-width="2"/>
      <path d="M-3 34 h-3 M-3 40 h-3 M-3 46 h-3 M3 37 h3 M3 43 h3 M3 49 h3" stroke="#8a5a3b" stroke-width="1.3"/>`,
    bone: `<path d="M0 22 L0 28" stroke="#8a5a3b" stroke-width="3"/>
      <path d="M-5 32 C-12 26 -14 36 -7 37 L-7 52 C-14 53 -12 63 -5 57 C-3 62 5 62 5 57 C12 63 14 53 7 52 L7 37 C14 36 12 26 5 32 C3 27 -3 27 -5 32Z" fill="#e4d3b4" ${L}/>
      <path d="M-2 40 L-2 50" stroke="#b9825a" stroke-width="1.2"/>`,
    feather: `<path d="M0 22 C-12 34 -12 52 -2 66 C10 54 12 36 0 22Z" fill="#8a5a3b" ${L}/>
      <path d="M0 22 Q0 44 -2 70" fill="none" stroke="#efe3cc" stroke-width="1.6"/>
      <path d="M0 34 L-8 40 M0 42 L-9 49 M0 38 L7 43 M0 48 L8 52" stroke="#2a1d16" stroke-width="1.2"/>`,
    bead: `<path d="M0 22 L0 30" stroke="#8a5a3b" stroke-width="3"/>
      <circle cy="42" r="12" fill="#8a5a3b" ${L}/>
      <path d="M-11 39 Q0 45 11 39" fill="none" stroke="#b8322a" stroke-width="3"/>
      <circle cx="-4" cy="37" r="2.6" fill="#efe3cc" opacity=".4"/>
      <path d="M0 54 L-3 62 M0 54 L3 63" stroke="#b9825a" stroke-width="2" stroke-linecap="round"/>`,
    peach: `<path d="M0 22 Q-2 40 6 64 M-1 36 Q-12 40 -16 50 M2 48 Q12 48 16 40" fill="none" stroke="#1a1414" stroke-width="5" stroke-linecap="round"/>
      <path d="M0 22 Q-2 40 6 64 M-1 36 Q-12 40 -16 50 M2 48 Q12 48 16 40" fill="none" stroke="#5a3b26" stroke-width="3" stroke-linecap="round"/>
      ${[[-16, 50], [16, 40], [6, 64], [-6, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.2" fill="#e8857a" stroke="#1a1414" stroke-width="1.3"/>`).join('')}
      <path d="M-8 44 q-5 -6 -1 -9 q3 4 1 9Z M10 45 q6 -3 6 2 q-4 2 -6 -2Z" fill="#4f8a6b" stroke="#1a1414" stroke-width="1"/>`,
  };
  const CHARM_KEYS = Object.keys(CHARMS);

  function ringLayer(cls, r1, deco) {
    // 玉镯：三层描边叠出圆润的玉，r1 = 半圆弧数（patch 用一小段弧）
    return `<g class="${cls}">
      <circle r="${RING_R}" fill="none" stroke="#1a1414" stroke-width="25"/>
      <circle r="${RING_R}" fill="none" stroke="#b9cfc6" stroke-width="20"/>
      <circle r="${RING_R + 5}" fill="none" stroke="#7f9e93" stroke-width="7" opacity=".7"/>
      <circle r="${RING_R - 5}" fill="none" stroke="#eef3ef" stroke-width="4" opacity=".75"/>
      ${deco || ''}
    </g>`;
  }
  function arc(r, a) {
    return `M${(r * Math.cos(-a)).toFixed(2)} ${(r * Math.sin(-a)).toFixed(2)} A${r} ${r} 0 0 1 ${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }
  const PATCH_A = 0.27;
  const PATCH = `<path d="${arc(RING_R, PATCH_A)}" fill="none" stroke="#1a1414" stroke-width="25"/>
    <path d="${arc(RING_R, PATCH_A + 0.02)}" fill="none" stroke="#b9cfc6" stroke-width="20"/>
    <path d="${arc(RING_R + 5, PATCH_A + 0.02)}" fill="none" stroke="#7f9e93" stroke-width="7" opacity=".7"/>
    <path d="${arc(RING_R - 5, PATCH_A + 0.02)}" fill="none" stroke="#eef3ef" stroke-width="4" opacity=".75"/>`;
  const JADE_DECO = `<path d="${arc(RING_R + 2, 0.35)}" transform="rotate(-120)" fill="none" stroke="#4f8a6b" stroke-width="3" opacity=".35" stroke-linecap="round"/>
    <path d="${arc(RING_R - 1, 0.22)}" transform="rotate(40)" fill="none" stroke="#4f8a6b" stroke-width="2.4" opacity=".3" stroke-linecap="round"/>
    <path d="${arc(RING_R - 6, 0.4)}" transform="rotate(-150)" fill="none" stroke="#ffffff" stroke-width="3" opacity=".7" stroke-linecap="round"/>`;
  const CENTER_KNOT = `<g class="ut-hubknot">
      <path d="M-4 12 Q-8 26 -14 34 M4 12 Q9 24 12 36" fill="none" stroke="#1a1414" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M-4 12 Q-8 26 -14 34 M4 12 Q9 24 12 36" fill="none" stroke="#b8322a" stroke-width="4" stroke-linecap="round"/>
      <rect x="-14" y="-14" width="28" height="28" rx="6" transform="rotate(45)" fill="#b8322a" stroke="#1a1414" stroke-width="2.2"/>
      <path d="M-9 -9 L9 9 M9 -9 L-9 9" stroke="#5a1a15" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M-6 -14 Q0 -18 6 -14" fill="none" stroke="#e8857a" stroke-width="2" stroke-linecap="round" opacity=".7"/>
    </g>`;

  // ───── 声音 ─────
  function makeSfx() {
    const live = new Set();
    const track = n => { live.add(n); n.onended = () => live.delete(n); return n; };
    const ctx = () => { try { BZ.Audio.ensure(); return BZ.Audio.ctx; } catch (e) { return null; } };
    function noise(dur, f0, q, vol, f1) {
      const c = ctx(); if (!c) return;
      const t = c.currentTime;
      const n = track(c.createBufferSource()); n.buffer = BZ.Audio.noise(dur + 0.02);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
      f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      n.connect(f); f.connect(g); g.connect(BZ.Audio.out); n.start(t); n.stop(t + dur + 0.02);
    }
    function tone(type, f0, f1, dur, vol, delay) {
      const c = ctx(); if (!c) return;
      const t = c.currentTime + (delay || 0);
      const o = track(c.createOscillator()); o.type = type;
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(BZ.Audio.out); o.start(t); o.stop(t + dur + 0.02);
    }
    return {
      grab() { noise(0.16, 520, 2.2, 0.16, 340); },                 // 麻绳一紧
      rustle() { noise(0.07, 1600 + Math.random() * 900, 3, 0.05); }, // 拖动时纤维擦过
      drop() { noise(0.1, 380, 1.6, 0.1); tone('triangle', 240, 200, 0.12, 0.05); },
      slack() { tone('triangle', 196, 150, 0.4, 0.14); noise(0.18, 300, 1.4, 0.06); },   // 一处交叉解开：绳子一松
      tight() { tone('sine', 820, 1040, 0.09, 0.05); noise(0.08, 2400, 4, 0.04); },      // 新添交叉：绳子勒紧
      ding() {                                                         // 玉镯落地
        [[2637, 0.16, 1.6], [3951, 0.08, 1.1], [5588, 0.05, 0.7], [1318, 0.06, 1.8]].forEach(([f, v, d]) => tone('sine', f, f * 0.998, d, v));
        tone('sine', 2800, 2795, 0.9, 0.06, 0.16);
      },
      stopAll() { live.forEach(n => { try { n.stop(); } catch (e) { /* 已停 */ } }); live.clear(); },
    };
  }

  const ease = {
    out: t => 1 - Math.pow(1 - t, 3),
    inOut: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  };

  BZ.Mini.untangle = function (opts) {
    opts = opts || {};
    const firstTime = opts.firstTime !== false;
    const uid = (BZ.Mini.untangle._n = (BZ.Mini.untangle._n || 0) + 1);
    const P = gen(Math.random);
    const n = P.n, H = n;

    return new Promise(resolve => {
      const root = U.root('mini-untangle', `
        <img class="ut-bg" src="${U.asset('scenes/shrine.svg')}" alt="">
        <div class="ut-shade"></div>
        <svg class="ut-svg" viewBox="0 0 1600 900" width="1600" height="900">
          <defs><g id="utPatch${uid}">${PATCH}</g></defs>
          <g class="ut-glows"></g>
          <g class="ut-ringback">${ringLayer('ut-ring', 0, JADE_DECO)}</g>
          <g class="ut-ropes"></g>
          <g class="ut-marks"></g>
          <g class="ut-ringfront"><g class="ut-patches"></g>${CENTER_KNOT}</g>
          <g class="ut-nodes"></g>
        </svg>
        <div class="ut-count"><span>还有</span><b>0</b><span>处交叉</span></div>
        <div class="mini-title">解 结</div>
        <div class="mini-sub">上古结绳而治——这团乱结，得一根根理开</div>`);
      const $ = s => root.querySelector(s);
      const svg = $('.ut-svg'), glowsG = $('.ut-glows'), ropesG = $('.ut-ropes'), marksG = $('.ut-marks'), nodesG = $('.ut-nodes');
      const ringBack = $('.ut-ringback'), ringFront = $('.ut-ringfront'), patchesG = $('.ut-patches');
      const countEl = $('.ut-count'), countNum = $('.ut-count b'), titleEl = $('.mini-title'), subEl = $('.mini-sub');
      const NS = 'http://www.w3.org/2000/svg';
      const mk = (tag, attrs, parent) => {
        const e = document.createElementNS(NS, tag);
        for (const k in attrs) e.setAttribute(k, attrs[k]);
        if (parent) parent.appendChild(e);
        return e;
      };
      const sfx = makeSfx();

      // ───── 状态 ─────
      const charms = CHARM_KEYS.slice().sort(() => Math.random() - 0.5);
      const nodes = P.start.map((p, i) => ({ x: p.x, y: p.y, vx: 0, ang: 0, angV: 0, charm: charms[i % charms.length], tw: null }));
      const pos = () => nodes.map(v => ({ x: v.x, y: v.y })).concat([ring]);
      const ring = { x: C.x, y: C.y, vy: 0, rot: 0, falling: false, landed: 0 };
      const colorsCycle = ['red', 'cyan', 'hemp'];
      let ci = Math.floor(Math.random() * 3);
      const edges = P.edges.map(([a, b]) => {
        const hub = b === H;
        const col = hub ? 'red' : colorsCycle[ci++ % 3];
        const e = { a, b, hub, col, sag: 0, taut: true, ph: Math.random() * 6, free: 0, freeFrom: null };
        e.g = mk('g', { class: 'ut-rope ' + col }, ropesG);
        e.glow = mk('path', { class: 'ut-glow' }, glowsG);
        e.out = mk('path', { class: 'out' }, e.g);
        e.base = mk('path', { class: 'base', stroke: ROPE[col].base }, e.g);
        e.fib = mk('path', { class: 'fib', stroke: ROPE[col].fiber }, e.g);
        e.fib2 = mk('path', { class: 'fib2', stroke: ROPE[col].dark }, e.g);
        return e;
      });
      // 绳结
      nodes.forEach((v, i) => {
        v.el = mk('g', { class: 'ut-node' }, nodesG);
        v.el.innerHTML = `<circle class="ut-hit" r="${HIT_R}"/><g class="ut-hang">${CHARMS[v.charm]}</g>${KNOT}`;
        v.hang = v.el.querySelector('.ut-hang');
        v.i = i;
      });
      ringBack.setAttribute('transform', `translate(${C.x} ${C.y})`);
      ringFront.setAttribute('transform', `translate(${C.x} ${C.y})`);

      let state = 'play', finished = false, moves = 0;
      const t0 = performance.now();
      let crossN = -1, crosses = [], tautSet = new Set();
      let drag = null, rustleAcc = 0;
      let raf = 0, last = t0, idleHintAt = t0 + 50000, idleHinted = false;
      const patchPool = [], markPool = [];

      function recount(silent) {
        crosses = crossPairs(pos(), edges.map(e => [e.a, e.b]));
        tautSet = new Set();
        crosses.forEach(([i, j]) => { tautSet.add(i); tautSet.add(j); });
        edges.forEach((e, i) => { e.taut = tautSet.has(i); });
        const nx = crosses.length;
        if (!silent && crossN >= 0 && nx !== crossN) (nx < crossN ? sfx.slack : sfx.tight)();
        if (nx !== crossN) {
          countNum.textContent = nx;
          countEl.classList.toggle('zero', nx === 0);
          countEl.classList.remove('bump'); void countEl.offsetWidth; countEl.classList.add('bump');
          if (nx === 0 && drag) countEl.querySelector('span:last-child').textContent = '处交叉——松手';
          else countEl.querySelector('span:last-child').textContent = '处交叉';
        }
        crossN = nx;
      }

      // ───── 交互 ─────
      function clampNode(p) {
        let x = Math.max(BOUND.x0, Math.min(BOUND.x1, p.x)), y = Math.max(BOUND.y0, Math.min(BOUND.y1, p.y));
        const d = Math.hypot(x - ring.x, y - ring.y);
        if (d < RING_KEEP) {
          const k = d < 1 ? 0 : RING_KEEP / d;
          if (d < 1) { x = ring.x; y = ring.y + RING_KEEP; } else { x = ring.x + (x - ring.x) * k; y = ring.y + (y - ring.y) * k; }
        }
        return { x, y };
      }
      function nodeAt(p) {
        let best = null, bd = HIT_R;
        for (const v of nodes) {
          const d = Math.hypot(v.x - p.x, v.y + 12 - p.y);   // 结 + 下面挂的小物件
          if (d < bd) { bd = d; best = v; }
        }
        return best;
      }
      svg.addEventListener('pointerdown', e => {
        if (state !== 'play' || drag) return;
        const p = U.toStage(e), v = nodeAt(p);
        if (!v) return;
        e.preventDefault();
        try { svg.setPointerCapture(e.pointerId); } catch (er) { /* 合成事件没有活动指针 */ }
        drag = { v, id: e.pointerId, dx: v.x - p.x, dy: v.y - p.y, sx: v.x, sy: v.y };
        v.el.classList.add('on');
        nodesG.appendChild(v.el);
        sfx.grab();
      });
      svg.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        const p = U.toStage(e), v = drag.v;
        const q = clampNode({ x: p.x + drag.dx, y: p.y + drag.dy });
        const mv = Math.hypot(q.x - v.x, q.y - v.y);
        v.vx = (q.x - v.x);
        v.x = q.x; v.y = q.y;
        rustleAcc += mv;
        if (rustleAcc > 110) { rustleAcc = 0; sfx.rustle(); }
        recount();
      });
      function endDrag(e) {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        const v = drag.v;
        v.el.classList.remove('on');
        if (Math.hypot(v.x - drag.sx, v.y - drag.sy) > 6) moves++;
        // 别和别的结叠在一起
        for (let k = 0; k < 6; k++) {
          const o = nodes.find(w => w !== v && Math.hypot(w.x - v.x, w.y - v.y) < 60);
          if (!o) break;
          const a = Math.atan2(v.y - o.y, v.x - o.x) || Math.random() * 6;
          const q = clampNode({ x: o.x + Math.cos(a) * 64, y: o.y + Math.sin(a) * 64 });
          v.x = q.x; v.y = q.y;
        }
        drag = null;
        sfx.drop();
        recount();
        idleHintAt = performance.now() + 50000;
        if (crossN === 0) win();
      }
      svg.addEventListener('pointerup', endDrag);
      svg.addEventListener('pointercancel', endDrag);

      // ───── 收尾 ─────
      async function win() {
        if (state !== 'play') return;
        state = 'win';
        root.classList.add('won');
        countEl.innerHTML = '<span>结 · 解</span>';
        subEl.textContent = '绳子松了下来';
        sfx.slack();
        // 结松：绳子垂下来，结往下坠一点
        nodes.forEach(v => tween(v, { x: v.x, y: Math.min(BOUND.y1, v.y + 26 + Math.random() * 18) }, 900, ease.out));
        await U.wait(750);
        if (finished) return;
        // 穿过玉镯的绳脱开，玉镯落下
        edges.forEach(e => { if (e.hub) { e.free = 0.0001; e.freeFrom = { x: ring.x, y: ring.y }; } });
        ring.falling = true;
        svg.insertBefore(ringBack, ringFront);   // 落下的玉镯不再和绳子缠着，整只画在绳子前面
        await U.wait(1900);
        if (finished) return;
        titleEl.textContent = '结 解';
        await U.wait(900);
        finish();
      }
      function tween(v, to, dur, ez) {
        v.tw = { fx: v.x, fy: v.y, tx: to.x, ty: to.y, t0: performance.now(), dur, ez: ez || ease.inOut };
      }
      function finish() {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(raf);
        BZ.Mini._active = null;
        const time = Math.round((performance.now() - t0) / 100) / 10;
        root.style.transition = 'opacity .45s'; root.style.opacity = '0';
        setTimeout(() => { sfx.stopAll(); root.remove(); resolve({ ok: true, moves, time }); }, 450);
      }
      BZ.Mini._active = {
        name: 'untangle',
        solve() {
          if (state !== 'play') return;
          state = 'solving';
          if (drag) { drag.v.el.classList.remove('on'); drag = null; }
          nodes.forEach((v, i) => tween(v, P.sol[i], 1000, ease.inOut));
          setTimeout(() => { if (finished) return; recount(true); state = 'play'; win(); }, 1080);
        },
        debug() {
          const E = edges.map(e => [e.a, e.b]);
          return { n, edges: E.length, hub: edges.filter(e => e.hub).length, startCross: P.cross, cross: crossN,
            solCross: crossPairs(P.sol.concat([C]), E).length, fallback: !!P.fallback, state };
        },
        // 测试用：把某个结拖到某处（舞台坐标）
        _move(i, x, y) { const q = clampNode({ x, y }); nodes[i].x = q.x; nodes[i].y = q.y; recount(true); },
        _nodes() { return nodes.map(v => ({ x: v.x, y: v.y })); },
        _sol() { return P.sol.map(p => ({ x: p.x, y: p.y })); },
      };

      // ───── 画面 ─────
      function hubEnd(e, now) {
        if (!e.free) return { x: ring.x, y: ring.y };
        // 脱开以后：绳头从镯心滑出，垂到结下面
        const v = nodes[e.a];
        const k = ease.out(Math.min(1, e.free));
        const hang = { x: v.x + Math.sin(now * 1.7 + e.ph) * 6, y: v.y + 150 };
        return { x: e.freeFrom.x + (hang.x - e.freeFrom.x) * k, y: e.freeFrom.y + (hang.y - e.freeFrom.y) * k };
      }
      function ropePath(A, B, sag, wob) {
        const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
        const len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
        const nx = -(B.y - A.y) / len, ny = (B.x - A.x) / len;
        const cx = mx + nx * wob, cy = my + ny * wob + sag;
        return { d: `M${A.x.toFixed(1)} ${A.y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${B.x.toFixed(1)} ${B.y.toFixed(1)}`, cx, cy };
      }
      // 绳子与玉镯中心线的第一个交点（返回角度），用来画「从玉镯底下穿过」
      function ringCross(A, cx, cy, B) {
        let prev = null;
        for (let s = 0; s <= 24; s++) {
          const t = s / 24, u = 1 - t;
          const x = u * u * A.x + 2 * u * t * cx + t * t * B.x, y = u * u * A.y + 2 * u * t * cy + t * t * B.y;
          const d = Math.hypot(x - ring.x, y - ring.y) - RING_R;
          if (prev && (prev.d > 0) !== (d > 0)) {
            const k = prev.d / (prev.d - d);
            return Math.atan2(prev.y + (y - prev.y) * k - ring.y, prev.x + (x - prev.x) * k - ring.x);
          }
          prev = { x, y, d };
        }
        return null;
      }

      function frame(tn) {
        if (finished) return;
        raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (tn - last) / 1000); last = tn;
        const now = tn / 1000;

        // 补间
        let moved = false;
        for (const v of nodes) {
          if (!v.tw) continue;
          const k = Math.min(1, (tn - v.tw.t0) / v.tw.dur), e = v.tw.ez(k);
          const nx = v.tw.fx + (v.tw.tx - v.tw.fx) * e;
          v.vx = (nx - v.x); v.x = nx; v.y = v.tw.fy + (v.tw.ty - v.tw.fy) * e;
          if (k >= 1) v.tw = null;
          moved = true;
        }
        if (moved && state === 'solving') recount(true);

        // 挂件摆动（弹簧）
        for (const v of nodes) {
          const target = Math.max(-38, Math.min(38, -v.vx * 1.6));
          v.angV += ((target - v.ang) * 60 - v.angV * 7) * dt;
          v.ang += v.angV * dt;
          v.vx *= Math.exp(-dt * 12);
          v.el.setAttribute('transform', `translate(${v.x.toFixed(1)} ${v.y.toFixed(1)})`);
          v.hang.setAttribute('transform', `rotate(${v.ang.toFixed(2)})`);
        }

        // 玉镯下落
        if (ring.falling) {
          const floor = 812;
          ring.vy += 2600 * dt; ring.y += ring.vy * dt; ring.rot += ring.vy * dt * 0.02;
          if (ring.y >= floor) {
            ring.y = floor;
            if (ring.landed === 0) { sfx.ding(); setTimeout(() => !finished && BZ.Audio.gong(false), 260); }
            ring.landed++;
            ring.vy = ring.landed < 3 ? -ring.vy * 0.28 : 0;
          }
          const tr = `translate(${ring.x} ${ring.y.toFixed(1)}) rotate(${ring.rot.toFixed(1)})`;
          ringBack.setAttribute('transform', tr);
          ringFront.setAttribute('transform', tr);
        }

        // 绳子
        let pi = 0;
        const won = state === 'win';
        edges.forEach(e => {
          if (e.free) e.free = Math.min(1, e.free + dt * 1.4);
          const A = nodes[e.a], B = e.hub ? hubEnd(e, now) : nodes[e.b];
          const len = Math.hypot(B.x - A.x, B.y - A.y);
          const sagT = e.taut ? 0 : Math.min(won ? 70 : 28, len * (won ? 0.16 : 0.075));
          e.sag += (sagT - e.sag) * (1 - Math.exp(-dt * (e.taut ? 16 : 5)));
          const wob = e.taut ? Math.sin(now * 38 + e.ph) * 1.6 : 0;
          const r = ropePath(A, B, e.free ? e.sag * (1 - e.free) : e.sag, wob);
          for (const p of [e.glow, e.out, e.base, e.fib, e.fib2]) p.setAttribute('d', r.d);
          e.g.classList.toggle('taut', e.taut);
          e.glow.classList.toggle('taut', e.taut);
          // 穿过玉镯：交点处补一段玉镯，盖住绳子
          if (!ring.falling) {
            const a = ringCross(A, r.cx, r.cy, B);
            if (a != null) {
              let u = patchPool[pi];
              if (!u) { u = mk('use', { href: `#utPatch${uid}` }, patchesG); patchPool.push(u); }
              u.setAttribute('transform', `rotate(${(a * 180 / Math.PI).toFixed(1)})`);
              u.style.display = '';
              pi++;
            }
          }
        });
        for (let k = pi; k < patchPool.length; k++) patchPool[k].style.display = 'none';

        // 交叉处的红晕
        const ps = pos();
        crosses.forEach(([i, j], k) => {
          let m = markPool[k];
          if (!m) { m = mk('circle', { r: 13, class: 'ut-x' }, marksG); markPool.push(m); }
          const a = edges[i], b = edges[j];
          const q = segPt(ps[a.a], ps[a.b], ps[b.a], ps[b.b]);
          m.setAttribute('cx', q.x.toFixed(1)); m.setAttribute('cy', q.y.toFixed(1));
          m.style.display = '';
        });
        for (let k = crosses.length; k < markPool.length; k++) markPool[k].style.display = 'none';

        if (state === 'play' && !idleHinted && tn > idleHintAt) {
          idleHinted = true;
          U.tip(root, '发红绷紧的是交叉的绳——把它两端的结挪到空处试试', 4200);
        }
      }

      recount(true);
      raf = requestAnimationFrame(frame);
      if (firstTime) setTimeout(() => !finished && state === 'play' && U.tip(root, '拖动绳结，让所有绳子都不再交叉', 4200), 600);
    });
  };
  BZ.Mini.untangle._gen = gen;
  BZ.Mini.untangle._cross = (pos, edges) => crossPairs(pos, edges).length;
})();
