/**
 * 三消碎片瀑布特效（v1.5 第四版，按原版录屏 frame_021/004 还原）
 *
 * 设计：
 * - 发射点：收集槽内被消除的 3 张 tile 位置
 * - 形态：从发射点向下 + 向外侧扩散，瀑布状下泻
 * - 数量：每张消除 tile 30 个粒子，3 张总 90 个
 * - 横向方向：每张 tile 单独随机一个主方向（左/右）
 * - 持续：0.8-1.4s
 *
 * 素材：art/effects/match_shards/shard_0~8 (来自 eff_fragment0.png)
 *
 * 用法：
 *   1) 启动调 MatchEffect.preload()
 *   2) 三消时对每个槽位坐标调 MatchEffect.playWaterfall(slotWorldPos, parent)
 */

import { _decorator, Color, Component, Node, Sprite, SpriteFrame, UITransform, Vec3 } from 'cc';
import { loadSpriteFrameFromResources } from '../common/UiFactory';

const { ccclass } = _decorator;

@ccclass('MatchEffect')
export class MatchEffect extends Component {
    private static shardFrames: SpriteFrame[] = [];
    private static loaded = false;
    private static loading = false;

    // ===== 瀑布参数 =====
    /** 每个发射点的粒子数（3 个发射点 = 270 总粒子，原版手感）*/
    private static SHARDS_PER_POINT = 90;
    /** 主体存活时间 */
    private static LIFETIME_BASE = 0.9;
    private static LIFETIME_RANDOM = 0.5;
    /** 初始向下速度（瀑布感） */
    private static INITIAL_VY = -100;
    private static INITIAL_VY_RANDOM = 250;
    /** 横向：基础速度 + 随机扰动（向 direction 侧瀑布扩散） */
    private static HORIZ_BASE = 150;
    private static HORIZ_RANDOM = 350;
    /** 重力（向下加速，让瀑布下泻感更强） */
    private static GRAVITY = -1800;
    /** 旋转 */
    private static ROTATION_RANGE = 720;
    /** 起始尺寸 */
    private static INITIAL_SCALE_MIN = 0.7;
    private static INITIAL_SCALE_MAX = 1.4;
    /** 结束尺寸缩放 */
    private static END_SCALE_RATIO = 0.4;
    /** 渐隐开始时机 */
    private static FADE_START = 0.65;
    /** 发射点扰动（在 tile 位置 ±N 范围内随机生成） */
    private static EMIT_OFFSET = 40;
    /** 时间错峰：粒子在 0.12s 内分批发射，更瀑布感 */
    private static EMIT_DURATION_MS = 120;

    static preload(onDone?: () => void): void {
        if (this.loaded) { onDone?.(); return; }
        if (this.loading) {
            const timer = setInterval(() => {
                if (this.loaded) { clearInterval(timer); onDone?.(); }
            }, 30);
            return;
        }
        this.loading = true;
        let count = 0;
        for (let i = 0; i < 9; i++) {
            loadSpriteFrameFromResources(`art/effects/match_shards/shard_${i}`, (frame) => {
                if (frame) this.shardFrames[i] = frame;
                count++;
                if (count === 9) {
                    this.loaded = true;
                    this.loading = false;
                    onDone?.();
                }
            });
        }
    }

    /**
     * 在指定世界坐标播瀑布特效（30 个粒子向某一侧瀑布喷出）
     * @param emitWorldPos 发射点世界坐标
     * @param parent 父节点
     * @param direction 主方向 -1=左, 1=右, 0=随机
     */
    static playWaterfall(emitWorldPos: Vec3, parent: Node, direction: number = 0): void {
        if (!this.loaded || this.shardFrames.length < 9) {
            this.preload();
            return;
        }
        if (!parent || !parent.isValid) return;

        const dir = direction === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(direction);

        // 时间错峰发射
        const total = this.SHARDS_PER_POINT;
        const intervalMs = this.EMIT_DURATION_MS / total;
        let i = 0;
        const emitTimer = setInterval(() => {
            if (i >= total) {
                clearInterval(emitTimer);
                return;
            }
            this.spawnShard(emitWorldPos, parent, dir);
            i++;
        }, intervalMs);
    }

    /** 兼容旧 API（行为同 playWaterfall） */
    static playAt(worldPos: Vec3, parent: Node): void {
        this.playWaterfall(worldPos, parent);
    }

    private static spawnShard(emitWorldPos: Vec3, parent: Node, direction: number): void {
        const shardNode = new Node('Shard');
        shardNode.layer = parent.layer;
        const sp = shardNode.addComponent(Sprite);
        sp.spriteFrame = this.shardFrames[Math.floor(Math.random() * 9)];
        sp.sizeMode = Sprite.SizeMode.RAW;

        const tr = shardNode.getComponent(UITransform) ?? shardNode.addComponent(UITransform);
        if (sp.spriteFrame) {
            const rect = sp.spriteFrame.rect;
            tr.setContentSize(rect.width, rect.height);
        }

        parent.addChild(shardNode);

        // 起点：发射点 ±EMIT_OFFSET 范围内随机散开
        const startX = emitWorldPos.x + (Math.random() - 0.5) * 2 * this.EMIT_OFFSET;
        const startY = emitWorldPos.y + (Math.random() - 0.5) * 2 * this.EMIT_OFFSET;
        shardNode.setWorldPosition(new Vec3(startX, startY, 0));

        // 横向：主方向 + 随机扰动
        const horizSpeed = direction * (this.HORIZ_BASE + Math.random() * this.HORIZ_RANDOM)
                         + (Math.random() - 0.5) * 120;  // 反向小扰动让边缘有粒子
        // 纵向：初始向下（瀑布）+ 随机扰动
        const vy = this.INITIAL_VY + Math.random() * this.INITIAL_VY_RANDOM;

        const life = this.LIFETIME_BASE + Math.random() * this.LIFETIME_RANDOM;
        const rotSpeed = (Math.random() - 0.5) * this.ROTATION_RANGE * 2;
        const initScale = this.INITIAL_SCALE_MIN + Math.random() * (this.INITIAL_SCALE_MAX - this.INITIAL_SCALE_MIN);
        const endScale = initScale * this.END_SCALE_RATIO;

        shardNode.setScale(initScale, initScale, 1);

        let t = 0;
        const FRAME_MS = 16;
        const handle = setInterval(() => {
            if (!shardNode.isValid) {
                clearInterval(handle);
                return;
            }
            t += FRAME_MS / 1000;
            if (t >= life) {
                clearInterval(handle);
                shardNode.destroy();
                return;
            }
            const progress = t / life;
            const x = startX + horizSpeed * t;
            const y = startY + vy * t + 0.5 * this.GRAVITY * t * t;
            shardNode.setWorldPosition(x, y, 0);
            shardNode.angle = (shardNode.angle + rotSpeed * (FRAME_MS / 1000)) % 360;
            const scale = initScale + (endScale - initScale) * progress;
            shardNode.setScale(scale, scale, 1);
            let alpha = 255;
            if (progress > this.FADE_START) {
                const fadeProgress = (progress - this.FADE_START) / (1 - this.FADE_START);
                alpha = 255 * (1 - fadeProgress);
            }
            sp.color = new Color(255, 255, 255, alpha);
        }, FRAME_MS);

        shardNode.once(Node.EventType.NODE_DESTROYED, () => clearInterval(handle));
    }
}
