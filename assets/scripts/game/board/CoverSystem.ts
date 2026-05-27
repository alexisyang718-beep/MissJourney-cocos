import { GAME_CONFIG } from '../../core/Constants';
import { TileRuntimeModel } from '../../data/models/TileModel';

export class CoverSystem {
    refreshClickable(tiles: TileRuntimeModel[]): void {
        const alive = tiles.filter((tile) => !tile.removed && !tile.selected);
        // 按 layer 升序 + 同层按原始数组顺序（后面的渲染在上层）
        const sorted = [...alive].sort((a, b) => a.layer - b.layer);
        sorted.forEach((tile) => {
            tile.clickable = !sorted.some((other) => this.isCovering(other, tile, sorted));
        });
    }

    private isCovering(upper: TileRuntimeModel, lower: TileRuntimeModel, sorted: TileRuntimeModel[]): boolean {
        if (upper.id === lower.id) return false;
        const upperIdx = sorted.indexOf(upper);
        const lowerIdx = sorted.indexOf(lower);
        const isAbove = upper.layer > lower.layer || (upper.layer === lower.layer && upperIdx > lowerIdx);
        if (!isAbove) return false;

        // 计算两牌面矩形的实际重叠面积
        const halfW = GAME_CONFIG.tileWidth / 2;
        const halfH = GAME_CONFIG.tileHeight / 2;

        const l1 = upper.layoutX - halfW, r1 = upper.layoutX + halfW;
        const b1 = upper.layoutY - halfH, t1 = upper.layoutY + halfH;
        const l2 = lower.layoutX - halfW, r2 = lower.layoutX + halfW;
        const b2 = lower.layoutY - halfH, t2 = lower.layoutY + halfH;

        const overlapW = Math.max(0, Math.min(r1, r2) - Math.max(l1, l2));
        const overlapH = Math.max(0, Math.min(t1, t2) - Math.max(b1, b2));
        const overlapArea = overlapW * overlapH;
        const tileArea = GAME_CONFIG.tileWidth * GAME_CONFIG.tileHeight;

        // 重叠面积超过牌面 30% 即视为被遮挡
        return overlapArea > tileArea * 0.3;
    }
}
