import { _decorator, Component, Node, Vec3 } from 'cc';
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

    setup(level: LevelModel, tileTypes: TileTypeConfig[], onPick: (tile: TileRuntimeModel) => void): void {
        this.onPick = onPick;
        this.currentLevelRows = level.rows ?? GAME_CONFIG.boardRows;
        this.currentLevelCols = level.cols ?? GAME_CONFIG.boardCols;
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
    }

    shuffleRemaining(): void {
        const alive = this.tiles.filter((tile) => !tile.removed && !tile.selected);
        const visuals = alive.map((tile) => ({ type: tile.type, icon: tile.icon, iconAsset: tile.iconAsset, color: tile.color }));
        for (let i = visuals.length - 1; i > 0; i -= 1) {
            const j = (i * 7 + alive.length * 3) % (i + 1);
            [visuals[i], visuals[j]] = [visuals[j], visuals[i]];
        }
        alive.forEach((tile, index) => {
            tile.type = visuals[index].type;
            tile.icon = visuals[index].icon;
            tile.iconAsset = visuals[index].iconAsset;
            tile.color = visuals[index].color;
        });
        this.refreshActors();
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
        // 按 layer 降序添加：低层先添加（siblingIndex 小，渲染在下面），高层后添加（siblingIndex 大，渲染在上面且触摸优先）
        const sorted = [...this.tiles].sort((a, b) => a.layer - b.layer);
        sorted.forEach((tile) => {
            const node = new Node(`Tile_${tile.id}`);
            node.layer = this.node.layer;
            this.node.addChild(node);
            node.setPosition(new Vec3(tile.layoutX, tile.layoutY, 0));
            const actor = node.addComponent(TileActor);
            actor.setup(tile, (t) => { if (this.onPick) this.onPick(t); });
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
        const halfW = GAME_CONFIG.tileWidth / 2;
        const halfH = GAME_CONFIG.tileHeight / 2;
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
        // 优先使用关卡 JSON 提供的绝对坐标（v2 半格摆放）
        if (typeof tile.x === 'number' && typeof tile.y === 'number') {
            return new Vec3(
                tile.x + tile.layer * GAME_CONFIG.layerOffsetX,
                tile.y + tile.layer * GAME_CONFIG.layerOffsetY,
                0,
            );
        }

        // 兼容旧 level-001 的硬编码手摆坐标
        const legacyMap: Record<string, { x: number; y: number }> = {
            L001_T001: { x: -320, y: 330 }, L001_T002: { x: -250, y: 395 }, L001_T003: { x: -195, y: 305 },
            L001_T004: { x: -410, y: 235 }, L001_T005: { x: -325, y: 210 }, L001_T006: { x: -245, y: 150 },
            L001_T007: { x: -200, y: 430 }, L001_T008: { x: -145, y: 335 }, L001_T009: { x: -120, y: 225 },
            L001_T010: { x: 190, y: 385 }, L001_T011: { x: 285, y: 335 }, L001_T012: { x: 220, y: 205 },
            L001_T013: { x: 370, y: 225 }, L001_T014: { x: 430, y: 135 }, L001_T015: { x: 305, y: 100 },
            L001_T016: { x: -135, y: -70 }, L001_T017: { x: 0, y: -55 }, L001_T018: { x: 135, y: -70 },
            L001_T019: { x: -365, y: -345 }, L001_T020: { x: -215, y: -275 }, L001_T021: { x: -120, y: -450 },
            L001_T022: { x: 210, y: -345 }, L001_T023: { x: 340, y: -275 }, L001_T024: { x: 285, y: -450 },
        };
        const legacy = legacyMap[tile.id];
        if (legacy) {
            return new Vec3(
                legacy.x + tile.layer * GAME_CONFIG.layerOffsetX,
                legacy.y + tile.layer * GAME_CONFIG.layerOffsetY,
                0,
            );
        }

        // v2 兜底：按 row/col 网格自动排布。以棋盘中心为原点。
        const colCount = Math.max(1, this.currentLevelCols);
        const rowCount = Math.max(1, this.currentLevelRows);
        const stepX = GAME_CONFIG.tileGapX;
        const stepY = GAME_CONFIG.tileGapY;
        const offsetX = -(colCount - 1) * stepX / 2;
        const offsetY = (rowCount - 1) * stepY / 2;
        const px = offsetX + tile.col * stepX + tile.layer * GAME_CONFIG.layerOffsetX;
        const py = offsetY - tile.row * stepY + tile.layer * GAME_CONFIG.layerOffsetY;
        return new Vec3(px, py, 0);
    }
}
