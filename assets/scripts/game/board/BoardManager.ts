import { _decorator, Component, Node, Vec3, tween, easing, view } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileId, TileTypeId } from '../../core/Types';
import { LevelModel, PiggyObstacle } from '../../data/models/LevelModel';
import { TileRuntimeModel, TileTypeConfig } from '../../data/models/TileModel';
import { TileActor } from './TileActor';
import { CoverSystem } from './CoverSystem';
import { colorFromHex, createLabel, createNode, drawCircle, drawRect } from '../../ui/common/UiFactory';

const { ccclass } = _decorator;

@ccclass('BoardManager')
export class BoardManager extends Component {
    /**
     * v1.5.5：tile 中心间距系数。0.96 = 4% 重叠，让相邻 tile 视觉上贴边
     * 旧值 1.0 会让 tile 中心间距 = tile 视觉宽度，但 tile 本身有圆角描边/阴影外扩，
     * 导致视觉上看到缝隙。0.96 是经验值，参考原版游戏紧凑度。
     */
    private static readonly TILE_STEP_RATIO = 0.96;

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
    /** v1.5.6：bbox 布局中心（单位：tileSize=1） */
    private layoutCenterXUnit = 0;
    private layoutCenterYUnit = 0;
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
        this.piggies = level.mechanics?.piggies ?? [];
        // v1.5.6：基于实际 tile/piggy bbox 算 tileSize，而不是只看 cols/rows/layers。
        // 这样不同关卡形状、golden 临时层、小猪 2x2 区域都能统一适配。
        this.currentTileSize = this.computeTileSize(level.tiles, this.piggies);
        // v1.5.6：棋盘中心 = 可用区域中心（上下距离托盘/道具的 margin 与左右同理）
        this.currentBoardOffsetY = this.computeBoardOffsetY(level.tiles);
        // 同步给 CoverSystem 用于遮挡判定
        this.coverSystem.setTileSize(this.currentTileSize);

