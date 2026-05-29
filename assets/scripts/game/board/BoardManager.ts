import { _decorator, Component, Node, tween, Vec3, view } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileId, TileTypeId } from '../../core/Types';
import { LevelModel, PiggyObstacle } from '../../data/models/LevelModel';
import { TileRuntimeModel, TileTypeConfig } from '../../data/models/TileModel';
import { TileActor } from './TileActor';
import { CoverSystem } from './CoverSystem';
import { colorFromHex, createLabel, createNode, drawRect } from '../../ui/common/UiFactory';

const { ccclass } = _decorator;

@ccclass('BoardManager')
export class BoardManager extends Component {
    private tiles: TileRuntimeModel[] = [];
    private actors = new Map<TileId, TileActor>();
    private readonly coverSystem = new CoverSystem();
    private onPick: ((tile: TileRuntimeModel) => void) | null = null;
    private currentLevelRows = GAME_CONFIG.boardRows;
    private currentLevelCols = GAME_CONFIG.boardCols;
    private currentTileBase: string | undefined;
    /** v4 自适应：本关 tile 实际像素尺寸（按 cols 计算，含上下限） */
    private currentTileSize = GAME_CONFIG.tileWidth;
    /** v4 自适应：本关 layer 总数（用于计算棋盘高度 + 安全偏移） */
    private currentTileLayers = 1;
    /** v4 自适应：本关棋盘整体 Y 偏移（按实际 tile 数据反推，避开 Slot/Booster） */
    private currentBoardOffsetY = 0;
    /** v4：安全区上边界（tile 顶 ≤ 此值），由 LevelFlowController.setSafeArea 注入 */
    private safeAreaTop = 540;
    /** v4：安全区下边界（tile 底 ≥ 此值），由 LevelFlowController.setSafeArea 注入 */
    private safeAreaBottom = -680;
    /** v1.5.3：本关小猪障碍物（layer 0/1 之间显示，覆盖区 4 tile 全消除后移除） */
    private piggies: PiggyObstacle[] = [];
    private piggyNodes = new Map<string, Node>();

    /**
     * v4：由外部（LevelFlowController）注入实际 Slot 底边 + Booster 顶边
     * BoardManager 据此自动算棋盘 Y 偏移，避免硬编码。
     * @param slotBottom Slot 节点的底边 y 坐标（含安全缝）
     * @param boosterTop Booster 节点的顶边 y 坐标（含安全缝）
     */
    setSafeArea(slotBottom: number, boosterTop: number): void {
        this.safeAreaTop = slotBottom;
        this.safeAreaBottom = boosterTop;
    }

    setup(level: LevelModel, tileTypes: TileTypeConfig[], onPick: (tile: TileRuntimeModel) => void): void {
        this.onPick = onPick;
        this.currentLevelRows = level.rows ?? GAME_CONFIG.boardRows;
        this.currentLevelCols = level.cols ?? GAME_CONFIG.boardCols;
        this.currentTileBase = level.tileBase;
        this.currentTileLayers = level.layers ?? 1;
        // v5：根据 cols/rows/layers + 安全区动态算 tile 实际尺寸（左右不超宽 + 上下不撞 Slot/Booster）
        this.currentTileSize = this.computeTileSize(
            this.currentLevelCols,
            this.currentLevelRows,
            this.currentTileLayers,
        );
        // v4：按实际 tile 数据反推 boardOffsetY（避免顶部撞 Slot / 底部撞 Booster）
        // v4：按实际 tile 数据反推 boardOffsetY（避免顶部撞 Slot / 底部撞 Booster）
        this.currentBoardOffsetY = this.computeBoardOffsetY(level.tiles);
        // 同步给 CoverSystem 用于遮挡判定
        this.coverSystem.setTileSize(this.currentTileSize);

        this.node.removeAllChildren();
        this.actors.clear();
        this.piggyNodes.clear();
        this.piggies = level.mechanics?.piggies ?? [];

        const typeMap = new Map<TileTypeId, TileTypeConfig>();
        tileTypes.forEach((type) => typeMap.set(type.id, type));
        this.tiles = level.tiles.map((tile) => {
            const type = typeMap.get(tile.type);
            const runtime: TileRuntimeModel = {
                ...tile,
                icon: type?.icon ?? tile.type.slice(0, 2).toUpperCase(),
                iconAsset: type?.iconAsset,
                color: type?.color ?? '#607D8B',
                layoutX: 0,
                layoutY: 0,
                clickable: true,
                selected: false,
                removed: false,
                covered: tile.covered === true,
                golden: tile.golden === true,
            };
            const position = this.getTilePosition(runtime);
            runtime.layoutX = position.x;
            runtime.layoutY = position.y;
            return runtime;
        });
        this.refreshCover();
        this.renderTiles();
        this.renderPiggies();
    }

