# 消除碎片特效原版参数复刻表

> 原文档：`docs/BRIEF_FOR_C_MATCH_FX.md`
> 用途：补充给 C 的精确参数，照原版手感实现
> 数据来源：
> 1. 反编译 prefab json（`tile-explorer-analysis/exported/prefabs/...-7637875102593675964.json`）
> 2. 录屏 frame_004 / frame_021 视觉测算
> 3. 三消游戏行业惯例

---

## 一、原版粒子系统结构（确认）

反编译出 1 个粒子系统父节点，下挂 **8 个子粒子发射器**：

```
TileMatchEffect (父节点)
│
├── _fragmentParticle      ← 主层：白瓷砖碎片（用 eff_fragment0.png 9 宫格）
├── _fragment2Particle     ← 次主层：可能彩色版（5 连消用 eff_fragment4.png）
├── _fragmentSupParticle   ← 辅助层 1：小颗粒/碎屑（用 eff_fragment_sand 或 _line）
├── _fragment2SupParticle  ← 辅助层 2：与 sup 配对
│
└── 4 个 Renderer + 2 个 Material（Normal / Ice）
    ├── _fragmentNormalMat ← 普通材质（默认）
    └── _fragmentIceMat    ← 冰块材质（特殊关）
```

**结论**：原版是**多层粒子叠加**，不是单一粒子系统。

---

## 二、推荐参数（v1 实现，单层 fragment0）

按 BRIEF_FOR_C_MATCH_FX.md 写的 MatchEffect.ts，**先做单层版，效果已经够用**：

### 2.1 主粒子（fragment0 白瓷砖）

| 参数 | 推荐值 | 说明 |
|---|---|---|
| `SHARDS_PER_TILE` | **12** | 原版肉眼数 ~50/tile，但 50 太重，12 已经够爽 |
| `LIFETIME_BASE` | **0.55s** | 主体存活时间 |
| `LIFETIME_RANDOM` | **0.25s** | 随机扰动（0.55-0.80s） |
| `UPWARD_VELOCITY` | **450 px/s** | 初始上抛速度 |
| `UPWARD_RANDOM` | **150 px/s** | 上抛随机扰动 |
| `HORIZONTAL_RANGE` | **±280 px/s** | 横向扩散速度 |
| `EMISSION_ANGLE` | **±60°** | 上方扇形 |
| `GRAVITY` | **-1400 px/s²** | 重力（视觉感觉略强） |
| `ROTATION_SPEED` | **±540°/s** | 旋转扰动 |
| `INITIAL_SCALE` | **0.7 ~ 1.3** | 起始尺寸随机 |
| `END_SCALE_RATIO` | **0.5** | 结束时缩到 50% |
| `START_ALPHA` | **255** | 起始完全不透明 |
| `END_ALPHA` | **0** | 结束完全透明 |
| `FADE_START` | **70%** | 生命周期前 70% 完全不透明，最后 30% 渐隐 |

### 2.2 渲染层级

- 父节点：单独的 `EffectLayer`，层级在棋盘**之上**、HUD **之下**
- 粒子节点 z 序：高于所有 tile

### 2.3 性能预算

| 场景 | 同时存在粒子数 | FPS 影响 |
|---|---|---|
| 单次三消（3 tile） | 36 个 | 60fps 无压力 |
| 5 连消（15 tile） | 180 个 | 60fps 无压力 |
| 10 连消极端情况 | 360 个 | 50-55fps（可接受） |

**优化策略**（>200 个粒子时）：
- 启用对象池（销毁的 shard node 进池等下次复用）
- 用 `Camera.cullingMask` 剔除屏幕外粒子

---

## 三、推荐参数（v2 实现，多层叠加）

如果 v1 单层做完后觉得还是不够"原版味"，按这个加 sup 辅助层：

### 3.1 辅助粒子（sup 小颗粒）

| 参数 | 推荐值 | 说明 |
|---|---|---|
| 贴图 | `eff_fragment_sand.png` 或 `eff_fragment_line.png` | 小颗粒/线状 |
| `SHARDS_PER_TILE` | **20** | 比主层多 |
| `LIFETIME_BASE` | **0.4s** | 比主层短 |
| `UPWARD_VELOCITY` | **600 px/s** | 飞得更快 |
| `INITIAL_SCALE` | **0.3 ~ 0.5** | 比主层小 |
| `EMISSION_ANGLE` | **±90°** | 全方位扩散 |
| `GRAVITY` | **-1800 px/s²** | 下落更快 |

→ 视觉效果：主层是大块碎片飞溅，sup 层是细小颗粒填充空间，叠加后画面感更"满"。

### 3.2 5 连消彩色版

- 普通三消：用 `fragment0` 白瓷砖
- 5 连消：切到 `fragment4`（彩色），同时屏幕震动 0.15s ±8px

---

## 四、Combo 文字弹出参数

参考 frame_006「太棒了」/ frame_026「势不可挡」，这是 Spine 动画。

### 4.1 简化版（不用 Spine，纯 Sprite Tween）

| 参数 | 值 |
|---|---|
| 入场缩放 | 0 → 1.3 → 1.0（弹跳，0.25s） |
| 持续时间 | 0.7s |
| 退场 | 0.3s 渐隐至透明，缩放至 1.15 |
| 位置 | 屏幕中心略偏上（-100 px） |
| 配色 | 按等级（Great=蓝/Excellent=绿/Awesome=橙/Amazing=红/Perfect=金） |
| 阴影 | 黑色 50% 透明，offset (3, -3) |
| 描边 | 白色，宽 4px |

### 4.2 进阶版（用原版 Spine）

