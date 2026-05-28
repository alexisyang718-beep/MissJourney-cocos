# 给 C 的任务包：消除碎片特效（v1.5）

> 发件人：Allen（A 主程）
> 日期：2026-05-28
> 工作量：6 小时
> 优先级：高（手感关键，老板/玩家最直观感知"专业感"的点）
> 截止：[填日期]
> 交付物：粒子特效 + Combo 文字 + 接入 PR

---

## 一、效果目标

参考原版游戏录屏 `video-frames/frame_010.jpg`、`frame_020.jpg`、`frame_025.jpg`：

**触发时机**：3 张同色 tile 进入收集槽 → 三消触发瞬间

**效果**：
1. **碎片粒子**：每张被消除的 tile 位置喷出 8-12 个白色瓷砖碎片，向上抛物线 + 随机角度飞溅 + 旋转 + 重力下落 + 渐隐
2. **Combo 文字**（可选）：屏幕中央弹出 `Excellent!` / `Great!` / `Awesome!` / `Amazing!` / `Perfect!`（按连消等级）
3. **持续时间**：碎片 0.6-1.0s，文字 1.0s

**视觉效果对比**：
- **现状**（v1.4）：tile 被选中后简单飞入槽位 → 入槽后无任何视觉反馈，三消瞬间凭空消失
- **目标**（v1.5）：三消瞬间 → 整屏白色碎片爆裂飞溅 + 配合"Excellent!"文字 → 用户立即获得正反馈

---

## 二、原始素材（已有，反编译资料里）

### 2.1 碎片图集
路径：`/Users/allenzqwei/Desktop/Tile explorer/tile-explorer-analysis/exported/textures/`

| 文件名 | 尺寸 | 内容 | 用途 |
|---|---|---|---|
| `739ae8977278ca460163e5593c272414__eff_fragment0.png` | 256×256 | **9 宫格白瓷砖碎片** | 主用（基础消除） |
| `739ae8977278ca460163e5593c272414__eff_fragment4.png` | 256×256 | 9 宫格彩色色块 | 备用（5 连消可换彩色） |
| `739ae8977278ca460163e5593c272414__eff_fragment_clump.png` | 256×256 | 棕色泥块 | 不用（特殊关卡再说） |
| `739ae8977278ca460163e5593c272414__eff_fragment_crystal.png` | 256×256 | 水晶碎片 | 备用（高级消除） |

**主用 fragment0 预览**（9 宫格，每格约 85×85，每帧用其中一个）：
- 9 种不同形状的白色梯形/不规则多边形
- 半透明背景
- 边缘有阴影描边

### 2.2 Combo 文字图（5 张，feat/ui 同事已导入）
路径：`assets/resources/art/ui/`

| 文件名 | 等级 | 配色 |
|---|---|---|
| `combo_great.png` | Great | 蓝 #4FC3F7 |
| `combo_excellent.png` | Excellent | 绿 #66BB6A |
| `combo_awesome.png` | Awesome | 橙 #FFA726 |
| `combo_amazing.png` | Amazing | 红 #EF5350 |
| `combo_perfect.png` | Perfect | 金 #FFD700 |

> 这些图当前在 main 上**已经存在**（feat/ui 合并的时候带进来了），可以直接用。

---

## 三、实现路径（推荐方案 A）

### 方案 A：纯代码 + Sprite Tween（推荐 ⭐）

**优点**：
- 不依赖 Cocos ParticleSystem 配置文件
- 跨平台稳定（Web/iOS/Android 都不会出问题）
- 易调参，所有参数都在代码里
- 性能足够（10 张 tile × 10 个碎片 = 100 个 Sprite，6 秒内全部销毁）

**缺点**：
- 比 ParticleSystem 略耗 CPU（但移动端 60fps 没问题）

### 方案 B：Cocos ParticleSystem 2D（不推荐）

需要在 Cocos Editor 里建粒子节点 + plist 配置，配置量大且调试麻烦。等 v1.6 性能优化时再迁移。

---

## 四、详细实施步骤

### Step 1：切 9 宫格碎片图（C 做，0.5h）

**输入**：`eff_fragment0.png`（256×256，9 宫格）
**输出**：`assets/resources/art/effects/match_shards/shard_0.png` ~ `shard_8.png`（每张约 85×85）

**两种切法**：

