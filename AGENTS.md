# Agent Onboarding

> 给 AI 助手（Claude / Cursor / Copilot / CodeBuddy 等）的项目元信息。
> 进入项目第一步先读这个文件。

---

## 项目快速理解

- **类型**：Cocos Creator 3.8.8 三消解谜游戏
- **设计分辨率**：1080×1920（竖屏）
- **语言**：TypeScript
- **主仓库**：https://github.com/allen615898416-droid/tile-explorer-cocos
- **线上 H5**：https://allen615898416-droid.github.io/tile-explorer-pages/
- **Pages 仓库**：https://github.com/allen615898416-droid/tile-explorer-pages（构建产物分发）

---

## 当前状态（每次发版必须同步更新）

| 项 | 值 |
|---|---|
| 主干 | v1.5.3（已发线上 H5） |
| 开发分支 | `merge/feat-ui-full-v1.5.5`（含 feat/ui 全量 + 体验收敛） |
| 最新 commit | 见 `git log -1` |

完整变更：[CHANGELOG.md](./CHANGELOG.md)

---

## 关键代码文件

| 路径 | 职责 |
|---|---|
| `assets/scripts/game/flow/LevelFlowController.ts` | 关卡内核心流程（点击 / 飞入 / 三消 / 复活 / 结算） |
| `assets/scripts/game/flow/AppFlowController.ts` | 顶层场景切换（首页 / 地图 / 关卡） |
| `assets/scripts/game/board/BoardManager.ts` | 棋盘管理（layout / 渲染 / 4 类机制：cover/crow/golden/piggy） |
| `assets/scripts/game/board/TileActor.ts` | 单块 tile 视觉 + 飞入动效 |
| `assets/scripts/game/slot/SlotManager.ts` | 收集槽（hub）逻辑 + 抖动 + 同类聚拢 + 重排动画 |
| `assets/scripts/ui/home/HomeView.ts` | 首页 |
| `assets/scripts/ui/level-select/LevelSelectView.ts` | 地图页 |
| `assets/scripts/ui/hud/HudView.ts` | 关卡内 HUD |
| `assets/scripts/ui/result/ResultView.ts` | 胜负结算弹窗 |
| `assets/scripts/ui/effects/MatchEffect.ts` | 三消瀑布特效 |
| `assets/scripts/ui/effects/SequenceFrameRenderer.ts` | 序列帧动画播放器 |
| `assets/resources/config/levels/level-XXX.json` | 关卡数据（已有 1-20 关） |
| `assets/resources/config/game/chapters.json` | 章节配置（法国 1-6 / 阿根廷 7-20 / 瑞典 21-80） |

---

## 关键约定

### 分支与版本
- 主干 `main` 是已发布到线上的代码，**不能直接改 main**
- 新功能在 `feat/*` 或 `merge/*` 分支开发
- 版本号 `v1.X.Y`：大版本（X）= 重大功能，小版本（Y）= bug fix
- 每次发版前：1) 更新 `CHANGELOG.md` 2) 打 git tag 3) 合主干

### 资源管理
- 所有资源必须提交 `.meta` 文件
- `library/` `temp/` `build/` `profiles/` `node_modules/` 都在 `.gitignore`
- 大资源（如 spine_seq）合主干前必须确认大小，避免仓库膨胀

### 关卡数据
- `cols/rows/layers` 在 LevelModel 顶层
- `mechanics` 子对象包含：`coverTileCount`, `crowSnatchCount`, `goldenTileCount`, `slotLockRight`, `piggies`
- golden tile 在运行时由 `applyLevelMechanicsBeforeBoard` 动态加入 `level.tiles`，会推高 `level.layers`
- 同位置（同 row, col, layer）的多张 tile 通过扇形错位 ±10px 显示

---

## 开发铁律（必须严格遵守）

1. **修改前** 先读 `CHANGELOG.md` 当前版本，理解上下文
2. **不能擅自合主干**：合 main / push origin main / 打 tag 都需要用户明确指令
3. **不能擅自部署**：fly deploy / Cocos Build wechatgame / 同步 tile-explorer-pages 都需要用户明确指令
4. **每次发版** 必须更新 `CHANGELOG.md` 和 `README.md` 顶部"📌 当前状态"
5. **关键节点必须停顿**：分析方案→停 / 修改代码→停 / 推送前→停 / 部署前→停
6. **移动端优先**：UI / 交互 / 视觉以移动端体验为第一标准

---

## 常见任务速查

### 新增关卡
1. 添加 `assets/resources/config/levels/level-XXX.json`
2. 更新 `chapters.json` 的 `levelRange`
3. 更新 `HudView.ts` 的 `DEBUG_LEVEL_MAX`
4. 更新 `AppFlowController.ts` 的 `HOME_LEVEL_MAX`

### 调试跳关
- 顶部 HUD 调试箭头 ◀▶（`HudView.DEBUG_LEVEL_SWITCHER = true`）
- 上限 `DEBUG_LEVEL_MAX`（v1.5.5 = 20）

### Cocos 编辑器预览
- 点 Cocos 工具栏 ▶ 按钮，会启动 http://localhost:7456/ 浏览器预览
- 预览出错可看 `temp/logs/project.log`

### 微信小游戏构建
- 项目 → 构建发布 → 平台选"微信小游戏" → 输出到 `build/wechatgame`
- 微信开发者工具加载 `build/wechatgame` 目录

---

## 已知边界条件

1. **窗口比例非 9:16 时** `view.getVisibleSize().width` 可能 > 设计宽 1080，棋盘渲染需要 `Math.min(designWidth, visibleSize.width)` 兜底
2. **layer 错位是单方向（+ stagger）**，棋盘居中时需反向预扣 `(layers-1)*stagger/2`
3. **golden tile 通过 row+0.5 / col-0.5 / layer+1** 实现"覆盖目标 tile"的视觉效果
4. **ProgressRepository** 用 localStorage 存档；微信小游戏 / Native 环境需要替换为 wx.setStorageSync 或 SDK
5. **DOM API 慎用**：`document.querySelector` / `localStorage` 在微信小游戏 / Native 不可用，应优先用 Cocos 引擎 API（`input.on` / 持久化 SDK）

---

## 联系

主要贡献者：Allen（GitHub allen615898416-droid）
