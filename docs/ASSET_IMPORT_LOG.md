# Tile Explorer 资源导入日志

> 导入时间：2026-05-27 17:30 / 17:45（HUD 模块追加）  
> 来源：`/Users/ivan/Downloads/tile-explorer-analysis/exported/textures`（Unity 2022.3.62f2 反编译素材库）  
> 参考：`Tile_Explorer_UI还原映射表.md`、`Tile_Explorer_关卡瓷砖效果差异研究.md`、用户截图标注  
> 执行脚本：`.workbuddy/tmp/import_assets.py`

## 导入策略

- **覆盖现有 PNG**：保留原 `.meta`（UUID 不变）→ 已有代码引用与 prefab 链接不破坏
- **新增 PNG**：按 Cocos Creator 3.8 `image + texture` 双层 meta 模板自动生成 `.meta`，UUID 用 uuid4
- 严格遵守 `README.md` 规范：导入资源同时提交 `.meta` 文件；不提交 `library/`、`temp/`

## 导入统计

| 类别 | 覆盖 | 新增 | 合计 |
|---|---:|---:|---:|
| Booster 道具图标 | 5 | 0 | 5 |
| 通用 UI 图标（star/coin/heart 等） | 5 | 7 | 12 |
| 装饰元素（rainbow/ribbon/medal） | 3 | 0 | 3 |
| 关卡背景（国家章节） | 0 | 15 | 15 |
| Logo / App Icon | 0 | 2 | 2 |
| Combo 五档反馈 | 0 | 5 | 5 |
| **合计** | **13** | **29** | **42** |

## 完整导入映射表

### A. 覆盖现有 UI 占位图（保留 UUID） ✓ 不破坏代码引用

| # | 源文件（exported/textures/） | 目标路径（assets/）| 用途 | 代码引用 |
|---|---|---|---|---|
| 1 | `tmp__shuffle.png` (95×92) | `resources/art/ui/booster_shuffle.png` | Booster：洗牌 | `HudView.ts L11` |
| 2 | `tmp__undo.png` (96×92) | `resources/art/ui/booster_undo.png` | Booster：撤销 | `HudView.ts L9` |
| 3 | `tmp__bullseye.png` (59×54) | `resources/art/ui/booster_hint.png` | Booster：提示 | `HudView.ts L10` |
| 4 | `tmp__rocket.png` (61×60) | `resources/art/ui/booster_rocket.png` | Booster：闪电 | （预留） |
| 5 | `tmp__remove.png` (101×101) | `resources/art/ui/booster_hammer.png` | Booster：移除 | （预留） |
| 6 | `tmp__star.png` (50×51) | `resources/art/ui/icon_star.png` | 结算星级 | `ResultView.ts L36-38` |
| 7 | `tmp__cup.png` (56×59) | `resources/art/ui/icon_trophy.png` | 结算奖杯 | `ResultView.ts L37` |
| 8 | `tmp__heart.png` (51×53) | `resources/art/ui/icon_heart.png` | 生命/收藏 | （UI 通用） |
| 9 | `tmp__golden.png` (126×133) | `resources/art/ui/icon_coin.png` | 金币 | `HudView.ts L71` |
| 10 | `tmp__flag.png` (尺寸自动) | `resources/art/ui/icon_flag.png` | 关卡标记 | `HudView.ts L62` |
| 11 | `tmp__rainbow.png` | `resources/art/ui/deco_rainbow.png` | 胜利装饰 | `ResultView.ts L20` |
| 12 | `tmp__ribbon.png` | `resources/art/ui/deco_ribbon.png` | 失败装饰 | `ResultView.ts L20` |
| 13 | `tmp__medal.png` | `resources/art/ui/deco_medal.png` | 结算奖牌 | `ResultView.ts L27` |

### B. 新增关卡背景（按国家章节，945×2048 真实素材）

