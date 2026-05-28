import { _decorator, Component, Sprite, director, Vec3 } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { EventKeys } from '../../core/EventKeys';
import { GameState } from '../../core/GameState';
import { BoosterType, LevelId, TileId, TileSelectionResult, BoosterUseResult } from '../../core/Types';
import { ChapterRepository } from '../../data/repositories/ChapterRepository';
import { ConfigRepository } from '../../data/repositories/ConfigRepository';
import { LevelRepository } from '../../data/repositories/LevelRepository';
import { ProgressRepository } from '../../data/repositories/ProgressRepository';
import { ChapterModel, ChapterTransitionContext } from '../../data/models/ChapterModel';
import { BoardManager } from '../board/BoardManager';
import { SlotManager } from '../slot/SlotManager';
import { HudView } from '../../ui/hud/HudView';
import { ResultView } from '../../ui/result/ResultView';
import { AudioFeedback } from '../feedback/AudioFeedback';
import { colorFromHex, createLabel, createNode, drawCircle, drawRect, ensureTransform, loadSpriteFrameFromResources } from '../../ui/common/UiFactory';
import { MatchEffect } from '../../ui/effects/MatchEffect';
import { GameSession, GameSnapshot } from './GameSession';

const { ccclass } = _decorator;

@ccclass('LevelFlowController')
export class LevelFlowController extends Component {
    private readonly session = new GameSession();
    private board!: BoardManager;
    private slot!: SlotManager;
    private hud!: HudView;
    private result!: ResultView;
    private audio!: AudioFeedback;
    /** v1.5：消除碎片特效专用层（介于 Board 和 HUD 之间） */
    private effectLayer!: import('cc').Node;

    /** v1.5：外层 AppFlowController 提供的"返回首页"回调；不存在时执行内置兜底 */
    private onReturnHome: (() => void) | null = null;

    protected start(): void {
        // v1.5：当 Main.scene 直接挂 LevelFlowController（旧用法）时，
        // 自动创建 AppFlowController 接管首页/地图/设置流程，避免必须手工改 Cocos 场景。
        // AppFlow 创建时会调用 setAutoBoot(false)，所以下面的 if 自动失效。
        if (this.autoBoot) {
            void this.installAppFlowOnSelf();
        }
    }

    /** v1.5：外层接管时调用，禁用 start() 内的自动启动 */
    setAutoBoot(value: boolean): void {
        this.autoBoot = value;
    }

    /** v1.5：外层接管时绑定"返回首页"回调（替代默认 backToHome 走自己的逻辑） */
    setReturnHomeHandler(cb: () => void): void {
        this.onReturnHome = cb;
    }

    /** v1.5：外层显式启动入口（替代 start 自动 bootstrap） */
    async boot(levelId: LevelId = GAME_CONFIG.defaultLevelId): Promise<GameSnapshot> {
        MatchEffect.preload();
        this.buildRuntimeView();
        await ChapterRepository.loadAll();
        return this.startLevel(levelId);
    }

