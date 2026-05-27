# 从 Demo (`NewProject`) 迁移到正式仓库 · C 视角操作手册

> **背景**: Ivan 在 `/Users/ivan/CodeBuddy/new game/tile-explorer-demo/NewProject/` 独立做了一份 Tile Explorer demo(单文件 `TileTripGameReal.ts` 1233 行 + 一整套素材),需要按主仓库 (`tile-explorer-cocos`) 的 **4 角色分工 + 白名单** 框架合并。
>
> Ivan 的角色: **C — UI / 视觉 / 动效**(白名单 = `assets/scripts/ui/` `assets/prefabs/ui/` `assets/prefabs/popup/` `assets/resources/art/`)
>
> **核心矛盾**: 你 demo 里大量的成果(玩法逻辑、关卡数据、音频、道具新类型)**不在 C 的白名单里**,不能由你直接提交。本文教你怎么**拆开、归类、按角色推进**,而不是 zip 覆盖。

---

## 0. 30 秒结论(先看这个)

| 你 demo 里的东西 | 归属角色 | 你能怎么处理 |
|---|---|---|
| `resources/tiles/tile_00 ~ 15.png` (16 张) | **C 自己** ✅ | 立刻合 |
| `resources/bg/level_1 ~ 5.png` (5 张, 8.9MB) | **C 自己** ✅ | 立刻合 (但需压缩) |
| `resources/props/hammer/hint/shuffle/undo.png` | **C 自己** ✅ | 立刻合 |
| `resources/trays/tray_1 ~ 5.png` | **C 自己** ✅ | 立刻合 (新元素) |
| `resources/ui/icon_*.png deco_*.png` | **C 自己** ✅ | 立刻合 |
| `resources/audio/bgm + 12 sfx` (17MB) | **D** ❌ | 打包发给 D, 让 D 归类到 audio/{bgm,sfx} |
| `LEVELS[]` 硬编码关卡数据 | **D** ❌ | 提取成 5 份 level-001~005.json 发给 D |
| `TileTripGameReal.ts` 玩法部分 (洗牌/三消/槽位/道具/胜负) | **B + A** ❌ | 拆开提交给 B/A, 你不能直接改 |
| `TileTripGameReal.ts` UI 部分 (HUD/Score/Combo Label/胜负面板) | **C 自己** ✅ | 重构为 `ui/hud/HudView.ts` 等 |
| `TileTripGameReal.ts` 动效部分 (贝塞尔飞行/连击 Label/抖屏/Spine) | **C 自己** ✅ | 落到 `ui/` 下 |
| `_disabled_spine/` (Spine 资源) | **C 自己** ✅ | 移入 `art/spine/` (新增子目录) |
| `hammer` 这个新道具类型 | **A 决定 + B 实现 + C 出图** | 你只出图标 + 提议, 不能直接加 BoosterType |

**一句话**: 把 demo 拆成 **4 个 PR**(C 一个、给 B 一个、给 D 一个、给 A 一个),分头提交,不要一次梭哈。

---

## 1. 两个项目的全景对比

### 1.1 目录结构差异

| 维度 | 你 demo (`NewProject`) | 正式仓库 (`tile-explorer-cocos`) |
|---|---|---|
| 引擎 | Cocos 3.8.8 | Cocos 3.8.8(一致 ✅) |
| 场景 | `assets/scene.scene` | `assets/scenes/Main.scene` |
| 主脚本 | `assets/scripts/TileTripGameReal.ts`(单文件 1233 行) | 拆 5 层: `core / data / game / ui / tools` |
| `resources/` 子目录 | 平铺: `tiles/ bg/ audio/ props/ trays/ ui/` | 分类: `art/{bg,tiles,ui} audio/{bgm,sfx} config/{game,levels}` |
| 关卡 | TS 里硬编码 `LEVELS[]` 数组 | `resources/config/levels/level-NNN.json` |
| Tile 类型 | TS 里隐含(`tile_00~15`) | `resources/config/game/tile-types.json`(8 个) |
| 道具类型 | undo / hint / shuffle / **hammer**(4 个) | undo / hint / shuffle(3 个,定义在 `Types.ts:BoosterType`) |
| 关卡数 | 5 关 (难度递增) | 1 关 (`level-001.json`) |
| 命名 | `tile_NN.png` 数字编号 | `cherry/apple/lemon/kiwi/grape/carrot/bolt/fire` 语义命名 |
| 协作模式 | 单人 | 4 人(A/B/C/D)+ 文件白名单 |

