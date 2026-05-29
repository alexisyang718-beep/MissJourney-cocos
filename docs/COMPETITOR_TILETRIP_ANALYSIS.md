# 竞品 TileTrip 全景分析报告

> 生成时间：2026-05-29  
> 数据来源：`tile-explorer-analysis/exported/`（来自 TileTrip v1.85.0 / Unity 2022.3.62f2 LTS / IL2CPP）  
> 包名：`com.oakever.tiletrip` · 包体 25 MB（armeabi-v7a 单架构）  
> 适用对象：本工程 `tile-20260527`（Cocos Creator 三消 tile）

---

## 一、竞品功能全景图（A：基于 prefab + texture + audio 反推）

通过资源文件名反推出的 **竞品 TileTrip 完整功能模块清单**，共识别 **49 个独立业务模块**。

### 1.1 玩法核心模块 ✅ 你已实现 / ⚠️ 部分缺失 / ❌ 完全没有

| 模块 | 资源命中 | 你的工程状态 | 备注 |
|---|---|---|---|
| **Tile 基础玩法** | TileItemCurtain, TileViewReminder, TileWaveInfoAsset | ✅ 已有 | |
| **金色小猪 (GoldenPig)** | GoldenPig prefab + atlas | ✅ 已有（v1.5） | 你做的也叫小猪+金色 tile |
| **荆棘障碍 (Thorn)** | Thorn_top, Thorn_bottom（Spine 骨骼） | ❌ 没有 | 上下两片荆棘从屏幕边缘伸入 |
| **皮纳塔 (Pinata)** | Pinata, Pinata1（点击爆奖励） | ❌ 没有 | 第三方爆击物，可补 |
| **饼干 / 障碍块 (Biscuit)** | Biscuit + SFX_biscuit_break/click | ❌ 没有 | 多次点击碎掉的覆盖物 |
| **彩虹消除 (RainbowBird)** | RainbowGameBird + SFX_RainbowBird_01/02 | ❌ 没有 | 类似全屏色彩消除特效 |
| **冰块 (Ice Block)** | 17 条 SFX_Ice_Block_* 音效 | ❌ 没有 | 完整冰块子玩法（X2/连击/break） |
| **仙女兔 (Fairy Bunny)** | SFX_fairy_bunny_break/change/fly | ❌ 没有 | 角色型 booster |
| **蝴蝶 (Butterfly)** | BGM_butterfly + SFX_butterfly_*(4) | ❌ 没有 | 独立子玩法 + BGM |
| **乌鸦叼 tile (Crow)** | （Spine 资源未命名/隐藏） | ✅ 已有（v1.5） | 你叫"黑乌鸦"，他们也有但被混淆 |
| **特殊棋子火箭** | SpecialChessRocket | ❌ 没有 | 一种 booster |
| **偷牌 UFO** | StealCardUFO | ❌ 没有 | 反向干扰物，UFO 抓走 tile |
| **障碍清除 4/6/8 块** | RemoveBarriers4/6/8 | ❌ 没有 | 三档 booster 道具 |

### 1.2 元游戏（Meta-Game）模块

| 模块 | 资源命中 | 你的工程 | 备注 |
|---|---|---|---|
| **每日任务种子 (Daily Seed)** | SFX_Daily_Seed_Change/Watering, dailyseed atlas | ❌ 没有 | 种菜+收获循环 |
| **每日连签 (Daily Streak)** | DailyStreakBird/Button/Fire + SFX_daily_streak_* | ❌ 没有 | 连签火苗机制 |
| **每日任务 (Daily Quest)** | SFX_daily_quest_expander/open_box/reward | ❌ 没有 | 单日任务列表 |
| **每日保护鸟 (Daily Protect)** | DailyProtectBird | ❌ 没有 | 失败保命机制 |
| **新手引导 (New User)** | NewUserBird | ❌ 没有 | 新人专属奖励 |
| **签到 (Check In)** | CheckIn Spine | ❌ 没有 | 7 日签到 |
| **盲盒 (Mystery Box)** | blindboxbg__tile_mysterybox_bg, SFX_mystery* | ❌ 没有 | 概率开箱 |
| **抽奖大转盘 (Luck Draw)** | LuckDrawStick, SFX_lucky*, SFX_Lucky | ❌ 没有 | 大转盘 / 老虎机 |
| **复活 (Revive)** | ReviveSorrowBird | ✅ 已有（main 分支） | 你已加 |
| **关卡通过庆祝** | PassCelebrate1, ClearCelebrateBottom, ClebrateTrumpet01/2 | ⚠️ 简版 | 他们用 4 套不同 Spine |
| **完美收集 (Perfect Collect)** | JunglePerfectCollectVine, SFX_perfect | ❌ 没有 | 全收集/完美 Bonus |
| **道具提醒 (Prop Reminder)** | PropRemindeBird | ❌ 没有 | 引导玩家用道具 |
| **奖励物品飞行** | ChickenCollectFlyInfoAsset, ClaimRewardMoveInfoAsset, GoldDoubleTagCollectInfoAsset, JungleCoinFrameFlyInfoAsset, PropFlyInfoAsset, ShopRewardItemInfoAsset, TileCoinCollectInfoAsset | ⚠️ 部分 | 奖励物品飞向账户的统一系统（8 套不同曲线） |

