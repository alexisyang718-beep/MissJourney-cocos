import { _decorator, Button, Color, Component, Label, Node, Sprite, Tween, UIOpacity, UITransform, Vec3, director, game, tween } from 'cc';
import { APP_VERSION } from '../../core/Constants';
import { EventKeys } from '../../core/EventKeys';
import { LevelId } from '../../core/Types';
import { ChapterRepository } from '../../data/repositories/ChapterRepository';
import { ProgressRepository } from '../../data/repositories/ProgressRepository';
import { ChapterModel } from '../../data/models/ChapterModel';
import { HomeView } from '../../ui/home/HomeView';
import { LevelSelectView } from '../../ui/level-select/LevelSelectView';
import { SettingsModal } from '../../ui/common/SettingsModal';
import { ProfileModal } from '../../ui/common/ProfileModal';
import { ScreenAdapter } from '../../ui/common/ScreenAdapter';
import { bindPressScale, createNode, drawRect, loadSpriteFrameFromResources } from '../../ui/common/UiFactory';
import { ShopView } from '../../ui/shop/ShopView';
import { LevelFlowController } from './LevelFlowController';

const { ccclass } = _decorator;

const CHAPTER_START_PAGES = {
    france: { rootName: 'ParisStartRoot', levelId: 1, questionColor: 'pink' },
    argentina: { rootName: 'ElCalafateStartRoot', levelId: 5, questionColor: 'blue' },
    sweden: { rootName: 'StockholmStartRoot', levelId: 10, questionColor: 'blue' },
    usa: { rootName: 'NewYorkStartRoot', levelId: 15, questionColor: 'green' },
} as const;

type ChapterStartId = keyof typeof CHAPTER_START_PAGES;

const CHAPTER_START_BY_LEVEL: Record<number, ChapterStartId> = {
    1: 'france',
    5: 'argentina',
    10: 'sweden',
    15: 'usa',
};

const CHAPTER_END_PAGES = {
    france: { rootName: 'ParisEndRoot', completedLevelId: 4, nextStart: 'argentina' },
    argentina: { rootName: 'ElCalafateEndRoot', completedLevelId: 9, nextStart: 'sweden' },
    sweden: { rootName: 'StockholmEndRoot', completedLevelId: 14, nextStart: 'usa' },
    usa: { rootName: 'NewYorkEndRoot', completedLevelId: 20, nextStart: null },
} as const;

type ChapterEndId = keyof typeof CHAPTER_END_PAGES;

const CHAPTER_END_BY_LEVEL: Record<number, ChapterEndId> = {
    4: 'france',
    9: 'argentina',
    14: 'sweden',
    20: 'usa',
};

type AppScene = 'home' | 'map' | 'chapterStart' | 'chapterEnd' | 'game';

/**
 * v1.5：App 顶层流程控制器。
 * 职责：管理 Home / Map / Game 三个场景的切换；持有 SettingsModal 单例。
 *
 * 接管说明：
 * - 旧版 Main.scene 直接挂 LevelFlowController，启动即进游戏。
 * - 新版 Main.scene 改挂 AppFlowController，由它创建 LevelFlow 子节点，并按场景切换。
 *
 * 节点结构：
 *   GameRoot (this.node)
 *     ├── HomeRoot       (HomeView)        — sibling 10
 *     ├── MapRoot        (LevelSelectView) — sibling 20
 *     ├── GameRoot       (LevelFlowController) — sibling 30
 *     └── SettingsRoot   (SettingsModal)   — sibling 50（最上层弹窗）
 */
@ccclass('AppFlowController')
export class AppFlowController extends Component {
    private homeRoot!: Node;
    private mapRoot!: Node;
    private gameRoot!: Node;
    private settingsRoot!: Node;

    private homeView!: HomeView;
    private mapView!: LevelSelectView;
    private gameFlow!: LevelFlowController;
    private settingsModal!: SettingsModal;
    private profileModal!: ProfileModal;
    private profileRoot!: Node;
    private shopRoot!: Node;
    private shopView!: ShopView;
    private chapterStartRoots: Partial<Record<ChapterStartId, Node>> = {};
    private chapterEndRoots: Partial<Record<ChapterEndId, Node>> = {};
    private boundChapterStartRoots = new Set<ChapterStartId>();
    private boundChapterEndRoots = new Set<ChapterEndId>();

