# RELEASE b06bdfa · 2026-05-29

## 概览

| 项 | 值 |
|---|---|
| Commit | `b06bdfa` (full: `b06bdfae5bc5474ed2e09dd2fb30d33cbef4191a`) |
| 分支 | `feat/ui` |
| 日期 | 2026-05-29 10:33 (+0800) |
| 主题 | chore(asset): spine_seq 瘦身 633MB→37MB 入 git, 删除规则固化 |
| 改动文件 | 532 个 (≈700 张 PNG + 元数据 + 4 个文档/脚本) |
| 行数 | +13864 / -5 |
| 推送状态 | ⏳ 准备 push (本文档跟随 commit 一起发布) |

## 推送时间 / 分支 / 推送类型

- **推送目标**：`origin/feat/ui`
- **推送类型**：fast-forward
- **本地 ahead**：11 commit (b06bdfa, 8fcf923, 154764d, d2f324e, 7bd0f11, 71df806, dc513ea, fa1bddb, e4bb843, a56780b, 874ae7c)
- **本地 behind**：0

## 远程旧/新 HEAD

| | 旧 | 新 |
|---|---|---|
| `origin/feat/ui` | `fa1bddb` (远程旧版本，远落后于本地) | `b06bdfa` (本次 push 后) |
| `origin/main` | `8f39b7a` | `8f39b7a` (不动) |

## 改动统计

```
 532 files changed, 13864 insertions(+), 5 deletions(-)
```

主要分布：
- **PNG 序列帧入库**：~700 张 PNG + 同名 .meta，共 11 个动画资源目录
- **代码改动**：`assets/scripts/ui/effects/SpineAnimRegistry.ts` (-2 LOSE_THORN_* 常量)
- **配置改动**：`.gitignore` (-spine_seq 排除, +backup/ 排除)
- **新增文档**：`docs/releases/RELEASE_8fcf923_2026-05-29.md` (253 行，给 A 的合并参考)

## 改动分类清单

### 1. spine_seq 资源瘦身入库（主体）

**保留 11 个资源 / 12 条动画**（37 MB）：

| 资源目录 | 用途 | 调用位置 |
|---|---|---|
| `ClearCelebrateBottom/Celebration` | 胜利庆祝 | `ResultView.renderWin` + `ComboFeedback.case 2` |
| `FlowerInFullBloom/Appera` | 花朵盛开 | `ResultView.renderWin` (3-5 处随机) + `ComboFeedback.case 3` |
| `GoldenPig/loop` | 首页右侧金猪角标 | `HomeView.buildSideCards` |
| `Logo/Appear` | 首页 Logo | `HomeView.buildLogo` (5 秒重播) |
| `NewFinishedCountTwoBirds/IdleTwoBirdsShortVer` | 双鸟 idle | `ComboFeedback.case 4` |
| `ReviveSorrowBird/Cry` | 死亡画面哭鸟 | `ResultView.renderLose` (缩 85%, y=620) |
| `SunsetIsland/Appera` | 夕阳岛屿 | `ComboFeedback.case 0` |
| `TakePhoto/Appera` | 拍照 | `ComboFeedback.case 5` |
| `Tile2DailySpinHomeEntrance/Idle` | 首页转盘角标 | `HomeView.buildSideCards` |
| `Trumpet/Appear` | 喇叭出现 | `ResultView.renderWin` |
| `wellDone3Bird/WellDone` | Well Done 3 鸟 | `ComboFeedback.case 1` |

**删除范围（已在上一次 rm，本 commit 入库 = 没了）**：
- 47 个未用资源整目录 ≈ 508 MB
- 5 个用到资源里的未用动画 ≈ 64 MB
- 总瘦身：633 MB → 37 MB（94% 节省）

### 2. Thorn 资源退役

| 资源 | 处理 |
|---|---|
| `Thorn_bottom` (1.6 MB) | 移到 `backup/2026-05-29-1025/`（不入 git） |
| `Thorn_top` (1.5 MB) | 同上 |
| `LOSE_THORN_BOTTOM` 常量 | `SpineAnimRegistry.ts` 删除 |
| `LOSE_THORN_TOP` 常量 | `SpineAnimRegistry.ts` 删除 |

原因：用户 2026-05-28 21:45 决定删除死亡画面上下两条荆棘 spine 调用，资源已无引用。

### 3. .gitignore 调整

```diff
- # Spine PNG 序列帧 (615MB, 不进 git, 本地保留)
- assets/resources/spine_seq/
- assets/resources/spine_seq.meta
+ # Spine PNG 序列帧
+ # (2026-05-29 瘦身: 633MB → 38MB, 14 个资源 14 条动画, 已入 git)
+ # 旧规则: assets/resources/spine_seq/ 整目录排除, 已废弃

+ backup/
```

### 4. 删除规则固化（项目长期规则）

