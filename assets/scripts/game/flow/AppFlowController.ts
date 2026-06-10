import { _decorator, Color, Component, Label, Node, UITransform, director, game } from 'cc';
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
import { ShopView } from '../../ui/shop/ShopView';
import { LevelFlowController } from './LevelFlowController';

const { ccclass } = _decorator;

type AppScene = 'home' | 'map' | 'game';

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

    private handleResize = (): void => {
        ScreenAdapter.applyFullscreen(this.node);
        [this.homeRoot, this.mapRoot, this.gameRoot, this.settingsRoot, this.profileRoot, this.shopRoot]
            .filter(Boolean)
            .forEach((root) => ScreenAdapter.applyFullscreen(root));
    };

    private buildSceneRoots(): void {
        this.homeRoot = ScreenAdapter.createFullscreenNode(this.node, 'HomeRoot');
        this.homeRoot.setSiblingIndex(10);
        this.homeView = this.homeRoot.addComponent(HomeView);

        this.mapRoot = ScreenAdapter.createFullscreenNode(this.node, 'MapRoot');
        this.mapRoot.setSiblingIndex(20);
        this.mapView = this.mapRoot.addComponent(LevelSelectView);

        this.gameRoot = ScreenAdapter.createFullscreenNode(this.node, 'GameRoot');
        this.gameRoot.setSiblingIndex(30);
        this.gameFlow = this.gameRoot.addComponent(LevelFlowController);
        this.gameFlow.setAutoBoot(false);
        this.gameFlow.setReturnHomeHandler(() => this.goHome());

        this.settingsRoot = ScreenAdapter.createFullscreenNode(this.node, 'SettingsRoot');
        this.settingsRoot.setSiblingIndex(50);
        this.settingsModal = this.settingsRoot.addComponent(SettingsModal);
        this.settingsRoot.active = false;

        this.profileRoot = ScreenAdapter.createFullscreenNode(this.node, 'ProfileRoot');
        this.profileRoot.setSiblingIndex(51);
        this.profileModal = this.profileRoot.addComponent(ProfileModal);
        this.profileRoot.active = false;

        this.shopRoot = ScreenAdapter.createFullscreenNode(this.node, 'ShopRoot');
        this.shopRoot.setSiblingIndex(52);
        this.shopView = this.shopRoot.addComponent(ShopView);
        this.shopRoot.active = false;
    }

    private async boot(): Promise<void> {
        // 预加载章节，避免首次进 Map 时白屏
        await ChapterRepository.loadAll();
        this.bindHome();
        this.bindMap();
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
        this.node.addChild(container);
        container.setSiblingIndex(9999);

        const uiTransform = container.addComponent(UITransform);
        uiTransform.setAnchorPoint(0, 0);

        const label = container.addComponent(Label);
        label.string = `${APP_VERSION}  --fps`;
        label.fontSize = 20;
        label.lineHeight = 24;
        label.fontFamily = 'Arial';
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
            onPlay: (levelId) => { void this.startLevel(levelId); },
            onOpenMap: () => this.goMap(),
            onOpenSettings: () => this.openSettings(),
            onShop: () => this.openShop(),
            onOpenProfile: () => this.openProfile(),
        });
    }

    private bindMap(): void {
        this.mapView.bind({
            onBack: () => this.goHome(),
            onSelectLevel: (levelId) => { void this.startLevel(levelId); },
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

    private async startLevel(levelId: LevelId): Promise<void> {
        this.currentScene = 'game';
        this.homeRoot.active = false;
        this.mapRoot.active = false;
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