    private currentScene: AppScene = 'home';
    private fpsLabel: Label | null = null;
    private fpsFrames = 0;
    private fpsLastTime = 0;

    protected onEnable(): void {
        ScreenAdapter.onResize(this.handleResize, this);
    }

    protected onDisable(): void {
        ScreenAdapter.offResize(this.handleResize, this);
    }

    protected start(): void {
        ScreenAdapter.applyFullscreen(this.node);
        this.buildSceneRoots();
        this.buildFpsOverlay();
        void this.boot();
    }

    protected update(): void {
        if (!this.fpsLabel || !this.fpsLabel.isValid) return;
        this.fpsFrames++;
        const now = game.totalTime;
        const elapsed = now - this.fpsLastTime;
        if (elapsed >= 1000) {
            const fps = Math.round(this.fpsFrames * 1000 / elapsed);
            this.fpsLabel.string = `${APP_VERSION}  ${fps}fps`;
            this.fpsFrames = 0;
            this.fpsLastTime = now;
        }
    }

    private getUiHost(): Node {
        return this.node.parent ?? this.node;
    }

    private isSceneAuthoredLayoutRoot(root: Node): boolean {
        if (root.name === 'HomeRoot') {
            return !!root.getChildByName('HomeBg') && !!root.getChildByName('PlayButton');
        }
        if (root.name === 'MapRoot') {
            return !!root.getChildByName('MapBack') && !!root.getChildByName('ParisBook');
        }
        if (Object.values(CHAPTER_START_PAGES).some((page) => page.rootName === root.name)) {
            return !!root.getChildByName('StartBg')
                && !!root.getChildByName('StartBack')
                && !!root.getChildByName('StartButton');
        }
        if (Object.values(CHAPTER_END_PAGES).some((page) => page.rootName === root.name)) {
            return !!root.getChildByName('EndBg')
                && !!root.getChildByName('EndNextButton');
        }
        return false;
    }

    private handleResize = (): void => {
        ScreenAdapter.applyFullscreen(this.node);
        [this.homeRoot, this.mapRoot, ...Object.values(this.chapterStartRoots), ...Object.values(this.chapterEndRoots), this.gameRoot, this.settingsRoot, this.profileRoot, this.shopRoot]
            .filter(Boolean)
            .forEach((root) => {
                if (this.isSceneAuthoredLayoutRoot(root)) return;
                ScreenAdapter.applyFullscreen(root);
            });
    };

    private getOrCreateFullscreenRoot(name: string): Node {
        const host = this.getUiHost();
        const existing = host.getChildByName(name);
        if (existing) {
            if (!this.isSceneAuthoredLayoutRoot(existing)) {
                ScreenAdapter.applyFullscreen(existing);
            }
            return existing;
        }
        return ScreenAdapter.createFullscreenNode(host, name);
    }

