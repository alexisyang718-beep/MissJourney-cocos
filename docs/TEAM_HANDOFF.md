# Tile Explorer Cocos 团队协作手册

> **当前版本**：v1.4（已发版） · 在研版本：v1.5
> **当前主分支**：`main` HEAD = `df1b77c`
> **引擎**：Cocos Creator 3.8.8
> **线上地址**：https://allen615898416-droid.github.io/tile-explorer-pages/
> **任务总览**：见 `TASK_BOARD.md`
> **遮挡规则**：见 `COVER_RULES.md`（D 写规则、B 实现）

## 0. 当前项目是什么

仓库：`https://github.com/allen615898416-droid/tile-explorer-cocos`

当前 `main` 是一关高保真 MVP 打样，不是最终产品。它的作用是给团队一个统一基线：

- 竖屏基准：`1080 x 1920`
- 主场景：`assets/scenes/Main.scene`
- 入口脚本：`assets/scripts/game/flow/LevelFlowController.ts`
- 当前只做 `level-001.json`
- 玩法闭环：点击牌 -> 顶部托盘 -> 三张同类消除 -> 清空胜利 / 托盘满失败
- 已接入基础音效与基础动效
- 当前拆包素材只用于内部原型，上线前必须替换原创资产

## 1. 新成员第一次接入

```bash
git clone https://github.com/allen615898416-droid/tile-explorer-cocos.git
cd tile-explorer-cocos
git checkout main
git pull --rebase origin main
git checkout -b feat/your-task-name
```

打开方式：

1. 安装并使用 Cocos Creator `3.8.8`。
2. 在 Cocos Dashboard / Hub 里添加项目根目录 `tile-explorer-cocos`。
3. 打开 `assets/scenes/Main.scene`。
4. 点击 Preview / Browser 预览。
5. 确认关卡 1 可点击、可三消、遮挡正常后再开始改代码。

注意：不要用微信 zip 覆盖工程；导入资源必须连同 `.meta` 一起提交；不要提交 `library/`、`temp/`、`build/`、`profiles/`、`node_modules/`。

## 2. 四人角色定位

| 角色 | 定位 | 最终负责什么 |
|---|---|---|
| A | 主框架 / 集成 / 主程 | 主流程、模块接口、场景集成、每日 main 稳定、合并代码 |
| B | 核心玩法 / 玩法主程 | 棋盘、遮挡、托盘、三消、道具逻辑、关卡运行规则 |
| C | UI / 视觉 / 动效 | HUD、托盘、卡牌表现、底部道具、结算页、点击/飞入/消除动效 |
| D | 关卡 / 配置 / 音频 / QA | 关卡设计、JSON 配置、音频清单、测试清单、每日回归 |

一句话：

```text
A 搭框架和集成，B 做玩法规则，C 做表现手感，D 做内容和验收。
```

## 3. 当前 A 已完成的打样基线

| 模块 | 当前状态 |
|---|---|
| 工程 | Cocos 工程、GitHub 仓库、MCP 插件已配置 |
| 主场景 | `Main.scene` 已存在，默认打开 |
| 主流程 | `LevelFlowController` 串起关卡加载、棋盘、托盘、道具、胜负 |
| 玩法 | 一关可玩，支持点击、入槽、三消、胜利、失败 |
| 视觉 | 已接入拆包背景、Tile 图标、道具图标作为临时高保真素材 |
| 动效 | Tile 点击缩放/消失、托盘入槽弹出、结算弹窗弹出 |
| 音频 | BGM、点击、消除、Hint、Shuffle、Undo、胜利、失败基础音效 |
| 文档 | 初版分工文档、规则文档、JSON schema |

## 4. 当前已知限制

1. 遮挡规则是 MVP 版：按实际 2D 位置、`layer`、同层渲染顺序和牌面重叠判断，上线前需要 B 精修为正式碰撞方案。
2. 动效是基础打样：没有飞入曲线、粒子、Spine、消除爆点。
3. 音频是基础触发：已接 BGM 和关键 SFX，但还没有音量混音、随机变体、音频设置页。
4. 只有一关：`level-001.json`。
5. UI 还不是最终 Prefab 化，大量内容仍由代码动态生成。
6. 广告、IAP、RemoteConfig、登录、存档全部暂不做。
7. 当前拆包素材只用于内部原型，上线前必须全部替换原创资源。

## 5. 第一阶段目标：一关高保真可玩 Demo

第一阶段只追一个目标：

