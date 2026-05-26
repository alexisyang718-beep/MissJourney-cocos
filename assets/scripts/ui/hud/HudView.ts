import { _decorator, Component } from 'cc';
import { BoosterType, TileId } from '../../core/Types';
import { GameSnapshot } from '../../game/flow/GameSession';

const { ccclass } = _decorator;

@ccclass('HudView')
export class HudView extends Component {
    bind(_handlers: { onBack: () => void; onRestart: () => void; onTileDebugSelect?: (tileId: TileId) => void; onBooster: (type: BoosterType) => void }): void {}
    updateSnapshot(_snapshot: GameSnapshot): void {}
}