    private buildSceneRoots(): void {
        this.homeRoot = this.getOrCreateFullscreenRoot('HomeRoot');
        this.homeRoot.setSiblingIndex(10);
        this.homeView = this.homeRoot.getComponent(HomeView) ?? this.homeRoot.addComponent(HomeView);

        this.mapRoot = this.getOrCreateFullscreenRoot('MapRoot');
        this.mapRoot.setSiblingIndex(20);
        this.mapView = this.mapRoot.getComponent(LevelSelectView) ?? this.mapRoot.addComponent(LevelSelectView);

        (Object.keys(CHAPTER_START_PAGES) as ChapterStartId[]).forEach((chapterId, index) => {
            const root = this.getOrCreateFullscreenRoot(CHAPTER_START_PAGES[chapterId].rootName);
            root.setSiblingIndex(24 + index);
            root.active = false;
            this.chapterStartRoots[chapterId] = root;
        });
        (Object.keys(CHAPTER_END_PAGES) as ChapterEndId[]).forEach((chapterId, index) => {
            const root = this.getOrCreateFullscreenRoot(CHAPTER_END_PAGES[chapterId].rootName);
            root.setSiblingIndex(28 + index);
            root.active = false;
            this.chapterEndRoots[chapterId] = root;
        });

        this.gameRoot = this.getOrCreateFullscreenRoot('GameRoot');
        this.gameRoot.setSiblingIndex(40);
        this.gameFlow = this.gameRoot.getComponent(LevelFlowController) ?? this.gameRoot.addComponent(LevelFlowController);
        this.gameFlow.setAutoBoot(false);
        this.gameFlow.setReturnHomeHandler(() => this.goHome());
        this.gameFlow.setChapterStartHandler((levelId) => { void this.goChapterStartByLevel(levelId); });
        this.gameFlow.setChapterEndHandler((levelId) => { void this.goChapterEndByLevel(levelId); });

        this.settingsRoot = this.getOrCreateFullscreenRoot('SettingsRoot');
        this.settingsRoot.setSiblingIndex(50);
        this.settingsModal = this.settingsRoot.getComponent(SettingsModal) ?? this.settingsRoot.addComponent(SettingsModal);
        this.settingsRoot.active = false;

        this.profileRoot = this.getOrCreateFullscreenRoot('ProfileRoot');
        this.profileRoot.setSiblingIndex(51);
        this.profileModal = this.profileRoot.getComponent(ProfileModal) ?? this.profileRoot.addComponent(ProfileModal);
        this.profileRoot.active = false;

        this.shopRoot = this.getOrCreateFullscreenRoot('ShopRoot');
        this.shopRoot.setSiblingIndex(52);
        this.shopView = this.shopRoot.getComponent(ShopView) ?? this.shopRoot.addComponent(ShopView);
        this.shopRoot.active = false;
    }

    private async boot(): Promise<void> {
        // 预加载章节，避免首次进 Map 时白屏
        await ChapterRepository.loadAll();
        this.bindHome();
        this.bindMap();
        this.bindChapterStartPages();
        this.bindChapterEndPages();
        // 监听全局设置/商城入口
        director.on(EventKeys.AppOpenSettings, this.openSettings, this);
        director.on(EventKeys.AppOpenShop, this.openShop, this);
        this.goHome();
    }

    protected onDestroy(): void {
        director.off(EventKeys.AppOpenSettings, this.openSettings, this);
        director.off(EventKeys.AppOpenShop, this.openShop, this);
    }

    // ----- 全局 FPS 浮层（所有页面可见） -----
    private buildFpsOverlay(): void {
        const container = new Node('FpsOverlay');
        this.getUiHost().addChild(container);
        container.setSiblingIndex(9999);

        const uiTransform = container.addComponent(UITransform);
        uiTransform.setAnchorPoint(0, 0);

        const label = container.addComponent(Label);
        label.string = `${APP_VERSION}  --fps`;
        label.fontSize = 20;
        label.lineHeight = 24;
        label.fontFamily = 'Comic Sans MS';
        label.isBold = true;
        label.color = new Color(255, 255, 255, 220);
        label.overflow = Label.Overflow.NONE;

        const x = ScreenAdapter.leftX(14);
        const y = ScreenAdapter.bottomY(10);
        container.setPosition(x, y, 0);

        this.fpsLabel = label;
        this.fpsLastTime = game.totalTime;
    }

    private bindHome(): void {
        this.homeView.bind({
            onPlay: (levelId) => { void this.requestStartLevel(levelId); },
            onOpenMap: () => this.goMap(),
            onOpenSettings: () => this.openSettings(),
            onShop: () => this.openShop(),
            onOpenProfile: () => this.openProfile(),
        });
    }

    private bindMap(): void {
        this.mapView.bind({
            onBack: () => this.goHome(),
            onSelectLevel: (levelId) => { void this.requestStartLevel(levelId); },
            onOpenChapterStart: (chapterId) => { void this.goChapterStart(chapterId); },
        });
    }

    private bindChapterStartPages(): void {
        (Object.keys(CHAPTER_START_PAGES) as ChapterStartId[]).forEach((chapterId) => this.bindChapterStartPage(chapterId));
    }

    private bindChapterEndPages(): void {
        (Object.keys(CHAPTER_END_PAGES) as ChapterEndId[]).forEach((chapterId) => this.bindChapterEndPage(chapterId));
    }