```text
打开 Main.scene -> 预览 -> 关卡 1 能完整玩完，并且看起来像原版方向。
```

验收标准：

| 项 | 标准 |
|---|---|
| 打开工程 | Cocos 无红色编译错误 |
| 进入关卡 | 预览后显示关卡 1、顶部托盘、棋盘、底部道具 |
| 点击 | 可点击裸露牌，不允许点哪里都是同一张牌 |
| 遮挡 | 被上层覆盖的牌不可点击，移除上层后刷新状态 |
| 托盘 | 牌进入托盘，满 7 格失败 |
| 三消 | 同类 3 张自动消除 |
| 胜利 | 全部牌清空后出现胜利反馈 |
| 失败 | 托盘满后出现失败反馈 |
| 动效 | 点击/入槽/消除/结算至少有基础反馈 |
| 音效 | 点击/消除/道具/胜负至少有基础音效 |

## 6. A：主框架 / 集成 TODO

分支：`chore/framework-events`

A 接下来不要继续包办所有功能，重点是把框架稳住。

### A-1 主流程拆清楚

目标文件：

```text
assets/scripts/game/flow/LevelFlowController.ts
assets/scripts/game/flow/GameSession.ts
```

TODO：

1. 把当前临时流程整理成清晰状态机：
   ```text
   Home -> LevelSelect -> Game -> Result
   ```
2. 固定事件：
   ```text
   TilePicked
   SlotChanged
   MatchResolved
   BoosterUsed
   LevelWin
   LevelLose
   ```
3. 让 B/C/D 只通过接口协作，不直接互相改内部文件。
4. 合并 B/C/D 分支前必须本地预览。

### A-2 场景集成

A 独占维护：

```text
assets/scenes/Main.scene
settings/
```

其他人默认不直接改 `Main.scene`。如果必须改，先和 A 对齐。

## 7. B：核心玩法 / 玩法主程 TODO

分支：`feat/core-gameplay-rules`

负责目录：

```text
assets/scripts/game/board/
assets/scripts/game/slot/
assets/scripts/game/booster/
```

### B-1 点击命中

1. 固化 Tile 点击命中。
2. 禁止出现：
   ```text
   点哪里都是同一张牌
   点裸露牌没反应
   点被遮挡牌也能进托盘
   ```
3. 当前 DOM 兜底点击只是 MVP 方案，B 需要替换成更稳定的 Cocos 内部命中方案。

### B-2 遮挡规则

1. 完善 `CoverSystem.ts`。
2. 判定维度：
   - `layer`
   - 实际 2D 位置重叠
   - 牌面碰撞框
   - selected / removed 状态
3. 每次入槽、撤回、消除、洗牌后都要刷新遮挡。

### B-3 托盘 / 三消

1. 托盘内同类牌自动聚拢排序。
2. 三张同类自动消除。
3. 托盘 7 格满时失败。
4. Undo 只撤回最后一张未消除牌。

### B-4 道具逻辑

1. Hint：高亮最优可点击牌。
2. Shuffle：只洗未移除、未入槽的牌。
3. Undo：恢复原位置和遮挡状态。

## 8. C：UI / 视觉 / 动效 TODO

分支：`feat/visual-polish-motion`

负责目录：

```text
assets/scripts/ui/
assets/prefabs/ui/
assets/prefabs/popup/
assets/resources/art/
```

### C-1 UI 高保真

1. 顶部托盘继续贴近原版：边框、内阴影、空槽深度。
2. Tile 牌面继续贴近原版：厚度、投影、圆角、描边、图标大小。
3. 底部道具按钮：灰色圆盘、锁、角标、禁用态。
4. 结算页：胜利/失败基础弹窗。
5. 去掉所有工程化文案，只保留玩家可见 UI。

### C-2 动效基线升级

当前 A 已经打样：

- Tile 点击缩放
- 托盘入槽弹出
- 胜负弹窗弹出

C 继续升级：

1. Tile 飞入托盘曲线。
2. 三消缩小 + 淡出 + 爆点。
3. 道具按钮按压反馈。
4. Hint 高亮动画。
5. Shuffle 重排动画。
6. 胜利庆祝动画。

## 9. D：关卡 / 配置 / 音频 / QA TODO

分支：`feat/levels-audio-qa`

负责目录：

```text
assets/resources/config/
assets/resources/audio/
docs/test/
assets/scripts/tools/
```

### D-1 关卡设计

1. 基于 `level-001.json` 扩展：
   ```text
   level-002.json ~ level-010.json
   ```
