# Tile Explorer · Spine 动画接入需求 (Ivan 提单 · 2026-05-28)

> 资源根目录: `assets/resources/spine_seq/<资源>/<动画>/<动画>_NNN.png`(12fps)
> 预览查阅: `docs/spine_gallery.html`
> 拼写: 原文 `Appera` 实为 `Appear`(目录名),下面已统一。

---

## 一、Combo 动画 — 三消触发时,**6 选 1 随机播放**

| # | 资源 / 动画 | 出现位置 |
|---|---|---|
| 1 | `SunsetIsland / Appear` | 画面中心 |
| 2 | `wellDone3Bird / WellDone` | 画面中心 |
| 3 | `ClearCelebrateBottom / Celebration` | 左右两边各 1 个,**右边水平镜像** |
| 4 | `FlowerInFullBloom / Appear` | 出现在 combo 上**用户点击的特效上** |
| 5 | `NewFinishedCountTwoBirds / IdleTwoBirdsShortVer` | 画面下方 |
| 6 | `TakePhoto / Appear` | 画面中心 |

---

## 二、死亡画面

### 1. 新增动画(3 个)

| 资源 / 动画 | 位置 |
|---|---|
| `ReviveSorrowBird / Cry` | 画面下方,**不能遮挡死亡拍照区** |
| `Thorn_bottom / show` | 死亡页**外框左上方** |
| `Thorn_top / show` | 死亡页**外框右下方** |

### 2. 内容修改

- 死亡页展示的 7 张瓷砖 → 改为**玩家当前槽内实时瓷砖的形象**(失败那一刻槽里是什么就显示什么)。

---

## 三、胜利画面

| 资源 / 动画 | 位置 |
|---|---|
| `Trumpet / Appear` | **胜利对话框头上** |
| `FlowerInFullBloom / Appear` | 屏幕 **3-5 处随机位置** |
| `ClearCelebrateBottom / Celebration` | 画面**左侧** |
| `ClearCelebrateBottom / Celebration` | 画面**右侧**,**左右镜像** |

---

## 四、主页 Logo

**当前**: 主页用静态图 `assets/resources/art/ui/logo.png`
**改为**: 在原 logo 显示位置播放动画 `Logo / Appear` 替代静态图。

## 五、主页 4 处角标 UI（2026-05-28 追加 · 已实现）

> 修改文件: `assets/scripts/ui/home/HomeView.ts`
> 通用模板: `buildCornerCard()`（已扩展支持 `seqAnim` 序列帧动画参数）

| # | 节点名 | 位置 (x, y) | 当前内容 | 改为 | 状态 |
|---|---|---|---|---|---|
| 1 | `SaleCard` | (-440, 440) 左上限时特卖 | 静态 PNG `art/ui/home/banner_rocket` + "80% OFF" + "03:45:06" | **序列帧动画 `GoldenPig / loop`** | ✅ 已改 |
| 2 | `PiggyCard` | (-440, 220) 左下小猪储钱罐 | 静态 PNG `art/ui/home/icon_piggy` + "50 💰" | **序列帧动画 `Tile2DailySpinHomeEntrance / Idle`** | ✅ 已改 |
| 3 | `WheelCard` | (440, 220) 右下转盘抽奖 | 静态 PNG `art/ui/home/icon_wheel` + "#7" + "03:43:31" | **静态 PNG `art/ui/home/icon_coin_stack`** | ✅ 已改 |
| 4 | `CoinCapsule` | (340, 842) 右上金币胶囊 | 静态 PNG `art/ui/home/icon_coin_stack` + "257" 数字 | **保持原样**（本来就是 `icon_coin_stack`） | ➖ 无需改 |

### 实现说明

- 序列帧动画通过 `SequenceFrameRenderer` 组件挂载在 `CardIcon` 节点上，自动 loop 播放
- `buildCornerCard` 已扩展第 8 个可选参数 `seqAnim?: { name, animation }`：传入即用动画替代静态 PNG
- 所有徽章（badge）/ 倒计时（footer）布局保持不变，仅替换中央 90×90 icon 区
- 资源前提: `assets/resources/spine_seq/<资源>/<动画>/<动画>_NNN.png` 存在（GoldenPig/loop 6 帧、Tile2DailySpinHomeEntrance/Idle 已就位）
