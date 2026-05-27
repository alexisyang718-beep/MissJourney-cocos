# Tile Explorer Cocos · 仓库结构与素材接入指南

> 本文是 [`README.md`](../README.md) 的**延伸版**。README 给的是 30 秒就能跑起来的入口,本文给的是**真要往里加东西**时的全貌图、角色清单、素材接入流程和避坑手册。
>
> **阅读顺序建议**: 先 README → 本文 §一目录 → 本文 §三找到自己的角色 → 本文 §四按素材类型查表。

---

## 0. 项目身份卡

| 项 | 值 |
|---|---|
| 仓库 | `https://github.com/allen615898416-droid/tile-explorer-cocos` |
| 引擎 | Cocos Creator **3.8.8** |
| 语言 | TypeScript |
| 设计分辨率 | **1080 × 1920** 竖屏 |
| 主场景 | `assets/scenes/Main.scene` |
| 入口脚本 | `assets/scripts/game/flow/LevelFlowController.ts` |
| 默认关卡 | `assets/resources/config/levels/level-001.json` |
| 主分支 | `main`(只由 A 合并) |
| 当前阶段 | MVP-1: 一关高保真可玩、临时拆包素材、基础动效与 SFX |

---

## 一、仓库目录全景

```
tile-explorer-cocos/
├── README.md                 项目入口 (Quick Start / Engine / Docs 索引 / Roles / Rules) · A
├── package.json              Cocos 工程标识 (creator 3.8.8) · A
├── tsconfig.json             TS 配置 · A
├── .gitignore                忽略 library/temp/build/profiles/native/node_modules 等
│
├── assets/                   ★ 工程主体 (所有团队产出都在这里)
│   ├── scenes/
│   │   └── Main.scene        ★ 主场景, 仅 A 可改
│   ├── prefabs/              预制体 (目前为空,等 B/C 落地)
│   │   ├── tile/             B: Tile 牌面 prefab
│   │   ├── ui/               C: HUD / 道具栏 prefab
│   │   └── popup/            C: 弹窗 prefab
│   ├── resources/            ★ 必须放 resources/ 才能被 cc.resources.load 动态加载
│   │   ├── art/
│   │   │   ├── bg/           背景图 (1 张 fuji 樱花背景, 临时拆包)
│   │   │   ├── tiles/        Tile 图标 (apple/banana/bolt/carrot/cherry/gem/kiwi/mango)
│   │   │   └── ui/           道具图标 (booster_hint/rocket/shuffle/undo)
│   │   ├── audio/
│   │   │   ├── bgm/          bgm_game.wav (~7.8MB,上线前必压)
│   │   │   └── sfx/          tile_click/match/hint/shuffle/undo/win/fail.wav
│   │   └── config/
│   │       ├── game/
│   │       │   ├── tile-types.json   牌型定义 (id/name/icon/iconAsset/color)
│   │       │   └── boosters.json     道具定义 (initialCount/cooldown/desc)
│   │       └── levels/
│   │           └── level-001.json    第一关 (24 张牌)
│   └── scripts/              ★ TS 源代码
│       ├── core/             A: Constants / EventKeys / GameState / Types
│       ├── data/
│       │   ├── models/       A: TileModel / LevelModel / BoosterModel 接口
│       │   └── repositories/ A: ConfigRepository / LevelRepository (JSON 加载)
│       ├── game/
│       │   ├── flow/         A: LevelFlowController (主流程) + GameSession (状态)
│       │   ├── board/        B: BoardManager + CoverSystem + TileActor
│       │   ├── slot/         B: SlotManager + SlotItemView
│       │   ├── booster/      B: HintBooster / ShuffleBooster / UndoBooster (当前是占位)
│       │   └── feedback/     A: AudioFeedback (音效播放)
│       ├── ui/
│       │   ├── common/       C: UiFactory (画圆/画矩形/按钮/SpriteFrame 加载)
│       │   ├── home/         C: HomeView (空壳,待落地)
│       │   ├── level-select/ C: LevelSelectView (空壳,待落地)
│       │   ├── hud/          C: HudView (顶部标题、底部 4 个圆形道具按钮)
│       │   └── result/       C: ResultView (胜/负弹窗)
│       └── tools/            D: DebugPanel + TestBridge (QA 工具)
│
├── docs/                     ★ 团队文档 · A 维护
│   ├── TEAM_HANDOFF.md       团队手册 (角色 / 流程 / 阶段目标)         · 已被 README 引用
│   ├── TEAM_RULES.md         分支与文件白名单                           · 已被 README 引用
│   ├── TASK_BOARD.md         任务板                                     · 已被 README 引用
│   ├── API_CONTRACT.md       模块接口契约                               · 已被 README 引用
│   ├── LEVEL_JSON_SCHEMA.md  关卡 JSON 规范                             · 已被 README 引用
│   ├── REPO_GUIDE.md         (本文件) 仓库结构 + 素材接入流程
│   ├── test/QA_CHECKLIST.md  D 维护的 QA 清单                           · 已被 README 引用
│   └── screenshots/          原游戏参考截图 (01_*~07_*, 共 7 张)
│
├── extensions/
│   └── cocos-mcp-server/     Cocos MCP 插件 (除非 A 要求,任何人不要动)
│
├── settings/                 Cocos 工程设置 (9 个 json) · 仅 A 可改
├── profiles/                 本地构建/预览缓存 · 已 .gitignore
├── library/                  Cocos 资源缓存 · 已 .gitignore
└── temp/                     编辑器临时 · 已 .gitignore
```

