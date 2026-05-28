# D 任务指南（关卡设计 / 配置 / QA）— v1.5

> 分支：`feat/levels-v1.5`
> 角色定位：**关卡设计师**。用 B 提供的引擎能力造关，定难度曲线，做 QA。
> 白名单（详见 `TEAM_RULES.md`）：
> - `assets/resources/config/`（关卡 / 章节 / tile 类型 / 道具配置）
> - `assets/scripts/tools/`（设计辅助脚本，如对称生成器）
> - `docs/test/`（测试用例文档）
> - `docs/COVER_RULES.md`（你写规则文档，B 实现）
>
> **不要动**：scene、core、data/models（schema 改动找 A）、game/、ui/、resources/art、resources/audio
>
> **必读**：`COVER_RULES.md`、`LEVEL_JSON_SCHEMA.md`、`CHAPTER_JSON_SCHEMA.md`

---

## v1.5 任务列表

### D-1 章节扩展规划（核心，先做，半天）⭐

**背景**：v1.4 只有 fuji 章节 5 关。v1.5 计划扩到 3 章节 15 关。

**目标**：
1. 章节列表（写在 `assets/resources/config/chapters.json`）：

| Chapter ID | 名称 | 关卡范围 | 视觉主题 | tile 主类型 |
|---|---|---|---|---|
| `fuji` | 富士山 | 1-5 | 浅色花卉 + 樱花 | flower_pink, flower_purple, leaf, ginkgo, kiwi |
| `bali` | 巴厘岛 | 6-10 | 热带 + 椰子 + 海洋 | mango, kiwi_half, snowflake → 改椰子（待 C 提供素材） |
| `paris` | 巴黎 | 11-15 | 法国 + 甜品 | flower_orange, gem_purple, kettle |

2. **难度曲线表**（写在 `docs/test/difficulty-v1.5.md`）：

| 关 | tile 数 | layers | 道具次数 | 预计胜率 | 设计意图 |
|---|---|---|---|---|---|
| 1 | 30 | 2 | 3/2/2 | 95% | 教学 |
| 2 | 36 | 2 | 3/2/2 | 90% | 引入 layer 1 |
| 3 | 45 | 2 | 2/2/2 | 80% | 提升密度 |
| 5 | 60 | 3 | 1/1/1 | 50% | 章节 boss |
| 6 | 36 | 2 | 3/2/2 | 90% | 新章节松弛 |
| 10 | 70 | 3 | 1/1/1 | 40% | 第二章 boss |
| 15 | 80 | 3 | 1/1/1 | 30% | 第三章 boss |

---

### D-2 关卡设计 6-15（核心，3-4 天）

**前置**：D-1 章节规划确认。

**工具**：
- `scripts/gen-symmetric.py`（对称布局生成）
- 手摆 + 跑 `validate-level.js`（验证 tile 数能被 3 整除 + 无悬空 tile）

**铁律**（详见 `COVER_RULES.md`）：
1. tile 总数 ≡ 0 (mod 3)
2. layer 0 必须可玩通关
3. 连续两层禁止 100% 完全遮挡
4. 上层只占下层 1/4（视觉建议）
5. 轴对称布局优先

**输出**：
- `assets/resources/config/levels/level-006.json` ~ `level-015.json`

**测试**：每关至少跑 5 次自测，记录胜率。

---

### D-3 道具配置调整（半天）

**目标**：按难度曲线表给每关配不同的初始道具次数。

**改动**：
- `assets/resources/config/levels/level-N.json` 加字段 `initialBoosters: { undo: 3, hint: 2, shuffle: 2 }`

**依赖**：A 在 schema 加字段（先告诉 A）。

---

### D-4 提需求给 B（持续）

D 设计关卡时如果发现引擎不支持，按 `COVER_RULES.md` 第 5 节的模板提需求。

**当前已知需求**：
- [ ] stagger 方向可配置（B-1 任务）
- [ ] 遮挡阈值可按关配置（B-1 任务）

**提交方式**：
- 在 `docs/COVER_RULES_TODO.md` 维护一份待办列表
- B 在 sprint 开始时统一评估优先级

---

### D-5 音效素材清单（C 实施，D 找文件，半天）

**目标**：列出 v1.5 需要的所有音效，找原始文件交给 C 接入。

**清单**（按章节）：
| 文件名 | 用途 | 来源 |
|---|---|---|
| `bgm_fuji.mp3` | 富士山章节 BGM（已有） | - |
| `bgm_bali.mp3` | 巴厘岛章节 BGM（v1.5 新增） | 找版权音乐 |
| `bgm_paris.mp3` | 巴黎章节 BGM（v1.5 新增） | 找版权音乐 |
| `sfx_combo_3.wav` | 3 连消音效 | 已有 |
| `sfx_combo_5.wav` | 5 连消音效（v1.5 新增） | 待找 |
| `sfx_chapter_unlock.wav` | 章节解锁音效（v1.5 新增） | 待找 |

**输出**：在 `docs/test/audio-list-v1.5.md` 维护清单，文件放 `assets/resources/audio/raw/` 给 C。

---

### D-6 QA 测试用例（持续）

**目标**：每个关卡发版前，按测试用例跑一遍。

**用例模板**（写在 `docs/test/qa-v1.5.md`）：

| # | 测试项 | 预期 | 关 1 | 关 2 | ... |
|---|---|---|---|---|---|
| 1 | 启动无 console error | 无红字 | ✅ | ✅ | |
| 2 | 5 次自测平均胜率 | 符合难度曲线 ±10% | 95% ✅ | | |
| 3 | shuffle 后无死局 | 至少 1 组可消 | | | |
| 4 | undo 撤回正确 | 状态完全恢复 | | | |
| 5 | 道具次数显示正确 | 与 json 一致 | | | |
| 6 | 章节切换流畅 | 无卡顿、无白屏 | - | - | |
| 7 | 飞入动效 0.35s | 不卡节奏 | | | |

---

### D-7 关卡 JSON 校验工具（半天）

**目标**：写一个 Node 脚本，在 commit 前自动跑：
- tile 总数能被 3 整除
- 没有悬空 tile（layer ≥ 1 但下方无 tile）
- 没有同 layer 同位置叠加
- 各 type 数量 ≡ 0 (mod 3)

**输出**：
- `assets/scripts/tools/validate-level.js`
- 在 `package.json` 加 npm script `npm run validate-levels`

---

## D 给 B / C 的"输入清单"

D 完成后给下游：

| 给谁 | 给什么 |
|---|---|
| **B** | `COVER_RULES_TODO.md`（要 B 加的能力） |
| **C** | `audio-list-v1.5.md`（要 C 接入的音效） + 章节信息（章节名、主题色） |
| **A** | LevelModel schema 新字段需求（如 `initialBoosters`） |

---

## D 不做的事

| 事情 | 谁做 |
|---|---|
| 改棋盘代码 | B |
| 改 UI 代码 | C |
| 改美术资源 | C（D 只用，不改） |
| 改 LevelFlowController | A |
| 改 LevelModel.ts schema | **A**（D 提需求） |
| 接入广告 / IAP | v2.0 |

---

## 提交前自检

```bash
git status --short
# 检查：是否只动了 resources/config/、scripts/tools/、docs/test/？
# 检查：每个 level json 都跑过 validate-level.js？
# 检查：5 次自测胜率符合难度曲线？
```

每天同步格式：
```
[YYYY-MM-DD] [D] done: 关 6-7 设计完成 / next: 关 8-9 / blocked: 等 B 实现 stagger 方向
```
