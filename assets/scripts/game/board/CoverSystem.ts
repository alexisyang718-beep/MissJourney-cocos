import { TileRuntimeModel } from '../../data/models/TileModel';

export class CoverSystem {
    refreshClickable(tiles: TileRuntimeModel[]): void {
        // MVP 阶段优先保证一关可完整游玩；遮挡深度规则交给 B 后续优化。
        tiles.forEach((tile) => {
            tile.clickable = !tile.removed && !tile.selected;
        });
    }
}
