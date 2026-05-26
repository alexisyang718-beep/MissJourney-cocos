import { _decorator, Component, Label } from 'cc';
import { BoosterType, TileId } from '../../core/Types';
import { GameSnapshot } from '../../game/flow/GameSession';
import { colorFromHex, createButton, createLabel, drawRect } from '../common/UiFactory';

const { ccclass } = _decorator;

@ccclass('HudView')
export class HudView extends Component {
    private titleLabel: Label | null = null;
    private statusLabel: Label | null = null;
    private messageLabel: Label | null = null;
    private boosterLabels: Partial<Record<BoosterType, Label>> = {};

    bind(handlers: { onBack: () => void; onRestart: () => void; onTileDebugSelect?: (tileId: TileId) => void; onBooster: (type: BoosterType) => void }): void {
        this.node.removeAllChildren();
        this.titleLabel = createLabel(this.node, 'Title', 'Tile Explorer MVP', 0, 860, 46, colorFromHex('#FFFFFF'), 620, 72);
        this.statusLabel = createLabel(this.node, 'Status', '', 0, 806, 26, colorFromHex('#DDEBFF'), 820, 48);
        this.messageLabel = createLabel(this.node, 'Message', '', 0, -700, 26, colorFromHex('#FFFFFF'), 880, 54);
        createButton(this.node, 'RestartButton', 'Restart', 330, 856, 190, 64, handlers.onRestart);
        this.createBoosterButton('hint', 'Hint', -260, -820, handlers.onBooster);
        this.createBoosterButton('shuffle', 'Shuffle', 0, -820, handlers.onBooster);
        this.createBoosterButton('undo', 'Undo', 260, -820, handlers.onBooster);
    }

    updateSnapshot(snapshot: GameSnapshot): void {
        if (this.titleLabel) this.titleLabel.string = snapshot.levelId ? `Level ${snapshot.levelId}` : 'Tile Explorer MVP';
        if (this.statusLabel) {
            this.statusLabel.string = `State ${snapshot.state}   Moves ${snapshot.moves}   Tiles ${snapshot.remainingTiles}   Tray ${snapshot.slotTileIds.length}/7`;
        }
        if (this.messageLabel) this.messageLabel.string = snapshot.message;
        (Object.keys(snapshot.boosters) as BoosterType[]).forEach((type) => {
            const label = this.boosterLabels[type];
            if (label) label.string = String(snapshot.boosters[type]);
        });
    }

    private createBoosterButton(type: BoosterType, text: string, x: number, y: number, onBooster: (type: BoosterType) => void): void {
        const button = createButton(this.node, `${type}Button`, text, x, y, 210, 76, () => onBooster(type));
        const badge = createLabel(button, `${type}Count`, '0', 78, 24, 22, colorFromHex('#FFFFFF'), 42, 34);
        drawRect(badge.node, 42, 34, colorFromHex('#FF4B4B'), colorFromHex('#FFFFFF'), 2, 16);
        this.boosterLabels[type] = badge;
    }
}
