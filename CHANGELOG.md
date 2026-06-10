# Changelog

> Tile Explorer 版本变更记录
> 仓库：https://github.com/allen615898416-droid/tile-explorer-cocos
> 线上：https://allen615898416-droid.github.io/tile-explorer-pages/

---

## [v2.3.3] - 2026-06-10

### 概览

广告展示策略优化：插屏降频 + 横幅限时展示 + AppActivity.java 纳入 Git 跟踪。

### 1) 优化：插屏广告从每1关改为每5关触发
- `AdManager.ts`：`interstitialInterval` 从 `1` → `5`，降低广告干扰

### 2) 优化：横幅广告改为关卡页限时展示
- 首页不再展示横幅广告（`HomeView` 移除 `showBanner` / `hideBanner` 调用）
- 关卡开始时展示横幅，5秒后自动隐藏（`LevelFlowController.startLevel` + `setTimeout`）

### 3) 修复：AppActivity.java 未纳入 Git 导致同事构建无广告
- `.gitignore` 增加 `!native/engine/android/app/src/com/cocos/game/AppActivity.java` 例外
- `AppActivity.java` 强制 `git add -f` 加入版本控制
- README 新增 Android 构建配置说明（AdMob EnableAdMob + Application ID）

---

## [v2.2] - 2026-06-05

### 概览

FPS计数器修复 + 死亡弹窗砖块穿透修复 + 死亡预览图标不一致修复。

### 1) 修复：FPS计数器数值不更新
- **问题**：`director.EVENT_AFTER_UPDATE` 事件在 Cocos 3.x 中未正常触发，FPS显示 `--fps` 不变化
- **修复**：改用 Component 自带 `update()` 生命周期，每帧必执行，帧率实时刷新

### 2) 优化：FPS标签加粗
- 字号 18→20，`isBold=true`，透明度 140→220，更清晰可见

### 3) 修复：死亡弹窗砖块穿透遮罩
- **问题**：砖块飞入托盘时 `setSiblingIndex(99999)` 置顶，失败弹窗 siblingIndex=40 盖不住，飞行中的砖块穿透遮罩出现在弹窗之上
- **修复**：`BoardManager` 新增 `hideAllTiles()`，`finishLevel` 显示弹窗前调用，强制隐藏所有棋盘砖块；复活流程 `restoreTile` 会重新 active

### 4) 修复：死亡预览图标与托盘不一致
- **问题**：死亡快照预览只传 `type`，用默认路径 `art/tile/watermelon` 加载图标；但托盘实际用的是主题皮肤覆盖后的 `iconAsset`（如 `art/level-theme-icons/theme-01/watermelon`）
- **修复**：接口从 `stuckTypes: TileTypeId[]` 改为 `stuckTiles: StuckTileInfo[]`（含 `type` + `iconAsset`），渲染时优先用 `iconAsset`；`SlotManager` 新增 `getTiles()` 返回完整运行时数据

---

## [v2.1] - 2026-06-04 ✅ 已合主干

### 概览

快速点击时序bug修复 + 震动系统合入 + 首页版本号展示。

### 1) 修复：快速点击3消误判死亡（v1.9.1 → v2.1）
- **问题**：快速点击凑3消时，前两个砖飞入回调走未匹配分支，此时第三个砖已入槽但 `pendingRemoveCount=0`，`getActiveCount()` 未扣除待消除数，导致误判"托盘满"→死亡
- **修复**：未匹配分支飞入回调中，若 `pendingFlyCount > 0`（还有砖在飞入中），跳过死亡判定，只同步快照

### 2) 修复：快速点击弹出两次结果页 + 双倍金币
- **问题**：通关后 `finishLevel` 将 state 改为 Win，但第二个飞入回调的 `playSlotMatchSequence` 延迟回调仍会调用 `finishOrSyncAfterSlotChange` → 再次 `finishLevel` → 第二次结果页 + 第二次金币
- **修复**：`finishOrSyncAfterSlotChange` 开头加 `if (this.session.state !== GameState.Playing) return;` 状态守卫

