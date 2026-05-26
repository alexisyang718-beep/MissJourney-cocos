# Tile Explorer Cocos 团队交接与 TODO

## 当前 main 状态

仓库：`https://github.com/allen615898416-droid/tile-explorer-cocos`

当前 `main` 已包含一关高保真 MVP：

- Cocos Creator `3.8.8`
- 竖屏基准 `1080 x 1920`
- `assets/scenes/Main.scene` 为主场景
- 背景临时使用拆包素材，后续上线前替换原创资产
- 已接入一关可玩闭环：点击牌 -> 进入顶部托盘 -> 三张同类消除 -> 清空胜利 / 托盘满失败
- 底部道具按钮已先用拆包正式图标占位

## 开工前操作

```bash
git clone https://github.com/allen615898416-droid/tile-explorer-cocos.git
cd tile-explorer-cocos
```

已有仓库的成员执行：

```bash
git checkout main
git pull origin main
```

然后按自己的角色开分支，不要直接改 `main`。

## 分支与目录边界

| 角色 | 分支 | 负责目录 | 第一阶段任务 |
|---|---|---|---|
| A | `main` / `chore/*` | `core/`、`data/`、`game/flow/`、`Main.scene`、集成 | 守 main、合并、定接口 |
| B | `feat/game-board-slot` | `assets/scripts/game/board/`、`slot/`、`booster/` | 优化棋盘、托盘、三消、遮挡、道具逻辑 |
| C | `feat/ui-polish` | `assets/scripts/ui/`、`assets/prefabs/ui/` | 优化 HUD、托盘、底部道具、结算 UI |
| D | `feat/config-levels` | `assets/resources/config/`、`docs/test/`、`tools/` | 扩展关卡 JSON、测试清单、验收脚本 |

## 当前 A 已完成

- 工程骨架
- GitHub 仓库
- Cocos MCP 插件
- `Main.scene`
- 一关 MVP
- 拆包背景与 Tile 图标接入
- 顶部托盘
- 底部道具按钮
- 基础三消逻辑
- 基础胜负逻辑

## 当前已知限制

1. 当前素材仅用于内部原型验证，上线前必须替换原创资产。
2. 遮挡规则为了保证 MVP 可玩，暂时简化；B 后续需要补真实遮挡判定。
3. 当前只有 `level-001.json`，D 需要扩展至少 10 关。
4. 道具按钮有图标，但 Hint / Shuffle / Undo 只是最小逻辑，B 需要补交互反馈。
5. 暂不考虑广告系统、IAP、商业化 SDK。

## B 的 TODO

优先级从上到下：

1. 修正并固化 Tile 点击命中，不允许出现“点哪里都是同一张牌”。
2. 完善托盘逻辑：
   - 进入托盘排序
   - 同类 3 张自动消除
   - 满 7 格失败
   - 撤回只撤回最后一张未消除牌
3. 恢复合理遮挡规则：
   - 被上层牌覆盖时不可点击
   - 只允许裸露牌进入托盘
4. 优化道具：
   - Hint 高亮可点击且最优的一张牌
   - Shuffle 只洗未进入托盘、未消除的牌
   - Undo 正确恢复原位置与遮挡状态
5. 补基础动效：点击缩放、飞入托盘、三消淡出。

## C 的 TODO

1. 托盘样式继续贴近原版：边框、阴影、空格深度。
2. 牌面样式继续贴近原版：厚度、投影、圆角、图标大小。
3. 底部道具按钮做成原版锁定态：灰色圆盘 + 锁 + 数量角标。
4. 结算页做基础胜利/失败弹窗。
5. 移除所有工程化文案，只保留玩家可见 UI。

## D 的 TODO

1. 基于 `level-001.json` 扩展 `level-002.json` ~ `level-010.json`。
2. 每关牌数必须是 3 的倍数。
3. 所有 `type` 必须存在于 `tile-types.json`。
4. 每天验收 `main`：
   - Cocos 能打开
   - `Main.scene` 能预览
   - 第一关能点击
   - 三张同类能消除
   - 能胜利/失败
5. 在 `docs/test/` 维护测试记录。

## 合并规则

1. 不允许直接 push `main`。
2. 每个分支只做一个任务。
3. 做完后 push 自己分支，把分支名发给 A。
4. A 本地检查可运行后再合并到 `main`。
5. Cocos 场景文件 `assets/scenes/Main.scene` 默认只由 A 改，其他人不要直接改。