> **被 .gitignore 屏蔽的目录/文件**: `library/`、`temp/`、`build/`、`profiles/`、`native/`、`node_modules/`、`.DS_Store`、`__MACOSX/`、`*.log`、`.playwright-cli/`、`preview-*.png`,以及两张大体积参考背景图(`levelbg_contact.jpg`、`levelbg_france_50_v2.png`)。

### 1.1 README 引用的 6 份文档 · 一句话索引

| README 链接的文件 | 干什么的 | 谁应该读 |
|---|---|---|
| `docs/TEAM_HANDOFF.md` | 团队手册总纲: 阶段目标、4 角色 TODO、Git 规则 | 所有人,首读 |
| `docs/TEAM_RULES.md` | 分支命名 + 各角色文件白名单 + .meta 规则 | 所有人,改代码前必读 |
| `docs/TASK_BOARD.md` | 当前每个角色在做什么、合并顺序 | 所有人 |
| `docs/API_CONTRACT.md` | UI ↔ 玩法层只能通过哪些 API | B / C |
| `docs/LEVEL_JSON_SCHEMA.md` | level-NNN.json 的字段约束 | D |
| `docs/test/QA_CHECKLIST.md` | 12 项必测 + 回归记录格式 | D 主测,任何人提交前自测 |
| `docs/REPO_GUIDE.md` (本文) | 仓库地图 + 素材接入流程 + 技术债 | 任何想加东西的人 |

---

## 二、运行时数据流(必须读懂)

```text
                  ┌─────────────────────────────────┐
                  │      assets/scenes/Main.scene   │
                  │  挂 LevelFlowController (A)     │
                  └──────────────┬──────────────────┘
                                 │ start()
                                 ▼
            ┌────────────────────────────────────────────┐
            │     LevelFlowController.bootstrap()        │
            │  buildRuntimeView() 动态创建以下子节点:    │
            │   ├─ Background (Sprite + 兜底 Sky)        │
            │   ├─ Slot   (SlotManager · B)              │
            │   ├─ Board  (BoardManager · B)             │
            │   ├─ HUD    (HudView · C)                  │
            │   └─ Result (ResultView · C)               │
            └──────────────┬─────────────────────────────┘
                           │ startLevel(1)
                           ▼
                ┌──────────────────────────┐
                │ LevelRepository.load(1)  │  读 resources/config/levels/level-001.json
                │ ConfigRepository.load    │  读 tile-types.json / boosters.json
                └──────────────┬───────────┘
                               ▼
              ┌────────────────────────────────┐
              │  GameSession.start(level, …)   │  Playing 状态、牌数、道具数
              │  SlotManager.reset()           │
              │  BoardManager.setup(level…)    │  渲染 Tile,刷新遮挡
              └──────────────┬─────────────────┘
                             │ 玩家点击 / DOM 兜底点击
                             ▼
              ┌────────────────────────────────────────────┐
              │ handleTilePicked(tileId):                  │
              │   board.collectTile  -> selected=true      │
              │   slot.addTile       -> matched? full?     │
              │   board.markMatched(matchedIds) (若三消)   │
              │   board.getRemainingCount()==0 -> Win      │
              │   slot.full                  -> Lose       │
              │   updateHud()                              │
              └────────────────────────────────────────────┘
```