### 3) 合入 feat/shock 震动系统（HapticManager）
- 新增 `HapticManager`：统一触觉反馈（Android native 反射 + Web 回退），受 vibrate 开关控制
- 点击砖块/按钮加 `Haptic.tick()`（40ms 单次震动）
- Combo 数字动画加 `Haptic.pulse()`（分段脉冲）

### 4) 首页版本号
- `Constants.ts` 新增 `APP_VERSION = 'v2.1'`
- 首页左下角头像下方显示版本号（半透明白色小字）

### 5) 文档
- 新增 `docs/tile-flow-timing.md` 核心时序配置表
- 新增 `docs/timing-diagram.html` + `.png` 时序图（5列布局）

---

## [v1.5.7] - 2026-05-29 ✅ 已合主干（main）/ 未上线

### 概览

UI 安全区微调 + 合入同事 `feat/levels-20-part1-v7` 的关卡数据与玩法机制 + 自研脚本修复砖块悬空问题。
仅做代码同步，**未触发线上部署**。

### 1) UI 安全区收敛（c72033f）
- 顶部刘海安全缝 120 → **150**（HudView / HomeView / LevelSelectView）
- 托盘中心 Y 650 → **610**（下移 40px）
- 道具中心 Y -792 → **-752**（上移 40px）
- 棋盘 bbox-based 算法自动按新上下安全区重算 tileSize

### 2) 合入同事 v7 关卡数据（d0fa44e / 98612b2）
- **20 关 JSON 全量重写**（level-001 ~ level-020）
- **章节范围调整**：法国 1-3 / 阿根廷 4-8 / 瑞典 9-14 / **新增美国 15-20**（4 章）
- 关卡生成脚本 `gen_20_levels_part1_json.py` + Excel 设计源表 `20关设计-part1.xlsx`
- 新增 `docs/COMPETITOR_TILETRIP_ANALYSIS.md` 竞品分析

### 3) 玩法机制升级（精摘自同事 v7.9 / v7.10 / v7.11）
- **v7.9 cover 全层随机**：`coverTileCount` 不再限定最顶层，从全部 tile 随机抽 N 张做遮挡
- **v7.10 小猪 sibling 修复**：小猪先到 tile 顶端，再把 4 张 cover tile 抬到小猪之上；checkAndRemovePiggies 兼容 2×2 quad 布局
- **v7.11 金色 tile 重做**：原"全消同 type"→ 改为"消最近 2 张同 type + 槽内紧邻同 type 1 张"（共消失 4 个对象）
- 不动布局算法（保留 v1.5.6 bbox-based）和 Constants（保留我方参数）

### 4) 修复砖块悬空（v7.12 自研，696c80c）
**问题**：原同事关卡数据 `layer 0`（最底）tile 数 < `layer 1`（中层）时，上层 tile 在下层无支撑 → 视觉漂浮。

**修复**：
- **per_layer 金字塔化**：`per_layer_count` 数字降序重排（保留总数 + 4 个数字本身），让底层 tile 数永远 ≥ 上层
- **cells 选择改"地基模式"**：每层先选 max(本层及以上 target) 个 cells 当楼层地基，上层 cells ⊆ 下层 cells
- **tile 放置靠中心**：从地基中取最靠中心的格子放 tile，提升对称美
- 全 20 关「上层 ⊆ 下层」验证通过，无悬空

### 保险 tag（误删可还原）
- `backup/before-v1.5.7-data-merge`（合数据前）
- `backup/before-regen-levels`（重生关卡前）

---

## [v1.5.6] - 2026-05-29 ✅ 已合主干（main）/ 未上线

### 概览
视觉对齐原版游戏（P0+P1 五件事）+ 棋盘布局重构为 bbox-based。

