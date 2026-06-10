import { _decorator, Button, Component, Node, ScrollView, Sprite, SpriteFrame, Vec3 } from 'cc';
import { LevelId } from '../../core/Types';
import { ChapterModel } from '../../data/models/ChapterModel';
import { ScreenAdapter } from '../common/ScreenAdapter';
import { UI_LAYOUT } from '../common/UILayoutConfig';
import {
    bindPressScale,
    colorFromHex,
    createLabel,
    createNode,
    drawRect,
    ensureTransform,
    loadSpriteFrameFromResources,
} from '../common/UiFactory';

const { ccclass } = _decorator;

const MAP_FONT_FAMILY = 'Arial Rounded MT Bold';

const CHAPTER_NAMES: Record<string, string> = {
    france: 'France',
    argentina: 'Argentina',
    sweden: 'Sweden',
    usa: 'United States',
    italy: 'Italy',
    portugal: 'Portugal',
    spain: 'Spain',
    brazil: 'Brazil',
    poland: 'Poland',
    germany: 'Germany',
    swiss: 'Switzerland',
    norway: 'Norway',
};

const CHAPTER_THUMB_IMAGES: Record<string, string[]> = {
    france: [
        'art/ui/map/chapter_thumbs/france_1',
        'art/ui/map/chapter_thumbs/france_2',
        'art/ui/map/chapter_thumbs/france_3',
    ],
    argentina: [
        'art/ui/map/chapter_thumbs/argentina_1',
        'art/ui/map/chapter_thumbs/argentina_2',
        'art/ui/map/chapter_thumbs/argentina_3',
        'art/ui/map/chapter_thumbs/argentina_4',
        'art/ui/map/chapter_thumbs/argentina_5',
    ],
    sweden: [
        'art/ui/map/chapter_thumbs/sweden_1',
        'art/ui/map/chapter_thumbs/sweden_2',
        'art/ui/map/chapter_thumbs/sweden_3',
        'art/ui/map/chapter_thumbs/sweden_4',
        'art/ui/map/chapter_thumbs/sweden_5',
        'art/ui/map/chapter_thumbs/sweden_6',
    ],
    usa: [
        'art/ui/map/chapter_thumbs/usa_1',
        'art/ui/map/chapter_thumbs/usa_2',
        'art/ui/map/chapter_thumbs/usa_3',
        'art/ui/map/chapter_thumbs/usa_4',
        'art/ui/map/chapter_thumbs/usa_5',
        'art/ui/map/chapter_thumbs/usa_6',
    ],
    italy: [
        'art/ui/map/chapter_thumbs/italy_1',
        'art/ui/map/chapter_thumbs/italy_2',
        'art/ui/map/chapter_thumbs/italy_3',
        'art/ui/map/chapter_thumbs/italy_4',
        'art/ui/map/chapter_thumbs/italy_5',
    ],
    portugal: [
        'art/ui/map/chapter_thumbs/portugal_1',
        'art/ui/map/chapter_thumbs/portugal_2',
        'art/ui/map/chapter_thumbs/portugal_3',
        'art/ui/map/chapter_thumbs/portugal_4',
        'art/ui/map/chapter_thumbs/portugal_5',
    ],
    spain: [
        'art/ui/map/chapter_thumbs/spain_1',
        'art/ui/map/chapter_thumbs/spain_2',
        'art/ui/map/chapter_thumbs/spain_3',
        'art/ui/map/chapter_thumbs/spain_4',
        'art/ui/map/chapter_thumbs/spain_5',
    ],
    brazil: [
        'art/ui/map/chapter_thumbs/brazil_1',
        'art/ui/map/chapter_thumbs/brazil_2',
        'art/ui/map/chapter_thumbs/brazil_3',
        'art/ui/map/chapter_thumbs/brazil_4',
        'art/ui/map/chapter_thumbs/brazil_5',
    ],
    poland: [
        'art/ui/map/chapter_thumbs/poland_1',
        'art/ui/map/chapter_thumbs/poland_2',
        'art/ui/map/chapter_thumbs/poland_3',
        'art/ui/map/chapter_thumbs/poland_4',
        'art/ui/map/chapter_thumbs/poland_5',
    ],
    germany: [
        'art/ui/map/chapter_thumbs/germany_1',
        'art/ui/map/chapter_thumbs/germany_2',
        'art/ui/map/chapter_thumbs/germany_3',
        'art/ui/map/chapter_thumbs/germany_4',
        'art/ui/map/chapter_thumbs/germany_5',
    ],
    swiss: [
        'art/ui/map/chapter_thumbs/swiss_1',
        'art/ui/map/chapter_thumbs/swiss_2',
        'art/ui/map/chapter_thumbs/swiss_3',
        'art/ui/map/chapter_thumbs/swiss_4',
        'art/ui/map/chapter_thumbs/swiss_5',
    ],
    norway: [
        'art/ui/map/chapter_thumbs/norway_1',
        'art/ui/map/chapter_thumbs/norway_2',
        'art/ui/map/chapter_thumbs/norway_3',
        'art/ui/map/chapter_thumbs/norway_4',
        'art/ui/map/chapter_thumbs/norway_5',
    ],
};