    private bindChapterStartPage(chapterId: ChapterStartId): void {
        const root = this.chapterStartRoots[chapterId];
        if (!root) return;
        this.ensureChapterStartQuestion(chapterId);
        if (this.boundChapterStartRoots.has(chapterId)) return;
        const startLevel = CHAPTER_START_PAGES[chapterId].levelId;
        this.bindSceneButton(root.getChildByName('StartBack'), () => { void this.goMap(); }, 0.9);
        this.bindSceneButton(root.getChildByName('StartButton'), () => { void this.startLevel(startLevel); }, 0.94);
        this.bindSceneButton(root.getChildByName('StartQuestion'), () => { void this.startLevel(startLevel); }, 0.94);
        this.boundChapterStartRoots.add(chapterId);
    }

    private ensureChapterStartQuestion(chapterId: ChapterStartId): void {
        const root = this.chapterStartRoots[chapterId];
        if (!root) return;
        const size = 420;
        const existing = root.getChildByName('StartQuestion');
        const question = existing ?? createNode(root, 'StartQuestion', 0, 0, size, size);
        if (!existing) {
            question.setPosition(0, 0, 0);
            question.setSiblingIndex(Math.min(1, root.children.length - 1));
            const transform = question.getComponent(UITransform) ?? question.addComponent(UITransform);
            transform.setContentSize(size, size);
        }
        const sprite = question.getComponent(Sprite) ?? question.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        const color = CHAPTER_START_PAGES[chapterId].questionColor;
        loadSpriteFrameFromResources(`newtheme/bg/question_${color}`, (frame) => {
            if (frame && sprite.isValid) sprite.spriteFrame = frame;
        });
    }

    private startQuestionFloat(chapterId: ChapterStartId): void {
        const question = this.chapterStartRoots[chapterId]?.getChildByName('StartQuestion');
        if (!question) return;
        const state = question as Node & { __floatBase?: Vec3 };
        state.__floatBase ??= question.position.clone();
        const base = state.__floatBase.clone();
        Tween.stopAllByTarget(question);
        question.setPosition(base);
        tween(question)
            .repeatForever(
                tween()
                    .to(0.85, { position: new Vec3(base.x, base.y + 18, base.z) })
                    .to(0.85, { position: base }),
            )
            .start();
    }

    private stopQuestionFloat(root: Node | null | undefined): void {
        const question = root?.getChildByName('StartQuestion');
        if (!question) return;
        Tween.stopAllByTarget(question);
        const base = (question as Node & { __floatBase?: Vec3 }).__floatBase;
        if (base) question.setPosition(base);
    }

    private bindChapterEndPage(chapterId: ChapterEndId): void {
        const root = this.chapterEndRoots[chapterId];
        if (!root) return;
        this.ensureChapterEndButtonText(root);
        if (this.boundChapterEndRoots.has(chapterId)) return;
        this.bindSceneButton(root.getChildByName('EndNextButton') ?? root.getChildByName('EndButton'), () => { void this.continueFromChapterEnd(chapterId); }, 0.94);
        this.boundChapterEndRoots.add(chapterId);
    }

    private ensureChapterEndButtonText(root: Node): void {
        const setText = (path: string, text: string): void => {
            const parts = path.split('/');
            let node: Node | null = root;
            parts.forEach((part) => { node = node?.getChildByName(part) ?? null; });
            const label = node?.getComponent(Label);
            if (label) label.string = text;
        };
        setText('EndNextButton/EndNextText', 'NEXT CHAPTER');
    }

    private bindSceneButton(node: Node | null, onClick: () => void, pressedScale: number): void {
        if (!node) return;
        if (!node.getComponent(Button)) node.addComponent(Button);
        bindPressScale(node, pressedScale);
        node.on(Node.EventType.TOUCH_END, onClick);
    }