### 改动
- TileActor 阴影恢复（0,-6,alpha 50，弱柔阴影对齐原版立体感）
- BoardManager 切换为 **bbox-based 布局**：按真实 tile/piggy 视觉 bbox 反推 tileSize，不再固定 cols/rows/layers
- 上下左右统一 margin = baseWidth × 0.06 原则
- 收敛 P0+P1：托盘宽度 92%→88%，避免戳穿托盘
- 修正 Board 安全区坐标系（BOARD_Y=50 偏移），解决棋盘顶到托盘 bug
- HUD `DEBUG_LEVEL_MAX` 5→20

---

## [v1.5.5] - 2026-05-29 ✅ 已合主干（main）/ 未上线

### 概览

合入同事 `feat/ui` 分支全量（PNG 序列帧动画 / Spine 5 节需求 / 槽抖动 / 槽排序动画 / 死亡画面瓷砖实时化 / 飞入动效 / Combo 飞字 / shuffle 漩涡），并基于体验反馈做了一轮收敛与修复。

### 新增 — 来自 feat/ui

#### 1. 序列帧动画系统
- 新增 `SequenceFrameRenderer.ts` / `SpineAnimRegistry.ts`
- 入库 spine_seq 资源 37MB（瘦身后版本，原始 633MB 已舍弃）
- 首页右上 / 右下两个角卡片改用序列帧动画：
  - `GoldenPig`（金猪 loop）
  - `Tile2DailySpinHomeEntrance`（每日转盘 Idle）
- 死亡画面瓷砖实时化、shuffle 漩涡动效、Combo "Amazing/Awesome" 飞字均以序列帧实现

#### 2. 槽（hub）交互升级 `SlotManager`
- **同类聚拢**：新瓷砖落槽时自动塞到同色瓷砖旁边
- **重排动画**：被挤的瓷砖 tween 滑动到新位置
- **入场缩放**：新落入瓷砖弹入式动画
- **抖动反馈**：槽快满时整槽缩放抖动（small/medium/large 三档）
- **getSlotWorldPosition**：给飞入动效用的精确槽位世界坐标

#### 3. 飞入动效 `TileActor.playFlyToSlot`
- 棋盘 tile 被点击后，沿贝塞尔抛物线飞入槽位
- 路径：起点（tile 当前位置）→ 中点（连线中点 +120 上抬）→ 终点（槽位）
- 时长 0.35s，飞行中旋转 180° + 缩放过渡到 0.78

#### 4. 死亡 / 胜利弹窗素材升级 `ResultView`
- 鹦鹉吉祥物 Spine 序列帧
- 死亡画面背景瓷砖实时同步当前局面

### 优化 — 体验收敛

#### 1. 砖块视觉接近原版
- **去掉砖块下方阴影**：原版游戏没有 5,-7 偏移的灰色阴影矩形，立体感由 layer 错位 + 描边自然形成
- **砖块间隙收紧**：引入 `TILE_STEP_RATIO = 0.96` 常量，相邻 tile 中心间距 = tileSize × 0.96
  - 适用 `renderTiles` / `computeBoardOffsetY` / `renderPiggies` 三处
  - 所有关卡（5×5 ~ 7×7 及未来更大尺寸）按比例自动适配
  - 不影响碰撞检测 / cover 系统 / 飞入动效（这些都不依赖 step）

#### 2. 槽（hub）UI 矫正
- **格子均匀分布**：左右边距 = 格子间距，修复原本 7 格分布不对称
- **抖动幅度大幅收敛**：`±5/10/15%` → `±2/3/5%`，避免槽放大后超出屏幕
- **booster 图标还原**：撤回同事彩色版（黄色返回箭头/红靶心/绿弯箭头），恢复 main 简洁版图标

#### 3. 飞入动效层级修复
- 飞入开始时 `setSiblingIndex(99999)` 置顶
- 修复"上半区域 tile 飞入过程中被棋盘其他 tile 遮挡"的视觉问题

#### 4. 棋盘可用宽度上限保护
- `availableWidth = min(designWidth, view.getVisibleSize().width) - 100`
- 修复某些窗口比例下 `getVisibleSize().width > 1080` 导致棋盘按更宽尺寸渲染、超出设计宽 1080 的问题