    collectTile(tileId: TileId): TileRuntimeModel | null {
        const tile = this.findTile(tileId);
        if (!tile || !tile.clickable || tile.removed || tile.selected) return null;
        tile.selected = true;
        this.refreshCover();
        this.refreshActors(tile.id);
        const actor = this.actors.get(tile.id);
        if (actor) actor.playPickFeedback(() => actor.refreshView());
        return tile;
    }

    restoreTile(tileId: TileId): void {
        const tile = this.findTile(tileId);
        if (!tile) return;
        tile.selected = false;
        tile.removed = false;
        this.refreshCover();
        this.refreshActors();
    }

    markMatched(tileIds: TileId[]): void {
        tileIds.forEach((id) => {
            const tile = this.findTile(id);
            if (!tile) return;
            tile.removed = true;
            tile.selected = false;
        });
        this.refreshCover();
        this.refreshActors();
        // v1.5.3: 检查每个小猪覆盖区是否已清空，若清空则移除小猪并刷新点击状态
        this.checkAndRemovePiggies();
    }

    /**
     * v1.5.2：播放 tile 飞入槽位的贝塞尔动画（从 feat/ui 移植）
     * 用于点击棋盘 tile 后的"飞向托盘"过渡。
     * 飞完后回调 onDone，由调用方决定后续逻辑（addTile / 三消判定 / 特效）。
     */
    playFlyToSlot(tileId: TileId, slotWorldPos: Vec3, onDone: () => void): void {
        const actor = this.actors.get(tileId);
        if (!actor) { onDone(); return; }
        actor.playFlyToSlot(slotWorldPos, () => {
            onDone();
        });
    }

    shuffleRemaining(): void {
        const alive = this.tiles.filter((tile) => !tile.removed && !tile.selected);
        const visuals = alive.map((tile) => ({ type: tile.type, icon: tile.icon, iconAsset: tile.iconAsset, color: tile.color }));
        // 用真随机洗牌（之前的伪随机种子总是一样的，看起来"没变"）
        for (let i = visuals.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [visuals[i], visuals[j]] = [visuals[j], visuals[i]];
        }
        alive.forEach((tile, index) => {
            tile.type = visuals[index].type;
            tile.icon = visuals[index].icon;
            tile.iconAsset = visuals[index].iconAsset;
            tile.color = visuals[index].color;
            // v5：必须重新加载图标 sprite，否则视觉上看不到 shuffle
            const actor = this.actors.get(tile.id);
            if (actor) actor.reloadAfterShuffle(tile);
        });
    }

    getHintTile(slotTypes: TileTypeId[] = []): TileRuntimeModel | null {
        const alive = this.tiles.filter((tile) => !tile.removed && !tile.selected && tile.clickable);
        const preferred = alive.find((tile) => slotTypes.includes(tile.type));
        return preferred ?? alive[0] ?? null;
    }

    highlightTile(tileId: TileId): void {
        const actor = this.actors.get(tileId);
        if (!actor) return;
        actor.node.setScale(new Vec3(1.18, 1.18, 1));
        this.scheduleOnce(() => actor.node.setScale(new Vec3(1, 1, 1)), 0.35);
    }

    getRemainingCount(): number {
        return this.tiles.filter((tile) => !tile.removed).length;
    }

    pickNearestAtRootPosition(rootX: number, rootY: number): TileRuntimeModel | null {
        return this.findNearestTile(rootX - this.node.position.x, rootY - this.node.position.y);
    }

