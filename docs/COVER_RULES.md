# 砖块叠放 / 遮挡规则（业务规则）

> **文档归属**：D（关卡设计）
> **实现归属**：B（CoverSystem / BoardManager）
> **目的**：让 D 设计关卡时和 B 写引擎时**说同一种话**。
> **生效版本**：v1.5+

---

## 0. 一句话规则

> 上层 tile 物理上压在下层 tile 之上时，下层不可点击；上层被消除后下层立即可点。

---

## 1. 坐标与 Layer 概念

```
Layer 0 = 底层（最先摆）
Layer 1 = 上一层（向右下错半格）
Layer 2 = 再上一层
...
```

**Layer 错位规则**（B 在 BoardManager 实现）：
- 每升一层，X 方向偏移 `+stagger`，Y 方向偏移 `+stagger`
- 默认 `stagger = tileSize / 2`（半格错位）
- → Layer 1 的 (row=0, col=0) 视觉上压在 Layer 0 的 (row=0, col=0) 的右下角 1/4

---

## 2. 遮挡判定（B 实现，D 不用懂数学）

**B 当前算法**：
1. 上下层 tile 的视觉矩形求交集
2. 交集面积 / 下层 tile 面积 > 阈值 → 下层 unclickable
3. 阈值默认 **30%**（在 CoverSystem.ts 配置）
4. 同 layer 之间**不互相遮挡**（v1.4 修复）

D 不用关心算法，只用知道：**布完关卡跑一遍，预期可点的真可点、预期被压的真被压。**

---

## 3. D 设计关卡的 5 条铁律

### 铁律 1：layer 0 必须可玩通关

不能出现"layer 0 满铺，但 layer 1 永远压死所有 layer 0"的情况。
→ Layer 1 至少要给 layer 0 留**可消除路径**。

### 铁律 2：连续两层禁止 100% 完全遮挡

**不能**：layer 1 把 layer 0 全压死，玩家必须先消 layer 1 才能动 layer 0。
**可以**：layer 1 压住 layer 0 的一部分（如四角之一），其他位置仍可点。

### 铁律 3：上层只占下层的 1/4 角（视觉建议）

stagger = tileSize/2 时，上层 tile 自然落在下层 tile 的某一角（4 角之一）。
→ 设计时**心算**：上层 (r, c) 压住下层 (r, c) 的右下 1/4。
→ 想压左上 1/4？现在不支持（B 暂未提供反向 stagger 配置）。

### 铁律 4：tile 总数必须能被 3 整除

三消游戏，每张 tile 要有 2 个同伴。**总数 ≡ 0 (mod 3)**。
→ 工具：`scripts/validate-level.js`（D 写）或 B 提供运行时检查。

### 铁律 5：轴对称布局优先（v1.5 设计偏好）

左右对称 / 上下对称布局视觉更稳定。
→ 设计工具：`scripts/gen-symmetric.py`（D 已有）

---

## 4. 现在能做什么 / 不能做什么

| 形态 | 是否支持 | 备注 |
|---|---|---|
| Layer 0 ~ N（N ≥ 1） | ✅ | v1.x 实测 layer 0/1/2 |
| 半格右下错位（默认） | ✅ | stagger = tileSize/2 |
| 反向错位（左下/右上/左上） | ❌ | 需要 B 加配置项（D 提需求） |
| 自定义 stagger 大小 | ❌ | 现在固定 tileSize/2 |
| 不规则形状（masked） | ✅ | level json `masked` 数组 |
| 同 layer 同位置叠 2 张 | ❌ | 同 layer 不互相遮挡，会出 bug |
| 浮空 tile（layer ≥ 1 但下方无 layer 0） | ✅ | 视觉上"飞"在空中，特殊设计可用 |

---

## 5. D → B 提需求模板

如果 D 设计关卡时发现某个形态做不出来，按此格式提：

```
【需求标题】比如"关 8 想要左下错位的塔"
【现状】layer 1 永远向右下错位，但我想要向左下
【期望效果】[贴一张 demo 图或 ASCII art]
【优先级】低/中/高
【受影响关卡】L008
```

提到 `docs/COVER_RULES_TODO.md`（D 维护），B 在 sprint 开始时统一评估。

---

## 6. v1.5 计划改动（待确认）

| 提案 | 提出方 | 状态 |
|---|---|---|
| stagger 方向可配置（4 角任选） | D | 待评估 |
| 遮挡阈值可按关配置（默认 30%，硬关 50%） | A | 待评估 |
| 同 layer 错位（错半格）支持 | D | 待评估 |
| 多 layer 隔位策略文档化（layer 1 取偶位 / layer 2 取奇位） | D | v1.4 已实现，待补文档 |

---

## 7. 速查：B 实现位置

| 规则 | 文件 | 函数 |
|---|---|---|
| AABB 重叠判定 | `assets/scripts/game/board/CoverSystem.ts` | `refreshClickable` |
| Layer 错位计算 | `assets/scripts/game/board/BoardManager.ts` | `getTilePosition` |
| Tile size 自适应 | `assets/scripts/game/board/BoardManager.ts` | `computeTileSize` |
| 同层不互遮 | `assets/scripts/game/board/CoverSystem.ts` | `isAbove` 严格 `upper.layer > lower.layer` |
| 安全区注入 | `assets/scripts/game/flow/LevelFlowController.ts` | `setSafeArea` |

D 在 review 关卡布局时如果怀疑算法问题，对照上面文件 + 给 B 提 issue。
