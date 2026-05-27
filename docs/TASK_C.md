# C 任务指南（UI / 视觉 / 动效）

> 分支：`feat/ui-mvp2`
> 白名单（详见 `TEAM_RULES.md`）：
> - `assets/scripts/ui/`
> - `assets/prefabs/ui/`
> - `assets/prefabs/popup/`
> - `assets/resources/art/`（仅切图后的 UI 元素，重资源由 D 复制）
>
> **不要动**：scene、core、data、game/、resources/config、resources/audio

---

## C-MVP2 任务列表（共 7 项）

### C-1 HUD 统一化

**目标**：参考视频 frame_007（关卡 2）顶部 HUD 样式。

**布局**（自上而下）：
```
[← 返回] [⚙ 设置]    关卡 N    [💰 300] [🛒 商城(•特惠)]
                                       ↑
                                       红角标
─────────────── 收集槽 7 格 ────────────
```

**任务**：
- 升级 `ui/hud/HudView.ts`
- 用 D 提供的图标（`art/ui/hud_btn_back.png` 等）
- 关卡 N 居中显示，从 GameSnapshot.levelId 读
- 商城按钮纯占位（点击弹"敬请期待"）
- 金币数从 ProgressRepository 读（A 已实现 ProgressRepository.load().boosters 不含金币 → C 先 hardcode 300，等 A 加金币字段）

**关联事件**：监听 `LevelLoaded` 刷新关卡号、`GameStateChanged` 刷新整体状态。

**文件**：`ui/hud/HudView.ts`、新建 `ui/hud/HudButton.ts`

---

### C-2 收集槽视觉升级

**目标**：从当前 5 格升级到 7 格、加入填充态视觉、加入"满槽"震动反馈。

**任务**：
- 升级 `ui/slot/SlotView.ts`（确认现有是 7 格 ✅）
- 牌进槽时播放飞入曲线动画（cc.tween）
- 三消时三张牌缩小 + 淡出 + 爆点（粒子或 Spine）
- 满槽（7 格全占）时槽位整体晃动 + 红色描边

**素材**：D 切的 `art/ui/tray_slot.png`、`art/ui/tray_slot_filled.png`

**文件**：`ui/slot/SlotView.ts`

---

### C-3 章节切换页（新建）

**目标**：参考视频 frame_029（埃菲尔铁塔介绍页）。

**布局**：
```
┌─────────────────────────┐
│   埃菲尔铁塔             │ ← 大标题
│   [关卡 5-8]             │ ← 子胶囊
│                          │
│   [大背景图]              │ ← chapter.backgroundImage
│                          │
│   埃菲尔铁塔是巴黎的象征… │ ← 介绍文字
│                          │
│       [ 继续 ]           │ ← 按钮
└─────────────────────────┘
```

**任务**：
- 新建 `ui/chapter/ChapterIntroView.ts`
- 在 LevelFlowController 启动时挂到根节点（A 可能需协助加入 buildRuntimeView）
- 监听 `EventKeys.ChapterTransitionStart`：
  - 取出 ctx.toChapter，渲染地标名/介绍/背景
  - 播放小鸟 Spine（可选）
- 用户点继续 → emit `EventKeys.ChapterTransitionEnd`（**必须**，否则 A 不知道该进下一关）
- 收到 Start 事件后**屏蔽 board 点击**（避免穿透）

**素材**：背景图来自 `chapter.backgroundImage` 字段，按钮图来自 `art/ui/btn_continue.png`

**关键代码骨架**：

```typescript
import { _decorator, Component, director, Node } from 'cc';
import { EventKeys } from '../../core/EventKeys';
import { ChapterTransitionContext } from '../../data/models/ChapterModel';

const { ccclass } = _decorator;

@ccclass('ChapterIntroView')
export class ChapterIntroView extends Component {
    private currentCtx: ChapterTransitionContext | null = null;

    protected onEnable(): void {
        director.on(EventKeys.ChapterTransitionStart, this.onStart, this);
        this.node.active = false;
    }

    protected onDisable(): void {
        director.off(EventKeys.ChapterTransitionStart, this.onStart, this);
    }

    private onStart(ctx: ChapterTransitionContext): void {
        this.currentCtx = ctx;
        this.node.active = true;
        this.renderChapter(ctx.toChapter);
    }

    private renderChapter(chapter: ChapterTransitionContext['toChapter']): void {
        // TODO: 设置 landmarkName / description / backgroundImage
    }

    private onContinueClicked(): void {
        if (!this.currentCtx) return;
        director.emit(EventKeys.ChapterTransitionEnd, this.currentCtx);
        this.node.active = false;
        this.currentCtx = null;
    }
}
```

**重要**：A 当前在 MVP-1 写了"派发 Start 后立即派发 End"占位，**C 接入后 A 会去掉这段占位**，由 C 派发 End。

**文件**：`ui/chapter/ChapterIntroView.ts`、`prefabs/popup/ChapterIntroView.prefab`

---

### C-4 过关动画升级

**目标**：参考视频 frame_005 / frame_006（小鸟 + 喇叭 + "太棒了" + "仅剩 3 关" + 进度条 + 关卡 N+1 按钮）。

**任务**：
- 升级 `ui/result/ResultView.ts`（胜利分支）
- 接入 Spine：`PassCelebrate1` + `ClebrateTrumpet` + `ToastWellDone`
- 章节进度条：4 格代表本章 4 关（章节范围动态计算），已完成的关亮起，末端加宝箱图标
- 失败分支保持当前简单弹窗即可