复用反编译资源：
```
text/06999f8d4b50b86e920129378b846858__ToastWellDone.atlas.txt
text/06999f8d4b50b86e920129378b846858__ToastWellDone.skel.txt
text/06999f8d4b50b86e920129378b846858__ToastWellDoneNew.atlas.txt
text/06999f8d4b50b86e920129378b846858__ToastWellDoneNew.skel.txt
textures/06999f8d4b50b86e920129378b846858__ToastWellDone.png
textures/06999f8d4b50b86e920129378b846858__ToastWellDoneNew.png
```

转后缀 `.txt → .skel/.atlas`，导入 Cocos 用 `sp.Skeleton` 组件直接播。

---

## 五、Combo 升级判定

| Combo 数 | 触发条件 | 文字 | 配色 | 音效音调 |
|---|---|---|---|---|
| 1 | 第一次三消 | （不显示） | - | C |
| 2 | 距上次 < 1.5s | Great! | 蓝 | C# (+0.05) |
| 3 | 距上次 < 1.5s | Excellent! | 绿 | D (+0.10) |
| 4 | 距上次 < 1.5s | Awesome! | 橙 | D# (+0.15) |
| 5 | 距上次 < 1.5s | Amazing! | 红 | E (+0.20) |
| 6+ | 距上次 < 1.5s | Perfect! | 金 | F (+0.25) |

**重置条件**：超过 1.5s 没新消除 → combo = 1

**屏幕反馈强度**（v2 加）：
| Combo | 震动 | 慢动作 | BGM 音量减 |
|---|---|---|---|
| 1-2 | 无 | 无 | 无 |
| 3 | ±4 px, 0.1s | 无 | 无 |
| 4 | ±6 px, 0.15s | 无 | -10% 0.5s |
| 5 | ±8 px, 0.2s | 0.5x 0.1s | -20% 0.7s |
| 6+ | ±10 px, 0.25s | 0.3x 0.15s | -30% 1.0s |

---

## 六、原版资源完整路径

### 主用（v1 必用）
```
/Users/allenzqwei/Desktop/Tile explorer/tile-explorer-analysis/exported/textures/
├── 739ae8977278ca460163e5593c272414__eff_fragment0.png        ← 9 宫格白瓷砖（256×256）
└── 739ae8977278ca460163e5593c272414__eff_fragment4.png        ← 9 宫格彩色（5 连消备用）
```

### 辅助（v2 可加）
```
└── 739ae8977278ca460163e5593c272414__eff_fragment_sand.png    ← 沙粒
└── 739ae8977278ca460163e5593c272414__eff_fragment_sand1.png   ← 沙粒变种
└── 739ae8977278ca460163e5593c272414__eff_fragment_line.png    ← 线状光纹
└── 739ae8977278ca460163e5593c272414__eff_fragment_drip_002.png ← 滴状（液态关）
```

### 主题特效（v3 按章节配）
```
└── eff_fragment_marble.png    大理石（高级关）
└── eff_fragment_crystal.png   水晶（宝石关）
└── eff_fragment_glass.png     玻璃（透明关）
└── eff_fragment_jadeite.png   翡翠（绿色关）
└── eff_fragment_agate.png     玛瑙（紫色关）
└── eff_fragment_wood.png      木头（自然关）
└── eff_fragment_iron.png      铁（金属关）
└── eff_fragment_stone.png     石头（远古关）
└── eff_fragment_rock_black.png 黑石（暗黑关）
└── eff_fragment_shell.png     贝壳（海洋关）
└── eff_fragment_petal_001.png 花瓣（花卉关）
└── eff_fragment_plush.png     毛绒（甜美关）
└── eff_fragment_biscuit.png   饼干（甜品关）
└── eff_fragment_clump.png     泥块（土系关）
```

### Combo 文字 Spine（v2 用）
```
text/06999f8d4b50b86e920129378b846858__ToastWellDone.atlas.txt    （重命名 .atlas）
text/06999f8d4b50b86e920129378b846858__ToastWellDone.skel.txt     （重命名 .skel）
textures/06999f8d4b50b86e920129378b846858__ToastWellDone.png
```

---

## 七、原版无法精确还原的部分

诚实说明：

| 项 | 状态 | 处理 |
|---|---|---|
| **粒子曲线**（速度/缩放/颜色 over lifetime） | ❌ 反编译没导出 | 用上面推荐参数（视觉测算） |
| **粒子初始随机分布**（方形/圆形/锥形发射） | ❌ 反编译没导出 | 用扇形 ±60°（截图测算） |
| **粒子贴图随机轮换频率** | ❌ 反编译没导出 | 每个粒子生成时随机抽 1 张（标准做法） |
| **粒子总数** | ❌ 反编译没导出 | 推荐 12/tile（截图肉眼测算 ≈ 50/tile，按 12 优化） |
| **音效配套** | ⚠️ 反编译有，路径在 `audio/SFX_combo_*.wav` | C 找 D 帮接入 |

---

## 八、实施 checklist（C 收）

- [ ] 切 `eff_fragment0.png` 9 宫格 → `assets/resources/art/effects/match_shards/shard_0~8.png`
- [ ] 写 `MatchEffect.ts`（按本文档参数）
- [ ] 写 `ComboFeedback.ts`（按本文档第五节判定逻辑）
- [ ] A 在 `LevelFlowController.handleTilePicked` 加调用
- [ ] 调参验证：
  - [ ] 单 tile 消除：碎片自然飞溅 + 重力下落
  - [ ] 三消同时：3 个发射点同时爆裂
  - [ ] 5 连消：combo 文字升到 Amazing
  - [ ] 性能：FPS 60 稳定
  - [ ] 内存：无残留粒子（切关后特效全销毁）

---

— Allen
