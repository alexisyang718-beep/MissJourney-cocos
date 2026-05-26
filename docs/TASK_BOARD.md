# Task Board

| Role | Branch | Task | Status |
|---|---|---|---|
| A | `chore/framework-events` | 主流程状态机、事件边界、合并集成、每日 main 稳定 | doing |
| B | `feat/core-gameplay-rules` | 点击命中、遮挡规则、托盘、三消、道具逻辑 | todo |
| C | `feat/visual-polish-motion` | HUD、托盘、Tile 表现、底部道具、结算、飞入/消除动效 | todo |
| D | `feat/levels-audio-qa` | level-002~010、配置校验、音频清单、QA 回归记录 | todo |

## Merge Order

```text
B 玩法稳定 -> C 表现升级 -> D 关卡扩展 -> A 集成验证 -> main
```
