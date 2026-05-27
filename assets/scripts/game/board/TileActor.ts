import { _decorator, Component, Label, Node, Sprite, tween, Vec3 } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileRuntimeModel } from '../../data/models/TileModel';
import { colorFromHex, createLabel, createNode, drawRect, ensureTransform, loadSpriteFrameFromResources } from '../../ui/common/UiFactory';

const { ccclass } = _decorator;

@ccclass('TileActor')
export class TileActor extends Component {
    private tile: TileRuntimeModel | null = null;
    private label: Label | null = null;
    private iconSprite: Sprite | null = null;
    private shadowNode: Node | null = null;
    private faceNode: Node | null = null;
    private onTap: ((tile: TileRuntimeModel) => void) | null = null;

    setup(tile: TileRuntimeModel, onTap?: (tile: TileRuntimeModel) => void): void {
        this.tile = tile;
        this.onTap = onTap ?? null;
        this.node.removeAllChildren();
        ensureTransform(this.node, GAME_CONFIG.tileWidth + 16, GAME_CONFIG.tileHeight + 16);
        this.shadowNode = createNode(this.node, 'Shadow', 5, -7, GAME_CONFIG.tileWidth, GAME_CONFIG.tileHeight);
        this.faceNode = createNode(this.node, 'Face', 0, 0, GAME_CONFIG.tileWidth, GAME_CONFIG.tileHeight);
        const iconNode = createNode(this.faceNode, 'IconSprite', 0, 2, 78, 78);
        this.iconSprite = iconNode.addComponent(Sprite);
        this.iconSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.label = createLabel(this.faceNode, 'IconFallback', tile.icon, 0, 2, 48, colorFromHex('#24313A'), GAME_CONFIG.tileWidth, GAME_CONFIG.tileHeight);
        this.loadIcon(tile);
        this.refreshView();
        this.node.on(Node.EventType.TOUCH_END, this.handleTouch, this);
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

    refreshView(): void {
        if (!this.tile) return;
        this.node.active = !this.tile.removed && !this.tile.selected;
        if (!this.node.active) return;
        if (this.shadowNode) drawRect(this.shadowNode, GAME_CONFIG.tileWidth, GAME_CONFIG.tileHeight, colorFromHex('#31415F', 70), undefined, 0, 22);
        const faceFill = this.tile.clickable ? colorFromHex('#FFFDF8') : colorFromHex('#D4D0DA', 225);
        const stroke = this.tile.clickable ? colorFromHex('#687189', 150) : colorFromHex('#8E8A9A', 120);
        if (this.faceNode) drawRect(this.faceNode, GAME_CONFIG.tileWidth, GAME_CONFIG.tileHeight, faceFill, stroke, 2, 22);
        if (this.label) {
            this.label.string = this.tile.icon;
            this.label.color = this.tile.clickable ? colorFromHex('#24313A') : colorFromHex('#7B7686');
        }
        if (this.iconSprite) this.iconSprite.node.active = Boolean(this.iconSprite.spriteFrame);
        this.node.setScale(this.tile.clickable ? 1 : 0.98, this.tile.clickable ? 1 : 0.98, 1);
    }

    private handleTouch(): void {
        if (!this.tile || !this.tile.clickable || this.tile.removed || this.tile.selected) return;
        if (this.onTap) this.onTap(this.tile);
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