**写代码前必须知道的 3 条事实**:

1. **节点全是代码动态创建的**,目前 `assets/prefabs/` 三个目录是空的。这是 MVP 的有意选择,C 后续要把 HUD/Tile/Result 落成 prefab。
2. **点击命中临时用了 DOM 兜底方案**(`LevelFlowController.bindCanvasPointerFallback`):从 `<canvas>` 的 pointerup 反算坐标,挑最近 Tile。这是临时方案,B 要替换为 Cocos 原生 `Node.EventType.TOUCH_END`。
3. **Tile 的位置是硬编码的 24 个坐标**(`BoardManager.getTilePosition` 中的 `L001_T001~L001_T024` 坐标 map):level-001 改了布局必须同步改这里;在 A 把它算法化(基于 `row/col/layer + GAME_CONFIG.tileGap*`)之前,**D 没法独立加新关**。这是当前最大的技术债。

---

## 三、四个角色 · 详细职责对照表

> README 里的 Team Roles 章节是简版,这里是展开版。改动文件前,**先在表里查一下你是不是有权限**。

| 维度 | **A 主程 / 集成** | **B 玩法主程** | **C UI / 视觉 / 动效** | **D 关卡 / 配置 / 音频 / QA** |
|---|---|---|---|---|
| 一句话 | 搭框架、合并、稳定 main | 做规则、做手感 | 做表现、做反馈 | 做内容、做验收 |
| 分支前缀 | `chore/*` | `feat/*` | `feat/*` | `feat/*` |
| 当前分支 | `chore/framework-events` | `feat/core-gameplay-rules` | `feat/visual-polish-motion` | `feat/levels-audio-qa` |
| 主交付物 | 状态机、事件、API、`Main.scene`、合并 | 点击、遮挡、托盘、三消、道具 | HUD、Tile 视觉、动效、弹窗 | 10 关 JSON、音频清单、QA 表 |
| 改 `Main.scene` | ✅ 唯一 | ❌ | ❌ | ❌ |
| 改 `settings/` | ✅ 唯一 | ❌ | ❌ | ❌ |
| 改 `core/` `data/models/` `data/repositories/` | ✅ 唯一 | ❌ | ❌ | ❌ |
| 改 `game/flow/` | ✅ 唯一 | ❌ | ❌ | ❌ |
| 改 `game/board/` `game/slot/` `game/booster/` | 仅在集成时 | ✅ 主写 | ❌ | ❌ |
| 改 `prefabs/tile/` | ❌ | ✅ 主写 | ❌ | ❌ |
| 改 `ui/` `prefabs/ui/` `prefabs/popup/` | ❌ | ❌ | ✅ 主写 | ❌ |
| 改 `resources/art/` | ❌ | ❌ | ✅ 主写 | ❌ |
| 改 `resources/config/` | 仅在加 schema 时 | ❌ | ❌ | ✅ 主写 |
| 改 `resources/audio/` | ❌ | ❌ | ❌ | ✅ 主写 |
| 改 `scripts/tools/` | 协助 | ❌ | ❌ | ✅ 主写 |
| 改 `docs/` | ✅ 主写 | 只读 | 只读 | 只写 `docs/test/` |
| 改 `extensions/cocos-mcp-server/` | 仅 A 决定 | ❌ | ❌ | ❌ |

### 3.1 A 角色细化(主程 / 集成)

