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
    private level: LevelModel | null = null;
    private tiles: TileRuntimeModel[] = [];
    private actors = new Map<TileId, TileActor>();
    private readonly coverSystem = new CoverSystem();
    private onPick: ((tile: TileRuntimeModel) => void) | null = null;

    setup(level: LevelModel, tileTypes: TileTypeConfig[], onPick: (tile: TileRuntimeModel) => void): void {
        this.level = level;
        this.onPick = onPick;
        this.node.removeAllChildren();
        this.actors.clear();
        const typeMap = new Map<TileTypeId, TileTypeConfig>();
        tileTypes.forEach((type) => typeMap.set(type.id, type));
        this.tiles = level.tiles.map((tile) => {
            const type = typeMap.get(tile.type);
            return {
                ...tile,
                icon: type?.icon ?? tile.type.slice(0, 2).toUpperCase(),
                color: type?.color ?? '#607D8B',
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
        this.refreshActors();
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
        const visuals = alive.map((tile) => ({ type: tile.type, icon: tile.icon, color: tile.color }));
        for (let i = visuals.length - 1; i > 0; i -= 1) {
            const j = (i * 7 + alive.length * 3) % (i + 1);
            [visuals[i], visuals[j]] = [visuals[j], visuals[i]];
        }
        alive.forEach((tile, index) => {
            tile.type = visuals[index].type;
            tile.icon = visuals[index].icon;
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

    findTile(tileId: TileId): TileRuntimeModel | null {
        return this.tiles.find((tile) => tile.id === tileId) ?? null;
    }

    private refreshCover(): void {
        this.coverSystem.refreshClickable(this.tiles);
    }

    private renderTiles(): void {
        const level = this.level;
        if (!level) return;
        const sorted = [...this.tiles].sort((a, b) => a.layer - b.layer);
        sorted.forEach((tile) => {
            const node = new Node(`Tile_${tile.id}`);
            node.layer = this.node.layer;
            this.node.addChild(node);
            node.setPosition(this.getTilePosition(tile, level));
            const actor = node.addComponent(TileActor);
            actor.setup(tile, (pickedTile) => this.onPick?.(pickedTile));
            this.actors.set(tile.id, actor);
        });
    }

    private refreshActors(): void {
        this.tiles.forEach((tile) => {
            const actor = this.actors.get(tile.id);
            if (!actor) return;
            actor.setClickable(tile.clickable);
            actor.refreshView();
        });
    }

    private getTilePosition(tile: TileRuntimeModel, level: LevelModel): Vec3 {
        const width = (level.cols - 1) * GAME_CONFIG.tileGapX;
        const height = (level.rows - 1) * GAME_CONFIG.tileGapY;
        const x = tile.col * GAME_CONFIG.tileGapX - width / 2 + tile.layer * GAME_CONFIG.layerOffsetX;
        const y = height / 2 - tile.row * GAME_CONFIG.tileGapY + tile.layer * GAME_CONFIG.layerOffsetY;
        return new Vec3(x, y, 0);
    }
}