2. 每关牌数必须是 3 的倍数。
3. 每个 `type` 必须在 `tile-types.json` 中存在。
4. 每关要有基础难度差异：
   - 牌数
   - 堆叠层数
   - 遮挡复杂度
   - 可用道具

### D-2 音频整理

当前 A 已接基础音效：

```text
audio/bgm/bgm_game
audio/sfx/tile_click
audio/sfx/match
audio/sfx/hint
audio/sfx/shuffle
audio/sfx/undo
audio/sfx/win
audio/sfx/fail
```

D 继续做：

1. 从拆包音频中整理候选表。
2. 标记用途：点击、消除、胜利、失败、道具、弹窗。
3. 建议后续音量和随机变体。
4. 上线前替换原创音频。

### D-3 QA 回归

每天检查 `main`：

1. Cocos 能打开。
2. `Main.scene` 能预览。
3. 第一关能点击。
4. 三张同类能消除。
5. 遮挡牌不能点击。
6. 能胜利/失败。
7. 无红色 Console error。

测试记录放：

```text
docs/test/QA_CHECKLIST.md
```

## 10. 文件边界

| 类型 | 负责人 | 文件/目录 |
|---|---|---|
| 主场景 | A | `assets/scenes/Main.scene` |
| 主流程 | A | `assets/scripts/game/flow/` |
| 公共模型 | A | `assets/scripts/core/`、`data/models/` |
| 棋盘/托盘/道具逻辑 | B | `assets/scripts/game/board/`、`slot/`、`booster/` |
| UI / 动效 | C | `assets/scripts/ui/`、`assets/prefabs/ui/` |
| 关卡 / 音频 / 测试 | D | `assets/resources/config/`、`assets/resources/audio/`、`docs/test/` |

## 11. Git 规则

1. 不允许直接 push `main`，`main` 只由 A 合并和发布。
2. 每个分支只做一个任务。
3. 开工前先同步：
   ```bash
   git checkout main
   git pull --rebase origin main
   git checkout -b feat/your-task-name
   ```
4. 做完提交并推自己的分支：
   ```bash
   git add .
   git commit -m "feat: describe your change"
   git push -u origin feat/your-task-name
   ```
5. 把分支名、修改范围、预览结论发给 A。
6. A 本地预览确认后合并。
7. 禁止微信传 zip 覆盖工程。

## 12. 第一轮分支

```bash
# B
feat/core-gameplay-rules

# C
feat/visual-polish-motion

# D
feat/levels-audio-qa
```

A 合并顺序建议：

```text
B 玩法稳定 -> C 表现升级 -> D 关卡扩展 -> A 集成验证
```

## 13. 给成员 AI 的文件边界

每个成员在让 AI 改代码前，先把 `docs/TEAM_RULES.md` 发给 AI，并明确自己的角色。

AI 必须遵守：

```text
只改当前角色白名单内的文件。
如果需要改白名单外文件，先停下，让成员找 A 确认。
不要顺手重构、不要全局格式化、不要改 main、不要 zip 覆盖工程。
```

### 白名单速查

| 角色 | 只能改什么 | 不要改什么 |
|---|---|---|
| A | `README.md`、`package.json`、`tsconfig.json`、`assets/scenes/Main.scene`、`settings/`、`assets/scripts/core/`、`assets/scripts/data/`、`assets/scripts/game/flow/`、`docs/` | 无，A 负责集成和合并 |
| B | `assets/scripts/game/board/`、`assets/scripts/game/slot/`、`assets/scripts/game/booster/`、`assets/prefabs/tile/` | `Main.scene`、`settings/`、`core/`、`data/`、`flow/`、`ui/`、`resources/`、团队规则文档 |
| C | `assets/scripts/ui/`、`assets/prefabs/ui/`、`assets/prefabs/popup/`、`assets/resources/art/` | `Main.scene`、`settings/`、`core/`、`data/`、`game/`、`resources/config/`、`resources/audio/`、团队规则文档 |
| D | `assets/resources/config/`、`assets/resources/audio/`、`assets/scripts/tools/`、`docs/test/` | `Main.scene`、`settings/`、`core/`、`data/models/`、`game/`、`ui/`、`resources/art/`、团队规则文档 |

提交给 A 前，成员必须发：

```text
角色：B/C/D
分支：feat/xxx
改动文件：
预览结果：Pass / Fail
是否触碰非白名单文件：是 / 否
```