        this.node.removeAllChildren();
        this.actors.clear();
        this.piggyNodes.clear();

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
        // v1.5.3: 检查每个小猪覆盖区是否已清空，若清空则移除小猪并刷新点击状态
        this.checkAndRemovePiggies();
    }

    /**
     * v1.5.2：播放 tile 飞入槽位的贝塞尔动画（从 feat/ui 移植，与上方 playFlyToSlot 合并保留）
     */
    shuffleRemaining(): void {
        const alive = this.tiles.filter((tile) => !tile.removed && !tile.selected);
        if (alive.length === 0) return;
        const visuals = alive.map((tile) => ({ type: tile.type, icon: tile.icon, iconAsset: tile.iconAsset, color: tile.color }));
        // 用真随机洗牌（之前的伪随机种子总是一样的，看起来"没变"）
        for (let i = visuals.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [visuals[i], visuals[j]] = [visuals[j], visuals[i]];
        }

        // v1.6 Shuffle 龙卷风动效 (用户最新约束):
        //   #4 总时长 0.7s
        //   #1 中心停留时旋转必须归零 (端正)
        //   #2 弧度加大 (arcMag 0.3 → 0.7) → 明显漩涡感
        //   #3 漩涡顺时针 (法线方向 dy,-dx 即 P 看向 C 的右侧)
        //   #5 中心圆球从黑色扩散→收缩, 0.4s, 放在棋盘节点最底层 sibling=0

        const STEP1 = 0.22;     // 汇聚
        const HOLD  = 0.18;     // 停留 (含换皮 + 旋转归零)
        const STEP3 = 0.20;     // 散落
        const STAGGER_MAX = 0.10;
        // 单序列 0.60 + 最大 stagger 0.10 = 0.70s ✓

        const centerX = 0;
        const centerY = this.currentBoardOffsetY;

        // === #5 中心圆球波动: 径向渐变黑球 (边缘 100% 透明 → 中心 10% 透明黑) 0.4s ===
        // Cocos drawCircle 不支持径向渐变, 用 N 层同心圆叠加模拟
        // 半径 700, 节点 1400x1400
        const VORTEX_RADIUS = 700;
        const vortexBg = createNode(this.node, 'ShuffleVortexBg', centerX, centerY, VORTEX_RADIUS * 2, VORTEX_RADIUS * 2);
        // 8 层同心圆: 半径从 350 到 ~50, alpha 从 0 (边缘全透明) 线性增长到 230 (中心 10% 透明黑)
        const LAYERS = 10;
        const MAX_ALPHA = 230;   // 10% 透明 = 90% 不透明 ≈ 230/255
        for (let i = 0; i < LAYERS; i++) {
            const ratio = i / (LAYERS - 1);                 // 0..1, 0=最外层 1=中心
            const r = VORTEX_RADIUS * (1 - ratio * 0.95);   // 350→17.5, 不到 0 避免空圆
            const alpha = Math.round(ratio * MAX_ALPHA);    // 0..230
            if (alpha === 0) continue;
            const layer = createNode(vortexBg, `Layer_${i}`, 0, 0, r * 2, r * 2);
            drawCircle(layer, r, colorFromHex('#000000', alpha));
        }
        vortexBg.setSiblingIndex(0);
        vortexBg.setScale(new Vec3(0, 0, 1));
        tween(vortexBg)
            .to(0.10, { scale: new Vec3(1, 1, 1) })       // 中心扩散到全圆
            .delay(0.10)                                    // 维持 0.10s
            .to(0.20, { scale: new Vec3(0, 0, 1) })       // 从外向内收缩 → "边缘恢复"感
            .call(() => { if (vortexBg.isValid) vortexBg.destroy(); })
            .start();

        // 计算所有瓷砖到中心的距离, 用于 stagger
        const dists = alive.map((tile) => {
            const dx = tile.layoutX - centerX;
            const dy = tile.layoutY - centerY;
            return Math.sqrt(dx * dx + dy * dy);
        });
        const maxDist = Math.max(1, ...dists);

        const ARC_MAG = 0.7;    // 弧线偏移幅度 (相对距离), 0.7 给漩涡感

        alive.forEach((tile, index) => {
            const actor = this.actors.get(tile.id);
            if (!actor) return;
            const node = actor.node;
            const startX = tile.layoutX;
            const startY = tile.layoutY;
            const dist = dists[index];
            // 离中心越远 → 比例越大 → delay 越小; 越近 → delay 越大
            const proximityRatio = 1 - dist / maxDist;   // 0..1, 0=最远 1=最近
            const delay = proximityRatio * STAGGER_MAX;

            // 顺时针弧线: 法线 = (dy, -dx)/dist (P 看向 C 的右侧, 屏幕坐标 y 向上 → 顺时针漩涡)
            const midDirX = dist > 0.5 ? (startY - centerY) / dist : 0;
            const midDirY = dist > 0.5 ? -(startX - centerX) / dist : 0;
            const arcMag = dist * ARC_MAG;
            // 汇聚弧线中点 (右侧法线)
            const midX1 = (startX + centerX) / 2 + midDirX * arcMag;
            const midY1 = (startY + centerY) / 2 + midDirY * arcMag;
            // 散落弧线中点 (反向 → 仍顺时针漩涡)
            const midX3 = (centerX + startX) / 2 - midDirX * arcMag;
            const midY3 = (centerY + startY) / 2 - midDirY * arcMag;

            // 阶段 ① 旋转: 整数圈 (360 或 720), 这样到中心时角度=0 (端正)
            // 但 cocos tween angle 是相对值, 实际旋转量 = spin1 - 0 = spin1
            const spin1 = (Math.random() < 0.5 ? -1 : 1) * 360 * (1 + Math.floor(Math.random() * 2));
            // 阶段 ③ 旋转: 同样整数圈, 末态 = spin1 + spin3 然后归零
            const spin3 = (Math.random() < 0.5 ? -1 : 1) * 360 * (1 + Math.floor(Math.random() * 2));

            tween(node)
                .delay(delay)
                // ①.a 起点 → 弧线中点 (含旋转, 阶段末态 = 整圈, 视觉端正)
                .parallel(
                    tween().to(STEP1 / 2, { position: new Vec3(midX1, midY1, 0) }, { easing: easing.quadIn }),
                    tween().to(STEP1, { angle: spin1 }),
                )
                // ①.b 弧线中点 → 中心
                .to(STEP1 / 2, { position: new Vec3(centerX, centerY, 0) }, { easing: easing.quadOut })
                // ② 停留: 强制 angle=0 (#1 端正), 同时换皮
                .call(() => {
                    node.angle = 0;
                    tile.type = visuals[index].type;
                    tile.icon = visuals[index].icon;
                    tile.iconAsset = visuals[index].iconAsset;
                    tile.color = visuals[index].color;
                    actor.reloadAfterShuffle(tile);
                })
                .delay(HOLD)
                // ③.a 中心 → 散落弧线中点
                .parallel(
                    tween().to(STEP3 / 2, { position: new Vec3(midX3, midY3, 0) }, { easing: easing.quadIn }),
                    tween().to(STEP3, { angle: spin3 }),
                )
                // ③.b 弧线中点 → 原位
                .to(STEP3 / 2, { position: new Vec3(startX, startY, 0) }, { easing: easing.quadOut })
                // 旋转归零
                .call(() => { node.angle = 0; })
                .start();
        });

        // 整个棋盘 龙卷风波动: 父节点 (this.node) 小幅抖动 (左右 6px + 缩放 ±2%), 0.7s 内 6 个周期
        const boardOrigX = this.node.position.x;
        const boardOrigY = this.node.position.y;
        tween(this.node)
            .to(0.10, { position: new Vec3(boardOrigX + 6, boardOrigY - 3, 0), scale: new Vec3(1.02, 0.98, 1) })
            .to(0.10, { position: new Vec3(boardOrigX - 6, boardOrigY + 3, 0), scale: new Vec3(0.98, 1.02, 1) })
            .to(0.10, { position: new Vec3(boardOrigX + 5, boardOrigY - 2, 0), scale: new Vec3(1.02, 0.98, 1) })
            .to(0.10, { position: new Vec3(boardOrigX - 5, boardOrigY + 2, 0), scale: new Vec3(0.98, 1.02, 1) })
            .to(0.10, { position: new Vec3(boardOrigX + 3, boardOrigY - 1, 0), scale: new Vec3(1.01, 0.99, 1) })
            .to(0.10, { position: new Vec3(boardOrigX - 3, boardOrigY + 1, 0), scale: new Vec3(0.99, 1.01, 1) })
            .to(0.10, { position: new Vec3(boardOrigX, boardOrigY, 0), scale: new Vec3(1, 1, 1) })
            .start();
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
            // v1.6 落点 = 主线扇形偏移后的最终位置
            const finalX = tile.layoutX + visualOffsetX;
            const finalY = tile.layoutY + visualOffsetY;
            // #2 起点用绝对屏幕外坐标 + 随机高度抖动 → 高度参差不齐
            const startY = offscreenBaseY + Math.random() * offscreenJitterRange;
            node.setPosition(new Vec3(finalX, startY, 0));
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
                .to(fallDuration, { position: new Vec3(finalX, finalY, 0) }, { easing: easing.quadIn })
                // 2. 第 1 次向上回弹 ~15% 瓷砖高度
                .to(bounce1Up, { position: new Vec3(finalX, finalY + bounce1H, 0) }, { easing: easing.quadOut })
                .to(bounce1Down, { position: new Vec3(finalX, finalY, 0) }, { easing: easing.quadIn })
                // 3. 第 2 次向上回弹 ~5% 瓷砖高度
                .to(bounce2Up, { position: new Vec3(finalX, finalY + bounce2H, 0) }, { easing: easing.quadOut })
                .to(bounce2Down, { position: new Vec3(finalX, finalY, 0) }, { easing: easing.quadIn })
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

        // v1.5.6：bbox-based layout。
        // 先把每张 tile 归一化到 tileSize=1 的坐标系，再整体减去 bbox 中心。
        // 这样不管一行 6/7/8 个、golden 临时增加层、小猪 2x2，都能保证视觉 bbox 居中。
        const ratio = BoardManager.TILE_STEP_RATIO;
        const centerXUnit = tile.col * ratio + tile.layer * ratio / 2;
        const centerYUnit = -tile.row * ratio + tile.layer * ratio / 2;
        const px = (centerXUnit - this.layoutCenterXUnit) * this.currentTileSize;
        const py = (centerYUnit - this.layoutCenterYUnit) * this.currentTileSize + this.currentBoardOffsetY;
        return new Vec3(px, py, 0);
    }

    /**
     * v5：按实际 tile 数据计算棋盘整体 Y 偏移
     * - 棋盘垂直居中到安全区中心 (safeAreaTop + safeAreaBottom) / 2
     * - 若超出顶/底边 → 再向内挤压
     */
    private computeBoardOffsetY(tiles: { row: number; col: number; layer: number }[]): number {
        // v1.5.6：上下也按"同一边距"原则布局。
        // safeAreaTop/Bottom 是托盘底/道具顶边界；棋盘 bbox 放在内缩 margin 后的区域中心。
        if (!tiles || tiles.length === 0) return 0;
        const margin = this.getBoardMargin();
        const top = this.safeAreaTop - margin;
        const bottom = this.safeAreaBottom + margin;
        return (top + bottom) / 2;
    }

    private getBoardMargin(): number {
        const visibleW = view.getVisibleSize().width;
        const baseWidth = Math.min(GAME_CONFIG.designWidth, visibleW);
        // 当前棋盘目标宽度 88%，所以左右单边距 = 6%。上下同理。
        return baseWidth * 0.06;
    }

    /** v1.5.6：bbox-based tileSize。按实际 tile/piggy 视觉 bbox 反推尺寸。 */
    private computeTileSize(tiles: { row: number; col: number; layer: number; x?: number; y?: number }[], piggies: PiggyObstacle[]): number {
        const bounds = this.computeLayoutUnitBounds(tiles, piggies);
        this.layoutCenterXUnit = (bounds.minX + bounds.maxX) / 2;
        this.layoutCenterYUnit = (bounds.minY + bounds.maxY) / 2;

        const visibleW = view.getVisibleSize().width;
        const baseWidth = Math.min(GAME_CONFIG.designWidth, visibleW);
        const margin = this.getBoardMargin();
        const availableWidth = Math.max(1, baseWidth - margin * 2);
        const availableHeight = Math.max(1, (this.safeAreaTop - this.safeAreaBottom) - margin * 2);

        const bboxWidth = Math.max(1, bounds.maxX - bounds.minX);
        const bboxHeight = Math.max(1, bounds.maxY - bounds.minY);
        const raw = Math.min(availableWidth / bboxWidth, availableHeight / bboxHeight);

        // 不用 GAME_CONFIG.tileSizeMin 强行兜底，否则未来密集关卡会溢出。
        return Math.max(56, Math.min(GAME_CONFIG.tileSizeMax, raw));
    }

    private computeLayoutUnitBounds(tiles: { row: number; col: number; layer: number; x?: number; y?: number }[], piggies: PiggyObstacle[]): { minX: number; maxX: number; minY: number; maxY: number } {
        const ratio = BoardManager.TILE_STEP_RATIO;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        const include = (cx: number, cy: number, half: number): void => {
            minX = Math.min(minX, cx - half);
            maxX = Math.max(maxX, cx + half);
            minY = Math.min(minY, cy - half);
            maxY = Math.max(maxY, cy + half);
        };

        tiles.forEach((tile) => {
            if (typeof tile.x === 'number' && typeof tile.y === 'number') return;
            const cx = tile.col * ratio + tile.layer * ratio / 2;
            const cy = -tile.row * ratio + tile.layer * ratio / 2;
            include(cx, cy, 0.5);
        });

        piggies.forEach((piggy) => {
            const layer = piggy.coverLayer ?? 0;
            const cx = (piggy.col + 0.5) * ratio + layer * ratio / 2;
            const cy = -(piggy.row + 0.5) * ratio + layer * ratio / 2;
            include(cx, cy, 1.0);
        });

        if (minX === Infinity) return { minX: -0.5, maxX: 0.5, minY: -0.5, maxY: 0.5 };
        return { minX, maxX, minY, maxY };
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

    /**
     * v7.10：取离指定 tile 物理坐标最近的 N 张同 type tile id（按欧式距离升序）
     * 用于金色 tile 触发"消除最近 N 张"机制：
     *   以 fromTileId 的 layoutX/Y 为参考点，输出 count 张距离最小的同 type tile。
     *   排除自己 + 已消除 / 已选中的 tile。
     */
    getNearestTilesOfType(type: TileTypeId, fromTileId: TileId, count: number): TileId[] {
        const fromTile = this.findTile(fromTileId);
        if (!fromTile) return [];
        const candidates = this.tiles.filter((t) =>
            !t.removed && !t.selected
            && t.type === type
            && t.id !== fromTileId,
        );
        candidates.sort((a, b) => {
            const da = (a.layoutX - fromTile.layoutX) ** 2 + (a.layoutY - fromTile.layoutY) ** 2;
            const db = (b.layoutX - fromTile.layoutX) ** 2 + (b.layoutY - fromTile.layoutY) ** 2;
            return da - db;
        });
        return candidates.slice(0, count).map((t) => t.id);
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
            // v1.5.6：与 getTilePosition 同一套 bbox-based 公式
            const ratio = BoardManager.TILE_STEP_RATIO;
            const layer = piggy.coverLayer ?? 0;
            const centerXUnit = (piggy.col + 0.5) * ratio + layer * ratio / 2;
            const centerYUnit = -(piggy.row + 0.5) * ratio + layer * ratio / 2;
            const px = (centerXUnit - this.layoutCenterXUnit) * size;
            const py = (centerYUnit - this.layoutCenterYUnit) * size + this.currentBoardOffsetY;

            const node = createNode(this.node, `Piggy_${piggy.id}`, px, py, size * 2, size * 2);
            drawRect(node, size * 2, size * 2,
                colorFromHex('#FFA0BD', 255), colorFromHex('#FF4D7E', 255),
                4, Math.round(size * 0.18));
            createLabel(node, 'pigFace', '🐷', 0, 0, Math.round(size * 1.2),
                colorFromHex('#FFFFFF'), size * 2, size * 2);

            // v7.10：修复小猪被外圈 tile 视觉盖住（stagger 偏移导致非 quad 区的高层 tile 越界压到小猪粉框）
            //   旧方案：小猪 sibling 紧跟 layer === coverLayer 的最后一张 → 上一层 (coverLayer+1) 全部 tile 都在小猪之上，
            //          包括「外圈非 quad 区」的那些 tile，stagger 偏移后视觉上盖住小猪粉框。
            //   新方案：① 把小猪 sibling 提到 *所有 tile* 之上（确保不被任何外圈 tile 视觉压住）
            //          ② 再把「真正覆盖小猪的 4 张 cover tile」（layer === coverLayer+1 且
            //             row/col 命中中心点 / 2×2 quad 整数格）显式抬到小猪 sibling 之上
            //   语义结果：小猪正好夹在「层 coverLayer 与覆盖区 4 张 cover tile」之间。
            const myLayer = piggy.coverLayer ?? 0;
            const centerCol = piggy.col + 0.5;
            const centerRow = piggy.row + 0.5;
            // ① 小猪先到顶
            let topSibling = -1;
            this.actors.forEach((actor) => {
                const idx = actor.node.getSiblingIndex();
                if (idx > topSibling) topSibling = idx;
            });
            node.setSiblingIndex(topSibling + 1);
            // ② 把覆盖小猪的 cover tile 抬到小猪之上
            //   v7.10 兼容两种布局：
            //   - 旧（4 张完全重叠）：t.row=centerRow 且 t.col=centerCol
            //   - 新（4 张分散到 2×2 quad 4 格）：t.row ∈ [piggy.row, piggy.row+1] 且 t.col ∈ [piggy.col, piggy.col+1]
            const piggySibling = node.getSiblingIndex();
            this.actors.forEach((actor, tileId) => {
                const t = this.tiles.find((tt) => tt.id === tileId);
                if (!t) return;
                if (t.layer !== myLayer + 1) return;
                const isCenterOverlap = Math.abs(t.row - centerRow) < 0.01 && Math.abs(t.col - centerCol) < 0.01;
                const isInQuad = t.row >= piggy.row && t.row <= piggy.row + 1
                    && t.col >= piggy.col && t.col <= piggy.col + 1;
                if (!isCenterOverlap && !isInQuad) return;
                actor.node.setSiblingIndex(piggySibling + 1);
            });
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
     * v1.5.3 检查每只小猪：当其上一层（coverLayer+1）覆盖 piggy 2×2 区域的
     *  tile 全部消除后，移除小猪
     * v7.10：判定从「中心点重合 (row+0.5, col+0.5)」改为「2×2 区域内任意整数格 (row..row+1, col..col+1)」，
     *        以兼容新版 4 张分散到 4 个格子的小猪覆盖布局。
     */
    private checkAndRemovePiggies(): void {
        if (this.piggies.length === 0) return;
        const remaining: PiggyObstacle[] = [];
        this.piggies.forEach((piggy) => {
            const layer = piggy.coverLayer ?? 0;
            const centerRow = piggy.row + 0.5;
            const centerCol = piggy.col + 0.5;
            // v7.10：兼容两种 cover 布局
            //   - 旧布局：4 张完全重叠在中心 (row+0.5, col+0.5)
            //   - 新布局：4 张分散到 quad 4 格 (row, col), (row, col+1), (row+1, col), (row+1, col+1)
            const stillCovered = this.tiles.some((t) => {
                if (t.removed || t.layer <= layer) return false;
                if (Math.abs(t.row - centerRow) < 0.01 && Math.abs(t.col - centerCol) < 0.01) return true;
                if (t.row >= piggy.row && t.row <= piggy.row + 1
                    && t.col >= piggy.col && t.col <= piggy.col + 1) return true;
                return false;
            });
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
