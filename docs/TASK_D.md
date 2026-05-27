# D 任务指南（关卡 / 配置 / 音频 / QA）

> 分支：`feat/levels-mvp2`
> 白名单（详见 `TEAM_RULES.md`）：
> - `assets/resources/config/`
> - `assets/resources/audio/`
> - `assets/scripts/tools/`
> - `docs/test/`
>
> **不要动**：scene、core、data、game/、ui/、resources/art（art 中的 ui 切图也属 D 临时拓展，需与 C 对齐文件名）

---

## D-MVP2 任务列表

### D-0 前置依赖：阅读

1. `docs/MVP2_SCOPE.md` 第四节 难度曲线
2. `docs/MVP2_ASSETS.md` 全文（这是 D 的执行清单）
3. `docs/LEVEL_JSON_SCHEMA.md` 关卡 JSON 格式
4. `docs/CHAPTER_JSON_SCHEMA.md` 章节配置格式

---

### D-1 音效全量复制（半天）

按 `MVP2_ASSETS.md` 第四节执行 bash 脚本：

```bash
cd "/Users/allenzqwei/Desktop/Tile explorer/tile-explorer-cocos"

PREFIX="../tile-explorer-analysis/exported/audio/aaff4824b1d9f2b6daa0ace0a12db5ee__"

cp "${PREFIX}BGM_menu.wav" assets/resources/audio/bgm/bgm_menu.wav
cp "${PREFIX}SFX_result_chapteraward_open.wav" assets/resources/audio/sfx/chapter_unlock.wav
cp "${PREFIX}SFX_gold_account.wav" assets/resources/audio/sfx/coin_gain.wav
cp "${PREFIX}SFX_box_open01.wav" assets/resources/audio/sfx/chest_open.wav
cp "${PREFIX}SFX_tile_full_collection.wav" assets/resources/audio/sfx/slot_full.wav
cp "${PREFIX}SFX_tile_allclear.wav" assets/resources/audio/sfx/all_clear.wav
cp "${PREFIX}SFX_judgement_amazing.wav" assets/resources/audio/sfx/judgement_amazing.wav
cp "${PREFIX}SFX_judgement_perfect.wav" assets/resources/audio/sfx/judgement_perfect.wav
```

复制后**在 Cocos 编辑器中打开**，等 .meta 自动生成，一并提交。

---

### D-2 tile-types.json 扩展（半天）

**当前** `assets/resources/config/game/tile-types.json` 已有 8 种。
**目标**：扩到 12 种（详见 `MVP2_ASSETS.md` 第 2.2 节）。

**操作**：
1. 打开 `assets/resources/config/game/tile-types.json`
2. 追加 4 条新 type（watermelon / peach / iris / flower_yellow 等，按 ASSETS 表）
3. `iconAsset` 字段先填 `art/tile/{type_id}`，对应图标稍后切图（D-3）

---

### D-3 Tile 图标切图（1-2 天）

**任务**：从 `analysis/exported/textures/uncompresslocaltileicon__*.png` 切出 12 个 tile 图标。