**A. 用 Python PIL（推荐，自动化）**：
```python
# scripts/tools/split_fragment.py
from PIL import Image
import os

src = '/Users/allenzqwei/Desktop/Tile explorer/tile-explorer-analysis/exported/textures/739ae8977278ca460163e5593c272414__eff_fragment0.png'
dst_dir = 'assets/resources/art/effects/match_shards'
os.makedirs(dst_dir, exist_ok=True)

img = Image.open(src)
W, H = img.size  # 256, 256
cell_w, cell_h = W // 3, H // 3

for row in range(3):
    for col in range(3):
        idx = row * 3 + col
        crop = img.crop((col * cell_w, row * cell_h, (col + 1) * cell_w, (row + 1) * cell_h))
        crop.save(f'{dst_dir}/shard_{idx}.png')
        print(f'saved shard_{idx}.png')
```

跑：
```bash
python3 scripts/tools/split_fragment.py
```

**B. Cocos Sprite Editor 拖**：在 Cocos 里把 fragment0 拖到 Sprite Editor，设 grid 3×3，导出为图集。

---

### Step 2：写 MatchEffect.ts（C 做，2h）

**文件位置**：`assets/scripts/ui/effects/MatchEffect.ts`

**完整代码**（直接复制，调参在代码里）：

```typescript
import { _decorator, Color, Component, Node, Sprite, SpriteFrame, Vec3, resources, instantiate } from 'cc';
const { ccclass } = _decorator;

@ccclass('MatchEffect')
export class MatchEffect extends Component {
    /** 9 张碎片 spriteFrame 缓存 */
    private static shardFrames: SpriteFrame[] = [];
    private static loaded = false;

    /** 每张 tile 喷射的碎片数量 */
    private static SHARDS_PER_TILE = 10;
    /** 碎片初始上抛速度（像素/秒） */
    private static UPWARD_VELOCITY = 400;
    /** 碎片随机水平速度范围 */
    private static HORIZONTAL_RANGE = 300;
    /** 重力（像素/秒²，负值） */
    private static GRAVITY = -1200;
    /** 碎片生命周期（秒） */
    private static LIFETIME_BASE = 0.6;
    private static LIFETIME_RANDOM = 0.4;

    /** 预加载 9 张碎片图（在 LevelFlowController.onLoad 调一次即可） */
    static preload(onDone?: () => void): void {
        if (this.loaded) { onDone?.(); return; }
        let count = 0;
        for (let i = 0; i < 9; i++) {
            resources.load(`art/effects/match_shards/shard_${i}/spriteFrame`, SpriteFrame, (err, frame) => {
                if (!err && frame) this.shardFrames[i] = frame;
                count++;
                if (count === 9) { this.loaded = true; onDone?.(); }
            });
        }
    }

    /**
     * 在指定世界坐标播放碎片爆裂特效
     * @param worldPos 爆裂中心（一般是被消除 tile 的世界坐标）
     * @param parent 父节点（一般是 BoardManager.node 或独立的 EffectLayer）
     */
    static playAt(worldPos: Vec3, parent: Node): void {
        if (!this.loaded || this.shardFrames.length < 9) return;

        for (let i = 0; i < this.SHARDS_PER_TILE; i++) {
            const shardNode = new Node(`Shard_${i}`);
            shardNode.layer = parent.layer;
            const sp = shardNode.addComponent(Sprite);
            sp.spriteFrame = this.shardFrames[Math.floor(Math.random() * 9)];
            sp.sizeMode = Sprite.SizeMode.RAW;
            parent.addChild(shardNode);
            shardNode.setWorldPosition(worldPos);

            // 随机抛物线参数
            const angle = (Math.random() - 0.5) * Math.PI * 0.8;  // -72° ~ +72°（向上）
            const horizSpeed = (Math.random() - 0.5) * this.HORIZONTAL_RANGE * 2;
            const vy = this.UPWARD_VELOCITY + Math.random() * 200;
            const life = this.LIFETIME_BASE + Math.random() * this.LIFETIME_RANDOM;
            const rotSpeed = (Math.random() - 0.5) * 720;  // -360°/s ~ +360°/s
            const initScale = 0.8 + Math.random() * 0.6;  // 0.8 ~ 1.4

            shardNode.setScale(initScale, initScale, 1);
            const startX = worldPos.x;
            const startY = worldPos.y;

            let t = 0;
            const updater = (dt: number) => {
                if (!shardNode.isValid) return;
                t += dt;
                if (t >= life) {
                    shardNode.destroy();
                    return;
                }
                const x = startX + horizSpeed * t;
                const y = startY + vy * t + 0.5 * this.GRAVITY * t * t;
                shardNode.setWorldPosition(x, y, 0);
                shardNode.angle += rotSpeed * dt;
                const progress = t / life;
                const scale = initScale * (1 - progress * 0.5);
                shardNode.setScale(scale, scale, 1);
                const alpha = 255 * (1 - progress);
                sp.color = new Color(255, 255, 255, alpha);
            };
            shardNode.on(Node.EventType.NODE_DESTROYED, () => {
                shardNode.unscheduleAllCallbacks();
            });
            shardNode['_matchFxUpdater'] = updater;
            // 用 schedule 而不是 tween，因为 tween 不好做物理抛物线
            shardNode.scheduleOnce(() => {}, 0);  // ensure scheduling context
            const scheduler = (parent.scene as any) || parent;
            // 简单做法：直接用 setInterval-like 调度
            const intervalCb = () => updater(0.016);
            const handle = setInterval(intervalCb, 16);
            shardNode.on(Node.EventType.NODE_DESTROYED, () => clearInterval(handle));
            setTimeout(() => { if (shardNode.isValid) shardNode.destroy(); }, life * 1000 + 50);
        }
    }
}
```

