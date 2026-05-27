import { _decorator, Component, Label, Node, Sprite, tween, Vec3 } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileRuntimeModel } from '../../data/models/TileModel';
import { colorFromHex, createLabel, createNode, ensureTransform, loadSpriteFrameFromResources } from '../../ui/common/UiFactory';

const { ccclass } = _decorator;

const TILE_TRAY_ASSET = 'art/ui/tray_5';

@ccclass('TileActor')
export class TileActor extends Component {
    private tile: TileRuntimeModel | null = null;
    private label: Label | null = null;
    private iconSprite: Sprite | null = null;
    private faceSprite: Sprite | null = null;
    private faceNode: Node | null = null;

    setup(tile: TileRuntimeModel, onTap?: (tile: TileRuntimeModel) => void): void {
        this.tile = tile;
        this.node.removeAllChildren();
        ensureTransform(this.node, GAME_CONFIG.tileWidth + 16, GAME_CONFIG.tileHeight + 16);

        // Face: 用 tray_5.png 替代原先的 drawRect 白色圆角矩形
        this.faceNode = createNode(this.node, 'Face', 0, 0, GAME_CONFIG.tileWidth, GAME_CONFIG.tileHeight);
        this.faceSprite = this.faceNode.addComponent(Sprite);
        this.faceSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(TILE_TRAY_ASSET, (frame) => {
            if (frame && this.faceSprite) this.faceSprite.spriteFrame = frame;
        });

        // 上层水果/宝石 icon
        const iconNode = createNode(this.faceNode, 'IconSprite', 0, 2, 102, 102);
        this.iconSprite = iconNode.addComponent(Sprite);
        this.iconSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.label = createLabel(this.faceNode, 'IconFallback', tile.icon, 0, 2, 64, colorFromHex('#24313A'), GAME_CONFIG.tileWidth, GAME_CONFIG.tileHeight);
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
        this.refreshView();
    }

    playPickFeedback(onDone: () => void): void {
        tween(this.node)
            .to(0.06, { scale: new Vec3(1.08, 1.08, 1) })
            .to(0.12, { scale: new Vec3(0.18, 0.18, 1) })
            .call(onDone)
            .start();
    }

    /**
     * 卡牌飞入槽位贝塞尔动画 (来自 TileTripGameReal.ts 的 flyToSlot)
     * - 起点: tile 当前世界坐标
     * - 中点: 起终点连线中点 + 上升 120px (抛物线)
     * - 终点: 目标槽位世界坐标
     * - 时长 0.35s, 旋转 180° + 缩放过渡
     */
    playFlyToSlot(endWorld: Vec3, onDone: () => void): void {
        const startWorld = this.node.getWorldPosition().clone();
        if (Number.isNaN(startWorld.x) || Number.isNaN(endWorld.x)) {
            onDone();
            return;
        }
        const startScale = this.node.scale.x;
        const targetScale = 0.78;     // 缩到 ~槽内尺寸 (slot tile 87 / board tile 112 ≈ 0.78)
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
        // 不可点击的牌用降彩 + 缩小一点点; 可点击牌正常白
        if (this.faceSprite) {
            this.faceSprite.color = this.tile.clickable ? colorFromHex('#FFFFFF') : colorFromHex('#B8B6BE');
        }
        if (this.label) {
            this.label.string = this.tile.icon;
            this.label.color = this.tile.clickable ? colorFromHex('#24313A') : colorFromHex('#7B7686');
        }
        if (this.iconSprite) this.iconSprite.node.active = Boolean(this.iconSprite.spriteFrame);
        this.node.setScale(this.tile.clickable ? 1 : 0.96, this.tile.clickable ? 1 : 0.96, 1);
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
