import { GAME_CONFIG } from '../../core/Constants';
import { TileId } from '../../core/Types';
import { TileRuntimeModel } from '../../data/models/TileModel';

/**
 * 遮挡判定：
 *  - 上层（layer 更大；同层时数组靠后的）若与下层 AABB 重叠面积 > 阈值，则下层 clickable=false。
 *  - 每次 tile 状态变化（入槽/撤销/消除）后由 BoardManager 调用 refreshClickable。
 *
 * 阈值：默认 0.3（视频比对得到的体感值）。若 D 出的不规则关卡有边界争议，可降到 0.2。
 */
export class CoverSystem {
    private overlapThreshold = 0.3;

    /** 设置覆盖判定阈值（0~1）。默认 0.3。 */
    setThreshold(value: number): void {
        this.overlapThreshold = Math.max(0, Math.min(1, value));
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

    private isCovering(upper: TileRuntimeModel, lower: TileRuntimeModel, sorted: TileRuntimeModel[]): boolean {
        if (upper.id === lower.id) return false;
        const upperIdx = sorted.indexOf(upper);
        const lowerIdx = sorted.indexOf(lower);
        const isAbove = upper.layer > lower.layer || (upper.layer === lower.layer && upperIdx > lowerIdx);
        if (!isAbove) return false;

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

        return overlapArea > tileArea * this.overlapThreshold;
    }
}
