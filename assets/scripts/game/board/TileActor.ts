import { _decorator, Component, Graphics, Label, Node, Sprite, tween, Vec3 } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { TileRuntimeModel } from '../../data/models/TileModel';
import { colorFromHex, createLabel, createNode, drawRect, ensureTransform, loadSpriteFrameFromResources } from '../../ui/common/UiFactory';

const { ccclass } = _decorator;

const TILE_TRAY_ASSET = 'art/ui/tray_5';

@ccclass('TileActor')
export class TileActor extends Component {
    private tile: TileRuntimeModel | null = null;
    private label: Label | null = null;
    private iconSprite: Sprite | null = null;
    private baseSprite: Sprite | null = null;
    private fallbackBg: Graphics | null = null;
    private shadowNode: Node | null = null;
    private faceNode: Node | null = null;
    /** v1.5.3: 覆盖遮罩节点（covered=true 时显示 ?） */
    private coverNode: Node | null = null;
    /** v1.5.3: 金色光晕节点 */
    private goldenAura: Node | null = null;
    /**
     * v1.5.5：是否处于飞行动效中。
     * 飞行 0.35s 期间，BoardManager 可能因其他 tile 被点而调用 refreshActors，
     * 进而调用本 actor 的 refreshView()，把 selected=true 的本 tile 节点 active 设为 false，
     * 导致玩家看到"前一个 tile 没飞完就消失"。
     * 飞行中跳过 refreshView 的状态切换，飞行结束后再统一刷一次。
     */
    private flying = false;

    setup(tile: TileRuntimeModel, onTap?: (tile: TileRuntimeModel) => void, tileBasePath?: string, tileSize?: number): void {
        this.tile = tile;
        this.node.removeAllChildren();
        const size = tileSize ?? GAME_CONFIG.tileWidth;
        ensureTransform(this.node, size + 16, size + 16);

        // v1.5.6：参考原版，砖块下方投影（柔和阴影）。
        // 旧版（5,-7 偏移 + 浓灰 70 alpha）效果太硬；删除后又过于扁平。
        // 现版：正下方 -6px 偏移 + 弱 alpha 50 + 大圆角，模拟原版立体感。
        this.shadowNode = createNode(this.node, 'Shadow', 0, -6, size, size);
        drawRect(this.shadowNode, size, size, colorFromHex('#1F2A50', 50), undefined, 0, Math.round(size * 0.22));

        // faceNode 容器
        this.faceNode = createNode(this.node, 'Face', 0, 0, size, size);

        // 兜底白底（base sprite 没加载前显示，加载成功后销毁）
        const fbNode = createNode(this.faceNode, 'FallbackBg', 0, 0, size, size);
        this.fallbackBg = fbNode.getComponent(Graphics) ?? fbNode.addComponent(Graphics);
        // v1.5.3: 金色 tile 用更亮的金色 + 描边更醒目
        const bgFill = tile.golden ? colorFromHex('#FFD700') : colorFromHex('#FFFDF8');
        const bgStroke = tile.golden ? colorFromHex('#FF6F00', 255) : colorFromHex('#687189', 150);
        const bgStrokeW = tile.golden ? 5 : 2;
        drawRect(fbNode, size, size, bgFill, bgStroke, bgStrokeW, Math.round(size * 0.2));

        // 底板 sprite
        const baseNode = createNode(this.faceNode, 'BaseSprite', 0, 0, size, size);
        this.baseSprite = baseNode.addComponent(Sprite);
        this.baseSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        if (!tile.golden) {
            // v1.5.3: 金色 tile 不加载普通底板贴图（保持金色显眼）
            this.loadBase(tileBasePath, fbNode);
        }

        // 图标（按 size 比例缩放，70% 大小）
        const iconSize = Math.round(size * 0.7);
        const iconNode = createNode(this.faceNode, 'IconSprite', 0, 2, iconSize, iconSize);
        this.iconSprite = iconNode.addComponent(Sprite);
        this.iconSprite.sizeMode = Sprite.SizeMode.CUSTOM;

        // 文字兜底
        const labelSize = Math.round(size * 0.43);
        this.label = createLabel(this.faceNode, 'IconFallback', tile.icon, 0, 2, labelSize, colorFromHex('#24313A'), size, size);

        this.loadIcon(tile);

        // v1.5.3: 金色光晕（小星标）
        if (tile.golden) {
            this.goldenAura = createNode(this.faceNode, 'GoldenStar',
                size * 0.32, size * 0.32, Math.round(size * 0.35), Math.round(size * 0.35));
            createLabel(this.goldenAura, 'star', '⭐', 0, 0, Math.round(size * 0.32),
                colorFromHex('#FFFFFF'), size * 0.4, size * 0.4);
        }

        // v1.5.3: 覆盖遮罩（covered=true 时盖一层 "?" ）
        if (tile.covered) {
            this.buildCoverMask(size);
        }

        this.refreshView();

        // 关键: 注册 Cocos 原生 Touch 事件作为主输入源
        // 之前 _onTap 参数被忽略导致从未注册, 玩家只能依赖 DOM canvas pointerup fallback,
        // 后者在 preview iframe 中会因 focus/pointer-capture 偶尔丢失 → 表现为"点了几下卡死"
        if (onTap) {
            this.node.on(Node.EventType.TOUCH_END, () => {
                if (this.tile && this.tile.clickable && !this.tile.removed && !this.tile.selected) {
                    onTap(this.tile);
                }
            });
        }
    }

