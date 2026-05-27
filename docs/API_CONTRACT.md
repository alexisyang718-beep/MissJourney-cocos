# API Contract (v2)

## High-level Flow

```text
UI -> LevelFlowController -> Board/Slot/Booster -> GameSession -> UI Snapshot
                          \-> ChapterRepository / ProgressRepository
```

## UI Contract (C)

C only talks to `LevelFlowController`:

- `startLevel(levelId)`
- `restartLevel()`
- `selectTile(tileId)`
- `useBooster(type)`
- `backToHome()`
- `getSnapshot()` → `GameSnapshot`（v2 新增 `chapterId`、`maxClearedLevelId`）

C must not call `BoardManager` or `SlotManager` directly.

### v2 新增事件（C 可监听 `director.on(...)`）

| 事件 key | payload | 用途 |
|---|---|---|
| `EventKeys.LevelLoaded` | `levelId: number` | 关卡加载完成，可刷新 HUD |
| `EventKeys.LevelWin` | `levelId: number` | 关卡胜利 |
| `EventKeys.LevelLose` | `levelId: number` | 关卡失败 |
| `EventKeys.ChapterTransitionStart` | `ChapterTransitionContext` | 章节切换开始，C 可展示章节介绍页 |
| `EventKeys.ChapterTransitionEnd` | `ChapterTransitionContext` | 章节切换结束 |
| `EventKeys.ChapterUnlocked` | `chapterId: string` | 章节解锁 |
| `EventKeys.ProgressUpdated` | - | 玩家进度变更（预留） |

> 注：MVP 阶段 `ChapterTransitionStart` 后立即派发 `ChapterTransitionEnd` 并自动进入下一章第一关。
> C 接入介绍页 UI 后，可改为：监听 Start → 显示介绍 → 用户点继续 → 由控制器派发 End。

## Game Logic Contract (B)

B uses models from `data/models`:

- `LevelModel`（v2 新增 `chapterId / goal / stackProfile / boosters`）
- `TileConfig`（v2 新增可选 `x / y` 半格绝对坐标）
- `TileRuntimeModel`
- `BoosterConfig`

B must not define duplicate level/tile/booster schemas.

### v2 BoardManager 行为

- `setup(level, tileTypes, onPick)`：
  - 优先用 `tile.x / tile.y` 作为绝对坐标
  - 缺省时按 `tile.row / tile.col` + `level.rows / cols` 自动布局到棋盘中心
  - 旧 `level-001.json` 的硬编码手摆 fallback 仍然保留

### v2 CoverSystem 行为

- `setThreshold(value: 0~1)`：调整遮挡判定阈值，默认 `0.3`
- `isClickable(tiles, tileId): boolean`：查询当前可点状态

## Config Contract (D)

D writes JSON files matching:

- `docs/LEVEL_JSON_SCHEMA.md` → `assets/resources/config/levels/level-NNN.json`
- `docs/CHAPTER_JSON_SCHEMA.md` → `assets/resources/config/game/chapters.json`
- `assets/resources/config/game/tile-types.json` 中追加新题材时，需带 icon 资源

D **不需要**改任何 ts 代码。新增章节/关卡仅通过 JSON 完成。

## Progress / Persistence (A)

`ProgressRepository`（`data/repositories/ProgressRepository.ts`）：

- `load() / save()`：localStorage 单 key JSON
- `markLevelCleared(levelId, stats?)`：标记关卡通关
- `unlockChapter(chapterId)`：解锁章节
- `getBoosters() / setBoosters(inv) / addBooster(type, delta)`：道具次数跨关继承
- `reset()`：调试 / QA 用

存档 key：`tile-explorer:progress:v1`。
