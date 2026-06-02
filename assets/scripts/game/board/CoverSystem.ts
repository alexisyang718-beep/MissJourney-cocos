import { GAME_CONFIG } from '../../core/Constants';
import { TileId } from '../../core/Types';
import { TileRuntimeModel } from '../../data/models/TileModel';

/**
 * 遮挡判定（v4）：
 *  - 使用逻辑坐标（row/col/layer）判定遮挡，而非视觉坐标（layoutX/layoutY）。
 *    layoutX/Y 含 stagger 偏移（高层向右上偏移营造3D立体感），用它们做 AABB 判定
 *    会导致高层 tile 的偏移 AABB 与底层 tile 重叠，误判底层为"被遮挡"。
 *    逻辑坐标只看 row/col/layer，上层压住同 row/col 的下层才是真正的遮挡。
 *  - 每次 tile 状态变化（入槽/撤销/消除）后由 BoardManager 调用 refreshClickable。
 */
export class CoverSystem {
    /** 逻辑坐标系下 tile 的归一化宽度（1 个 col 间距） */
    private logicalTileSize = 1;
    private tileSize = GAME_CONFIG.tileWidth;

    /** v4：设置 tile 实际像素尺寸（按 BoardManager 自适应计算） */
    setTileSize(size: number): void {
        this.tileSize = size;
    }

    refreshClickable(tiles: TileRuntimeModel[]): void {
        const alive = tiles.filter((tile) => !tile.removed && !tile.selected);
        const sorted = [...alive].sort((a, b) => a.layer - b.layer);
        sorted.forEach((tile) => {
            tile.clickable = !sorted.some((other) => this.isCovering(other, tile));
        });
    }

    /** 给指定 tileId 查询当前可点状态（必须先 refreshClickable） */
    isClickable(tiles: TileRuntimeModel[], tileId: TileId): boolean {
        const t = tiles.find((x) => x.id === tileId);
        return Boolean(t && !t.removed && !t.selected && t.clickable);
    }

    /**
     * 判断 upper 是否遮挡 lower。
     * 使用逻辑坐标（row/col/layer）计算 AABB 重叠，忽略 stagger 偏移。
     * stagger 偏移是纯视觉效果（3D立体感），不应影响点击判定。
     */
    private isCovering(upper: TileRuntimeModel, lower: TileRuntimeModel): boolean {
        if (upper.id === lower.id) return false;
        // 只让更高 layer 的 tile 遮挡下层。
        // 同 layer 在当前本地 UI 布局里会有轻微视觉重叠，如果这里也参与遮挡，
        // 会把同层大部分牌误判成不可点击。
        // 同层"完全重叠堆叠"的情况由 BoardManager.refreshCover() 的同坐标分组逻辑单独处理。
        if (upper.layer <= lower.layer) return false;

        // 使用逻辑坐标计算 AABB：stagger 偏移是视觉3D效果，不算遮挡
        const halfW = this.logicalTileSize / 2;
        const halfH = this.logicalTileSize / 2;

        const upperCX = upper.col;
        const upperCY = -upper.row;
        const lowerCX = lower.col;
        const lowerCY = -lower.row;

        const l1 = upperCX - halfW, r1 = upperCX + halfW;
        const b1 = upperCY - halfH, t1 = upperCY + halfH;
        const l2 = lowerCX - halfW, r2 = lowerCX + halfW;
        const b2 = lowerCY - halfH, t2 = lowerCY + halfH;

        const overlapW = Math.max(0, Math.min(r1, r2) - Math.max(l1, l2));
        const overlapH = Math.max(0, Math.min(t1, t2) - Math.max(b1, b2));

        return overlapW > 0 && overlapH > 0;
    }
}