    findTile(tileId: TileId): TileRuntimeModel | null {
        return this.tiles.find((tile) => tile.id === tileId) ?? null;
    }

    private refreshCover(): void {
        this.coverSystem.refreshClickable(this.tiles);

        // v1.5.3：同 layer + 同 row/col 的完全重叠堆叠，只允许最上面一张可点。
        // Cocos 同父节点渲染顺序是后添加的在上方；renderTiles 同 layer 保持 tiles 原顺序添加，
        // 所以同 key 分组里最后一个 alive tile 才是当前 top。
        const groups = new Map<string, TileRuntimeModel[]>();
        this.tiles.forEach((tile) => {
            if (tile.removed || tile.selected) return;
            const key = `${tile.layer}|${tile.row.toFixed(2)}|${tile.col.toFixed(2)}`;
            const arr = groups.get(key) ?? [];
            arr.push(tile);
            groups.set(key, arr);
        });
        groups.forEach((group) => {
            if (group.length <= 1) return;
            const top = group[group.length - 1];
            group.slice(0, -1).forEach((tile) => { tile.clickable = false; });
            top.clickable = true;
        });
    }

    private renderTiles(): void {
        // 按 layer 升序添加：低层先（siblingIndex 小，渲染在下面），高层后（渲染在上面且触摸优先）
        const sorted = [...this.tiles].sort((a, b) => a.layer - b.layer);
        // v1.5.3：同位置同 layer 重叠（同事 D 关 5 / 17 piggy 上层 4 张 row/col 完全相同）
        //         给同位置每张 tile 加一个微小扇形偏移，让玩家肉眼可见有几张叠在一起。
        const stackKey = (t: TileRuntimeModel) => `${t.layer}|${t.row.toFixed(2)}|${t.col.toFixed(2)}`;
        const stackOrder = new Map<string, number>();
        const stackTotal = new Map<string, number>();
        sorted.forEach((tile) => {
            const key = stackKey(tile);
            stackTotal.set(key, (stackTotal.get(key) ?? 0) + 1);
        });
        sorted.forEach((tile) => {
            const key = stackKey(tile);
            const order = stackOrder.get(key) ?? 0;
            stackOrder.set(key, order + 1);
            const total = stackTotal.get(key) ?? 1;
            // 视觉扇形偏移：仅当存在 >=2 张完全同位置 tile 时启用
            let visualOffsetX = 0;
            let visualOffsetY = 0;
            if (total > 1) {
                const step = Math.min(10, this.currentTileSize * 0.08);
                // 4 张时 → -1.5/-0.5/+0.5/+1.5 步长，居中扇形
                const k = order - (total - 1) / 2;
                visualOffsetX = k * step;
                visualOffsetY = k * step * 0.6;
            }

            const node = new Node(`Tile_${tile.id}`);
            node.layer = this.node.layer;
            this.node.addChild(node);
            node.setPosition(new Vec3(tile.layoutX + visualOffsetX, tile.layoutY + visualOffsetY, 0));
            const actor = node.addComponent(TileActor);
            actor.setup(tile, (t) => { if (this.onPick) this.onPick(t); }, this.currentTileBase, this.currentTileSize);
            this.actors.set(tile.id, actor);
        });
    }

    private refreshActors(exceptTileId?: TileId): void {
        this.tiles.forEach((tile) => {
            if (tile.id === exceptTileId) return;
            const actor = this.actors.get(tile.id);
            if (!actor) return;
            actor.setClickable(tile.clickable);
            actor.refreshView();
        });
    }

    private findNearestTile(x: number, y: number): TileRuntimeModel | null {
        const halfW = this.currentTileSize / 2;
        const halfH = this.currentTileSize / 2;
        let best: TileRuntimeModel | null = null;
        // 精确 AABB 命中：点击坐标必须在牌面矩形内；多张重叠取最高 layer，
        // 同 layer 时取后渲染的 tile（sorted 后靠后 = sibling 更上层）。
        const sorted = [...this.tiles].sort((a, b) => a.layer - b.layer);
        sorted.forEach((tile) => {
            if (!tile.clickable || tile.removed || tile.selected) return;
            if (Math.abs(tile.layoutX - x) <= halfW && Math.abs(tile.layoutY - y) <= halfH) {
                if (!best || tile.layer >= best.layer) {
                    best = tile;
                }
            }
        });
        return best;
    }

