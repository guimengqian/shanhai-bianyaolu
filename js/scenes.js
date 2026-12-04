// 由 tools/build_scenes.mjs 生成，请勿直接修改。各场景的分层清单见 assets/scenes/<id>/layers.json
window.BZ = window.BZ || {};
BZ.SCENES = {
 "hunter": {
  "layers": [
   {
    "name": "room",
    "depth": 0.8
   },
   {
    "fog": true,
    "depth": 0.85,
    "top": 0,
    "height": 300,
    "color": "#6a4a36",
    "opacity": 0.22,
    "speed": 6,
    "seed": 3
   },
   {
    "name": "main",
    "depth": 1
   },
   {
    "fog": true,
    "depth": 1.08,
    "top": 600,
    "height": 260,
    "color": "#4a3a34",
    "opacity": 0.2,
    "speed": 10,
    "seed": 5
   },
   {
    "name": "beam",
    "depth": 1.3,
    "blur": 1.2,
    "front": true,
    "src": "beam.blur"
   },
   {
    "name": "front",
    "depth": 1.8,
    "blur": 3.5,
    "front": true,
    "src": "front.blur"
   }
  ],
  "glows": [
   {
    "x": 616,
    "y": 464,
    "r": 60,
    "color": "#ffd98a",
    "opacity": 0.85,
    "flicker": 0.5,
    "depth": 1
   },
   {
    "x": 612,
    "y": 472,
    "r": 260,
    "color": "#ffb35c",
    "opacity": 0.32,
    "flicker": 0.45,
    "depth": 1
   },
   {
    "x": 602,
    "y": 492,
    "r": 560,
    "color": "#e07a3a",
    "opacity": 0.1,
    "flicker": 0.3,
    "depth": 1
   },
   {
    "x": 110,
    "y": 330,
    "r": 120,
    "color": "#a9bccb",
    "opacity": 0.3,
    "flicker": 0,
    "depth": 0.8
   }
  ],
  "rays": [
   {
    "x": 100,
    "y": 330,
    "angle": 124,
    "spread": 24,
    "length": 1000,
    "color": "#c4d2dc",
    "opacity": 0.16,
    "depth": 0.85,
    "fade": 30
   }
  ],
  "vignette": 1,
  "grain": 0.13
 },
 "mine": {
  "layers": [
   {
    "name": "sky",
    "depth": 0.06
   },
   {
    "name": "far",
    "depth": 0.25,
    "blur": 1.4,
    "src": "far.blur"
   },
   {
    "fog": true,
    "depth": 0.35,
    "top": 330,
    "height": 260,
    "color": "#4a5e70",
    "opacity": 0.3,
    "speed": 10,
    "seed": 3
   },
   {
    "name": "mid",
    "depth": 0.55,
    "blur": 0.6,
    "src": "mid.blur"
   },
   {
    "fog": true,
    "depth": 0.7,
    "top": 520,
    "height": 220,
    "color": "#3f6f62",
    "opacity": 0.3,
    "speed": 16,
    "seed": 5
   },
   {
    "name": "main",
    "depth": 1
   },
   {
    "fog": true,
    "depth": 1.05,
    "top": 650,
    "height": 200,
    "color": "#5fa08a",
    "opacity": 0.22,
    "speed": 20,
    "seed": 8
   },
   {
    "name": "front",
    "depth": 1.8,
    "blur": 3,
    "front": true,
    "src": "front.blur"
   }
  ],
  "glows": [
   {
    "x": 215,
    "y": 118,
    "r": 200,
    "color": "#dfe6ea",
    "opacity": 0.35,
    "flicker": 0,
    "depth": 0.06
   },
   {
    "x": 790,
    "y": 690,
    "r": 230,
    "color": "#5fa08a",
    "opacity": 0.3,
    "flicker": 0,
    "depth": 1
   },
   {
    "x": 790,
    "y": 740,
    "r": 160,
    "color": "#7fc0a8",
    "opacity": 0.18,
    "flicker": 0,
    "depth": 1
   }
  ],
  "rays": [
   {
    "x": 215,
    "y": 118,
    "angle": 100,
    "spread": 18,
    "length": 1500,
    "color": "#a9bccb",
    "opacity": 0.09,
    "depth": 0.2
   }
  ],
  "vignette": 1,
  "grain": 0.14
 },
 "road": {
  "width": 4800,
  "layers": [
   {
    "name": "sky",
    "depth": 0.04,
    "width": 1730
   },
   {
    "fog": true,
    "depth": 0.12,
    "top": 380,
    "height": 160,
    "color": "#7d93a6",
    "opacity": 0.2,
    "speed": 5,
    "seed": 2
   },
   {
    "name": "far",
    "depth": 0.2,
    "width": 2240,
    "blur": 1,
    "src": "far.blur"
   },
   {
    "fog": true,
    "depth": 0.32,
    "top": 420,
    "height": 220,
    "color": "#7d93a6",
    "opacity": 0.28,
    "speed": 8,
    "seed": 3
   },
   {
    "name": "mid",
    "depth": 0.5,
    "width": 3200,
    "blur": 0.4,
    "src": "mid.blur"
   },
   {
    "fog": true,
    "depth": 0.7,
    "top": 560,
    "height": 180,
    "color": "#4a5e70",
    "opacity": 0.26,
    "speed": 12,
    "seed": 4
   },
   {
    "name": "main",
    "depth": 1,
    "width": 4800
   },
   {
    "fog": true,
    "depth": 1.05,
    "top": 700,
    "height": 200,
    "color": "#7d93a6",
    "opacity": 0.1,
    "speed": 20,
    "seed": 5
   },
   {
    "name": "fg",
    "depth": 1.4,
    "width": 6080,
    "blur": 3,
    "front": true,
    "src": "fg.blur"
   }
  ],
  "glows": [
   {
    "x": 300,
    "y": 132,
    "r": 300,
    "color": "#dfe6ea",
    "opacity": 0.3,
    "flicker": 0,
    "depth": 0.04
   },
   {
    "x": 1150,
    "y": 210,
    "r": 150,
    "color": "#bfe8dc",
    "opacity": 0.2,
    "flicker": 0,
    "depth": 0.2
   },
   {
    "x": 1722,
    "y": 428,
    "r": 200,
    "color": "#ffb060",
    "opacity": 0.55,
    "flicker": 0.6,
    "depth": 1
   },
   {
    "x": 2586,
    "y": 430,
    "r": 200,
    "color": "#ffb060",
    "opacity": 0.55,
    "flicker": 0.55,
    "depth": 1
   },
   {
    "x": 4200,
    "y": 680,
    "r": 330,
    "color": "#ff9a40",
    "opacity": 0.6,
    "flicker": 0.5,
    "depth": 1
   },
   {
    "x": 4200,
    "y": 450,
    "r": 140,
    "color": "#ffb060",
    "opacity": 0.4,
    "flicker": 0.6,
    "depth": 1
   },
   {
    "x": 3620,
    "y": 600,
    "r": 70,
    "color": "#ffb060",
    "opacity": 0.3,
    "flicker": 0.4,
    "depth": 1
   }
  ],
  "rays": [
   {
    "x": 300,
    "y": 132,
    "angle": 155,
    "spread": 26,
    "length": 760,
    "color": "#dfe6ea",
    "opacity": 0.08,
    "depth": 0.04
   },
   {
    "x": 4200,
    "y": 660,
    "angle": 180,
    "spread": 70,
    "length": 260,
    "color": "#ffb060",
    "opacity": 0.1,
    "depth": 1
   }
  ],
  "marks": {
   "exitL": 40,
   "weave": 720,
   "pond": [
    1130,
    694,
    420,
    86
   ],
   "laosang": 2050,
   "douzi": 2260,
   "hunter": 3000,
   "shrine": 3620,
   "smithy": 4200,
   "exitR": 4760
  },
  "vignette": 1,
  "grain": 0.13
 },
 "shrine": {
  "layers": [
   {
    "name": "room",
    "depth": 0.3,
    "blur": 0.8,
    "src": "room.blur"
   },
   {
    "fog": true,
    "depth": 0.4,
    "top": 120,
    "height": 320,
    "color": "#5a3a28",
    "opacity": 0.12,
    "speed": 8
   },
   {
    "name": "far",
    "depth": 0.55,
    "blur": 0.7,
    "src": "far.blur"
   },
   {
    "name": "mid",
    "depth": 0.75,
    "blur": 0.35,
    "src": "mid.blur"
   },
   {
    "fog": true,
    "depth": 0.8,
    "top": 480,
    "height": 260,
    "color": "#6a4630",
    "opacity": 0.12,
    "speed": 12,
    "seed": 3
   },
   {
    "name": "main",
    "depth": 1
   },
   {
    "fog": true,
    "depth": 1.05,
    "top": 690,
    "height": 220,
    "color": "#4a3424",
    "opacity": 0.26,
    "speed": 18,
    "seed": 5
   },
   {
    "name": "front",
    "depth": 1.7,
    "blur": 3,
    "front": true,
    "src": "front.blur"
   }
  ],
  "glows": [
   {
    "x": 400,
    "y": 572,
    "r": 150,
    "color": "#ffb060",
    "opacity": 0.6,
    "flicker": 0.55,
    "depth": 1
   },
   {
    "x": 1200,
    "y": 572,
    "r": 150,
    "color": "#ffb060",
    "opacity": 0.6,
    "flicker": 0.5,
    "depth": 1
   },
   {
    "x": 800,
    "y": 600,
    "r": 460,
    "color": "#e07a3a",
    "opacity": 0.06,
    "flicker": 0.3,
    "depth": 0.6
   },
   {
    "x": 1000,
    "y": 178,
    "r": 110,
    "color": "#a9bccb",
    "opacity": 0.22,
    "flicker": 0,
    "depth": 0.3
   }
  ],
  "rays": [
   {
    "x": 1004,
    "y": 178,
    "angle": 200,
    "spread": 30,
    "length": 950,
    "color": "#a9bccb",
    "opacity": 0.14,
    "depth": 0.35
   }
  ],
  "vignette": 1,
  "grain": 0.13
 },
 "smithy": {
  "layers": [
   {
    "name": "room",
    "depth": 0.8,
    "blur": 0.5,
    "src": "room.blur"
   },
   {
    "fog": true,
    "depth": 0.84,
    "top": -30,
    "height": 170,
    "color": "#2a1c14",
    "opacity": 0.35,
    "speed": 7
   },
   {
    "name": "mid",
    "depth": 0.9,
    "blur": 0.3,
    "src": "mid.blur"
   },
   {
    "name": "main",
    "depth": 1
   },
   {
    "fog": true,
    "depth": 1.08,
    "top": 660,
    "height": 200,
    "color": "#24140c",
    "opacity": 0.14,
    "speed": 18,
    "seed": 5
   },
   {
    "name": "front",
    "depth": 1.8,
    "blur": 3,
    "front": true,
    "src": "front.blur"
   }
  ],
  "glows": [
   {
    "x": 1545,
    "y": 540,
    "r": 220,
    "color": "#ff8a3a",
    "opacity": 0.55,
    "flicker": 0.55,
    "depth": 1
   },
   {
    "x": 1545,
    "y": 548,
    "r": 85,
    "color": "#ffd98a",
    "opacity": 0.5,
    "flicker": 0.35,
    "depth": 1
   },
   {
    "x": 1478,
    "y": 175,
    "r": 230,
    "color": "#ffb35c",
    "opacity": 0.42,
    "flicker": 0.5,
    "depth": 1
   },
   {
    "x": 1560,
    "y": 735,
    "r": 240,
    "color": "#e07a3a",
    "opacity": 0.22,
    "flicker": 0.4,
    "depth": 1
   },
   {
    "x": 205,
    "y": 500,
    "r": 210,
    "color": "#5fa08a",
    "opacity": 0.2,
    "flicker": 0,
    "depth": 1
   }
  ],
  "rays": [
   {
    "x": 1478,
    "y": 200,
    "angle": 0,
    "spread": 24,
    "length": 460,
    "color": "#ffb35c",
    "opacity": 0.08,
    "depth": 1
   },
   {
    "x": 1478,
    "y": 210,
    "angle": 256,
    "spread": 26,
    "length": 1400,
    "color": "#ffb35c",
    "opacity": 0.085,
    "depth": 0.85
   }
  ],
  "vignette": 1,
  "grain": 0.12
 },
 "stream": {
  "layers": [
   {
    "name": "sky",
    "depth": 0.06
   },
   {
    "name": "far",
    "depth": 0.2,
    "blur": 1.3,
    "src": "far.blur"
   },
   {
    "fog": true,
    "depth": 0.3,
    "top": 270,
    "height": 190,
    "color": "#7d93a6",
    "opacity": 0.28,
    "speed": 7,
    "seed": 3
   },
   {
    "name": "mid",
    "depth": 0.5,
    "blur": 0.6,
    "src": "mid.blur"
   },
   {
    "fog": true,
    "depth": 0.65,
    "top": 390,
    "height": 130,
    "color": "#8fa3b4",
    "opacity": 0.32,
    "speed": 11,
    "seed": 5
   },
   {
    "name": "main",
    "depth": 1
   },
   {
    "fog": true,
    "depth": 1.02,
    "top": 455,
    "height": 110,
    "color": "#9fb3c4",
    "opacity": 0.28,
    "speed": 15,
    "seed": 7
   },
   {
    "fog": true,
    "depth": 1.1,
    "top": 640,
    "height": 220,
    "color": "#9fb3c4",
    "opacity": 0.14,
    "speed": 22,
    "seed": 9
   },
   {
    "name": "near",
    "depth": 1.25
   },
   {
    "name": "fg",
    "depth": 1.8,
    "blur": 3,
    "front": true,
    "src": "fg.blur"
   }
  ],
  "glows": [
   {
    "x": 560,
    "y": 150,
    "r": 250,
    "color": "#dfe6ea",
    "opacity": 0.3,
    "flicker": 0,
    "depth": 0.06
   },
   {
    "x": 560,
    "y": 770,
    "r": 110,
    "color": "#dfe6ea",
    "opacity": 0.14,
    "flicker": 0,
    "depth": 1
   },
   {
    "x": 1462,
    "y": 466,
    "r": 130,
    "color": "#5fa08a",
    "opacity": 0.6,
    "flicker": 0.12,
    "depth": 1
   },
   {
    "x": 1462,
    "y": 478,
    "r": 40,
    "color": "#a8f0d0",
    "opacity": 0.5,
    "flicker": 0,
    "depth": 1
   }
  ],
  "rays": [
   {
    "x": 560,
    "y": 150,
    "angle": 172,
    "spread": 36,
    "length": 950,
    "color": "#dfe6ea",
    "opacity": 0.09,
    "depth": 0.1
   },
   {
    "x": 1462,
    "y": 470,
    "angle": 248,
    "spread": 28,
    "length": 380,
    "color": "#5fa08a",
    "opacity": 0.08,
    "depth": 1
   }
  ],
  "vignette": 1,
  "grain": 0.12
 },
 "tent": {
  "layers": [
   {
    "name": "back",
    "depth": 0.5
   },
   {
    "fog": true,
    "depth": 0.6,
    "top": 60,
    "height": 260,
    "color": "#8a5a3b",
    "opacity": 0.14,
    "speed": 4,
    "seed": 2
   },
   {
    "name": "main",
    "depth": 1
   },
   {
    "name": "mid",
    "depth": 1.12,
    "blur": 0.9,
    "src": "mid.blur"
   },
   {
    "fog": true,
    "depth": 1.05,
    "top": 650,
    "height": 220,
    "color": "#5a2a14",
    "opacity": 0.18,
    "speed": 7,
    "seed": 6
   },
   {
    "name": "fg",
    "depth": 1.8,
    "blur": 3,
    "front": true,
    "src": "fg.blur"
   }
  ],
  "glows": [
   {
    "x": 430,
    "y": 400,
    "r": 60,
    "color": "#ffd98a",
    "opacity": 0.9,
    "flicker": 0.5,
    "depth": 1
   },
   {
    "x": 430,
    "y": 404,
    "r": 220,
    "color": "#ffb35c",
    "opacity": 0.3,
    "flicker": 0.6,
    "depth": 1
   },
   {
    "x": 450,
    "y": 450,
    "r": 720,
    "color": "#e07a3a",
    "opacity": 0.12,
    "flicker": 0.4,
    "depth": 0.8
   },
   {
    "x": 800,
    "y": 430,
    "r": 110,
    "color": "#a9bccb",
    "opacity": 0.1,
    "flicker": 0,
    "depth": 0.5
   }
  ],
  "rays": [
   {
    "x": 800,
    "y": 300,
    "angle": 180,
    "spread": 12,
    "length": 700,
    "color": "#a9bccb",
    "opacity": 0.07,
    "depth": 0.5
   },
   {
    "x": 430,
    "y": 400,
    "angle": 0,
    "spread": 110,
    "length": 650,
    "color": "#ffb35c",
    "opacity": 0.05,
    "depth": 1
   }
  ],
  "vignette": 1,
  "grain": 0.12
 },
 "title": {
  "layers": [
   {
    "name": "sky",
    "depth": 0.04
   },
   {
    "name": "far",
    "depth": 0.14,
    "blur": 1.6,
    "src": "far.blur"
   },
   {
    "fog": true,
    "depth": 0.2,
    "top": 500,
    "height": 200,
    "color": "#7d93a6",
    "opacity": 0.26,
    "speed": 5,
    "seed": 3
   },
   {
    "name": "mid",
    "depth": 0.3,
    "blur": 1,
    "src": "mid.blur"
   },
   {
    "fog": true,
    "depth": 0.38,
    "top": 590,
    "height": 180,
    "color": "#7d93a6",
    "opacity": 0.24,
    "speed": 8,
    "seed": 5
   },
   {
    "name": "near",
    "depth": 0.55,
    "blur": 0.4,
    "src": "near.blur"
   },
   {
    "fog": true,
    "depth": 0.65,
    "top": 660,
    "height": 200,
    "color": "#8a7464",
    "opacity": 0.2,
    "speed": 12,
    "seed": 7
   },
   {
    "name": "main",
    "depth": 1
   },
   {
    "name": "drift",
    "depth": 1.3,
    "blur": 1,
    "front": true,
    "src": "drift.blur"
   },
   {
    "name": "fg",
    "depth": 1.8,
    "blur": 3,
    "front": true,
    "src": "fg.blur"
   }
  ],
  "glows": [
   {
    "x": 800,
    "y": 262,
    "r": 330,
    "color": "#a9bccb",
    "opacity": 0.09,
    "flicker": 0,
    "depth": 0.04
   },
   {
    "x": 800,
    "y": 262,
    "r": 140,
    "color": "#dfe6ea",
    "opacity": 0.07,
    "flicker": 0,
    "depth": 0.04
   }
  ],
  "rays": [
   {
    "x": 800,
    "y": 262,
    "angle": 180,
    "spread": 46,
    "length": 900,
    "color": "#a9bccb",
    "opacity": 0.06,
    "depth": 0.06
   }
  ],
  "vignette": 1,
  "grain": 0.14
 },
 "village": {
  "layers": [
   {
    "name": "sky",
    "depth": 0.05
   },
   {
    "name": "far2",
    "depth": 0.12,
    "blur": 1.6,
    "src": "far2.blur"
   },
   {
    "fog": true,
    "depth": 0.16,
    "top": 300,
    "height": 150,
    "color": "#7d93a6",
    "opacity": 0.18,
    "speed": 5,
    "seed": 2
   },
   {
    "name": "far",
    "depth": 0.25,
    "blur": 0.9,
    "src": "far.blur"
   },
   {
    "fog": true,
    "depth": 0.32,
    "top": 340,
    "height": 190,
    "color": "#7d93a6",
    "opacity": 0.26,
    "speed": 8,
    "seed": 3
   },
   {
    "name": "hill",
    "depth": 0.45,
    "blur": 0.5,
    "src": "hill.blur"
   },
   {
    "fog": true,
    "depth": 0.55,
    "top": 470,
    "height": 150,
    "color": "#4a5e70",
    "opacity": 0.28,
    "speed": 12,
    "seed": 4
   },
   {
    "name": "mid",
    "depth": 0.72,
    "blur": 0.3,
    "src": "mid.blur"
   },
   {
    "name": "main",
    "depth": 1
   },
   {
    "fog": true,
    "depth": 1.08,
    "top": 650,
    "height": 220,
    "color": "#7d93a6",
    "opacity": 0.12,
    "speed": 20,
    "seed": 5
   },
   {
    "name": "front",
    "depth": 1.8,
    "blur": 3,
    "front": true,
    "src": "front.blur"
   }
  ],
  "glows": [
   {
    "x": 1395,
    "y": 115,
    "r": 260,
    "color": "#dfe6ea",
    "opacity": 0.32,
    "flicker": 0,
    "depth": 0.05
   },
   {
    "x": 1085,
    "y": 228,
    "r": 110,
    "color": "#bfe8dc",
    "opacity": 0.22,
    "flicker": 0,
    "depth": 0.25
   },
   {
    "x": 1040,
    "y": 205,
    "r": 26,
    "color": "#d8f3ea",
    "opacity": 0.6,
    "flicker": 0,
    "depth": 0.25
   },
   {
    "x": 1094,
    "y": 229,
    "r": 22,
    "color": "#d8f3ea",
    "opacity": 0.55,
    "flicker": 0,
    "depth": 0.25
   },
   {
    "x": 1067,
    "y": 262,
    "r": 22,
    "color": "#d8f3ea",
    "opacity": 0.5,
    "flicker": 0,
    "depth": 0.25
   },
   {
    "x": 245,
    "y": 283,
    "r": 40,
    "color": "#ffb35c",
    "opacity": 0.45,
    "flicker": 0.3,
    "depth": 0.45
   },
   {
    "x": 1418,
    "y": 556,
    "r": 110,
    "color": "#5fa08a",
    "opacity": 0.2,
    "flicker": 0,
    "depth": 0.45
   },
   {
    "x": 790,
    "y": 512,
    "r": 170,
    "color": "#ffb060",
    "opacity": 0.55,
    "flicker": 0.6,
    "depth": 0.72
   },
   {
    "x": 528,
    "y": 474,
    "r": 100,
    "color": "#ffb060",
    "opacity": 0.45,
    "flicker": 0.5,
    "depth": 0.72
   }
  ],
  "rays": [
   {
    "x": 1395,
    "y": 115,
    "angle": 232,
    "spread": 30,
    "length": 1300,
    "color": "#dfe6ea",
    "opacity": 0.12,
    "depth": 0.1
   }
  ],
  "vignette": 1,
  "grain": 0.13
 },
 "weave": {
  "layers": [
   {
    "name": "room",
    "depth": 0.42,
    "blur": 0.5,
    "src": "room.blur"
   },
   {
    "fog": true,
    "depth": 0.55,
    "top": 20,
    "height": 300,
    "color": "#6a4a36",
    "opacity": 0.14,
    "speed": 6,
    "seed": 3
   },
   {
    "name": "mid",
    "depth": 0.7,
    "blur": 0.3,
    "src": "mid.blur"
   },
   {
    "fog": true,
    "depth": 0.85,
    "top": 360,
    "height": 260,
    "color": "#8a5a3b",
    "opacity": 0.05,
    "speed": 9,
    "seed": 5
   },
   {
    "name": "main",
    "depth": 1
   },
   {
    "fog": true,
    "depth": 1.06,
    "top": 640,
    "height": 220,
    "color": "#7a5a44",
    "opacity": 0.1,
    "speed": 14,
    "seed": 7
   },
   {
    "name": "front",
    "depth": 1.8,
    "blur": 3,
    "front": true,
    "src": "front.blur"
   }
  ],
  "glows": [
   {
    "x": 1040,
    "y": 650,
    "r": 300,
    "color": "#ffb35c",
    "opacity": 0.45,
    "flicker": 0.55,
    "depth": 1
   },
   {
    "x": 1040,
    "y": 680,
    "r": 110,
    "color": "#ffd98a",
    "opacity": 0.55,
    "flicker": 0.6,
    "depth": 1
   },
   {
    "x": 1000,
    "y": 520,
    "r": 460,
    "color": "#e07a3a",
    "opacity": 0.13,
    "flicker": 0.45,
    "depth": 0.42
   },
   {
    "x": 100,
    "y": 230,
    "r": 150,
    "color": "#a9bccb",
    "opacity": 0.3,
    "flicker": 0,
    "depth": 0.42
   },
   {
    "x": 420,
    "y": 400,
    "r": 170,
    "color": "#dfe6ea",
    "opacity": 0.1,
    "flicker": 0,
    "depth": 1
   }
  ],
  "rays": [
   {
    "x": 104,
    "y": 232,
    "angle": 114,
    "spread": 24,
    "length": 900,
    "color": "#bfd0dc",
    "opacity": 0.14,
    "depth": 0.6
   }
  ],
  "vignette": 1,
  "grain": 0.13
 }
};
