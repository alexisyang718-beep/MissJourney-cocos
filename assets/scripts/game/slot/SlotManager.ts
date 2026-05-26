import { _decorator, Component } from 'cc';
import { TileId } from '../../core/Types';
import { TileRuntimeModel } from '../../data/models/TileModel';

const { ccclass } = _decorator;

export interface SlotAddResult {
    matched: boolean;
    matchedTileIds: TileId[];
    full: boolean;
}

@ccclass('SlotManager')
export class SlotManager extends Component {
    reset(): void {}
    addTile(_tile: TileRuntimeModel): SlotAddResult { return { matched: false, matchedTileIds: [], full: false }; }
    undoLast(): TileRuntimeModel | null { return null; }
    getTileIds(): TileId[] { return []; }
    getCount(): number { return 0; }
}
