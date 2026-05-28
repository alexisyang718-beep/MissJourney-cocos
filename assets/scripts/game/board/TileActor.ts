import { _decorator, Component, Graphics, Label, Node, Sprite, tween, Vec3 } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileRuntimeModel } from '../../data/models/TileModel';
import { colorFromHex, createLabel, createNode, drawRect, ensureTransform, loadSpriteFrameFromResources } from '../../ui/common/UiFactory';

const { ccclass } = _decorator;

const TILE_TRAY_ASSET = 'art/ui/tray_5';

@ccclass('TileActor')
export class TileActor extends Component {
    private tile: TileRuntimeModel | null = null;
    private label: Label | null = null;
    private iconSprite: Sprite | null = null;
    private baseSprite: Sprite | null = null;
    private fallbackBg: Graphics | null = null;
    private shadowNode: Node | null = null;
    private faceNode: Node | null = null;

    setup(tile: TileRuntimeModel, onTap?: (tile: TileRuntimeModel) => void, tileBasePath?: string, tileSize?: number): void {
        this.tile = tile;
        this.node.removeAllChildren();
        const size = tileSize ?? GAME_CONFIG.tileWidth;
        ensureTransform(this.node, size + 16, size + 16);

        // 阴影
        this.shadowNode = createNode(this.node, 'Shadow', 5, -7, size, size);
        drawRect(this.shadowNode, size, size, colorFromHex('#31415F', 70), undefined, 0, Math.round(size * 0.2));

        // faceNode 容器
        this.faceNode = createNode(this.node, 'Face', 0, 0, size, size);

        // 兜底白底（base sprite 没加载前显示，加载成功后销毁）
        const fbNode = createNode(this.faceNode, 'FallbackBg', 0, 0, size, size);
        this.fallbackBg = fbNode.getComponent(Graphics) ?? fbNode.addComponent(Graphics);
        drawRect(fbNode, size, size, colorFromHex('#FFFDF8'), colorFromHex('#687189', 150), 2, Math.round(size * 0.2));

        // 底板 sprite
        const baseNode = createNode(this.faceNode, 'BaseSprite', 0, 0, size, size);
        this.baseSprite = baseNode.addComponent(Sprite);
        this.baseSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.loadBase(tileBasePath, fbNode);

        // 图标（按 size 比例缩放，70% 大小）
        const iconSize = Math.round(size * 0.7);
        const iconNode = createNode(this.faceNode, 'IconSprite', 0, 2, iconSize, iconSize);
        this.iconSprite = iconNode.addComponent(Sprite);
        this.iconSprite.sizeMode = Sprite.SizeMode.CUSTOM;

        // 文字兜底
        const labelSize = Math.round(size * 0.43);
        this.label = createLabel(this.faceNode, 'IconFallback', tile.icon, 0, 2, labelSize, colorFromHex('#24313A'), size, size);

        this.loadIcon(tile);
        this.refreshView();

        // 关键: 注册 Cocos 原生 Touch 事件作为主输入源
        // 之前 _onTap 参数被忽略导致从未注册, 玩家只能依赖 DOM canvas pointerup fallback,
        // 后者在 preview iframe 中会因 focus/pointer-capture 偶尔丢失 → 表现为"点了几下卡死"
        if (onTap) {
            this.node.on(Node.EventType.TOUCH_END, () => {
                if (this.tile && this.tile.clickable && !this.tile.removed && !this.tile.selected) {
                    onTap(this.tile);
                }
            });
        }
    }

    setClickable(clickable: boolean): void {
        if (!this.tile) return;
        this.tile.clickable = clickable;
    }

    playPickFeedback(onDone: () => void): void {
        tween(this.node)
            .to(0.06, { scale: new Vec3(1.08, 1.08, 1) })
            .to(0.12, { scale: new Vec3(0.18, 0.18, 1) })
            .call(onDone)
            .start();
    }

    /**
     * v1.5.2：卡牌飞入槽位贝塞尔动画（来自同事 feat/ui，源自 TileTripGameReal.flyToSlot）
     * - 起点：tile 当前世界坐标
     * - 中点：起终点连线中点 + 上升 120px（抛物线）
     * - 终点：目标槽位世界坐标
     * - 时长 0.35s，旋转 180° + 缩放过渡到 0.78（≈槽内尺寸）
     */
    playFlyToSlot(endWorld: Vec3, onDone: () => void): void {
        const startWorld = this.node.getWorldPosition().clone();
        if (Number.isNaN(startWorld.x) || Number.isNaN(endWorld.x)) {
            onDone();
            return;
        }
        const startScale = this.node.scale.x;
        const targetScale = 0.78;
        const startRot = this.node.angle;
        const duration = 0.35;
        const midX = (startWorld.x + endWorld.x) / 2;
        const midY = Math.max(startWorld.y, endWorld.y) + 120;
        let t = 0;
        const updater = (dt: number) => {
            if (!this.node || !this.node.isValid) {
                this.unschedule(updater);
                return;
            }
            t += dt / duration;
            if (t > 1) t = 1;
            const x = (1 - t) * (1 - t) * startWorld.x + 2 * (1 - t) * t * midX + t * t * endWorld.x;
            const y = (1 - t) * (1 - t) * startWorld.y + 2 * (1 - t) * t * midY + t * t * endWorld.y;
            this.node.setWorldPosition(x, y, 0);
            this.node.angle = startRot + t * 180;
            const s = startScale + (targetScale - startScale) * t;
            this.node.setScale(s, s, 1);
            if (t >= 1) {
                this.node.angle = 0;
                this.node.setWorldPosition(endWorld);
                this.node.setScale(targetScale, targetScale, 1);
                this.unschedule(updater);
                onDone();
            }
        };
        this.schedule(updater, 0);
    }

    refreshView(): void {
        if (!this.tile) return;
        this.node.active = !this.tile.removed && !this.tile.selected;
        if (!this.node.active) return;
        if (this.label) this.label.string = this.tile.icon;
        if (this.iconSprite) this.iconSprite.node.active = Boolean(this.iconSprite.spriteFrame);
        this.node.setScale(1, 1, 1);
    }

    private loadBase(basePath: string | undefined, fallbackNode: Node): void {
        if (!basePath || !this.baseSprite) return;
        loadSpriteFrameFromResources(basePath, (frame) => {
            if (!frame || !this.baseSprite) return;
            this.baseSprite.spriteFrame = frame;
            // base 加载成功 → 销毁白底兜底，避免透明边露出白色
            if (fallbackNode && fallbackNode.isValid) {
                fallbackNode.destroy();
            }
        });
    }

    /** v5：shuffle 后调用，重新加载图标 + 更新 label */
    reloadAfterShuffle(tile: TileRuntimeModel): void {
        this.tile = tile;
        if (this.label) this.label.string = tile.icon;
        // 先清空旧 spriteFrame，新加载完成后再赋值（避免新 icon 加载慢时显示旧图）
        if (this.iconSprite) {
            this.iconSprite.spriteFrame = null;
            this.iconSprite.node.active = false;
            if (this.label) this.label.node.active = true;
        }
        this.loadIcon(tile);
    }

    private loadIcon(tile: TileRuntimeModel): void {
        if (!tile.iconAsset || !this.iconSprite) return;
        loadSpriteFrameFromResources(tile.iconAsset, (frame) => {
            if (!frame || !this.iconSprite) return;
            this.iconSprite.spriteFrame = frame;
            this.iconSprite.node.active = true;
            if (this.label) this.label.node.active = false;
        });
    }
}