**素材**：D 切的 `art/ui/result_banner.png`、`art/ui/result_progress_*.png`、`art/ui/result_chest.png`、`art/ui/btn_next_level.png`

**Spine 接入步骤**：
1. C 先单独验证一个 Spine 能在 Cocos 3.8.8 播放（用 PassCelebrate1）
2. 验证不通过 → 改用 PNG 序列帧 / 简单 tween
3. 验证通过 → 批量接其他 5 个

**文件**：`ui/result/ResultView.ts`

---

### C-5 世界地图（首页）

**目标**：参考视频 frame_031（章节卡片列表 + 锁状态）。

**布局**：
```
┌────────────────────┐
│ ← Logo                  ⚙ │
│ ┌──────────────────┐ │
│ │  富士山 [关 1-4]  │ │ ← chapter_thumb_fuji.png
│ │  ▰▰▰▱（进度 3/4）│ │
│ └──────────────────┘ │
│ ┌──────────────────┐ │
│ │  巴黎 [关 5-8]🔒  │ │
│ └──────────────────┘ │
└────────────────────┘
```

**任务**：
- 新建 `ui/home/WorldMapView.ts`
- 从 `ChapterRepository.loadAll()` 读章节列表
- 从 `ProgressRepository.load().maxClearedLevelId` 算每章进度
- 锁状态：`chapter.unlockAfterLevel !== null && progress.maxClearedLevelId < chapter.unlockAfterLevel`
- 点击解锁的章节 → 调 `LevelFlowController.startLevel(章节首关或玩家未通关的最小关)`
- 监听 `ProgressUpdated` / `ChapterUnlocked` 刷新

**与 A 协调**：A 需要把 GameSession.state === Home 时的根节点切到 WorldMapView。**MVP-2 第一版可以**：进入游戏直接进关 1，世界地图只在返回按钮触发时显示。

**文件**：`ui/home/WorldMapView.ts`、`prefabs/ui/ChapterCard.prefab`

---

### C-6 Tile 渲染升级

**目标**：参考视频 frame_002（Tile 厚度 + 投影 + 圆角）。

**任务**：
- 升级 `prefabs/tile/Tile.prefab` 或现有的 TileActor 动态渲染
- 添加底部阴影 sprite（偏移 4-6px、模糊）
- 圆角描边（CCD 用 GraphicsComponent 或 9-Slice sprite）
- 被遮挡反馈：点击不可点的 tile 时晃动 + 轻微变灰（保留可见，不要直接灰）

**重要**：B 提供 `tile.clickable`，C 只做表现。**不要在 C 里改 tile.clickable 字段**。

**文件**：`prefabs/tile/Tile.prefab`（如不存在）+ 协助 B 调整 `game/board/TileActor.ts`（B 已在白名单）

> 这条 C 和 B 有交集。建议：B 暴露 TileActor 的 setShadowEnabled / setClickableFeedback 方法，C 调用。

---

### C-7 道具按钮 UI

**目标**：参考视频底部 4 个圆形按钮（带锁、带红角标次数）。

**任务**：
- 升级 `ui/booster/BoosterPanel.ts` 或新建
- 4 个按钮（undo / shuffle / hint / hammer），按 `level.boosters.unlocked` 决定锁状态
- 锁状态：按钮变灰 + 显示锁图标
- 红角标显示 `session.boosters[type]` 次数（>0 显示数字，=0 不显示角标）
- 监听 `LevelLoaded` / `BoosterUsed` 刷新

**素材**：D 切的 `art/ui/booster_*.png` + `art/ui/booster_lock_overlay.png`

**文件**：`ui/booster/BoosterPanel.ts`

---

## C 的提交清单

```text
角色：C
分支：feat/ui-mvp2
改动文件：
  - ui/hud/HudView.ts
  - ui/slot/SlotView.ts
  - ui/chapter/ChapterIntroView.ts（新）
  - ui/result/ResultView.ts
  - ui/home/WorldMapView.ts（新）
  - ui/booster/BoosterPanel.ts
  - prefabs/ui/ChapterCard.prefab（新）
  - prefabs/popup/ChapterIntroView.prefab（新）
预览结果：Pass
是否触碰非白名单文件：否
```

---

## C 验收标准

| 项 | 标准 |
|---|---|
| HUD 在关 1-8 显示正确 | 关卡 N 文字、金币、商城按钮 |
| 收集槽 7 格、入槽动画、满槽反馈 | 视觉对齐视频 |
| 章节切换页正常 | 关 4 通关后弹出巴黎介绍页，点继续进关 5 |
| 过关动画 | Spine 或 fallback 动画播放完整 |
| 世界地图 | 2 章卡片显示正确，锁状态正确 |
| Tile 阴影 | 多层堆叠时上层有明显阴影投到下层 |
| 道具按钮 4 个 | 按解锁状态显示锁/亮 |
| 无 console error | ✅ |

---

## C 关键依赖

- A：必须先合并 MVP-2 章节切换流程（已完成 ✅）
- D：必须先复制完所有素材（背景/UI/章节图）
- B：Tile 阴影需要 B 暴露接口

---

## C 开发节奏

| Day | 任务 |
|---|---|
| 1 | 等 D 出素材 / 验证 Spine 兼容性 |
| 2-3 | C-1 HUD + C-2 Slot |
| 4 | C-3 章节切换页 + C-7 道具按钮 |
| 5 | C-4 过关动画 |
| 6 | C-5 世界地图 |
| 7 | C-6 Tile 渲染 + 提交 |
