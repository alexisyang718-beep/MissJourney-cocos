import { _decorator, Component, Sprite } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileRuntimeModel } from '../../data/models/TileModel';
import { colorFromHex, createLabel, createNode, loadSpriteFrameFromResources } from '../../ui/common/UiFactory';

const { ccclass } = _decorator;

const TILE_TRAY_ASSET = 'art/ui/tray_5';

@ccclass('SlotItemView')
export class SlotItemView extends Component {
    setup(tile: TileRuntimeModel): void {
        this.node.removeAllChildren();
        const size = GAME_CONFIG.tileWidth * 0.78;

        // Face: 用 tray_5.png 作为底图 (与棋盘瓷砖一致)
        const face = createNode(this.node, 'Face', 0, 0, size, size);
        const faceSprite = face.addComponent(Sprite);
        faceSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(TILE_TRAY_ASSET, (frame) => {
            if (frame) faceSprite.spriteFrame = frame;
        });

        // 上层水果/宝石 icon
        const iconNode = createNode(face, 'IconSprite', 0, 1, size * 0.66, size * 0.66);
        const sprite = iconNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        const fallback = createLabel(face, 'IconFallback', tile.icon, 0, 0, Math.round(size * 0.42), colorFromHex('#24313A'), size, size);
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
