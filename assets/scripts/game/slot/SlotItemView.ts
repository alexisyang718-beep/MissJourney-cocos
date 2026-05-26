import { _decorator, Component } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileRuntimeModel } from '../../data/models/TileModel';
import { colorFromHex, createLabel, drawRect } from '../../ui/common/UiFactory';

const { ccclass } = _decorator;

@ccclass('SlotItemView')
export class SlotItemView extends Component {
    setup(tile: TileRuntimeModel): void {
        this.node.removeAllChildren();
        drawRect(this.node, GAME_CONFIG.tileWidth * 0.82, GAME_CONFIG.tileHeight * 0.82, colorFromHex(tile.color), colorFromHex('#FFFFFF'), 2, 14);
        createLabel(this.node, 'Label', tile.icon, 0, 0, 28, colorFromHex('#FFFFFF'), GAME_CONFIG.tileWidth * 0.82, GAME_CONFIG.tileHeight * 0.82);
    }
}