### 1.2 资源目录映射表(★ 最重要)

| 你 demo 路径 | 正式仓库目标路径 | 谁合并 |
|---|---|---|
| `resources/tiles/tile_00.png` ~ `tile_15.png` | `assets/resources/art/tiles/<语义名>.png` (要重命名!) | C |
| `resources/bg/level_1.png` ~ `level_5.png` | `assets/resources/art/bg/levelbg_<theme>.png` (要重命名+压缩) | C |
| `resources/props/hint.png shuffle.png undo.png` | `assets/resources/art/ui/booster_hint.png booster_shuffle.png booster_undo.png` | C(已存在,可考虑替换) |
| `resources/props/hammer.png` | `assets/resources/art/ui/booster_hammer.png` (但需 A 同意加新道具类型) | C 出图 + A 加类型 |
| `resources/trays/tray_1.png` ~ `tray_5.png` | `assets/resources/art/ui/tray_<id>.png`(新增) | C |
| `resources/ui/icon_coin/heart/star/trophy/flag.png` | `assets/resources/art/ui/icon_*.png` | C |
| `resources/ui/deco_medal/rainbow/ribbon.png` | `assets/resources/art/ui/deco_*.png` | C |
| `resources/audio/bgm_game.wav` | `assets/resources/audio/bgm/bgm_game.wav` (已有同名,需对比) | **D** |
| `resources/audio/sfx_*.wav` (12 段) | `assets/resources/audio/sfx/<分类>.wav` | **D** |
| `_disabled_spine/spine/*.png` | `assets/resources/art/spine/*`(新增子目录) | C |

### 1.3 代码归属映射表

`TileTripGameReal.ts` 这 1233 行涉及 7 块功能,**只有 2 块属于你**:

| 功能块 | 大致行段 | 正式仓库目标 | 谁负责 |
|---|---|---|---|
| 关卡配置 `LEVELS[]` | 17~26 | `resources/config/levels/level-00X.json` | **D** |
| 资源加载 `loadAllResources` | 76~130 | 已存在: `data/repositories/ConfigRepository.ts` `LevelRepository.ts` + `ui/common/UiFactory.loadSpriteFrameFromResources` | A(加载基建) |
| 棋盘构建 `spawnTiles` (洗牌/网格/入场) | 245~275 | `game/board/BoardManager.ts` | **B** |
| 槽位逻辑 `flyToSlot doMatch` | 314~382 | `game/slot/SlotManager.ts` | **B** |
| 道具逻辑 (undo/hint/shuffle/hammer) | 散在多处 | `game/booster/*Booster.ts` | **B**(hammer 还需先找 A 加类型) |
| 胜负流转 `onGameOver onWin` | 412~438 | `game/flow/LevelFlowController.ts` `GameSession.ts` | **A** |
| **HUD/Score/Combo Label/胜负面板/按钮** | `buildUI` 134~200 + 各类 Label 创建 | `ui/hud/HudView.ts` `ui/result/ResultView.ts` `ui/common/UiFactory.ts` | **C(你)** ✅ |
| **入场动画 / 贝塞尔飞行 / Combo 弹跳 / Spine 庆祝 / 抖屏** | 散在多处 | 视情况落到 `ui/` 或留在 `game/`(由 A 决定边界) | **C(你)** ✅(算法部分),**B**(命中触发部分) |

---

## 2. 你作为 C,**立即可以独立做**的 5 步

> 这 5 步只动 C 的白名单(`assets/resources/art/` `assets/prefabs/ui/` `assets/prefabs/popup/` `assets/scripts/ui/`),不需要任何人配合,可以**今天就开 PR**。

### Step 1 · 开 C 的功能分支

```bash
cd /Users/ivan/Documents/GitHub/tile-explorer-cocos
git checkout main
git pull --rebase origin main
git checkout -b feat/visual-polish-motion
```

### Step 2 · 整理素材到 `art/` 下,按命名规范放好

**必须做的重命名**(避免和现有 8 个 type id 冲突,同时保留语义):