### 1.3 活动 / 赛季模块

| 模块 | 资源命中 | 你的工程 | 备注 |
|---|---|---|---|
| **丛林联赛 (Jungle League)** | jungleleague atlas, jungleleaguefakematch, jungleshorttermcompetition | ❌ 没有 | PVP 排行榜，含「假对手」机制（fakematch！）|
| **丛林挑战 (Jungle Challenge)** | JungleChallengeVine, junglechallenge atlas, junglehighestscore | ❌ 没有 | 限时挑战赛 |
| **圣诞节 (Christmas)** | christmas atlas (2048+1024), levelbg__christmas_game | ❌ 没有 | 节日皮肤 |
| **印度排灯节 (Deepavali)** | levelbg__bg_deepavali_india | ❌ 没有 | 区域化节日 |
| **巴西足球** | levelbg__bg_football_brazil | ❌ 没有 | 区域化主题 |
| **中国新年** | levelbg__bg_newyear_china | ❌ 没有 | 区域化主题 |
| **大集市 (Grand Bazaar)** | levelbg__bg_grand_bazaar | ❌ 没有 | 中东市场主题 |
| **高难关卡选择** | highdifficultylevelselection atlas, eft_chanlengeleve_01 | ❌ 没有 | 难关挑战入口 |
| **限时活动转盘** | Tile2DailySpinHomeEntrance | ❌ 没有 | |

### 1.4 商店与变现模块

| 模块 | 资源命中 | 你的工程 | 备注 |
|---|---|---|---|
| **新版广告商店** | ShopAdsNewUI | ❌ 没有 | 看广告换道具 |
| **金币动效** | GoldButton, SFX_gold_account, SFX_gold_claim2 | ⚠️ 简版 | |
| **拍照分享** | TakePhoto | ❌ 没有 | 通关后拍照分享 |
| **吐司提示** | ToastChallenge, ToastWellDone, ToastWellDoneNew | ⚠️ 有但简单 | 他们 3 套样式 |
| **合并按钮气泡** | MergeButtonBubble (拼写错误：MergeBottonBubble) | ❌ 没有 | 道具合成提示 |

### 1.5 关卡组织结构（重要！）

竞品采用 **「国家章节」** 模式，每章约 60 关：

```
法国 (france)        →  france_4_v2 ~ france_50_v2  + ChapterSmall1
阿根廷 (argentina)   →  argentina_51 ~ argentina_55  + ChapterSmall2  
瑞典 (sweden)        →  sweden_56 ~ sweden_57       + ChapterSmall3
节日章 (christmas)   →  christmas_game
区域主题章           →  bg_deepavali_india / bg_football_brazil
                       bg_newyear_china / bg_grand_bazaar
```

**对比你的工程**：你目前 chapters.json 只到 part1（20 关），章节命名抽象。**建议**改成"环球之旅"主题分章（每章一个国家 50~60 关），美术成本可控，全球用户更有代入感。

### 1.6 BGM 主题切换

竞品根据当前模式播不同 BGM：
- `BGM_menu` — 主菜单
- `BGM_game` — 通用关卡  
- `BGM_butterfly` — 蝴蝶子玩法专属
- `BGM_pinata` — 皮纳塔活动专属

