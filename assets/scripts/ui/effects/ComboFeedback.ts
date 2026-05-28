import { _decorator, Component, Node, Sprite, SpriteFrame, UITransform, Vec3, director, easing, resources, tween } from 'cc';
import { EventKeys } from '../../core/EventKeys';
const { ccclass } = _decorator;

/**
 * Combo 文字弹反馈
 * - 监听 EventKeys.TileMatched
 * - 距上次消除 < 1.5s → combo+1; 否则 combo=1
 * - combo>=2 起逐级显示 great/excellent/awesome/amazing/perfect
 */
@ccclass('ComboFeedback')
export class ComboFeedback extends Component {
    private static COMBO_PATHS: Record<number, string> = {
        2: 'art/ui/combo_great/spriteFrame',
        3: 'art/ui/combo_excellent/spriteFrame',
        4: 'art/ui/combo_awesome/spriteFrame',
        5: 'art/ui/combo_amazing/spriteFrame',
        6: 'art/ui/combo_perfect/spriteFrame',
    };

    private frames = new Map<number, SpriteFrame>();
    private comboCount = 0;
    private lastMatchTime = 0;
    /** 重置 combo 的时间窗口 */
    private static COMBO_WINDOW = 1.5;

    onLoad(): void {
        this.preload();
        director.on(EventKeys.TileMatched, this.handleMatched, this);
    }

    onDestroy(): void {
        director.off(EventKeys.TileMatched, this.handleMatched, this);
    }

    private preload(): void {
        for (const [lvl, path] of Object.entries(ComboFeedback.COMBO_PATHS)) {
            resources.load(path, SpriteFrame, (err, frame) => {
                if (!err && frame) this.frames.set(Number(lvl), frame);
            });
        }
    }

    private handleMatched(): void {
        const now = director.getTotalTime() / 1000;
        if (now - this.lastMatchTime > ComboFeedback.COMBO_WINDOW) {
            this.comboCount = 1;
        } else {
            this.comboCount += 1;
        }
        this.lastMatchTime = now;
        if (this.comboCount < 2) return;

        const lvl = Math.min(this.comboCount, 6);
        const frame = this.frames.get(lvl);
        if (!frame) return;
        this.spawnLabel(frame);
    }

    private spawnLabel(frame: SpriteFrame): void {
        const node = new Node(`Combo_${Date.now()}`);
        node.layer = this.node.layer;
        const sp = node.addComponent(Sprite);
        sp.spriteFrame = frame;
        sp.sizeMode = Sprite.SizeMode.TRIMMED;
        const ut = node.addComponent(UITransform);
        // 让图自适应大小, 但限制最大宽度
        const maxW = 560;
        const origW = frame.rect.width;
        const origH = frame.rect.height;
        const ratio = Math.min(1, maxW / origW);
        ut.setContentSize(origW * ratio, origH * ratio);
        this.node.addChild(node);
        node.setPosition(new Vec3(0, -50, 0));
        node.setScale(new Vec3(0, 0, 1));
        sp.color.set(255, 255, 255, 0);

        // 入场: 弹放大 + 上滑 + 渐显
        tween(node)
            .to(0.18, { scale: new Vec3(1.2, 1.2, 1), position: new Vec3(0, 30, 0) }, { easing: easing.backOut })
            .to(0.10, { scale: new Vec3(1, 1, 1) })
            .delay(0.45)
            .to(0.30, { scale: new Vec3(1.15, 1.15, 1), position: new Vec3(0, 80, 0) })
            .call(() => { if (node.isValid) node.destroy(); })
            .start();
        // 透明度独立 tween (Sprite.color 不能用 tween 的 props 直接动画, 用 update 模拟)
        const startMs = Date.now();
        const fadeIn = 0.18;
        const hold = fadeIn + 0.10 + 0.45;
        const fadeOut = 0.30;
        const total = hold + fadeOut;
        const tick = () => {
            if (!node.isValid) return;
            const t = (Date.now() - startMs) / 1000;
            let alpha = 255;
            if (t < fadeIn) alpha = (t / fadeIn) * 255;
            else if (t > hold) alpha = Math.max(0, (1 - (t - hold) / fadeOut)) * 255;
            sp.color.set(255, 255, 255, alpha);
            sp.markForUpdateRenderData();
            if (t < total) requestAnimationFrame(tick);
        };
        tick();
    }
}
