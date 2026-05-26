# Team Rules

## 0. 给成员 AI 的最高规则

每个成员把本文件发给自己的 AI。AI 在改代码前必须先判断：**本次要改的文件是否在当前角色白名单内**。

如果不在白名单内：

```text
停止修改 -> 告诉成员需要找 A 确认 -> 不要擅自改文件
```

禁止 AI 做这些事：

1. 不要直接改 `main`。
2. 不要改其他角色目录。
3. 不要顺手重构无关文件。
4. 不要全局格式化。
5. 不要删除 `.meta`。
6. 不要提交 `library/`、`temp/`、`build/`、`profiles/`、`node_modules/`。
7. 不要微信 zip 覆盖工程。
8. 不要修改 `extensions/cocos-mcp-server/`，除非 A 明确要求。

## 1. Branches

- `main`: stable branch, merged only by A.
- `feat/*`: feature branches for B/C/D.
- `chore/*`: project setup or architecture changes by A.
- `spike/*`: experiments and prototypes.

## 2. 文件白名单

### A：主框架 / 集成 / 主程

A 可以改：

```text
README.md
package.json
tsconfig.json
assets/scenes/Main.scene
settings/
assets/scripts/core/
assets/scripts/data/models/
assets/scripts/data/repositories/
assets/scripts/game/flow/
docs/
```

A 负责：

- 维护 `main` 稳定。
- 合并 B/C/D 分支。
- 管理跨模块接口。
- 改 `Main.scene` 和工程配置。
- 决定是否接受跨目录改动。

### B：核心玩法 / 玩法主程

B 只能改：

```text
assets/scripts/game/board/
assets/scripts/game/slot/
assets/scripts/game/booster/
assets/prefabs/tile/
```

B 不要改：

```text
assets/scenes/Main.scene
settings/
assets/scripts/core/
assets/scripts/data/
assets/scripts/game/flow/
assets/scripts/ui/
assets/resources/config/
assets/resources/art/
assets/resources/audio/
docs/TEAM_HANDOFF.md
docs/TEAM_RULES.md
```

如果 B 发现需要新增事件、改数据模型、改关卡 JSON、改 UI 表现：先告诉 A，由 A 决定接口或拆任务。

### C：UI / 视觉 / 动效

C 只能改：

```text
assets/scripts/ui/
assets/prefabs/ui/
assets/prefabs/popup/
assets/resources/art/
```

C 不要改：

```text
assets/scenes/Main.scene
settings/
assets/scripts/core/
assets/scripts/data/
assets/scripts/game/board/
assets/scripts/game/slot/
assets/scripts/game/booster/
assets/scripts/game/flow/
assets/resources/config/
assets/resources/audio/
docs/TEAM_HANDOFF.md
docs/TEAM_RULES.md
```

如果 C 需要玩法状态、棋盘数据、托盘数据：不要直接改 B/A 文件，先让 A 暴露接口。

### D：关卡 / 配置 / 音频 / QA

D 只能改：

```text
assets/resources/config/
assets/resources/audio/
assets/scripts/tools/
docs/test/
```

D 不要改：

```text
assets/scenes/Main.scene
settings/
assets/scripts/core/
assets/scripts/data/models/
assets/scripts/data/repositories/
assets/scripts/game/
assets/scripts/ui/
assets/resources/art/
docs/TEAM_HANDOFF.md
docs/TEAM_RULES.md
```

如果 D 需要新增字段到关卡 JSON：先写在 `docs/test/` 或发给 A，由 A 改 schema / model / repository。

## 3. `.meta` 规则

Cocos 资源必须带 `.meta`：

```text
新增 / 替换 png、wav、json、prefab、scene 时，对应 .meta 必须一起提交。
```

但不要手动乱改已有 `.meta`。如果只是代码改动，不应该出现大量 `.meta` 变化。

## 4. 提交前检查

每个成员提交前，把下面结果发给 A：

```bash
git status --short
git diff --stat
```

并说明：

```text
角色：B/C/D
分支：feat/xxx
改动文件：
预览结果：Pass / Fail
是否触碰非白名单文件：是 / 否
```

如果 `git status --short` 里出现非白名单文件，先不要提交，找 A 确认。

## 5. 合并规则

1. 成员只 push 自己分支。
2. A 只合并白名单内的改动。
3. A 合并前必须本地预览。
4. `main` 必须每天保持 Cocos 可打开、`Main.scene` 可预览。
