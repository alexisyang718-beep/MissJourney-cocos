# tile-explorer-cocos

Tile Explorer-like Cocos Creator playable MVP. 一关可玩、竖屏、高保真临时素材、基础遮挡、三消、托盘、BGM/SFX、基础动效。

---

## 📌 当前状态

| 项 | 值 |
|---|---|
| **主干版本** | v1.5.3（已发线上 H5） |
| **开发分支** | `merge/feat-ui-full-v1.5.5` |
| **完整变更记录** | [CHANGELOG.md](./CHANGELOG.md) |
| **AI 协作约定** | [AGENTS.md](./AGENTS.md) |
| **架构文档** | [TileMatch_Developer_Handbook.md](../TileMatch_Developer_Handbook.md) |

线上：https://allen615898416-droid.github.io/tile-explorer-pages/

### 最近大版本

- **v1.5.5**（开发中）— 合入 feat/ui 全量（序列帧动画 / 槽抖动 / 飞入动效 / Combo 飞字）+ 体验收敛（砖块阴影删除 / 间隙 0.96 / 多层关卡居中修正）
- **v1.5.3** — 1-20 关 + 4 类玩法机制（cover / crow / golden / piggy）+ slotLockRight + 原版瓷砖音效
- **v1.5.2** — 三消瀑布特效 v6.3 + 结算弹窗 + 复活逻辑
- **v1.5.1** — 首页 / 设置 / 地图三场景 + 个人信息弹窗
- **v1.5.0** — 三消碎片瀑布特效初版

---

## Quick Start

```bash
git clone https://github.com/allen615898416-droid/tile-explorer-cocos.git
cd tile-explorer-cocos
git checkout main
git pull --rebase origin main
git checkout -b feat/your-task-name
```

用 Cocos Creator `3.8.8` 打开项目根目录，打开 `assets/scenes/Main.scene`，点击 Preview / Browser 预览。

## Engine

- Cocos Creator: `3.8.8`
- Language: TypeScript
- Design Resolution: `1080 x 1920`
- Main Scene: `assets/scenes/Main.scene`

## Docs

- 团队交接：`docs/TEAM_HANDOFF.md`
- 分支和文件边界：`docs/TEAM_RULES.md`
- 当前任务板：`docs/TASK_BOARD.md`
- 模块接口：`docs/API_CONTRACT.md`
- 关卡配置：`docs/LEVEL_JSON_SCHEMA.md`
- QA 清单：`docs/test/QA_CHECKLIST.md`

## Team Roles

- A: architecture, core contracts, integration, main branch owner
- B: game logic under `assets/scripts/game/`
- C: UI flow under `assets/scripts/ui/`
- D: config, audio, tools, test docs under `assets/resources/config/`, `assets/resources/audio/`, `assets/scripts/tools/`, `docs/`

## Android 构建配置（广告）

> **如果构建出的 APK 没有广告，一定是构建面板没配 AdMob。**

构建 Android APK 时，必须在 Cocos Creator 构建面板完成以下配置：

1. **项目 → 构建发布 → Android 平台**，展开底部 **Google AdMob** 扩展配置
2. 勾选 ✅ **EnableAdMob**
3. 填入 **Application ID**：

```
ca-app-pub-3692744985870171~5715389939
```

4. 构建完成后，`BuildTaskAndroid` 会自动将此 ID 写入 `AndroidManifest.xml` 的 `<meta-data>` 标签

**不配这个 ID，AdMob SDK 初始化失败，所有广告位都不会加载。**

广告位 ID 已硬编码在 `assets/scripts/core/AdManager.ts`，不需要额外配置。

---

## Rules

1. 不要直接改 `main`，成员统一开 `feat/*` 分支。
2. 导入资源必须同时提交 `.meta` 文件。
3. 不提交 `library/`、`temp/`、`build/`、`profiles/`、`node_modules/`。
4. 禁止微信 zip 覆盖工程；只通过 Git 同步。
5. 每次发版前必须更新 `CHANGELOG.md` + 打 git tag `v1.X.Y`。