**方法 A（推荐）：用 TexturePacker 反向解包**
1. 安装 [TexturePacker](https://www.codeandweb.com/texturepacker)（免费版够用）
2. 打开 atlas PNG + 对应的 atlas 描述文件（在 analysis/exported/text/ 找带 var 的）
3. 导出为单张 PNG

**方法 B：让 A 写 Python 脚本**
告诉 A 你需要切哪 12 个，A 用 PIL 写脚本根据 atlas 坐标切割。

**方法 C：手动 PS**
打开图集 → 选区工具圈选 → 复制 → 新建文件保存。

**保存到**：`assets/resources/art/tile/{type_id}.png`（带 .meta）

---

### D-4 UI 元素切图（1 天）

按 `MVP2_ASSETS.md` 第 2.3、2.4、2.5、2.6、2.7、2.8 节，从 atlas 切出以下文件：

- 道具按钮 5 张
- HUD 元素 6 张
- 收集槽 3 张
- 章节卡片 4 张
- 过关页元素 6 张
- 章节介绍页元素 2 张

**总计约 26 张 UI 切图**。

> 建议优先级：道具按钮 > HUD > 章节卡片 > 过关页 > 章节介绍页 > 收集槽。
> C 拿到道具/HUD 就能开始干。

---

### D-5 关卡数据 level-002 ~ level-008（2 天）

按 `MVP2_SCOPE.md` 第四节难度表，编写 7 个关卡 JSON。

**模板**（level-002.json）：

```json
{
  "id": 2,
  "name": "Level 2",
  "difficulty": 1,
  "chapterId": "fuji",
  "rows": 6,
  "cols": 5,
  "layers": 2,
  "goal": { "type": "clearAll" },
  "stackProfile": {
    "maxLayers": 2,
    "shape": "flat",
    "tileCountHint": 18
  },
  "boosters": {
    "unlocked": ["undo"],
    "grantTo": { "undo": 2 }
  },
  "allowedBoosters": ["undo", "shuffle", "hint"],
  "tiles": [
    { "id": "L002_T001", "type": "apple", "row": 0, "col": 0, "layer": 0 },
    { "id": "L002_T002", "type": "apple", "row": 0, "col": 1, "layer": 0 },
    { "id": "L002_T003", "type": "apple", "row": 0, "col": 2, "layer": 0 },
    "..."
  ]
}
```

**关键约束**：
- 牌数必须是 3 的倍数
- 每种 type 必须有 ≥3 张（保证可三消）
- 每张牌 id 在本关唯一（建议 `L{NNN}_T{NNN}` 格式）
- type 必须在 tile-types.json 中存在
- layer 不能超过 layers-1

**布局技巧**：
- MVP-2 用 row/col 自动布局即可，不要手摆 x/y
- 想做不规则形状，可以让某些 row/col 不放牌（不放就是空）

**关卡难度落地**（参考 SCOPE）：
| 关 | 牌数 | 层数 | 题材数 | 道具解锁 |
|---|---:|---:|---:|---|
| 1 | 12 | 1 | 4 | （锁） |
| 2 | 18 | 2 | 6 | undo |
| 3 | 27 | 2 | 6 | undo, shuffle |
| 4 | 36 | 3 | 8 | undo, shuffle, hint |
| 5 | 30 | 3 | 8 | + hammer |
| 6 | 36 | 3 | 10 | 全 |
| 7 | 42 | 3 | 10 | 全 |
| 8 | 48 | 3 | 12 | 全 |

---

### D-6 关卡校验脚本（可选，半天）

**目标**：写一个 node 脚本，扫描 `assets/resources/config/levels/*.json`，检查：
- 牌数是 3 倍数
- type 都在 tile-types.json 中
- id 唯一
- layer/row/col 在范围内
- chapterId 在 chapters.json 中

**文件**：`assets/scripts/tools/validate-levels.js`

可以让 A 帮你写第一版，你后续维护。

---

### D-7 QA 回归（贯穿）

每天 main 上跑一遍 `docs/test/QA_CHECKLIST.md`。

**MVP-2 QA 清单新增项**：
- [ ] 关 1-8 全部能开始
- [ ] 关 4 → 关 5 章节切换页弹出
- [ ] 章节切换页"继续"按钮能进关 5
- [ ] 关 8 通关后回首页（无下一章）
- [ ] 道具按解锁状态正确显示
- [ ] 关闭浏览器再开，进度仍在
- [ ] 移动端 Safari + Chrome 都能正常显示

---

## D 的提交清单

```text
角色：D
分支：feat/levels-mvp2
改动文件：
  - resources/audio/bgm/bgm_menu.wav（+ .meta）
  - resources/audio/sfx/*.wav（7 个新文件 + .meta）
  - resources/config/game/tile-types.json（追加 4 条）
  - resources/config/game/chapters.json（已由 A 创建，D 检查并维护）
  - resources/config/levels/level-002.json ~ level-008.json（+ .meta）
  - resources/art/tile/*.png（12 张 + .meta）
  - resources/art/ui/*.png（约 26 张 + .meta）
  - scripts/tools/validate-levels.js（可选）
  - docs/test/QA_CHECKLIST.md
预览结果：Pass
是否触碰非白名单文件：否（resources/art 中 ui/ 与 tile/ 子目录与 C 协议好后归 D）
```

---

## D 验收标准

| 项 | 标准 |
|---|---|
| 音效全套到位 | 8 个新 wav 复制完成、.meta 生成 |
| tile-types 12 种 | JSON 合法、字段齐全 |
| Tile 图标 12 张 | 单张 200x200 透明 PNG |
| UI 切图 26 张 | 按命名规范放对目录 |
| 关 2-8 配置 | 每关都能开始游戏、能通关 |
| 通关 4 触发章节切换 | 章节介绍页弹出 |
| 通关 8 回首页 | 不报错 |
| 校验脚本通过 | 所有关卡 JSON 合法 |

---

## D 与其他角色的接口

- D **只产 JSON 和资源**，不写 ts（除 tools/）
- D **新增 type** 必须在 tile-types.json 注册
- D **新增章节** 必须在 chapters.json 注册
- D **不要改** repository / model 的 ts（A 的职责）
- D 需要新字段 → 找 A 改 schema → 再填 JSON

---

## D 开发节奏

| Day | 任务 |
|---|---|
| 1 上午 | D-1 音效复制 |
| 1 下午 | D-2 tile-types 扩展 |
| 2 | D-3 Tile 图标切图（12 张） |
| 3 | D-4 UI 切图（26 张） |
| 4-5 | D-5 关卡 002-008 配置 |
| 6 | D-6 校验脚本（可选） |
| 7 | D-7 QA 全回归 + 提交 |