    /**
     * v1.5：在自身节点上挂载 AppFlowController 接管整个 App 流程。
     * 通过动态 require 避免 LevelFlowController <-> AppFlowController 互引导致循环依赖。
     */
    private async installAppFlowOnSelf(): Promise<void> {
        // 标记自动启动已让位给 AppFlow，避免重复进入
        this.autoBoot = false;
        const mod: typeof import('./AppFlowController') = await import('./AppFlowController');
        const AppFlowCtor = mod.AppFlowController;
        // 在父节点上挂 AppFlowController（而不是同节点，避免组件冲突）
        const parent = this.node.parent ?? this.node;
        const appNode = createNode(parent, 'AppFlow', 0, 0, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        appNode.layer = this.node.layer;
        appNode.addComponent(AppFlowCtor);
        // 隐藏自身节点，让 AppFlow 完全接管渲染
        this.node.active = false;
    }

    private autoBoot = true;

    getSnapshot(): GameSnapshot {
        return this.session.getSnapshot();
    }

    async startLevel(levelId: LevelId = GAME_CONFIG.defaultLevelId): Promise<GameSnapshot> {
        this.session.state = GameState.Loading;
        this.session.message = 'Loading level...';
        this.updateHud();

        const [level, boosters, tileTypes] = await Promise.all([
            LevelRepository.loadLevel(levelId),
            ConfigRepository.loadBoosters(),
            ConfigRepository.loadTileTypes(),
        ]);

        // 关卡所在章节解锁（首次进入即视为已解锁）
        if (level.chapterId) {
            ProgressRepository.unlockChapter(level.chapterId);
        }
        // 刷新背景图：优先关卡级 background，回退章节默认
        await this.applyLevelBackground(level);

        this.session.start(level, boosters);
        this.result.hide();
        this.slot.reset();
        this.board.setup(level, tileTypes, (tile) => this.handleTilePicked(tile.id));
        director.emit(EventKeys.LevelLoaded, level.id);
        this.syncSnapshot('Pick tiles and match three of a kind.');
        return this.getSnapshot();
    }

    async restartLevel(): Promise<GameSnapshot> {
        const levelId = this.session.level?.id ?? GAME_CONFIG.defaultLevelId;
        return this.startLevel(levelId);
    }

    backToHome(): GameSnapshot {
        this.session.state = GameState.Home;
        this.syncSnapshot('Back to home');
        // v1.5：若外层 AppFlow 接管，转交它做场景切换；否则保持内置逻辑（向后兼容）
        if (this.onReturnHome) {
            this.onReturnHome();
        }
        return this.getSnapshot();
    }

    selectTile(tileId: TileId): TileSelectionResult {
        if (this.session.state !== GameState.Playing) {
            return this.rejectTile(tileId, 'Game is not playing');
        }
        return this.handleTilePicked(tileId);
    }

    useBooster(type: BoosterType): BoosterUseResult {
        if (this.session.state !== GameState.Playing) {
            return { success: false, type, message: 'Game is not playing' };
        }
        if (!this.session.isBoosterUnlocked(type)) {
            this.syncSnapshot(`${type} is locked in this level.`);
            return { success: false, type, message: this.session.message };
        }
        if (!this.session.consumeBooster(type)) {
            this.syncSnapshot(`No ${type} left.`);
            return { success: false, type, message: this.session.message };
        }

        if (type === 'hint') {
            const target = this.board.getHintTile(this.slot.getCurrentTypes());
            if (!target) {
                this.session.refundBooster(type);
                this.syncSnapshot('No available tile to hint.');
                return { success: false, type, message: this.session.message };
            }
            this.audio.play('hint', 0.9);
            this.board.highlightTile(target.id);
            this.syncSnapshot(`Hint: try ${target.icon}.`);
            return { success: true, type, message: this.session.message };
        }

        if (type === 'shuffle') {
            this.audio.play('shuffle', 0.9);
            this.board.shuffleRemaining();
            this.syncSnapshot('Board shuffled.');
            return { success: true, type, message: this.session.message };
        }

        const restored = this.slot.undoLast();
        if (!restored) {
            this.session.refundBooster(type);
            this.syncSnapshot('Nothing to undo.');
            return { success: false, type, message: this.session.message };
        }
        this.audio.play('undo', 0.9);
        this.board.restoreTile(restored.id);
        this.syncSnapshot('Last tile returned.');
        return { success: true, type, message: this.session.message };
    }

    finishLevel(win: boolean): GameSnapshot {
        this.audio.play(win ? 'win' : 'fail', 0.85);
        this.session.setResult(win);
        this.syncSnapshot(win ? 'Level cleared.' : 'Tray is full.');
        director.emit(win ? EventKeys.LevelWin : EventKeys.LevelLose, this.session.level?.id ?? null);

        this.result.show(win, {
            onNext: () => { void this.advanceAfterWin(); },
            onRetry: () => { void this.restartLevel(); },
            onHome: () => this.backToHome(),
        });
        return this.getSnapshot();
    }

    /**
     * v2: 通关后流程：
     * 1. 如本关是当前章节最后一关 + 存在下一章 → 触发章节切换（占位事件，等 C 实现介绍页）
     * 2. 否则直接进入下一关（levelId + 1）
     * 3. 加载不到下一关 → 回首页
     */
    private async advanceAfterWin(): Promise<void> {
        const currentLevel = this.session.level;
        if (!currentLevel) {
            this.backToHome();
            return;
        }

        const transition = await ChapterRepository.detectChapterTransition(currentLevel.id);
        if (transition) {
            await this.runChapterTransition({
                fromChapter: transition.from,
                toChapter: transition.to,
                triggerLevelId: currentLevel.id,
            });
            return;
        }

        const nextLevelId = currentLevel.id + 1;
        try {
            await this.startLevel(nextLevelId);
        } catch (_error) {
            // 下一关不存在，回首页
            this.backToHome();
        }
    }

    /**
     * 触发章节切换：先广播事件让 UI（C）展示章节介绍页，
     * 当前 MVP 没有介绍页 UI，直接立即进入下一章第一关。
     * 后续 C 接入后，将通过监听 ChapterTransitionEnd 来回调 startLevel。
     */
    private async runChapterTransition(ctx: ChapterTransitionContext): Promise<void> {
        this.session.state = GameState.ChapterTransition;
        director.emit(EventKeys.ChapterTransitionStart, ctx);
        ProgressRepository.unlockChapter(ctx.toChapter.id);
        director.emit(EventKeys.ChapterUnlocked, ctx.toChapter.id);

        // 占位：C 未接入 → 直接进入下一章第一关
        // C 接入后，可在 UI 内监听 ChapterTransitionStart，并在用户点击「继续」后
        // 通过 director.emit(EventKeys.ChapterTransitionEnd) 通知本控制器进入下一关。
        director.emit(EventKeys.ChapterTransitionEnd, ctx);
        try {
            await this.startLevel(ctx.toChapter.levelRange[0]);
        } catch (_error) {
            this.backToHome();
        }
    }

    private async bootstrap(): Promise<void> {
        this.buildRuntimeView();
        // 预加载章节配置，避免首次 startLevel 时一帧白屏
        await ChapterRepository.loadAll();
        await this.startLevel(GAME_CONFIG.defaultLevelId);
    }

    /** v1.5：清理 runtime 子节点，便于 AppFlow 切换到首页/地图后释放资源 */
    teardown(): void {
        this.node.removeAllChildren();
        this.session.state = GameState.Home;
    }

    private buildRuntimeView(): void {
        this.node.removeAllChildren();
        this.audio = new AudioFeedback(this.node);
        this.audio.playBgm(0.22);
        ensureTransform(this.node, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        this.fitDesignToCanvas();
        this.drawGameBackground();

        // Slot：中心 y=650, 高 134 → 底边 y=583（视觉上槽位再低 20px）
        const SLOT_Y = 650, SLOT_H = 134;
        const slotNode = createNode(this.node, 'Slot', 0, SLOT_Y, 980, SLOT_H);
        slotNode.setSiblingIndex(10);
        this.slot = slotNode.addComponent(SlotManager);

        const boardNode = createNode(this.node, 'Board', 0, 50, 980, 1120);
        boardNode.setSiblingIndex(20);
        this.board = boardNode.addComponent(BoardManager);
        // v5：把 Slot 实际底边 + Booster 实际顶边传给 BoardManager，让棋盘自动让位
        // - Slot 槽位视觉底边 ≈ 583（节点底）- 20（内部 padding）= 563
        // - Booster 按钮 radius 76，外发光+阴影约 100，中心 -792 → 顶约 -692
        // - 两端各留 40px 安全缝（视觉感受比 30px 更舒适）
        const SLOT_VISUAL_BOTTOM = SLOT_Y - SLOT_H / 2 - 20;  // = 563
        const BOOSTER_VISUAL_TOP = -792 + 100;                 // = -692
        const SAFETY_GAP = 40;
        this.board.setSafeArea(SLOT_VISUAL_BOTTOM - SAFETY_GAP, BOOSTER_VISUAL_TOP + SAFETY_GAP);
        this.bindCanvasPointerFallback();
        this.bindCanvasPointerFallback();

        // v1.5：消除碎片特效层（介于 Board sibling=20 和 HUD sibling=30 之间）
        this.effectLayer = createNode(this.node, 'EffectLayer', 0, 0, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        this.effectLayer.setSiblingIndex(25);

        const hudNode = createNode(this.node, 'HUD', 0, 0);
        hudNode.setSiblingIndex(30);
        this.hud = hudNode.addComponent(HudView);
        this.hud.bind({
            onBack: () => this.backToHome(),
            onRestart: () => { void this.restartLevel(); },
            onTileDebugSelect: (tileId) => this.selectTile(tileId),
            onBooster: (type) => this.useBooster(type),
            onGotoLevel: (levelId) => { void this.startLevel(Math.max(1, levelId)); },
            onSetting: () => director.emit(EventKeys.AppOpenSettings),
        });

        const resultNode = createNode(this.node, 'Result', 0, 0, 800, 560);
        resultNode.setSiblingIndex(40);
        this.result = resultNode.addComponent(ResultView);
        this.result.hide();
    }

    private fitDesignToCanvas(): void {
        // Canvas 已经按 ResolutionPolicy.SHOW_ALL 把 1080x1920 设计区
        // 自适应到 viewport, 所以 GameRoot 只需保持 scale=1。
        // 历史上这里基于 parent.contentSize 又做了一次 scale 计算,
        // 结果在 web preview 时把 GameRoot 放大约 2x, HUD 跑出屏幕外。
        // 保留方法签名是为了将来若 Canvas 不在直接父节点,可以再启用。
        this.node.setScale(1, 1, 1);
    }

    private bgSprite: Sprite | null = null;

    private drawGameBackground(): void {
        const fallback = createNode(this.node, 'SkyFallback', 0, 0, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        fallback.setSiblingIndex(0);
        drawRect(fallback, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight, colorFromHex('#86C9F8'), undefined, 0, 0);

        const bgNode = createNode(this.node, 'ChapterBackground', 0, 0, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        bgNode.setSiblingIndex(1);
        const sprite = bgNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.bgSprite = sprite;
        // 默认背景：先用旧 france 兜底，章节加载后再替换
        this.loadBackgroundSpriteByPath('art/bg/levelbg_france');
    }

    /**
     * v3：按关卡级 background 加载背景，回退到章节默认，再回退到 france。
     */
    private async applyLevelBackground(level: { background?: string; chapterId?: string }): Promise<void> {
        if (!this.bgSprite) return;
        // 1. 优先关卡级 background
        if (level.background) {
            this.loadBackgroundSpriteByPath(level.background, 'art/bg/levelbg_france');
            return;
        }
        // 2. 章节默认
        await this.applyChapterBackground(level.chapterId);
    }

    /**
     * 按当前关卡所属章节加载背景。chapterId 为空时回退到 france 默认图。
     */
    private async applyChapterBackground(chapterId?: string): Promise<void> {
        if (!this.bgSprite) return;
        if (!chapterId) {
            this.loadBackgroundSpriteByPath('art/bg/levelbg_france');
            return;
        }
        const chapter = await ChapterRepository.findById(chapterId);
        if (!chapter) {
            this.loadBackgroundSpriteByPath('art/bg/levelbg_france');
            return;
        }
        this.loadBackgroundSpriteByPath(chapter.backgroundImage, 'art/bg/levelbg_france');
    }

    private loadBackgroundSpriteByPath(primaryPath: string, fallbackPath?: string): void {
        if (!this.bgSprite) return;
        const sprite = this.bgSprite;
        loadSpriteFrameFromResources(primaryPath, (frame) => {
            if (frame) { sprite.spriteFrame = frame; return; }
            if (!fallbackPath) {
                // 最终兜底：旧 v2 文件
                loadSpriteFrameFromResources('art/bg/levelbg_france_49_v2', (fb) => {
                    if (fb) sprite.spriteFrame = fb;
                });
                return;
            }
            loadSpriteFrameFromResources(fallbackPath, (fb) => {
                if (fb) sprite.spriteFrame = fb;
                else {
                    loadSpriteFrameFromResources('art/bg/levelbg_france_49_v2', (fb2) => {
                        if (fb2) sprite.spriteFrame = fb2;
                    });
                }
            });
        });
    }

    /** @deprecated 保留旧函数签名，避免有外部调用；已合并进 loadBackgroundSpriteByPath */
    private loadBackgroundSprite(sprite: Sprite): void {
        this.bgSprite = sprite;
        this.loadBackgroundSpriteByPath('art/bg/levelbg_france');
    }

    private bindCanvasPointerFallback(): void {
        const doc = (globalThis as unknown as { document?: Document }).document;
        const canvas = doc?.querySelector('canvas');
        if (!canvas) return;
        const handlerKey = '__tileExplorerPointerHandler';
        const canvasWithHandler = canvas as HTMLCanvasElement & { [key: string]: ((event: PointerEvent) => void) | undefined };
        const oldHandler = canvasWithHandler[handlerKey];
        if (oldHandler) canvas.removeEventListener('pointerup', oldHandler);
        const handler = (event: PointerEvent) => {
            if (this.session.state !== GameState.Playing || !this.board) return;
            const rect = canvas.getBoundingClientRect();
            const fitScale = Math.min(rect.width / GAME_CONFIG.designWidth, rect.height / GAME_CONFIG.designHeight);
            const displayWidth = GAME_CONFIG.designWidth * fitScale;
            const displayHeight = GAME_CONFIG.designHeight * fitScale;
            const offsetX = (rect.width - displayWidth) / 2;
            const offsetY = (rect.height - displayHeight) / 2;
            const xInDesign = (event.clientX - rect.left - offsetX) / fitScale - GAME_CONFIG.designWidth / 2;
            const yInDesign = GAME_CONFIG.designHeight / 2 - (event.clientY - rect.top - offsetY) / fitScale;
            const target = this.board.pickNearestAtRootPosition(xInDesign, yInDesign);
            if (target) this.handleTilePicked(target.id);
        };
        canvasWithHandler[handlerKey] = handler;
        canvas.addEventListener('pointerup', handler);
    }

    private handleTilePicked(tileId: TileId): TileSelectionResult {
        const tile = this.board.collectTile(tileId);
        if (!tile) return this.rejectTile(tileId, 'Tile is blocked or missing');

        this.audio.play('click', 0.8);
        this.session.recordMove();
        const slotResult = this.slot.addTile(tile);
        if (slotResult.matched) {
            this.audio.play('match', 0.9);
            // v1.5：从槽内 3 张被消除 tile 的位置喷瀑布特效（不是棋盘上的位置）
            this.playMatchEffect(slotResult.matchedSlotPositions);
            this.board.markMatched(slotResult.matchedTileIds);
        }

        this.session.slotTileIds = this.slot.getTileIds();
        this.session.remainingTiles = this.board.getRemainingCount();

        if (this.board.getRemainingCount() === 0) {
            this.finishLevel(true);
        } else if (slotResult.full) {
            this.finishLevel(false);
        } else {
            this.syncSnapshot(slotResult.matched ? `Matched ${tile.icon}.` : `Picked ${tile.icon}.`);
        }

        return {
            tileId,
            tileType: tile.type,
            accepted: true,
            matched: slotResult.matched,
            matchedTileIds: slotResult.matchedTileIds,
            slotFull: slotResult.full,
        };
    }

    /**
     * v1.5：从槽内 3 张被消除 tile 的位置喷瀑布特效。
     * 每个发射点 30 个粒子，3 个点 = 90 粒子，向左/右随机方向瀑布扩散，0.8-1.4s 后消失。
     */
    private playMatchEffect(slotWorldPositions: Vec3[]): void {
        if (!this.effectLayer || !this.effectLayer.isValid) return;
        if (!slotWorldPositions || slotWorldPositions.length === 0) return;
        // 给 3 个发射点分配方向：左、中（随机）、右，更瀑布感
        const dirs = [-1, 0, 1];
        slotWorldPositions.forEach((pos, idx) => {
            const dir = dirs[idx] ?? 0;
            MatchEffect.playWaterfall(pos, this.effectLayer, dir);
        });
    }

    private syncSnapshot(message: string): void {
        this.session.message = message;
        this.session.slotTileIds = this.slot?.getTileIds?.() ?? [];
        this.session.remainingTiles = this.board?.getRemainingCount?.() ?? this.session.remainingTiles;
        this.updateHud();
    }

    private updateHud(): void {
        if (!this.hud) return;
        this.hud.updateSnapshot(this.getSnapshot());
    }

    private rejectTile(tileId: TileId, reason: string): TileSelectionResult {
        return {
            tileId,
            tileType: '',
            accepted: false,
            matched: false,
            matchedTileIds: [],
            slotFull: false,
            reason,
        };
    }
}
