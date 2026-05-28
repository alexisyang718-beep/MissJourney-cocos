# 原版图集切图资产映射表

> 工具：`assets/scripts/tools/split_atlas.py`（BFS 连通分量切图，支持 numpy 加速）
> 临时切片输出：`assets/scripts/tools/_atlas_out/<atlas_name>/`（**不入仓**，仅供查阅）
> 入仓资源：`assets/resources/art/ui/home/`（已挑选的关键 PNG）

## 已切的图集

| 图集 | 切片数 | 主要内容 |
|---|---|---|
| `home__sactx-1` (1024×1024) | 78 | 大量 UI 按钮/图标（购物车/设置/地图针/小猪/转盘/绿按钮等） |
| `home__sactx-0` (2048×2048) | 43 | 头像（鹦鹉/熊猫/橘猫/狗等 8 个）、对话气泡、底框 |
| `piggybank` (2048×2048) | 9 | 小猪储钱罐、金币堆、罐子、绿叶 |
| `dailyseed` (2048×2048) | 39 | 每日种子主面板、各种植物（38 种）、新苗芽 |
| `shop1` (2048×1024) | 11 | 紫色面板、礼盒（红/橙顶）、金币散堆、金币胶囊 |
| `chaptersmall1/2/3` (2048×*) | 60+60+32 = 152 | **章节地标缩略图**（金门大桥/巴黎/罗马/尼亚加拉瀑布等 152 个国家地标） |

## 已入仓的精选资源（v1.5）

放在 `assets/resources/art/ui/home/`：

### 按钮底图

| 文件 | 来源 | 用途 |
|---|---|---|
| `btn_play_green.png` | home1_011 | 首页大关卡按钮底（绿色长胶囊） |
| `btn_capsule_navy.png` | home1_012 | 章节卡片底/通用胶囊（紫色） |
| `btn_round_blue.png` | home1_001 | 蓝色方按钮（圆角） |
| `btn_circle_blue.png` | home1_015 | 蓝色圆按钮 |

### 功能图标

| 文件 | 来源 | 用途 | 备注 |
|---|---|---|---|
| `icon_map.png` | home1_028 | 地图入口（彩色卡通+定位针） | 32×32 推荐 |
| `icon_shop.png` | home1_056 | 商城购物车 | **白色 PNG**，需 sprite.color 染色 |
| `icon_piggy.png` | home1_004 | 小猪储钱罐 | 彩色 |
| `icon_wheel.png` | home1_003 | 转盘抽奖（开启状态） | 彩色 |
| `icon_check_green.png` | home1_034 | 通关勋章/对勾 | 彩色 |
| `icon_alert.png` | home1_058 | 红色感叹号通知 | 彩色 |
| `icon_share.png` | home1_055 | 分享 | **白色 PNG** |
| `icon_giftbox.png` | home0_032 | （误标，是对话气泡，**待替换**） | ❌ 等 C 找正确礼盒 |
| `icon_coin_stack.png` | piggy_002 | 金币堆 | 彩色，HUD 顶部金币显示 |
| `icon_coin_single.png` | piggy_006 | 单个金币 | 彩色，奖励飞动 |

### 装饰/辅助

| 文件 | 来源 | 用途 |
|---|---|---|
| `mascot_parrot.png` | home0_030 | （误标，是烤鸡腿，**待替换**） |
| `banner_rocket.png` | home0_000 | 火箭飞行特卖横幅 |
| `avatar_cat.png` | home0_018 | 玩家头像（橘猫） |
| `avatar_default.png` | home0_018 | **默认头像（鹦鹉）** |
| `seed_panel.png` | seed_000 | 每日种子面板（绿色草坪+半圆顶罐） |
| `seed_sprout.png` | seed_035 | 新苗芽 |

### 个人信息弹窗用头像（v1.5.1）

`assets/resources/art/ui/home/avatars/` 12 张圆形动物头像（来自 home0_016 ~ home0_027）：

| 文件 | 动物 |
|---|---|
| avatar_016.png | 熊猫 |
| avatar_017.png | 粉猪 |
| avatar_018.png | 鹦鹉（默认） |
| avatar_019.png | 黑白猫 |
| avatar_020.png | 白猫 |
| avatar_021.png | 橘猫 |
| avatar_022.png | 哈士奇 |
| avatar_023.png | 考拉 |
| avatar_024.png | 小丑鱼 |
| avatar_025.png | 巨嘴鸟 |
| avatar_026.png | 贵宾犬 |
| avatar_027.png | 橘猫小 |

### TILE EXPLORER LOGO（v1.5.1）

| 文件 | 来源 | 用途 |
|---|---|---|
| `art/ui/logo.png` (382×272) | 录屏 frame_001.jpg 抠图 + 蓝天 alpha 抠透 | 首页中央大 LOGO |

### 已有的（之前切的）

| 文件 | 备注 |
|---|---|
| `art/ui/hud_back.png` | 返回箭头 |
| `art/ui/hud_setting.png` | 设置齿轮 |

## 待补 / 误切修正（建议交给 C）

| 缺失 | 原版位置 | 当前替代 |
|---|---|---|
| 鹦鹉吉祥物 | home0 大头像区找鹦鹉头像（绿色） | 暂用 logo 占位 |
| 礼盒 🎁 | shop1_006 / 007（粉色礼盒侧面+顶盖） | icon_giftbox 待替换 |
| FB "F" / 朋友 👥 | 原版无独立图，shop 图集可能有 | emoji 占位 |
| 客服 / 隐私 链接 | 原版可能在 dialog 图集 | 文字链接 |

## 章节缩略图映射（地图页用）

`chap1/`, `chap2/`, `chap3/` 共 152 张地标图，每张约 165×355 (chap1/2) 或 152×238 (chap3)。
**v1.5 关键章节使用建议**（按录屏视觉匹配）：

| 章节 | 缩略图建议 | 备注 |
|---|---|---|
| 法国 1-12 | chap1_???（巴黎铁塔夜景）+ chap1_002（葡萄牙城堡）等 | 待 D/C 人工挑选 |
| 阿根廷 13-80 | 需找类似巴塔哥尼亚草原 | 待挑选 |
| 瑞典 81-160 | 需找北欧极光/雪山 | 待挑选 |

---

## 重新切图

```bash
cd tile-explorer-cocos
python3 assets/scripts/tools/split_atlas.py \
  /path/to/atlas.png \
  assets/scripts/tools/_atlas_out/<name> \
  <prefix> 128 300
```

参数：alpha 阈值 128，最小像素 300。如果分块太多/太少，调整 alpha 或 min_pixels。

`_atlas_out/` 已在 `.gitignore`（待加，目前未加）。
