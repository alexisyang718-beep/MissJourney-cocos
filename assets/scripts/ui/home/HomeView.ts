import { _decorator, Button, Component, Label, LabelOutline, Node, Sprite, director, tween, Vec3 } from 'cc';
import { EventKeys } from '../../core/EventKeys';
import { LevelId } from '../../core/Types';
import { ProgressRepository } from '../../data/repositories/ProgressRepository';
import { ProfileStore } from '../common/ProfileModal';
import { ScreenAdapter } from '../common/ScreenAdapter';
import { UI_LAYOUT } from '../common/UILayoutConfig';
import { SequenceFrameRenderer } from '../effects/SequenceFrameRenderer';
import { SpineAnims } from '../effects/SpineAnimRegistry';
import {
    bindPressScale,
    colorFromHex,
    createLabel,
    createNode,
    drawCircle,
    drawRect,
    loadSpriteFrameFromResources,
} from '../common/UiFactory';

const { ccclass } = _decorator;

const HOME_FONT_FAMILY = 'Comic Sans MS';
const NEW_THEME_HOME_BG = 'newtheme/home';
const NEW_THEME_BUTTON = 'newtheme/button';
const NEW_THEME_HOME_BG_WIDTH = 1088;
const NEW_THEME_HOME_BG_HEIGHT = 2352;
const MAP_BOOK_HOTSPOT = {
    x: 0,
    y: -390,
    width: 640,
    height: 420,
};

export interface HomeHandlers {
    /** 点击地图按钮（左上） */
    onOpenMap: () => void;
    /** 点击设置齿轮（左上） */
    onOpenSettings: () => void;
    /** 点击中央大关卡按钮 */
    onPlay: (levelId: LevelId) => void;
    /** 点击商城（已从首页隐藏，保留接口兼容旧流程） */
    onShop?: () => void;
    /** v1.5：点击左下头像，打开个人信息弹窗 */
    onOpenProfile?: () => void;
}

/**
 * 首页视图（v1.5 必做 80%）：
 * 顶部：设置 / 地图
 * 中上：TILE EXPLORER 大 LOGO
 * 中下：大关卡按钮，显示当前关
 * 左下：玩家头像占位
 *
 * 0529 合并版：商城、金币、侧边卡片、每日种子暂不在首页展示。
 */
@ccclass('HomeView')
export class HomeView extends Component {
    private handlers: HomeHandlers | null = null;
    private currentLevelId: LevelId = 1;
    private playButtonLabel: Label | null = null;
    private coinLabel: Label | null = null;

    protected onEnable(): void {
        ScreenAdapter.onResize(this.handleResize, this);
    }

    protected onDisable(): void {
        ScreenAdapter.offResize(this.handleResize, this);
    }

    protected onDestroy(): void {
        director.off(EventKeys.CoinsChanged, this.onCoinsChanged, this);
    }

    private editableLayoutBound = false;

    bind(handlers: HomeHandlers): void {
        this.handlers = handlers;
        this.node.active = true;
        director.off(EventKeys.CoinsChanged, this.onCoinsChanged, this);
        director.on(EventKeys.CoinsChanged, this.onCoinsChanged, this);
        if (this.hasEditableLayout()) {
            this.bindEditableLayout();
            return;
        }
        this.rebuild();
    }

    private onCoinsChanged(): void {
        this.setCoin(ProgressRepository.getCoins());
    }

    private handleResize = (): void => {
        if (!this.handlers || !this.node.activeInHierarchy) return;
        if (this.hasEditableLayout()) return;
        this.rebuild();
    };

    private rebuild(): void {
        this.node.removeAllChildren();
        this.playButtonLabel = null;
        this.coinLabel = null;
        this.buildBackground();
        this.buildMapBookHotspot();
        this.buildPlayButton();
        this.buildVersion();
    }

    show(currentLevelId: LevelId): void {
        this.currentLevelId = Math.max(1, currentLevelId);
        this.node.active = true;
        if (this.playButtonLabel) {
            this.playButtonLabel.string = 'Start Journey';
        }
    }

    hide(): void {
        this.node.active = false;
    }

    setCoin(coin: number): void {
        if (this.coinLabel) this.coinLabel.string = String(coin);
    }

