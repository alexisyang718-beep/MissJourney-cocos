# C 任务指南（UI / 视觉 / 动效 / 音效）— v1.5

> 分支：`feat/ui-v1.5`
> 角色定位：**视觉手感工程师 + 动效音效**
> 白名单（详见 `TEAM_RULES.md`）：
> - `assets/scripts/ui/`
> - `assets/prefabs/ui/`
> - `assets/prefabs/popup/`
> - `assets/resources/art/`（UI 切图、tile 图标、砖底、装饰元素）
> - `assets/resources/audio/`（**v1.5 新增**：BGM/SFX 由 C 负责）
>
> **不要动**：scene、core、data、game/board、game/slot、game/booster、resources/config

---

## v1.5 任务列表

### C-1 飞入动效合入主线（核心，1 天）⭐

**背景**：同事在 `feat/ui` 分支做了 0.35s 贝塞尔飞入 + ResultView 死亡画面 + TOUCH_END 修复，已经在 `merge/feat-ui-test` 分支测试过。

**目标**：
1. 切到 `merge/feat-ui-test` 分支体验
2. 决定：飞入时长保留 0.35s 还是改 0.25s
3. 决定：是否合入主线
4. 合入后，A 把 `merge/feat-ui-test` merge 回 main

**注意**：
- 飞入动画在 `TileActor.ts.playFlyToSlot` + `BoardManager.ts.playFlyToSlot`，**这两个文件本属 B 白名单，但飞入是视觉效果，作为特例 C 可改**（已在 v1.4 merge 中处理）。
- 后续动效继续放 `assets/scripts/ui/animation/` 单独目录。

**改动文件**：
- 主线 merge 操作由 A 执行
- C 只负责验收：开 5 关玩一遍，飞入流畅、点击灵敏、死亡画面 OK

---

### C-2 章节切换页（2 天）

**背景**：v1.5 要支持 fuji + bali + paris 多章节。当前关卡列表是单关箭头点选，无章节概念。

**目标**：参考 `video-frames/frame_007.png` 等截图，做一个：
```
┌──────────────────────────┐
│   富士山章节              │
│   [█████░░░░] 5/10        │
│                          │
│   关 1  关 2  关 3  ...    │
│                          │
│   [< 上一章]  [下一章 >]  │
└──────────────────────────┘
```

**改动文件**：
- `assets/scripts/ui/chapter/ChapterSelectView.ts`（新建）
- `assets/prefabs/ui/ChapterSelect.prefab`（新建）
- 美术：`art/ui/chapter_*` 切图（C 自己切或找 D 帮切）

**依赖**：A 提供章节切换事件 `EventBusV2.emit('chapter:select', chapterId)`

---

### C-3 过关 / 失败弹窗美化（1 天）

**背景**：当前 ResultView 同事改过一版（在 `merge/feat-ui-test`），可以基于此再优化。

**目标**：
- 通关：奖杯 + 星级（按完成度算）+ 下一关按钮
- 失败：标题"空间不足" + 7 格预览（哪几个 tile 卡住的）+ 复活按钮（看广告）+ 重开按钮
- 复活按钮：先做占位（点了直接重开），广告 SDK v2.0 再接

**改动文件**：
- `assets/scripts/ui/result/ResultView.ts`
- `assets/resources/art/ui/result_*` 切图

---

### C-4 BGM 按章节切换（半天）

**背景**：v1.5 新增 audio 白名单。

**目标**：
- 每章节配 1 首 BGM（fuji 已有，bali/paris 需 D 找）
- 章节切换时 fade out 旧 BGM，fade in 新 BGM

**改动文件**：
- `assets/scripts/ui/audio/AudioManager.ts`（如果已存在，扩展；否则新建）
- `assets/resources/audio/bgm_fuji.mp3`、`bgm_bali.mp3`、`bgm_paris.mp3`

---

### C-5 HUD 章节标题动态显示（半天）

**目标**：HUD 顶部当前显示 "Level N"，改为 "[章节名] · Level N"。
比如关 1 显示 "富士山 · Level 1"，关 6 显示 "巴厘岛 · Level 1"。

**改动文件**：
- `assets/scripts/ui/hud/HudView.ts`

**依赖**：A 在 LevelFlowController 派发 `level:start` 事件时带 `chapterName`。

---

### C-6 世界地图（M2，可选，3 天）

仅在 C-1~C-5 全部完成、还有时间时再做。

---

## C 给 D 的"动效能力清单"

| 能力 | 怎么用 |
|---|---|
| Tile 飞入槽位（贝塞尔） | 自动触发，无需配 |
| 三消爆点（粒子） | v1.5 计划增加 |
| 章节切换转场（淡入淡出） | C-2 实现后 |
| BGM 按章节 | C-4 实现后，D 在 chapter.json 加 `bgm` 字段 |

---

## C 给 D 的"美术规格"

如果 D 要找外协画 tile 图标：
- 尺寸：256×256 PNG，透明底
- 风格：扁平 + 轻渐变 + 描边
- 命名：`art/tile/<英文小写>.png`（如 `flower_pink.png`）
- 装饰元素（边角小图）：128×128

---

## C 不做的事

| 事情 | 谁做 |
|---|---|
| 改棋盘逻辑 | B |
| 改关卡 JSON 数据 | D |
| 改 LevelFlowController 流程 | A |
| 决定章节内容 | D |
| 性能优化 | A + B |

---

## 提交前自检

```bash
git status --short
# 检查：是否只动了 ui/、art/、audio/？
# 检查：所有图片资源 .meta 已提交？
# 检查：是否动了 game/board？（不应该，让 B 改；除非是动效特例已与 A 确认）
```

每天同步格式：
```
[YYYY-MM-DD] [C] done: C-1 飞入合入完成 / next: C-2 章节切换页 / blocked: 等 A 接口
```