**白名单**(摘自 `docs/TEAM_RULES.md`):
```
README.md · package.json · tsconfig.json
assets/scenes/Main.scene · settings/
assets/scripts/core/ · data/models/ · data/repositories/ · game/flow/
docs/
```

**核心交付**(摘自 `docs/TEAM_HANDOFF.md` §6):
1. 把当前临时流程整理成清晰状态机: `Home → LevelSelect → Game → Result`
2. 固化事件键: `TilePicked / SlotChanged / MatchResolved / BoosterUsed / LevelWin / LevelLose`(目前 `EventKeys.ts` 已有 9 个键,**还没有真正发出**,A 要把 LevelFlowController 里的直接调用改成事件订阅)。
3. 让 B/C/D 只通过 API/事件协作,不互相直接读对方内部。
4. 合并任何分支前必须本地预览。

**当前已交付的基线**:level-001 一关闭环、临时背景/Tile/道具图、基础动效、BGM + 7 个 SFX、文档框架。

### 3.2 B 角色细化(玩法主程)

**白名单**: `assets/scripts/game/board/` `assets/scripts/game/slot/` `assets/scripts/game/booster/` `assets/prefabs/tile/`

**4 块明确任务**:

| 任务 | 当前文件 | 当前状态 | 目标 |
|---|---|---|---|
| B-1 点击命中 | `TileActor.ts` + `LevelFlowController` 里的 DOM fallback | 用 DOM canvas pointerup 反算坐标 | 替换为 Cocos `Node.EventType.TOUCH_END` |
| B-2 遮挡 | `CoverSystem.ts` | 仅基于位置重叠 + layer 顺序 | 加 selected/removed 状态判定;入槽/撤回/消除/洗牌后刷新 |
| B-3 托盘 / 三消 | `SlotManager.ts` | 7 槽满失败、三同消除已可用 | 加同类自动聚拢排序,Undo 仅撤最后未消除 |
| B-4 道具逻辑 | `HintBooster.ts` 等三个 | **当前是占位**,实际逻辑在 `LevelFlowController.useBooster` | 把 Hint/Shuffle/Undo 的真实逻辑搬到各自类,Flow 只调用 |

### 3.3 C 角色细化(UI / 视觉 / 动效)

**白名单**: `assets/scripts/ui/` `assets/prefabs/ui/` `assets/prefabs/popup/` `assets/resources/art/`

**两块任务**:

- **C-1 高保真**: 顶部托盘(边框/内阴影/空槽深度)、Tile 牌面(厚度/投影/圆角/描边/图标大小)、底部道具(灰色圆盘/锁/角标/禁用态)、结算页(目前是简单矩形 → 升级)、去掉所有工程化文案(只保留玩家可见 UI)。
- **C-2 动效升级**: Tile 飞入托盘曲线、三消缩小+淡出+爆点、按压反馈、Hint 高亮、Shuffle 重排动画、胜利庆祝。

**C 现成工具** — `assets/scripts/ui/common/UiFactory.ts`:
```
colorFromHex / ensureTransform / createNode / createLabel
drawRect / drawCircle / drawTriangle
createButton / createRoundButton / bindPressScale
imageAssetToSpriteFrame / loadSpriteFrameFromResources
playBurstAnim / shakeNode / playComboLabel    ← (来自 demo 迁移, 三连爆破/抖屏/Combo 弹跳)
```
**所有 UI 都用这个工具,不要自己重复造轮子。**

### 3.4 D 角色细化(关卡 / 配置 / 音频 / QA)

**白名单**: `assets/resources/config/` `assets/resources/audio/` `assets/scripts/tools/` `docs/test/`

**三块任务**:

- **D-1 关卡设计**: 基于 `level-001.json` 扩展到 `level-002.json ~ level-010.json`。**强制规则**(由 `LevelRepository.validateLevel` 校验):
  1. 每关 tile 数必须是 **3 的倍数**(否则启动直接抛错)
  2. 每个 `type` 必须在 `tile-types.json` 中存在
  3. `0 ≤ row < rows`、`0 ≤ col < cols`、`0 ≤ layer < layers`
  4. `id` 在一关内唯一(命名建议 `L00X_T0YY`,X = 关卡号,YY = 序号)
  5. 难度差异通过: 牌数 / 堆叠层数 / 遮挡复杂度 / 可用道具 4 个维度调