    private getTilePosition(tile: TileRuntimeModel): Vec3 {
        // 优先使用关卡 JSON 提供的绝对坐标（D 手摆）
        if (typeof tile.x === 'number' && typeof tile.y === 'number') {
            return new Vec3(tile.x, tile.y, 0);
        }

        // v4 自动布局：使用 currentTileSize 自适应间距
        const colCount = Math.max(1, this.currentLevelCols);
        const rowCount = Math.max(1, this.currentLevelRows);
        const step = this.currentTileSize;
        const stagger = this.currentTileSize / 2;  // 半格错位
        const offsetX = -(colCount - 1) * step / 2;
        const offsetY = (rowCount - 1) * step / 2;
        const staggerX = tile.layer * stagger;
        const staggerY = tile.layer * stagger;
        const px = offsetX + tile.col * step + staggerX;
        const py = offsetY - tile.row * step + staggerY + this.currentBoardOffsetY;
        return new Vec3(px, py, 0);
    }

    /**
     * v5：按实际 tile 数据计算棋盘整体 Y 偏移
     * - 棋盘垂直居中到安全区中心 (safeAreaTop + safeAreaBottom) / 2
     * - 若超出顶/底边 → 再向内挤压
     */
    private computeBoardOffsetY(tiles: { row: number; col: number; layer: number }[]): number {
        const TOP_SAFE = this.safeAreaTop;
        const BOT_SAFE = this.safeAreaBottom;
        const step = this.currentTileSize;
        const stagger = this.currentTileSize / 2;
        const half = step / 2;
        const rowCount = Math.max(1, this.currentLevelRows);
        const baseOffsetY = (rowCount - 1) * step / 2;

        let maxY = -Infinity, minY = Infinity;
        tiles.forEach((t) => {
            const y = baseOffsetY - t.row * step + t.layer * stagger;
            if (y > maxY) maxY = y;
            if (y < minY) minY = y;
        });
        if (maxY === -Infinity) return 0;

        const topY = maxY + half;
        const botY = minY - half;
        const boardCenter = (topY + botY) / 2;
        const safeCenter = (TOP_SAFE + BOT_SAFE) / 2;

        // 默认把棋盘中心对齐到安全区中心
        let offset = safeCenter - boardCenter;

        // 校正：避免超出边界
        if (topY + offset > TOP_SAFE) offset = TOP_SAFE - topY;
        if (botY + offset < BOT_SAFE) offset = BOT_SAFE - botY;
        return offset;
    }

    /**
     * v5：按可用空间（屏宽 + Slot/Booster 之间的高度）动态算 tile 实际尺寸
     *
     * 计算公式：
     * - 宽度约束：cols × stagger + half_tile + half_tile ≤ availableWidth
     *   实际可简化为：(cols + 0.5×(layers-1)) × tileSize ≤ availableWidth
     *   即 tileSize ≤ availableWidth / (cols + (layers-1)/2)
     * - 高度约束：(rows + (layers-1)/2) × tileSize ≤ availableHeight
     *
     * 取两者较小值，再 clamp 到上下限。
     *
     * @param cols 列数
     * @param rows 行数
     * @param layers 层数（用于计算 layer 错位占用的额外空间）
     */
    private computeTileSize(cols: number, rows: number, layers: number): number {
        const safeCols = Math.max(1, cols);
        const safeRows = Math.max(1, rows);
        const layerExtra = Math.max(0, (layers ?? 1) - 1) / 2;  // 每层错半格，整体扩展 (layers-1)/2 个 tile

        // 可用宽度：实际可视宽 - 左右各 50px 边距（适配 SHOW_ALL 下的窄屏）
        const availableWidth = view.getVisibleSize().width - 100;
        // 可用高度：safeAreaTop - safeAreaBottom
        const availableHeight = this.safeAreaTop - this.safeAreaBottom;

        const sizeByWidth = availableWidth / (safeCols + layerExtra);
        const sizeByHeight = availableHeight / (safeRows + layerExtra);

        const raw = Math.min(sizeByWidth, sizeByHeight);
        return Math.max(GAME_CONFIG.tileSizeMin, Math.min(GAME_CONFIG.tileSizeMax, raw));
    }

