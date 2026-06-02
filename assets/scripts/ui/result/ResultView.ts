import { _decorator, Button, Component, Graphics, Node, Sprite, tween, Vec3 } from 'cc';
import { TileTypeId } from '../../core/Types';
import { ScreenAdapter } from '../common/ScreenAdapter';
import { UI_LAYOUT } from '../common/UILayoutConfig';
import { bindPressScale, colorFromHex, createLabel, createNode, drawCircle, drawRect, loadSpriteFrameFromResources } from '../common/UiFactory';
import { SpineAnims, spawnSpineAnim } from '../effects/SpineAnimRegistry';

const { ccclass } = _decorator;

export interface ResultWinData {
    nextLevelId?: number;
    rewardCoins?: number;
    chestProgress?: number;
    chestTarget?: number;
    title?: string;
    message?: string;
    backgroundPath?: string;
}

export interface ResultHandlers {
    onNext: () => void;
    onRetry: () => void;
    onHome: () => void;
    /** 复活: 不重启关卡, 只清空槽位继续游戏 */
    onRevive?: () => void;
    /** 死亡时槽内堆积的瓷砖类型, 用来在死亡画面预览"卡住的 7 张" */
    stuckTypes?: TileTypeId[];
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

        this.node.setScale(new Vec3(0.6, 0.6, 1));
        this.renderLose(handlers);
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
        const size = ScreenAdapter.fullSize();
        const overlay = createNode(this.node, 'Overlay', 0, 0, size.width, size.height);
        drawRect(overlay, size.width, size.height, colorFromHex('#0B1020', 215), undefined, 0, 0);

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
        const rewardCoins = data.rewardCoins ?? 50;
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
        const h = cfg.height;
        const node = createNode(parent, 'NextButton', cfg.x, cfg.y, w, h);
        node.setScale(new Vec3(cfg.scale, cfg.scale, 1));
        node.addComponent(Button);
        bindPressScale(node, 0.94);

        const bgNode = createNode(node, 'PlayBg', 0, 0, w, h);
        const bgSprite = bgNode.addComponent(Sprite);
        bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        bgSprite.type = Sprite.Type.SIMPLE;
        loadSpriteFrameFromResources('art/ui/home/btn_play_clean_v4', (frame) => { if (frame) bgSprite.spriteFrame = frame; });

        const label = createLabel(node, 'PlayText', text, 0, Math.round(h * 0.03), Math.round(h * 0.37), colorFromHex('#FFFFFF'), w, h);
        label.fontFamily = 'Arial Rounded MT Bold';
        node.on(Node.EventType.TOUCH_END, onClick);
        return node;
    }
}
