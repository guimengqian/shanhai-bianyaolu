/* 队友出的新美术（assets/art/）：场景、人物立绘、全身人物
 * 在 data.js / scenes.js / depth.js / figures.js 之后加载，只做替换，不改旧数据文件的结构。
 * 旧的 SVG 美术都还在（assets/scenes/_old2/、assets/portraits/），删掉这个文件和 index.html 里的引用就能换回去。
 */
(function () {
  const D = BZ.DATA;

  /* ── 场景：每个场景一张整图（行动层），外加雾、光、暗角，保留视差和推镜 ── */
  const fog = (top, h, color, op, speed, depth) => ({ fog: true, top, height: h, color, opacity: op, speed, depth });
  const S = {
    road:   { fogs: [fog(420, 220, '#9fb3c4', .28, 14, .6), fog(700, 200, '#9fb3c4', .16, 22, 1.08)], glows: [{ x: 1075, y: 98, r: 120, color: '#dfe6ea', opacity: .35, depth: .9 }] },
    stream: { fogs: [fog(330, 200, '#a9bccb', .3, 12, .6), fog(720, 180, '#a9bccb', .16, 20, 1.08)], glows: [{ x: 540, y: 140, r: 150, color: '#dfe6ea', opacity: .4, depth: .9 }] },
    hunter: { fogs: [fog(640, 220, '#4a5e70', .18, 10, 1.05)], glows: [{ x: 1150, y: 430, r: 260, color: '#ffd98a', opacity: .22, flicker: .15 }] },
    weave:  { fogs: [fog(560, 260, '#efe3cc', .22, 16, 1.05)], glows: [{ x: 160, y: 470, r: 120, color: '#ffb35c', opacity: .5, flicker: .55 }] },
    shrine: { fogs: [fog(620, 240, '#4a3a30', .2, 10, 1.05)], glows: [{ x: 790, y: 470, r: 160, color: '#ffb35c', opacity: .22, flicker: .4 }] },
    smithy: { fogs: [fog(640, 220, '#5a2a14', .2, 12, 1.05)], glows: [{ x: 1160, y: 660, r: 170, color: '#ff8a3a', opacity: .55, flicker: .65 }] },
    mine:   { fogs: [fog(560, 260, '#2e5a4e', .3, 14, .8), fog(760, 160, '#5fa08a', .14, 22, 1.08)], glows: [{ x: 440, y: 230, r: 70, color: '#ffb35c', opacity: .5, flicker: .5 }, { x: 1170, y: 450, r: 300, color: '#5fa08a', opacity: .14 }] },
    tent:   { fogs: [], glows: [{ x: 1005, y: 590, r: 200, color: '#ffb35c', opacity: .5, flicker: .5 }] },
    title:  { fogs: [fog(380, 260, '#a9bccb', .3, 10, .6)], glows: [{ x: 840, y: 150, r: 130, color: '#dfe6ea', opacity: .4, depth: .9 }] },
  };
  Object.entries(S).forEach(([id, s]) => {
    BZ.SCENES[id] = {
      layers: [{ file: `art/scene/${id}.jpg`, depth: 1 }].concat(s.fogs),
      glows: s.glows, vignette: 1, grain: .1,
      marks: id === 'road' ? ROAD_MARKS() : undefined,
    };
  });
  // 村口这一张是 16:9 的整图，不再是 4800 宽的长街：房门、人站位重新排
  function ROAD_MARKS() {
    return { exitL: 40, weave: 300, pond: [70, 700, 380, 150], hunter: 520, laosang: 780, douzi: 930, shrine: 1050, smithy: 1380, exitR: 1560 };
  }
  if (D.LOCATIONS.road) D.LOCATIONS.road.width = 1600;

  /* ── 热点：按新图重新对位 ── */
  const H = (loc, id, rect) => { const h = D.LOCATIONS[loc].hots.find(x => x.id === id); if (h) h.rect = rect; };
  H('hunter', 'rubbing', [190, 110, 290, 340]);
  H('hunter', 'bow', [770, 330, 190, 280]);
  H('stream', 'jade', [540, 740, 280, 110]);
  H('stream', 'upstream', [1160, 380, 400, 280]);
  H('weave', 'hair', [220, 330, 300, 190]);
  H('weave', 'shoe', [780, 690, 150, 116]);
  H('smithy', 'ingot', [110, 560, 570, 220]);
  H('smithy', 'stain', [80, 340, 260, 280]);
  H('mine', 'face', [880, 190, 580, 540]);
  H('mine', 'mouth', [300, 220, 520, 520]);
  H('mine', 'bones', [330, 740, 260, 140]);
  // 地图：按新地图上的房舍、山路、矿洞重新落点
  Object.entries({ road: [930, 600], hunter: [560, 560], weave: [420, 400], shrine: [770, 470], smithy: [1090, 600], stream: [700, 800], mine: [1290, 560] })
    .forEach(([k, p]) => { if (D.LOCATIONS[k]) D.LOCATIONS[k].pin = p; });
  if (D.LOCATIONS.weave.lamp) D.LOCATIONS.weave.lamp.lights = [{ x: 160, y: 470, r: 120 }];
  // 铜矿口提灯小游戏里的物件位置（game.js 读这个表）
  BZ.ART = {
    mineLamp: { sound: { x: 560, y: 470 }, face: [880, 190, 580, 540], mouth: [300, 220, 520, 520], eyes: [470, 420, 180, 90], fox: [30, 200, 250, 430], bones: [330, 740, 260, 140] },
    portraits: ['laosang', 'douzi', 'suiniang', 'shibo', 'laoye', 'aheng', 'baize', 'aqi', 'tongsheng'],
    // GPT 生成、抠好的异兽立绘（assets/art/beast/）；蛊雕、窫窳是"叫错名字"时浮出的影子
    // 窫窳那张用户觉得太怪异，先撤下（叫错成窫窳时只有文字），重画好再把 'yayu' 加回来
    beasts: ['paoxiao', 'jiuweihu', 'gudiao', 'qingji'],
    memes: true,          // 逸兽录：assets/memes/<id>.png
    // 书页"墨影"里每一格显形的部位，按新狍鸮图重新量过（百分比）
    parts: {
      up: [{ cls: 'mt' }], down: [{ cls: 'mt' }],
      shape1: [{ clip: 'inset(48% 8% 0 8%)' }],
      shape2: [{ clip: 'ellipse(14% 13% at 50% 30%)' }],
      eyes: [{ clip: 'ellipse(9% 6% at 26% 42%)' }, { clip: 'ellipse(9% 6% at 74% 42%)' }],
      claw: [{ clip: 'inset(0 72% 78% 3%)' }, { clip: 'inset(0 3% 78% 72%)' }],
    },
  };
  // 图鉴里的图也换成新立绘
  [['paoxiao', 'paoxiao'], ['jiuweihu_rui', 'jiuweihu'], ['jiuweihu_yao', 'jiuweihu'], ['qingji', 'qingji']].forEach(([k, b]) => { if (D.CODEX[k]) D.CODEX[k].img = `art/beast/${b}.png`; });

  /* ── 全身人物：抠好的立绘；阿契没有新图，仍用原来的小人 ── */
  const FIG = { laosang: 360, shibo: 370, laoye: 355, aheng: 335, suiniang: 360, douzi: 245, aqi: 330, tongsheng: 355 };
  const make0 = BZ.Figure && BZ.Figure.make;
  if (BZ.Figure) BZ.Figure.make = function (id, o) {
    if (!FIG[id]) return make0(id, o);
    const f = document.createElement('div');
    f.className = 'fig fig-art fig-' + id;
    f.innerHTML = `<div class="fa-in" style="height:${FIG[id]}px"><i class="fa-shadow"></i><img src="assets/art/fig/${id}.png" alt="" draggable="false"></div>`;
    return f;
  };
})();
