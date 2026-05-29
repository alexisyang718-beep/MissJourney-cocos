import { _decorator, Button, Component, Node, Sprite, tween, Vec3, view } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { LevelId } from '../../core/Types';
import { ProfileStore } from '../common/ProfileModal';
import { SequenceFrameRenderer } from '../effects/SequenceFrameRenderer';
import { SpineAnims, spawnSpineAnim } from '../effects/SpineAnimRegistry';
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

export interface HomeHandlers {
    /** 点击地图按钮（左上） */
    onOpenMap: () => void;
    /** 点击设置齿轮（左上） */
    onOpenSettings: () => void;
    /** 点击中央大关卡按钮 */
    onPlay: (levelId: LevelId) => void;
    /** 点击商城（右上）— v1.5 占位 */
    onShop?: () => void;
    /** v1.5：点击左下头像，打开个人信息弹窗 */
    onOpenProfile?: () => void;
}

/**
 * 首页视图（v1.5 必做 80%）：
 * 顶部：⚙ 设置 / 🗺 地图 / 💰 金币 / 🛒 商城
 * 中上：TILE EXPLORER 大 LOGO
 * 中下：大关卡按钮（绿色），显示当前关
 * 左下：玩家头像占位
 *
 * 暂未做（v1.6）：限时特卖、小猪储钱罐、转盘抽奖、每日种子、鹦鹉吉祥物 Spine
 */
@ccclass('HomeView')
export class HomeView extends Component {
    private handlers: HomeHandlers | null = null;
    private currentLevelId: LevelId = 1;
    private playButtonLabel: import('cc').Label | null = null;
    private firstClearTag: Node | null = null;
    private coinLabel: import('cc').Label | null = null;

    /**
     * v1.5.4 安全区：运行时按实际屏幕宽高比动态计算
     * 设计尺寸 1080×1920，SHOW_ALL 缩放后在窄屏上实际可视半宽 < 540
     * 用 view.getVisibleSize() 拿到当前实际可视区（设计像素）
     */
    private get safeHalfW(): number {
        // SHOW_ALL 模式：可视宽 = min(屏宽/缩放, 1080)
        const visW = view.getVisibleSize().width;
        return Math.min(visW / 2, GAME_CONFIG.designWidth / 2);
    }

    private get safeTopY(): number {
        // 顶部：可视高 / 2 - 留 60px 给刘海/状态栏
        const visH = view.getVisibleSize().height;
        return visH / 2 - 60;
    }

    bind(handlers: HomeHandlers): void {
        this.handlers = handlers;
        this.node.active = true;
        this.node.removeAllChildren();
        this.buildBackground();
        this.buildTopBar();
        this.buildLogo();
        this.buildSideCards();
        this.buildDailySeed();
        this.buildPlayButton();
        this.buildAvatar();
    }

    show(currentLevelId: LevelId): void {
        this.currentLevelId = Math.max(1, currentLevelId);
        this.node.active = true;
        if (this.playButtonLabel) {
            this.playButtonLabel.string = `关卡 ${this.currentLevelId}`;
        }
    }

    hide(): void {
        this.node.active = false;
    }

    setCoin(coin: number): void {
        if (this.coinLabel) this.coinLabel.string = String(coin);
    }

    /** v1.5：Profile 弹窗关闭后重建头像，按 ProfileStore 最新头像渲染 */
    refreshAvatar(): void {
        const old = this.node.getChildByName('PlayerAvatar');
        if (old) old.destroy();
        this.buildAvatar();
    }

