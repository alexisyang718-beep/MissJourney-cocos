# Task Board — v1.5（当前 Sprint）

> 关联：`COVER_RULES.md` `EVENT_BUS_V2.md` `TASK_B.md` `TASK_C.md` `TASK_D.md`
> 当前 main 版本：**v1.4**（5 关 + 自适应布局 + 13 tile + 5 砖底）
> 目标：**v1.5**（章节扩展 + 美术统一 + 关卡丰富）
> 已部署：https://allen615898416-droid.github.io/tile-explorer-pages/

---

## 当前任务（v1.5 阶段）

| Role | Branch | 主要任务 | 工作天 | Status |
|---|---|---|---:|---|
| **A** | `chore/v1.5-arch` | 章节切换流程优化、新事件接口、合并代码、版本管理 | 2 | doing |
| **B** | `feat/board-v1.5` | 遮挡参数化（stagger 方向 + 阈值）、shuffle 防死局、性能优化 | 3 | todo |
| **C** | `feat/ui-v1.5` | 飞入动效合入、章节切换页、过关弹窗、世界地图 | 5 | todo |
| **D** | `feat/levels-v1.5` | 关卡 6-12（章节 fuji + bali + paris）、音效补、QA | 5 | todo |

---

## v1.5 范围

### 必做（M1）
- [ ] 章节系统正式接入（fuji 已有 5 关，新增 2 章节各 5 关，共 15 关）
- [ ] 飞入动效合入主线（merge/feat-ui-test 分支验证后）
- [ ] HUD 章节标题动态显示（关 1 显示 "富士山"，关 6 显示 "巴厘岛" 等）
- [ ] 过关 / 失败弹窗美化（C 复用 feat/ui 的 ResultView 改进版）

### 可选（M2，看时间）
- [ ] 世界地图（章节切换主菜单页）
- [ ] BGM 按章节切换
- [ ] 道具升级（hammer 选择多张、hint 高亮可消组）

### 不做
- 广告 / IAP / 登录 / 存档同步（v2.0 再做）
- 新道具类型（保持 3 个：undo/hint/shuffle）

---

## 关键依赖图

```
A (M1: 章节切换 + 事件接口) [doing]
  ├─ B 可以开始：B-1 遮挡参数化
  └─ D 可以开始：D-1 关卡设计

D (M1: 关卡 6-10 设计) → 必须先于 C 的"过关弹窗显示分数"
C (M1: 飞入动效合入) ← 依赖 merge/feat-ui-test 分支验证
C (M2: 章节切换页) ← 依赖 A 的章节事件接口
```

---

## Merge Order

```text
A (M1) ✅ 完成
  ↓
B (遮挡参数化)
  ↓
D (新关卡 + 用 B 的新参数)
  ↓
C (UI 改造 + 飞入动效)
  ↓
A (M2 集成验证) → main → tag v1.5
```

---

## 每日同步要求

每天下班前在分支 commit 里 / 群里同步：

格式：`[YYYY-MM-DD] [role] done: xxx / next: yyy / blocked: zzz`

---

## 风险登记表

| 风险 | 等级 | 影响 | 应对 |
|---|---|---|---|
| 飞入动效 0.35s 影响连消节奏 | 中 | 玩家觉得拖沓 | C 合入前先 A/B 测两版（0.25s vs 0.35s） |
| 章节背景 PNG 体积大（19MB） | 高 | 首次加载 30s | A 评估改 JPG / 分章节按需加载 |
| 关卡 6-12 难度曲线没设计基准 | 中 | 玩家断层 | D 第一天先出难度曲线表 |
| GitHub Pages 国内访问慢 | 高 | 老板 / 投资人体验差 | A 评估迁移 OA Pages 或 EdgeOne |

---

## 历史完成

### v1.4（2026-05-27 已发版）

| Role | Branch | Task | Commit |
|---|---|---|---|
| A | `chore/level-arch-v2` | MVP-2 章节系统 + 事件总线 + 进度存档 | c98d231 |
| A | `refactor(arch)` | 自适应布局 + Slot/Booster 自动避让 + 同层不互遮 | d5ba2ca |
| C | `feat(art)` | 13 tile 图标 + 5 砖底 | 22df173, b948052 |
| C | `feat(hud)` | HUD 精简（删返回/设置）+ 调试跳关 | 12e5e96 |
| D | `feat(levels)` | 5 关重做（题材独立 + 轴对称 + layer 0 满铺） | df1b77c |
| D | `refactor(levels)` | 删除老关 1，关 2-8 提前 | e3b3ce0 |
| A | `docs(mvp2)` | MVP-2 范围/素材清单/任务拆分 | 3e7a5ce |

### v1.0（MVP-1，2026-05-25 完成）

| Role | Task | Status |
|---|---|---|
| A | 主流程状态机、事件边界 | done |
| - | hammer/hint/undo 优化、HUD 已消、Combo、5 关持久化 | merged 部分 |
| A | Camera ORTHO 修复 | done(8a5e293) |

### feat/ui 同事分支（保留待评估）

| 角色 | 内容 | 状态 |
|---|---|---|
| C | 飞入贝塞尔动效（0.35s）、TOUCH_END 修复、ResultView 死亡画面、102 张 UI/背景素材 | 在 `merge/feat-ui-test` 分支待 Allen 评估 |

---

## 关键技术债

1. **client/dist 还在 git 历史**：.git 25M+，待用 git filter-repo 清理（暂缓）
2. **shuffle 后可能出无解**：B 需要加防死局检查
3. **章节背景体积**：19MB 太大，需 PNG → JPG 或 CDN 优化
4. **道具数据持久化**：现在重启游戏道具次数会重置，需补存档
