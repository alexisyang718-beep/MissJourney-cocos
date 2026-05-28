import { _decorator, Color, Component, Node, Sprite, SpriteFrame, UITransform, Vec3, resources } from 'cc';
const { ccclass } = _decorator;

/**
 * MatchEffect v6 — 瀑布喷涌特效
 *
 * 用户需求 (2026-05-28 13:15 截图标注):
 *   #1 上 (起点) 与 下 (终点) 距离拉到画面底部
 *   #2 不一次喷完, 持续 ~2 秒分批均匀掉落
 *   #3 固定通道宽度, 减少横向扩散 (上下保持等宽)
 *   #4 多种碎片贴图叠加 (主白瓷砖 + sand 沙 + line 线 + crystal 水晶 + drip 水滴)
 *   #5 整体瀑布感, 喷涌持续涌出
 *
 * 实现: 持续发射器, 在 EMIT_DURATION 时间内按 EMIT_RATE 不断生成新碎片,
 *       每个碎片有恒定 vx/vy + 重力, 形成瀑布轨迹
 */

const ORIGINAL_PREFAB_JSON = {
    // ... 见 v5 (保留追溯), 字段省略
    pathHint: '739ae8977278ca460163e5593c272414__739ae8977278ca460163e5593c272414_-7637875102593675964.json',
    fragmentParticle:     716708473702292539,
    fragment2Particle:    -6833865081870727727,
    fragmentSupParticle:  -8635760952708424958,
    fragment2SupParticle: -809088011766190812,
    fragmentNormalMat:    569055321363533231,
    fragmentIceMat:       -3600217064710581631,
};

interface EmitterCfg {
    /** 单个发射器的总碎片数 */
    totalCount: number;
    /** 用哪个贴图池 */
    pool: 'shards' | 'sand' | 'line' | 'crystal' | 'drip';
    /** 大小范围 */
    sizeMin: number;
    sizeMax: number;
    /** 生命周期 (碎片活多久) */
    lifeMin: number;
    lifeMax: number;
    /** 初始水平速度 (向左, 负值) */
    vxMin: number;
    vxMax: number;
    /** 初始垂直速度 */
    vyMin: number;
    vyMax: number;
    /** 通道宽度 (起点 X 抖动范围, 越小越聚拢) */
    spreadX: number;
    /** 起点 Y 抖动 */
    spreadY: number;
    /** 旋转速度幅度 */
    rotSpeedAmp: number;
    /** 用 white 还是 color 贴图 */
    colorTint?: { r: number; g: number; b: number };
}

@ccclass('MatchEffect')
export class MatchEffect extends Component {
    private static framePools: Record<string, SpriteFrame[]> = {
        shards: [], sand: [], line: [], crystal: [], drip: [],
    };
    private static loaded = false;

    /** 全局重力 (v6.2: 1.5x 下落速度, -1100 → -2475) */
    private static GRAVITY = -2475;
    /** 持续发射时间 (秒) */
    private static EMIT_DURATION = 0.8;
    /** 终点 Y 偏移 (相对起点 worldPos), 让碎片瀑布到画面底部 */
    private static FALL_TARGET_Y_OFFSET = -1600;

