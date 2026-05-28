import { _decorator, Button, Component, Node, Sprite, tween, Vec3 } from 'cc';
import { TileTypeId } from '../../core/Types';
import { bindPressScale, colorFromHex, createLabel, createNode, drawCircle, drawRect, ensureTransform, loadSpriteFrameFromResources } from '../common/UiFactory';
import { SpineAnims, spawnSpineAnim } from '../effects/SpineAnimRegistry';

const { ccclass } = _decorator;

export interface ResultHandlers {
    onNext: () => void;
    onRetry: () => void;
    onHome: () => void;
    /** 复活: 不重启关卡, 只清空槽位继续游戏 */
    onRevive?: () => void;
    /** 死亡时槽内堆积的瓷砖类型, 用来在死亡画面预览"卡住的 7 张" */
    stuckTypes?: TileTypeId[];
}

const TILE_ICON_PATHS: Record<string, string> = {
    cherry: 'art/tiles/cherry',
    apple: 'art/tiles/apple',
    mango: 'art/tiles/mango',
    kiwi: 'art/tiles/kiwi',
    gem: 'art/tiles/gem',
    carrot: 'art/tiles/carrot',
    bolt: 'art/tiles/bolt',
    banana: 'art/tiles/banana',
};

/**
 * 根据 TileTypeId 算出 tile 图标路径。
 * 优先用 TILE_ICON_PATHS 里的精确映射 (art/tiles/*), 否则按约定走 art/tile/<type>
 * (assets/resources/art/tile/ 下与 tile-types.json 的 id 同名). 对所有 30+ 种 tile 都生效.
 */
function getTileIconPath(type: string): string {
    return TILE_ICON_PATHS[type] ?? `art/tile/${type}`;
}

@ccclass('ResultView')
export class ResultView extends Component {
    show(win: boolean, handlers: ResultHandlers): void {
        this.node.active = true;
        this.node.removeAllChildren();
        this.node.setScale(new Vec3(0.6, 0.6, 1));
        ensureTransform(this.node, 1080, 1920);

        if (win) {
            this.renderWin(handlers);
        } else {
            this.renderLose(handlers);
        }

        tween(this.node)
            .to(0.22, { scale: new Vec3(1.04, 1.04, 1) })
            .to(0.1, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    hide(): void {
        this.node.active = false;
        this.node.removeAllChildren();
    }

    // ============ 失败画面 (按截图重做) ============
    private renderLose(handlers: ResultHandlers): void {
        // 整屏深色蒙版
        const overlay = createNode(this.node, 'Overlay', 0, 0, 1080, 1920);
        drawRect(overlay, 1080, 1920, colorFromHex('#0B1020', 215), undefined, 0, 0);

        // 背景板: result_lose_panel.png (源 1076x759, 紫色 difficulty banner)
        // 面板尺寸保持 960x677, 中心 y=80 (用户要求不调整大小)
        const panelW = 960, panelH = 677;
        const panelCenterY = 80;
        const panelNode = createNode(this.node, 'LosePanel', 0, panelCenterY, panelW, panelH);
        const panelSprite = panelNode.addComponent(Sprite);
        panelSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/result_lose_panel', (frame) => {
            if (frame) panelSprite.spriteFrame = frame;
            else drawRect(panelNode, panelW, panelH, colorFromHex('#3A2960', 240), colorFromHex('#FFFFFF', 180), 3, 36);
        });

        // ① 标题"空间不足" 在面板上区 (分隔条上方) — 已删除感叹号
        // 面板范围 y: -258 ~ +418, 上区中心约 y=300
        const titleNode = createNode(this.node, 'StuckTitle', 0, 300, 720, 110);
        const strokeOffsets = [[-3, 0], [3, 0], [0, -3], [0, 3]];
        for (const [dx, dy] of strokeOffsets) {
            createLabel(titleNode, `Stroke_${dx}_${dy}`, '空间不足', dx, dy, 70, colorFromHex('#1A1023'), 720, 110);
        }
        createLabel(titleNode, 'Title', '空间不足', 0, 0, 70, colorFromHex('#FFD93D'), 720, 110);

        // ② 7 格瓷砖预览: 上移到黄框位置 (面板中部偏上)
        this.renderStuckTilesPreview(handlers.stuckTypes ?? [], 130);

        // ③ "点击复活,继续游戏!" 紧贴瓷砖下方 (白框位置, 隔一行字距离)
        createLabel(this.node, 'ReviveTip', '点击复活，继续游戏！', 0, 30, 36, colorFromHex('#FFD93D'), 800, 56);

        // 绿色复活按钮: 面板下方主 CTA (y=-340)
        const reviveBtn = this.createPillButton({
            name: 'ReviveButton',
            text: '复活',
            x: 0, y: -340,
            width: 540, height: 140,
            fillHex: '#4CD96A',
            strokeHex: '#2C7B3D',
            textHex: '#FFFFFF',
            iconSymbol: '▶',
            onClick: () => (handlers.onRevive ?? handlers.onRetry)(),
        });
        tween(reviveBtn)
            .repeatForever(
                tween(reviveBtn)
                    .to(0.6, { scale: new Vec3(1.05, 1.05, 1) })
                    .to(0.6, { scale: new Vec3(1, 1, 1) })
            )
            .start();

        // 灰白色重新开始按钮: 次 CTA (y=-510)
        this.createPillButton({
            name: 'RestartButton',
            text: '重新开始',
            x: 0, y: -510,
            width: 540, height: 130,
            fillHex: '#F4F0E6',
            strokeHex: '#9A8C7A',
            textHex: '#3A3A3A',
            onClick: handlers.onRetry,
        });

        // === Spine 动画 (SPINE_ANIMATION_IDEAS.md 第二节 死亡画面) ===
        // 1. ReviveSorrowBird/Cry - 缩小到原 85% (480→408), 移到弹框正上方
        //    panel center y=80, panelH=677 → 顶部 y≈418, 哭鸟半高 ≈204, 中心 y=620
        spawnSpineAnim(this.node, SpineAnims.LOSE_BIRD, 0, 620, 408, { loop: true });
        // 2. Thorn 上下两个荆棘动画 — 已按用户要求删除
    }

