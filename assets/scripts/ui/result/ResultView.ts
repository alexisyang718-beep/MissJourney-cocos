import { _decorator, Button, Component, Graphics, Node, Sprite, UITransform, tween, Vec3 } from 'cc';
import { calcLevelWinCoins } from '../../core/Constants';
import { TileTypeId } from '../../core/Types';
import { ScreenAdapter } from '../common/ScreenAdapter';
import { UI_LAYOUT } from '../common/UILayoutConfig';
import { bindPressScale, colorFromHex, createLabel, createNode, drawCircle, drawRect, loadSpriteFrameFromResources } from '../common/UiFactory';

const { ccclass } = _decorator;

export interface ResultWinData {
    levelId?: number;
    nextLevelId?: number;
    rewardCoins?: number;
    chestProgress?: number;
    chestTarget?: number;
    title?: string;
    message?: string;
    backgroundPath?: string;
}

export interface StuckTileInfo {
    type: TileTypeId;
    iconAsset?: string;
}

export interface ResultHandlers {
    onNext: () => void;
    onRetry: () => void;
    onHome: () => void;
    /** 复活: 不重启关卡, 只清空槽位继续游戏 */
    onRevive?: () => void;
    /** 死亡时槽内堆积的瓷砖信息, 用来在死亡画面预览"卡住的 7 张" */
    stuckTiles?: StuckTileInfo[];
    /** 胜利页展示数据: 第一版允许使用默认值 */
    winData?: ResultWinData;
}

