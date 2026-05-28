# Changelog

> Tile Explorer 版本变更记录
> 仓库：https://github.com/allen615898416-droid/tile-explorer-cocos
> 线上：https://allen615898416-droid.github.io/tile-explorer-pages/

---

## [v1.5.0] - 2026-05-28 ⭐ 当前线上

### 新增
- **三消碎片瀑布特效** — 三同色匹配时从槽内 3 张被消除 tile 位置喷射 270 个白瓷砖碎片，瀑布形态向下扩散，0.9-1.4s 后渐隐
  - 素材：13 张白瓷砖碎片图（来自原版 `eff_fragment0.png` 9 宫格切图）
  - 实现：`assets/scripts/ui/effects/MatchEffect.ts`（纯代码 Tween，270 粒子稳 60fps）
  - 接入：`LevelFlowController` 加 `EffectLayer` 节点 + `playMatchEffect()`
  - 工具：`assets/scripts/tools/split_fragment.py`（PIL 切图脚本）
- **SlotManager.addTile** 返回 `matchedSlotPositions: Vec3[]`（3 个被消除 tile 的槽内世界坐标，给特效用）
- 文档：
  - `docs/COVER_RULES.md` — 砖块叠放/遮挡规则（D 写规则，B 实现）
  - `docs/MATCH_FX_PARAMS.md` — 消除特效原版参数复刻表
  - `docs/BRIEF_FOR_C_MATCH_FX.md` — 给 C 的消除特效任务包（已自己实现）
  - `docs/BRIEF_FOR_D.md` + `BRIEF_FOR_D_SHORT.md` — 给 D 的关卡设计任务包
  - `docs/TASK_BOARD.md`、`TASK_B/C/D.md` — 重启 ABCD 分工框架

### 主要 commit
- `ab925a9` merge: 三消碎片瀑布特效
- `0d44b62` feat(fx-v1.5): 瀑布形态最终版
- `03980c2` docs(v1.5): 给 D 的关卡设计任务包
- `f8fcec7` docs(v1.5): 重启 ABCD 分工框架 + 遮挡规则文档化

---

## [v1.4.0] - 2026-05-27

### 新增
- 5 关重做（题材独立 + 轴对称 + layer 0 满铺）
- 自适应布局：按 cols/rows/layers 动态计算 tile size + Slot/Booster 自动避让
- 同 layer 不互相遮挡（v1.3 bug fix）
- 13 种新 tile 图标 + 5 张砖底
- HUD 精简（删返回/设置按钮 + 调试跳关箭头）
- 3 道具默认次数 2

### 部署
- 首次发布到 GitHub Pages：https://allen615898416-droid.github.io/tile-explorer-pages/

### 主要 commit
- `df1b77c` feat(levels): 5 关重做
- `d5ba2ca` refactor(arch): 自适应布局
- `22df173` feat(art): 13 tile 图标 + 5 砖底
- `12e5e96` feat(hud): HUD 精简

---

## [v1.0.0 / MVP-1] - 2026-05-25

### 完成
- Cocos Creator 3.8.8 工程搭建
- 单关玩法闭环：点击牌 → 顶部托盘 → 三张同类消除 → 清空胜利 / 托盘满失败
- AABB 精确遮挡判定
- 基础动效 + 音效 + 关卡数据加载
- 章节系统数据层 + 占位关卡 002-008

### 主要 commit
- `c98d231` feat(arch): MVP-2 章节系统 + 进度存档 + 事件总线
- `c4fa336` feat: AABB cover system, slot grouping, precise hit detection
- `8a5e293` fix(camera): set Main Camera projection to ORTHO

---

## 版本规则

- **大版本**（v2.0）：重大功能（IAP / 商城 / 多语言 / 服务器同步）
- **小版本**（v1.X）：新章节、新道具、视觉重做
- **修订版**（v1.X.Y）：bug fix、参数微调

每次发版前：
1. 更新本 CHANGELOG.md
2. 打 git tag `v1.X.Y`
3. Cocos Build → 同步 tile-explorer-pages → push GitHub Pages
