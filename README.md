<div align="center">

<img src="docs/screenshots/cover.jpg" alt="山海辨妖录" width="100%">

# 山海辨妖录 · 卷一 · 钩吾诡兽

**一款 AI + 中国传统文化的国风推理解谜游戏 —— 读《山海经》断案**

*A Chinese ink-painting mystery game based on the* Shan Hai Jing *(Classic of Mountains and Seas), made with AI*

### [▶ 在线游玩（浏览器打开即玩）](https://guimengqian.github.io/shanhai-bianyaolu/) ｜ [🎬 演示录像](https://github.com/guimengqian/shanhai-bianyaolu/releases/tag/v1.0) ｜ [📦 离线安装包](https://github.com/guimengqian/shanhai-bianyaolu/releases/tag/v1.0)

`无需安装` · `无需登录` · `电脑 / 手机横屏` · `一局约 20 分钟` · `四个结局` · `全程配音`

</div>

---

## 故事

钩吾山下的丘下村，一连三夜，半夜都传来**婴儿般的啼哭**。羊丢了，下矿的铜生也没再上来。村里人都说，是南坡那个独来独往、「长得不像凡人」的女子干的，天一亮就要烧死她。

你是白泽身边掌管图志的小官**阿契**。你失手打翻了神逸水，书里的异兽逃到了人间。白泽拔下一根白毫给你做笔：**看清它是什么，写下它的名字，它就回到书里。**

一夜之间，走访全村、收集证词与物证、在公审上当众驳倒村民的指控——然后认出那个藏在人群里的东西：

> 「钩吾之山，其上多玉，其下多铜。有兽焉，其状如羊身人面，其目在腋下，虎齿人爪，其音如婴儿，名曰狍鸮，是食人。」
> ——《山海经 · 北山经》

<table>
<tr>
<td width="50%"><img src="docs/screenshots/village.jpg" alt="丘下村"><br><sub>横卷长街，自由走访七处地点</sub></td>
<td width="50%"><img src="docs/screenshots/talk.jpg" alt="对话圈字"><br><sub>对话里发亮的字，用笔圈下来就是线索</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/cross.jpg" alt="对质"><br><sub>对质：逐句追问证言，拿证据戳破谎话</sub></td>
<td><img src="docs/screenshots/collected.jpg" alt="已收集"><br><sub>两条相关的线索自动合成推论，拼出真相</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/debate.jpg" alt="公审"><br><sub>天亮公审：当众驳倒每一条指控</sub></td>
<td><img src="docs/screenshots/map.jpg" alt="地图"><br><sub>去过哪里、还剩什么线索，一目了然</sub></td>
</tr>
</table>

## 它想说什么

《山海经》里，每只异兽只有一两句话。写下它们的人，多半没有亲眼见过——那是**听来的**。一句听来的话，就定住了一只兽一千年的样子。

丘下村的人也没有写字。他们只是说：南坡那个女人，半年前来的，独门独户，长得不像凡人。三句话，一个名字就定下来了。

游戏里最锋利的一个结局是：你当众写下「九尾狐」——每个字都是真的，她确实是九尾狐。可救下那个掉进矿洞的孩子的，也正是她。**名字不会说谎，但它可能只说出了一半。**

<div align="center"><img src="docs/screenshots/coda.jpg" alt="尾声" width="80%"><br><sub>看清了，再落笔。</sub></div>

## 玩法

- **横版探索**：亥、子、丑、寅四个时辰，一夜 16 刻。进屋、深谈、调查都耗时间，剧情会在时辰到了、你走进门时自然发生。
- **圈字收集**：对话与物件里要紧的字，用笔圈下来成为字卡；相关线索自动合成推论，凑齐一块就亮一块**真相拼图**（共 6 块）。
- **对质与公审**：逐句追问村民的证言，出示证据戳破谎话；天亮当众陈词，驳倒每一条指控，再指认真凶、落笔呼名。
- **十余种传统文化小游戏**：拓印辨爪、对月辨玉、提灯搜屋、结绳计数、碎铜拼篆、揲蓍起卦、听声辨位、烛照铜穴、残简连句……
- **四个结局**：正名、冤名、错认、失名。没成也不必从头再来——可以「回到夜里」补齐漏掉的线索，再赴公审。
- **可选 AI**：接入 Claude API 后，村民按你的提问即兴作答，公审时可以直接打字跟村民辩论（线索与真相仍由剧本控制）。

## 怎么玩

**在线**：用 Chrome 或 Edge 打开 👉 https://guimengqian.github.io/shanhai-bianyaolu/ （手机请横屏）

**离线**：下载 [Releases](https://github.com/guimengqian/shanhai-bianyaolu/releases/tag/v1.0) 里的离线安装包，解压后双击 `启动游戏.command`（macOS），或直接双击 `山海辨妖录/index.html`。

| 操作 | 电脑 | 手机 |
|---|---|---|
| 行走 | A / D 或 ← →，Shift 疾行；或点地面 | 点地面 |
| 互动 | 走近按 E，或直接点人、点物 | 点人、点物 |
| 推进对白 | 空格 / 回车 | 点对话框 |
| 圈下线索 | 鼠标在发亮的字上画个圈 | 点一下发亮的字 |
| 菜单（存档、读档、回看、设置） | 右上「菜单」或 Esc | 右上「菜单」 |

完整说明见 [操作说明](docs/说明文档/操作说明.md)。

## 怎么做出来的

| | |
|---|---|
| 开发 | **Claude Code**、**Codex**、**ZCode**：游戏引擎、剧本流程、小游戏、过场动画、自动化测试 |
| 美术 | **Seedream 2.0** 生成场景、人物、异兽 |
| 配音 | 开源语音模型 **Spark-TTS 0.5B** 本地生成，9 个角色、约 250 句 |
| 配乐与音效 | 开源音频模型 **Stable Audio Open 1.0** 本地生成 |
| 运行时 AI（可选） | **Anthropic Claude API** |
| 技术 | 纯 HTML / CSS / JavaScript，无框架、无构建，静态网页直接运行 |
| 典籍 | 《山海经》及郭璞注、郭璞《山海经图赞》、《周易》、《淮南子》 |

详见 [AI 使用及素材来源清单](docs/说明文档/AI使用及素材来源清单.md)。

---

<div align="center">

**如果你喜欢这个故事，点一颗 ⭐ Star，让更多人看到《山海经》。**

</div>

## English

**Shan Hai Bian Yao Lu** (*Discerning the Demons of the Mountains and Seas*) is a browser-based detective game in Chinese ink-painting style, built around the *Shan Hai Jing* (Classic of Mountains and Seas), a 2,000-year-old bestiary of Chinese mythology.

A village hears a baby crying every night. People vanish. The villagers have already decided who's to blame: the beautiful stranger living alone on the southern slope. You have one night to walk the village, collect testimony and evidence, cross-examine witnesses, and at dawn, before the crowd, name the real creature hiding among them.

The story is about how names are written: most entries in the *Shan Hai Jing* were hearsay, and one rumor can define a creature for a thousand years. *See clearly before you write.*

- **Play in browser**: https://guimengqian.github.io/shanhai-bianyaolu/ (Chinese only; Chrome / Edge recommended)
- **Made with**: Claude Code, Codex, ZCode · art by Seedream 2.0 · voices by Spark-TTS · music by Stable Audio Open
- Pure HTML / CSS / JS, no build step.
