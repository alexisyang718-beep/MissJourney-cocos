# tile-explorer-cocos

Tile Explorer-like Cocos Creator playable MVP. 当前 `main` 是团队协作基线：一关可玩、竖屏、高保真临时素材、基础遮挡、三消、托盘、BGM/SFX、基础动效。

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

## Rules

1. 不要直接改 `main`，成员统一开 `feat/*` 分支。
2. 导入资源必须同时提交 `.meta` 文件。
3. 不提交 `library/`、`temp/`、`build/`、`profiles/`、`node_modules/`。
4. 禁止微信 zip 覆盖工程；只通过 Git 同步。