| # | 源文件 | 目标路径 | 章节 | 体积 |
|---|---|---|---|---|
| 14 | `levelbg__france_4_v2.png` | `resources/art/bg/levelbg_france_04.png` | 法国 | 1.74 MB |
| 15 | `levelbg__france_50_v2.png` | `resources/art/bg/levelbg_france_50.png` | 法国 | 1.96 MB |
| 16 | `levelbg__argentina_51_v2.png` | `resources/art/bg/levelbg_argentina_01.png` | 阿根廷 | 1.85 MB |
| 17 | `levelbg__argentina_52_v2.png` | `resources/art/bg/levelbg_argentina_02.png` | 阿根廷 | 1.79 MB |
| 18 | `levelbg__argentina_53_v2.png` | `resources/art/bg/levelbg_argentina_03.png` | 阿根廷 | - |
| 19 | `levelbg__argentina_54_v2.png` | `resources/art/bg/levelbg_argentina_04.png` | 阿根廷 | - |
| 20 | `levelbg__argentina_55_v2.png` | `resources/art/bg/levelbg_argentina_05.png` | 阿根廷 | - |
| 21 | `levelbg__sweden_56_v2.png` | `resources/art/bg/levelbg_sweden_01.png` | 瑞典 | 1.80 MB |
| 22 | `levelbg__sweden_57_v2.png` | `resources/art/bg/levelbg_sweden_02.png` | 瑞典 | 1.93 MB |
| 23 | `levelbg__bg_football_brazil.png` | `resources/art/bg/levelbg_brazil.png` | 巴西足球 | 1.58 MB |
| 24 | `levelbg__bg_grand_bazaar.png` | `resources/art/bg/levelbg_bazaar.png` | 大巴扎（土耳其） | 1.61 MB |
| 25 | `levelbg__bg_newyear_china.png` | `resources/art/bg/levelbg_china_ny.png` | 中国新年 | 1.51 MB |
| 26 | `levelbg__bg_deepavali_india.png` | `resources/art/bg/levelbg_india.png` | 印度排灯节 | 1.94 MB |
| 27 | `levelbg__christmas_game.png` | `resources/art/bg/levelbg_christmas.png` | 圣诞主题 | 1.54 MB |
| 28 | `levelbg__loading_bg.png` (576×1024) | `resources/art/bg/loading_bg.png` | 加载页 | 647 KB |

### C. Logo + App Icon

| # | 源文件 | 目标路径 | 尺寸 | 用途 |
|---|---|---|---|---|
| 29 | `06999f8d4b50b86e920129378b846858__Logo.png` | `resources/art/ui/logo.png` | 1024×1024 | 主菜单 Logo |
| 30 | `06999f8d4b50b86e920129378b846858__icon.png` | `resources/art/ui/icon_app.png` | 1024×256 | App 图标长图 |

### D. Combo 五档反馈图标（待 ComboFeedback.ts 接入）

| # | 源文件 | 目标路径 | Combo 等级 | 推测色调 |
|---|---|---|---|---|
| 31 | `tmp__good.png` | `resources/art/ui/combo_great.png` | Great | #4FC3F7 |
| 32 | `tmp__cool.png` | `resources/art/ui/combo_excellent.png` | Excellent | #66BB6A |
| 33 | `tmp__smile.png` | `resources/art/ui/combo_awesome.png` | Awesome | #FFA726 |
| 34 | `tmp__strong.png` | `resources/art/ui/combo_amazing.png` | Amazing | #EF5350 |
| 35 | `tmp__spark.png` | `resources/art/ui/combo_perfect.png` | Perfect | #FFD700 |

### E. 辅助 UI 图标（满槽预警/Hint Hand 等）

| # | 源文件 | 目标路径 | 用途 |
|---|---|---|---|
| 36 | `tmp__warning.png` | `resources/art/ui/icon_warning.png` | 满槽预警 |
| 37 | `tmp__hand.png` | `resources/art/ui/icon_hint_hand.png` | Hint 引导手势 |
| 38 | `tmp__exclamation.png` | `resources/art/ui/icon_exclamation.png` | 警示标记 |
| 39 | `tmp__siren.png` | `resources/art/ui/icon_alert.png` | 危险 |
| 40 | `tmp__bell.png` | `resources/art/ui/icon_bell.png` | 通知/铃铛 |
| 41 | `tmp__fire.png` | `resources/art/ui/icon_fire.png` | 连击/火焰 |
| 42 | `tmp__cake_gem.png` | `resources/art/ui/icon_gem.png` | 宝石/钻石 |

## 完整性校验结果

```
=== meta 完整性校验 ===
✓ 所有图片均有对应 .meta
```

- 13 张覆盖资源：UUID 验证未变（如 `booster_shuffle` UUID 仍为 `5886f690-...`）→ 现有代码 `HudView` / `ResultView` / `SlotItemView` 引用不破坏
- 29 张新资源：均自动生成 `image + texture` 双层 `.meta`，可直接被 Cocos Creator 3.8.8 识别

## 下一步建议（与 UI 还原映射表对齐）

| 优先级 | 任务 | 已具备资源 | 待实现 |
|---|---|---|---|
| P1 | HomeView 主菜单 | logo.png ✓ | 加 Play 按钮 + 背景 |
| P1 | LevelSelectView 关卡选择 | 15 张国家背景 ✓ | 章节地图 UI |
| P1 | ComboFeedback 5 档弹字 | 5 张 combo_* ✓ | 新建 ComboFeedback.ts |
| P1 | 满槽预警 | icon_warning ✓ | SlotManager 接入红色闪烁 |
| P2 | 关卡背景按国家切换 | 15 张 levelbg_* ✓ | LevelFlowController 改为按 chapter 加载 |

