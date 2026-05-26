import { GAME_CONFIG } from '../../core/Constants';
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
        const overlapX = Math.abs(upper.layoutX - lower.layoutX) < GAME_CONFIG.tileWidth * 0.82;
        const overlapY = Math.abs(upper.layoutY - lower.layoutY) < GAME_CONFIG.tileHeight * 0.82;
        return overlapX && overlapY;
    }
}
