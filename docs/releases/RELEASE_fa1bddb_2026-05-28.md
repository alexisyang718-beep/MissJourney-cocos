# Release `fa1bddb` — 三消碎片瀑布特效 v6.3 + Combo 文字 + 死亡/胜利弹窗素材

## 📌 元信息

| 项 | 值 |
|---|---|
| Commit 短哈希 | **`fa1bddb`** |
| Commit 标题 | `feat(fx): 三消碎片瀑布特效 v6.3 + Combo 文字 + 死亡/胜利弹窗素材` |
| 推送时间 | **2026-05-28 14:00 GMT+8** |
| 远程仓库 | `https://github.com/allen615898416-droid/tile-explorer-cocos.git` |
| 远程分支 | **`feat/ui`** |
| 推送类型 | **Fast-forward**（无 `--force`） |
| 远程旧 HEAD | `e4bb843 merge: pull origin/main into feat/ui (1080x1920 + ortho + MVP2 章节系统 + 12 tile 图标 + HUD 精简)` |
| 远程新 HEAD | `fa1bddb feat(fx): ...` |
| 改动统计 | **61** files changed, **+3712 / -20** lines |
| 是否首次发布该功能 | 是（碎片特效 + Combo 反馈系统首次上线） |

---

## ✨ 核心功能（用户视角）

### 1. 三消碎片瀑布特效
- 任何一次三消（同色 3 个 tile 凑齐）会触发一道**向左下方的碎片瀑布**
- 持续时长 ~0.8 秒喷射 + ~1.4-2.2 秒落幕，共 3 秒级视觉过程
- 4 种贴图叠加：白瓷砖大块 / 白瓷砖中小 / 沙颗粒 / 拉丝光纹 / 蓝水晶
- 已移除红色辅助粒子（v6.3）

### 2. Combo 文字反馈
- 1.5 秒内连续多次三消累计 combo
- combo ≥ 2 时屏幕中央弹出文字：
  | combo | 文字 | 颜色 |
  |---|---|---|
  | 2 | Great | 蓝 |
  | 3 | Excellent | 绿 |
  | 4 | Awesome | 橙 |
  | 5 | Amazing | 红 |
  | 6+ | Perfect | 金 |

### 3. 死亡画面 / 胜利画面
- **胜利**：用 `tipbanner__bj_coin_level` 金色大横条作主面板背景
- **死亡**：用 `tipbanner__bj_difficulty_3` 紫色横条作主面板背景，含：
  - 黄色"空间不足"标题
  - 7 格瓷砖预览（最近卡死的牌型）
  - "点击复活，继续游戏！"提示
  - 绿色"复活"主按钮（清空槽位继续游戏，不重启关卡）
  - 灰白"重新开始"次按钮

---

## 📂 改动分类清单

### 代码（5 个文件）

| 文件 | 操作 | 用途 |
|---|---|---|
| `assets/scripts/ui/effects/MatchEffect.ts` | 新增 | 碎片瀑布特效核心，单例 driver + 5 持续发射器 |
| `assets/scripts/ui/effects/ComboFeedback.ts` | 新增 | 监听 `EventKeys.TileMatched`，combo 累计 + 文字弹出 |
| `assets/scripts/ui/result/ResultView.ts` | 修改 | win/lose 分支接入 tipbanner 素材 + 死亡画面 7 格预览 + pill 按钮 |
| `assets/scripts/game/flow/LevelFlowController.ts` | 修改 | 新增 EffectLayer 顶层节点；`handleTilePicked` 异步飞入 + 三消时调用 `MatchEffect.playAt`；新增 `reviveAndContinue` |
| `.gitignore` | 修改 | 增加 `booster_candidates/`、`todo.md` 排除项 |

### 资源（56 个文件）

| 路径 | 数量 | 来源/用途 |
|---|---:|---|
| `art/effects/match_shards/shard_0~8.png` (+ meta) | 9 + 9 | 从 `eff_fragment0.png` 256×256 切的 9 宫格白色瓷砖碎片 |
| `art/effects/match_shards_color/shard_c_0~8.png` (+ meta) | 9 + 9 | 从 `eff_fragment4.png` 切的 9 张彩色碎片（v6.3 未引用，备用） |
| `art/effects/aux_sand.png` / `aux_sand1.png` (+ meta) | 2 + 2 | 沙颗粒贴图 |
| `art/effects/aux_line.png` (+ meta) | 1 + 1 | 拉丝光纹 |
| `art/effects/aux_crystal.png` (+ meta) | 1 + 1 | 水晶碎片（蓝色 tint） |
| `art/effects/aux_drip.png` (+ meta) | 1 + 1 | 红色水滴（v6.3 已停用，仅 preload 不渲染） |
| `art/effects.meta` / `art/effects/match_shards.meta` / `match_shards_color.meta` | 3 | 目录 meta |
| `art/ui/result_win_panel.png` (+ meta) | 1 + 1 | 来自 `tipbanner__bj_coin_level.png` (1074×664) |
| `art/ui/result_lose_panel.png` (+ meta) | 1 + 1 | 来自 `tipbanner__bj_difficulty_3.png` (1076×759) |
| `assets/scripts/ui/effects.meta` | 1 | scripts 目录 meta |