export interface MapHandlers {
    onBack: () => void;
    onSelectLevel: (levelId: LevelId) => void;
}

interface ChapterDisplay {
    chapter: ChapterModel;
    locked: boolean;
    /** 该章节内已通关的最大 levelId（用于判断卡片角标是否显示）*/
    clearedMaxLevel: number;
}

/**
 * 地图页（章节列表）。
 * 视觉：纵向滚动，每个章节一张大卡片，含章节名/关卡范围/缩略图条。
 *
 * v1.5 必做：3 个章节展示（法国/阿根廷/瑞典），锁定/解锁视觉，点击进入。
 * v1.6 加：14+ 章节扩展、章节奖牌、解锁动画
 */
@ccclass('LevelSelectView')
export class LevelSelectView extends Component {
    private handlers: MapHandlers | null = null;
    private chapters: ChapterDisplay[] = [];

    protected onEnable(): void {
        ScreenAdapter.onResize(this.handleResize, this);
    }

    protected onDisable(): void {
        ScreenAdapter.offResize(this.handleResize, this);
    }

    private handleResize = (): void => {
        if (!this.node.activeInHierarchy || this.chapters.length === 0) return;
        this.rebuild();
    };

    bind(handlers: MapHandlers): void {
        this.handlers = handlers;
    }

    /** 兼容旧接口：仍保留 setLevels 方法（不再使用，改用 setChapters） */
    setLevels(_levelIds: LevelId[]): void {
        // 已废弃，保留签名避免外部调用报错
    }

    setChapters(chapters: ChapterDisplay[]): void {
        this.chapters = chapters;
        this.rebuild();
    }

    show(): void {
        this.node.active = true;
    }

    hide(): void {
        this.node.active = false;
    }