    private hasEditableLayout(): boolean {
        return !!this.node.getChildByName('HomeBg')
            && !!this.node.getChildByName('PlayButton');
    }

    private findEditableNode(path: string): Node | null {
        return path.split('/').reduce<Node | null>((parent, name) => parent?.getChildByName(name) ?? null, this.node);
    }

    private bindEditableButton(path: string, onClick: () => void, pressedScale = 0.92): void {
        const node = this.findEditableNode(path);
        if (!node) return;
        if (!node.getComponent(Button)) node.addComponent(Button);
        if (!this.editableLayoutBound) {
            bindPressScale(node, pressedScale);
            node.on(Node.EventType.TOUCH_END, onClick);
        }
    }

    private bindEditableLayout(): void {
        this.playButtonLabel = (this.findEditableNode('PlayButton/PlayText') ?? this.findEditableNode('PlayText'))?.getComponent(Label) ?? null;
        if (this.playButtonLabel) {
            this.playButtonLabel.string = 'Start Journey';
            this.applyNewThemeLabelStyle(this.playButtonLabel);
        }
        this.bindEditableButton('PlayButton', () => this.handlers?.onPlay(this.currentLevelId), 0.94);
        this.bindMapBookHotspot();
        this.editableLayoutBound = true;
    }

    private bindMapBookHotspot(): void {
        let node = this.findEditableNode('MapBookHotspot');
        if (!node) {
            node = createNode(
                this.node,
                'MapBookHotspot',
                MAP_BOOK_HOTSPOT.x,
                MAP_BOOK_HOTSPOT.y,
                MAP_BOOK_HOTSPOT.width,
                MAP_BOOK_HOTSPOT.height,
            );
        }
        if (!node.getComponent(Button)) node.addComponent(Button);
        if (!this.editableLayoutBound) {
            node.on(Node.EventType.TOUCH_END, () => this.handlers?.onOpenMap());
        }
    }

    private refreshEditableAvatar(): boolean {
        const sprite = this.findEditableNode('PlayerAvatar/AvatarInner')?.getComponent(Sprite);
        if (!sprite) return false;
        const profile = ProfileStore.load();
        loadSpriteFrameFromResources(profile.avatar, (frame) => {
            if (frame && sprite.node.isValid) sprite.spriteFrame = frame;
        });
        return true;
    }

    /** 新主题首页不再展示头像；保留接口兼容 Profile 弹窗关闭回调。 */
    refreshAvatar(): void {
        // no-op
    }

    // ----- 背景：newtheme/home.png -----
    private buildBackground(): void {
        const size = ScreenAdapter.fullSize();
        const aspect = NEW_THEME_HOME_BG_WIDTH / NEW_THEME_HOME_BG_HEIGHT;
        const coverWidth = Math.max(size.width, size.height * aspect);
        const coverHeight = Math.max(size.height, size.width / aspect);
        const bg = createNode(this.node, 'HomeBg', 0, 0, coverWidth, coverHeight);
        bg.setSiblingIndex(0);
        const sprite = bg.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(NEW_THEME_HOME_BG, (frame) => {
            if (frame) sprite.spriteFrame = frame;
        });
    }

    // ----- 首页中间书本热区：点击进入关卡选择页 -----
    private buildMapBookHotspot(): void {
        const node = createNode(
            this.node,
            'MapBookHotspot',
            MAP_BOOK_HOTSPOT.x,
            MAP_BOOK_HOTSPOT.y,
            MAP_BOOK_HOTSPOT.width,
            MAP_BOOK_HOTSPOT.height,
        );
        node.addComponent(Button);
        node.on(Node.EventType.TOUCH_END, () => this.handlers?.onOpenMap());
    }

