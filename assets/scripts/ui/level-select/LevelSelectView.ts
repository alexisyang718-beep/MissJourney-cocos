import { _decorator, Button, Component, Node, ScrollView, Sprite, view } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { LevelId } from '../../core/Types';
import { ChapterModel } from '../../data/models/ChapterModel';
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

        // 蓝色背景
        const bg = createNode(this.node, 'MapBg', 0, 0, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        drawRect(bg, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight, colorFromHex('#3A6BB8'), undefined, 0, 0);

        // 顶部条：返回按钮 + LOGO
        const topY = view.getVisibleSize().height / 2 - 150;   // v1.5.7：安全缝 120→150 进一步避让刘海
        const edgeX = view.getVisibleSize().width / 2 - 70;   // 适配窄屏
        this.makeBackButton(-edgeX, topY);
        const logoNode = createNode(this.node, 'MapLogo', 0, topY, 380, 100);
        const logoSprite = logoNode.addComponent(Sprite);
        logoSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/logo', (frame) => {
            if (frame) logoSprite.spriteFrame = frame;
        });

        // 章节滚动区
        this.buildChapterScroll();
    }

    private makeBackButton(x: number, y: number): void {
        const radius = 38;
        const node = createNode(this.node, 'MapBack', x, y, radius * 2 + 12, radius * 2 + 12);
        node.addComponent(Button);
        bindPressScale(node, 0.9);
        node.on(Node.EventType.TOUCH_END, () => this.handlers?.onBack());
        drawCircle(createNode(node, 'Shadow', 0, -3), radius, colorFromHex('#1F2A50', 130));
        drawCircle(node, radius, colorFromHex('#3D4E78', 230), colorFromHex('#FFFFFF', 200), 2);

        const iconNode = createNode(node, 'Icon', 0, 2, 44, 44);
        const sp = iconNode.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        sp.color = colorFromHex('#FFFFFF');
        loadSpriteFrameFromResources('art/ui/hud_back', (frame) => {
            if (frame) sp.spriteFrame = frame;
        });
    }

    /**
     * 章节滚动区。MVP 用 ScrollView 包一个 content，章节卡片纵向排列。
     * 卡片高 380，间距 30，3 章节总高 ~1230，留 buffer。
     */
    private buildChapterScroll(): void {
        const viewW = 980;
        const viewH = 1500;
        // 滚动视图主体（中心 y 略偏下，不挡顶部）
        const scrollNode = createNode(this.node, 'MapScroll', 0, -80, viewW, viewH);
        const scrollView = scrollNode.addComponent(ScrollView);
        scrollView.vertical = true;
        scrollView.horizontal = false;

        // ScrollView 需要 view 子节点（mask 区）和 content 子节点
        const view = createNode(scrollNode, 'view', 0, 0, viewW, viewH);
        view.layer = scrollNode.layer;
        // mask 简化：直接用 UITransform 做裁切边界
        const cardCount = this.chapters.length;
        const cardH = 380;
        const gap = 30;
        const totalH = cardCount * cardH + (cardCount - 1) * gap + 60;

        const content = createNode(view, 'content', 0, 0, viewW, totalH);
        // ScrollView 默认从 content 顶部开始，我们手工把每张卡放在合适位置
        // 设计坐标系：content 中心(0,0)，向上 y 增大
        // 顶部第一张卡片中心 y = totalH/2 - cardH/2 - 30
        let curY = totalH / 2 - cardH / 2 - 30;
        this.chapters.forEach((chapterInfo) => {
            this.buildChapterCard(content, 0, curY, chapterInfo);
            curY -= cardH + gap;
        });

        scrollView.content = content;
    }

    private buildChapterCard(parent: Node, x: number, y: number, info: ChapterDisplay): void {
        const cardW = 920;
        const cardH = 360;
        const card = createNode(parent, `Chapter_${info.chapter.id}`, x, y, cardW, cardH);

        // 卡片底（半透明浅蓝）
        drawRect(card, cardW, cardH, colorFromHex('#5A8FD8', 230), colorFromHex('#FFFFFF', 200), 3, 28);

        // 章节标题
        createLabel(
            card,
            'ChapterTitle',
            `${info.chapter.flagEmoji ?? ''} ${info.chapter.name}`,
            0,
            120,
            48,
            colorFromHex('#FFFFFF'),
            cardW,
            70,
        );
        // 关卡范围胶囊
        const rangeNode = createNode(card, 'RangeCap', 0, 50, 280, 56);
        drawRect(rangeNode, 280, 56, colorFromHex('#FFE9B0'), colorFromHex('#A57833'), 2, 28);
        const range = info.chapter.levelRange;
        createLabel(rangeNode, 'RangeText', `关卡 ${range[0]}-${range[1]}`, 0, 0, 28, colorFromHex('#7A4A1E'), 280, 56);

        // 缩略图（5 张并排，已通关彩色，未通关灰色 + 锁）
        const thumbStartX = -cardW / 2 + 110;
        const thumbW = 130;
        const thumbH = 140;
        const thumbGap = 30;
        const thumbY = -90;
        const sampleCount: number = 5;
        // 章节 → 地标缩略图索引映射（从 chap1/2 中精选）
        // chap1_010 巴黎钟楼 / chap1_011 罗马斗兽场 / chap1_009 红屋顶 / chap1_001 瀑布 / chap1_028 白教堂
        // chap1_034 北极冰川 / chap1_028 山谷 / chap1_038 海湾 / chap1_004 富士山 / chap1_017 哥特教堂
        // chap2_055 富士山 / chap2_004 自由女神 / chap2_046 比萨斜塔 / chap2_058 新天鹅堡 / chap2_009 红屋小镇
        const thumbIdsByChapter: Record<string, string[]> = {
            france: ['art/ui/map/chap1_010', 'art/ui/map/chap1_011', 'art/ui/map/chap1_009', 'art/ui/map/chap1_017', 'art/ui/map/chap1_023'],
            argentina: ['art/ui/map/chap1_001', 'art/ui/map/chap1_016', 'art/ui/map/chap1_021', 'art/ui/map/chap1_024', 'art/ui/map/chap1_036'],
            sweden: ['art/ui/map/chap1_034', 'art/ui/map/chap1_007', 'art/ui/map/chap2_004', 'art/ui/map/chap2_058', 'art/ui/map/chap2_046'],
        };
        const thumbIds = thumbIdsByChapter[info.chapter.id] ?? [];

        // 该章节内 5 个采样关卡：均匀分布
        const span = range[1] - range[0];
        for (let i = 0; i < sampleCount; i += 1) {
            const t = sampleCount === 1 ? 0 : i / (sampleCount - 1);
            const sampleLevelId = range[0] + Math.round(span * t);
            const cleared = sampleLevelId <= info.clearedMaxLevel;
            const locked = info.locked;
            const tx = thumbStartX + i * (thumbW + thumbGap);
            const thumbPath = thumbIds[i] ?? info.chapter.mapThumbnail ?? info.chapter.backgroundImage;
            this.buildThumbnail(card, tx, thumbY, thumbW, thumbH, thumbPath, sampleLevelId, locked, cleared);
        }

        // 整张卡可点：锁定时只 toast，解锁时进入章节首关
        if (!info.locked) {
            card.addComponent(Button);
            bindPressScale(card, 0.98);
            card.on(Node.EventType.TOUCH_END, () => {
                // 进入该章节"当前应玩"的关卡：clearedMaxLevel + 1，但不能超过 levelRange[1]
                const next = Math.min(range[1], Math.max(range[0], info.clearedMaxLevel + 1));
                this.handlers?.onSelectLevel(next);
            });
        } else {
            // 锁定章节做半透明遮罩
            const veil = createNode(card, 'LockedVeil', 0, 0, cardW, cardH);
            drawRect(veil, cardW, cardH, colorFromHex('#0E1F3D', 180), undefined, 0, 28);
            createLabel(veil, 'LockedText', '🔒 锁定', 0, 0, 60, colorFromHex('#FFFFFF', 240), cardW, cardH);
        }
    }

    private buildThumbnail(
        parent: Node,
        x: number,
        y: number,
        w: number,
        h: number,
        thumbPath: string,
        sampleLevelId: LevelId,
        locked: boolean,
        cleared: boolean,
    ): void {
        const node = createNode(parent, `Thumb_${sampleLevelId}`, x, y, w, h);
        drawRect(node, w, h, colorFromHex('#FFFFFF', 230), colorFromHex('#2C3D6E', 200), 2, 16);

        // 缩略图（按章节预设的精选地标）
        const inner = createNode(node, 'Inner', 0, 6, w - 16, h - 36);
        const sp = inner.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(thumbPath, (frame) => {
            if (frame) sp.spriteFrame = frame;
        });

        // 锁定/未通关：盖灰色遮罩
        if (locked || !cleared) {
            const veil = createNode(node, 'ThumbVeil', 0, 6, w - 16, h - 36);
            drawRect(veil, w - 16, h - 36, colorFromHex('#000000', locked ? 160 : 80), undefined, 0, 8);
            if (locked) {
                createLabel(veil, 'Lock', '🔒', 0, 0, 44, colorFromHex('#FFFFFF', 240), w, h);
            }
        }

        // 底部关号
        createLabel(node, 'LevelNum', String(sampleLevelId), 0, -h / 2 + 18, 22, colorFromHex('#2C3D6E'), w, 32);

        // 已通关角标
        if (cleared) {
            const badge = createNode(node, 'Cleared', w / 2 - 18, h / 2 - 18, 36, 36);
            drawCircle(badge, 16, colorFromHex('#5DBE3F'), colorFromHex('#FFFFFF'), 2);
            createLabel(badge, 'Check', '✓', 0, 1, 22, colorFromHex('#FFFFFF'), 36, 36);
        }
    }
}
