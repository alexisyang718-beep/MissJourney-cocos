# Task Board — MVP-2

> 关联：`MVP2_SCOPE.md` `MVP2_ASSETS.md` `EVENT_BUS_V2.md` `TASK_B.md` `TASK_C.md` `TASK_D.md`
> 当前 main 版本：v1.0 (MVP-1)
> 目标：v2.0 (MVP-2)

---

## 当前任务（M2 阶段）

| Role | Branch | Task | 工作天 | Status |
|---|---|---|---:|---|
| **A** | `chore/level-arch-v2` | M1 数据架构 + 章节切换流程 + 文档 | 1 | **doing**（待合并） |
| **B** | `feat/gameplay-mvp2` | 多层堆叠完善、道具锁定、Goal 系统 | 3 | todo |
| **C** | `feat/ui-mvp2` | HUD/章节切换页/过关动画/世界地图 | 7 | todo |
| **D** | `feat/levels-mvp2` | 音效复制、切图、关卡 2-8、QA | 7 | todo |

---

## 关键依赖图

```text
A (M1) ✅
  ├─ B 可以开始：B-1, B-2, B-3, B-4
  ├─ D 可以开始：D-1 音效, D-2 tile-types
  └─ D-3, D-4 完成后 → C 可以开始 C-1, C-7
                          └─ C 全部完成后 → A (M3) 集成

D-5 关卡 002-008 任何时候都能写
```

---

## Merge Order

```text
A (M1) ✅
  ↓
B 玩法稳定
  ↓
D 关卡 + 资源
  ↓
C UI 升级
  ↓
A (M3) 集成验证 → main → tag v2.0
```

---

## 每日同步要求

每个成员每天下班前在 PR/分支里更新：
- 今天完成了什么
- 明天计划做什么
- 卡点是什么

格式：`[YYYY-MM-DD] [role] done: xxx / next: yyy / blocked: zzz`

---

## 风险登记表

| 风险 | 等级 | 影响 | 应对 |
|---|---|---|---|
| Spine 不兼容 Cocos 3.8.8 | 中 | 过关/章节动画做不出来 | C 第一天先验证；不行就降级 PNG 序列帧 |
| D 切图工作量大 | 中 | UI 资源不齐 → C 阻塞 | A 协助写 PIL 脚本批量切 |
| 富士山无原图 | 低 | 视觉单调 | MVP-2 复用法国背景，MVP-3 美术补 |
| 移动端性能 | 中 | 多层 + Spine 卡顿 | B 做遮挡剔除；C 验证 60fps |
| 章节切换页 + LevelFlowController 联调 | 中 | C 派发 End 时 A 没监听 | A 在合并 C 前移除 MVP-1 的立即 End 占位 |

---

## 历史完成（MVP-1）

| Role | Branch | Task | Status |
|---|---|---|---|
| A | `chore/framework-events` | 主流程状态机、事件边界 | done |
| - | `feat/gameplay-polish-v2` | hammer/hint 优化/undo 多步/HUD 已消/Combo/5 关卡/关卡持久化 | merged 部分 |
| A | `fix/camera-projection` | Camera ORTHO 修复 | done(8a5e293) |
