import { _decorator, Component, Sprite } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileRuntimeModel } from '../../data/models/TileModel';
import { colorFromHex, createLabel, createNode, drawRect, loadSpriteFrameFromResources } from '../../ui/common/UiFactory';

const { ccclass } = _decorator;

@ccclass('SlotItemView')
export class SlotItemView extends Component {
    setup(tile: TileRuntimeModel, cellSize?: number): void {
        this.node.removeAllChildren();
        // v1.5.3: cellSize 由 SlotManager 传入（每关 capacity 不同，cellSize 不同）。
        //          缺省时回退到旧 GAME_CONFIG.tileWidth * 0.78 行为保兼容。
        const baseSize = cellSize !== undefined ? cellSize * 0.92 : GAME_CONFIG.tileWidth * 0.78;
        const size = baseSize;
        const isGolden = tile.golden === true;
        const shadow = createNode(this.node, 'Shadow', 4, -5, size, size);
        drawRect(shadow, size, size, colorFromHex('#31415F', 70), undefined, 0, Math.round(size * 0.18));
        const face = createNode(this.node, 'Face', 0, 0, size, size);
        // v1.5.3: 金色 tile 在槽里也显示金色底
        const bgFill = isGolden ? colorFromHex('#FFE082') : colorFromHex('#FFFDF8');
        const bgStroke = isGolden ? colorFromHex('#FF9800', 220) : colorFromHex('#687189', 140);
        const strokeW = isGolden ? 4 : 2;
        drawRect(face, size, size, bgFill, bgStroke, strokeW, Math.round(size * 0.18));
        const iconSize = Math.round(size * 0.66);
        const iconNode = createNode(face, 'IconSprite', 0, 1, iconSize, iconSize);
        const sprite = iconNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        const fallback = createLabel(face, 'IconFallback', tile.icon, 0, 0, Math.round(size * 0.4),
            colorFromHex('#24313A'), size, size);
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