    private renderStuckTilesPreview(types: TileTypeId[], baseY: number = 180): void {
        // 取最多 7 个 (槽位容量), 没有时用 cherry 占位
        const list = types.slice(-7);
        if (list.length === 0) {
            list.push('cherry');
        }
        // #2 整体缩小: 瓷砖 120→80, 行高 150→100, 间距 14→8
        const tileWidth = 80;
        const tileHeight = 100;
        const gap = 8;
        const totalWidth = list.length * tileWidth + (list.length - 1) * gap;
        const startX = -totalWidth / 2 + tileWidth / 2;

        // 容器 (用一个 group 包裹便于整体定位)
        const groupNode = createNode(this.node, 'StuckGroup', 0, baseY, totalWidth + 40, tileHeight + 40);

        // 底部阴影
        const shelfNode = createNode(groupNode, 'StuckShelf', 0, -tileHeight / 2 - 6, totalWidth + 24, 18);
        drawRect(shelfNode, totalWidth + 24, 18, colorFromHex('#000000', 80), undefined, 0, 9);

        list.forEach((type, idx) => {
            const x = startX + idx * (tileWidth + gap);
            const tileNode = createNode(groupNode, `StuckTile_${idx}`, x, 0, tileWidth, tileHeight);
            // #1 用真实游戏托盘素材 art/ui/tray_5 (与 board 上瓷砖一致)
            const traySprite = tileNode.addComponent(Sprite);
            traySprite.sizeMode = Sprite.SizeMode.CUSTOM;
            loadSpriteFrameFromResources('art/ui/tray_5', (frame) => {
                if (frame) {
                    traySprite.spriteFrame = frame;
                } else {
                    // fallback: 蓝渐变底
                    drawRect(tileNode, tileWidth, tileHeight, colorFromHex('#5BA8FF'), colorFromHex('#FFFFFF', 220), 3, 12);
                }
            });
            // 图标
            const iconPath = getTileIconPath(type);
            const iconNode = createNode(tileNode, 'Icon', 0, 4, 60, 60);
            const iconSprite = iconNode.addComponent(Sprite);
            iconSprite.sizeMode = Sprite.SizeMode.CUSTOM;
            loadSpriteFrameFromResources(iconPath, (frame) => { if (frame) iconSprite.spriteFrame = frame; });
            // 入场动画: 错峰缩放
            tileNode.setScale(new Vec3(0.4, 0.4, 1));
            tween(tileNode)
                .delay(0.05 * idx)
                .to(0.18, { scale: new Vec3(1.1, 1.1, 1) })
                .to(0.1, { scale: new Vec3(1, 1, 1) })
                .start();
        });

        // #3 边缘模糊遮罩: 4 条窄渐变蒙版条覆盖在最左/最右边缘 (alpha ~10%)
        // Cocos 没有直接的 blur shader, 用半透明渐变模拟边缘虚化效果
        const maskAlpha = 26;            // ~10% (255 * 0.1)
        const fadeWidth = 28;            // 边缘渐隐宽度
        // 左侧渐隐
        const leftFade = createNode(groupNode, 'LeftFade', -totalWidth / 2 - 10, 0, fadeWidth, tileHeight + 20);
        drawRect(leftFade, fadeWidth, tileHeight + 20, colorFromHex('#0B1020', maskAlpha), undefined, 0, 0);
        // 右侧渐隐
        const rightFade = createNode(groupNode, 'RightFade', totalWidth / 2 + 10, 0, fadeWidth, tileHeight + 20);
        drawRect(rightFade, fadeWidth, tileHeight + 20, colorFromHex('#0B1020', maskAlpha), undefined, 0, 0);
        // 整体浅蒙版 (覆盖全部 tile, alpha ~7% 让画面整体发蒙)
        const lightOverlay = createNode(groupNode, 'LightOverlay', 0, 0, totalWidth + 20, tileHeight + 10);
        drawRect(lightOverlay, totalWidth + 20, tileHeight + 10, colorFromHex('#0B1020', 18), undefined, 0, 12);
    }