    // ============================================================
    //  v1.5.3 新增：4 类玩法机制 + 黑乌鸦 + 金色 tile + 小猪障碍物
    // ============================================================

    /**
     * v1.5.3 黑乌鸦：从棋盘"主铺层"（数量最多的那层）随机抽 N 张 tile。
     * 不要求 clickable（主铺层的 tile 通常被上层压着不可点击；
     * 乌鸦是程序化掠走，绕过点击判定）。每次进关用 Math.random 真随机。
     */
    pickBottomTilesForCrow(count: number): TileRuntimeModel[] {
        const alive = this.tiles.filter(
            (t) => !t.removed && !t.selected && !t.covered && !t.golden,
        );
        if (alive.length === 0) return [];
        // 找数量最多的 layer 作为主铺层
        const layerCount = new Map<number, number>();
        alive.forEach((t) => layerCount.set(t.layer, (layerCount.get(t.layer) ?? 0) + 1));
        let mainLayer = 0;
        let maxN = 0;
        layerCount.forEach((n, layer) => {
            if (n > maxN) { maxN = n; mainLayer = layer; }
        });
        const candidates = alive.filter((t) => t.layer === mainLayer);
        const pool = [...candidates];
        for (let i = pool.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        return pool.slice(0, count);
    }

    /**
     * v1.5.3 黑乌鸦专用 —— 强制掠走 tile（无视 clickable / cover）。
     * 直接将其标记为 selected 并播放隐藏动画，然后返回 runtime model 用于槽。
     */
    forceSnatchTile(tileId: TileId): TileRuntimeModel | null {
        const tile = this.findTile(tileId);
        if (!tile || tile.removed || tile.selected) return null;
        tile.selected = true;
        const actor = this.actors.get(tile.id);
        if (actor) actor.playPickFeedback(() => actor.refreshView());
        this.refreshCover();
        this.refreshActors(tile.id);
        return tile;
    }

    /** v1.5.3 揭开 covered tile（点一次） */
    revealCoveredTile(tileId: TileId): boolean {
        const tile = this.findTile(tileId);
        if (!tile || !tile.covered) return false;
        tile.covered = false;
        const actor = this.actors.get(tileId);
        if (actor) actor.setCovered(false);
        this.refreshActors();
        return true;
    }

    /** v1.5.3 是否是 covered tile（用于点击逻辑判断） */
    isCovered(tileId: TileId): boolean {
        const tile = this.findTile(tileId);
        return !!(tile && tile.covered);
    }

    /** v1.5.3 是否是金色 tile */
    isGolden(tileId: TileId): boolean {
        const tile = this.findTile(tileId);
        return !!(tile && tile.golden);
    }

    /** v1.5.3 获取金色 tile 覆盖的目标 type（首点 golden 无邻居时用兜底） */
    getGoldenTargetType(tileId: TileId): TileTypeId | null {
        const tile = this.findTile(tileId);
        return tile?.goldenTargetType ?? null;
    }

    /** v1.5.3 取所有同 type 且未消除的 tile id（用于金色 tile 触发全消） */
    getAllTilesOfType(type: TileTypeId): TileId[] {
        return this.tiles
            .filter((t) => !t.removed && !t.selected && t.type === type)
            .map((t) => t.id);
    }

    /** v1.5.3 直接强行标记移除（用于金色 tile 全消，不走 selected → matched 流程） */
    forceRemoveTiles(tileIds: TileId[]): void {
        tileIds.forEach((id) => {
            const tile = this.findTile(id);
            if (!tile) return;
            tile.removed = true;
            tile.selected = false;
        });
        this.refreshCover();
        this.refreshActors();
        this.checkAndRemovePiggies();
    }

    /** v1.5.3 取 tile 的世界坐标（用于黑乌鸦动画起点） */
    getTileWorldPosition(tileId: TileId): Vec3 | null {
        const tile = this.findTile(tileId);
        if (!tile) return null;
        return new Vec3(
            this.node.position.x + tile.layoutX,
            this.node.position.y + tile.layoutY,
            0,
        );
    }

    /** v1.5.3 是否还有小猪存在（影响通关判定） */
    hasRemainingPiggies(): boolean {
        return this.piggies.length > 0;
    }

    /**
     * v1.5.3 渲染小猪。小猪占据 coverLayer 的 2×2 区域；上一层 4 个 tile 完全
     *  重叠在小猪正中心（半格错位 + 同 row,col → 中心点重合）
     *  渲染位置 = 该 layer 的 (row+0.5, col+0.5) 几何中心 + 该 layer 的 stagger 偏移
     */
    private renderPiggies(): void {
        this.piggies.forEach((piggy) => {
            const size = this.currentTileSize;
            const stagger = size / 2;
            const colCount = Math.max(1, this.currentLevelCols);
            const rowCount = Math.max(1, this.currentLevelRows);
            const offsetX = -(colCount - 1) * size / 2;
            const offsetY = (rowCount - 1) * size / 2;
            const layer = piggy.coverLayer ?? 0;
            const centerCol = piggy.col + 0.5;
            const centerRow = piggy.row + 0.5;
            const px = offsetX + centerCol * size + layer * stagger;
            const py = offsetY - centerRow * size + layer * stagger + this.currentBoardOffsetY;

            const node = createNode(this.node, `Piggy_${piggy.id}`, px, py, size * 2, size * 2);
            drawRect(node, size * 2, size * 2,
                colorFromHex('#FFA0BD', 255), colorFromHex('#FF4D7E', 255),
                4, Math.round(size * 0.18));
            createLabel(node, 'pigFace', '🐷', 0, 0, Math.round(size * 1.2),
                colorFromHex('#FFFFFF'), size * 2, size * 2);
            const layerLastIdx = this.findLastSiblingIndexOfLayer(layer);
            if (layerLastIdx >= 0) {
                node.setSiblingIndex(layerLastIdx + 1);
            }
            this.piggyNodes.set(piggy.id, node);
        });
    }

    /** v1.5.3 找到 layer == targetLayer 的最后一个 tile 节点的 siblingIndex */
    private findLastSiblingIndexOfLayer(targetLayer: number): number {
        const sortedTiles = [...this.tiles].sort((a, b) => a.layer - b.layer);
        let lastIdx = -1;
        sortedTiles.forEach((tile, idx) => {
            if (tile.layer === targetLayer) lastIdx = idx;
        });
        return lastIdx;
    }

    /**
     * v1.5.3 检查每只小猪：当其上一层（coverLayer+1）4 张完全重叠在中心的
     *  tile 全部消除后，移除小猪
     */
    private checkAndRemovePiggies(): void {
        if (this.piggies.length === 0) return;
        const remaining: PiggyObstacle[] = [];
        this.piggies.forEach((piggy) => {
            const layer = piggy.coverLayer ?? 0;
            const centerRow = piggy.row + 0.5;
            const centerCol = piggy.col + 0.5;
            // 找 layer == (coverLayer+1) 且 (row, col) ≈ (centerRow, centerCol) 的 tile
            const stillCovered = this.tiles.some((t) =>
                !t.removed && t.layer > layer
                && Math.abs(t.row - centerRow) < 0.01
                && Math.abs(t.col - centerCol) < 0.01,
            );
            if (stillCovered) {
                remaining.push(piggy);
            } else {
                const node = this.piggyNodes.get(piggy.id);
                if (node && node.isValid) {
                    tween(node).to(0.18, { scale: new Vec3(1.2, 1.2, 1) })
                        .to(0.16, { scale: new Vec3(0, 0, 1) })
                        .call(() => node.destroy()).start();
                }
                this.piggyNodes.delete(piggy.id);
            }
        });
        this.piggies = remaining;
    }
}