    /** v1.5.3: 创建覆盖遮罩 —— 必须 100% 不透明，不能透出底下图标 */
    private buildCoverMask(size: number): void {
        if (!this.faceNode) return;
        if (this.coverNode && this.coverNode.isValid) return;
        this.applyCoverVisibility(true);
        this.coverNode = createNode(this.faceNode, 'CoverMask', 0, 0, size + 4, size + 4);
        drawRect(this.coverNode, size + 4, size + 4,
            colorFromHex('#344262', 255), colorFromHex('#1E2944', 255),
            3, Math.round(size * 0.2));
        createLabel(this.coverNode, 'q', '?', 0, 0, Math.round(size * 0.62),
            colorFromHex('#FFD84D'), size + 4, size + 4);
        this.coverNode.setSiblingIndex(99);
    }

    private applyCoverVisibility(covered: boolean): void {
        if (this.iconSprite) this.iconSprite.node.active = !covered && Boolean(this.iconSprite.spriteFrame);
        if (this.label) this.label.node.active = !covered && !this.iconSprite?.spriteFrame;
        if (this.goldenAura) this.goldenAura.active = !covered;
    }

    /** v1.5.3: 揭开/重盖覆盖遮罩 */
    setCovered(covered: boolean): void {
        if (!this.tile) return;
        this.tile.covered = covered;
        if (covered) {
            this.buildCoverMask(GAME_CONFIG.tileWidth);
        } else if (this.coverNode && this.coverNode.isValid) {
            const oldCover = this.coverNode;
            this.coverNode = null;
            tween(oldCover).to(0.18, { scale: new Vec3(1.15, 1.15, 1) })
                .to(0.14, { scale: new Vec3(0, 0, 1) })
                .call(() => {
                    oldCover.destroy();
                    this.applyCoverVisibility(false);
                }).start();
        } else {
            this.applyCoverVisibility(false);
        }
    }

    setClickable(clickable: boolean): void {
        if (!this.tile) return;
        this.tile.clickable = clickable;
    }

    playPickFeedback(onDone: () => void): void {
        tween(this.node)
            .to(0.06, { scale: new Vec3(1.08, 1.08, 1) })
            .to(0.12, { scale: new Vec3(0.18, 0.18, 1) })
            .call(onDone)
            .start();
    }