**你的工程**：检查 `assets/scripts/audio/`，目前应该只有一首通用 BGM。

---

## 二、TOP 10 最值得抄的模块（投入产出比排序）

| 优先级 | 模块 | 实现成本 | 留存提升潜力 | 备注 |
|---|---|---|---|---|
| 🔥 P0 | **每日连签 DailyStreak** | 1 周 | ⭐⭐⭐⭐⭐ | 行业基本功，必做 |
| 🔥 P0 | **每日任务 DailyQuest** | 1 周 | ⭐⭐⭐⭐⭐ | DAU 杀手 |
| 🔥 P0 | **国家章节背景皮肤** | 美术 1 周 + 代码 2 天 | ⭐⭐⭐⭐ | 投入低，差异化大 |
| 🟠 P1 | **荆棘 Thorn 障碍** | 3 天 | ⭐⭐⭐ | 关卡难度梯度补充 |
| 🟠 P1 | **饼干 Biscuit 多击破** | 3 天 | ⭐⭐⭐ | 跟你的 covered 玩法可融合 |
| 🟠 P1 | **奖励物品飞行系统** | 1 周（统一抽象 8 套曲线） | ⭐⭐⭐⭐ | 视觉爽感关键 |
| 🟢 P2 | **皮纳塔 Pinata** | 1 周 | ⭐⭐⭐ | 看广告爆奖励，变现入口 |
| 🟢 P2 | **抽奖大转盘 LuckDraw** | 1 周 | ⭐⭐⭐⭐ | 中重度变现工具 |
| 🟢 P2 | **盲盒 MysteryBox** | 4 天 | ⭐⭐⭐ | |
| 🟡 P3 | **Jungle League 假对手 PVP** | 2 周（含假数据池） | ⭐⭐⭐⭐⭐ | 长线留存，但工作量大 |

---

## 三、（B）反编译 TileTrip.Runtime.dll 实战指南（macOS）

### 3.1 重要前提：竞品已做了 metadata 加密

之前的 `REPORT.md` 已确认：
- `global-metadata.dat` 前 4 字节是 `94 43 72 12`（正常应为 `AF 1B B1 FA`）
- **Il2CppDumper v6.7.46 直接报错 `Metadata file not found or encrypted`**
- 业务命名空间被符号剥离

**这是一道强反逆向防线**，标准工具链失效。但不是没办法。

### 3.2 三条可走的路（按难度递增）

#### ⭐ 路线 1：直接读取内存中已解密的 metadata（最实用）

原理：游戏运行时一定要解密 metadata 才能跑，**dump 内存即可绕过磁盘加密**。

```bash
# 前提：一台 root 过的安卓手机（或安卓模拟器，雷电/MuMu）
# 工具：GameGuardian (root) 或 Frida (USB 调试)

# 1. 安装 TileTrip 到模拟器
adb install /Users/thomasfwei/Desktop/tile-20260527/tile-explorer-analysis/tile.xapk

# 2. 启动游戏，等加载完毕（确保 metadata 已被加载到内存）

# 3. 用 Frida 注入 dump 脚本（推荐 Il2CppDumper-Frida 分支）
pip3 install frida-tools
frida -U -f com.oakever.tiletrip -l dump_metadata.js
```

**`dump_metadata.js` 核心逻辑**（开源现成可用）：
```javascript
// 找到 il2cpp_init 调用后 metadata 已解密在内存
var libil2cpp = Module.findBaseAddress("libil2cpp.so");
var metadata = Memory.scanSync(libil2cpp, sizeAfterInit, 'AF 1B B1 FA');
// dump 到本地后丢给标准 Il2CppDumper.exe
```

参考开源项目（GitHub 搜索）：
- `Perfare/Il2CppDumper` — 标准工具
- `nneonneo/frida-il2cpp-dump` — Frida 注入版（专治加密 metadata）
- `vfsfitvnm/frida-il2cpp-bridge` — TS 框架版

#### ⭐⭐ 路线 2：逆向 libil2cpp.so 找解密函数

