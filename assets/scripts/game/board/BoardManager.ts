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

    setup(level: LevelModel, tileTypes: TileTypeConfig[], onPick: (tile: TileRuntimeModel) => void): void {
        this.onPick = onPick;
        this.node.removeAllChildren();
        this.actors.clear();
        const typeMap = new Map<TileTypeId, TileTypeConfig>();
        tileTypes.forEach((type) => typeMap.set(type.id, type));
        this.tiles = level.tiles.map((tile) => {
            const type = typeMap.get(tile.type);
            const position = this.getTilePosition(tile);
            return {
                ...tile,
                icon: type?.icon ?? tile.type.slice(0, 2).toUpperCase(),
                iconAsset: type?.iconAsset,
                color: type?.color ?? '#607D8B',
                layoutX: position.x,
                layoutY: position.y,
                clickable: true,
                selected: false,
                removed: false,
            };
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
        // 坐标按 1080x1920 设计区 (origin = 屏幕中心),
        // 历史: 旧版 demo 按 720x1280, 这里全部 ×1.5 后对齐到当前设计区
        const map: Record<string, { x: number; y: number }> = {
            L001_T001: { x: -480, y: 495 }, L001_T002: { x: -375, y: 593 }, L001_T003: { x: -293, y: 458 },
            L001_T004: { x: -615, y: 353 }, L001_T005: { x: -488, y: 315 }, L001_T006: { x: -368, y: 225 },
            L001_T007: { x: -300, y: 645 }, L001_T008: { x: -218, y: 503 }, L001_T009: { x: -180, y: 338 },
            L001_T010: { x: 285, y: 578 }, L001_T011: { x: 428, y: 503 }, L001_T012: { x: 330, y: 308 },
            L001_T013: { x: 555, y: 338 }, L001_T014: { x: 645, y: 203 }, L001_T015: { x: 458, y: 150 },
            L001_T016: { x: -203, y: -105 }, L001_T017: { x: 0, y: -83 }, L001_T018: { x: 203, y: -105 },
            L001_T019: { x: -548, y: -518 }, L001_T020: { x: -323, y: -413 }, L001_T021: { x: -180, y: -675 },
            L001_T022: { x: 315, y: -518 }, L001_T023: { x: 510, y: -413 }, L001_T024: { x: 428, y: -675 },
        };
        const pos = map[tile.id] ?? { x: 0, y: 0 };
        return new Vec3(pos.x + tile.layer * GAME_CONFIG.layerOffsetX, pos.y + tile.layer * GAME_CONFIG.layerOffsetY, 0);
    }
}
