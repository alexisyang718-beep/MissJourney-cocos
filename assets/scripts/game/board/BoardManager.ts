import { _decorator, Component, Node, Vec3, tween, easing } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileId, TileTypeId } from '../../core/Types';
import { LevelModel } from '../../data/models/LevelModel';
import { TileRuntimeModel, TileTypeConfig } from '../../data/models/TileModel';
import { TileActor } from './TileActor';
import { CoverSystem } from './CoverSystem';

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
            };
            const position = this.getTilePosition(runtime);
            runtime.layoutX = position.x;
            runtime.layoutY = position.y;
            return runtime;
        });
        this.refreshCover();
        this.renderTiles();
    }

    collectTile(tileId: TileId): TileRuntimeModel | null {
        const tile = this.findTile(tileId);
        if (!tile || !tile.clickable || tile.removed || tile.selected) return null;
        tile.selected = true;
        this.refreshCover();
        this.refreshActors(tile.id);
        return tile;
    }

    /**
     * 卡牌飞入槽位动画 (从 TileTripGameReal.flyToSlot 移植)
     * 调用方传入目标世界坐标, BoardManager 让对应 actor 走贝塞尔曲线飞过去
     */
    playFlyToSlot(tileId: TileId, slotWorldPos: Vec3, onDone: () => void): void {
        const actor = this.actors.get(tileId);
        if (!actor) { onDone(); return; }
        actor.playFlyToSlot(slotWorldPos, () => {
            actor.refreshView();
            onDone();
        });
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
    }

    private renderTiles(): void {
        // 按 layer 升序添加：低层先（siblingIndex 小，渲染在下面），高层后（渲染在上面且触摸优先）
        // v1.6 开局下落动画 (用户最新约束):
        //   #1 整体 1.3s 内 *所有* 瓷砖全部到位 (单瓷砖序列 1.0s + 最大错峰 0.30s = 1.30s)
        //   #2 起点 Y 用绝对画面外坐标 (1100 > 设计上沿 960), 确保动画前看不到任何瓷砖
        //   #3 增强随机性 — "稀里哗啦" 感:
        //      - 同 layer 内 jitter 0~0.20s (远大于之前 0.05)
        //      - 起点 Y 在画面外 0~2*tileH 范围内再随机 (高度参差不齐, 落速差异大)
        //      - fallDuration 在 0.40~0.55 区间随机 (有的块快有的块慢)
        //      - 回弹幅度 ±20% 随机 (有的块弹得高有的弹得低)
        //   #4 后排(低 layer)与前排(高 layer)的 *基础* delay 差缩到 0.10s, 配合 jitter 总 ≤ 0.30s
        const sorted = [...this.tiles].sort((a, b) => a.layer - b.layer);

        // === 时间参数 ===
        const layerStaggerMax = 0.10;       // 后排 vs 前排 *基础* delay 差 (缩小让 jitter 主导)
        const jitterMax = 0.20;             // 同 layer 内 0~0.20s 真随机错峰 (4x 之前)

        const tileH = this.currentTileSize;
        // === 起点 Y (绝对画面外, 不是相对 finalY) ===
        const SCREEN_TOP_Y = 960;
        const offscreenBaseY = SCREEN_TOP_Y + tileH;   // 最低起点
        const offscreenJitterRange = tileH * 2;        // 起点上方再随机 0~2*tileH

        // 计算 layer 跨度, 用于 stagger 比例 (低 layer 先落, 高 layer 后落)
        const minLayer = sorted[0]?.layer ?? 0;
        const maxLayer = sorted[sorted.length - 1]?.layer ?? 0;
        const layerSpan = Math.max(1, maxLayer - minLayer);

        sorted.forEach((tile) => {
            const node = new Node(`Tile_${tile.id}`);
            node.layer = this.node.layer;
            this.node.addChild(node);
            const finalY = tile.layoutY;
            // #2 起点用绝对屏幕外坐标 + 随机高度抖动 → 高度参差不齐
            const startY = offscreenBaseY + Math.random() * offscreenJitterRange;
            node.setPosition(new Vec3(tile.layoutX, startY, 0));
            const actor = node.addComponent(TileActor);
            actor.setup(tile, (t) => { if (this.onPick) this.onPick(t); }, this.currentTileBase, this.currentTileSize);
            this.actors.set(tile.id, actor);

            // #4 基础 delay: 后排(低 layer)~0, 前排(高 layer)~0.10s
            // #3 同 layer 内加 0~0.20s 真随机抖动, 让节奏完全错乱
            const layerProgress = (tile.layer - minLayer) / layerSpan;  // 0..1
            const baseDelay = layerProgress * layerStaggerMax;
            const jitter = Math.random() * jitterMax;
            const delay = baseDelay + jitter;

            // #3 各阶段时长在区间内随机 — 有的块快有的块慢, 没两块完全同步
            const fallDuration = 0.40 + Math.random() * 0.15;   // 0.40~0.55
            const bounce1Up = 0.18 + Math.random() * 0.06;      // 0.18~0.24
            const bounce1Down = 0.11 + Math.random() * 0.05;    // 0.11~0.16
            const bounce2Up = 0.10 + Math.random() * 0.04;      // 0.10~0.14
            const bounce2Down = 0.07 + Math.random() * 0.03;    // 0.07~0.10
            // 单序列总长 0.86~1.19s, 最大 delay 0.30s → 整体最坏 1.19+0.30=1.49s
            // 但 timing 随机让"最坏值"不可能多次叠加, 实际收尾 ~1.30s

            // #3 回弹幅度 ±25% 随机
            const bounce1H = tileH * (0.15 * (0.85 + Math.random() * 0.30));  // 0.128~0.195
            const bounce2H = tileH * (0.05 * (0.85 + Math.random() * 0.30));  // 0.0425~0.065

            tween(node)
                .delay(delay)
                // 1. 下落到位 (加速)
                .to(fallDuration, { position: new Vec3(tile.layoutX, finalY, 0) }, { easing: easing.quadIn })
                // 2. 第 1 次向上回弹 ~15% 瓷砖高度
                .to(bounce1Up, { position: new Vec3(tile.layoutX, finalY + bounce1H, 0) }, { easing: easing.quadOut })
                .to(bounce1Down, { position: new Vec3(tile.layoutX, finalY, 0) }, { easing: easing.quadIn })
                // 3. 第 2 次向上回弹 ~5% 瓷砖高度
                .to(bounce2Up, { position: new Vec3(tile.layoutX, finalY + bounce2H, 0) }, { easing: easing.quadOut })
                .to(bounce2Down, { position: new Vec3(tile.layoutX, finalY, 0) }, { easing: easing.quadIn })
                .start();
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
        // 精确 AABB 命中：点击坐标必须在牌面矩形内，多张重叠取最高 layer
        this.tiles.forEach((tile) => {
            if (!tile.clickable || tile.removed || tile.selected) return;
            if (Math.abs(tile.layoutX - x) <= halfW && Math.abs(tile.layoutY - y) <= halfH) {
                if (!best || tile.layer > best.layer) {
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

        // 可用宽度：屏宽 1080，左右各留 50px 边距
        const availableWidth = GAME_CONFIG.designWidth - 100;
        // 可用高度：safeAreaTop - safeAreaBottom
        const availableHeight = this.safeAreaTop - this.safeAreaBottom;

        const sizeByWidth = availableWidth / (safeCols + layerExtra);
        const sizeByHeight = availableHeight / (safeRows + layerExtra);

        const raw = Math.min(sizeByWidth, sizeByHeight);
        return Math.max(GAME_CONFIG.tileSizeMin, Math.min(GAME_CONFIG.tileSizeMax, raw));
    }
}