| 原 demo 文件 | 重命名为 | 说明 |
|---|---|---|
| `tile_00.png` | 由你决定语义名,例 `peach.png` `pineapple.png` | 必须**先和 D 对齐**新增到 `tile-types.json` 后再 commit;否则 ID 没意义 |
| `level_1.png` ~ `level_5.png` | `levelbg_france.png` `levelbg_argentina.png` `levelbg_sweden.png` `levelbg_china_ny.png` `levelbg_christmas.png` | 长边压到 ≤ 1920,体积 < 1MB(目前 5 张共 8.9MB,**必须压**) |
| `tray_1 ~ 5.png` | `tray_1.png` ~ `tray_5.png`(直接放 `art/ui/`) | 主仓库目前没有 tray,你这是新增 |
| `props/*.png` | `art/ui/booster_<type>.png` | hammer 暂不要合,见 §3 |
| `ui/icon_*.png deco_*.png` | 保持名,放 `art/ui/` | 直接合 |

```bash
# 示意操作(先在 Cocos 编辑器里 import,生成 .meta,再用命令检视)
git add assets/resources/art/bg/levelbg_*.png  assets/resources/art/bg/levelbg_*.png.meta
git add assets/resources/art/tiles/*.png       assets/resources/art/tiles/*.png.meta
git add assets/resources/art/ui/tray_*.png     assets/resources/art/ui/tray_*.png.meta
git add assets/resources/art/ui/icon_*.png     assets/resources/art/ui/icon_*.png.meta
git add assets/resources/art/ui/deco_*.png     assets/resources/art/ui/deco_*.png.meta
```

> ⚠️ **每张 PNG 必须连同 `.png.meta` 一起 add**。详见 `docs/REPO_GUIDE.md` §4.2。

### Step 3 · 把 demo 的 UI 代码拆到 C 的目录

你 demo 里 `buildUI()` 那一坨,要拆成下面 4 个组件(主仓库已经有空壳,你**只补内部实现**):

| 主仓库已有的空壳 | 你 demo 对应代码 | 重构要点 |
|---|---|---|
| `ui/hud/HudView.ts` | 顶部分数/关卡/Combo Label + 底部 4 道具按钮 | 把 demo 里的 `scoreLabel levelLabel comboLabel remainLabel` + 4 个 booster 按钮**搬过去**,保持现有 `bind()` `updateSnapshot()` 接口签名不变 |
| `ui/result/ResultView.ts` | `gameOverPanel goTitle goScore reviveBtn nextBtn restartBtn` | 升级现有的"简单矩形",做成 demo 那种带 Spine 庆祝 + 喇叭飞入 |
| `ui/home/HomeView.ts`(目前空) | demo 没有,你可以新增主页 | 出 prefab + 一个开始按钮 |
| `ui/level-select/LevelSelectView.ts`(目前空) | demo 也没有,但你 demo 有 5 关,正好出关卡选择 | 显示 5 关图标 + 锁/星 |
| `ui/common/UiFactory.ts`(已有 13 个工具) | demo 自己写的画矩形/圆/按钮 | 用现有的 `drawRect drawCircle createButton createRoundButton`,不要重复造 |

### Step 4 · 把动效搬到合适的位置

demo 里这些**纯视觉动效**直接放 `ui/` 即可:

| 动效 | demo 里位置 | 主仓库放哪 |
|---|---|---|
| 24 块入场 backOut 弹出 | `spawnTiles` 末段 | 和 `BoardManager` 一起,这是 **B 的事**,你只在 PR 里**附 demo 代码截图给 B 参考** |
| 点击缩放 1.15 回弹 | tween 链 | 已在 `TileActor.playPickFeedback`,你可以**调参数**(找 A 同意后改 `core/Constants.ts:animationFast/Normal/Slow`) |
| 二次贝塞尔飞行 | `flyToSlot` 314~340 | **B 触发**,你做**视觉曲线参数**(给到 B 一个 controlPoint 参数表) |
| Combo Label 弹跳 | `comboLabel` 那段 | 放到 `ui/hud/HudView.ts` 的内部方法 ✅ |
| 三连爆破 1.4× → 0 | `playBreakAnim` 384~396 | 放到 `ui/common/UiFactory.ts` 加一个工具函数 `playBurstAnim(node)` ✅ |
| Spine 庆祝飘带 | `onWin` | 放到 `ui/result/ResultView.ts` ✅ |
| 失败抖屏 ±40px | `onGameOver` | 放到 `ui/result/ResultView.ts` 或 `ui/common/UiFactory.shakeNode()` ✅ |

### Step 5 · 落 prefab(C 的核心交付物之一)

主仓库目前 `assets/prefabs/{tile,ui,popup}/` 都是空的。你这次**有机会一次性把视觉资产 prefab 化**:

| 要落的 prefab | 路径 | 内含 |
|---|---|---|
| HUD 容器 | `assets/prefabs/ui/HudPrefab.prefab` | 顶部 bar + 底部道具栏整套 |
| 道具按钮 | `assets/prefabs/ui/BoosterButton.prefab` | 1 个圆形按钮 + Sprite 图标 + 红色角标 |
| 槽位托盘 | `assets/prefabs/ui/TrayPrefab.prefab` | 你 demo 里的 7 槽托盘 |
| 胜负面板 | `assets/prefabs/popup/ResultPanel.prefab` | 标题 + 副标题 + 2 个按钮 |
| Tile 牌面 | `assets/prefabs/tile/TilePrefab.prefab` | **这是 B 的白名单**,你只**提供视觉参数**,B 来落 prefab |

**提交**:

```bash
git add assets/scripts/ui/
git add assets/prefabs/ui/ assets/prefabs/popup/
git add assets/resources/art/
git status --short      # 自检, 不应该出现 game/ scenes/ settings/ resources/audio/ resources/config/ 任何文件
git commit -m "feat(ui): import demo UI assets, refactor HUD/Result, add prefabs"
git push -u origin feat/visual-polish-motion
```

---

## 3. 你**不能动但要发起请求**的 4 件事

下面 4 件事,你得**写需求 + 发给对应角色**,不能自己改:

### 3.1 给 A: 加 `hammer` 道具类型

> 你 demo 里有锤子道具,但主仓库 `Types.ts:BoosterType = 'hint' | 'shuffle' | 'undo'` 只有 3 个。你提交锤子图标(`booster_hammer.png`)前,**先发这条消息给 A**:

```
@A 申请扩展 BoosterType
- 需求: demo 里有第 4 个道具 hammer (单击移除一张牌)
- 影响范围:
  - core/Types.ts: BoosterType 联合类型加 'hammer'
  - data/models/BoosterModel.ts: 不变
  - resources/config/game/boosters.json (D): 加一行 { id:"hammer", initialCount:1, ... }
  - ui/hud/HudView.ts (我): BOOSTER_ICON_PATHS 加 'hammer': 'art/ui/booster_hammer'
  - game/booster/HammerBooster.ts (B): 新增, use() 移除指定牌
  - game/flow/LevelFlowController.useBooster: 加 hammer 分支
- 我能出: 图标 booster_hammer.png + HUD 第 5 个按钮
- 等你拍板要不要进 MVP-1
```

### 3.2 给 D: 关卡 JSON + 音频

> 你 demo 的 `LEVELS[]` 数组要拆 5 份 JSON 给 D。你**不要自己写**,只给 D 一份"参数表":

```
@D 5 关参数提案 (来自 demo)
| level | name      | bgKey                | kindCount | tilesPerKind | 总块数 |
|-------|-----------|----------------------|-----------|--------------|--------|
| 1     | France    | levelbg_france       | 6         | 3            | 18     |
| 2     | Argentina | levelbg_argentina    | 8         | 3            | 24     |
| 3     | Sweden    | levelbg_sweden       | 8         | 6            | 48     |
| 4     | China NY  | levelbg_china_ny     | 10        | 6            | 60     |
| 5     | Christmas | levelbg_christmas    | 12        | 6            | 72     |

请按 docs/LEVEL_JSON_SCHEMA.md 出 level-001 ~ 005.json
注意: 当前 BoardManager.getTilePosition 是硬编码的 24 个坐标,
请先等 A 把它算法化(技术债 #1)再批量出 J SON,不然 60/72 块没法显示。

另外,demo 里有这些音频要请你归类放好:
audio/bgm_game.wav  -> resources/audio/bgm/ (主仓库已有同名, 请你比对取最新)
audio/sfx_tile_click.wav      -> sfx/tile_click.wav (覆盖)
audio/sfx_tile_break.wav      -> sfx/match.wav (语义对齐)
audio/sfx_combo_1~4.wav       -> 新增 (需 A 改 AudioFeedback.FeedbackSound 加 'combo')
audio/sfx_drop.wav            -> 新增 (落槽)
audio/sfx_lucky/perfect/surprise/boom/tile_allclear.wav -> 新增彩蛋音效
共需 D + A 协作: D 放文件, A 改 AudioFeedback.SOUND_PATHS
```

### 3.3 给 B: 玩法实现需求

> 你 demo 里写好的玩法逻辑(洗牌/三消/槽位/贝塞尔飞行),把代码段截出来发给 B 参考,**不要自己提交**:

