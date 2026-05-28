import { _decorator, Component, Node, tween, UITransform, Vec3 } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileId, TileTypeId } from '../../core/Types';
import { TileRuntimeModel } from '../../data/models/TileModel';
import { colorFromHex, createNode, drawRect, ensureTransform } from '../../ui/common/UiFactory';
import { SlotItemView } from './SlotItemView';

const { ccclass } = _decorator;

export interface SlotAddResult {
    matched: boolean;
    matchedTileIds: TileId[];
    full: boolean;
}

@ccclass('SlotManager')
export class SlotManager extends Component {
    private tiles: TileRuntimeModel[] = [];
    private lastUnmatchedId: TileId | null = null;

    reset(): void {
        this.tiles = [];
        this.lastUnmatchedId = null;
        this.render();
    }

    addTile(tile: TileRuntimeModel): SlotAddResult {
        const item = { ...tile };

        // 同类聚拢：找到最后一个同类牌的位置，插入其后
        const lastSameIndex = this.findLastIndexOfType(item.type);
        if (lastSameIndex >= 0) {
            this.tiles.splice(lastSameIndex + 1, 0, item);
        } else {
            this.tiles.push(item);
        }
        this.lastUnmatchedId = item.id;

        const sameTypeTiles = this.tiles.filter((slotTile) => slotTile.type === item.type);
        let matchedTileIds: TileId[] = [];
        if (sameTypeTiles.length >= GAME_CONFIG.matchCount) {
            matchedTileIds = sameTypeTiles.slice(0, GAME_CONFIG.matchCount).map((slotTile) => slotTile.id);
            this.tiles = this.tiles.filter((slotTile) => !matchedTileIds.includes(slotTile.id));
            this.lastUnmatchedId = null;
        }

        this.render();
        return {
            matched: matchedTileIds.length === GAME_CONFIG.matchCount,
            matchedTileIds,
            full: this.tiles.length >= GAME_CONFIG.slotCapacity,
        };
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

    getCount(): number {
        return this.tiles.length;
    }

    /**
     * 给定 slot index 返回该格子的世界坐标 (供卡牌飞入动画用)
     * 注: 槽内 tile 数量 N → 下一张飞入位置 index = N
     */
    getSlotWorldPosition(index: number): Vec3 {
        const startX = -((GAME_CONFIG.slotCapacity - 1) * 126) / 2;
        const localX = startX + index * 126;
        const local = new Vec3(localX, 0, 0);
        const world = new Vec3();
        this.node.getComponent(UITransform); // ensure transform exists
        Vec3.transformMat4(world, local, this.node.getWorldMatrix());
        return world;
    }

    private render(): void {
        this.node.removeAllChildren();
        ensureTransform(this.node, 980, 134);
        // 原版 slot bar (参考截图 IMG_4553): 深蓝灰长条 + 顶部高光 + 底部内阴影 + 8 个内陷格子
        drawRect(this.node, 980, 134, colorFromHex('#2A3F5C', 240), colorFromHex('#1A2A40', 255), 4, 24);
        // 顶部高光条 (内嵌立体感)
        const topHi = createNode(this.node, 'TopHighlight', 0, 50, 940, 14);
        drawRect(topHi, 940, 14, colorFromHex('#FFFFFF', 50), undefined, 0, 7);
        // 底部内阴影
        const botShadow = createNode(this.node, 'BotShadow', 0, -56, 940, 8);
        drawRect(botShadow, 940, 8, colorFromHex('#000000', 90), undefined, 0, 4);

        const startX = -((GAME_CONFIG.slotCapacity - 1) * 126) / 2;
        for (let i = 0; i < GAME_CONFIG.slotCapacity; i += 1) {
            // 内陷格子: 更深的底 + 浅边
            const holder = createNode(this.node, `SlotHolder_${i}`, startX + i * 126, 0, 100, 100);
            drawRect(holder, 100, 100, colorFromHex('#1F3048', 200), colorFromHex('#506C92', 180), 2, 16);
        }
        this.tiles.forEach((tile, index) => {
            const node = new Node(`SlotItem_${tile.id}`);
            node.layer = this.node.layer;
            this.node.addChild(node);
            node.setPosition(new Vec3(startX + index * 126, 0, 0));
            node.setScale(new Vec3(0.2, 0.2, 1));
            node.addComponent(SlotItemView).setup(tile);
            tween(node).to(0.14, { scale: new Vec3(1.08, 1.08, 1) }).to(0.08, { scale: new Vec3(1, 1, 1) }).start();
        });
    }
}
