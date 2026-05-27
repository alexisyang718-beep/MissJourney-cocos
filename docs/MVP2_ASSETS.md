# MVP-2 素材清单

> 资源池：`/Users/allenzqwei/Desktop/Tile explorer/tile-explorer-analysis/exported/`
> 目标目录：`tile-explorer-cocos/assets/resources/`
> 负责人：D（按本清单执行复制 + 切图 + 命名规范化）

---

## 一、资源池总览

| 来源目录 | 内容 | 数量 |
|---|---|---|
| `analysis/exported/textures/` | 关卡背景 + 图集（PNG） | 1709 |
| `analysis/exported/text/` | Spine `.skel.txt + .atlas.txt` | 102 文件（51 套） |
| `analysis/exported/audio/` | 音效（wav） | 236 |
| `tile-explorer-cocos/assets/resources/art/` | 当前已有 | 32 张 |
| `tile-explorer-cocos/assets/resources/audio/` | 当前已有 | 8 个 |

---

## 二、复制/切图任务（D 必做）

### 2.1 关卡背景（已有 ✅）

| 章节 | 用图 | 来源 | 状态 |
|---|---|---|---|
| fuji（1-4） | `art/bg/levelbg_france.jpg` | 已在 cocos | ✅ 已有 |
| paris（5-8） | `art/bg/levelbg_france.jpg` | 复用同一张（MVP-2 不做新图）| ✅ 已有 |
| paris 章节切换页 | `art/bg/levelbg_france_49_v2.png`（2.16MB 高清）| 已在 cocos | ✅ 已有 |

**MVP-2 不需要补任何背景图**。MVP-3 再做富士山/巴黎独立背景。

### 2.2 Tile 图标（D 必须切图）

**来源图集**：
```
analysis/exported/textures/uncompresslocaltileicon__sactx-0-2048x2048-...5f7b8e2f.png
analysis/exported/textures/uncompresslocaltileicon__sactx-0-2048x2048-...5f7b8e2f-var-1.00-1.png
```

**MVP-2 需要切出的 tile（共 12 种，建议每张 200x200）**：

| type id | 名称 | 视频中出现 | 关卡 |
|---|---|---|---|
| `apple` | 红苹果 | 关 1,2,3 | 1-4 |
| `cherry` | 樱桃 | 关 1 | 1-4 |
| `lemon` | 柠檬 | 关 2 | 2-4 |
| `watermelon` | 西瓜 | 关 3,4 | 3-8 |
| `kiwi` | 猕猴桃 | 关 2 | 2-8 |
| `peach` | 桃子 | 关 3 | 3-8 |
| `flower_yellow` | 万寿菊 | 关 2,3 | 2-8 |
| `flower_pink` | 樱花 | 关 1 | 1-4 |
| `iris` | 紫鸢尾 | 关 3,4 | 3-8 |
| `leaf` | 银杏叶 | 关 1,2 | 1-8 |
| `ice` | 冰块 | 关 1,3 | 1-8 |
| `bolt` | 雷电 | 关 3,4 | 3-8 |

**保存路径**：`assets/resources/art/tile/{type_id}.png` + `.meta`