---

## 🚫 未推送（已加 `.gitignore`）

| 路径 | 数量 | 原因 |
|---|---:|---|
| `assets/resources/art/booster_candidates/` | 138 张 | 之前帮你从 gamebuff atlas 切出的 buff icon 候选，等你挑 4 个用，**纯本地参考材料** |
| `todo.md` | 1 | 本地 TODO 记录 |
| `.workbuddy/` | — | 项目级记忆 + 工具脚本，本地长期保留 |
| `library/` `temp/` `build/` `profiles/` | — | Cocos 编辑器缓存与构建产物 |

---

## 🔒 本地备份保险

| 项 | 值 |
|---|---|
| Tag `backup/feat-ui-before-reset-2026-05-27` | 锁住最初 reset 前的 HEAD（`aba2d3b`） |
| Tag `backup/feat-ui-pre-merge-main-2026-05-27` | 锁住 a56780b（首次 merge main 之前） |
| Branch `rescue/2026-05-27-assets` | 隔离调试用分支 |
| `stash@{0}~{4}` | 各阶段工作区快照 |

如要回滚此次发布：
```bash
git revert fa1bddb              # 安全方式：新建反向 commit
# 或
git reset --hard e4bb843        # 危险方式：丢弃本次 + 强推（需用户二次确认）
```

---

## 🧪 预览 / 验证方式

### Cocos 操作

1. 重启 Cocos Creator 让 library/ 重新编译 effects 目录
   - 如已开着：底部 Console 看到 "compile complete" 即可
   - 如要彻底清缓存：`Cmd+Q` 关闭 → `rm -rf library temp` → Dashboard 重开
2. 打开 Preview 窗口，按 **Cmd+Shift+R** 强制刷新（绕过浏览器缓存）

### 期望效果

| 场景 | 期望 |
|---|---|
| 单次三消 | 收集栏区域喷出向左下的瀑布碎片，约 3 秒落幕，无红色 |
| 连续 2 次三消（1.5s 内） | 屏幕中央弹"Great"蓝色字 |
| 连续 5 次三消 | 弹"Amazing"红色字 |
| 故意爆槽（点 7 张不同色） | 紫色 difficulty banner 弹出，含"空间不足"标题、7 格预览、绿色复活按钮 |
| 通关 | 金色 coin level banner 弹出，含 Next/Retry/Home 按钮 |
| 点"复活" | 槽位清空，继续游戏（不重启关卡） |
| 点"重新开始" | 完整 restartLevel |

### 已知限制

- ComboFeedback 用 `requestAnimationFrame` 模拟 alpha 动画（Cocos tween 不直接支持 Color alpha），稳定但不优雅，后续可换 `UIOpacity` 组件优化
- 碎片喷射点用 slot 槽位坐标（不是 board tile 原位），因 `markMatched` 后 board tile 已不可见无世界坐标
- `aux_drip.png` 仍 preload 但不渲染（保留方便后续恢复）

---

## 📝 调参指南（在 `MatchEffect.ts` 顶部 static 字段）

| 参数 | 当前 | 调整方向 |
|---|---|---|
| `EMIT_DURATION` | 0.8s | 想更慢瀑布 → 1.5；想急喷 → 0.4 |
| `GRAVITY` | -2475 | 想落得慢 → -1100；想砸 → -3500 |
| `EMITTERS[i].totalCount` | 5 个发射器 60/80/40/16/12 | 卡顿减；不够爽加 |
| `EMITTERS[i].spreadX` | 50-80 | 通道更窄减；想散开加 |

---

## 🔗 相关 Commit

- 上一次发布 `e4bb843`（merge origin/main 进 feat/ui，引入 1080×1920 + MVP2 章节系统）
- 上上次发布 `a56780b`（首批 UI 素材 + HUD/Slot/Result 重做 + 飞入动效）
