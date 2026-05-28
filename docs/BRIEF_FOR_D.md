# 给 D 的关卡设计任务包（v1.5）

> 发件人：Allen（A 主程）
> 日期：2026-05-28
> 截止：[填日期]
> 工作量预估：5 个工作日
> 交付物：10 个 level json 文件 + 难度曲线表

---

## 一、你要做什么

**用现有引擎能力，给我交付 v1.5 的 10 个新关卡 JSON（关 6 ~ 关 15）。**

- 不写代码、不改美术、不改 UI
- 只写 JSON + 一份难度曲线表 + QA 自测记录
- 所有交付物提交到 git 分支 `feat/levels-v1.5`，PR 给我合并

---

## 二、必读文档（先看再写）

按顺序看：

1. **`docs/COVER_RULES.md`** ⭐ — 砖块叠放规则、5 条铁律、引擎能力清单
2. **`docs/LEVEL_JSON_SCHEMA.md`** — JSON 字段定义
3. **`docs/TASK_D.md`** — 你的角色、白名单、协作规则
4. **`assets/resources/config/levels/level-001.json` ~ `level-005.json`** — 我做的 5 个参考样本

文档读完前**不要写代码**。有疑问列出来一次问我。

---

## 三、章节规划（v1.5 范围）

| Chapter ID | 名称 | 关卡范围 | 视觉主题 | 推荐 tile 主类型 |
|---|---|---|---|---|
| fuji | 富士山 | 1-5 | 已完成 ✅ | flower_pink, flower_purple, leaf, ginkgo, kiwi, peach, lemon, iris |
| **bali** | **巴厘岛** | **6-10** | 热带 / 椰子 / 海洋 | mango, kiwi_half, mangosteen, leaf_green, flower_orange |
| **paris** | **巴黎** | **11-15** | 法国 / 甜品 / 优雅 | flower_yellow, gem_purple, kettle, cherry, grape |

> 章节背景图：v1.5 暂时复用 `levelbg_france.jpg` / `levelbg_argentina.jpg` / `levelbg_sweden.jpg`，C 后续会补真实素材，你不用管。

---

## 四、可用资源清单

### 4.1 全部 tile 类型（共 29 种，写 `type` 字段时只能用这些 id）

| id | 中文名 | 主色 | id | 中文名 | 主色 |
|---|---|---|---|---|---|
| `apple` | 苹果 | 红 | `flower_purple` | 紫花 | 紫 |
| `cherry` | 樱桃 | 红 | `gem_purple` | 紫宝石 | 紫 |
| `lemon` | 柠檬 | 黄 | `ginkgo` | 银杏 | 黄 |
| `watermelon` | 西瓜 | 红 | `kettle` | 水壶 | 绿 |
| `kiwi` | 猕猴桃 | 绿 | `kiwi_half` | 半个猕猴桃 | 绿 |
| `peach` | 桃子 | 粉 | `leaf_green` | 绿叶 | 绿 |
| `flower_pink` | 粉花 | 粉 | `mango` | 芒果 | 黄 |
| `flower_yellow` | 万寿菊 | 黄 | `mangosteen` | 山竹 | 紫 |
| `iris` | 紫鸢尾 | 紫 | `snowflake` | 雪花 | 蓝 |
| `leaf` | 银杏叶 | 绿 | `grape` | 葡萄 | 紫 |
| `ice` | 冰块 | 蓝 | `carrot` | 胡萝卜 | 橙 |
| `bolt` | 雷电 | 黄 | `fire` | 火 | 黄 |
| `battery_blue` | 蓝电池 | 蓝 | `chili` | 辣椒 | 红 |
| `eggplant` | 茄子 | 紫 | `flower_orange` | 橙花 | 橙 |

### 4.2 砖底（`tileBase` 字段）

| id | 风格 | 用法建议 |
|---|---|---|
| `art/tile_base/base_white` | 纯白 | 浅色基础 |
| `art/tile_base/base_marble` | 大理石 | 章节中段 / 优雅 |
| `art/tile_base/base_fluff` | 毛绒 | 章节 boss / 特殊关 |

### 4.3 背景（`background` 字段）

| 路径 | 章节复用 |
|---|---|
| `art/bg/levelbg_france` | fuji（已用） |
| `art/bg/levelbg_argentina` | bali 推荐 |
| `art/bg/levelbg_sweden` | bali 备选 |
| `art/bg/levelbg_china_ny` | paris 备选 |
| `art/bg/levelbg_christmas` | paris 备选 |

### 4.4 道具（`boosters.json`）

当前每关默认：undo 2 / hint 2 / shuffle 2。如果你想关卡 boss 改成 1/1/1，告诉我加 schema 字段。

---

## 五、5 条设计铁律（违反就退回重做）

详见 `docs/COVER_RULES.md` 第 3 节，**速查版**：

1. **tile 总数能被 3 整除**（30/33/36/...）
2. **layer 0 必须可玩通关**（不能被 layer 1 全压死）
3. **连续两层禁止 100% 完全遮挡**（设计时心算覆盖率）
4. **上层只占下层 1/4 角**（stagger = tileSize/2 半格错位，自然落 1 个角）
5. **轴对称布局优先**（左右对称 / 上下对称视觉更稳定）

---

## 六、难度曲线（建议表）