    // ----- 顶部操作栏：左上 设置+地图；右上 金币+商城 -----
    private buildTopBar(): void {
        const cfg = UI_LAYOUT.home.topBar;
        const topY = ScreenAdapter.topY(cfg.topInset);
        const settingX = ScreenAdapter.leftX(cfg.leftInset);
        const rightX = ScreenAdapter.rightX(cfg.leftInset);

        this.makeRoundIconButton(
            'HomeSetting',
            settingX,
            topY,
            'art/ui/home/icon_settings_crisp_128',
            () => this.handlers?.onOpenSettings(),
            cfg.iconScale,
        );
        this.makeRoundIconButton(
            'HomeMap',
            settingX + cfg.gap,
            topY,
            'art/ui/home/icon_map_crisp_128',
            () => this.handlers?.onOpenMap(),
            cfg.iconScale,
        );

        const shopSize = UI_LAYOUT.home.topBar.buttonSize * cfg.iconScale;
        const sourceHeight = 686;
        const sourceWidth = 2038;
        const coinScale = shopSize / sourceHeight;
        const capsuleWidth = sourceWidth * coinScale;
        const gap = -80;
        const shopX = rightX;
        const capsuleX = shopX - shopSize / 2 - gap - capsuleWidth / 2;

        this.buildCoinCapsule(capsuleX, topY, capsuleWidth, shopSize);
        this.buildShopButton(shopX, topY);
    }