- **D-2 音频**: 整理候选表 + 用途标注 + 后续音量/随机变体建议。当前 BGM 7.8MB 偏大,上线前要压。
- **D-3 QA 回归**: 每天跑 `docs/test/QA_CHECKLIST.md` 12 项必测,在文档里追加日期/分支/结论。

---

## 四、合并素材到仓库 · 操作手册

把任何素材或内容合并进仓库前,先回答这 5 个问题:

> 1. 这是**什么类型**? (图 / 音频 / JSON / 代码 / prefab / 文档)
> 2. 这是**给谁加载**的? (代码 `cc.resources.load` / 编辑器拖拽进 prefab/scene)
> 3. 该归**哪个角色**?
> 4. 我**改的文件**是不是都在那个角色的白名单内?
> 5. 我有没有**漏 .meta**?

### 4.1 按素材类型对照表

| 你要加的素材 | 放的目录 | 命名 / 字段约定 | 谁改 | 必须同时改的地方 |
|---|---|---|---|---|
| **新 Tile 图标 PNG** (例 `peach.png`) | `assets/resources/art/tiles/` | 全小写,与 `type` id 一致;不带后缀的相对路径要等于 `tile-types.json.iconAsset` 的值 | C 提交 PNG + .meta;D 在 `tile-types.json` 加新 type | `tile-types.json` 加一行 `{id, name, icon(emoji兜底), iconAsset:"art/tiles/peach", color}` |
| **新背景图** | `assets/resources/art/bg/` | 描述性文件名(如 `levelbg_china_temple.png`),长边 ≤ 2048,体积 < 1MB 优先 | C 提交 + .meta | 替换默认背景需找 A 改 `LevelFlowController.loadBackgroundSprite()`(现在写死 `art/bg/levelbg_france_49_v2`),或者 A 把背景路径加到 level JSON 里 |
| **新道具图标 PNG** | `assets/resources/art/ui/` | `booster_<type>.png` | C | 若是新道具类型: D 改 `boosters.json` + A 改 `Types.ts` 的 `BoosterType` 联合类型 + A 改 `HudView.BOOSTER_ICON_PATHS` |
| **新音效 WAV** | `assets/resources/audio/sfx/` | 全小写,kebab-case | D 提交 WAV + .meta | 新音效类型要在 `AudioFeedback.ts` 的 `FeedbackSound` 联合类型和 `SOUND_PATHS` 加一行(由 A 改) |
| **新 BGM** | `assets/resources/audio/bgm/` | 当前默认是 `bgm_game.wav`,要替换或新增需 A 改 `AudioFeedback.playBgm()` 的路径 | D 提交 + A 改代码 | `AudioFeedback.ts:playBgm` |
| **新关卡 JSON** (`level-002.json`) | `assets/resources/config/levels/` | 严格按 `docs/LEVEL_JSON_SCHEMA.md`;`id` = 文件名数字,`tiles[].id` 唯一 | D | **当前坐标是硬编码的!** 在 `BoardManager.getTilePosition` 修复成算法化前,新关每个 tileId 的实际像素坐标也得在那张 map 里加;**建议 D 先等 A 把算法化做完,再批量出关卡** |
| **修改 / 新增 GameState、Event、Snapshot 字段** | `assets/scripts/core/` `data/models/` | — | **仅 A** | 改完后通知 B/C 哪个事件多了什么,UI/玩法对应订阅 |
| **新 prefab** (Tile / HUD / 弹窗) | `assets/prefabs/tile/` 或 `prefabs/ui/` 或 `prefabs/popup/` | PascalCase,例 `TilePrefab.prefab` | Tile→B; HUD/弹窗→C | 同时提交 `.prefab.meta`;如果脚本组件改了挂点/字段,通知 A |
| **新 UI 字段 / 新页签** | `assets/scripts/ui/` | 沿用 `UiFactory` 工具 | C | 不要直接读 `BoardManager / SlotManager`,**只走 `LevelFlowController` 的 6 个 API**(见 §五) |
| **QA 测试结果** | `docs/test/QA_CHECKLIST.md` | 追加在"回归记录"区块,不要覆盖前人记录 | D | — |
| **截图 / 参考图** | `docs/screenshots/` | 数字开头便于排序(已有 `01_*` ~ `07_*`) | 任何人 | — |

