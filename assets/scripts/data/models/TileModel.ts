import { GridPosition, TileId, TileTypeId } from '../../core/Types';

export interface TileTypeConfig {
    id: TileTypeId;
    name: string;
    icon: string;
    iconAsset?: string;
    color: string;
}

export interface TileConfig extends GridPosition {
    id: TileId;
    type: TileTypeId;
}

export interface TileRuntimeModel extends TileConfig {
    icon: string;
    iconAsset?: string;
    color: string;
    layoutX: number;
    layoutY: number;
    clickable: boolean;
    selected: boolean;
    removed: boolean;
}
