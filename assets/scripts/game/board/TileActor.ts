import { _decorator, Component, Label, Node } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileRuntimeModel } from '../../data/models/TileModel';
import { colorFromHex, createLabel, drawRect, ensureTransform } from '../../ui/common/UiFactory';

const { ccclass } = _decorator;

@ccclass('TileActor')
export class TileActor extends Component {
    private tile: TileRuntimeModel | null = null;
    private label: Label | null = null;
    private onClick: ((tile: TileRuntimeModel) => void) | null = null;

    setup(tile: TileRuntimeModel, onClick: (tile: TileRuntimeModel) => void): void {
        this.tile = tile;
        this.onClick = onClick;
        this.node.removeAllChildren();
        ensureTransform(this.node, GAME_CONFIG.tileWidth, GAME_CONFIG.tileHeight);
        this.node.off(Node.EventType.TOUCH_END, this.handleClick, this);
        this.node.on(Node.EventType.TOUCH_END, this.handleClick, this);
        this.label = createLabel(this.node, 'Label', tile.icon, 0, 2, 34, colorFromHex('#FFFFFF'), GAME_CONFIG.tileWidth, GAME_CONFIG.tileHeight);
        this.refreshView();
    }

    setClickable(clickable: boolean): void {
        if (!this.tile) return;
        this.tile.clickable = clickable;
        this.refreshView();
    }

    refreshView(): void {
        if (!this.tile) return;
        this.node.active = !this.tile.removed && !this.tile.selected;
        const fill = this.tile.clickable ? colorFromHex(this.tile.color) : colorFromHex('#8B8B9A', 185);
        const stroke = this.tile.clickable ? colorFromHex('#FFFFFF') : colorFromHex('#D0D0D0', 130);
        drawRect(this.node, GAME_CONFIG.tileWidth, GAME_CONFIG.tileHeight, fill, stroke, 3, 18);
        if (this.label) this.label.string = this.tile.icon;
    }

    private handleClick(): void {
        if (!this.tile || !this.tile.clickable || this.tile.removed || this.tile.selected) return;
        this.onClick?.(this.tile);
    }
}
