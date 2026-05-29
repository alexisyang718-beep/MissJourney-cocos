import { _decorator, Component, Node, tween, Vec3, view } from 'cc';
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
    /** v1.6：插入引发了已有瓷砖的位置交换 (新葡萄塞到第 1 个葡萄旁边, 把后面的瓷砖往后挤) */
    rearranged: boolean;
    /** v1.6：本次插入后、消除前的槽内瓷砖总数 (1..capacity) — 给抖动等级用 */
    countBeforeMatch: number;
}

/** v1.6 抖动等级 */
export type ShakeLevel = 'small' | 'medium' | 'large';

@ccclass('SlotManager')
export class SlotManager extends Component {
    private tiles: TileRuntimeModel[] = [];
    private lastUnmatchedId: TileId | null = null;
    /** v1.5.3：本关收集槽容量（由 LevelFlowController 注入） */
    private capacity: number = GAME_CONFIG.slotCapacity;
    /** v1.5.3：锁死最右 N 个槽位（不可放牌） */
    private lockedRight = 0;
    /** v1.6: 已挂载到节点上的 SlotItem (key=tileId), 增量更新用 */
    private itemNodes: Map<TileId, Node> = new Map();

    configureForLevel(capacity: number, lockedRight = 0): void {
        this.capacity = Math.max(3, Math.min(10, capacity || GAME_CONFIG.slotCapacity));
        this.lockedRight = Math.max(0, Math.min(this.capacity - 3, lockedRight));
        // 容量变化必须重建静态背景
        this.node.removeAllChildren();
        this.itemNodes.clear();
        this.staticBuilt = false;
        this.render();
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
        this.itemNodes.clear();
        this.node.removeAllChildren();
        this.staticBuilt = false;
        this.render();
    }

    addTile(tile: TileRuntimeModel): SlotAddResult {
        const item = { ...tile };

        // 同类聚拢：找到最后一个同类牌的位置，插入其后
        // v1.6: 记录是否触发了重排 (插入位置不是末尾 → 后面的瓷砖会被挤后)
        const lastSameIndex = this.findLastIndexOfType(item.type);
        const isAppendToEnd = lastSameIndex < 0 || lastSameIndex === this.tiles.length - 1;
        if (lastSameIndex >= 0) {
            this.tiles.splice(lastSameIndex + 1, 0, item);
        } else {
            this.tiles.push(item);
        }
        this.lastUnmatchedId = item.id;

        const countBeforeMatch = this.tiles.length;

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
            rearranged: !isAppendToEnd,
            countBeforeMatch,
        };
    }

    /** v1.5.3：黑乌鸦 / 程序化将一张 tile 直接加入槽 */
    pushTilePreloaded(tile: TileRuntimeModel): SlotAddResult {
        return this.addTile(tile);
    }

    private computeLayout(): { cellSize: number; step: number; startX: number; slotWidth: number } {
        const cap = this.capacity;
        // v1.5.6：托盘宽度自适应屏幕（屏宽 × 92%），上限 1080 设计宽
        // 旧版写死 980 在窄屏会出血，宽屏会浪费
        const visibleW = view.getVisibleSize().width;
        const baseWidth = Math.min(GAME_CONFIG.designWidth, visibleW);
        const slotWidth = baseWidth * 0.88;
        // N 个格子均匀分布，左右边距 = 格子间距
        const minGap = 8;
        const cellSize = Math.min(98, Math.floor((slotWidth - (cap + 1) * minGap) / cap));
        const gap = (slotWidth - cap * cellSize) / (cap + 1);
        const step = cellSize + gap;
        // 第 1 格中心 = -slotWidth/2 + gap + cellSize/2
        const startX = -slotWidth / 2 + gap + cellSize / 2;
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

    /**
     * v1.5.2：给定 slot 索引返回该格子的世界坐标（公开版，给飞入动画用）。
     * 槽内已有 N 张 → 下一张飞入位置 index = N。
     */
    getSlotWorldPosition(index: number): Vec3 {
        return this.computeSlotWorldPos(index);
    }

    /**
     * v1.6: 整条 hub 槽抖动 (放大→缩小→恢复, 1s 完成)
     * v1.5.5：幅度大幅收敛（旧版最大 +15%/-10% 会让 980 宽槽在窄屏出屏）
     * - small : ±2%
     * - medium: ±3%
     * - large : ±5%
     */
    public playShake(level: ShakeLevel): void {
        const params: Record<ShakeLevel, { up: number; down: number }> = {
            small:  { up: 0.02, down: 0.02 },
            medium: { up: 0.03, down: 0.02 },
            large:  { up: 0.05, down: 0.03 },
        };
        const { up, down } = params[level];
        const target = this.node;
        target.setScale(new Vec3(1, 1, 1));
        tween(target)
            .to(0.18, { scale: new Vec3(1 + up, 1 + up, 1) })
            .to(0.40, { scale: new Vec3(1 - down, 1 - down, 1) })
            .to(0.22, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    // -------- 内部渲染 --------
    /** v1.6: 静态背景节点 (slot 长条+holders) 是否已构建 */
    private staticBuilt = false;

    /** 第一次 render: 构建静态背景 + holders (锁格也在这里画) */
    private buildStatic(): void {
        if (this.staticBuilt) return;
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
        this.staticBuilt = true;
    }

    /**
     * v1.6 增量渲染:
     * - 静态背景只画一次
     * - 已有节点 → 移到新位置 (tween 滑动)
     * - 新加的节点 → 入场缩放
     * - 不在 this.tiles 里的旧节点 → 销毁 (例如被 match 消除/undo 拿走)
     */
    private render(): void {
        this.buildStatic();

        const { cellSize, step, startX } = this.computeLayout();

        // 1. 找出旧节点中已不在 tiles 数组里的 → 销毁 (match 消除或 undo)
        const currentIds = new Set(this.tiles.map((t) => t.id));
        for (const [id, node] of this.itemNodes) {
            if (!currentIds.has(id)) {
                if (node.isValid) {
                    tween(node)
                        .to(0.18, { scale: new Vec3(0.2, 0.2, 1) })
                        .call(() => { if (node.isValid) node.destroy(); })
                        .start();
                }
                this.itemNodes.delete(id);
            }
        }

        // 2. 遍历 tiles 数组, 对每个 tile 创建/复用节点并定位
        this.tiles.forEach((tile, index) => {
            const targetX = startX + index * step;
            let node = this.itemNodes.get(tile.id);
            if (!node) {
                // 新建节点 (新加的瓷砖)
                node = new Node(`SlotItem_${tile.id}`);
                node.layer = this.node.layer;
                this.node.addChild(node);
                node.addComponent(SlotItemView).setup(tile, cellSize);
                node.setPosition(new Vec3(targetX, 0, 0));
                this.itemNodes.set(tile.id, node);
                // 入场动画
                node.setScale(new Vec3(0.2, 0.2, 1));
                tween(node)
                    .to(0.14, { scale: new Vec3(1.08, 1.08, 1) })
                    .to(0.08, { scale: new Vec3(1, 1, 1) })
                    .start();
            } else {
                // 已有节点: 检查是否需要移动 (排序导致位置变化)
                const curX = node.position.x;
                if (Math.abs(curX - targetX) > 0.5) {
                    // v1.6: 明确的"交换"动画 — 滑动到新位置
                    tween(node)
                        .to(0.22, { position: new Vec3(targetX, 0, 0) })
                        .start();
                }
            }
        });
    }
}