    private playChapterEndReveal(root: Node): void {
        root.getChildByName('EndRevealWipe')?.destroy();
        root.getChildByName('EndPageFlipShadow')?.destroy();

        const state = root as Node & {
            __chapterEndBasePosition?: Vec3;
            __chapterEndBaseScale?: Vec3;
            __chapterEndBaseAngle?: number;
        };
        state.__chapterEndBasePosition ??= root.position.clone();
        state.__chapterEndBaseScale ??= root.scale.clone();
        state.__chapterEndBaseAngle ??= root.angle;

        const basePosition = state.__chapterEndBasePosition.clone();
        const baseScale = state.__chapterEndBaseScale.clone();
        const baseAngle = state.__chapterEndBaseAngle;
        const transform = root.getComponent(UITransform);
        const size = transform?.contentSize ?? ScreenAdapter.fullSize();
        const width = Math.max(1, size.width);
        const height = Math.max(1, size.height);

        Tween.stopAllByTarget(root);
        root.setPosition(basePosition.x + width * 0.48, basePosition.y, basePosition.z);
        root.setScale(baseScale.x * 0.06, baseScale.y * 1.02, baseScale.z);
        root.angle = baseAngle - 2.5;

        const shadow = createNode(root, 'EndPageFlipShadow', -width * 0.18, 0, width, height + 160);
        shadow.setSiblingIndex(9999);
        drawRect(shadow, width, height + 160, new Color(0, 0, 0, 135), undefined, 0, 0);
        const opacity = shadow.addComponent(UIOpacity);
        opacity.opacity = 180;

        tween(root)
            .to(0.16, {
                position: new Vec3(basePosition.x + width * 0.16, basePosition.y, basePosition.z),
                scale: new Vec3(baseScale.x * 0.46, baseScale.y * 1.015, baseScale.z),
                angle: baseAngle + 1.2,
            }, { easing: 'quadOut' })
            .to(0.36, {
                position: basePosition,
                scale: baseScale,
                angle: baseAngle,
            }, { easing: 'backOut' })
            .call(() => {
                root.setPosition(basePosition);
                root.setScale(baseScale);
                root.angle = baseAngle;
            })
            .start();

        tween(opacity)
            .delay(0.08)
            .to(0.42, { opacity: 0 }, { easing: 'quadOut' })
            .call(() => {
                if (shadow.isValid) shadow.destroy();
            })
            .start();
    }

    private hideChapterPages(): void {
        Object.values(this.chapterStartRoots).forEach((root) => {
            this.stopQuestionFloat(root);
            if (root) root.active = false;
        });
        Object.values(this.chapterEndRoots).forEach((root) => {
            if (!root) return;
            Tween.stopAllByTarget(root);
            root.getChildByName('EndRevealWipe')?.destroy();
            root.getChildByName('EndPageFlipShadow')?.destroy();
            const state = root as Node & {
                __chapterEndBasePosition?: Vec3;
                __chapterEndBaseScale?: Vec3;
                __chapterEndBaseAngle?: number;
            };
            if (state.__chapterEndBasePosition) root.setPosition(state.__chapterEndBasePosition);
            if (state.__chapterEndBaseScale) root.setScale(state.__chapterEndBaseScale);
            if (state.__chapterEndBaseAngle !== undefined) root.angle = state.__chapterEndBaseAngle;
            root.active = false;
        });
    }

    /**
     * 调试模式 — 首页关卡按钮永远显示「关卡 1」。
     * 上线前置 false，让玩家从已通关的下一关开始。
     */
    private static readonly HOME_DEBUG_FORCE_LEVEL_1 = true;
    /** v1.5.3：同事 D 关卡已扩到 1-20，首页/进度封顶同步改为 20。 */
    private static readonly HOME_LEVEL_MAX = 100;
    /** v1.5.3：地图章节按 chapters.json 的 unlockAfterLevel 正常解锁。
     *  调试期：true → 所有章节常驻解锁，方便逐关验难度。上线前置 false。 */
    private static readonly DEBUG_UNLOCK_ALL_CHAPTERS = true;

    private async goHome(): Promise<void> {
        this.currentScene = 'home';
        // 销毁 game runtime 释放资源
        this.gameFlow.teardown();
        this.gameRoot.active = false;
        this.mapRoot.active = false;
        this.hideChapterPages();
        this.homeRoot.active = true;

        let nextLevelId: LevelId;
        if (AppFlowController.HOME_DEBUG_FORCE_LEVEL_1) {
            nextLevelId = 1;
        } else {
            // 计算"当前应玩"关卡 = maxClearedLevelId + 1，封顶取已配关卡最大值
            const progress = ProgressRepository.load();
            nextLevelId = Math.max(1, Math.min(AppFlowController.HOME_LEVEL_MAX, progress.maxClearedLevelId + 1));
        }
        this.homeView.show(nextLevelId);
    }