### 修复

#### 1. 小猪 sibling 顺序修复
- 旧实现 `findLastSiblingIndexOfLayer` 返回 sortedTiles 数组索引，不等于 `this.node.children` 实际 sibling 顺序
- 改为遍历 `actors` 找 `layer === piggy.coverLayer` 的 tile 实际 siblingIndex 最大值，+1 后插入小猪
- 修复后：layer+1 的 4 张 cover tile 真正盖住小猪，全部消除前看不到小猪

#### 2. 调试跳关上限
- HudView `DEBUG_LEVEL_MAX` 从 5 提到 20，匹配 v1.5.3 已有 1-20 关数据

### 主要 commit
- `010ed28` fix: 棋盘可用宽度上限 = min(designWidth, visibleSize.width)
- `986e339` fix: 砖块阴影去除 + 小猪 sibling 顺序修复
- `fc0b67e` fix: tile 间隙 0.96 + 调试跳关上限提到 20
- `aadc3a6` fix: UI 体验三连修（飞入置顶 + 抖动收敛 + 槽对称 + booster 还原）
- `fc374fd` merge: 合入 origin/feat/ui 全量

### 未引入

- ❌ feat/ui 的彩色 booster 图标（已主动还原 main 版）

---

## [v1.5.3] - 2026-05-28

### 新增 — 同事 D 的 1-20 关 + 4 类玩法机制

在 `cherry/levels-20-from-D` 分支中，以 v1.5.2 主干为基底，采用“只把机制加到我的代码里”的方式合入同事 D 分支内容，避免回退首页/地图/瀑布/结算弹窗等既有能力。

#### 1. 关卡数据
- 替换 `level-001 ~ level-005.json` 为同事 D 版本
- 新增 `level-006 ~ level-020.json`
- 新增 `20关设计-part1.xlsx` 与 `.scripts/gen_20_levels_part1_json.py`
- `chapterId` 按原版资源命名统一为全名：`france` / `argentina`
- `chapters.json` 调整为：法国 1-6，阿根廷 7-20，瑞典 21-80 预留

#### 2. 玩法机制
- `coverTileCount`：随机遮挡 tile，点击先揭开再进槽
- `crowSnatchCount`：黑乌鸦开局掠走底层 tile 到槽位
- `slotLockRight`：锁定最右 N 个收集槽，失败判定使用有效容量
- `goldenTileCount`：金色 tile 叠加生成，点击后按邻居类型触发棋盘全消
- `piggies`：小猪障碍物，遮挡层清空后移除

#### 3. 代码改动
- `LevelModel` / `TileModel` 新增机制字段：`slotCapacity`、`mechanics`、`covered`、`golden`、`PiggyObstacle`
- `BoardManager` 增加乌鸦/遮挡/金色/小猪机制，保留 `setSafeArea` 与 `playFlyToSlot`
- `SlotManager` 增加动态容量、锁槽、按谓词移除槽内 tile、邻居类型查询，保留 `matchedSlotPositions` 与 `getSlotWorldPosition`
- `TileActor` / `SlotItemView` 增加 covered/golden 视觉
- `LevelFlowController` 接入机制驱动，保留 AppFlow、设置入口、瀑布特效、复活逻辑

### 优化 — 原版核心音效

- `match.wav` 替换为原版 `SFX_tile_break_ceramic.wav`
- 核心点击/道具/胜负/BGM 经比对已为原版资源或保持一致：`SFX_tile_click`、`SFX_Click_Pre_Hint`、`SFX_item_shuffle`、`SFX_item_cancel`、`SFX_level_win`、`SFX_level_fail`、`BGM_game`

### 校验

- 1-20 关 JSON 全部合法
- 1-20 关 tile type 无缺失
- 1-20 关 tile 数量全部可被 3 整除
- 脚本 lint 0 错，Cocos 控制台 error 0 条

---