const WIN_TITLES = ['GENIUS', 'BRILLIANT', 'AMAZING', 'PERFECT', 'EXCELLENT'];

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
        ScreenAdapter.applyFullscreen(this.node);

        if (win) {
            this.node.setScale(new Vec3(1, 1, 1));
            this.renderWin(handlers);
            return;
        }

        // 失败页是全屏遮罩，不能缩放根节点；否则遮罩会变成窄长弹窗比例。
        this.node.setScale(new Vec3(1, 1, 1));
        this.renderLose(handlers);
    }

    hide(): void {
        this.node.active = false;
        this.node.removeAllChildren();
    }

    // ============ 失败画面 (按截图重做) ============
    private renderLose(handlers: ResultHandlers): void {
        const size = ScreenAdapter.fullSize();
        const overlay = createNode(this.node, 'Overlay', 0, 0, size.width, size.height);
        drawRect(overlay, size.width, size.height, colorFromHex('#06111C', 245), undefined, 0, 0);

        const titleNode = createNode(this.node, 'LoseTitle', 0, 650, 820, 120);
        const titleStrokeOffsets = [[-4, 0], [4, 0], [0, -4], [0, 4], [-3, -3], [3, 3]];
        for (const [dx, dy] of titleStrokeOffsets) {
            const stroke = createLabel(titleNode, `TitleStroke_${dx}_${dy}`, 'OUT OF SPACE!', dx, dy, 66, colorFromHex('#5238AE'), 820, 120);
            stroke.fontFamily = 'Arial Rounded MT Bold';
        }
        const title = createLabel(titleNode, 'Title', 'OUT OF SPACE!', 0, 0, 66, colorFromHex('#F2F0FF'), 820, 120);
        title.fontFamily = 'Arial Rounded MT Bold';

        this.renderStuckTilesPreview(handlers.stuckTiles ?? [], 320);

        const tip = createLabel(this.node, 'ReviveTip', 'Watch an ad to revive!', 0, 15, 51, colorFromHex('#FFF7C8'), 820, 60);
        tip.fontFamily = 'Arial Rounded MT Bold';

        const reviveBtn = this.createImageButton(this.node, {
            name: 'ReviveButton',
            text: '📺  REVIVE',
            assetPath: 'art/ui/home/btn_play_clean_v4',
            x: 0, y: -320,
            width: 560,
            aspectRatio: 1168 / 399,
            fontRatio: 0.34,
            textHex: '#FFFFFF',
            onClick: () => {
                // 防连点：点击后立即禁用按钮
                reviveBtn.getComponent(Button)!.interactable = false;
                // 动态导入避免循环依赖
                import('../../core/AdManager').then(({ Ad }) => {
                    Ad.showRewarded({
                        onReward: () => (handlers.onRevive ?? handlers.onRetry)(),
                        onClose: () => {},
                        onError: () => {
                            // 广告加载/展示失败，恢复按钮允许重试
                            reviveBtn.getComponent(Button)!.interactable = true;
                        },
                    });
                });
            },
        });

        this.createImageButton(this.node, {
            name: 'RestartButton',
            text: 'RESTART',
            assetPath: 'art/ui/home/btn_restart',
            x: 0, y: -520,
            width: 540,
            aspectRatio: 1988 / 610,
            fontRatio: 0.34,
            textHex: '#FFFFFF',
            onClick: handlers.onRetry,
        });
    }

    private renderStuckTilesPreview(tiles: StuckTileInfo[], baseY: number = 180): void {
        // 取最多 7 个 (槽位容量), 没有时用 cherry 占位
        const list = tiles.slice(-7);
        if (list.length === 0) {
            list.push({ type: 'cherry' });
        }
        // 图片预览整体放大 50%
        const tileWidth = 120;
        const tileHeight = 150;
        const gap = 12;
        const totalWidth = list.length * tileWidth + (list.length - 1) * gap;
        const startX = -totalWidth / 2 + tileWidth / 2;

        // 容器 (用一个 group 包裹便于整体定位)
        const groupNode = createNode(this.node, 'StuckGroup', 0, baseY, totalWidth + 40, tileHeight + 40);

        // 底部阴影
        const shelfNode = createNode(groupNode, 'StuckShelf', 0, -tileHeight / 2 - 9, totalWidth + 36, 27);
        drawRect(shelfNode, totalWidth + 36, 27, colorFromHex('#000000', 80), undefined, 0, 14);

        list.forEach((info, idx) => {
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
                    drawRect(tileNode, tileWidth, tileHeight, colorFromHex('#5BA8FF'), colorFromHex('#FFFFFF', 220), 3, 18);
                }
            });
            // 图标：优先用 iconAsset（主题皮肤），否则 fallback 到默认 type 路径
            const iconPath = info.iconAsset ?? getTileIconPath(info.type);
            const iconNode = createNode(tileNode, 'Icon', 0, 6, 90, 90);
            const iconSprite = iconNode.addComponent(Sprite);
            iconSprite.sizeMode = Sprite.SizeMode.CUSTOM;
            loadSpriteFrameFromResources(iconPath, (frame) => { if (frame) iconSprite.spriteFrame = frame; });
            tileNode.setScale(new Vec3(1, 1, 1));
        });

        // #3 边缘模糊遮罩: 4 条窄渐变蒙版条覆盖在最左/最右边缘 (alpha ~10%)
        // Cocos 没有直接的 blur shader, 用半透明渐变模拟边缘虚化效果
        const maskAlpha = 26;            // ~10% (255 * 0.1)
        const fadeWidth = 42;            // 边缘渐隐宽度
        // 左侧渐隐
        const leftFade = createNode(groupNode, 'LeftFade', -totalWidth / 2 - 15, 0, fadeWidth, tileHeight + 30);
        drawRect(leftFade, fadeWidth, tileHeight + 30, colorFromHex('#0B1020', maskAlpha), undefined, 0, 0);
        // 右侧渐隐
        const rightFade = createNode(groupNode, 'RightFade', totalWidth / 2 + 15, 0, fadeWidth, tileHeight + 30);
        drawRect(rightFade, fadeWidth, tileHeight + 30, colorFromHex('#0B1020', maskAlpha), undefined, 0, 0);
        // 整体浅蒙版 (覆盖全部 tile, alpha ~7% 让画面整体发蒙)
        const lightOverlay = createNode(groupNode, 'LightOverlay', 0, 0, totalWidth + 30, tileHeight + 15);
        drawRect(lightOverlay, totalWidth + 30, tileHeight + 15, colorFromHex('#0B1020', 18), undefined, 0, 18);
    }

    private createPillButton(opts: {
        parent?: Node;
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
        const { parent, name, text, x, y, width, height, fillHex, strokeHex, textHex, iconSymbol, onClick } = opts;
        const node = createNode(parent ?? this.node, name, x, y, width, height);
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

    // ============ 胜利画面 (新版英文通关页) ============
    private renderWin(handlers: ResultHandlers): void {
        const size = ScreenAdapter.fullSize();
        const data = handlers.winData ?? {};
        this.renderWinBackground(data.backgroundPath ?? 'art/bg/levelbg_france', size.width, size.height);

        const chestTarget = Math.max(1, data.chestTarget ?? 16);
        const chestProgress = Math.max(0, Math.min(chestTarget, data.chestProgress ?? 12));
        const rewardCoins = data.levelId !== undefined ? calcLevelWinCoins(data.levelId) : data.rewardCoins ?? 50;
        const title = data.title ?? WIN_TITLES[Math.floor(Math.random() * WIN_TITLES.length)];
        const message = data.message ?? "Incredible win! You're a true match master!";

        const content = createNode(this.node, 'WinContent', 0, 0, 1080, 1920);
        content.setScale(new Vec3(0.88, 0.88, 1));

        this.renderStaticTrumpet(content, title);
        const messageLabel = createLabel(content, 'WinMessage', message, 0, 246, 36, colorFromHex('#FFF0D0'), 920, 72);
        messageLabel.fontFamily = 'Arial Rounded MT Bold';

        this.renderChestProgress(content, chestProgress, chestTarget, 0, 70);
        this.renderCoinReward(content, rewardCoins, 0, -205);
        this.createHomeStyleButton(content, 'NEXT LEVEL', handlers.onNext);

        tween(content)
            .to(0.2, { scale: new Vec3(1.04, 1.04, 1) })
            .to(0.1, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    private renderWinBackground(path: string, width: number, height: number): void {
        const bg = createNode(this.node, 'WinBackground', 0, 0, width, height);
        const bgSprite = bg.addComponent(Sprite);
        bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(path, (frame) => {
            if (frame) bgSprite.spriteFrame = frame;
            else drawRect(bg, width, height, colorFromHex('#1E3046'), undefined, 0, 0);
        });

        const overlay = createNode(this.node, 'Overlay', 0, 0, width, height);
        drawRect(overlay, width, height, colorFromHex('#0B1020', 190), undefined, 0, 0);
    }

    private renderStaticTrumpet(parent: Node, title: string): void {
        const titleW = 1080;
        const titleH = Math.round(titleW * 470 / 912);
        const titleNode = createNode(parent, 'WinTitleArt', 0, 575, titleW, titleH);
        const sprite = titleNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/result_title', (frame) => { if (frame) sprite.spriteFrame = frame; });
        this.createStrokeLabel(parent, 'WinTitle', title, 0, 505, 68, 620, 104, '#F6D17A', '#75421E', 3);
    }

    private createStrokeLabel(parent: Node, name: string, text: string, x: number, y: number, fontSize: number, width: number, height: number, fillHex: string, strokeHex: string, strokeOffset = 3): void {
        const group = createNode(parent, name, x, y, width, height);
        const offsets = [[-strokeOffset, 0], [strokeOffset, 0], [0, -strokeOffset], [0, strokeOffset], [-strokeOffset, -strokeOffset], [strokeOffset, strokeOffset]];
        offsets.forEach(([dx, dy], index) => {
            const label = createLabel(group, `${name}Stroke_${index}`, text, dx, dy, fontSize, colorFromHex(strokeHex), width, height);
            label.fontFamily = 'Arial Rounded MT Bold';
        });
        const label = createLabel(group, `${name}Text`, text, 0, 0, fontSize, colorFromHex(fillHex), width, height);
        label.fontFamily = 'Arial Rounded MT Bold';
    }

    private renderChestProgress(parent: Node, progress: number, target: number, x: number, y: number): void {
        const width = 620;
        const height = 54;
        const group = createNode(parent, 'ChestProgressGroup', x, y, width + 150, 120);
        const bg = createNode(group, 'ProgressBg', -30, 0, width, height);
        drawRect(bg, width, height, colorFromHex('#273431', 245), colorFromHex('#D9E9E9', 230), 4, height / 2);

        const segmentCount = target;
        const gap = 5;
        const segmentW = (width - 28 - gap * (segmentCount - 1)) / segmentCount;
        const startX = -30 - width / 2 + 14 + segmentW / 2;
        for (let i = 0; i < segmentCount; i += 1) {
            const segment = createNode(group, `ProgressSegment_${i}`, startX + i * (segmentW + gap), 0, segmentW, height - 16);
            const active = i < progress;
            drawRect(segment, segmentW, height - 16, colorFromHex(active ? '#5EEB69' : '#1E302D', active ? 255 : 245), undefined, 0, 8);
            if (active) {
                segment.setScale(new Vec3(0.15, 1, 1));
                tween(segment)
                    .delay(0.03 * i)
                    .to(0.12, { scale: new Vec3(1, 1, 1) })
                    .start();
            }
        }

        const chestW = 92;
        const chestH = Math.round(chestW * 372 / 430);
        const chestNode = createNode(group, 'ChestIcon', width / 2 + 30, 2, chestW, chestH);
        const chestSprite = chestNode.addComponent(Sprite);
        chestSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/result_chest_common', (frame) => { if (frame) chestSprite.spriteFrame = frame; });
    }

    private renderCoinReward(parent: Node, coins: number, x: number, y: number): void {
        const boxW = 640;
        const boxH = Math.round(boxW * 559 / 1712);
        const box = createNode(parent, 'CoinRewardBox', x, y, boxW, boxH);
        const sprite = box.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/result_coins_box', (frame) => { if (frame) sprite.spriteFrame = frame; });

        this.createStrokeLabel(box, 'CoinAmount', `x${coins}`, 150, -2, 62, 210, 100, '#FFFFFF', '#22252B', 2);
    }

    private drawRewardFrame(node: Node, width: number, height: number): void {
        const g = node.getComponent(Graphics) ?? node.addComponent(Graphics);
        const x = -width / 2;
        const y = -height / 2;
        const topR = 56;
        const bottomR = 28;
        g.clear();
        g.fillColor = colorFromHex('#10131A', 118);
        g.strokeColor = colorFromHex('#E9F0FF', 235);
        g.lineWidth = 5;
        g.moveTo(x + bottomR, y);
        g.lineTo(x + width - bottomR, y);
        g.quadraticCurveTo(x + width, y, x + width, y + bottomR);
        g.lineTo(x + width, y + height - topR);
        g.quadraticCurveTo(x + width, y + height, x + width - topR, y + height);
        g.lineTo(x + topR, y + height);
        g.quadraticCurveTo(x, y + height, x, y + height - topR);
        g.lineTo(x, y + bottomR);
        g.quadraticCurveTo(x, y, x + bottomR, y);
        g.close();
        g.fill();
        g.stroke();
    }

    private createHomeStyleButton(parent: Node, text: string, onClick: () => void): Node {
        const cfg = UI_LAYOUT.home.playButton;
        const w = ScreenAdapter.responsiveWidth(cfg.width, cfg.horizontalPadding, cfg.minWidth);
        return this.createImageButton(parent, {
            name: 'NextButton',
            text,
            assetPath: 'art/ui/home/btn_play_clean_v4',
            x: cfg.x,
            y: cfg.y,
            sourceWidth: 1168,
            sourceHeight: 399,
            scale: cfg.scale * (w / 1168),
            fontRatio: 0.37,
            textHex: '#FFFFFF',
            onClick,
        });
    }

    private createImageButton(parent: Node, opts: {
        name: string;
        text: string;
        assetPath: string;
        x: number;
        y: number;
        sourceWidth?: number;
        sourceHeight?: number;
        width?: number;
        height?: number;
        aspectRatio?: number;
        scale?: number;
        fontRatio?: number;
        textHex: string;
        onClick: () => void;
    }): Node {
        const width = opts.width ?? opts.sourceWidth ?? 1;
        const height = opts.height ?? opts.sourceHeight ?? Math.round(width / Math.max(0.01, opts.aspectRatio ?? 1));
        const node = createNode(parent, opts.name, opts.x, opts.y, width, height);
        const scale = opts.scale ?? 1;
        node.setScale(new Vec3(scale, scale, 1));
        node.addComponent(Button);
        bindPressScale(node, 0.94);

        const bgNode = createNode(node, 'ButtonBg', 0, 0, width, height);
        const bgSprite = bgNode.addComponent(Sprite);
        bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        bgSprite.type = Sprite.Type.SIMPLE;
        loadSpriteFrameFromResources(opts.assetPath, (frame) => { if (frame) bgSprite.spriteFrame = frame; });

        const label = createLabel(node, 'ButtonText', opts.text, 0, Math.round(height * 0.03), Math.round(height * (opts.fontRatio ?? 0.34)), colorFromHex(opts.textHex), width, height);
        label.fontFamily = 'Arial Rounded MT Bold';
        (label as unknown as { isBold?: boolean }).isBold = true;
        node.on(Node.EventType.TOUCH_END, opts.onClick);
        return node;
    }
}
