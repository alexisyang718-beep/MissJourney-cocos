# 给 D 的简短 brief（企微/微信发）

复制下面发给 D：

---

```
[Tile Explorer v1.5 任务] 麻烦帮我做关卡设计，10 个关卡，5 个工作日。

【交付物】
1. 10 个关卡 JSON（关 6-15，分 bali/paris 两个章节，各 5 关）
2. 难度曲线表
3. 每关 5 次自测胜率记录

【先做这 3 件】
1. 拉代码：git clone https://github.com/allen615898416-droid/tile-explorer-cocos.git
2. 切分支：git checkout -b feat/levels-v1.5
3. 看完整任务包：docs/BRIEF_FOR_D.md（必看）

【必读文档】（在 docs/ 目录下，按顺序）
- BRIEF_FOR_D.md（你的任务包，覆盖一切）
- COVER_RULES.md（砖块叠放规则，5 条铁律）
- LEVEL_JSON_SCHEMA.md（JSON 字段定义）
- TASK_D.md（你的角色边界）

【参考样本】
assets/resources/config/levels/level-001.json ~ level-005.json
（这 5 关是我做的，照着改 type 和位置就行）

【铁律】
1. tile 总数能被 3 整除
2. layer 0 必须可玩通关
3. 连续两层禁止 100% 完全遮挡
4. 不要改 .ts / .scene / 美术资源
5. 不要直接 push main，走 PR

【第一天必交】
1. 难度曲线终稿表
2. 关 6 完整 JSON + 5 次自测胜率
3. 看完文档后的疑问清单（一次问完）

【卡住超过 1 小时直接找我】

仓库：https://github.com/allen615898416-droid/tile-explorer-cocos
线上效果：https://allen615898416-droid.github.io/tile-explorer-pages/
```

---

## 配套：D 提的常见问题预设答案

以下问题预设答案，免得 D 反复问：

### Q1：可用的 tile 类型有哪些？

A：看 `assets/resources/config/game/tile-types.json`，共 29 种：
apple, cherry, lemon, watermelon, kiwi, peach, flower_pink, flower_yellow, iris, leaf, ice, bolt, grape, carrot, fire, battery_blue, chili, eggplant, flower_orange, flower_purple, gem_purple, ginkgo, kettle, kiwi_half, leaf_green, mango, mangosteen, snowflake

### Q2：可用的砖底有哪些？

A：3 种 — `base_white`、`base_marble`、`base_fluff`

### Q3：可用的背景有哪些？

A：5 张 — `levelbg_france`、`levelbg_argentina`、`levelbg_sweden`、`levelbg_china_ny`、`levelbg_christmas`

### Q4：怎么测试我写的关卡？

A：把 JSON 放到 `assets/resources/config/levels/` 后，打开 Cocos Creator，预览 → HUD 上有跳关箭头，点到对应关。

### Q5：Cocos Creator 怎么装？

A：去 https://www.cocos.com/creator 下 3.8.8 版本，或用 Cocos Dashboard 装。

### Q6：什么是"轴对称布局"？

A：参考 level-002.json：tiles 数组里同一类 type 摆在 (r, c) 和 (r, cols-1-c) 镜像位置，左右对称。

### Q7：layer 1 在哪个角？

A：默认右下角。layer 1 (r, c) 视觉上压在 layer 0 (r, c) 的右下 1/4 区域。

### Q8：tile 数不能被 3 整除怎么办？

A：补 / 删几张同 type 的 tile 凑齐。每个 type 的总数也必须能被 3 整除。

### Q9：JSON 字段不够用想加新字段？

A：不能自己加，找 Allen 改 schema（5 分钟搞定）。

### Q10：我可以用未在文档列出的新 tile 类型吗？

A：不能。要新 type 找 C 画 + 加到 tile-types.json。