## [v1.5.2] - 2026-05-28

### 新增 — 三消瀑布特效 + 成功失败弹窗 + 复活逻辑

从同事 `feat/ui` 分支合入精选能力，仅引入飞入动效（暂撤）、瀑布特效、音效、结算弹窗，**其余主干代码保持 v1.5.1 不变**。

#### 1. 瀑布喷涌特效 `MatchEffect` v6.3
- 三消瞬间在每张被消除 tile 的槽内位置喷发瀑布碎片
- 5 类粒子叠加：主白瓷砖 shards × 2 档大小 + 沙颗粒 sand + 拉丝光纹 line + 水晶 crystal
- 持续 0.8s 分批均匀掉落，重力 -2475，整体瀑布感
- 顶层 EffectLayer 全屏覆盖（siblingIndex=50），不挡 HUD/Result

#### 2. 结算弹窗 `ResultView` 重做
- 胜利：`result_win_panel.png` 大底图 + 鹦鹉吉祥物 + 星星评分
- 失败：`lose_panel.png` + **复活按钮**（`reviveAndContinue`）
- 复活机制：保留当前棋盘 + 槽位状态，仅重置失败标志继续闯关

#### 3. 飞入动效（暂撤回，留接口备用）
- `TileActor.playFlyToSlot` / `BoardManager.playFlyToSlot` / `SlotManager.getSlotWorldPosition` 三个 API 已植入
- 当前不调用，因与 main 版 `collectTile` 同步隐藏 actor 模型冲突
- 等后续做 collectTile 配合层改造时再启用

### 修复

- **瀑布特效不展示**：9 张 `match_shards/shard_*.png` 的 .meta `userData.type` 从 `texture` → `sprite-frame`，reimport 后生成 spriteFrame 子资源；解决 `resources.load('.../shard_N/spriteFrame', SpriteFrame)` 全部加载失败、`MatchEffect.loaded === false` 永远不喷瀑布的问题
- **MatchEffect.playAt 兜底**：未加载状态下先 preload 完成再自动重试，避免首次三消踩到 preload 边界

### 显式不引入（保持 main）

- ❌ ComboFeedback（"Amazing/Awesome"飞字）
- ❌ 同事的 BoardManager / SlotManager / TileActor / SlotItemView 全量替换
- ❌ 托盘底图 / 堆叠样式 / 前 5 关 icon 替换

### 技术债

- v1.5.1 的 client/dist 历史膨胀问题继续暂缓（用户决定）
- 占位音效仍为合成版（原版资源中无音频文件可参考）

---

## [v1.5.1] - 2026-05-28

### 新增 — 首页 / 设置 / 地图三场景

完整的应用顶层流程：**首页 ↔ 地图 ↔ 关卡 + 设置 / 个人信息弹窗**。

#### 1. 顶层流程控制器 `AppFlowController`
- 接管 Home / Map / Game 三场景切换，持有 SettingsModal 和 ProfileModal 单例
- 自动检测旧版 `LevelFlowController.start()`，无缝接管，**无需手工改 Cocos 场景**
- 监听 `EventKeys.AppOpenSettings`，游戏内 HUD 设置按钮也能打开设置弹窗

#### 2. 首页 `HomeView` 重写
- **背景**：levelbg_argentina（雪山+森林雪景）
- **顶部操作栏**：⚙ 设置 / 🗺 地图 / 💰 金币胶囊（257）/ 🛒 商城（特卖红角标）
- **中央 LOGO**：从录屏抠出 + 蓝天 alpha 透明化（带鹦鹉吉祥物）
- **左侧上**：限时特卖卡（火箭横幅 + 80% OFF 角标 + 倒计时）
- **左侧下**：小猪储钱罐（50 💰）
- **右下**：转盘抽奖（#7 + 倒计时）
- **中央下**：每日种子任务卡（绿色草坪面板 + 苗芽 + 0% 进度条）
- **大关卡按钮**：原版绿色胶囊底图 9-slice 拉伸，「关卡 N」
- **左下头像**：默认鹦鹉，点击打开个人信息弹窗
- 调试开关 `HOME_DEBUG_FORCE_LEVEL_1 = true`，强制显示「关卡 1」（v1.5 仅 1-5 关）

