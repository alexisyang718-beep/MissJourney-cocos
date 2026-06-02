import { _decorator, Component, Node, Sprite, SpriteFrame, UITransform, Vec3, director, easing, resources, tween } from 'cc';
import { EventKeys } from '../../core/EventKeys';
import { ComboEffectConfig } from '../../data/models/LevelThemeModel';
import { DEFAULT_LEVEL_THEME } from '../../config/level-themes';
import { spawnSpineAnim } from './SpineAnimRegistry';
const { ccclass } = _decorator;

/**
 * Combo 反馈：配置来自 level-themes/defaultTheme.ts 或单关 level-XXX.ts。
 */
@ccclass('ComboFeedback')
export class ComboFeedback extends Component {
    private frames = new Map<number, SpriteFrame>();
    private comboCount = 0;
    private lastMatchTime = 0;
    private config: ComboEffectConfig = DEFAULT_LEVEL_THEME.effects?.combo ?? {};

    onLoad(): void {
        this.configure(this.config);
        director.on(EventKeys.TileMatched, this.handleMatched, this);
    }

    onDestroy(): void {
        director.off(EventKeys.TileMatched, this.handleMatched, this);
    }

    configure(config?: ComboEffectConfig): void {
        this.config = config ?? DEFAULT_LEVEL_THEME.effects?.combo ?? {};
        this.frames.clear();
        this.preload();
    }

    private preload(): void {
        const paths = this.config.labelPaths ?? {};
        for (const [lvl, path] of Object.entries(paths)) {
            resources.load(path, SpriteFrame, (err, frame) => {
                if (!err && frame) this.frames.set(Number(lvl), frame);
            });
        }
    }

    private handleMatched(): void {
        if (this.config.enabled === false) return;
        const now = director.getTotalTime() / 1000;
        const comboWindow = this.config.comboWindowSec ?? 1.5;
        if (now - this.lastMatchTime > comboWindow) {
            this.comboCount = 1;
        } else {
            this.comboCount += 1;
        }
        this.lastMatchTime = now;

        if (this.config.randomAnimationEnabled !== false) {
            this.playRandomSpineCombo();
        }

        if (this.config.labelEnabled === false || this.comboCount < 2) return;

        const labelLevels = Object.keys(this.config.labelPaths ?? {}).map((k) => Number(k)).sort((a, b) => a - b);
        const maxLevel = labelLevels.length > 0 ? labelLevels[labelLevels.length - 1] : 6;
        const lvl = Math.min(this.comboCount, maxLevel);
        const frame = this.frames.get(lvl);
        if (!frame) return;
        this.spawnLabel(frame);
    }

    private playRandomSpineCombo(): void {
        const animations = this.config.randomAnimations ?? [];
        if (animations.length === 0) return;
        const choice = Math.floor(Math.random() * animations.length);
        const layer = this.node;
        animations[choice].spawns.forEach((spawn) => {
            spawnSpineAnim(layer, spawn.entry, spawn.x, spawn.y, spawn.size, {
                autoDestroy: true,
                flipX: spawn.flipX,
                scale: spawn.scale,
                name: `Combo_${animations[choice].name}_${spawn.entry.resource}`,
            });
        });
    }

    private spawnLabel(frame: SpriteFrame): void {
        const style = this.config.labelStyle ?? {};
        const node = new Node(`Combo_${Date.now()}`);
        node.layer = this.node.layer;
        const sp = node.addComponent(Sprite);
        sp.spriteFrame = frame;
        sp.sizeMode = Sprite.SizeMode.TRIMMED;
        const ut = node.addComponent(UITransform);
        const maxW = style.maxWidth ?? 560;
        const origW = frame.rect.width;
        const origH = frame.rect.height;
        const ratio = Math.min(1, maxW / origW);
        ut.setContentSize(origW * ratio, origH * ratio);
        this.node.addChild(node);
        const startX = style.startX ?? 0;
        const startY = style.startY ?? -50;
        const enterY = style.enterY ?? 30;
        const endY = style.endY ?? 80;
        const enterDuration = style.enterDuration ?? 0.18;
        const settleDuration = style.settleDuration ?? 0.10;
        const holdDuration = style.holdDuration ?? 0.45;
        const exitDuration = style.exitDuration ?? 0.30;
        node.setPosition(new Vec3(startX, startY, 0));
        node.setScale(new Vec3(0, 0, 1));
        sp.color.set(255, 255, 255, 0);

        tween(node)
            .to(enterDuration, { scale: new Vec3(style.enterScale ?? 1.2, style.enterScale ?? 1.2, 1), position: new Vec3(startX, enterY, 0) }, { easing: easing.backOut })
            .to(settleDuration, { scale: new Vec3(style.settleScale ?? 1, style.settleScale ?? 1, 1) })
            .delay(holdDuration)
            .to(exitDuration, { scale: new Vec3(style.exitScale ?? 1.15, style.exitScale ?? 1.15, 1), position: new Vec3(startX, endY, 0) })
            .call(() => { if (node.isValid) node.destroy(); })
            .start();

        const startMs = Date.now();
        const hold = enterDuration + settleDuration + holdDuration;
        const total = hold + exitDuration;
        const tick = () => {
            if (!node.isValid) return;
            const t = (Date.now() - startMs) / 1000;
            let alpha = 255;
            if (t < enterDuration) alpha = (t / enterDuration) * 255;
            else if (t > hold) alpha = Math.max(0, (1 - (t - hold) / exitDuration)) * 255;
            sp.color.set(255, 255, 255, alpha);
            sp.markForUpdateRenderData();
            if (t < total) requestAnimationFrame(tick);
        };
        tick();
    }
}
