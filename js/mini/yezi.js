/* 小游戏 · 叶子戏（酒令）：深夜铜匠铺，陪老冶斗叶子、赌酒——酒喝多了，嘴就松了
 * BZ.Mini.yezi({ oppName, portrait, slips:[嘴硬, 说漏, 真话], firstTime }) → Promise<{ win, oppDrunk, selfDrunk, rounds }>
 * 规则（骗子酒馆式）：每轮翻一门"令"，各发五张；轮流扣下 1～3 张，嘴上都说是令门。
 *   下家可以"跟"（也扣牌）或"开"（翻上家刚扣的牌）：有一张不是令门（白泽算令门）→ 出牌的喝；全是令门 → 开牌的喝。
 *   喝过就重洗、换令，喝酒的人先出。老冶喝满三碗醉倒（阿契胜），阿契喝满三碗晕倒（阿契败）。
 *   察言观色：老冶撒谎时多半露破绽（擦汗 / 搓手 / 眼睛瞟墙角），说真话时偶尔也有假动作。
 *   老冶每喝一碗，头顶冒一句醉话（opts.slips 依次）。
 * 测试用：opts._speed（等待时长倍率，越小越快）；BZ.Mini._active.state() 读局面。
 */
(function () {
  const U = BZ.MiniUtil;
  const NAME = { wen: '文钱', suo: '索子', wan: '万贯', baize: '白泽' };
  const TAG = { wen: '文', suo: '索', wan: '万', baize: '白泽' };
  const ORDER = { wen: 0, suo: 1, wan: 2, baize: 3 };
  const SUITS = ['wen', 'suo', 'wan'];
  const PER_SUIT = 6, N_BAIZE = 2, HAND_N = 5, MAX_DRUNK = 3;
  const CW = 100, CH = 240;                       // 牌的基准尺寸
  const PK = 440 / 600, PX = 580, PY = -20;       // 老冶半身像（原图 600×800）的缩放与左上角
  const MOUTH = { x: PX + 300 * PK, y: PY + 385 * PK };
  const PILE = { x: 800, y: 548 }, OPP_HAND = { x: 800, y: 372 };
  const KAI = 'Kaiti SC, STKaiti, KaiTi, serif';
  const CN = ['零', '一', '两', '三', '四', '五'];
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const DEFAULT_SLIPS = [
    '（嘴硬）喝！这点酒算什么……铜生？那小子早跑了，跑了好，省得吃我的饭。',
    '（说漏）那洞……那洞是自己塌的，不怪我……我喊了他的，我喊了……',
    '（真话）……是我。我贪那一窝老铜，凿穿了旧洞。铜生在里头喊我……我没敢回头。',
  ];
  const OPEN_LINES = ['开！我不信。', '慢着——开了看看。', '小娃娃，扣得太急了。开！', '嘿，这手我不跟。开！'];
  const TAUNTS = ['喝！小史官，这碗是你的。', '哈，嫩了点。再来！', '再喝，你就该趴下喽。'];
  const SELF_DRINK = ['阿契屏住气灌下一碗——辣得直咳。', '酒一下肚，桌上的灯晃成了两盏。', '这一碗下去，牌面上的花纹都在游。'];

  // ── 牌面 ──
  function coin(cx, cy, r) {
    const h = r * .3;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#c9a45c" stroke="#1a1414" stroke-width="1.6"/>
      <circle cx="${cx}" cy="${cy}" r="${(r * .76).toFixed(1)}" fill="none" stroke="#8a5a3b" stroke-width="1.2"/>
      <rect x="${(cx - h).toFixed(1)}" y="${(cy - h).toFixed(1)}" width="${(h * 2).toFixed(1)}" height="${(h * 2).toFixed(1)}" fill="#efe3cc" stroke="#1a1414" stroke-width="1.2"/>`;
  }
  function cashString(x, y0, y1) {
    let s = `<path d="M${x} ${y0 - 6} L${x} ${y1 + 4}" stroke="#8a5a3b" stroke-width="2"/>
      <path d="M${x - 5} ${y0 - 4} C${x - 6} ${y0 - 14} ${x + 6} ${y0 - 14} ${x + 5} ${y0 - 4}" fill="none" stroke="#8a5a3b" stroke-width="1.6"/>`;
    for (let y = y0; y <= y1; y += 12) s += `<ellipse cx="${x}" cy="${y}" rx="13" ry="4.6" fill="#c9a45c" stroke="#1a1414" stroke-width="1.1"/>`;
    const m = Math.round((y0 + y1) / 2 / 12) * 12 - 3;
    return s + `<rect x="${x - 15}" y="${m}" width="30" height="6" rx="2" fill="#b8322a" stroke="#1a1414" stroke-width="1"/>`;
  }
  function ingot(cx, cy, k) {
    const p = (x, y) => `${(cx + x * k).toFixed(1)} ${(cy + y * k).toFixed(1)}`;
    return `<path d="M${p(-32, -6)} C${p(-28, 18)} ${p(-12, 22)} ${p(0, 22)} C${p(12, 22)} ${p(28, 18)} ${p(32, -6)}
        C${p(22, 0)} ${p(16, -2)} ${p(12, -4)} C${p(10, -20)} ${p(-10, -20)} ${p(-12, -4)} C${p(-16, -2)} ${p(-22, 0)} ${p(-32, -6)} Z"
        fill="#c9a45c" stroke="#1a1414" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M${p(-22, 6)} C${p(-12, 12)} ${p(12, 12)} ${p(22, 6)}" fill="none" stroke="#8a5a3b" stroke-width="1.2"/>
      <path d="M${p(-5, -13)} C${p(-2, -16)} ${p(3, -16)} ${p(5, -13)}" fill="none" stroke="#efe3cc" stroke-width="1.4" opacity=".8"/>`;
  }
  function cloud(x, y, s, flip) {
    const f = flip ? -1 : 1;
    const q = (dx, dy) => `${(x + dx * s * f).toFixed(1)} ${(y + dy * s).toFixed(1)}`;
    return `<path d="M${q(-20, 0)} C${q(-20, -10)} ${q(-6, -12)} ${q(-4, -4)} C${q(-2, 2)} ${q(-10, 4)} ${q(-11, -1)}
      M${q(-4, -4)} C${q(0, -14)} ${q(16, -12)} ${q(16, -2)} C${q(16, 6)} ${q(6, 6)} ${q(6, 0)} M${q(16, -2)} L${q(24, -2)}"
      fill="none" stroke="#2f6f7e" stroke-width="1.6" stroke-linecap="round"/>`;
  }
  function face(suit) {
    const bz = suit === 'baize';
    let art = '';
    if (suit === 'wen') {
      art = `<path d="M50 58 L50 214" stroke="#b8322a" stroke-width="2"/>` + coin(50, 88, 21) + coin(50, 136, 21) + coin(50, 184, 21) +
        `<path d="M50 205 L44 224 M50 205 L50 226 M50 205 L56 224" stroke="#b8322a" stroke-width="1.6" stroke-linecap="round"/>`;
    } else if (suit === 'suo') {
      art = cashString(33, 72, 216) + cashString(67, 66, 210);
    } else if (suit === 'wan') {
      art = ingot(50, 100, 1.05) + ingot(50, 146, .82) +
        `<ellipse cx="50" cy="196" rx="30" ry="12" fill="none" stroke="#1a1414" stroke-width="9"/>
         <ellipse cx="50" cy="196" rx="30" ry="12" fill="none" stroke="#c9a45c" stroke-width="6.4" stroke-dasharray="4.2 1.6"/>
         <path d="M78 198 C86 206 84 216 76 220" fill="none" stroke="#8a5a3b" stroke-width="2"/>`;
    } else {
      art = `<circle cx="50" cy="134" r="34" fill="none" stroke="#2f6f7e" stroke-width="1" opacity=".5"/>
        <path d="M18 134 C30 116 70 116 82 134 C70 152 30 152 18 134 Z" fill="#efe3cc" stroke="#1a1414" stroke-width="2"/>
        <circle cx="50" cy="134" r="12" fill="#c9a45c" stroke="#1a1414" stroke-width="1.4"/>
        <path d="M50 123 C47 128 47 140 50 145 C53 140 53 128 50 123 Z" fill="#0d0b0a"/>
        <path d="M14 126 C20 112 34 104 50 104 M86 126 C80 112 66 104 50 104" fill="none" stroke="#1a1414" stroke-width="1.2"/>` +
        cloud(42, 82, 1, false) + cloud(58, 190, 1, true) + cloud(36, 214, .7, false) +
        `<path d="M50 58 L50 70 M44 62 L56 62" stroke="#c9a45c" stroke-width="1.6" stroke-linecap="round"/>`;
    }
    return `<svg viewBox="0 0 100 240" width="100" height="240">
      <rect x="2" y="2" width="96" height="236" rx="7" fill="${bz ? '#dfe6ea' : '#efe3cc'}" stroke="#1a1414" stroke-width="2.4"/>
      <rect x="8" y="8" width="84" height="224" rx="4" fill="none" stroke="${bz ? '#2f6f7e' : '#8a5a3b'}" stroke-width="1.3"/>
      ${art}
      <rect x="${bz ? 23 : 32}" y="14" width="${bz ? 54 : 36}" height="32" rx="3" fill="${bz ? '#2f6f7e' : '#b8322a'}" stroke="#1a1414" stroke-width="1"/>
      <text x="50" y="${bz ? 37 : 38}" text-anchor="middle" font-size="${bz ? 20 : 24}" fill="#efe3cc" font-family="${KAI}">${TAG[suit]}</text>
    </svg>`;
  }
  const back = uid => `<svg viewBox="0 0 100 240" width="100" height="240">
      <rect x="2" y="2" width="96" height="236" rx="7" fill="#6e2018" stroke="#1a1414" stroke-width="2.4"/>
      <rect x="8" y="8" width="84" height="224" rx="4" fill="url(#yzLat${uid})" stroke="#c9a45c" stroke-width="1.3"/>
      <rect x="16" y="16" width="68" height="208" rx="2" fill="none" stroke="#c9a45c" stroke-width=".8" opacity=".55"/>
      <path d="M50 84 L76 120 L50 156 L24 120 Z" fill="#2a1d16" stroke="#c9a45c" stroke-width="1.4"/>
      <path d="M50 96 L67 120 L50 144 L33 120 Z" fill="none" stroke="#b9825a" stroke-width=".8"/>
      ${coin(50, 120, 10)}
      <path d="M50 30 C42 40 58 46 50 56 M50 184 C42 194 58 200 50 210" fill="none" stroke="#c9a45c" stroke-width="1.2" stroke-linecap="round"/>
    </svg>`;

  // ── 木桌、灯、碗、老冶的手 ──
  function tableSVG(uid) {
    let planks = '';
    for (let i = 1; i < 8; i++) {
      const xt = 150 + 1300 * i / 8, xb = -120 + 1840 * i / 8;
      planks += `<path d="M${xt.toFixed(0)} 418 L${xb.toFixed(0)} 900" stroke="#1a1414" stroke-width="2.2" opacity=".75"/>`;
    }
    let grain = '';
    for (let i = 0; i < 26; i++) {
      const y = 440 + Math.random() * 440, x = Math.random() * 1500 + 50, w = 60 + Math.random() * 160;
      grain += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} c${(w * .3).toFixed(0)} -4 ${(w * .6).toFixed(0)} 5 ${w.toFixed(0)} 0" fill="none" stroke="#1a1414" stroke-width="1" opacity=".35"/>`;
    }
    return `<svg class="yz-table" viewBox="0 0 1600 900" width="1600" height="900">
      <defs>
        <linearGradient id="yzWood${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#2a1d16"/><stop offset=".35" stop-color="#4a3122"/><stop offset="1" stop-color="#2a1d16"/>
        </linearGradient>
        <radialGradient id="yzLampLit${uid}" cx="210" cy="480" r="620" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#c9a45c" stop-opacity=".55"/><stop offset=".45" stop-color="#b9825a" stop-opacity=".16"/><stop offset="1" stop-color="#b9825a" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="yzForge${uid}" cx="1700" cy="520" r="700" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#e07a3a" stop-opacity=".35"/><stop offset="1" stop-color="#e07a3a" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <path d="M150 418 L1450 418 L1720 900 L-120 900 Z" fill="url(#yzWood${uid})"/>
      ${planks}${grain}
      <ellipse cx="560" cy="700" rx="46" ry="14" fill="none" stroke="#1a1414" stroke-width="2" opacity=".35"/>
      <ellipse cx="1090" cy="640" rx="38" ry="11" fill="none" stroke="#1a1414" stroke-width="2" opacity=".3"/>
      <path d="M150 418 L1720 900 L-120 900 Z" fill="none"/>
      <path d="M150 418 L1450 418 L1720 900 L-120 900 Z" fill="url(#yzLampLit${uid})"/>
      <path d="M150 418 L1450 418 L1720 900 L-120 900 Z" fill="url(#yzForge${uid})"/>
      <path d="M140 414 L1460 414 L1464 424 L136 424 Z" fill="#1a1414"/>
      <path d="M150 418 L1450 418" stroke="#b9825a" stroke-width="2" opacity=".7"/>
    </svg>`;
  }
  function handsSVG() {
    const fist = (cx, cy, f) => {
      const q = (dx, dy) => `${(cx + dx * f).toFixed(1)} ${(cy + dy).toFixed(1)}`;
      return `<path d="M${q(-78, -104)} C${q(-58, -114)} ${q(-12, -112)} ${q(6, -98)} L${q(24, -14)} C${q(8, -2)} ${q(-24, 0)} ${q(-40, -10)} Z"
          fill="#2a1d16" stroke="#5a3a26" stroke-width="2" stroke-linejoin="round"/>
        <path d="M${q(-54, -96)} C${q(-44, -70)} ${q(-36, -44)} ${q(-30, -20)}" fill="none" stroke="#1a1414" stroke-width="1.4" opacity=".8"/>
        <path d="M${q(-40, -12)} C${q(-22, -2)} ${q(8, -4)} ${q(24, -16)}" fill="none" stroke="#8a5a3b" stroke-width="7" stroke-linecap="round"/>
        <path d="M${q(-26, -6)} C${q(-30, -22)} ${q(-8, -30)} ${q(12, -26)} C${q(30, -22)} ${q(38, -8)} ${q(34, 6)}
          C${q(30, 18)} ${q(8, 22)} ${q(-8, 18)} C${q(-22, 14)} ${q(-24, 6)} ${q(-26, -6)} Z" fill="#c9b6ae" stroke="#1a1414" stroke-width="2" stroke-linejoin="round"/>
        <path d="M${q(4, -24)} C${q(8, -14)} ${q(8, -4)} ${q(6, 6)} M${q(16, -22)} C${q(20, -12)} ${q(20, -2)} ${q(18, 8)} M${q(26, -16)} C${q(30, -8)} ${q(30, 0)} ${q(28, 8)}"
          fill="none" stroke="#2a1d16" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
        <ellipse cx="${cx + 2 * f}" cy="${cy - 4}" rx="16" ry="10" fill="#5fa08a" opacity=".22"/>`;
    };
    return `<svg class="yz-hands" viewBox="0 0 1600 900" width="1600" height="900">
      <g class="yz-hand l">${fist(708, 448, 1)}</g>
      <g class="yz-hand r">${fist(892, 448, -1)}</g>
      <g class="yz-rubmarks" fill="none" stroke="#efe3cc" stroke-width="2" stroke-linecap="round">
        <path d="M660 400 l-14 -6 M664 414 l-16 0 M940 400 l14 -6 M936 414 l16 0"/>
      </g>
    </svg>`;
  }
  const lampSVG = `<svg class="yz-lamp" viewBox="0 0 120 160" width="120" height="160">
      <ellipse cx="60" cy="150" rx="34" ry="8" fill="#0d0b0a" opacity=".6"/>
      <path d="M36 148 C40 136 52 132 54 116 L66 116 C68 132 80 136 84 148 Z" fill="#5a3a26" stroke="#1a1414" stroke-width="2"/>
      <path d="M57 116 L57 92 L63 92 L63 116" fill="#8a5a3b" stroke="#1a1414" stroke-width="1.6"/>
      <path d="M22 84 C26 100 44 104 60 104 C76 104 94 100 98 84 Z" fill="#8a5a3b" stroke="#1a1414" stroke-width="2"/>
      <ellipse cx="60" cy="84" rx="38" ry="8" fill="#2a1d16" stroke="#b9825a" stroke-width="1.6"/>
      <path d="M30 92 C40 98 80 98 90 92" fill="none" stroke="#5fa08a" stroke-width="1.4" opacity=".6"/>
      <path d="M86 82 L100 74" stroke="#1a1414" stroke-width="3" stroke-linecap="round"/>
      <g class="yz-flame">
        <path d="M100 74 C88 60 96 40 102 26 C108 42 116 58 100 74 Z" fill="#c9a45c"/>
        <path d="M100 72 C94 62 98 52 102 44 C106 54 108 64 100 72 Z" fill="#fbf0c8"/>
      </g>
    </svg>`;
  const bowlSVG = `<svg viewBox="0 0 100 70" width="100%" height="100%">
      <g class="full">
        <path d="M6 24 C10 52 30 64 50 64 C70 64 90 52 94 24 Z" fill="#5a3a26" stroke="#1a1414" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M14 36 C24 50 40 56 52 56" fill="none" stroke="#b9825a" stroke-width="1.4" opacity=".6"/>
        <ellipse cx="50" cy="24" rx="44" ry="11" fill="#2a1d16" stroke="#b9825a" stroke-width="2"/>
        <ellipse class="wine" cx="50" cy="25" rx="37" ry="7.5" fill="#8a5a3b"/>
        <ellipse class="wine" cx="44" cy="23.5" rx="16" ry="2.6" fill="#e0b870" opacity=".75"/>
      </g>
      <g class="emp">
        <ellipse cx="50" cy="62" rx="44" ry="7" fill="#0d0b0a" opacity=".5"/>
        <path d="M6 60 C10 32 30 22 50 22 C70 22 90 32 94 60 Z" fill="#4a3122" stroke="#1a1414" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M6 60 C24 66 76 66 94 60" fill="none" stroke="#b9825a" stroke-width="1.8"/>
        <path d="M36 24 L36 16 L64 16 L64 24" fill="#5a3a26" stroke="#1a1414" stroke-width="2"/>
        <path d="M18 46 C26 34 38 28 48 28" fill="none" stroke="#b9825a" stroke-width="1.2" opacity=".55"/>
      </g>
    </svg>`;

  // 叠在老冶半身像上（同一 600×800 坐标）：红晕、半闭的眼皮、瞟眼、汗珠、擦汗的袖子
  function faceOverSVG(uid) {
    const eL = 'M276 302C276 302 267.8 298.6 262.9 297.4C258.1 296.2 252.3 295.3 246.9 294.9C241.5 294.5 234.7 294.8 230.6 295C226.5 295.3 222.3 296.4 222.3 296.4C222.3 296.4 230 305.2 234.7 307.9C239.4 310.5 245.3 312.1 250.5 312.4C255.7 312.7 261.7 311.6 265.9 309.8C270.2 308.1 276 302 276 302Z';
    const eR = 'M324 302C324 302 332.2 298.6 337.1 297.4C341.9 296.2 347.7 295.3 353.1 294.9C358.5 294.5 365.3 294.8 369.4 295C373.5 295.3 377.7 296.4 377.7 296.4C377.7 296.4 370 305.2 365.3 307.9C360.6 310.5 354.7 312.1 349.5 312.4C344.3 312.7 338.3 311.6 334.1 309.8C329.8 308.1 324 302 324 302Z';
    const pupil = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="9.5" fill="#8a5a3b"/><circle cx="${cx}" cy="${cy}" r="8.9" fill="none" stroke="#2a1d16" stroke-width="1.4"/>
      <circle cx="${cx}" cy="${cy}" r="4" fill="#0d0b0a"/><circle cx="${cx + 2.8}" cy="${cy - 3}" r="1.6" fill="#fbf6ee"/>`;
    // 外层 g 的 transform 属性管醉意（眼皮压多低），内层 g 管眨眼动画，两者叠加
    const lid = (x) => `<g class="yz-lid"><g class="yz-lidb"><rect x="${x}" y="240" width="64" height="50" fill="#d6c9c7"/>
      <path d="M${x} 290 C${x + 20} 293 ${x + 44} 293 ${x + 64} 290" fill="none" stroke="#1a1414" stroke-width="2.6"/></g></g>`;
    const drop = (x, y, i) => `<path class="yz-drop d${i}" d="M${x} ${y - 9} C${x + 6} ${y - 1} ${x + 6} ${y + 6} ${x} ${y + 6} C${x - 6} ${y + 6} ${x - 6} ${y - 1} ${x} ${y - 9} Z"
      fill="#dfe6ea" stroke="#2f6f7e" stroke-width="1" opacity=".95"/>`;
    return `<svg class="yz-over" viewBox="0 0 600 800" width="440" height="587">
      <defs>
        <clipPath id="yzEL${uid}"><path d="${eL}"/></clipPath>
        <clipPath id="yzER${uid}"><path d="${eR}"/></clipPath>
        <radialGradient id="yzBlush${uid}"><stop offset="0" stop-color="#e8857a" stop-opacity=".95"/><stop offset=".6" stop-color="#e8857a" stop-opacity=".45"/><stop offset="1" stop-color="#e8857a" stop-opacity="0"/></radialGradient>
      </defs>
      <g class="yz-blush">
        <ellipse cx="238" cy="346" rx="44" ry="28" fill="url(#yzBlush${uid})"/>
        <ellipse cx="364" cy="346" rx="44" ry="28" fill="url(#yzBlush${uid})"/>
        <ellipse cx="300" cy="334" rx="16" ry="12" fill="url(#yzBlush${uid})"/>
        <ellipse cx="300" cy="226" rx="70" ry="16" fill="url(#yzBlush${uid})" opacity=".5"/>
      </g>
      <g class="yz-glance">
        <path d="${eL}" fill="#f5efee"/><path d="${eR}" fill="#f5efee"/>
        <g clip-path="url(#yzEL${uid})"><g class="yz-pup">${pupil(254.9, 301.5)}</g></g>
        <g clip-path="url(#yzER${uid})"><g class="yz-pup">${pupil(357.1, 301.5)}</g></g>
      </g>
      <g clip-path="url(#yzEL${uid})">${lid(218)}</g>
      <g clip-path="url(#yzER${uid})">${lid(318)}</g>
      <g class="yz-sweat">${drop(252, 232, 1)}${drop(346, 222, 2)}${drop(392, 256, 3)}${drop(214, 262, 4)}</g>
      <g class="yz-wipe">
        <path d="M340 196 C390 184 520 196 640 236 L660 330 C540 300 420 272 352 262 Z" fill="#2a1d16" stroke="#1a1414" stroke-width="3" stroke-linejoin="round"/>
        <path d="M352 200 C346 220 346 244 352 262" fill="none" stroke="#8a5a3b" stroke-width="12" stroke-linecap="round"/>
        <path d="M346 206 C318 198 290 204 282 220 C276 236 290 254 316 258 C330 260 344 256 350 250 Z" fill="#c9b6ae" stroke="#1a1414" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M296 214 C306 220 320 222 334 220 M292 232 C304 238 320 240 336 238" fill="none" stroke="#2a1d16" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>
      </g>
    </svg>`;
  }

  function rulesHTML(uid) {
    const mini = s => `<div class="yz-rc">${face(s)}<b>${NAME[s]}</b></div>`;
    return `<div class="yz-rules"><div class="yz-paper">
      <h2>叶子戏 · 酒令</h2>
      <div class="yz-rcards">${mini('wen')}${mini('suo')}${mini('wan')}${mini('baize')}<p>三门叶子，各六张；<br>白泽两张，<em>当哪门都算</em>。</p></div>
      <ol>
        <li>每轮先翻一门<b>「令」</b>，比如“今令：索子”。两人各摸五张。</li>
        <li>轮到你：选 <b>1～3 张</b>扣下去，嘴上都说是令门——<em>可以撒谎</em>。</li>
        <li>对方刚扣了牌：信他就<b>「跟」</b>（你也扣牌），不信就<b>「开」</b>，翻他那几张。</li>
        <li>翻出一张不是令门，<b>撒谎的喝</b>；全是令门，<b>开牌的喝</b>。喝完重洗、换令。</li>
        <li>老冶喝满三碗就倒；你喝满三碗就晕。</li>
      </ol>
      <div class="yz-rdemo">
        <div class="st"><span class="c">${back(uid)}</span><span class="c">${back(uid)}</span><i>“两张，索子。”</i></div>
        <div class="ar">开！</div>
        <div class="st"><span class="c">${face('suo')}</span><span class="c lie">${face('wan')}</span><i>有一张是万贯——他喝！</i></div>
      </div>
      <p class="yz-tellnote">察言观色：老冶心虚时，常会<b>擦汗、搓手、眼睛往墙角瞟</b>——可也不全准。</p>
      <button class="btn yz-ok">晓得了</button>
    </div></div>`;
  }

  BZ.Mini.yezi = function (opts) {
    opts = opts || {};
    const oppName = opts.oppName || '老冶';
    const slips = (opts.slips && opts.slips.length ? opts.slips : DEFAULT_SLIPS).slice();
    while (slips.length < MAX_DRUNK) slips.push(DEFAULT_SLIPS[slips.length]);
    const SPD = opts._speed > 0 ? opts._speed : 1;
    const A = window.BZ && BZ.Audio;
    const sfx = (fn, arg) => { try { A && A[fn] && A[fn](arg); } catch (e) { /* 没有声音也照玩 */ } };
    const uid = (BZ.Mini.yezi._n = (BZ.Mini.yezi._n || 0) + 1);

    return new Promise(resolve => {
      const bowlRow = (who, n) => Array.from({ length: n }, (_, i) => `<div class="yz-bowl ${who}" data-i="${i}">${bowlSVG}</div>`).join('');
      const root = U.root('mini-yezi', `
        <svg width="0" height="0" style="position:absolute"><defs>
          <pattern id="yzLat${uid}" width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M0 6 L6 0 L12 6 L6 12 Z" fill="none" stroke="#c9a45c" stroke-width=".7" opacity=".35"/>
          </pattern>
        </defs></svg>
        <div class="yz-world">
          <img class="yz-bg" src="${U.asset(opts.bg || 'scenes/smithy.svg')}" alt="">
          <div class="yz-forge"></div>
          <div class="yz-opp"><div class="yz-opp-in">
            <img src="${U.asset(opts.portrait || 'portraits/laoye.svg')}" alt="">${faceOverSVG(uid)}
          </div></div>
          ${tableSVG(uid)}
          ${handsSVG()}
          <div class="yz-cards"></div>
          <div class="yz-props">
            <div class="yz-glow"></div>${lampSVG}
            <div class="yz-ling"><div class="yz-lingcard down"><div class="in"><div class="fc front"></div><div class="fc back">${back(uid)}</div></div></div>
              <div class="yz-lingtxt"><small>今 令</small><b>——</b><span>白泽牌算令门</span></div></div>
            <div class="yz-meter opp"><label>${U.esc(oppName)} · 醉意</label>${bowlRow('opp', MAX_DRUNK)}</div>
            <div class="yz-meter me"><label>阿契 · 醉意</label>${bowlRow('me', MAX_DRUNK)}</div>
          </div>
          <div class="yz-sdvig"></div>
        </div>
        <div class="yz-head"><div class="t">叶子戏 · 酒令</div>
          <p>点牌选中，按「出牌」扣下去</p><p>对方刚出牌时，你可以「开」或「跟」</p></div>
        <div class="yz-bubble"><div class="tx"></div></div>
        <div class="yz-panel">
          <div class="yz-status"></div>
          <button class="btn yz-btn yz-open" disabled>开！</button>
          <button class="btn yz-btn yz-play" disabled>出牌</button>
          <div class="yz-selhint"></div>
        </div>
        <button class="btn yz-quit">不玩了</button>
        <div class="yz-banner"><b></b><span></span></div>
        <div class="yz-dark"></div>`);
      const $ = s => root.querySelector(s);
      const cardsEl = $('.yz-cards'), oppEl = $('.yz-opp'), bubble = $('.yz-bubble'), bubbleTx = $('.yz-bubble .tx');
      const statusEl = $('.yz-status'), playBtn = $('.yz-play'), openBtn = $('.yz-open'), selHint = $('.yz-selhint');
      const banner = $('.yz-banner'), quitBtn = $('.yz-quit'), lingCard = $('.yz-lingcard'), lingName = $('.yz-lingtxt b');
      const bowls = { opp: [...root.querySelectorAll('.yz-bowl.opp')], me: [...root.querySelectorAll('.yz-bowl.me')] };
      const lids = [...root.querySelectorAll('.yz-lid')];
      const BACK = back(uid);

      // ── 状态 ──
      let done = false, phase = 'intro', ling = null, rounds = 0, playSeq = 0, cardSeq = 0, tellNow = null, tellShown = 0;
      const drunk = { me: 0, opp: 0 };
      const hand = { me: [], opp: [] };
      let pile = [], last = null, claims = { me: 0, opp: 0 }, oppTruePlayed = 0;
      let inputResolve = null, skipResolve = null;
      const log = [];
      const timers = new Set();
      const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!done) fn(); }, ms); timers.add(id); return id; };
      // 结束后，挂着的等待永远不会 resolve，整条 async 链就此作废
      const sleep = ms => new Promise(res => later(res, ms * SPD));
      const sleepSkip = ms => new Promise(res => { skipResolve = res; later(res, ms * SPD); }).then(() => { skipResolve = null; });
      const isTrue = s => s === ling || s === 'baize';

      // ── 牌 ──
      function makeCard(suit) {
        const el = document.createElement('div');
        el.className = 'yz-card down nt';
        el.innerHTML = `<div class="in"><div class="fc front">${face(suit)}</div><div class="fc back">${BACK}</div></div>`;
        cardsEl.appendChild(el);
        const c = { id: ++cardSeq, suit, el, sel: false };
        el.dataset.id = c.id;
        el.addEventListener('click', () => onCardClick(c));
        return c;
      }
      function place(c, x, y, rot, sc, z) {
        c.el.style.transform = `translate(${(x - CW / 2).toFixed(1)}px,${(y - CH / 2).toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${sc})`;
        if (z != null) c.el.style.zIndex = z;
      }
      const setDown = (c, d) => c.el.classList.toggle('down', d);
      function layoutMine(tuck) {
        const n = hand.me.length;
        hand.me.forEach((c, i) => {
          const off = i - (n - 1) / 2;
          place(c, 800 + off * 118, 762 + Math.abs(off) * 6 - (c.sel ? 40 : 0) + (tuck ? 130 : 0), off * 2.5, 1, 40 + i);
          setDown(c, false);
          c.el.classList.add('mine');
          c.el.classList.toggle('sel', c.sel);
        });
      }
      function layoutOpp() {
        const n = hand.opp.length;
        hand.opp.forEach((c, i) => {
          const off = i - (n - 1) / 2;
          place(c, OPP_HAND.x + off * 30, OPP_HAND.y + Math.abs(off) * 3, off * 7, .42, 10 + i);
          setDown(c, true);
        });
      }

      // ── 界面 ──
      function setStatus(html) { statusEl.innerHTML = html; }
      function say(text, kind, ms) {
        bubble.className = 'yz-bubble on' + (kind ? ' ' + kind : '');
        bubbleTx.textContent = text;
        clearTimeout(bubble._t);
        if (ms !== 0) bubble._t = setTimeout(() => bubble.classList.remove('on'), (ms || 2200) * Math.max(SPD, .3));
      }
      function showBanner(big, small, cls) {
        banner.className = 'yz-banner on ' + (cls || '');
        banner.querySelector('b').textContent = big;
        banner.querySelector('span').textContent = small || '';
      }
      const hideBanner = () => banner.classList.remove('on');
      function refreshUI() {
        const mine = phase === 'me';
        const facing = !!(last && last.who === 'opp');
        const nSel = hand.me.filter(c => c.sel).length;
        playBtn.textContent = facing ? '跟 · 扣下' : '出牌 · 扣下';
        playBtn.disabled = !(mine && nSel >= 1 && nSel <= 3);
        openBtn.disabled = !(mine && facing);
        playBtn.classList.toggle('glow', mine && nSel > 0);
        root.classList.toggle('myturn', mine);
        if (!mine) selHint.textContent = '';
        else if (!hand.me.length) selHint.textContent = '你手里没牌了，只能「开」';
        else selHint.textContent = nSel ? `已选 ${nSel} 张，都说是「${NAME[ling]}」` : '点手里的牌选中（1～3 张）';
      }
      function updateDrunk() {
        root.style.setProperty('--od', drunk.opp);
        root.style.setProperty('--sd', drunk.me);
        root.style.setProperty('--osw', [0, .5, 1.1, 1.8][drunk.opp]);
        root.style.setProperty('--ssw', [0, .35, .8, 1.4][drunk.me]);
        const dy = [0, 0, 9, 13][Math.min(drunk.opp, 3)];
        lids.forEach(l => l.setAttribute('transform', `translate(0 ${dy})`));
        root.classList.toggle('odrunk', drunk.opp > 0);
        root.classList.toggle('sdrunk', drunk.me > 0);
      }

      // ── 输入 ──
      function onCardClick(c) {
        if (phase !== 'me' || !hand.me.includes(c)) return;
        if (!c.sel && hand.me.filter(x => x.sel).length >= 3) { U.tip(root, '一次最多扣三张', 1600); return; }
        c.sel = !c.sel;
        layoutMine(); refreshUI();
      }
      playBtn.addEventListener('click', () => {
        if (phase !== 'me' || !inputResolve) return;
        const cards = hand.me.filter(c => c.sel);
        if (cards.length < 1 || cards.length > 3) return;
        const r = inputResolve; inputResolve = null; r({ type: 'play', cards });
      });
      openBtn.addEventListener('click', () => {
        if (phase !== 'me' || !inputResolve || !last || last.who !== 'opp') return;
        const r = inputResolve; inputResolve = null; r({ type: 'open' });
      });
      bubble.addEventListener('click', () => skipResolve && skipResolve());
      quitBtn.addEventListener('click', () => {
        if (done || phase === 'end') return;
        if (!quitBtn.classList.contains('ask')) {
          quitBtn.classList.add('ask'); quitBtn.textContent = '真不玩了？';
          later(() => { quitBtn.classList.remove('ask'); quitBtn.textContent = '不玩了'; }, 2600);
          return;
        }
        finish(false);
      });

      // ── 一局 ──
      async function showRules() {
        phase = 'rules';
        const box = document.createElement('div');
        box.innerHTML = rulesHTML(uid);
        const el = box.firstElementChild;
        root.appendChild(el);
        await new Promise(r => el.querySelector('.yz-ok').addEventListener('click', r));
        el.classList.add('out');
        await sleep(300);
        el.remove();
      }
      async function deal() {
        let deck = [];
        SUITS.forEach(s => { for (let i = 0; i < PER_SUIT; i++) deck.push(s); });
        for (let i = 0; i < N_BAIZE; i++) deck.push('baize');
        deck = shuffle(deck);
        hand.me = deck.slice(0, HAND_N).map(makeCard).sort((a, b) => ORDER[a.suit] - ORDER[b.suit]);
        hand.opp = deck.slice(HAND_N, HAND_N * 2).map(makeCard);
        [...hand.me, ...hand.opp].forEach(c => place(c, 330, 548, -8, .5, 60));
        void cardsEl.offsetWidth;
        const all = [];
        for (let i = 0; i < HAND_N; i++) all.push(hand.opp[i], hand.me[i]);
        all.forEach((c, i) => { c.el.classList.remove('nt'); c.el.style.transitionDelay = (i * 70) + 'ms'; });
        layoutOpp(); layoutMine();
        // 先扣着发，到手再翻
        hand.me.forEach(c => setDown(c, true));
        sfx('brush');
        await sleep(900);
        all.forEach(c => { c.el.style.transitionDelay = ''; });
        hand.me.forEach(c => setDown(c, false));
      }
      async function flipLing() {
        const prev = ling;
        ling = pick(SUITS.filter(s => s !== prev));
        lingCard.classList.add('down');
        await sleep(350);
        lingCard.querySelector('.front').innerHTML = face(ling);
        lingName.textContent = NAME[ling];
        lingCard.classList.remove('down');
        sfx('clap');
        showBanner('今令：' + NAME[ling], '扣牌都得说是「' + NAME[ling] + '」');
        await sleep(1300);
        hideBanner();
      }
      async function playerTurn() {
        phase = 'me';
        if (last && last.who === 'opp') {
          setStatus(hand.me.length ? `${U.esc(oppName)}扣了<b>${CN[last.n]}张</b>：<br>「都是${NAME[ling]}。」<br>信就<em>跟</em>，不信就<em>开</em>！`
            : `${U.esc(oppName)}扣了<b>${CN[last.n]}张</b>。<br>你手里没牌了——<em>开</em>吧。`);
        } else setStatus(`轮到你出牌。<br>扣下 1～3 张，<br>都说是「${NAME[ling]}」。`);
        refreshUI();
        const act = await new Promise(r => { inputResolve = r; });
        phase = 'busy'; refreshUI();
        return act;
      }
      async function doPlay(who, cards) {
        hand[who] = hand[who].filter(c => !cards.includes(c));
        pile.forEach(c => c.el.classList.add('old'));
        const k = playSeq++;
        cards.forEach((c, j) => {
          c.sel = false; c.el.classList.remove('mine', 'sel');
          const off = j - (cards.length - 1) / 2;
          setDown(c, true);
          place(c, PILE.x + off * 30 + rand(-14, 14), PILE.y + rand(-10, 10), off * 7 + rand(-10, 10), .78, 20 + k * 3 + j);
          pile.push(c);
        });
        last = { who, cards, n: cards.length, tell: null };
        claims[who] += cards.length;
        if (who === 'opp') oppTruePlayed += cards.filter(c => isTrue(c.suit)).length;
        sfx('brush');
        if (who === 'me') layoutMine(); else layoutOpp();
        await sleep(560);
      }
      // 老冶的主意
      function aiAct() {
        const h = hand.opp;
        const trues = h.filter(c => isTrue(c.suit)), falses = h.filter(c => !isTrue(c.suit));
        if (last && last.who === 'me') {
          if (!h.length) return { type: 'open' };
          // 他手里和他出过的真牌是看得见的：你说的超过了剩下的，一定是假
          const possible = PER_SUIT + N_BAIZE - trues.length - oppTruePlayed;
          if (claims.me > possible) return { type: 'open', sure: true };
          let p = [0, .16, .32, .56][last.n] + (claims.me > last.n ? .08 : 0) + (trues.length ? 0 : .22) + (hand.me.length ? 0 : .2);
          const blur = .15 * drunk.opp;               // 醉了，主意就乱
          p = p * (1 - blur) + .4 * blur;
          if (Math.random() < p) return { type: 'open' };
        }
        let cards;
        if (trues.length && (!falses.length || Math.random() < .75)) {
          const r = Math.random(), k = Math.min(trues.length, r < .55 ? 1 : r < .9 ? 2 : 3);
          cards = trues.sort((a, b) => (a.suit === 'baize') - (b.suit === 'baize')).slice(0, k);
        } else if (trues.length && Math.random() < .5) {
          cards = [trues[0], falses[0]];               // 真里掺假
        } else {
          cards = shuffle(falses.slice()).slice(0, Math.random() < .7 ? 1 : 2);
        }
        return { type: 'play', cards };
      }
      function maybeTell(lie) {
        const p = lie ? Math.min(.92, .68 + .08 * drunk.opp) : .14;
        if (Math.random() >= p) return null;
        const kind = pick(['sweat', 'rub', 'glance']);
        root.classList.remove('tell-sweat', 'tell-rub', 'tell-glance');
        void root.offsetWidth;
        root.classList.add('tell-' + kind);
        tellNow = kind;
        later(() => { root.classList.remove('tell-' + kind); tellNow = null; }, 1550);
        if (!tellShown++) later(() => phase === 'me' && U.tip(root, `${oppName}刚才……是不是有点心虚？`, 2600), 1500);
        return kind;
      }
      async function oppTurn() {
        phase = 'opp'; refreshUI();
        setStatus(`${U.esc(oppName)}盯着手里的牌……`);
        await sleep(rand(800, 1400));
        const act = aiAct();
        if (act.type === 'open') { say(pick(OPEN_LINES)); return act; }
        const n = act.cards.length, follow = !!last;
        await doPlay('opp', act.cards);
        say((follow ? '跟。' : '') + pick([`${CN[n]}张，${NAME[ling]}。`, `${NAME[ling]}，${CN[n]}张。`, `${CN[n]}张${NAME[ling]}，你看着办。`]));
        last.tell = maybeTell(act.cards.some(c => !isTrue(c.suit)));
        return act;
      }
      async function reveal(challenger) {
        const L = last, claimer = L.who;
        phase = 'reveal'; refreshUI();
        if (challenger === 'me') say(pick(['开就开！', '……翻吧。', '你翻，我看着。']), null, 1600);
        setStatus(challenger === 'me' ? '你喊了「开」！' : `${U.esc(oppName)}喊了「开」！`);
        sfx('clap');
        layoutMine(true);
        await sleep(600);
        L.cards.forEach((c, j) => place(c, 800 + (j - (L.n - 1) / 2) * 112, 560, 0, .9, 80 + j));
        await sleep(480);
        for (const c of L.cards) {
          setDown(c, false);
          c.el.classList.add(isTrue(c.suit) ? 'truth' : 'lie');
          sfx('clap');
          await sleep(300);
        }
        const lie = L.cards.some(c => !isTrue(c.suit));
        const drinker = lie ? claimer : challenger;
        rounds++;
        log.push({ ling, claimer, challenger, suits: L.cards.map(c => c.suit), lie, drinker, tell: L.tell });
        const L1 = NAME[ling];
        if (challenger === 'me') showBanner(lie ? '看破了！' : `确是${L1}……`, lie ? `${oppName}扣的不全是${L1}——${oppName}罚酒一碗` : `开错了——阿契罚酒一碗`, lie ? 'win' : 'lose');
        else showBanner(lie ? `被${oppName}开穿了` : `${oppName}开错了！`, lie ? '阿契罚酒一碗' : `全是${L1}——${oppName}罚酒一碗`, lie ? 'lose' : 'win');
        await sleep(2000);
        hideBanner();
        return drinker;
      }
      async function drink(who) {
        const i = drunk[who], b = bowls[who][i];
        const r = b.getBoundingClientRect(), s = U.scale(), st = U.stage().getBoundingClientRect();
        const bx = (r.left - st.left) / s + r.width / s / 2, by = (r.top - st.top) / s + r.height / s / 2;
        b.classList.add('lift');
        if (who === 'opp') {
          b.style.transform = `translate(${(MOUTH.x + 20 - bx).toFixed(0)}px,${(MOUTH.y + 30 - by).toFixed(0)}px) rotate(-32deg) scale(1.25)`;
          await sleep(650);
          oppEl.classList.add('gulp');
        } else {
          b.style.transform = `translate(${(800 - bx).toFixed(0)}px,${(800 - by).toFixed(0)}px) rotate(24deg) scale(3.4)`;
          root.classList.add('gulping');
          await sleep(650);
        }
        sfx('drip');
        b.classList.add('drained');
        await sleep(700);
        sfx('drip');
        drunk[who]++;
        b.classList.add('empty');
        b.style.transform = '';
        oppEl.classList.remove('gulp'); root.classList.remove('gulping');
        updateDrunk();
        await sleep(500);
        b.classList.remove('lift');
        if (who === 'opp') {
          setStatus(`${U.esc(oppName)}抹了抹嘴……`);
          const t = slips[drunk.opp - 1];
          say(t, 'yz-said', 0);
          await sleepSkip(Math.max(3200, t.length * 150));
          bubble.classList.remove('on');
        } else {
          setStatus('阿契罚酒一碗。');
          U.tip(root, SELF_DRINK[drunk.me - 1], 2600);
          if (drunk.me < MAX_DRUNK) say(TAUNTS[drunk.me - 1], null, 2200);
          await sleep(2000);
        }
      }
      async function clearTable() {
        [...pile, ...hand.me, ...hand.opp].forEach((c, i) => {
          c.el.classList.remove('mine', 'sel', 'old', 'lie', 'truth');
          c.el.style.transitionDelay = (i * 25) + 'ms';
          setDown(c, true);
          place(c, 330, 548, -8, .5, 5);
          c.el.classList.add('gone');
        });
        const olds = [...pile, ...hand.me, ...hand.opp];
        pile = []; hand.me = []; hand.opp = [];
        await sleep(800);
        olds.forEach(c => c.el.remove());
      }
      async function playRound(starter) {
        setStatus('洗牌……');
        await flipLing();
        await deal();
        last = null; claims = { me: 0, opp: 0 }; oppTruePlayed = 0;
        let turn = starter;
        if (starter === 'opp') say('我先来。', null, 1400);
        for (;;) {
          if (turn === 'me') {
            const act = await playerTurn();
            if (act.type === 'open') return reveal('me');
            const n = act.cards.length;
            await doPlay('me', act.cards);
            setStatus(`你扣下${CN[n]}张：<br>「${CN[n]}张，${NAME[ling]}。」`);
            turn = 'opp';
          } else {
            const act = await oppTurn();
            if (act.type === 'open') return reveal('opp');
            turn = 'me';
          }
        }
      }
      async function endGame(win) {
        phase = 'end'; refreshUI();
        bubble.classList.remove('on');
        if (win) {
          oppEl.classList.add('down');
          root.classList.add('oppdown');
          lids.forEach(l => l.setAttribute('transform', 'translate(0 24)'));
          hand.opp.forEach((c, i) => place(c, 730 + i * 34 + rand(-10, 10), 462 + rand(-8, 8), rand(-40, 40), .5, 10 + i));
          sfx('gong', false);
          setStatus(`${U.esc(oppName)}一头栽在桌上。`);
          await sleep(1800);
        } else {
          root.classList.add('faint');
          sfx('gong', true);
          setStatus('阿契眼前一黑……');
          await sleep(2000);
        }
        const box = document.createElement('div');
        box.className = 'yz-end ' + (win ? 'win' : 'lose');
        box.innerHTML = win
          ? `<h2>${U.esc(oppName)}醉倒了</h2><p>他伏在桌上，嘴里还在念叨那几句话。<br>酒话，也是真话。</p><button class="btn yz-endok">收起叶子</button>`
          : `<h2>阿契醉倒了</h2><p>耳边只剩${U.esc(oppName)}的笑声，和炉膛里噼啪的火。<br>……他的话，还没撬出来。</p><button class="btn yz-endok">醒醒酒</button>`;
        root.appendChild(box);
        await new Promise(r => box.querySelector('.yz-endok').addEventListener('click', r));
        finish(win);
      }
      async function main() {
        updateDrunk();
        if (opts.firstTime !== false) await showRules();
        let starter = 'me';
        for (;;) {
          const drinker = await playRound(starter);
          await drink(drinker);
          if (drunk.opp >= MAX_DRUNK) return endGame(true);
          if (drunk.me >= MAX_DRUNK) return endGame(false);
          starter = drinker;
          if (drinker === 'opp') say('……再来！', null, 1400);
          await clearTable();
        }
      }

      function finish(win, instant) {
        if (done) return;
        done = true;
        timers.forEach(clearTimeout); timers.clear();
        clearTimeout(bubble._t);
        BZ.Mini._active = null;
        const res = { win: !!win, oppDrunk: drunk.opp, selfDrunk: drunk.me, rounds };
        if (instant) { root.remove(); resolve(res); return; }
        root.classList.add('out');
        setTimeout(() => { root.remove(); resolve(res); }, 400);
      }

      BZ.Mini._active = {
        name: 'yezi',
        solve() { drunk.opp = MAX_DRUNK; finish(true, true); },
        state() {
          return {
            phase, ling, rounds, tell: tellNow, drunk: Object.assign({}, drunk),
            hand: hand.me.map(c => ({ id: c.id, suit: c.suit, sel: c.sel })), opp: hand.opp.map(c => c.suit),
            last: last && { who: last.who, suits: last.cards.map(c => c.suit), tell: last.tell },
            log: log.slice(),
          };
        },
      };
      main();
    });
  };
})();
