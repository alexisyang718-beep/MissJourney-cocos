import { _decorator, Button, Color, Component, Game, Label, Node, Sprite, Tween, UIOpacity, UITransform, Vec3, director, game, tween } from 'cc';
import { EventKeys } from '../../core/EventKeys';
import { LevelId } from '../../core/Types';
import { ProgressRepository } from '../../data/repositories/ProgressRepository';
import { HomeView } from '../../ui/home/HomeView';
import { SettingsModal } from '../../ui/common/SettingsModal';
import { ProfileModal } from '../../ui/common/ProfileModal';
import { ScreenAdapter } from '../../ui/common/ScreenAdapter';
import { bindPressScale, createNode, drawRect, loadSpriteFrameFromResources } from '../../ui/common/UiFactory';
import { ShopView } from '../../ui/shop/ShopView';
import { AnalyticsManager, type LevelStartSource } from '../../analytics/AnalyticsManager';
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

type AppScene = 'home' | 'chapterStart' | 'chapterEnd' | 'game';

/**
 * v1.5：App 顶层流程控制器。
 * 职责：管理 Home / Chapter / Game 场景切换；持有 SettingsModal 单例。
 *
 * 接管说明：
 * - 旧版 Main.scene 直接挂 LevelFlowController，启动即进游戏。
 * - 新版 Main.scene 改挂 AppFlowController，由它创建 LevelFlow 子节点，并按场景切换。
 *
 * 节点结构：
 *   GameRoot (this.node)
 *     ├── HomeRoot       (HomeView)        — sibling 10
 *     ├── GameRoot       (LevelFlowController) — sibling 30
 *     └── SettingsRoot   (SettingsModal)   — sibling 50（最上层弹窗）
 */
@ccclass('AppFlowController')
export class AppFlowController extends Component {
    private homeRoot!: Node;
    private gameRoot!: Node;
    private settingsRoot!: Node;

    private homeView!: HomeView;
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

    protected onEnable(): void {
        ScreenAdapter.onResize(this.handleResize, this);
    }

    protected onDisable(): void {
        ScreenAdapter.offResize(this.handleResize, this);
    }

    protected start(): void {
        // 埋点初始化：冷启动 app_start + 前台/后台生命周期监听（session_end / 新会话）
        AnalyticsManager.instance.trackAppStart();
        game.on(Game.EVENT_HIDE, this.handleGameHide, this);
        game.on(Game.EVENT_SHOW, this.handleGameShow, this);
        ScreenAdapter.applyFullscreen(this.node);
        this.buildSceneRoots();
        void this.boot();
    }

    private handleGameHide = (): void => {
        AnalyticsManager.instance.trackSessionEnd();
    };

    private handleGameShow = (): void => {
        AnalyticsManager.instance.resumeSession();
    };

    private getUiHost(): Node {
        return this.node.parent ?? this.node;
    }

    private isSceneAuthoredLayoutRoot(root: Node): boolean {
        if (root.name === 'HomeRoot') {
            return !!root.getChildByName('HomeBg') && !!root.getChildByName('PlayButton');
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
        [this.homeRoot, ...Object.values(this.chapterStartRoots), ...Object.values(this.chapterEndRoots), this.gameRoot, this.settingsRoot, this.profileRoot, this.shopRoot]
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

        this.getUiHost().getChildByName('MapRoot')?.destroy();

        (Object.keys(CHAPTER_START_PAGES) as ChapterStartId[]).forEach((chapterId, index) => {
            const root = this.getOrCreateFullscreenRoot(CHAPTER_START_PAGES[chapterId].rootName);
            root.setSiblingIndex(20 + index);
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
        this.bindHome();
        this.bindChapterStartPages();
        this.bindChapterEndPages();
        // 监听全局设置/商城入口
        director.on(EventKeys.AppOpenSettings, this.openSettings, this);
        director.on(EventKeys.AppOpenShop, this.openShop, this);
        this.goHome();
    }

    protected onDestroy(): void {
        game.off(Game.EVENT_HIDE, this.handleGameHide, this);
        game.off(Game.EVENT_SHOW, this.handleGameShow, this);
        director.off(EventKeys.AppOpenSettings, this.openSettings, this);
        director.off(EventKeys.AppOpenShop, this.openShop, this);
    }

    private bindHome(): void {
        this.homeView.bind({
            onPlay: (levelId) => {
                // home_start_click：只统计首页 Start 按钮；章节起始页不算
                AnalyticsManager.instance.trackHomeStartClick(levelId);
                void this.requestStartLevel(levelId);
            },
            onOpenSettings: () => this.openSettings(),
            onShop: () => this.openShop(),
            onOpenProfile: () => this.openProfile(),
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
        this.bindSceneButton(root.getChildByName('StartBack'), () => { void this.goHome(); }, 0.9);
        this.bindSceneButton(root.getChildByName('StartButton'), () => { void this.startLevel(startLevel, 'chapter_start'); }, 0.94);
        this.bindSceneButton(root.getChildByName('StartQuestion'), () => { void this.startLevel(startLevel, 'chapter_start'); }, 0.94);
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

    /** 已配置关卡上限。 */
    private static readonly HOME_LEVEL_MAX = 100;

    private async goHome(): Promise<void> {
        this.currentScene = 'home';
        // 销毁 game runtime 释放资源
        this.gameFlow.teardown();
        this.gameRoot.active = false;
        this.hideChapterPages();
        this.homeRoot.active = true;

        // 计算“当前应玩”关卡 = maxClearedLevelId + 1，封顶取已配关卡最大值
        const progress = ProgressRepository.load();
        const nextLevelId: LevelId = Math.max(1, Math.min(AppFlowController.HOME_LEVEL_MAX, progress.maxClearedLevelId + 1));
        this.homeView.show(nextLevelId);
        // home_show：每次回到首页都上报（含首页点击率分母与首页流失判定）
        AnalyticsManager.instance.trackHomeShow(nextLevelId);
    }

    private async goChapterStartByLevel(levelId: LevelId, source: LevelStartSource = 'home'): Promise<void> {
        const chapterId = CHAPTER_START_BY_LEVEL[levelId];
        if (!chapterId) {
            await this.startLevel(levelId, source);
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
        this.hideChapterPages();
        root.active = true;
        this.bindChapterStartPage(id);
        this.startQuestionFloat(id);
    }

    private async goChapterEndByLevel(levelId: LevelId): Promise<void> {
        const chapterId = CHAPTER_END_BY_LEVEL[levelId];
        if (!chapterId) {
            await this.startLevel(levelId + 1, 'next');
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
        await this.goHome();
    }

    private async requestStartLevel(levelId: LevelId): Promise<void> {
        const chapterId = CHAPTER_START_BY_LEVEL[levelId];
        if (chapterId) {
            await this.goChapterStartById(chapterId);
            return;
        }
        await this.startLevel(levelId, 'home');
    }

    private async startLevel(levelId: LevelId, source: LevelStartSource = 'home'): Promise<void> {
        this.currentScene = 'game';
        this.homeRoot.active = false;
        this.hideChapterPages();
        this.gameRoot.active = true;
        this.gameFlow.teardown();
        // 标记本次进关来源（home/next/retry/chapter_start），供 level_start.source 使用
        this.gameFlow.levelEntrySource = source;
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
