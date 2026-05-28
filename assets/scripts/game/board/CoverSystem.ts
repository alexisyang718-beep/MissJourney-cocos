import { GAME_CONFIG } from '../../core/Constants';
import { TileId } from '../../core/Types';
import { TileRuntimeModel } from '../../data/models/TileModel';

/**
 * 遮挡判定（v3）：
 *  - 上层（layer 更大；同层时数组靠后的）若与下层 AABB 有任何重叠（哪怕只 1 像素），
 *    则下层 clickable=false。
 *  - 视频里被压住的牌仍 100% 可见，但不可点击。
 *  - 每次 tile 状态变化（入槽/撤销/消除）后由 BoardManager 调用 refreshClickable。
 *
 * 阈值字段保留兼容（默认 0，即任何重叠都算遮挡）。setThreshold 可调到 >0 以放宽。
 */
export class CoverSystem {
    private overlapThreshold = 0;
    private tileSize = GAME_CONFIG.tileWidth;

    /** 设置覆盖判定阈值（0~1，按重叠面积比）。默认 0 = 任何重叠都遮挡。 */
    setThreshold(value: number): void {
        this.overlapThreshold = Math.max(0, Math.min(1, value));
    }

    /** v4：设置 tile 实际像素尺寸（按 BoardManager 自适应计算） */
    setTileSize(size: number): void {
        this.tileSize = size;
    }

    refreshClickable(tiles: TileRuntimeModel[]): void {
        const alive = tiles.filter((tile) => !tile.removed && !tile.selected);
        const sorted = [...alive].sort((a, b) => a.layer - b.layer);
        sorted.forEach((tile) => {
            tile.clickable = !sorted.some((other) => this.isCovering(other, tile, sorted));
        });
    }

    /** 给指定 tileId 查询当前可点状态（必须先 refreshClickable） */
    isClickable(tiles: TileRuntimeModel[], tileId: TileId): boolean {
        const t = tiles.find((x) => x.id === tileId);
        return Boolean(t && !t.removed && !t.selected && t.clickable);
    }

    private isCovering(upper: TileRuntimeModel, lower: TileRuntimeModel, _sorted: TileRuntimeModel[]): boolean {
        if (upper.id === lower.id) return false;
        // v5：只有严格更高 layer 的 tile 才会遮挡下层
        // 同 layer 即使重叠也不互相遮挡（它们在同一物理高度，不存在压叠关系）
        if (upper.layer <= lower.layer) return false;

        const halfW = this.tileSize / 2;
        const halfH = this.tileSize / 2;

        const l1 = upper.layoutX - halfW, r1 = upper.layoutX + halfW;
        const b1 = upper.layoutY - halfH, t1 = upper.layoutY + halfH;
        const l2 = lower.layoutX - halfW, r2 = lower.layoutX + halfW;
        const b2 = lower.layoutY - halfH, t2 = lower.layoutY + halfH;

        const overlapW = Math.max(0, Math.min(r1, r2) - Math.max(l1, l2));
        const overlapH = Math.max(0, Math.min(t1, t2) - Math.max(b1, b2));
        const overlapArea = overlapW * overlapH;

        // 阈值 0：任何重叠（含像素级）都算遮挡 → 视频效果
        // 阈值 >0：按面积比例判定（兼容旧逻辑）
        if (this.overlapThreshold <= 0) {
            return overlapArea > 0;
        }
        const tileArea = this.tileSize * this.tileSize;
        return overlapArea > tileArea * this.overlapThreshold;
    }
}
