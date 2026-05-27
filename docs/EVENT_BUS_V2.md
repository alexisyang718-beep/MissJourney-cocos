# 事件总线规范 v2

> 所有跨模块通信走 `cc.director` 全局事件。不允许跨目录直接调用。
> 事件 key 统一定义在 `assets/scripts/core/EventKeys.ts`。

---

## 一、设计原则

1. **单一来源**：每个事件**只能由一个模块派发**，其他模块只读监听。
2. **强类型**：每个事件的 payload 必须有 TypeScript 类型，禁止 any。
3. **生命周期对齐**：监听者在 `onEnable` 注册，在 `onDisable` 注销，避免内存泄漏。
4. **不传 UI 状态**：事件只传"发生了什么"，不传"UI 应该怎么变"。

---

## 二、事件全集（v2 终态）

### 2.1 游戏状态类（由 LevelFlowController/GameSession 派发）

| Event Key | 触发方 | Payload | 监听方 | 用途 |
|---|---|---|---|---|
| `GameStateChanged` | A | `GameState` | C(HUD/Result) | 全局状态切换（Loading→Playing→Win 等） |
| `LevelLoaded` | A | `levelId: number` | C(HUD), B(Board) | 关卡数据加载完成 |
| `LevelWin` | A | `levelId: number` | C(Result, 过关动画), D(QA 钩子) | 关卡通关 |
| `LevelLose` | A | `levelId: number` | C(Result) | 关卡失败 |

### 2.2 玩法类（由 Board/Slot 派发）

| Event Key | 触发方 | Payload | 监听方 | 用途 |
|---|---|---|---|---|
| `TileSelected` | B(Board) | `TileSelectionResult` | C(HUD), 音效 | 牌被点击 |
| `TileMatched` | B(Slot) | `TileId[]` | C(动效), 音效 | 三消触发 |
| `SlotChanged` | B(Slot) | `TileId[]`（当前槽内 id 列表） | C(SlotView) | 收集槽变化 |
| `BoosterUsed` | A(Flow) | `{ type: BoosterType, success: boolean }` | C(动效), 音效 | 道具使用 |

### 2.3 章节/进度类（由 Flow/Progress 派发）

| Event Key | 触发方 | Payload | 监听方 | 用途 |
|---|---|---|---|---|
| `ChapterTransitionStart` | A(Flow) | `ChapterTransitionContext` | **C(章节介绍页)** | 章节切换开始 |
| `ChapterTransitionEnd` | A(Flow) **或** C(用户点继续) | `ChapterTransitionContext` | A(Flow) | 进入下一章 |
| `ChapterUnlocked` | A(Flow) | `chapterId: string` | C(世界地图刷新) | 章节首次解锁 |
| `ProgressUpdated` | A(ProgressRepository) | - | C(世界地图、首页) | 进度数据变更 |

### 2.4 UI 反馈类（由 C 派发）

| Event Key | 触发方 | Payload | 监听方 | 用途 |
|---|---|---|---|---|
| `HudRefresh` | C(任意 UI 想强刷 HUD) | - | C(HudView) | UI 内部刷新信号 |

---

## 三、ChapterTransition 流程（关键）

```text
通关本章末关
   ↓
A 检测到 detectChapterTransition 返回 non-null
   ↓
A 派发 EventKeys.ChapterTransitionStart, payload = { fromChapter, toChapter, triggerLevelId }
   ↓
C 监听到 → 显示章节介绍页 → 等用户点「继续」
   ↓
C 派发 EventKeys.ChapterTransitionEnd, payload = 同上
   ↓
A 监听到 → 关闭介绍页 → startLevel(toChapter.levelRange[0])
```

**MVP-2 第一版**：C 还没接入时，A 在派发 Start 后**立即派发 End**（已实现），保证流程能跑通。C 接入后请：
1. 监听 Start → 显示介绍页（不要 emit End）
2. 用户点继续 → emit End（不要自己调 startLevel）

---

## 四、监听 / 派发代码模版

### 4.1 派发（A 已实现，B/C 仅在自己模块内派发对应事件）

```typescript
import { director } from 'cc';
import { EventKeys } from '../../core/EventKeys';

director.emit(EventKeys.LevelWin, levelId);
```

### 4.2 监听（C 在 onEnable 注册）

```typescript
import { _decorator, Component, director } from 'cc';
import { EventKeys } from '../../core/EventKeys';
import { ChapterTransitionContext } from '../../data/models/ChapterModel';

@_decorator.ccclass('ChapterTransitionView')
export class ChapterTransitionView extends Component {
    private boundOnStart = this.onChapterStart.bind(this);
    private boundOnEnd = this.onChapterEnd.bind(this);

    protected onEnable(): void {
        director.on(EventKeys.ChapterTransitionStart, this.boundOnStart, this);
    }

    protected onDisable(): void {
        director.off(EventKeys.ChapterTransitionStart, this.boundOnStart, this);
    }

    private onChapterStart(ctx: ChapterTransitionContext): void {
        this.node.active = true;
        // ... 渲染介绍页
    }

    private onChapterEnd(): void {
        this.node.active = false;
    }

    /** 用户点击「继续」按钮时调用 */
    private onContinueClicked(): void {
        const ctx = this.currentCtx;
        if (!ctx) return;
        director.emit(EventKeys.ChapterTransitionEnd, ctx);
    }
}
```

---

## 五、禁止事项

1. ❌ 不要在事件里塞函数引用（无法序列化、易循环引用）。
2. ❌ 不要在事件里塞 Cocos Node 引用（生命周期不同步会崩）。
3. ❌ 不要监听后不注销（一定要在 `onDisable` 里 off）。
4. ❌ 不要派发 EventKeys 之外的字符串事件（必须先在 EventKeys.ts 里登记）。
5. ❌ 同一事件不要在多个模块里 emit（破坏单一来源原则）。

---

## 六、增加新事件流程

1. 在 `assets/scripts/core/EventKeys.ts` 里添加新 key。
2. 在 `docs/EVENT_BUS_V2.md`（本文件）里补充表格条目。
3. 在 `docs/API_CONTRACT.md` 同步。
4. 通知 A 确认（避免命名冲突 / 职责重叠）。

---

## 七、调试

在 main.ts 或 bootstrap 加一行可以打印所有事件：

```typescript
import { director } from 'cc';
import { EventKeys } from './core/EventKeys';

const DEBUG_EVENT_BUS = true; // 生产环境关掉

if (DEBUG_EVENT_BUS) {
    Object.values(EventKeys).forEach((key) => {
        director.on(key, (...args: unknown[]) => {
            console.log(`[event] ${key}`, args);
        });
    });
}
```

---

## 八、事件 vs 直接调用

| 场景 | 用什么 |
|---|---|
| 跨模块通知（A → B/C/D 都该知道）| 事件 |
| 同模块内部回调 | 直接 callback / Promise |
| C 想调玩法（如 selectTile）| 直接调 `LevelFlowController.selectTile()`（已在 API_CONTRACT 定义） |
| B 想刷新 UI | 派发事件让 C 监听，**不要直接操作 UI 节点** |