## 风险提示

- 所有覆盖图体积 < 22 KB，全部为像素级表情图（来源是 Unity 反编译占位图 `tmp__*`），整体一致性良好
- 国家背景为 945×2048 大图，建议在 Cocos 编辑器中开启 mipmap 关闭、压缩格式 ASTC 6×6（与原游戏一致）以控制包体
- 仅替换 `assets/resources/art/`，未触碰 `tile-types.json` / `boosters.json` 配置（属 D 角色边界），待主题系统再扩展

---

## 第二批：HUD 模块追加（基于用户截图标注的 4 个模块）

> 时间：2026-05-27 17:45  
> 触发：用户上传带圈标注的截图，指向 4 个 HUD 模块需要原版素材

### 来源 atlas 切片

`InformationBar` atlas（1024×512）反向切出 11 张子图，按颜色/形状分类后选用：

| 模块（截图标注） | 来源切片 | 目标路径 | 用途 |
|---|---|---|---|
| ① Moves 卡片底（金色盾形） | `infobar_0_180_131x133.png` | `art/ui/hud_card_moves.png` | HudView 左上 ScorePanel 底图 |
| ② 关卡标识（中央徽章） | `infobar_372_370_134x141.png` | `art/ui/hud_level_badge_blue.png` | HudView TitleBadge 底图 |
| ③ 红旗角标（剩余 24） | `infobar_510_380_93x130.png` | `art/ui/hud_badge_red.png` | HudView 右上 RemainPanel 底图 |
| ④ Hub 槽位横条 | `game1_0_1643_1486x405.png` | `art/ui/slot_bar_bg.png` | SlotManager 槽底（替换 Graphics 矩形） |

### 备选/扩展（同批入库，供编辑器手动挑选）

| 类型 | 文件 | 说明 |
|---|---|---|
| 金色卡片备选 | `hud_card_gold_b/c/wide.png` | 3 个不同形态盾形/横条 |
| 紫色徽章 | `hud_level_badge_purple.png` | 中央徽章另一变体 |
| 灰/暗角标 | `hud_badge_grey/dark.png` | 用于「Moves 0」中小数字角标 |
| 大装饰底（cream） | `hud_panel_cream/_b.png` | 弹窗/Logo 板备用 |
| 完整 atlas 备份 | `_atlas_informationbar.png` | 1024×512，编辑器手动切 9-slice 用 |
| 难度横条 | `banner_normal/hard.png` `banner_difficulty1.png` | tipbanner 系列，可作 LevelSelect 关卡块 |

### 代码接入

修改 2 个文件，已经把上述资源接入运行时（保留 Graphics fallback，加载失败仍能跑）：

| 文件 | 改动要点 |
|---|---|
| `assets/scripts/ui/hud/HudView.ts` | `createTopBar` 用 `hud_level_badge_blue` 替换纯文本 Title；`createScorePanel` 左侧 ScorePanel 用 `hud_card_moves` 做底，右侧 RemainPanel 用 `hud_badge_red` 做底 |
| `assets/scripts/game/slot/SlotManager.ts` | `render()` 把 `drawRect 980×134` 改为 `Sprite + slot_bar_bg`，加载失败 fallback 到原 Graphics |

### 与原版游戏截图比对

参考 8games.net 网页版与 Apple App Store TW 截图（Oakever Games 1.78.4 版本），标注模块的视觉特征：

| 模块 | 原版特征 | 我们用的素材 | 匹配度 |
|---|---|---|---|
| Moves 卡片 | 金色立体卡片 + 金币图标 + 数字 | `hud_card_moves.png`（rgb 221,165,38 金色） | ✓ 高 |
| 关卡徽章 | 蓝紫色椭圆/盾牌 + "关卡 N" | `hud_level_badge_blue.png`（rgb 140,162,217 蓝） | ✓ 高 |
| 红旗角标 | 红旗形状 + "剩余 N" | `hud_badge_red.png`（rgb 218,133,145 红） | ✓ 高 |
| Hub 槽底 | 深蓝半透明长条，带 7 个圆角格 | `slot_bar_bg.png`（1486×405，灰白冰晶纹理） | △ 中（需在 Cocos 中调透明度） |

### 累计资源总数

| 时间点 | 操作 | 资源数 |
|---|---|---|
| 17:30 | 第一批：基础 UI + 背景 + Combo + Logo | 42 |
| 17:45 | 第二批：HUD 4 模块 + 备选 | +17 |
| **合计** | | **59 张图 + 59 张 .meta** |
