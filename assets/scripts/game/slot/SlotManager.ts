import { _decorator, Component, Node, tween, Vec3 } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileId, TileTypeId } from '../../core/Types';
import { TileRuntimeModel } from '../../data/models/TileModel';
import { colorFromHex, createLabel, createNode, drawRect } from '../../ui/common/UiFactory';
import { SlotItemView } from './SlotItemView';

const { ccclass } = _decorator;

export interface SlotAddResult {
    matched: boolean;
    matchedTileIds: TileId[];
    /** v1.5：匹配触发瞬间，3 张被消除 tile 在槽内的世界坐标（给特效用） */
    matchedSlotPositions: Vec3[];
    full: boolean;
}

@ccclass('SlotManager')
export class SlotManager extends Component {
    private tiles: TileRuntimeModel[] = [];
    private lastUnmatchedId: TileId | null = null;
    /** v1.5.3：本关收集槽容量（由 LevelFlowController 注入） */
    private capacity: number = GAME_CONFIG.slotCapacity;
    /** v1.5.3：锁死最右 N 个槽位（不可放牌） */
    private lockedRight = 0;

    configureForLevel(capacity: number, lockedRight = 0): void {
        this.capacity = Math.max(3, Math.min(10, capacity || GAME_CONFIG.slotCapacity));
        this.lockedRight = Math.max(0, Math.min(this.capacity - 3, lockedRight));
    }

    getCapacity(): number {
        return this.capacity;
    }

    getEffectiveCapacity(): number {
        return Math.max(0, this.capacity - this.lockedRight);
    }

    reset(): void {
        this.tiles = [];
        this.lastUnmatchedId = null;
        this.render();
    }

    addTile(tile: TileRuntimeModel): SlotAddResult {
        const item = { ...tile };

        const lastSameIndex = this.findLastIndexOfType(item.type);
        if (lastSameIndex >= 0) {
            this.tiles.splice(lastSameIndex + 1, 0, item);
        } else {
            this.tiles.push(item);
        }
        this.lastUnmatchedId = item.id;

        const sameTypeTiles = this.tiles.filter((slotTile) => slotTile.type === item.type);
        let matchedTileIds: TileId[] = [];
        let matchedSlotPositions: Vec3[] = [];
        if (sameTypeTiles.length >= GAME_CONFIG.matchCount) {
            matchedTileIds = sameTypeTiles.slice(0, GAME_CONFIG.matchCount).map((slotTile) => slotTile.id);
            matchedSlotPositions = matchedTileIds.map((id) => {
                const idx = this.tiles.findIndex((t) => t.id === id);
                return this.computeSlotWorldPos(idx);
            });
            this.tiles = this.tiles.filter((slotTile) => !matchedTileIds.includes(slotTile.id));
            this.lastUnmatchedId = null;
        }

        this.render();
        return {
            matched: matchedTileIds.length === GAME_CONFIG.matchCount,
            matchedTileIds,
            matchedSlotPositions,
            full: this.tiles.length >= this.getEffectiveCapacity(),
        };
    }

    /** v1.5.3：黑乌鸦 / 程序化将一张 tile 直接加入槽 */
    pushTilePreloaded(tile: TileRuntimeModel): SlotAddResult {
        return this.addTile(tile);
    }

    private computeLayout(): { cellSize: number; step: number; startX: number; slotWidth: number } {
        const cap = this.capacity;
        const slotWidth = 980;
        const cellSize = Math.min(98, Math.floor((slotWidth - (cap - 1) * 8) / cap));
        const step = cellSize + 8;
        const startX = -((cap - 1) * step) / 2;
        return { cellSize, step, startX, slotWidth };
    }

    private computeSlotWorldPos(slotIndex: number): Vec3 {
        const { startX, step } = this.computeLayout();
        const worldPos = this.node.getWorldPosition().clone();
        worldPos.x += startX + slotIndex * step;
        return worldPos;
    }

    private findLastIndexOfType(type: TileTypeId): number {
        for (let i = this.tiles.length - 1; i >= 0; i -= 1) {
            if (this.tiles[i].type === type) return i;
        }
        return -1;
    }

    undoLast(): TileRuntimeModel | null {
        if (!this.lastUnmatchedId) return null;
        const index = this.tiles.findIndex((tile) => tile.id === this.lastUnmatchedId);
        if (index < 0) return null;
        const [tile] = this.tiles.splice(index, 1);
        this.lastUnmatchedId = null;
        this.render();
        return tile;
    }

    getTileIds(): TileId[] {
        return this.tiles.map((tile) => tile.id);
    }

    getCurrentTypes(): TileTypeId[] {
        return this.tiles.map((tile) => tile.type);
    }

    removeTilesByPredicate(predicate: (tile: TileRuntimeModel) => boolean): TileRuntimeModel[] {
        const removed: TileRuntimeModel[] = [];
        this.tiles = this.tiles.filter((tile) => {
            if (predicate(tile)) {
                removed.push(tile);
                return false;
            }
            return true;
        });
        if (removed.length > 0) {
            if (this.lastUnmatchedId && removed.some((tile) => tile.id === this.lastUnmatchedId)) {
                this.lastUnmatchedId = null;
            }
            this.render();
        }
        return removed;
    }

    getNeighborTypeOfTile(tileId: TileId): TileTypeId | null {
        const idx = this.tiles.findIndex((tile) => tile.id === tileId);
        if (idx < 0) return null;
        const right = this.tiles[idx + 1];
        if (right) return right.type;
        const left = this.tiles[idx - 1];
        return left ? left.type : null;
    }

    getCount(): number {
        return this.tiles.length;
    }

    getSlotWorldPosition(index: number): Vec3 {
        return this.computeSlotWorldPos(index);
    }

    private render(): void {
        this.node.removeAllChildren();
        const { cellSize, step, startX, slotWidth } = this.computeLayout();
        drawRect(this.node, slotWidth, 134, colorFromHex('#123B72', 235), colorFromHex('#FFFFFF', 210), 4, 24);

        for (let i = 0; i < this.capacity; i += 1) {
            const isLocked = i >= this.capacity - this.lockedRight;
            const holder = createNode(this.node, `SlotHolder_${i}`, startX + i * step, 0, cellSize, cellSize);
            if (isLocked) {
                drawRect(holder, cellSize, cellSize, colorFromHex('#000000', 140), colorFromHex('#FFB3B3', 220), 3, 17);
                createLabel(holder, 'lock', '🔒', 0, 0, Math.floor(cellSize * 0.5), colorFromHex('#FFFFFF'), cellSize, cellSize);
            } else {
                drawRect(holder, cellSize, cellSize, colorFromHex('#FFFFFF', 55), colorFromHex('#CFE2FF', 150), 2, 17);
            }
        }

        this.tiles.forEach((tile, index) => {
            const node = new Node(`SlotItem_${tile.id}`);
            node.layer = this.node.layer;
            this.node.addChild(node);
            node.setPosition(new Vec3(startX + index * step, 0, 0));
            node.setScale(new Vec3(0.2, 0.2, 1));
            node.addComponent(SlotItemView).setup(tile, cellSize);
            tween(node).to(0.14, { scale: new Vec3(1.08, 1.08, 1) }).to(0.08, { scale: new Vec3(1, 1, 1) }).start();
        });
    }
}