    /**
     * v1.5.2：卡牌飞入槽位贝塞尔动画（来自同事 feat/ui，源自 TileTripGameReal.flyToSlot）
     * - 起点：tile 当前世界坐标
     * - 中点：起终点连线中点 + 上升 120px（抛物线）
     * - 终点：目标槽位世界坐标
     * - 时长 0.35s，旋转 180° + 缩放过渡到 0.78（≈槽内尺寸）
     */
    playFlyToSlot(endWorld: Vec3, onDone: () => void): void {
        const startWorld = this.node.getWorldPosition().clone();
        if (Number.isNaN(startWorld.x) || Number.isNaN(endWorld.x)) {
            onDone();
            return;
        }
        // v1.5.5：进入飞行态，期间不接受 refreshView 的 active/scale 状态切换
        this.flying = true;
        // v1.5.5：飞入过程置顶层级，避免被棋盘上其他 tile 遮挡
        this.node.setSiblingIndex(99999);
        const startScale = this.node.scale.x;
        const targetScale = 0.78;
        const startRot = this.node.angle;
        const duration = 0.35;
        const midX = (startWorld.x + endWorld.x) / 2;
        const midY = Math.max(startWorld.y, endWorld.y) + 120;
        let t = 0;
        const updater = (dt: number) => {
            if (!this.node || !this.node.isValid) {
                this.unschedule(updater);
                return;
            }
            t += dt / duration;
            if (t > 1) t = 1;
            const x = (1 - t) * (1 - t) * startWorld.x + 2 * (1 - t) * t * midX + t * t * endWorld.x;
            const y = (1 - t) * (1 - t) * startWorld.y + 2 * (1 - t) * t * midY + t * t * endWorld.y;
            this.node.setWorldPosition(x, y, 0);
            this.node.angle = startRot + t * 180;
            const s = startScale + (targetScale - startScale) * t;
            this.node.setScale(s, s, 1);
            if (t >= 1) {
                this.node.angle = 0;
                this.node.setWorldPosition(endWorld);
                this.node.setScale(targetScale, targetScale, 1);
                this.unschedule(updater);
                this.flying = false;  // v1.5.5：退出飞行态，恢复 refreshView 控制
                onDone();
            }
        };
        this.schedule(updater, 0);
    }

    refreshView(): void {
        if (!this.tile) return;
        // v1.5.5：飞行中跳过状态切换，避免在贝塞尔过程中被其他 tile 的 refreshActors 误切 active/scale
        if (this.flying) return;
        this.node.active = !this.tile.removed && !this.tile.selected;
        if (!this.node.active) return;
        if (this.label) this.label.string = this.tile.icon;
        this.applyCoverVisibility(this.tile.covered === true);
        this.node.setScale(1, 1, 1);
    }

    private loadBase(basePath: string | undefined, fallbackNode: Node): void {
        if (!basePath || !this.baseSprite) return;
        loadSpriteFrameFromResources(basePath, (frame) => {
            if (!frame || !this.baseSprite) return;
            this.baseSprite.spriteFrame = frame;
            // base 加载成功 → 销毁白底兜底，避免透明边露出白色
            if (fallbackNode && fallbackNode.isValid) {
                fallbackNode.destroy();
            }
        });
    }

    /** v5：shuffle 后调用，重新加载图标 + 更新 label */
    reloadAfterShuffle(tile: TileRuntimeModel): void {
        this.tile = tile;
        if (this.label) this.label.string = tile.icon;
        // 先清空旧 spriteFrame，新加载完成后再赋值（避免新 icon 加载慢时显示旧图）
        if (this.iconSprite) {
            this.iconSprite.spriteFrame = null;
            this.iconSprite.node.active = false;
            if (this.label) this.label.node.active = true;
        }
        this.loadIcon(tile);
    }

    private loadIcon(tile: TileRuntimeModel): void {
        if (!tile.iconAsset || !this.iconSprite) return;
        loadSpriteFrameFromResources(tile.iconAsset, (frame) => {
            if (!frame || !this.iconSprite) return;
            this.iconSprite.spriteFrame = frame;
            this.iconSprite.node.active = this.tile?.covered !== true;
            if (this.label) this.label.node.active = false;
        });
    }
}