> D 不会切图：使用 [TexturePacker](https://www.codeandweb.com/texturepacker) 或 Photoshop 手动框选。
> 或求助 A 写 Python 脚本批量切（PIL）。

### 2.3 道具按钮（D 必须切图）

**来源图集**：`analysis/exported/textures/booster__sactx-0-2048x2048-ASTC6x6-Booster-dca14c9b.png`

**需要切的**（每张 180x180）：

| 文件名 | 用途 |
|---|---|
| `art/ui/booster_undo.png` | 撤销 |
| `art/ui/booster_shuffle.png` | 洗牌 |
| `art/ui/booster_hint.png` | 提示 |
| `art/ui/booster_hammer.png` | 锤子（MVP-2 仅 UI 不实现逻辑） |
| `art/ui/booster_lock_overlay.png` | 锁定状态遮罩 |

> 当前 cocos 已有 5 个简化版（hammer/hint/rocket/shuffle/undo），可替换为高质量切图。

### 2.4 HUD 元素（D 必须切图）

**来源图集**：
- `analysis/exported/textures/home__sactx-0-2048x2048-...Home-232926ed.png`
- `analysis/exported/textures/common__sactx-0-2048x2048-...common__0__-...png`

**需要切的**：

| 文件名 | 用途 |
|---|---|
| `art/ui/hud_btn_back.png` | 顶部返回按钮 |
| `art/ui/hud_btn_settings.png` | 顶部设置按钮 |
| `art/ui/hud_coin.png` | 金币图标 |
| `art/ui/hud_shop.png` | 商城按钮（占位） |
| `art/ui/hud_shop_sale.png` | "特惠"红角标 |
| `art/ui/level_label_bg.png` | "关卡 N" 文字背景 |

### 2.5 收集槽（D 必须切图 + 补 2 格）

**现状**：cocos 已有 `tray_1.png ~ tray_5.png`（5 格），**需补到 7 格**。

**方案 A（推荐）**：用现有 5 格的样式参考，让美术补 2 格或自己 PS 复制。
**方案 B**：从 `analysis/exported/textures/game1_0.png` 或 `game2_0.png` 找原版 7 格槽切出。

**目标文件**：
```
art/ui/tray_slot.png（单个空槽，宽约 130，作为可复用模板）
art/ui/tray_slot_filled.png（填充态）
art/ui/tray_bg.png（槽位整体背景，7 格连体或单格 ×7）
```

### 2.6 世界地图章节卡片（D 必须切图）

**来源图集**：
```
analysis/exported/textures/chaptersmall1.png（3.8MB）
analysis/exported/textures/chaptersmall2.png（3.64MB）
analysis/exported/textures/chaptersmall3.png（1.15MB）
```

**MVP-2 需要的**（每张 400x300，章节缩略图）：

| 文件名 | 用途 |
|---|---|
| `art/ui/chapter_thumb_fuji.png` | 富士山章节缩略（找一个雪山/樱花的） |
| `art/ui/chapter_thumb_paris.png` | 巴黎章节缩略（找一个埃菲尔铁塔的） |
| `art/ui/chapter_card_bg.png` | 卡片背景框 |
| `art/ui/chapter_lock.png` | 章节锁定遮罩 |

> 若 chaptersmall 没有富士山，富士山卡片用任意未上线主题替代（占位）。

### 2.7 过关页元素（D 必须切图）

**来源图集**：
- `analysis/exported/textures/common_0.png / common_1.png`
- `analysis/exported/textures/reward_0.png / reward_1.png`

**需要切的**：

| 文件名 | 用途 |
|---|---|
| `art/ui/result_banner.png` | "太棒了"飘带 |
| `art/ui/result_progress_bg.png` | 章节进度条背景（4 格） |
| `art/ui/result_progress_fill.png` | 已完成段填充 |
| `art/ui/result_chest.png` | 末端宝箱图标 |
| `art/ui/btn_next_level.png` | "关卡 N+1" 大按钮 |
| `art/ui/btn_continue.png` | "继续" 大按钮 |

### 2.8 章节切换页元素（D 必须切图）

**目标布局**：参考视频 frame_029（埃菲尔铁塔 + 标题 + 介绍 + 继续按钮）

| 文件名 | 用途 |
|---|---|
| `art/ui/chapter_intro_title_bg.png` | 顶部"埃菲尔铁塔"标题底纹 |
| `art/ui/chapter_intro_subtitle_bg.png` | "关卡 5-8" 子标题胶囊 |

> 主背景图直接复用对应章节的 `chapter.backgroundImage`，无需额外切图。

---

## 三、Spine 动画复制（C 必须接入）

### 3.1 MVP-2 需要的 Spine（共 6 套）

| Spine 名称 | 用途 | 文件 |
|---|---|---|
| `PassCelebrate1` | 过关庆祝主动画 | `06999f8d4b50b86e920129378b846858__PassCelebrate1.skel.txt + .atlas.txt` |
| `ClebrateTrumpet` | 喇叭吹奏 | `...ClebrateTrumpet.skel.txt + .atlas.txt` |
| `NewFinishedCountBirdCrowd` | 过关多只小鸟 | `...NewFinishedCountBirdCrowd.skel.txt`（atlas 同 BirdCrowd 系列）|
| `ToastWellDone` | "太棒了"飘带动画 | `...ToastWellDone.skel.txt + .atlas.txt` |
| `ClearCelebrateBottom` | 通关底部彩屑 | `...ClearCelebrateBottom.skel.txt + .atlas.txt` |
| `BirdFlyForLoadingPage` | 章节切换页小鸟（可选） | `...BirdFlyForLoadingPage.skel.txt + .atlas.txt` |

### 3.2 复制步骤

```bash
# D 执行（在 cocos 项目根目录）
mkdir -p assets/resources/spine

# 示例：复制 PassCelebrate1
cp "../tile-explorer-analysis/exported/text/06999f8d4b50b86e920129378b846858__PassCelebrate1.skel.txt" \
   "assets/resources/spine/PassCelebrate1.skel"
cp "../tile-explorer-analysis/exported/text/06999f8d4b50b86e920129378b846858__PassCelebrate1.atlas.txt" \
   "assets/resources/spine/PassCelebrate1.atlas"

# 配套 PNG 在 textures 目录，按 atlas 文件里引用的名字复制
# atlas 内容形如：
# 06999f8d4b50b86e920129378b846858__PassCelebrate1.png
# 找对应 PNG 放到 spine/ 目录
```

> **C 拿到资源后第一步**：先验证 `PassCelebrate1` 能在 Cocos 3.8.8 正常播放。如果不行（API 不兼容），降级为 PNG 序列帧或退回到简单 tween 动画。
> **不要把 6 套都接完才验证。**

---

## 四、音效复制（D 必做）

### 4.1 已在 cocos（不动）

```
audio/bgm/bgm_game.wav
audio/sfx/tile_click.wav
audio/sfx/match.wav
audio/sfx/hint.wav
audio/sfx/shuffle.wav
audio/sfx/undo.wav
audio/sfx/win.wav
audio/sfx/fail.wav
```

### 4.2 MVP-2 需新增（从 analysis 复制）

| 目标路径 | 来源（analysis/exported/audio/） | 用途 |
|---|---|---|
| `audio/bgm/bgm_menu.wav` | `aaff...BGM_menu.wav` | 首页/世界地图 BGM |
| `audio/sfx/chapter_unlock.wav` | `aaff...SFX_result_chapteraward_open.wav` | 章节解锁 |
| `audio/sfx/coin_gain.wav` | `aaff...SFX_gold_account.wav` | 金币获得 |
| `audio/sfx/chest_open.wav` | `aaff...SFX_box_open01.wav` | 宝箱开启 |
| `audio/sfx/slot_full.wav` | `aaff...SFX_tile_full_collection.wav` | 收集满槽 |
| `audio/sfx/all_clear.wav` | `aaff...SFX_tile_allclear.wav` | 全清屏 |
| `audio/sfx/judgement_amazing.wav` | `aaff...SFX_judgement_amazing.wav` | 评级语音（可选） |
| `audio/sfx/judgement_perfect.wav` | `aaff...SFX_judgement_perfect.wav` | 评级语音（可选） |

### 4.3 复制脚本（D 用）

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

> 复制完成后，**Cocos 编辑器会自动生成 .meta**，确认后一并 git commit。

---

## 五、tile-types.json 扩展（D 必做）

**当前 `assets/resources/config/game/tile-types.json` 仅 8 种**，需扩到 12 种（对照 2.2 节）。

**示例条目**：

```json
{
  "id": "watermelon",
  "name": "西瓜",
  "icon": "WT",
  "iconAsset": "art/tile/watermelon",
  "color": "#FF6E6E"
}
```

完整 12 条由 D 按 2.2 表格逐个添加。

---

## 六、命名规范（避免后续混乱）

| 类别 | 路径 | 命名规则 |
|---|---|---|
| 关卡背景 | `art/bg/` | `levelbg_{chapter_id}.{png/jpg}` |
| Tile 图标 | `art/tile/` | `{type_id}.png` |
| UI 元素 | `art/ui/` | `{component}_{purpose}.png`（如 `booster_undo`, `hud_btn_back`） |
| 章节缩略 | `art/ui/` | `chapter_thumb_{chapter_id}.png` |
| Spine | `resources/spine/` | `{SpineName}.skel / .atlas / .png` |
| BGM | `audio/bgm/` | `bgm_{scene}.wav` |
| 音效 | `audio/sfx/` | `{category}_{action}.wav` |

---

## 七、D 的执行顺序（建议）

1. **第 1 天上午**：音效全套复制（脚本一把梭）+ tile-types.json 扩展
2. **第 1 天下午**：从 chaptersmall1/2/3 切章节缩略图（4 张）+ 道具按钮 5 张
3. **第 2 天**：tile 图标 12 张 + HUD 元素 6 张 + 过关页元素 6 张
4. **第 3 天**：关卡 level-002 ~ level-008 配置（按 SCOPE 文档的难度曲线）
5. **第 4 天**：自测 + 与 B/C 联调
