import { _decorator, Component, Node, tween, Vec3 } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileId, TileTypeId } from '../../core/Types';
import { TileRuntimeModel } from '../../data/models/TileModel';
import { colorFromHex, createNode, drawRect, ensureTransform } from '../../ui/common/UiFactory';
import { SlotItemView } from './SlotItemView';

const { ccclass } = _decorator;

export interface SlotAddResult {
    matched: boolean;
    matchedTileIds: TileId[];
    /** v1.5：匹配触发瞬间，3 张被消除 tile 在槽内的世界坐标（给特效用） */
    matchedSlotPositions: Vec3[];
    full: boolean;
    /** v1.6：插入引发了已有瓷砖的位置交换 (例如新葡萄塞进第 1 个葡萄旁边, 把后面的瓷砖往后挤) */
    rearranged: boolean;
    /** v1.6：本次插入后、消除前的槽内瓷砖总数 (1..slotCapacity) — 给抖动等级用 */
    countBeforeMatch: number;
}

/** v1.6 抖动等级 */
export type ShakeLevel = 'small' | 'medium' | 'large';

@ccclass('SlotManager')
export class SlotManager extends Component {
    private tiles: TileRuntimeModel[] = [];
    private lastUnmatchedId: TileId | null = null;
    /** v1.6: 已挂载到节点上的 SlotItem (key=tileId), 增量更新用 */
    private itemNodes: Map<TileId, Node> = new Map();
    /** v1.6: 静态背景节点 (shelf+holders), 只构建一次 */
    private staticBuilt = false;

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
            // v1.5：匹配触发瞬间，记下这 3 张 tile 在槽内的世界坐标（给特效用）
            matchedSlotPositions = matchedTileIds.map((id) => {
                const idx = this.tiles.findIndex((t) => t.id === id);
                return this.computeSlotWorldPos(idx);
            });
            this.tiles = this.tiles.filter((slotTile) => !matchedTileIds.includes(slotTile.id));
            this.lastUnmatchedId = null;
        }

        // v1.6: 增量 render — 新进的瓷砖用入场动画, 已存在瓷砖用滑动动画到新位置
        this.renderIncremental(item.id);

        return {
            matched: matchedTileIds.length === GAME_CONFIG.matchCount,
            matchedTileIds,
            matchedSlotPositions,
            full: this.tiles.length >= GAME_CONFIG.slotCapacity,
            rearranged: !isAppendToEnd,
            countBeforeMatch,
        };
    }

    /** v1.5：算指定槽位索引的世界坐标（每格间距 126px，与 render() 保持一致） */
    private computeSlotWorldPos(slotIndex: number): Vec3 {
        const startX = -((GAME_CONFIG.slotCapacity - 1) * 126) / 2;
        const localX = startX + slotIndex * 126;
        // 转世界坐标
        const worldPos = this.node.getWorldPosition().clone();
        worldPos.x += localX;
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
        // v1.6: 增量重排 (没有新进瓷砖)
        this.renderIncremental(null);
        return tile;
    }

    getTileIds(): TileId[] {
        return this.tiles.map((tile) => tile.id);
    }

    getCurrentTypes(): TileTypeId[] {
        return this.tiles.map((tile) => tile.type);
    }

    getCount(): number {
        return this.tiles.length;
    }

    /**
     * v1.5.2：给定 slot 索引返回该格子的世界坐标（公开版，给飞入动画用）。
     * 槽内已有 N 张 → 下一张飞入位置 index = N。
     * 复用内部 computeSlotWorldPos 算法，与 render() 槽位间距 126px 一致。
     */
    getSlotWorldPosition(index: number): Vec3 {
        return this.computeSlotWorldPos(index);
    }

    /**
     * v1.6: 整条 hub 槽抖动 (放大→缩小→恢复, 1s 完成)
     * - small : 放大 5%, 缩小 5%
     * - medium: 放大 10%, 缩小 5%
     * - large : 放大 15%, 缩小 10%
     */
    public playShake(level: ShakeLevel): void {
        const params: Record<ShakeLevel, { up: number; down: number }> = {
            small:  { up: 0.05, down: 0.05 },
            medium: { up: 0.10, down: 0.05 },
            large:  { up: 0.15, down: 0.10 },
        };
        const { up, down } = params[level];
        // 1s 内: 放大 0.25s + 缩小 0.50s + 恢复 0.25s
        const target = this.node;
        target.setScale(new Vec3(1, 1, 1));
        tween(target)
            .to(0.25, { scale: new Vec3(1 + up, 1 + up, 1) })
            .to(0.50, { scale: new Vec3(1 - down, 1 - down, 1) })
            .to(0.25, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    // -------- 内部渲染 --------

    /** 第一次 render: 构建静态背景 + holders */
    private buildStatic(): void {
        if (this.staticBuilt) return;
        ensureTransform(this.node, 980, 134);
        // 原版 slot bar
        drawRect(this.node, 980, 134, colorFromHex('#2A3F5C', 240), colorFromHex('#1A2A40', 255), 4, 24);
        // 顶部高光条
        const topHi = createNode(this.node, 'TopHighlight', 0, 50, 940, 14);
        drawRect(topHi, 940, 14, colorFromHex('#FFFFFF', 50), undefined, 0, 7);
        // 底部内阴影
        const botShadow = createNode(this.node, 'BotShadow', 0, -56, 940, 8);
        drawRect(botShadow, 940, 8, colorFromHex('#000000', 90), undefined, 0, 4);

        const startX = -((GAME_CONFIG.slotCapacity - 1) * 126) / 2;
        for (let i = 0; i < GAME_CONFIG.slotCapacity; i += 1) {
            const holder = createNode(this.node, `SlotHolder_${i}`, startX + i * 126, 0, 100, 100);
            drawRect(holder, 100, 100, colorFromHex('#1F3048', 200), colorFromHex('#506C92', 180), 2, 16);
        }
        this.staticBuilt = true;
    }

    /**
     * v1.6 增量渲染:
     * - 静态背景只画一次
     * - 已有节点 → 移到新位置 (tween 滑动)
     * - 新加的节点 → 入场缩放
     * - 不在 this.tiles 里的旧节点 → 销毁 (例如被 match 消除/undo 拿走)
     *
     * @param newlyAddedId 本次刚加入 tiles 数组的 tile id (非 null 时给新瓷砖弹放入场动画)
     */
    private renderIncremental(newlyAddedId: TileId | null): void {
        this.buildStatic();

        const startX = -((GAME_CONFIG.slotCapacity - 1) * 126) / 2;

        // 1. 找出旧节点中已不在 tiles 数组里的 → 销毁 (match 消除或 undo)
        const currentIds = new Set(this.tiles.map((t) => t.id));
        for (const [id, node] of this.itemNodes) {
            if (!currentIds.has(id)) {
                if (node.isValid) {
                    // 用淡出+缩小动画消失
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
            const targetX = startX + index * 126;
            let node = this.itemNodes.get(tile.id);
            if (!node) {
                // 新建节点 (新加的瓷砖)
                node = new Node(`SlotItem_${tile.id}`);
                node.layer = this.node.layer;
                this.node.addChild(node);
                node.addComponent(SlotItemView).setup(tile);
                node.setPosition(new Vec3(targetX, 0, 0));
                this.itemNodes.set(tile.id, node);
                // 入场动画 (与之前 render 一致)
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

    /** 兼容旧调用 (整体重建): 仅保留作为 fallback */
    private render(): void {
        this.renderIncremental(null);
    }
}