### 4.2 .meta 规则(经常出错!)

> 这一条对应 README §Rules 第 2 条:**导入资源必须同时提交 `.meta` 文件**。

Cocos 的每个被工程识别的资源都对应一个 `.meta` 文件,里面记录 UUID、子资源映射等。**.meta 必须和资源一起进 git,缺一不可**。

```bash
# ✅ 正确: 同时提交两个
git add assets/resources/art/tiles/peach.png
git add assets/resources/art/tiles/peach.png.meta

# ❌ 错误: 只 add 资源不 add meta
# -> 别的同事 pull 下来 UUID 不一致, scene/prefab 里的引用会全部丢失
```

**⚠️ 同样禁止**: 手动改已经存在的 `.meta` 内容。如果只改了代码,提交里出现一堆 `.meta` 变化,说明 Cocos 编辑器误改了,要 `git checkout -- "*.meta"` 撤掉再提交。

### 4.3 提交流程(对应 README §Quick Start 的扩展)

> README §Quick Start 给的是初次 clone 的命令。下面是**每次开新功能**的完整流程。

```bash
# 1. 同步主线
cd /Users/ivan/Documents/GitHub/tile-explorer-cocos
git checkout main
git pull --rebase origin main

# 2. 开自己的功能分支(角色对应分支前缀,见 §三)
git checkout -b feat/your-task-name        # B / C / D
# 或
git checkout -b chore/your-task-name       # A

# 3. 在 Cocos Creator 3.8.8 里打开工程,加资源 / 改代码
#    打开 assets/scenes/Main.scene -> Preview / Browser 验证

# 4. 跑 QA_CHECKLIST 必测项

# 5. 检查改动范围
git status --short
git diff --stat

# 6. 确认没碰白名单外的文件,精确 add(不要 git add .)
git add <精确路径>
git commit -m "feat(scope): 一句话说清楚改了什么"
git push -u origin feat/your-task-name
```

**提交后给 A 发这段格式化清单,A 才会合**:

```
角色: B / C / D
分支: feat/xxx
改动文件:
  - …
预览结果: Pass / Fail
是否触碰非白名单文件: 是 / 否(若是,列出并说明原因)
```

**A 合并顺序**(对应 `docs/TASK_BOARD.md` §Merge Order):
```
B 玩法稳定 → C 表现升级 → D 关卡扩展 → A 集成验证 → main
```

### 4.4 README §Rules 4 条 · 实操对照

| README §Rules | 实操体现 |
|---|---|
| 1. 不要直接改 `main`,统一开 `feat/*` 分支 | 见 §4.3 步骤 2;A 也用 `chore/*` |
| 2. 导入资源必须同时提交 `.meta` 文件 | 见 §4.2 |
| 3. 不提交 `library/` `temp/` `build/` `profiles/` `node_modules/` | `.gitignore` 已配,**永远不要 `git add -f` 它们** |
| 4. 禁止微信 zip 覆盖工程,只通过 Git 同步 | 任何人若收到同事 zip,**先存到工程外**,只用 Git diff 看差异,不要解压覆盖 |

---

## 五、API 契约速查(C / B 必看)

> 完整版见 `docs/API_CONTRACT.md`,下面是带"谁调用"信息的展开版。

C(UI)与 B(玩法)**不直接通信**,只通过 `LevelFlowController` 这 6 个 API:

