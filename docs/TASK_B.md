# B 任务指南（核心玩法）

> 分支：`feat/gameplay-mvp2`
> 白名单（详见 `TEAM_RULES.md`）：
> - `assets/scripts/game/board/`
> - `assets/scripts/game/slot/`
> - `assets/scripts/game/booster/`
> - `assets/prefabs/tile/`
>
> **不要动**：scene、core、data、flow、ui、resources

---

## B-MVP2 任务列表

### B-1 多层堆叠精确遮挡（升级）

**现状**：CoverSystem 已实现 30% 阈值 + layer 判定。
**目标**：增加边界 case 处理：

- 牌 A 刚被消除（removed=true）→ 立刻刷新被压住的牌为 clickable
- 牌 A 被 undo 撤回（restoreTile）→ 重新压住下层
- 同层同位置（视觉重叠）的两张牌 → 按 tile 数组顺序后者压前者

**测试用例**（D 协助 QA）：
| 场景 | 预期 |
|---|---|
| 关 3 顶层全消除 | 第 2 层全部变 clickable |
| 第 2 层消除一张后 undo | 第 1 层对应位置变回不可点 |
| 同一坐标两张 tile（layer 同） | 数组靠后的可点，靠前的不可点 |

**文件**：`game/board/CoverSystem.ts` `game/board/BoardManager.ts`

---

### B-2 道具运行逻辑梳理

**当前已有**：hint / shuffle / undo 基础逻辑。

**MVP-2 任务**：
1. 接入 `session.isBoosterUnlocked(type)`，禁止未解锁的道具被调用（A 已暴露接口）。
2. Undo 道具：明确只撤回**最后一张未消除**的牌。如果最后一张已经触发三消，应禁用 undo。
3. Shuffle 道具：仅打乱**未消除且未选中**的牌（已实现）。
4. Hint 道具：优先提示与当前槽内有重复 type 的牌（已实现）。
5. **Hammer 道具（新）**：MVP-2 不实现运行逻辑。当点击时直接走 useBooster 流程消耗一次次数 + 提示"敬请期待"。**只占位**。

**文件**：`game/booster/*.ts`

---

### B-3 Goal 系统接口预留

**目标**：为 MVP-3 的步数限制/限时玩法预留运行接口。

**任务**：
- 在 BoardManager 暴露 `checkLevelGoal(goal: GameGoal, stats: { moves, remainingTiles, elapsedSec }): 'win' | 'lose' | 'continue'`
- MVP-2 只实现 `goal.type === 'clearAll'` 分支（remainingTiles === 0 → win）
- `stepLimit` / `timeLimit` 分支抛出 "not implemented yet"

**理由**：让 A 的 LevelFlowController 通过统一接口判定胜负，避免 if-else 散落。

**文件**：`game/board/BoardManager.ts` 或新建 `game/board/GoalChecker.ts`

---

### B-4 事件派发补全

按 `EVENT_BUS_V2.md` 表格 2.2，确保以下事件**在 B 的代码里**派发：

| Event | 何时派发 | Payload |
|---|---|---|
| `TileSelected` | `collectTile` 成功时 | `TileSelectionResult` |
| `TileMatched` | Slot 触发三消时 | `TileId[]` |
| `SlotChanged` | Slot 内 tile 变化时 | 当前 tileId[] |

> A 已经在 LevelFlowController 派发了 LevelLoaded / LevelWin / LevelLose，B 不要重复派发。

**文件**：`game/board/BoardManager.ts` `game/slot/SlotManager.ts`

---

### B-5 性能优化（可选，时间紧可放 MVP-3）

- 遮挡剔除：被完全覆盖的 tile，TileActor.node.active = false，减少渲染开销
- 阈值变更后只重算受影响的牌（增量更新）

---

## B 的提交清单

```text
角色：B
分支：feat/gameplay-mvp2
改动文件：
  - game/board/CoverSystem.ts
  - game/board/BoardManager.ts
  - game/board/GoalChecker.ts（新）
  - game/booster/HintBooster.ts
  - game/booster/ShuffleBooster.ts
  - game/booster/UndoBooster.ts
  - game/booster/HammerBooster.ts（新，占位）
  - game/slot/SlotManager.ts
预览结果：Pass
是否触碰非白名单文件：否
```

---

## B 验收标准

| 项 | 标准 |
|---|---|
| 多层堆叠的 8 关都能正确遮挡 | 顶层消完后下层 100% 可点 |
| Undo 状态恢复正确 | 撤回后被压住的牌再次变不可点 |
| 道具按锁状态正确响应 | 未解锁的按钮点击无效（控制台有提示） |
| Hammer 占位 | 点击后扣次数 + 显示"敬请期待"，不报错 |
| 无 console error | ✅ |

---

## B 与其他角色的接口

- B **只读** `data/models/*`（LevelModel/TileConfig 等），不修改
- B **不直接调** UI 或 Audio，要触发表现走事件
- B **不读写** ProgressRepository（A 的事）
- B **可以读** session.isBoosterUnlocked（A 在 GameSession 暴露的方法）

---

## B 开发节奏

| Day | 任务 |
|---|---|
| 1 | B-1 完成 + 自测 |
| 2 | B-2 + B-4 |
| 3 | B-3 + B-5 + 提交 |
