import { BoosterType, LevelId } from '../../core/Types';
import { TileConfig } from './TileModel';

export interface LevelModel {
    id: LevelId;
    name: string;
    difficulty: number;
    rows: number;
    cols: number;
    layers: number;
    allowedBoosters: BoosterType[];
    tiles: TileConfig[];
}
