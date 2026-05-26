import { _decorator, Component } from 'cc';
import { TileId, TileSelectionResult } from '../../core/Types';
import { LevelModel } from '../../data/models/LevelModel';
import { TileRuntimeModel } from '../../data/models/TileModel';

const { ccclass } = _decorator;

@ccclass('BoardManager')
export class BoardManager extends Component {
    setup(_level: LevelModel): void {}
    selectTile(tileId: TileId): TileSelectionResult | null { return null; }
    restoreTile(_tileId: TileId): void {}
    shuffleRemaining(): void {}
    getHintTile(): TileRuntimeModel | null { return null; }
    getRemainingCount(): number { return 0; }
}
