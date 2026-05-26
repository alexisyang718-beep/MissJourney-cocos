import { GAME_CONFIG } from '../../core/Constants';
import { TileRuntimeModel } from '../../data/models/TileModel';

export class CoverSystem {
    refreshClickable(tiles: TileRuntimeModel[]): void {
        const alive = tiles.filter((tile) => !tile.removed && !tile.selected);
        alive.forEach((tile, lowerIndex) => {
            tile.clickable = !alive.some((other, upperIndex) => this.isCovering(other, tile, upperIndex, lowerIndex));
        });
    }

    private isCovering(upper: TileRuntimeModel, lower: TileRuntimeModel, upperIndex: number, lowerIndex: number): boolean {
        if (upper.id === lower.id) return false;
        const isAbove = upper.layer > lower.layer || (upper.layer === lower.layer && upperIndex > lowerIndex);
        if (!isAbove) return false;

        const overlapX = Math.abs(upper.layoutX - lower.layoutX) < GAME_CONFIG.tileWidth;
        const overlapY = Math.abs(upper.layoutY - lower.layoutY) < GAME_CONFIG.tileHeight;
        return overlapX && overlapY;
    }
}
