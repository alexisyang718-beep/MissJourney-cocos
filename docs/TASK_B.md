# B 任务指南（核心玩法）— v1.5

> 分支：`feat/board-v1.5`
> 角色定位：**引擎工程师**。提供能力，不参与具体造关。
> 白名单（详见 `TEAM_RULES.md`）：
> - `assets/scripts/game/board/`
> - `assets/scripts/game/slot/`
> - `assets/scripts/game/booster/`
> - `assets/prefabs/tile/`
>
> **不要动**：scene、core、data、flow、ui、resources/art、resources/config
>
> **必读**：`COVER_RULES.md`（你是规则的实现方）

---

## v1.5 任务列表

### B-1 遮挡参数化（核心，3 天）

**背景**：D 关卡设计师反馈现在 stagger 永远右下错位、阈值固定 30%，限制设计自由度。

**目标**：
- `level.json` 支持 `stagger: { x: 'right'|'left', y: 'down'|'up' }` 配置（默认 right + down）
- `level.json` 支持 `coverThreshold: number` 配置（默认 0.3）
- `LevelModel.ts` 加字段（让 A 改 schema）

**改动文件**：
- `assets/scripts/game/board/BoardManager.ts`：`getTilePosition` 读 stagger 方向
- `assets/scripts/game/board/CoverSystem.ts`：`refreshClickable` 读阈值
- `assets/scripts/data/models/LevelModel.ts`：**先告诉 A 加字段，B 不能直接改**

**验收**：
- [ ] D 给 1 个关卡 demo 用 left+down 错位，能跑通
- [ ] D 给 1 个关卡 demo 用 50% 高阈值，体验更难

---

### B-2 Shuffle 防死局（1 天）

**背景**：v1.4 shuffle 改成真随机后，可能洗出"剩 3 张但全被互相压死"的死局。

**目标**：
- shuffle 后跑一次"理论可消"判定：剩余 tile 中是否存在至少 1 组 3 张可达
- 不可达 → 重新 shuffle，最多 5 次后还不行 → 触发"无解"事件给 A

**改动文件**：
- `assets/scripts/game/board/BoardManager.ts`：`shuffleRemaining` + 新增 `hasSolvableState()` 私有方法

**验收**：
- [ ] 单元测试或 D 写的极端关卡（剩 3 张三角对压）shuffle 后必能消

---

### B-3 性能优化（1 天）

**背景**：未来章节扩展到 layer 3+，tile 数量到 100+，遮挡刷新可能掉帧。

**目标**：
- `refreshCover` 改增量更新（只刷新被影响的 tile）
- AABB 判定缓存（同一关 layout 不变，只需算一次）

**改动文件**：
- `assets/scripts/game/board/CoverSystem.ts`

**验收**：
- [ ] D 写一关 100+ tile，运行 60fps 不掉帧

---

### B-4 道具增强（按需，1 天）

**背景**：A/D 提需求才做，默认不做。

待 A 评估后再开。

---

## B 给 D 的"能力清单"

D 设计关卡时可以使用的所有引擎能力：

| 能力 | 在 level.json 怎么写 | B 实现位置 |
|---|---|---|
| 自定义 cols/rows/layers | `cols: 5, rows: 5, layers: 2` | BoardManager |
| 不规则形状 | `masked: [[r,c], ...]` | BoardManager |
| 自定义砖底 | `tileBase: "art/tile_base/base_marble"` | TileActor |
| 自定义背景 | `background: "art/bg/levelbg_fuji"` | LevelFlowController |
| **(v1.5 新)** 错位方向 | `stagger: { x: "left", y: "down" }` | BoardManager |
| **(v1.5 新)** 遮挡阈值 | `coverThreshold: 0.5` | CoverSystem |
| 单层满铺 | `layers: 1` 即可 | 自动 |
| 任意 tile 类型 | `tiles: [{ type: "lemon", row, col, layer }]` | TileActor |

---

## B 不做的事

| 事情 | 谁做 |
|---|---|
| 决定关卡布局长什么样 | D |
| 设计章节主题（fuji / bali） | D |
| 调 tile 视觉效果（阴影、底板） | C |
| 写飞入动画 | C |
| 改 LevelFlowController 流程 | A |
| 改 LevelModel schema | A |

---

## 提交前自检

```bash
git status --short
# 检查：是否只动了白名单内文件？
# 检查：.meta 是否成对提交？
# 检查：是否动了 LevelModel.ts？（不应该，让 A 改）
```

每天下班前在分支推一个 WIP commit + 群里同步：
```
[YYYY-MM-DD] [B] done: B-1 stagger 方向已实现 / next: B-2 防死局 / blocked: 等 A 加 schema 字段
```
