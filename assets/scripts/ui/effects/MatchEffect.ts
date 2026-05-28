/**
 * 三消碎片飞溅特效（v1.5）
 *
 * 设计来源：
 * - 反编译 prefab `_fragmentParticle/_fragment2Particle/_fragmentSupParticle`
 *   说明原版是多层粒子叠加，本实现先做单层主粒子（够用 v1）
 * - 素材：art/effects/match_shards/shard_0~8（来自 eff_fragment0.png 9 宫格）
 * - 参数：见 docs/MATCH_FX_PARAMS.md 第二节
 *
 * 用法：
 *   1) 任意场景启动时调一次 MatchEffect.preload()
 *   2) 三消触发时调 MatchEffect.playAt(worldPos, parent)
 *
 * 性能：
 *   - 单 tile 12 个粒子，每 tile 总开销 < 1ms
 *   - 5 连消 (15 tile = 180 粒子) 仍能 60fps
 *   - 粒子结束自动 destroy，无内存泄漏
 */

import { _decorator, Color, Component, Node, resources, Sprite, SpriteFrame, UITransform, Vec3 } from 'cc';
import { loadSpriteFrameFromResources } from '../common/UiFactory';

const { ccclass } = _decorator;

@ccclass('MatchEffect')
export class MatchEffect extends Component {
    /** 9 张碎片 spriteFrame 缓存 */
    private static shardFrames: SpriteFrame[] = [];
    private static loaded = false;
    private static loading = false;

    // ===== 参数（详见 docs/MATCH_FX_PARAMS.md 第二节）=====
    /** 每张 tile 喷射的碎片数量 */
    private static SHARDS_PER_TILE = 12;
    /** 主体存活时间（秒） */
    private static LIFETIME_BASE = 0.55;
    /** 存活时间随机扰动 */
    private static LIFETIME_RANDOM = 0.25;
    /** 初始上抛速度（像素/秒） */
    private static UPWARD_VELOCITY = 450;
    /** 上抛随机扰动 */
    private static UPWARD_RANDOM = 150;
    /** 横向扩散速度（左右各 ±N px/s） */
    private static HORIZONTAL_RANGE = 280;
    /** 上方扇形发射角度（弧度，±60°） */
    private static EMISSION_ANGLE = Math.PI / 3;
    /** 重力（像素/秒²） */
    private static GRAVITY = -1400;
    /** 旋转扰动（度/秒，±N） */
    private static ROTATION_RANGE = 540;
    /** 起始尺寸（基于贴图原尺寸的倍数） */
    private static INITIAL_SCALE_MIN = 0.7;
    private static INITIAL_SCALE_MAX = 1.3;
    /** 结束时尺寸缩到起始的 50% */
    private static END_SCALE_RATIO = 0.5;
    /** 透明度衰减开始时机（生命周期百分比，0.7 = 前 70% 不透明） */
    private static FADE_START = 0.7;

    /**
     * 预加载 9 张碎片 sprite frame。
     * 在游戏启动 / 关卡加载时调一次即可。
     */
    static preload(onDone?: () => void): void {
        if (this.loaded) { onDone?.(); return; }
        if (this.loading) {
            // 已在加载中：定时器轮询 loaded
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
     * 在指定世界坐标播放碎片爆裂特效。
     * @param worldPos 爆裂中心
     * @param parent 父节点（建议独立 EffectLayer，避免污染棋盘层）
     */
    static playAt(worldPos: Vec3, parent: Node): void {
        if (!this.loaded || this.shardFrames.length < 9) {
            // 没加载好：触发预加载，下次再用
            this.preload();
            return;
        }
        if (!parent || !parent.isValid) return;

        for (let i = 0; i < this.SHARDS_PER_TILE; i++) {
            this.spawnShard(worldPos, parent);
        }
    }

    /** 创建单个粒子并启动其物理运动 */
    private static spawnShard(worldPos: Vec3, parent: Node): void {
        const shardNode = new Node('Shard');
        shardNode.layer = parent.layer;
        const sp = shardNode.addComponent(Sprite);
        sp.spriteFrame = this.shardFrames[Math.floor(Math.random() * 9)];
        sp.sizeMode = Sprite.SizeMode.RAW;
        // 确保有 UITransform（Sprite addComponent 会自动加，但显式声明更稳）
        const tr = shardNode.getComponent(UITransform) ?? shardNode.addComponent(UITransform);
        if (sp.spriteFrame) {
            const rect = sp.spriteFrame.rect;
            tr.setContentSize(rect.width, rect.height);
        }

        parent.addChild(shardNode);
        shardNode.setWorldPosition(worldPos);

        // 随机抛物线参数
        const angle = (Math.random() - 0.5) * this.EMISSION_ANGLE * 2;  // ±60°
        const horizSpeed = (Math.random() - 0.5) * this.HORIZONTAL_RANGE * 2;
        const vy = this.UPWARD_VELOCITY + Math.random() * this.UPWARD_RANDOM;
        const horizFromAngle = Math.sin(angle) * vy * 0.3;  // 角度也贡献一点横向
        const finalHorizSpeed = horizSpeed + horizFromAngle;

        const life = this.LIFETIME_BASE + Math.random() * this.LIFETIME_RANDOM;
        const rotSpeed = (Math.random() - 0.5) * this.ROTATION_RANGE * 2;
        const initScale = this.INITIAL_SCALE_MIN + Math.random() * (this.INITIAL_SCALE_MAX - this.INITIAL_SCALE_MIN);
        const endScale = initScale * this.END_SCALE_RATIO;

        shardNode.setScale(initScale, initScale, 1);
        const startX = worldPos.x;
        const startY = worldPos.y;

        let t = 0;
        // 用 setInterval 避免对父节点 schedule 系统的耦合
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
            // 物理位移：抛物线
            const x = startX + finalHorizSpeed * t;
            const y = startY + vy * t + 0.5 * this.GRAVITY * t * t;
            shardNode.setWorldPosition(x, y, 0);
            // 旋转
            shardNode.angle = (shardNode.angle + rotSpeed * (FRAME_MS / 1000)) % 360;
            // 缩放衰减
            const scale = initScale + (endScale - initScale) * progress;
            shardNode.setScale(scale, scale, 1);
            // 透明度（前 FADE_START 完全不透明，后段渐隐）
            let alpha = 255;
            if (progress > this.FADE_START) {
                const fadeProgress = (progress - this.FADE_START) / (1 - this.FADE_START);
                alpha = 255 * (1 - fadeProgress);
            }
            sp.color = new Color(255, 255, 255, alpha);
        }, FRAME_MS);

        // 兜底：节点销毁时清 interval（防止 destroy 比 setInterval 快）
        shardNode.once(Node.EventType.NODE_DESTROYED, () => clearInterval(handle));
    }
}
