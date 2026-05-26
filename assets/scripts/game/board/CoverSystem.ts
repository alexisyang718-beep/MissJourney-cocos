import { TileRuntimeModel } from '../../data/models/TileModel';

export class CoverSystem {
    refreshClickable(tiles: TileRuntimeModel[]): void {
        const alive = tiles.filter((tile) => !tile.removed && !tile.selected);
        alive.forEach((tile) => {
            tile.clickable = !alive.some((other) => this.isCovering(other, tile));
        });
    }

    private isCovering(upper: TileRuntimeModel, lower: TileRuntimeModel): boolean {
        if (upper.id === lower.id || upper.layer <= lower.layer) return false;
        return Math.abs(upper.row - lower.row) <= 0.9 && Math.abs(upper.col - lower.col) <= 0.9;
    }
}