| 关 | 章节 | tile 数 | layers | 推荐 type 数 | 设计意图 |
|---|---|---|---|---|---|
| 6 | bali | 30 | 2 | 5 | 新章节松弛，参照关 1 |
| 7 | bali | 36 | 2 | 6 | 引入新 tile 类型 |
| 8 | bali | 45 | 2 | 6 | 提升密度 |
| 9 | bali | 54 | 3 | 7 | 引入 layer 2 |
| 10 | bali | 60 | 3 | 8 | 章节 boss |
| 11 | paris | 36 | 2 | 5 | 新章节松弛 |
| 12 | paris | 45 | 2 | 6 | - |
| 13 | paris | 54 | 3 | 7 | - |
| 14 | paris | 66 | 3 | 8 | - |
| 15 | paris | 75 | 3 | 9 | 全局 boss |

> 你可以微调 ±10 张 tile，但 **必须保持 ≡ 0 (mod 3)** 且**单调递增**。

---

## 七、JSON 模板（复制改）

```json
{
  "id": 6,
  "name": "Level 6",
  "difficulty": 2,
  "chapterId": "bali",
  "rows": 5,
  "cols": 5,
  "layers": 2,
  "background": "art/bg/levelbg_argentina",
  "tileBase": "art/tile_base/base_white",
  "masked": [
    [0, 0],
    [0, 4],
    [4, 0],
    [4, 4]
  ],
  "tiles": [
    { "id": "L006_T001", "type": "mango",       "row": 0, "col": 1, "layer": 0 },
    { "id": "L006_T002", "type": "kiwi_half",   "row": 0, "col": 2, "layer": 0 },
    { "id": "L006_T003", "type": "mango",       "row": 0, "col": 3, "layer": 0 }
    /* ... 共 30 张，能被 3 整除 ... */
  ]
}
```

**ID 规范**：`L<关号3位>_T<序号3位>`（例：`L006_T001`）

---

## 八、辅助工具

### 8.1 轴对称生成器

```bash
cd assets/scripts/tools/
python3 gen-symmetric.py --rows 5 --cols 5 --layers 2 --output level-006.json
```

> 工具我写了一半，可能要你完善。先试用一下，不行就手摆。

### 8.2 自检脚本（写完一关跑一次）

```bash
node assets/scripts/tools/validate-level.js assets/resources/config/levels/level-006.json
```

> 工具尚未完成，是 D-7 任务的一部分，你可以做或跳过。
> 暂时手工自检：tile 总数 % 3 == 0 ✅ ；每个 type 的数量 % 3 == 0 ✅

---

## 九、QA 自测要求（每关）

每关交付前自己玩 5 次，记录：

| 关 | 第1次 | 第2次 | 第3次 | 第4次 | 第5次 | 平均 | 备注 |
|---|---|---|---|---|---|---|---|
| 6 | win/lose | win/lose | ... | | | xx% | 哪里卡 |

写到 `docs/test/qa-v1.5.md`。

**目标胜率**：参考 `TASK_D.md` D-1 表格。偏差 ±10% 内 OK，超过的话调密度。

---

## 十、交付物清单

- [ ] `assets/resources/config/levels/level-006.json` ~ `level-015.json`（10 个文件）
- [ ] `assets/resources/config/game/chapters.json` 更新（增加 bali / paris 章节）
- [ ] `docs/test/qa-v1.5.md`（每关 5 次自测记录）
- [ ] `docs/test/difficulty-v1.5.md`（最终难度曲线表，含微调说明）
- [ ] PR 标题：`feat(levels-v1.5): 章节扩展 bali + paris 共 10 关`
- [ ] PR 描述：列出每关 tile 数 / layers / 自测胜率

---

## 十一、协作规则

| 情境 | 怎么做 |
|---|---|
| 写关卡时不知道某个 type 视觉效果 | 看 `assets/resources/art/tile/<type>.png` |
| 想要新 tile 类型（现在只有 29 种） | 找 C，让 C 画 + 加到 tile-types.json |
| 想要 stagger 反向（左下/右上）等新引擎能力 | 写到 `docs/COVER_RULES_TODO.md`，我评估后排给 B |
| 想加 JSON 字段（如 `initialBoosters`） | **必须找我**，我改 schema |
| 卡住超过 1 小时 | **直接发我，不要憋**。质量第一，进度第二 |

---

## 十二、不要做

❌ 不要改 `assets/scripts/`（除非是 `tools/` 目录）
❌ 不要改 `assets/resources/art/`
❌ 不要改 `Main.scene`
❌ 不要改 `LevelModel.ts` schema（要改字段找我）
❌ 不要 commit `library/` `temp/` `build/` `profiles/`
❌ 不要在没 5 次自测的情况下提 PR
❌ 不要直接 push main，必须走 PR

---

## 十三、第一天就要交付的

为了快速对齐，第一天结束（约 4 小时工作量）你要给我：

1. **难度曲线终稿表**（`docs/test/difficulty-v1.5.md`）
2. **关 6 完整 JSON + 5 次自测胜率**（一关样本，我看了之后再批量做后面 9 关）
3. **疑问清单**（你看完所有文档后的问题，一次问完）

第一天没交付 = 立即同步阻塞原因。

---

## 十四、问题反馈

按这个格式问我：

```
【问题】关 9 想要 layer 2 错位向左，但引擎只支持向右
【影响】关 9 阻塞
【建议方案】A 选 1：改设计，layer 2 还是向右
           B 选 2：加引擎能力，B 加配置
【期望反馈时间】今天 18 点前
```

---

**一句话总结：拿好文档 → 写 10 个 JSON → 5 次自测 → 提 PR。卡住找我。**

— Allen