    /**
     * 多发射器配置: 主+辅助叠加
     * 总碎片 = sum(totalCount) ≈ 200 / tile, 在 2s 内匀速发射
     */
    private static EMITTERS: EmitterCfg[] = [
        // 主白瓷砖碎片 (主体, 大碎片)
        {
            totalCount: 60, pool: 'shards',
            sizeMin: 50, sizeMax: 110,
            lifeMin: 1.6, lifeMax: 2.2,
            vxMin: -380, vxMax: -180,
            vyMin: 80, vyMax: 200,
            spreadX: 80, spreadY: 30,
            rotSpeedAmp: 540,
        },
        // 主白瓷砖碎片 (中小, 数量更多)
        {
            totalCount: 80, pool: 'shards',
            sizeMin: 28, sizeMax: 60,
            lifeMin: 1.4, lifeMax: 2.0,
            vxMin: -440, vxMax: -200,
            vyMin: 60, vyMax: 220,
            spreadX: 70, spreadY: 30,
            rotSpeedAmp: 720,
        },
        // 沙状小颗粒 (sand): 密集小颗粒尾随主流
        {
            totalCount: 40, pool: 'sand',
            sizeMin: 18, sizeMax: 36,
            lifeMin: 1.2, lifeMax: 1.8,
            vxMin: -460, vxMax: -240,
            vyMin: 100, vyMax: 240,
            spreadX: 60, spreadY: 20,
            rotSpeedAmp: 480,
        },
        // 线状光纹 (line): 拉丝感, 半透明
        {
            totalCount: 16, pool: 'line',
            sizeMin: 60, sizeMax: 110,
            lifeMin: 1.4, lifeMax: 1.8,
            vxMin: -420, vxMax: -220,
            vyMin: 120, vyMax: 200,
            spreadX: 50, spreadY: 20,
            rotSpeedAmp: 240,
            colorTint: { r: 255, g: 255, b: 255 }, // 保白
        },
        // 水晶碎片 (crystal): 略偏蓝, 装饰
        {
            totalCount: 12, pool: 'crystal',
            sizeMin: 40, sizeMax: 80,
            lifeMin: 1.5, lifeMax: 2.0,
            vxMin: -380, vxMax: -200,
            vyMin: 80, vyMax: 180,
            spreadX: 60, spreadY: 20,
            rotSpeedAmp: 540,
            colorTint: { r: 220, g: 235, b: 255 },
        },
        // (移除 v6.3) 水滴 (drip) — 用户要求移除红色辅助粒子,
        // aux_drip.png 主色 rgb(230,87,72) 是红橙色, 故剔除该发射器
    ];

    private static driver: MatchEffect | null = null;
    private shards: ShardState[] = [];
    private emitters: ActiveEmitter[] = [];

    static preload(onDone?: () => void): void {
        if (this.loaded) { onDone?.(); return; }
        const tasks: Array<{ path: string; pool: string }> = [];
        // shards 9 张白
        for (let i = 0; i < 9; i += 1) tasks.push({ path: `art/effects/match_shards/shard_${i}/spriteFrame`, pool: 'shards' });
        // 辅助单图
        tasks.push({ path: 'art/effects/aux_sand/spriteFrame', pool: 'sand' });
        tasks.push({ path: 'art/effects/aux_sand1/spriteFrame', pool: 'sand' });
        tasks.push({ path: 'art/effects/aux_line/spriteFrame', pool: 'line' });
        tasks.push({ path: 'art/effects/aux_crystal/spriteFrame', pool: 'crystal' });
        tasks.push({ path: 'art/effects/aux_drip/spriteFrame', pool: 'drip' });

        let count = 0;
        const total = tasks.length;
        for (const t of tasks) {
            resources.load(t.path, SpriteFrame, (err, frame) => {
                if (!err && frame) MatchEffect.framePools[t.pool].push(frame);
                count += 1;
                if (count === total) {
                    MatchEffect.loaded = MatchEffect.framePools.shards.length > 0;
                    onDone?.();
                }
            });
        }
    }

    /** 三消瞬间在世界坐标启动瀑布发射器 (持续 2s) */
    static playAt(worldPos: Vec3, effectLayer: Node): void {
        if (!effectLayer || !effectLayer.isValid) return;
        if (!this.loaded) {
            // 资源还没加载完（首次三消时偶发），触发一次 preload 完成后重试
            this.preload(() => {
                if (this.loaded) this.playAt(worldPos, effectLayer);
            });
            return;
        }

        if (!this.driver || !this.driver.node || !this.driver.node.isValid || this.driver.node !== effectLayer) {
            this.driver = effectLayer.getComponent(MatchEffect) ?? effectLayer.addComponent(MatchEffect);
        }

        // 为每个 EmitterCfg 启动一个持续发射器
        for (const cfg of this.EMITTERS) {
            this.driver.emitters.push({
                cfg,
                worldPos: worldPos.clone(),
                layer: effectLayer,
                t: 0,
                emittedCount: 0,
                duration: this.EMIT_DURATION,
            });
        }
    }