    private createPillButton(opts: {
        name: string;
        text: string;
        x: number; y: number;
        width: number; height: number;
        fillHex: string;
        strokeHex: string;
        textHex: string;
        iconSymbol?: string;
        onClick: () => void;
    }): Node {
        const { name, text, x, y, width, height, fillHex, strokeHex, textHex, iconSymbol, onClick } = opts;
        const node = createNode(this.node, name, x, y, width, height);
        // 底部阴影
        const shadow = createNode(node, 'Shadow', 0, -8, width, height);
        drawRect(shadow, width, height, colorFromHex(strokeHex, 200), undefined, 0, height / 2);
        // 主体填充
        const body = createNode(node, 'Body', 0, 0, width, height);
        drawRect(body, width, height, colorFromHex(fillHex), colorFromHex(strokeHex), 4, height / 2);
        // 顶部高光弧
        const highlight = createNode(body, 'Highlight', 0, height / 4, width - 40, height / 4);
        drawRect(highlight, width - 40, height / 4, colorFromHex('#FFFFFF', 70), undefined, 0, height / 8);

        // 图标 (▶ 等)
        if (iconSymbol) {
            const iconCircle = createNode(body, 'IconCircle', -text.length * 18 - 16, 4, 50, 50);
            drawCircle(iconCircle, 25, colorFromHex('#FFFFFF', 70));
            createLabel(iconCircle, 'IconText', iconSymbol, 2, 2, 28, colorFromHex(textHex), 50, 50);
            createLabel(body, 'Text', text, 24, 4, 52, colorFromHex(textHex), width, height);
        } else {
            createLabel(body, 'Text', text, 0, 4, 52, colorFromHex(textHex), width, height);
        }

        node.addComponent(Button);
        bindPressScale(node, 0.95);
        node.on(Node.EventType.TOUCH_END, onClick);
        return node;
    }