#### 3. 设置弹窗 `SettingsModal`
- 5 个开关：音乐 / 音效 / 语音 / 震动 / 通知（前 4 个真实存盘 localStorage，通知占位）
- 加入我们：Facebook / 朋友邀请（占位）
- 语言（橙色长按钮）/ 客户支持（蓝色长按钮，占位 toast）
- 隐私政策 / 服务条款链接 + 版本号 1.5.1

#### 4. 个人信息弹窗 `ProfileModal`
- 顶部蓝色"个人信息"胶囊 + 红 X 关闭
- 用户名行：圆形头像 + "allenwei"
- 3 个 Tab 切换：
  - **头像**：12 个动物头像 4×3 网格（熊猫/粉猪/鹦鹉/橘猫/哈士奇/考拉等），点击切换 + 绿 ✓ 标记
  - **头像框**：8 个圆环装饰（绿藤可用 + 7 锁定）
  - **联赛**：青铜舞台卡（红幕布 + 猫头鹰 + "当前排名"）
- 底部"确认"大绿按钮，状态持久化到 localStorage
- 关闭后首页头像跟随刷新

#### 5. 地图页 `LevelSelectView` 重写
- **3 章节卡片**纵向滚动：法国 1-12 / 阿根廷 13-80 / 瑞典 81-160
- 每章 5 张精选地标缩略图（从 152 张库中按章节挑选）
- 锁定章节半透明遮罩 + 🔒 标识
- 已通关缩略图带绿色 ✓ 角标
- 顶部返回按钮 + LOGO

#### 6. 章节配置扩展
- `chapters.json` 单章节 → 3 章节
- `ChapterModel` 加 `mapThumbnail` / `flagEmoji` 字段

#### 7. 美术资产 — 全部从原版反编译切图
- **工具**：`split_atlas.py`（numpy + BFS 4-邻接连通分量切图）
- **图集来源**：home0/home1/piggybank/dailyseed/shop1/chaptersmall1/2/3 共 8 张
- **切片成果**：
  - `art/ui/home/` 30 张（按钮底/icon/横幅/种子等）
  - `art/ui/home/avatars/` 12 张（动物头像）
  - `art/ui/map/` 152 张地标缩略图（金门大桥/巴黎/罗马/比萨斜塔/自由女神/富士山等）
- **修复**：`hud_back.png` 水平镜像，箭头方向 ↘ → ↶（与原版一致）

#### 8. HUD 增强
- HUD 顶部加返回 / 设置按钮
- 设置按钮通过 `director.emit(AppOpenSettings)` 转发到 AppFlow

### 文档
- `docs/SCREENS_HOME_SETTING_MAP.md` — 首页/设置/地图 100% 还原方案
- `docs/ATLAS_ASSET_MAPPING.md` — 完整资产切图映射表

### 技术亮点
- **零侵入接管**：旧 Main.scene 无需改组件挂载，LevelFlowController.start() 自动安装 AppFlow
- **状态持久化**：SettingsStore + ProfileStore 抽象，便于将来切 SDK 存档
- **文档驱动**：先写 SCREENS_HOME_SETTING_MAP.md 方案，再实现，确保还原度

### 主要 commit
- `feat(v1.5.1): 首页 / 设置 / 地图三场景 + 个人信息弹窗`
- `assets(v1.5.1): 原版图集切图 173 张 PNG（home/avatars/map）`

### 待 v1.6 补
- 鹦鹉吉祥物 Spine 动画
- 5 个原版圆按钮 icon（设置弹窗音乐/音效/语音/震动/通知）
- 金币系统真实数据层
- 多语言切换、Facebook 分享、朋友邀请等真实接入

---

## [v1.5.0] - 2026-05-28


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