    private spawnOne(em: ActiveEmitter): void {
        const cfg = em.cfg;
        const pool = MatchEffect.framePools[cfg.pool];
        if (!pool || pool.length === 0) return;
        const frame = pool[Math.floor(Math.random() * pool.length)];
        const layer = em.layer;
        if (!layer || !layer.isValid) return;

        const node = new Node(`Shard_${cfg.pool}_${Date.now()}_${em.emittedCount}`);
        node.layer = layer.layer;
        const sp = node.addComponent(Sprite);
        sp.spriteFrame = frame;
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        const ut = node.addComponent(UITransform);
        const sizeRandPow = Math.pow(Math.random(), 1.3);
        const size = cfg.sizeMin + sizeRandPow * (cfg.sizeMax - cfg.sizeMin);
        ut.setContentSize(size, size);
        layer.addChild(node);

        // #3 减少扩散: spreadX/Y 控制起点抖动幅度
        const startX = em.worldPos.x + (Math.random() - 0.5) * cfg.spreadX;
        const startY = em.worldPos.y + (Math.random() - 0.5) * cfg.spreadY;
        node.setWorldPosition(startX, startY, 0);

        const vx = cfg.vxMin + Math.random() * (cfg.vxMax - cfg.vxMin);
        const vy = cfg.vyMin + Math.random() * (cfg.vyMax - cfg.vyMin);
        const life = cfg.lifeMin + Math.random() * (cfg.lifeMax - cfg.lifeMin);
        const rotSpeed = (Math.random() - 0.5) * cfg.rotSpeedAmp;
        node.angle = Math.random() * 360;

        const tint = cfg.colorTint ?? { r: 255, g: 255, b: 255 };

        this.shards.push({
            node, sprite: sp,
            startX, startY,
            vx, vy,
            t: 0, life,
            rotSpeed,
            size,
            tintR: tint.r, tintG: tint.g, tintB: tint.b,
        });
    }

    update(dt: number): void {
        // 1) 更新发射器: 持续按比例发射
        for (let i = this.emitters.length - 1; i >= 0; i -= 1) {
            const em = this.emitters[i];
            em.t += dt;
            // 按时间比例确定应该已经发射多少个
            const progress = Math.min(1, em.t / em.duration);
            const targetCount = Math.floor(em.cfg.totalCount * progress);
            while (em.emittedCount < targetCount) {
                this.spawnOne(em);
                em.emittedCount += 1;
            }
            if (em.t >= em.duration && em.emittedCount >= em.cfg.totalCount) {
                this.emitters.splice(i, 1);
            }
        }

        // 2) 更新所有活跃碎片
        if (this.shards.length === 0) return;
        const g = MatchEffect.GRAVITY;
        for (let i = this.shards.length - 1; i >= 0; i -= 1) {
            const s = this.shards[i];
            if (!s.node || !s.node.isValid) {
                this.shards.splice(i, 1);
                continue;
            }
            s.t += dt;
            if (s.t >= s.life) {
                s.node.destroy();
                this.shards.splice(i, 1);
                continue;
            }
            const x = s.startX + s.vx * s.t;
            const y = s.startY + s.vy * s.t + 0.5 * g * s.t * s.t;
            s.node.setWorldPosition(x, y, 0);
            s.node.angle += s.rotSpeed * dt;
            const progress = s.t / s.life;
            // 渐隐: 后 30% 才淡出
            let alpha = 255;
            if (progress > 0.7) {
                alpha = Math.max(0, 255 * (1 - (progress - 0.7) / 0.3));
            }
            s.sprite.color = new Color(s.tintR, s.tintG, s.tintB, alpha);
        }
    }

    static getOriginalPrefab(): typeof ORIGINAL_PREFAB_JSON {
        return ORIGINAL_PREFAB_JSON;
    }

    static clearAll(): void {
        if (!this.driver) return;
        for (const s of this.driver.shards) {
            if (s.node && s.node.isValid) s.node.destroy();
        }
        this.driver.shards = [];
        this.driver.emitters = [];
    }
}

interface ActiveEmitter {
    cfg: EmitterCfg;
    worldPos: Vec3;
    layer: Node;
    t: number;
    emittedCount: number;
    duration: number;
}

interface ShardState {
    node: Node;
    sprite: Sprite;
    startX: number;
    startY: number;
    vx: number;
    vy: number;
    t: number;
    life: number;
    rotSpeed: number;
    size: number;
    tintR: number;
    tintG: number;
    tintB: number;
}