    // ============ 胜利画面 (保留原有, 简化) ============
    private renderWin(handlers: ResultHandlers): void {
        const overlay = createNode(this.node, 'Overlay', 0, 0, 1080, 1920);
        drawRect(overlay, 1080, 1920, colorFromHex('#0B1020', 200), undefined, 0, 0);

        // 背景板: result_win_panel.png (源 1074x664, 金色 coin level banner)
        // 替换原 Graphics 主面板, 等比缩放到 920x569, 居中
        const panelW = 920, panelH = 569;
        const panel = createNode(this.node, 'Panel', 0, 100, panelW, panelH);
        const panelSprite = panel.addComponent(Sprite);
        panelSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/result_win_panel', (frame) => {
            if (frame) panelSprite.spriteFrame = frame;
            else drawRect(panel, panelW, panelH, colorFromHex('#162044', 240), colorFromHex('#FFFFFF', 180), 3, 36);
        });

        // 顶部装饰
        const decoNode = createNode(panel, 'TopDeco', 0, 210, 320, 110);
        const decoSprite = decoNode.addComponent(Sprite);
        decoSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/deco_rainbow', (frame) => { if (frame) decoSprite.spriteFrame = frame; });

        const medalNode = createNode(panel, 'Medal', 0, 200, 140, 140);
        const medalSprite = medalNode.addComponent(Sprite);
        medalSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/deco_medal', (frame) => { if (frame) medalSprite.spriteFrame = frame; });

        createLabel(panel, 'Title', 'LEVEL CLEAR', 0, 90, 56, colorFromHex('#6AFF8A'), 620, 86);
        createLabel(panel, 'Tip', 'All tiles matched!', 0, 20, 30, colorFromHex('#FFFFFF'), 620, 54);

        this.createRewardIcon(panel, -120, -40, 'art/ui/icon_star');
        this.createRewardIcon(panel, 0, -40, 'art/ui/icon_trophy');
        this.createRewardIcon(panel, 120, -40, 'art/ui/icon_star');

        this.createPillButton({
            name: 'RetryButton', text: '重玩',
            x: -150, y: -200, width: 240, height: 100,
            fillHex: '#F4F0E6', strokeHex: '#9A8C7A', textHex: '#3A3A3A',
            onClick: handlers.onRetry,
        });
        this.createPillButton({
            name: 'NextButton', text: '下一关',
            x: 150, y: -200, width: 240, height: 100,
            fillHex: '#4CD96A', strokeHex: '#2C7B3D', textHex: '#FFFFFF',
            onClick: handlers.onNext,
        });

        // === Spine 动画 (SPINE_ANIMATION_IDEAS.md 第三节 胜利画面) ===
        // 1. Trumpet/Appear - 胜利对话框头上 (panel center y=100, panelH=569 → top y≈385)
        spawnSpineAnim(this.node, SpineAnims.WIN_TRUMPET, 0, 480, 360, { loop: true });
        // 2. FlowerInFullBloom/Appera - 屏幕 3-5 处随机位置
        const flowerCount = 3 + Math.floor(Math.random() * 3);  // 3-5
        for (let i = 0; i < flowerCount; i++) {
            const fx = -480 + Math.random() * 960;
            const fy = -800 + Math.random() * 1500;
            spawnSpineAnim(this.node, SpineAnims.WIN_FLOWER, fx, fy, 280, { autoDestroy: true });
        }
        // 3. ClearCelebrateBottom/Celebration - 画面左侧 + 右侧镜像
        spawnSpineAnim(this.node, SpineAnims.WIN_CELEBRATE, -380, -300, 480, { loop: true });
        spawnSpineAnim(this.node, SpineAnims.WIN_CELEBRATE, 380, -300, 480, { loop: true, flipX: true });
    }

    private createRewardIcon(parent: Node, x: number, y: number, iconPath: string): void {
        const node = createNode(parent, `Reward_${iconPath.split('/').pop()}`, x, y, 80, 80);
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(iconPath, (frame) => { if (frame) sprite.spriteFrame = frame; });
        node.setScale(new Vec3(0.2, 0.2, 1));
        tween(node)
            .delay(0.15)
            .to(0.18, { scale: new Vec3(1.15, 1.15, 1) })
            .to(0.1, { scale: new Vec3(1, 1, 1) })
            .start();
    }
}
