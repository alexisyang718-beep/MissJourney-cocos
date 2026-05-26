export type LevelId = number;
export type TileId = string;
export type TileTypeId = string;
export type BoosterType = 'hint' | 'shuffle' | 'undo';

export interface Vec2Data {
    x: number;
    y: number;
}

export interface GridPosition {
    row: number;
    col: number;
    layer: number;
}

export interface TileSelectionResult {
    tileId: TileId;
    tileType: TileTypeId;
    accepted: boolean;
    matched: boolean;
    matchedTileIds: TileId[];
    slotFull: boolean;
    reason?: string;
}

export interface BoosterUseResult {
    success: boolean;
    type: BoosterType;
    message: string;
}