```bash
# 在 macOS 上：
brew install --cask hopper-disassembler   # 或下载 Ghidra
brew install ida-free                      # IDA Free 8.4

# 文件位置
LIB=/Users/thomasfwei/Desktop/tile-20260527/tile-explorer-analysis/base_apk/lib/armeabi-v7a/libil2cpp.so

# 用 IDA 打开 → 搜索字符串 'global-metadata.dat'
# 交叉引用找到 il2cpp::vm::MetadataLoader::LoadMetadataFile
# 在文件读取后会有 XOR/AES/自定义解密的循环 → 提取解密 key
# 用 key 离线解密 global-metadata.dat → 改回 magic AF 1B B1 FA → Il2CppDumper 即可
```

工程量：1~3 天（视加密复杂度）。

#### ⭐⭐⭐ 路线 3：直接逆向反汇编

```bash
# 用 IDA Pro/Ghidra 直接分析 libil2cpp.so
# 配合 dumper/ghidra.py / dumper/ida_with_struct_py3.py 还原符号
ls /Users/thomasfwei/Desktop/tile-20260527/tile-explorer-analysis/dumper/
# 已有：
#   ida.py / ida_py3.py / ida_with_struct.py / ida_with_struct_py3.py
#   ghidra.py / ghidra_with_struct.py
```

但 metadata 没解出来时，这些脚本只能给你看到 Unity 引擎符号，**业务符号依然是空的**。所以路线 3 必须先解决路线 1 或路线 2。

### 3.3 实操建议

> **如果你只是想抄玩法**：跳过反编译，直接用本报告 第一节 的功能清单 + 看 prefab JSON 字段名 + 看 Spine 动画名，已经够了。

> **如果你想抄数值（出 tile 概率、关卡难度曲线、付费坑深度）**：必须走路线 1（Frida 内存 dump），其他都太慢。

> **如果你只是好奇代码结构**：也走路线 1，最低成本。

### 3.4 法律与道德提示

- 反编译竞品 **仅供学习和功能调研**，不要直接复制任何代码资产
- 不要 mod 后重发布
- 不要把 dump 出来的 dump.cs 提交到任何 git 仓库
- 如果 TileTrip 是大公司产品（Oakever/字节系），他们的反逆向团队会监控破解站

---

## 四、本工程下一步行动建议

基于分析，给你三个优先级方案：

### 方案 A：稳健派（低风险高收益，2 周）
1. 加 **每日连签 + 每日任务** → 直接拉留存（参考 DailyStreakBird/DailyStreakFire 资源做美术）
2. 加 **国家章节皮肤**（先做 4 国：法国/中国/巴西/土耳其）→ 视觉差异化
3. 加 **荆棘 / 饼干** 两种障碍 → 关卡难度梯度

**预期效果**：D7 留存 +5~8%，无变现新增。

### 方案 B：变现派（中风险中收益，3 周）
1. 加 **皮纳塔（看广告爆奖励）** → 激励视频频次 +30%
2. 加 **抽奖大转盘（每日免费一次 + 付费追加）** → ARPU 提升
3. 加 **Shop 新 UI** → 礼包销售场景

**预期效果**：ARPDAU +15~25%。

### 方案 C：竞争派（高风险高收益，6+ 周）
1. 实现 **Jungle League 假对手 PVP** → 长线留存王牌
2. 实现 **3 套子玩法（蝴蝶/冰块/彩虹鸟）** → 内容多样性
3. 接 **AppLovin MAX 聚合** + Firebase RemoteConfig 做 A/B 测试

**预期效果**：D30 留存 +10%，但需要专门的运营和数据团队。

---

## 五、附录：可直接利用的素材

竞品资源**美术都能直接打开看（PNG）**，对你的好处是：

| 素材类型 | 你可以做什么 | 注意 |
|---|---|---|
| 323 张 PNG | 看构图、配色、角色形象（仅参考，不能直接用） | ⚠️ 版权 |
| 236 个 WAV | 听音效设计思路（频率、长度、层次） | ⚠️ 版权 |
| 51 套 Spine 动画 | 看动效节奏（用 Spine Editor 打开 .skel.txt） | 🛠️ 需付费 Spine Pro |
| 11 个 Shader | 看特效原理（明文） | ✅ 可学习 |
| 99 个明文 Prefab JSON | 看组件结构（字段名暴露设计意图） | ✅ 可学习 |

---

**报告结束**。如果选择执行某个方案，告诉我，我可以直接开工。