    private async goMap(): Promise<void> {
        this.currentScene = 'map';
        this.gameFlow.teardown();
        this.gameRoot.active = false;
        this.homeRoot.active = false;
        this.hideChapterPages();
        this.mapRoot.active = true;

        const chapters = await ChapterRepository.loadAll();
        const progress = ProgressRepository.load();
        const cleared = progress.maxClearedLevelId;
        const display = chapters.map((chapter: ChapterModel) => {
            // 章节锁定规则：unlockAfterLevel 配置时，需通关该关后才解锁；开发预览时临时全解锁。
            const locked = !AppFlowController.DEBUG_UNLOCK_ALL_CHAPTERS
                && chapter.unlockAfterLevel != null
                && cleared < chapter.unlockAfterLevel;
            const inChapterCleared = Math.min(chapter.levelRange[1], Math.max(chapter.levelRange[0] - 1, cleared));
            return { chapter, locked, clearedMaxLevel: inChapterCleared };
        });
        this.mapView.setChapters(display);
        this.mapView.show();
    }

    private async goChapterStart(chapterId: string): Promise<void> {
        if (!(chapterId in CHAPTER_START_PAGES)) return;
        await this.goChapterStartById(chapterId as ChapterStartId);
    }

    private async goChapterStartByLevel(levelId: LevelId): Promise<void> {
        const chapterId = CHAPTER_START_BY_LEVEL[levelId];
        if (!chapterId) {
            await this.startLevel(levelId);
            return;
        }
        await this.goChapterStartById(chapterId);
    }

    private async goChapterStartById(id: ChapterStartId): Promise<void> {
        const root = this.chapterStartRoots[id];
        if (!root) return;
        this.currentScene = 'chapterStart';
        this.gameFlow.teardown();
        this.gameRoot.active = false;
        this.homeRoot.active = false;
        this.mapRoot.active = false;
        this.hideChapterPages();
        root.active = true;
        this.bindChapterStartPage(id);
        this.startQuestionFloat(id);
    }

    private async goChapterEndByLevel(levelId: LevelId): Promise<void> {
        const chapterId = CHAPTER_END_BY_LEVEL[levelId];
        if (!chapterId) {
            await this.startLevel(levelId + 1);
            return;
        }
        await this.goChapterEndById(chapterId);
    }

    private async goChapterEndById(id: ChapterEndId): Promise<void> {
        const root = this.chapterEndRoots[id];
        if (!root) return;
        this.currentScene = 'chapterEnd';
        this.gameFlow.teardown();
        this.gameRoot.active = false;
        this.homeRoot.active = false;
        this.mapRoot.active = false;
        this.hideChapterPages();
        root.active = true;
        this.bindChapterEndPage(id);
        this.playChapterEndReveal(root);
    }

    private async continueFromChapterEnd(id: ChapterEndId): Promise<void> {
        const nextStart = CHAPTER_END_PAGES[id].nextStart;
        if (nextStart) {
            await this.goChapterStartById(nextStart);
            return;
        }
        await this.goMap();
    }

    private async requestStartLevel(levelId: LevelId): Promise<void> {
        const chapterId = CHAPTER_START_BY_LEVEL[levelId];
        if (chapterId) {
            await this.goChapterStartById(chapterId);
            return;
        }
        await this.startLevel(levelId);
    }

    private async startLevel(levelId: LevelId): Promise<void> {
        this.currentScene = 'game';
        this.homeRoot.active = false;
        this.mapRoot.active = false;
        this.hideChapterPages();
        this.gameRoot.active = true;
        this.gameFlow.teardown();
        await this.gameFlow.boot(levelId);
    }

    private openSettings(): void {
        this.settingsRoot.active = true;
        this.settingsModal.show({
            onClose: () => {
                this.settingsModal.hide();
                this.settingsRoot.active = false;
            },
        });
    }

    private openProfile(): void {
        this.profileRoot.active = true;
        this.profileModal.show({
            onClose: () => {
                this.profileModal.hide();
                this.profileRoot.active = false;
                // 关闭后重新刷首页头像（ProfileStore 已在弹窗内 save）
                this.homeView.refreshAvatar();
            },
        });
    }

    private openShop(): void {
        this.shopRoot.active = true;
        this.shopView.show({
            onClose: () => {
                this.shopView.hide();
                this.shopRoot.active = false;
            },
        });
    }
}