    private buildCoinCapsule(x: number, y: number, width: number, height: number): void {
        const cap = createNode(this.node, 'CoinCapsule', x, y, width, height);

        const bgNode = createNode(cap, 'CoinStatusImage', 0, 0, 2038, 686);
        const scale = height / 686;
        bgNode.setScale(new Vec3(scale, scale, 1));
        const bgSprite = bgNode.addComponent(Sprite);
        bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/hud_coin_status', (frame) => {
            if (frame) bgSprite.spriteFrame = frame;
        });

        this.coinLabel = createLabel(cap, 'CoinValue', String(ProgressRepository.getCoins()),
            -15, 0, 45, colorFromHex('#FFFFFF'), 88, height);
        this.coinLabel.fontFamily = HOME_FONT_FAMILY;
        (this.coinLabel as unknown as { isBold?: boolean }).isBold = true;
    }

    private buildShopButton(x: number, y: number): void {
        const visibleSize = UI_LAYOUT.home.topBar.buttonSize * UI_LAYOUT.home.topBar.iconScale;
        const node = createNode(this.node, 'HomeShop', x, y, visibleSize, visibleSize);
        node.addComponent(Button);
        bindPressScale(node, 0.92);
        node.on(Node.EventType.TOUCH_END, () => this.handlers?.onShop?.() ?? this.toast('商城暂未开放'));

        const imageNode = createNode(node, 'ShopImage', 0, 0, 1270, 1270);
        imageNode.setScale(new Vec3(visibleSize / 1270, visibleSize / 1270, 1));
        const sprite = imageNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/hud_shop', (frame) => {
            if (frame) sprite.spriteFrame = frame;
        });
    }

    // ----- 中上：TILE EXPLORER 大 LOGO（改为 Logo/Appear 序列帧动画）-----
    private buildLogo(): void {
        const cfg = UI_LAYOUT.home.logo;
        const node = createNode(this.node, 'HomeLogo', cfg.x, cfg.y, cfg.width, cfg.height);
        const renderer = node.addComponent(SequenceFrameRenderer);
        renderer.autoPlay = false;
        renderer.load(SpineAnims.HOME_LOGO.resource, () => {
            const replayInterval = 5;
            const playOnce = (): void => {
                renderer.play(SpineAnims.HOME_LOGO.animation, {
                    loop: false,
                    onComplete: () => {
                        if (!node.isValid) return;
                        this.scheduleOnce(playOnce, replayInterval);
                    },
                });
            };
            playOnce();
        });

        // 入场缓动
        node.setScale(new Vec3(cfg.initialScale, cfg.initialScale, 1));
        tween(node)
            .to(0.32, { scale: new Vec3(cfg.popScale, cfg.popScale, 1) })
            .to(0.12, { scale: new Vec3(cfg.finalScale, cfg.finalScale, 1) })
            .start();
    }

    // ----- 新主题 Start Journey 按钮 -----
    private buildPlayButton(): void {
        const cfg = UI_LAYOUT.home.playButton;
        const w = ScreenAdapter.responsiveWidth(cfg.width, cfg.horizontalPadding, cfg.minWidth);
        const h = cfg.height;
        const node = createNode(this.node, 'PlayButton', cfg.x, cfg.y, w, h);
        node.setScale(new Vec3(cfg.scale, cfg.scale, 1));
        node.addComponent(Button);
        bindPressScale(node, 0.94);

        const bgNode = createNode(node, 'PlayBg', 0, 0, w, h);
        const bgSprite = bgNode.addComponent(Sprite);
        bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        bgSprite.type = Sprite.Type.SIMPLE;
        loadSpriteFrameFromResources(NEW_THEME_BUTTON, (frame) => {
            if (frame) bgSprite.spriteFrame = frame;
        });

        this.playButtonLabel = createLabel(
            node,
            'PlayText',
            'Start Journey',
            0,
            Math.round(h * 0.12),
            Math.round(h * 0.27),
            colorFromHex('#FFFFFF'),
            w,
            Math.round(h * 0.55),
        );
        this.applyNewThemeLabelStyle(this.playButtonLabel);

        node.on(Node.EventType.TOUCH_END, () => {
            this.handlers?.onPlay(this.currentLevelId);
        });
    }

    private applyNewThemeLabelStyle(label: Label): void {
        label.fontFamily = `${HOME_FONT_FAMILY}, Comic Sans MS, Arial`;
        label.lineHeight = Math.round(label.fontSize * 1.12);
        label.enableWrapText = false;
        (label as unknown as { isBold?: boolean }).isBold = true;
        const outline = label.node.getComponent(LabelOutline) ?? label.node.addComponent(LabelOutline);
        outline.color = colorFromHex('#F45A2B');
        outline.width = 2;
    }

    // ----- 左下：玩家头像（默认鹦鹉，可在 Profile 弹窗切换）-----
    private buildAvatar(): void {
        const cfg = UI_LAYOUT.home.avatar;
        const node = createNode(this.node, 'PlayerAvatar', ScreenAdapter.leftX(cfg.leftInset), ScreenAdapter.bottomY(cfg.bottomInset), cfg.width, cfg.height);
        node.setScale(new Vec3(cfg.scale, cfg.scale, 1));
        node.addComponent(Button);
        bindPressScale(node, 0.92);
        node.on(Node.EventType.TOUCH_END, () => {
            this.handlers?.onOpenProfile?.() ?? this.toast('个人信息功能开发中');
        });
        const radius = cfg.width * 0.45;
        drawCircle(createNode(node, 'AvatarShadow', 0, -Math.max(1, Math.round(cfg.height * 0.03))), radius, colorFromHex('#1F2A50', 130));
        drawCircle(node, radius, colorFromHex('#FFFFFF', 240), colorFromHex('#A6B4D6'), Math.max(1, Math.round(cfg.width * 0.03)));
        const innerSize = cfg.width * 0.82;
        const inner = createNode(node, 'AvatarInner', 0, 0, innerSize, innerSize);
        const sp = inner.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        const profile = ProfileStore.load();
        loadSpriteFrameFromResources(profile.avatar, (frame) => {
            if (frame) sp.spriteFrame = frame;
        });
    }

    // ----- 左下：版本号 -----
    private buildVersion(): void {
        // 版本号+帧率已移至 AppFlowController 全局浮层
    }

    // ----- 首页顶部图片按钮 -----
    private makeRoundIconButton(name: string, x: number, y: number, iconPath: string, onClick: () => void, scale = 1): Node {
        const size = UI_LAYOUT.home.topBar.buttonSize;
        const node = createNode(this.node, name, x, y, size, size);
        node.setScale(new Vec3(scale, scale, 1));
        node.addComponent(Button);
        bindPressScale(node, 0.9);
        node.on(Node.EventType.TOUCH_END, onClick);

        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(iconPath, (frame) => {
            if (frame) sprite.spriteFrame = frame;
        });
        return node;
    }

    private toast(text: string): void {
        const node = createNode(this.node, 'HomeToast', 0, 200, 600, 100);
        drawRect(node, 600, 100, colorFromHex('#1F2A50', 220), colorFromHex('#FFFFFF', 200), 2, 24);
        createLabel(node, 'Text', text, 0, 0, 36, colorFromHex('#FFFFFF'), 600, 100);
        setTimeout(() => {
            if (node.isValid) node.destroy();
        }, 1500);
    }
}