写入位置：
- 项目级：`.workbuddy/memory/MEMORY.md`
- 跨项目级：`~/.workbuddy/MEMORY.md`

规则要点：
- 所有"删除"改为「移到 `backup/<YYYY-MM-DD-HHMM>/`」时间戳子目录
- 同一分钟内多次删除合并到同一目录
- `backup/` 永不上传，仅供本地查找/恢复
- 命令模板：`TS=$(date +%Y-%m-%d-%H%M) && mkdir -p backup/$TS && mv <target> backup/$TS/`
- 例外：`/tmp`、`.workbuddy/tmp`、构建产物 (`library/`/`build/`/`dist/`) 仍可直接 `rm`

### 5. 发布文档

- `docs/releases/RELEASE_8fcf923_2026-05-29.md` (253 行)
  给 A（主线维护者）用作合并评估参考，包含 10 个 commit 列表 + 99 文件改动 + 7 大功能详细说明 + 4 文件冲突解决记录 + 风险点。

- `docs/releases/RELEASE_b06bdfa_2026-05-29.md` (本文件)
  本次发布说明。

## 核心功能 / Bug 修复（用户视角）

### 用户感知改进
1. **资源同步风险消除**：之前 Cocos 工程拉下来后必须从同步盘单独取 615MB spine 资源才能跑（控制台一堆 `[SeqFrame] load failed`）；现在 37MB 直接入 git，A 同事 / B 同事 / D 同事 `git pull` 即可一切正常运行。
2. **删除规则统一**：以后所有 AI / 人工删除资源、脚本、配置都走 `backup/` 时间戳目录，可全量回溯，不再误删丢失。

### 内部清理
- spine_seq/ 目录从 4084 PNG 缩到 ~700 PNG（仅保留 14 条实际播放的动画帧）
- Thorn 上下荆棘 spine 资源退役（功能已先于资源被用户删除）

## 未推送内容（.gitignore 排除项）

| 路径 | 说明 |
|---|---|
| `backup/` | 删除资源备份（`2026-05-29-1025/Thorn_bottom`, `Thorn_top` 共 3.1 MB） |
| `node_modules/` | npm 依赖 |
| `library/`, `build/`, `temp/`, `local/` | Cocos 编译产物 |
| `assets/scripts/tools/_atlas_out/` | 图集切图临时输出 |
| `*.log`, `.DS_Store` | 系统/工具临时文件 |

## 本地备份保险

| Tag | 指向 | 用途 |
|---|---|---|
| `backup/feat-ui-pre-merge-2026-05-29` | `154764d` | 8fcf923 merge 前的 feat/ui HEAD |
| `backup/feat-ui-pre-merge-main-2026-05-27` | `71df806` | 上一次 merge 前 |
| `backup/feat-ui-before-reset-2026-05-27` | — | 更早期备份 |

`backup/2026-05-29-1025/`（本地目录）：
- Thorn_bottom (1.6 MB) + Thorn_top (1.5 MB) 完整 PNG 序列

## 预览 / 验证方式

### 1. Cocos 编辑器验证

```
打开 Cocos Creator 3.8.8 → 项目 tile-explorer-cocos → feat/ui
进入 Main.scene → 启动场景
```

**预期效果（与 b06bdfa 之前一致，仅资源量级缩水）**：

- [ ] 首页 Logo 每 5 秒播一次 Appear 动画（不再有 Loop 切换）
- [ ] 首页右侧金猪 + 转盘角标动画正常播放
- [ ] 进关卡：开局瓷砖从屏幕外稀里哗啦下落（1.3s 内全部到位）
- [ ] 三消触发：随机播 6 选 1 的 spine 动画（SunsetIsland / wellDone3Bird / ClearCelebrateBottom 左右镜像 / FlowerInFullBloom / NewFinishedCountTwoBirds / TakePhoto）
- [ ] 死亡：弹框上方哭鸟（缩 85%），无上下两条荆棘 spine（**已废弃**）
- [ ] 胜利：Trumpet 喇叭 + FlowerInFullBloom 3-5 处随机 + ClearCelebrateBottom 左右镜像
- [ ] 用 shuffle 道具：瓷砖顺时针漩涡飞向中心 → 停留 0.2s → 散落归位（0.7s 总时长，含中心黑色径向渐变圆球 + 棋盘扭曲抖动）

### 2. Git 验证

```bash
git fetch origin
git checkout feat/ui
git log --oneline -3
# 应看到:
# b06bdfa chore(asset): spine_seq 瘦身 633MB→37MB 入 git, 删除规则固化
# 8fcf923 merge: pull origin/main into feat/ui (1-20 关 + 4 类玩法 + shuffle 漩涡动效)
# 154764d feat(ui): hub槽排序动画+抖动+开局下落动画+死亡画面瓷砖实时化

du -sh assets/resources/spine_seq/
# 应输出 37M
```

---

**作者**：Ivan（feat/ui 维护者）
**生成时间**：2026-05-29 10:39