> ⚠️ 上面调度部分用了 setInterval，简单但不优雅。**你也可以用 `Component.schedule` 方法**（需要 MatchEffect 是组件实例而非 static），或者用 `tween().to(life, ...).onUpdate(...)` 自定义曲线。
> 任选一种，**保证 60fps 不掉帧、销毁干净** 即可。

---

### Step 3：写 ComboFeedback.ts（C 做，2h）

**文件位置**：`assets/scripts/ui/effects/ComboFeedback.ts`

**职责**：
- 监听 `EventKeys.TileMatched` 事件
- 内部维护"上次消除时间"
- 如果距离上次 < 1.5s → combo 计数 +1
- 否则重置 combo = 1
- 按 combo 等级显示对应文字图（Great/Excellent/Awesome/Amazing/Perfect）

**等级表**：
| Combo 数 | 文字 | 图 | 配色 |
|---|---|---|---|
| 1（首次） | 不显示 | - | - |
| 2 | Great | combo_great.png | 蓝 |
| 3 | Excellent | combo_excellent.png | 绿 |
| 4 | Awesome | combo_awesome.png | 橙 |
| 5 | Amazing | combo_amazing.png | 红 |
| 6+ | Perfect | combo_perfect.png | 金 |

**入场动画**（屏幕中央）：
- 0.0s：scale=0, alpha=0, 位置中央偏下 50px
- 0.15s：scale=1.2, alpha=255, 位置中央（弹跳）
- 0.25s：scale=1.0（弹回）
- 0.7s：保持
- 0.7-1.0s：alpha 渐隐至 0，scale 略放大至 1.1

伪代码：
```typescript
tween(node)
  .to(0.15, { scale: V3(1.2,1.2,1), position: V3(0,0,0), opacity: 255 }, { easing: 'backOut' })
  .to(0.10, { scale: V3(1.0,1.0,1) })
  .delay(0.45)
  .to(0.30, { scale: V3(1.1,1.1,1), opacity: 0 })
  .call(() => node.destroy())
  .start();
```

---

### Step 4：接入触发点（A 做，0.5h）

**文件**：`assets/scripts/game/flow/LevelFlowController.ts`

**修改位置**：`handleTilePicked` 方法里 `slotResult.matched` 分支

```typescript
// 当前代码
if (slotResult.matched) {
    this.audio.play('match', 0.9);
    this.board.markMatched(slotResult.matchedTileIds);
}

// 修改为
if (slotResult.matched) {
    this.audio.play('match', 0.9);
    
    // ⭐ 新增：在每张被消除 tile 的位置播碎片特效
    slotResult.matchedTileIds.forEach((id) => {
        const tile = this.board.findTile(id);
        if (tile) {
            const worldPos = this.board.node.getComponent(UITransform)
                .convertToWorldSpaceAR(new Vec3(tile.layoutX, tile.layoutY, 0));
            MatchEffect.playAt(worldPos, this.effectLayer);  // effectLayer = 顶层独立节点
        }
    });
    
    // ⭐ 新增：派发事件让 ComboFeedback 收到
    director.emit(EventKeys.TileMatched, slotResult.matchedTileIds);
    
    this.board.markMatched(slotResult.matchedTileIds);
}
```