| API | 作用 | 谁调 |
|---|---|---|
| `startLevel(levelId)` | 加载并开始指定关卡 | C(Home/LevelSelect) |
| `restartLevel()` | 重开当前关 | C(Result/HUD) |
| `selectTile(tileId)` | 选中一张牌 | C(Tile 点击) — 当前 DOM 兜底直接接管 |
| `useBooster(type)` | 用道具 hint/shuffle/undo | C(HUD 道具按钮) |
| `backToHome()` | 回主页 | C |
| `getSnapshot()` | 拿当前 GameSnapshot 用于 UI 刷新 | C |

**`GameSnapshot` 字段**(C 拿来渲染):

```ts
{
  state: GameState,           // Home/LevelSelect/Loading/Playing/Paused/Win/Lose
  levelId: number | null,
  moves: number,
  remainingTiles: number,
  slotTileIds: TileId[],
  boosters: { hint: number, shuffle: number, undo: number },
  message: string,
}
```

**事件键**(`assets/scripts/core/EventKeys.ts`,A 计划逐步发出):

```
GameStateChanged · LevelLoaded · TileSelected · TileMatched
SlotChanged · BoosterUsed · LevelWin · LevelLose · HudRefresh
```

---

## 六、当前已知技术债 / 上线前必清

| # | 技术债 | 影响 | 谁负责 |
|---|---|---|---|
| 1 | `BoardManager.getTilePosition` 24 行硬编码坐标 | D 没法独立加新关 | A |
| 2 | `LevelFlowController.bindCanvasPointerFallback` DOM 兜底命中 | 真机可能不准、不可移植 | B 替换后 A 删 |
| 3 | `HintBooster/ShuffleBooster/UndoBooster` 是占位 | 真实逻辑散在 `LevelFlowController.useBooster` | B 抽出 |
| 4 | 所有 UI 都是代码动态画的,没有 prefab | 美工迭代困难、设计师不可见 | C 落 prefab |
| 5 | 拆包临时素材(背景图、Tile 图、UI 图) | 上线侵权 | C 上线前全部替换原创 |
| 6 | 拆包音频(BGM 7.8MB) | 同上 + 体积大 | D 上线前替换 + 压缩 |
| 7 | 仅 1 关 | 内容不足 | D 出 002 ~ 010 |
| 8 | `GameStateChanged` 等事件键已定义但未触发 | 模块仍耦合 | A 改 Flow 用事件 |
| 9 | `HomeView / LevelSelectView / DebugPanel` 是空壳 | 主流程缺前置页面 | C(View) + A(集成) |
| 10 | 没有广告/IAP/RemoteConfig/登录/存档 | 不在 MVP-1 范围 | 后续阶段 |

---

## 七、新人 30 分钟上手路径

```text
1. 读 README.md                                        (3 min)
2. 读本文 §一 仓库目录全景 + §二 数据流                (10 min)
3. 读本文 §三 自己角色那一节                            (5 min)
4. 装 Cocos Creator 3.8.8 + 打开工程, 预览 Main.scene  (10 min)
5. 跑一遍 docs/test/QA_CHECKLIST.md 必测项             (2 min)
6. 开自己的 feat/* 分支开始干活
```

> ⚠️ **第 4 步常见坑**: clone 仓库后第一次打开 Cocos 时,如果控制台报
> `Cannot find module 'uuid'` 之类错误,是因为 `extensions/cocos-mcp-server/`
> 目录依赖 npm 包但仓库不提交 `node_modules/`。**每个新人必须先跑一次**:
>
> ```bash
> cd extensions/cocos-mcp-server && npm install
> ```
>
> 然后退出 Cocos 重开。`node_modules/` 已被 `.gitignore` 忽略,不会污染 git。

如果你是**主程 Ivan(A)**,新接管时优先做:
1. 把 §六的 #1 #8 清掉(算法化坐标 + 事件总线接通),这是后面所有协作的瓶颈。
2. 通读 `LevelFlowController.ts` 完整 270 行,它是整个项目的胶水。
3. 在 `EventKeys.ts` 加事件后,顺手在 `Types.ts` 给每个事件配一个 payload type,B/C 就能强类型订阅。

---

_本文件由 A 维护。改动需要在分支上,推 PR 给 A,不要直接改 main。_
