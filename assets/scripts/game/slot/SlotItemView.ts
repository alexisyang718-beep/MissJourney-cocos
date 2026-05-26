import { _decorator, Component, Sprite } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileRuntimeModel } from '../../data/models/TileModel';
import { colorFromHex, createLabel, createNode, drawRect, loadSpriteFrameFromResources } from '../../ui/common/UiFactory';

const { ccclass } = _decorator;

@ccclass('SlotItemView')
export class SlotItemView extends Component {
    setup(tile: TileRuntimeModel): void {
        this.node.removeAllChildren();
        const size = GAME_CONFIG.tileWidth * 0.78;
        const shadow = createNode(this.node, 'Shadow', 4, -5, size, size);
        drawRect(shadow, size, size, colorFromHex('#31415F', 70), undefined, 0, 18);
        const face = createNode(this.node, 'Face', 0, 0, size, size);
        drawRect(face, size, size, colorFromHex('#FFFDF8'), colorFromHex('#687189', 140), 2, 18);
        const iconNode = createNode(face, 'IconSprite', 0, 1, 62, 62);
        const sprite = iconNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        const fallback = createLabel(face, 'IconFallback', tile.icon, 0, 0, 38, colorFromHex('#24313A'), size, size);
        if (tile.iconAsset) {
            loadSpriteFrameFromResources(tile.iconAsset, (frame) => {
                if (!frame) return;
                sprite.spriteFrame = frame;
                sprite.node.active = true;
                fallback.node.active = false;
            });
        }
    }
}