    // ----- 背景：复用 levelbg_argentina（雪山+森林雪景，最贴近原版首页）-----
    private buildBackground(): void {
        const bg = createNode(this.node, 'HomeBg', 0, 0, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        bg.setSiblingIndex(0);
        const sprite = bg.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/bg/levelbg_argentina', (frame) => {
            if (frame) sprite.spriteFrame = frame;
        });
    }

    // ----- 顶部操作栏：左上 设置+地图，右上 金币+商城 -----
    private buildTopBar(): void {
        const topY = this.safeTopY;           // 动态：适配刘海
        const edgeX = this.safeHalfW - 70;   // 距屏幕边缘 70px 内缩

        // 左上：设置（最左）
        this.makeRoundIconButton('HomeSetting', -edgeX, topY, 'art/ui/hud_setting', () => this.handlers?.onOpenSettings(), true);
        // 左上：地图（设置右侧 100px）
        this.makeRoundIconButton('HomeMap', -edgeX + 100, topY, 'art/ui/home/icon_map', () => this.handlers?.onOpenMap(), false);

        // 右上：商城（最右）
        this.makeRoundIconButton('HomeShop', edgeX, topY, 'art/ui/home/icon_shop', () => this.handlers?.onShop?.() ?? this.toast('商城功能敬请期待'), true);
        // 商城上的红色"特卖"角标
        const saleBadge = createNode(this.node, 'SaleBadge', edgeX + 22, topY + 22, 60, 32);
        drawRect(saleBadge, 60, 32, colorFromHex('#E94457'), colorFromHex('#FFFFFF'), 2, 14);
        createLabel(saleBadge, 'SaleText', '特卖', 0, 0, 18, colorFromHex('#FFFFFF'), 60, 32);

        // 右上：金币胶囊（商城左侧）
        this.buildCoinCapsule(edgeX - 100, topY);
    }

    private buildCoinCapsule(x: number, y: number): void {
        const w = 168;
        const h = 64;
        const cap = createNode(this.node, 'CoinCapsule', x - 50, y, w, h);
        drawRect(cap, w, h, colorFromHex('#2C3D6E', 220), colorFromHex('#FFFFFF', 200), 2, 32);

        // 左侧金币 icon — 用原版金币堆
        const iconNode = createNode(cap, 'CoinIcon', -56, 4, 64, 56);
        const sp = iconNode.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/home/icon_coin_stack', (frame) => {
            if (frame) sp.spriteFrame = frame;
        });

        // 数字 257（v1.5 写死，等数据层接入）
        this.coinLabel = createLabel(cap, 'CoinValue', '257', 24, 0, 32, colorFromHex('#FFD93D'), 120, h);
    }

    // ----- 中上：TILE EXPLORER 大 LOGO（用 Logo/Appear 序列帧动画播放,Loop 循环）-----
    private buildLogo(): void {
        // SPINE_ANIMATION_IDEAS.md 第四节: Logo/Appear 序列帧动画
        // 节点尺寸保持原版比例 564x400, 由 SequenceFrameRenderer 自动按 resource_meta 设 size
        const node = createNode(this.node, 'HomeLogo', 0, 360, 564, 400);
        const renderer = node.addComponent(SequenceFrameRenderer);
        renderer.autoPlay = false;
        renderer.load(SpineAnims.HOME_LOGO.resource, () => {
            // 只播 Appear, 每 5 秒重新播一次 (不切 Loop)
            const REPLAY_INTERVAL = 5; // 秒
            const playOnce = (): void => {
                renderer.play(SpineAnims.HOME_LOGO.animation, {
                    loop: false,
                    onComplete: () => {
                        // 节点存活时, REPLAY_INTERVAL 秒后再播一次
                        if (!node.isValid) return;
                        this.scheduleOnce(playOnce, REPLAY_INTERVAL);
                    },
                });
            };
            playOnce();
        });
        // 入场缓动
        node.setScale(new Vec3(0.85, 0.85, 1));
        tween(node)
            .to(0.32, { scale: new Vec3(1.05, 1.05, 1) })
            .to(0.12, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    // ----- 中下：大关卡按钮（用原版绿色胶囊底图）-----
    private buildPlayButton(): void {
        const w = 460;
        const h = 150;
        const node = createNode(this.node, 'PlayButton', 0, -480, w, h);
        node.addComponent(Button);
        bindPressScale(node, 0.94);

        // 阴影
        drawRect(createNode(node, 'PlayShadow', 0, -10, w, h), w, h, colorFromHex('#1F4D0E', 200), undefined, 0, 38);

        // 主体：原版绿色胶囊（btn_play_green.png）拉伸
        const bgNode = createNode(node, 'PlayBg', 0, 0, w, h);
        const bgSprite = bgNode.addComponent(Sprite);
        bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        bgSprite.type = Sprite.Type.SLICED; // 9-slice 拉伸
        loadSpriteFrameFromResources('art/ui/home/btn_play_green', (frame) => {
            if (frame) bgSprite.spriteFrame = frame;
        });

        // 文字 "关卡 N"
        this.playButtonLabel = createLabel(node, 'PlayText', `关卡 ${this.currentLevelId}`, 0, 4, 56, colorFromHex('#FFFFFF'), w, h);

        // v1.5.4：右上角"$X2 首通"标签 — 仅未通关时显示，通关后隐藏
        this.firstClearTag = this.buildFirstClearTag(node, w, h);

        node.on(Node.EventType.TOUCH_END, () => {
            this.handlers?.onPlay(this.currentLevelId);
        });
    }

    /**
     * 右上角"$X2 首通"奖励标签节点。
     * 位置：胶囊右上角悬挂，向外突出约 30%，向上突出约 25%
     * 比例：原图 183x223 ≈ 0.82:1，按按钮高度 *0.95 缩放
     */
    private buildFirstClearTag(parent: Node, w: number, h: number): Node {
        const tagH = h * 0.95;            // ~143
        const tagW = tagH * (183 / 223);  // ~117
        // 右上角：x = w/2 - tagW/2 + tagW * 0.3 ；y = h/2 - tagH/2 + tagH * 0.18
        const tx = w / 2 - tagW / 2 + tagW * 0.32;
        const ty = h / 2 - tagH / 2 + tagH * 0.20;
        const node = createNode(parent, 'FirstClearTag', tx, ty, tagW, tagH);
        const sp = node.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/home/tag_first_clear', (frame) => {
            if (frame) sp.spriteFrame = frame;
        });
        return node;
    }

    // ----- 左下：玩家头像（默认鹦鹉，可在 Profile 弹窗切换）-----
    private buildAvatar(): void {
        const x = -(this.safeHalfW - 90);   // 左边缘内缩 90px
        const node = createNode(this.node, 'PlayerAvatar', x, -800, 110, 110);
        node.addComponent(Button);
        bindPressScale(node, 0.92);
        node.on(Node.EventType.TOUCH_END, () => {
            this.handlers?.onOpenProfile?.() ?? this.toast('个人信息功能开发中');
        });
        drawCircle(createNode(node, 'AvatarShadow', 0, -3), 50, colorFromHex('#1F2A50', 130));
        drawCircle(node, 50, colorFromHex('#FFFFFF', 240), colorFromHex('#A6B4D6'), 3);
        const inner = createNode(node, 'AvatarInner', 0, 0, 90, 90);
        const sp = inner.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        const profile = ProfileStore.load();
        loadSpriteFrameFromResources(profile.avatar, (frame) => {
            if (frame) sp.spriteFrame = frame;
        });
    }

    // ----- 左侧上：限时特卖卡 + 左侧下：小猪储钱罐 + 右下：转盘 -----
    // 位置参考原版录屏 frame_001：左右两侧 icon 整体围绕 LOGO（中心 y=360）布局
    // - 特卖卡在 LOGO 左侧偏上（与 LOGO 等高）
    // - 小猪在 LOGO 左侧偏下（约 LOGO 底部）
    // - 转盘在 LOGO 右侧偏下（约 LOGO 底部）
    private buildSideCards(): void {
    private buildSideCards(): void {
        // v1.5.5：保留 feat/ui 的序列帧动画卡片配置
        // v1.5.4：x 改用 edgeX 自适应窄屏（90px 内缩 = 卡片半宽 65 + 25 安全缝）
        const edgeX = this.safeHalfW - 90;
        // 金猪 (GoldenPig 序列帧) → 右上, 序列帧内部尺寸 600x600, 缩到 0.2 = 120x120
        this.buildCornerCard('SaleCard', edgeX, 440, '', '80% OFF', '03:45:06', () => this.toast('限时特卖功能敬请期待'),
            { name: 'GoldenPig', animation: 'loop' }, 0.2);
        // 转盘 (Tile2DailySpinHomeEntrance 序列帧) → 右下, 同样缩 0.2
        this.buildCornerCard('PiggyCard', edgeX, 220, '', '', '50 💰', () => this.toast('小猪储钱罐敬请期待'),
            { name: 'Tile2DailySpinHomeEntrance', animation: 'Idle' }, 0.2);
        // 金币堆 (静态 PNG 90x90) → 左下, 让开右侧给序列帧
        this.buildCornerCard('WheelCard', -edgeX, 220, 'art/ui/home/icon_coin_stack', '#7', '03:43:31', () => this.toast('转盘抽奖敬请期待'));
    }
    }

    /**
     * 通用角落卡片：圆形 icon + 标签角标 + 底部小字（倒计时/数量）
     * @param iconPath 静态 PNG 路径 (传空字符串 + 第 8 参数 seqAnim 用序列帧动画代替)
     * @param seqAnim 可选: 用 SequenceFrameRenderer 播放序列帧动画 {name: 资源目录名, animation: 动画名}
     * @param iconScale 可选: 给 iconNode 加缩放 (序列帧资源原始 UITransform 600x600 太大时压缩用)
     */
    private buildCornerCard(name: string, x: number, y: number, iconPath: string, badge: string, footer: string, onClick: () => void, seqAnim?: { name: string; animation: string }, iconScale?: number): Node {
        const card = createNode(this.node, name, x, y, 130, 160);
        card.addComponent(Button);
        bindPressScale(card, 0.95);
        card.on(Node.EventType.TOUCH_END, onClick);

        // 圆形阴影 + 圆形底
        drawCircle(createNode(card, 'CardShadow', 0, -6), 56, colorFromHex('#1F2A50', 130));
        drawCircle(card, 56, colorFromHex('#FFFFFF', 240), colorFromHex('#A6B4D6'), 3);

        // 中央 icon (序列帧 vs 静态 PNG 二选一)
        const iconNode = createNode(card, 'CardIcon', 0, 4, 90, 90);
        if (seqAnim) {
            // 序列帧动画 (资源 UITransform 通常 600x600, 用 iconScale 压缩适配卡片)
            const renderer = iconNode.addComponent(SequenceFrameRenderer);
            renderer.autoPlay = true;
            renderer.autoLoop = true;
            renderer.load(seqAnim.name, () => {
                renderer.play(seqAnim.animation, { loop: true });
            });
            if (iconScale && iconScale > 0) {
                iconNode.setScale(new Vec3(iconScale, iconScale, 1));
            }
        } else if (iconPath) {
            // 静态 PNG
            const sp = iconNode.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            loadSpriteFrameFromResources(iconPath, (frame) => {
                if (frame) sp.spriteFrame = frame;
            });
        }

        // 顶部红色角标（如 80% / #7）
        if (badge) {
            const badgeNode = createNode(card, 'CardBadge', 36, 38, 70, 36);
            drawRect(badgeNode, 70, 36, colorFromHex('#E94457'), colorFromHex('#FFFFFF'), 2, 18);
            createLabel(badgeNode, 'BadgeText', badge, 0, 0, 18, colorFromHex('#FFFFFF'), 70, 36);
        }
        // 底部倒计时
        if (footer) {
            const footerNode = createNode(card, 'CardFooter', 0, -68, 130, 36);
            drawRect(footerNode, 130, 36, colorFromHex('#2C3D6E', 220), colorFromHex('#FFFFFF', 200), 2, 18);
            createLabel(footerNode, 'FooterText', footer, 0, 0, 22, colorFromHex('#FFFFFF'), 130, 36);
        }
        return card;
    }

    // ----- 中央下方：每日种子任务卡 -----
    private buildDailySeed(): void {
        const card = createNode(this.node, 'DailySeedCard', 0, -120, 280, 320);
        card.addComponent(Button);
        bindPressScale(card, 0.97);
        card.on(Node.EventType.TOUCH_END, () => this.toast('每日种子任务敬请期待'));

        // 用原版每日种子面板背景
        const bg = createNode(card, 'SeedBg', 0, 0, 280, 320);
        const bgSp = bg.addComponent(Sprite);
        bgSp.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/home/seed_panel', (frame) => {
            if (frame) bgSp.spriteFrame = frame;
        });

        // 中央小苗芽
        const sprout = createNode(card, 'Sprout', 0, -10, 100, 130);
        const sproutSp = sprout.addComponent(Sprite);
        sproutSp.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/home/seed_sprout', (frame) => {
            if (frame) sproutSp.spriteFrame = frame;
        });

        // 进度条 0%
        const barBg = createNode(card, 'ProgressBg', 0, -130, 200, 30);
        drawRect(barBg, 200, 30, colorFromHex('#2C3D6E', 220), colorFromHex('#FFFFFF', 200), 2, 14);
        createLabel(barBg, 'PercentText', '0%', 0, 0, 18, colorFromHex('#FFFFFF'), 200, 30);

        // 顶部"每日种子"小标签
        const titleCap = createNode(card, 'SeedTitle', 0, 130, 200, 50);
        drawRect(titleCap, 200, 50, colorFromHex('#5DBE3F'), colorFromHex('#2D7916'), 3, 24);
        createLabel(titleCap, 'TitleText', '🌱 每日种子', 0, 0, 24, colorFromHex('#FFFFFF'), 200, 50);
    }

    // ----- 通用圆形 icon 按钮（与 HudView 同款）-----
    private makeRoundIconButton(name: string, x: number, y: number, iconPath: string, onClick: () => void, tintWhite = true): Node {
        const radius = 38;
        const node = createNode(this.node, name, x, y, radius * 2 + 12, radius * 2 + 12);
        node.addComponent(Button);
        bindPressScale(node, 0.9);
        node.on(Node.EventType.TOUCH_END, onClick);
        drawCircle(createNode(node, 'Shadow', 0, -3), radius, colorFromHex('#1F2A50', 130));
        drawCircle(node, radius, colorFromHex('#3D4E78', 230), colorFromHex('#FFFFFF', 200), 2);

        const iconNode = createNode(node, 'Icon', 0, 2, 56, 56);
        const sprite = iconNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        if (tintWhite) {
            sprite.color = colorFromHex('#FFFFFF');
        }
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