```
@B demo 里玩法关键代码段供参考
- 洗牌算法: TileTripGameReal.ts L245~275
- 槽位三消: L354~382
- 贝塞尔飞行: L314~340 (二次贝塞尔 + 180° 旋转 + 上抛弧线)
- Undo 历史栈: L? (clickHistory 字段)
我作为 C 关心: 飞行的视觉曲线参数(我提供 controlPoint Y 值偏移建议: +200~300)
其他玩法细节(命中精度/遮挡刷新时机)由你定。
```

### 3.4 给 A: 加载基建调整

```
@A demo 揭露的几个基建优化点
1. 现在 LevelFlowController.loadBackgroundSprite() 写死 'levelbg_france_49_v2',
   建议加到 LevelModel.bgKey 字段, 由 level JSON 决定背景图
2. tile-types.json 当前 8 个, demo 用 16 个, 是否扩到 12~16?(需要 D 同步)
3. AudioFeedback.FeedbackSound 联合类型当前 7 个, demo 用了 12 个, 需要扩
4. BoosterType 见 §3.1 加 hammer
```

---

## 4. 拒绝清单(你不要做的事)

| 操作 | 为什么不要做 |
|---|---|
| ❌ 把整个 `NewProject` zip 给 A 让他覆盖 | 违反 README §Rules 第 4 条;你 demo 1233 行代码绝大部分不属于 C |
| ❌ 在 `feat/visual-polish-motion` 分支里改 `assets/scripts/game/`、`scripts/core/`、`scripts/data/` | 出白名单,A 会拒合 |
| ❌ 直接覆盖 `Main.scene` | A 唯一可改 |
| ❌ 自己加 `hammer` 到 `BoosterType` 后再提交图标 | 出白名单,先走 §3.1 |
| ❌ 把 demo 的 17MB 音频整批塞进 `resources/audio/` | 音频是 D 的目录,且 17MB 必须先压缩 |
| ❌ 整段把 `TileTripGameReal.ts` 1233 行搬到 `ui/hud/HudView.ts` | 单文件不是 C 的边界,玩法和 UI 必须分开 |
| ❌ 不带 `.meta` 提交 PNG | scene 里引用会全失效 |
| ❌ 在一个 PR 里同时提 `art/` `audio/` `config/` | 一个 PR 只动一个角色的白名单,便于 A 快速合 |

---

## 5. 推荐推进时序(2 周节奏)

```
Day 1  ─ 你 (C):
         ├─ 开 feat/visual-polish-motion 分支
         ├─ 把 art/{bg,tiles,ui} 素材命名+压缩+导入 Cocos+加 .meta
         └─ 在 PR 里发 §3 那 4 段需求,@A @B @D

Day 2  ─ A 拍板:
         ├─ 答复是否扩 BoosterType / TileType / 音频枚举
         └─ A 排期算法化 BoardManager.getTilePosition (技术债 #1)

Day 3-5 ─ 并行:
         ├─ 你 (C): 重构 HudView/ResultView, 落 4 个 prefab
         ├─ D: 出 level-001~005.json + 音频归类
         └─ B: 落实命中/遮挡/三消/贝塞尔(参考你的 demo)

Day 6  ─ A 集成验证, 跑 QA_CHECKLIST, 合 main

Day 7+ ─ 二轮迭代: 你做 Spine 庆祝、抖屏、Combo Label
```

---

## 6. 给你 C 的最终交付检查表

提 PR 前自查这张表,所有项必须 ✅:

```
[ ] git status 显示的改动只在 4 个目录:
    assets/resources/art/  ·  assets/scripts/ui/  ·  assets/prefabs/ui/  ·  assets/prefabs/popup/
[ ] 每张 PNG 都连带 .png.meta 提交
[ ] 5 张背景图体积都 < 1MB (单张, 未压则用 tinypng)
[ ] HudView.ts 的 bind() / updateSnapshot() 接口签名没改, A 之前的 LevelFlowController 仍能调用
[ ] UI 代码里没有任何 import '../../game/board/...' 或 '../../game/slot/...' (只走 LevelFlowController API)
[ ] UiFactory.ts 没有重复造轮子, 复用现有 13 个工具
[ ] 在 Cocos 里预览 Main.scene 仍能完整跑完关卡 1
[ ] docs/test/QA_CHECKLIST.md 12 项必测全过
```

按 `docs/REPO_GUIDE.md §4.3` 的格式发 A 后,等合并即可。

---

_本文件由 A 维护(Ivan 自己)。后续 C 角色任何同事接手 demo 迁移,都从这份开始读。_