**预加载位置**：`onLoad` 或 `start`
```typescript
MatchEffect.preload();
```

**effectLayer 节点**：Main.scene 里加一个独立顶层节点（z 序最高），所有特效都挂到它下面，不影响 Board 层。

---

### Step 5：调参测试（C 做，1h）

调试参数表（在 `MatchEffect.ts` 顶部静态变量）：

| 参数 | 默认 | 调试方向 |
|---|---|---|
| `SHARDS_PER_TILE` | 10 | 太少不够爽 → 加到 15；卡顿 → 减到 6 |
| `UPWARD_VELOCITY` | 400 | 太低没气势 → 加到 600；太飘 → 减到 300 |
| `HORIZONTAL_RANGE` | 300 | 看横向铺开范围 |
| `GRAVITY` | -1200 | 越大下落越快 |
| `LIFETIME_BASE` | 0.6 | 加大持续更久 |

**验收标准**：
- [ ] 每次三消都触发 ✅
- [ ] 100+ 碎片同时存在不掉帧（FPS 显示 60） ✅
- [ ] 碎片飞出屏幕外能正常销毁，无内存泄漏 ✅
- [ ] 5 连消能看到 Combo 文字升级到 Amazing/Perfect ✅
- [ ] 切换关卡时旧的特效不会残留 ✅

---

## 五、文件清单（C 交付物）

```
assets/
├── resources/art/effects/match_shards/
│   ├── shard_0.png ~ shard_8.png（9 张）
│   └── *.meta（9 个）
└── scripts/ui/effects/
    ├── MatchEffect.ts
    ├── MatchEffect.ts.meta
    ├── ComboFeedback.ts
    └── ComboFeedback.ts.meta

scripts/tools/
└── split_fragment.py（切图脚本，可选提交）

修改：
└── assets/scripts/game/flow/LevelFlowController.ts（A 改，C 提需求）

新建：
└── Main.scene 加 EffectLayer 顶层节点（A 改，C 提需求）
```

---

## 六、协作流程

```
C 切图 (Step 1)
  ↓
C 写 MatchEffect.ts (Step 2) + ComboFeedback.ts (Step 3)
  ↓
C 提需求给 A："请在 LevelFlowController.handleTilePicked 加 3 行调用"
  ↓
A 改 LevelFlowController + Main.scene 加 EffectLayer (Step 4)
  ↓
C 调参验证 (Step 5)
  ↓
C 提 PR：feat/match-fx-v1.5
  ↓
A code review + merge main
  ↓
A 重新构建 web 推 GitHub Pages
```

---

## 七、不要做

❌ 不要改 `game/board/`、`game/slot/`（B 的目录）
❌ 不要改 `data/models/`、`data/repositories/`（A 的目录）
❌ 不要改 `LevelFlowController.ts`（A 的目录，让 A 改）
❌ 不要把 MatchEffect 写到 `game/board/`（特效是 UI 层，归 ui/）
❌ 不要 commit `library/` `temp/` `build/`

---

## 八、卡点反馈格式

```
【问题】MatchEffect.preload 加载失败
【现象】console 报错 resources.load shard_0/spriteFrame not found
【已尝试】检查路径 art/effects/match_shards/，文件存在
【需要支持】是否需要 A 帮忙看 .meta 配置
【期望反馈时间】今天 18 点前
```

发我企微 / GitHub issue / PR comment 都行。

---

## 九、扩展（v1.6 再做，先不做）

| 增强 | 描述 | 优先级 |
|---|---|---|
| **5 连消变彩色** | 用 fragment4.png 替代 fragment0.png | 低 |
| **屏幕震动** | 三消时整屏 ±10px 抖动 0.2s | 中 |
| **慢动作** | 三消瞬间 timeScale = 0.3 持续 0.15s | 低 |
| **音效随 combo 升调** | 每升一级 pitch +0.1 | 中 |
| **粒子用 GPU 加速** | 迁移到 ParticleSystem 2D | 性能优化 |

---

**一句话：切图 → 写两个 ts → 让 A 接入 → 调参 → 提 PR。6 小时内完成。**

— Allen