    private rebuild(): void {
        this.node.removeAllChildren();

        // 地图页背景
        const bgSize = ScreenAdapter.fullSize();
        const bgColor = createNode(this.node, 'MapBgColor', 0, 0, bgSize.width, bgSize.height);
        drawRect(bgColor, bgSize.width, bgSize.height, colorFromHex('#3A6BB8'), undefined, 0, 0);
        const bg = createNode(this.node, 'MapBg', 0, 0, bgSize.width, bgSize.height);
        const bgSprite = bg.addComponent(Sprite);
        bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(UI_LAYOUT.map.backgroundPath, (frame) => {
            if (frame) bgSprite.spriteFrame = frame;
        });

        // 顶部条：返回按钮 + LOGO
        const topCfg = UI_LAYOUT.map.topBar;
        const topY = ScreenAdapter.topY(topCfg.topInset);
        this.makeBackButton(ScreenAdapter.leftX(topCfg.leftInset), topY, topCfg.backScale);
        const logoNode = createNode(this.node, 'MapLogo', topCfg.logoX, topY + topCfg.logoYOffset, topCfg.logoWidth, topCfg.logoHeight);
        logoNode.setScale(new Vec3(topCfg.logoScale, topCfg.logoScale, 1));
        const logoSprite = logoNode.addComponent(Sprite);
        logoSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/home/logo_clean_v4', (frame) => {
            if (frame) logoSprite.spriteFrame = frame;
        });

        // 章节滚动区
        this.buildChapterScroll();
    }

    private makeBackButton(x: number, y: number, scale = 1): void {
        const size = UI_LAYOUT.map.topBar.buttonSize;
        const node = createNode(this.node, 'MapBack', x, y, size, size);
        node.setScale(new Vec3(scale, scale, 1));
        node.addComponent(Button);
        bindPressScale(node, 0.9);
        node.on(Node.EventType.TOUCH_END, () => this.handlers?.onBack());

        const sp = node.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/home/icon_back_crisp_128', (frame) => {
            if (frame) sp.spriteFrame = frame;
        });
    }

    /**
     * 章节滚动区。MVP 用 ScrollView 包一个 content，章节卡片纵向排列。
     * 卡片高 380，间距 30，3 章节总高 ~1230，留 buffer。
     */
    private buildChapterScroll(): void {
        const cfg = UI_LAYOUT.map.scroll;
        const cardCfg = UI_LAYOUT.map.card;
        const viewW = ScreenAdapter.contentWidth(cfg.horizontalPadding, cfg.maxWidth, cfg.minWidth);
        const viewH = ScreenAdapter.contentHeight(cfg.verticalPadding, cfg.maxHeight, cfg.minHeight);
        const cardW = Math.max(220, viewW - cfg.cardHorizontalInset);
        const scrollNode = createNode(this.node, 'MapScroll', cfg.x, cfg.y, viewW, viewH);
        const scrollView = scrollNode.addComponent(ScrollView);
        scrollView.vertical = true;
        scrollView.horizontal = false;

        const scrollViewport = createNode(scrollNode, 'view', 0, 0, viewW, viewH);
        scrollViewport.layer = scrollNode.layer;
        const cardCount = this.chapters.length;
        const cardH = Math.round(Math.max(cardCfg.minHeight, Math.min(cardCfg.maxHeight, cardW * cardCfg.heightRatio)));
        const gap = cardCfg.gap;
        const totalH = cardCount * cardH + (cardCount - 1) * gap + 32;

        const content = createNode(scrollViewport, 'content', 0, 0, viewW, totalH);
        let curY = totalH / 2 - cardH / 2 - 16;
        this.chapters.forEach((chapterInfo) => {
            this.buildChapterCard(content, 0, curY, chapterInfo, cardW, cardH);
            curY -= cardH + gap;
        });

        scrollView.content = content;
    }

    private buildChapterCard(parent: Node, x: number, y: number, info: ChapterDisplay, cardW: number, cardH: number): void {
        const cfg = UI_LAYOUT.map.card;
        const card = createNode(parent, `Chapter_${info.chapter.id}`, x, y, cardW, cardH);
        drawRect(card, cardW, cardH, colorFromHex('#5A8FD8', cfg.bgAlpha), colorFromHex('#FFFFFF', 90), 1, cfg.radius);

        const range = info.chapter.levelRange;
        const titleLabel = createLabel(
            card,
            'ChapterTitle',
            CHAPTER_NAMES[info.chapter.id] ?? info.chapter.name,
            0,
            cardH * cfg.titleYRatio,
            cfg.titleFontSize,
            colorFromHex('#FFFFFF'),
            cardW,
            Math.round(cardH * 0.18),
        );
        titleLabel.fontFamily = MAP_FONT_FAMILY;

        const rangeNode = createNode(card, 'RangeCap', 0, cardH * cfg.rangeYRatio, cfg.rangeWidth, cfg.rangeHeight);
        drawRect(rangeNode, cfg.rangeWidth, cfg.rangeHeight, colorFromHex('#FFE9B0'), undefined, 0, cfg.rangeHeight / 2);
        const rangeLabel = createLabel(rangeNode, 'RangeText', `LEVEL ${range[0]}-${range[1]}`, 0, 0, cfg.rangeFontSize, colorFromHex('#7A4A1E'), cfg.rangeWidth, cfg.rangeHeight);
        rangeLabel.fontFamily = MAP_FONT_FAMILY;

        const thumbIds = CHAPTER_THUMB_IMAGES[info.chapter.id] ?? [info.chapter.mapThumbnail ?? info.chapter.backgroundImage];
        const levelCount = Math.max(1, range[1] - range[0] + 1);
        // v1.5.6 规则：
        // 1) 1~20 关（range[0] < 21）：每关 1 缩略图，单行横排（恢复 1.5.x 原版布局）。
        // 2) 21 关之后：每章 5 缩略图，每图代表 2 关（点击进入这一对的第一关，
        //    通关后 LevelFlow 自动接入下一关）。所以 italy 21-30 → 5 图分别对应
        //    21、23、25、27、29，与策划口径一致。
        const groupSize = range[0] >= 21 ? 2 : 1;
        const thumbCount = Math.max(1, Math.ceil(levelCount / groupSize));
        const thumbScale = thumbCount >= 6 ? 0.84 : 1;
        const thumbW = Math.round(cfg.thumbnailWidth * thumbScale);
        const thumbH = Math.round(cfg.thumbnailHeight * thumbScale);
        const thumbGap = Math.round(cfg.thumbnailGap * thumbScale);
        const thumbStartX = -((thumbCount - 1) * (thumbW + thumbGap)) / 2;
        const thumbY = cardH * cfg.thumbnailYRatio;
        for (let i = 0; i < thumbCount; i += 1) {
            const tx = thumbStartX + i * (thumbW + thumbGap);
            const targetLevel = range[0] + i * groupSize;
            const thumbPath = thumbIds[i % thumbIds.length];
            // 调试期：所有缩略图常驻可点（不带锁），方便逐关验难度。
            this.buildThumbnail(card, tx, thumbY, thumbW, thumbH, thumbPath, targetLevel, false);
        }

        if (!info.locked) {
            card.addComponent(Button);
            bindPressScale(card, 0.98);
            card.on(Node.EventType.TOUCH_END, (event: EventTouch) => {
                let cursor: Node | null = event.target as Node | null;
                while (cursor && cursor !== card) {
                    if (cursor.name.startsWith('Thumb_')) return;
                    cursor = cursor.parent;
                }
                const next = Math.min(range[1], Math.max(range[0], info.clearedMaxLevel + 1));
                this.handlers?.onSelectLevel(next);
            });
        }
    }

    private buildThumbnail(
        parent: Node,
        x: number,
        y: number,
        w: number,
        h: number,
        thumbPath: string,
        levelId: LevelId,
        locked: boolean,
    ): void {
        const cfg = UI_LAYOUT.map.card;
        const node = createNode(parent, `Thumb_${Math.round(x)}_${Math.round(y)}`, x, y, w, h);
        drawRect(node, w, h, colorFromHex('#FFFFFF', 235), colorFromHex('#FFFFFF', 235), 1, cfg.radius);

        const innerW = Math.max(8, w * cfg.thumbnailInnerScale);
        const innerH = Math.max(8, h * cfg.thumbnailInnerScale);
        const inner = createNode(node, 'Inner', 0, 0, innerW, innerH);
        const sp = inner.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(thumbPath, (frame) => {
            if (frame) this.applySpriteFrameContain(sp, frame, innerW, innerH);
        });
        const overlay = createNode(node, 'ThumbOverlay', 0, 0, innerW, innerH);
        drawRect(overlay, innerW, innerH, colorFromHex('#2F6BFF', cfg.thumbnailOverlayAlpha), undefined, 0, cfg.radius);

        if (!locked) {
            node.addComponent(Button);
            bindPressScale(node, 0.96);
            node.on(Node.EventType.TOUCH_END, () => {
                this.handlers?.onSelectLevel(levelId);
            });
        }

        if (locked) {
            const veil = createNode(node, 'ThumbLockVeil', 0, 0, innerW, innerH);
            drawRect(veil, innerW, innerH, colorFromHex('#0E1F3D', 145), undefined, 0, cfg.radius);
            const lock = createNode(veil, 'LockIcon', 0, 0, cfg.lockIconSize, cfg.lockIconSize);
            const lockSprite = lock.addComponent(Sprite);
            lockSprite.sizeMode = Sprite.SizeMode.CUSTOM;
            loadSpriteFrameFromResources('art/ui/map/icon_lock', (frame) => {
                if (frame) lockSprite.spriteFrame = frame;
            });
        }
    }

    private applySpriteFrameContain(sprite: Sprite, frame: SpriteFrame, maxWidth: number, maxHeight: number): void {
        sprite.spriteFrame = frame;
        const original = frame.originalSize;
        const sourceWidth = Math.max(1, original.width || maxWidth);
        const sourceHeight = Math.max(1, original.height || maxHeight);
        const scale = Math.min(maxWidth / sourceWidth, maxHeight / sourceHeight);
        ensureTransform(sprite.node, sourceWidth * scale, sourceHeight * scale);
    }
}
