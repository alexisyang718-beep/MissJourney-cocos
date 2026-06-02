import { _decorator, Component, EventTouch, Input, Node, Sprite, UITransform, Vec3, director, input, tween } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { EventKeys } from '../../core/EventKeys';
import { resolveLevelTheme } from '../../config/LevelThemeResolver';
import { GameState } from '../../core/GameState';
import { BoosterType, LevelId, TileId, TileSelectionResult, BoosterUseResult } from '../../core/Types';
import { ChapterRepository } from '../../data/repositories/ChapterRepository';
import { ConfigRepository } from '../../data/repositories/ConfigRepository';
import { LevelRepository } from '../../data/repositories/LevelRepository';
import { ProgressRepository } from '../../data/repositories/ProgressRepository';
import { ChapterTransitionContext } from '../../data/models/ChapterModel';
import { LevelModel } from '../../data/models/LevelModel';
import { ResolvedLevelTheme, ShakeLevel } from '../../data/models/LevelThemeModel';
import { BoardManager } from '../board/BoardManager';
import { SlotManager } from '../slot/SlotManager';
import { HudView } from '../../ui/hud/HudView';
import { ResultView } from '../../ui/result/ResultView';
import { LevelTransitionView } from '../../ui/transition/LevelTransitionView';
import { AudioFeedback } from '../feedback/AudioFeedback';
import { colorFromHex, createLabel, createNode, drawCircle, drawRect, loadSpriteFrameFromResources } from '../../ui/common/UiFactory';
import { ScreenAdapter } from '../../ui/common/ScreenAdapter';
import { UI_LAYOUT } from '../../ui/common/UILayoutConfig';
import { MatchEffect } from '../../ui/effects/MatchEffect';
import { ComboFeedback } from '../../ui/effects/ComboFeedback';
import { GameSession, GameSnapshot } from './GameSession';

const { ccclass } = _decorator;

/**
 * LevelFlowController — 关卡内核心流程控制器
 *
 * 历史脉络：
 * - v1.5.0：碎片瀑布特效初版（自家实现，270 粒子）
 * - v1.5.1：拆出 AppFlow 顶层接管（autoBoot/teardown/onReturnHome）
 * - v1.5.2：合并同事 feat/ui 的瀑布特效 v6.3 + 飞入动画 + 成功/失败弹窗 + 复活
 *   * 仅引入"飞入 + 瀑布 + 弹窗 + 复活"4 件事，BoardManager / SlotManager / TileActor / SlotItemView
 *     仍以 main 版（你调好的堆叠/cover/托盘）为准；同事的 ComboFeedback 暂不引入。
 */
@ccclass('LevelFlowController')
export class LevelFlowController extends Component {
    private readonly session = new GameSession();
    private board!: BoardManager;
    private slot!: SlotManager;
    private hud!: HudView;
    private result!: ResultView;
    private transitionView!: LevelTransitionView;
    private audio!: AudioFeedback;
    private comboFeedback: ComboFeedback | null = null;
    private currentTheme: ResolvedLevelTheme | null = null;
    /** 顶层特效层（碎片爆裂 + Combo 文字） */
    private effectLayer!: Node;

    /** v1.6: combo 计数 (用于 hub 槽抖动等级判定) */
    private comboCount = 0;
    private lastMatchTime = 0;
    /** combo 时间窗口与 ComboFeedback 一致 */
    private static readonly COMBO_WINDOW_SEC = 1.5;

    /**
     * v1.5.5：飞行中尚未落槽的 tile 数量。
     * 飞行 0.35s 期间用户可能继续点击，期间 slot.getCount() 还没更新，
     * 多张 tile 会算出相同的 slotIndex 全部飞向同一格，落槽时撞在一起，
     * 视觉上像"丢失"。这里给每张飞行中的 tile 预占一个槽位。
     */
    private pendingFlyCount = 0;

    /** v1.5：外层 AppFlowController 提供的"返回首页"回调；不存在时执行内置兜底 */
    private onReturnHome: (() => void) | null = null;
    private autoBoot = true;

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

    /** v1.5：清理 runtime 子节点，便于 AppFlow 切换到首页/地图后释放资源 */
    teardown(): void {
        this.node.removeAllChildren();
        this.session.state = GameState.Home;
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
        const appNode = ScreenAdapter.createFullscreenNode(parent, 'AppFlow');
        appNode.layer = this.node.layer;
        appNode.addComponent(AppFlowCtor);
        // 隐藏自身节点，让 AppFlow 完全接管渲染
        this.node.active = false;
    }

    getSnapshot(): GameSnapshot {
        return this.session.getSnapshot();
    }

    async startLevel(levelId: LevelId = GAME_CONFIG.defaultLevelId): Promise<GameSnapshot> {
        this.session.state = GameState.Loading;
        this.session.message = 'Loading level...';
        this.pendingFlyCount = 0;  // v1.5.5：重置飞行计数，避免 restart 时残留
        this.updateHud();

        const [level, boosters, tileTypes] = await Promise.all([
            LevelRepository.loadLevel(levelId),
            ConfigRepository.loadBoosters(),
            ConfigRepository.loadTileTypes(),
        ]);

        this.currentTheme = resolveLevelTheme(level);
        this.audio.configure(this.currentTheme.audio);
        this.audio.playBgm();
        MatchEffect.configure(this.currentTheme.effects.match);
        this.comboFeedback?.configure(this.currentTheme.effects.combo);

        // 关卡所在章节解锁（首次进入即视为已解锁）
        if (level.chapterId) {
            ProgressRepository.unlockChapter(level.chapterId);
        }
        await this.applyLevelBackground(level, this.currentTheme);

        // 每次进关随机重排 type 分配，只改 type 映射，不改棋盘结构和各 type 数量。
        this.shuffleLevelTypes(level);

        // v1.5.3：应用本关玩法机制（覆盖标记 / 金色标记），在 board.setup 之前完成
        this.applyLevelMechanicsBeforeBoard(level);

        this.session.start(level, boosters);
        this.result.hide();
        this.slot.configureTheme(
            this.currentTheme.tileBase,
            this.currentTheme.effects.mechanics,
            this.currentTheme.effects.hubShake,
        );
        // v1.5.3：配置收集槽容量 + 锁死最右
        this.slot.configureForLevel(
            level.slotCapacity ?? GAME_CONFIG.slotCapacity,
            level.mechanics?.slotLockRight ?? 0,
        );
        this.slot.reset();
        this.board.setup(level, tileTypes, (tile) => this.handleTilePicked(tile.id), this.currentTheme);
        director.emit(EventKeys.LevelLoaded, level.id, this.currentTheme);
        this.syncSnapshot('Pick tiles and match three of a kind.');

        // v1.5.3：黑乌鸦机制（带动画飞入收集槽）—— 在 board 渲染之后运行
        const crowCount = level.mechanics?.crowSnatchCount ?? 0;
        if (crowCount > 0) {
            this.runCrowSnatch(crowCount);
        }
        return this.getSnapshot();
    }

    private shuffleLevelTypes(level: LevelModel): void {
        const intTiles = level.tiles.filter(
            (t) => Number.isInteger(t.row) && Number.isInteger(t.col),
        );
        if (intTiles.length < 2) return;
        const types = intTiles.map((t) => t.type);
        for (let i = types.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [types[i], types[j]] = [types[j], types[i]];
        }
        intTiles.forEach((t, i) => { t.type = types[i]; });
    }

    /**
     * v1.5.3：在 BoardManager.setup 之前给 level.tiles 注入机制：
     * - covered：v7.9 改为在「所有 tile」中随机标 N 张（不再限定最顶层）
     * - golden：随机选一张已有 tile，在其位置叠一层金色 tile
     */
    private applyLevelMechanicsBeforeBoard(level: LevelModel): void {
        const m = level.mechanics;
        if (!m) return;
        level.tiles.forEach((tile) => { tile.covered = false; tile.golden = false; });
        level.tiles = level.tiles.filter((tile) => !tile.id.startsWith('GOLDEN_'));

        const maxLayer = Math.max(...level.tiles.map((tile) => tile.layer));

        const coverCount = m.coverTileCount ?? 0;
        if (coverCount > 0) {
            // v7.9：从全部 tile 里随机抽 N 张做遮挡（之前仅 layer === maxLayer 的最顶层）
            //   被压在下层的 covered tile 会等到上层被消除才有机会被点击/揭开，
            //   形成「随机出现的遮挡 tile」体验。
            const picked = this.pickRandomTrue(level.tiles, coverCount);
            picked.forEach((tile) => { tile.covered = true; });
        }

        const goldenCount = m.goldenTileCount ?? 0;
        if (goldenCount > 0) {
            const candidates = level.tiles.filter((tile) => {
                if (tile.covered) return false;
                const goldenLayer = tile.layer + 1;
                return !level.tiles.some((other) => {
                    if (other.id === tile.id || other.covered || other.layer <= goldenLayer) return false;
                    const rowGap = Math.abs(other.row - (tile.row + 0.5));
                    const colGap = Math.abs(other.col - (tile.col - 0.5));
                    return rowGap < 1 && colGap < 1;
                });
            });
            const targets = this.pickRandomTrue(candidates, goldenCount);
            let goldenMaxLayer = maxLayer;
            targets.forEach((target, idx) => {
                const goldenLayer = target.layer + 1;
                if (goldenLayer > goldenMaxLayer) goldenMaxLayer = goldenLayer;
                level.tiles.push({
                    id: `GOLDEN_${idx + 1}`,
                    type: 'golden',
                    // 用小数偏移抵消 stagger：row+0.5, col-0.5 → 视觉上盖在 target 上
                    row: target.row + 0.5,
                    col: target.col - 0.5,
                    layer: goldenLayer,
                    golden: true,
                    // v1.5.3：记下覆盖的目标 tile 类型，作为"首点 golden 无邻居"时的兜底全消目标
                    goldenTargetType: target.type,
                    goldenTargetId: target.id,
                });
            });
            if ((level.layers ?? 0) < goldenMaxLayer + 1) {
                level.layers = goldenMaxLayer + 1;
            }
        }
    }

    private pickRandomTrue<T>(arr: T[], n: number): T[] {
        const out: T[] = [];
        const copy = [...arr];
        for (let i = 0; i < n && copy.length > 0; i += 1) {
            const idx = Math.floor(Math.random() * copy.length);
            out.push(copy.splice(idx, 1)[0]);
        }
        return out;
    }

    /** v1.5.3：黑乌鸦动画 —— 从主铺层随机抽 N 张飞到收集槽 */
    private runCrowSnatch(count: number): void {
        const targets = this.board.pickBottomTilesForCrow(count);
        if (targets.length === 0) return;
        const slotPos = this.slot?.node?.getWorldPosition?.();
        const crowCfg = this.currentTheme?.effects?.mechanics?.crow;
        targets.forEach((tile, idx) => {
            const fromPos = this.board.getTileWorldPosition(tile.id);
            if (!fromPos) return;
            const size = crowCfg?.size ?? 90;
            const crowNode = createNode(this.node, `Crow_${tile.id}`, fromPos.x, fromPos.y, size, size);
            crowNode.setSiblingIndex(999);
            if (crowCfg?.enabled !== false) {
                drawCircle(crowNode, size / 2,
                    colorFromHex(crowCfg?.bodyColor ?? '#1B1F2A'),
                    colorFromHex(crowCfg?.strokeColor ?? '#FFD54F', crowCfg?.strokeAlpha ?? 200),
                    crowCfg?.strokeWidth ?? 3);
                createLabel(crowNode, 'crow', crowCfg?.emoji ?? '🐦', 0, 0, crowCfg?.fontSize ?? 50, colorFromHex('#FFFFFF'), size, size);
            }

            const slotX = slotPos ? slotPos.x : 0;
            const slotY = slotPos ? slotPos.y : 650;
            setTimeout(() => {
                tween(crowNode)
                    .to((crowCfg?.flyDurationBase ?? 0.6) + idx * (crowCfg?.flyDurationStep ?? 0.05), { worldPosition: new Vec3(slotX, slotY, 0) })
                    .call(() => {
                        const snatched = this.board.forceSnatchTile(tile.id);
                        if (snatched) {
                            const slotResult = this.slot.addTile(snatched);
                            if (slotResult.matched) {
                                this.audio.play('match', 0.85);
                                this.playMatchEffect(slotResult.matchedSlotPositions);
                                this.board.markMatched(slotResult.matchedTileIds);
                            }
                            this.session.slotTileIds = this.slot.getTileIds();
                            this.session.remainingTiles = this.board.getRemainingCount();
                            this.syncSnapshot(`Crow stole ${snatched.icon}.`);
                        }
                        if (crowNode.isValid) crowNode.destroy();
                    })
                    .start();
            }, (crowCfg?.delayBaseMs ?? 200) + idx * (crowCfg?.delayStepMs ?? 120));
        });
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
            const target = this.board.getHintTile(this.slot.getCurrentMatchKeys());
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

        const currentLevelId = this.session.level?.id ?? GAME_CONFIG.defaultLevelId;
        this.result.show(win, {
            onNext: () => { void this.advanceAfterWin(); },
            onRetry: () => { void this.restartLevel(); },
            onHome: () => this.backToHome(),
            onRevive: () => this.reviveAndContinue(),
            stuckTypes: this.slot?.getCurrentTypes?.() ?? [],
            winData: win ? {
                nextLevelId: currentLevelId + 1,
                rewardCoins: 50,
                chestProgress: 12,
                chestTarget: 16,
                backgroundPath: this.currentTheme?.background ?? this.session.level?.background,
            } : undefined,
        });
        return this.getSnapshot();
    }

    /** 复活：清空槽位继续游戏，不重启关卡（v1.5.2 同事新增） */
    private reviveAndContinue(): GameSnapshot {
        this.slot.reset();
        this.session.state = GameState.Playing;
        this.session.message = 'Revived';
        this.result.hide();
        this.syncSnapshot('Revived: tray cleared, keep going!');
        return this.getSnapshot();
    }

    /**
     * 通关后先展示下一关目的地过渡页，再进入下一关。
     */
    private async advanceAfterWin(): Promise<void> {
        const currentLevel = this.session.level;
        if (!currentLevel) {
            this.backToHome();
            return;
        }

        const chapterTransition = await ChapterRepository.detectChapterTransition(currentLevel.id);
        if (chapterTransition) {
            await this.runChapterTransition({
                fromChapter: chapterTransition.from,
                toChapter: chapterTransition.to,
                triggerLevelId: currentLevel.id,
            });
            return;
        }

        await this.showTransitionThenStart(currentLevel.id + 1);
    }

    /**
     * 章节切换时也使用下一关背景作为过渡页，并保留章节解锁事件。
     */
    private async runChapterTransition(ctx: ChapterTransitionContext): Promise<void> {
        this.session.state = GameState.ChapterTransition;
        director.emit(EventKeys.ChapterTransitionStart, ctx);
        ProgressRepository.unlockChapter(ctx.toChapter.id);
        director.emit(EventKeys.ChapterUnlocked, ctx.toChapter.id);
        director.emit(EventKeys.ChapterTransitionEnd, ctx);
        await this.showTransitionThenStart(ctx.toChapter.levelRange[0]);
    }

    private async showTransitionThenStart(levelId: LevelId): Promise<void> {
        let nextLevel: LevelModel;
        try {
            nextLevel = await LevelRepository.loadLevel(levelId);
        } catch (_error) {
            this.backToHome();
            return;
        }

        this.result.hide();
        try {
            this.transitionView.show(nextLevel, {
                onContinue: () => {
                    this.transitionView.hide();
                    void this.startLevel(levelId);
                },
            });
        } catch (_error) {
            void this.startLevel(levelId);
        }
    }

    private buildRuntimeView(): void {
        this.node.removeAllChildren();
        this.audio = new AudioFeedback(this.node);
        ScreenAdapter.applyFullscreen(this.node);
        this.fitDesignToCanvas();
        this.drawGameBackground();

        const layout = UI_LAYOUT.game;
        const contentWidth = ScreenAdapter.contentWidth(layout.content.horizontalPadding, layout.content.maxWidth, layout.content.minWidth);
        const SLOT_Y = layout.slot.y;
        const SLOT_H = layout.slot.height;
        const slotNode = createNode(this.node, 'Slot', 0, SLOT_Y, contentWidth, SLOT_H);
        slotNode.setSiblingIndex(10);
        this.slot = slotNode.addComponent(SlotManager);
        this.slot.configureLayout(contentWidth, SLOT_H);

        const BOARD_Y = layout.board.y;
        const boardNode = createNode(this.node, 'Board', 0, BOARD_Y, contentWidth, layout.board.height);
        boardNode.setSiblingIndex(20);
        this.board = boardNode.addComponent(BoardManager);
        this.board.setAvailableWidth(contentWidth);
        // BoardManager 内部坐标系以 Board 节点为原点。
        const BOARD_GAP = layout.board.verticalGap;
        const SLOT_VISUAL_BOTTOM = SLOT_Y - SLOT_H / 2 - BOARD_GAP;
        const BOOSTER_VISUAL_TOP = ScreenAdapter.bottomY(UI_LAYOUT.hud.boosters.bottomInset)
            + UI_LAYOUT.hud.boosters.buttonSize * UI_LAYOUT.hud.boosters.scale / 2
            + BOARD_GAP;
        const SAFETY_GAP = layout.board.safetyGap;
        this.board.setSafeArea(
            SLOT_VISUAL_BOTTOM - BOARD_Y - SAFETY_GAP,
            BOOSTER_VISUAL_TOP - BOARD_Y + SAFETY_GAP,
        );
        this.bindCanvasPointerFallback();

        const hudNode = createNode(this.node, 'HUD', 0, 0);
        hudNode.setSiblingIndex(30);
        this.hud = hudNode.addComponent(HudView);
        this.hud.bind({
            onBack: () => this.backToHome(),
            onRestart: () => { void this.restartLevel(); },
            onTileDebugSelect: (tileId) => this.selectTile(tileId),
            onBooster: (type) => this.useBooster(type),
            onGotoLevel: (levelId) => { void this.showTransitionThenStart(Math.max(1, levelId)); },
            onSetting: () => director.emit(EventKeys.AppOpenSettings),
        });

        const resultNode = ScreenAdapter.createFullscreenNode(this.node, 'Result');
        resultNode.setSiblingIndex(40);
        this.result = resultNode.addComponent(ResultView);
        this.result.hide();

        // 顶层特效层（碎片爆裂 + Combo 文字 + 序列帧动画）
        const effectLayer = ScreenAdapter.createFullscreenNode(this.node, 'EffectLayer');
        effectLayer.setSiblingIndex(50);
        this.effectLayer = effectLayer;

        const transitionNode = ScreenAdapter.createFullscreenNode(this.node, 'LevelTransition');
        transitionNode.setSiblingIndex(60);
        this.transitionView = transitionNode.addComponent(LevelTransitionView);
        this.transitionView.hide();
        // ComboFeedback 监听 EventKeys.TileMatched 自动弹文字
        this.comboFeedback = effectLayer.addComponent(ComboFeedback);
        // 预加载碎片图（异步，第一次三消时基本已就绪）
        MatchEffect.preload();
    }

    private fitDesignToCanvas(): void {
        // Canvas 已经按 ResolutionPolicy.SHOW_ALL 把当前设计区自适应到 viewport，业务根节点保持 1:1。
        this.node.setScale(1, 1, 1);
    }

    private bgSprite: Sprite | null = null;

    private drawGameBackground(): void {
        const size = ScreenAdapter.fullSize();
        const fallback = createNode(this.node, 'SkyFallback', 0, 0, size.width, size.height);
        fallback.setSiblingIndex(0);
        drawRect(fallback, size.width, size.height, colorFromHex('#86C9F8'), undefined, 0, 0);

        const bgNode = createNode(this.node, 'ChapterBackground', 0, 0, size.width, size.height);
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
    private async applyLevelBackground(level: { background?: string; chapterId?: string }, theme?: ResolvedLevelTheme): Promise<void> {
        if (!this.bgSprite) return;
        if (theme?.background) {
            this.loadBackgroundSpriteByPath(theme.background, 'art/bg/levelbg_france');
            return;
        }
        if (level.background) {
            this.loadBackgroundSpriteByPath(level.background, 'art/bg/levelbg_france');
            return;
        }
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

    private bindCanvasPointerFallback(): void {
        // v1.5.5：去掉全局 input.on(TOUCH_END) 监听。
        // TileActor.setup 已经在每个 tile 节点上注册了 node.on(TOUCH_END)，
        // 双重监听会导致快速点击时事件触发两次，造成 tile 状态混乱"丢失"。
        // 节点级监听天然只命中 tile 范围内的点击，且跨平台通用（H5/微信小游戏/Native 都支持）。
    }

    private onTouchEnd(_event: EventTouch): void {
        // 已废弃：保留 stub 避免 onDestroy 引用报错
    }

    onDestroy(): void {
        // v1.5.5：input.on 已不再注册，此处仅保留作为接口完整性
    }

    /**
     * 处理玩家点击 tile：同步消除模型（main v1.5.0 流程）
     * collectTile 内部已 playPickFeedback（缩到 0.18 隐藏），
     * 然后立刻 addTile 落槽 → 三消判定 → 瀑布特效。
     *
     * 注：飞入贝塞尔动效（同事 v6.3 的 playFlyToSlot）暂未引入，
     * 因为它需要 collectTile 不立即隐藏 selected tile，与 main 版 cover 机制冲突。
     * 等以后再做配合层改造，目前这版只引入"瀑布特效 + 成功/失败弹窗"。
     */
    private handleTilePicked(tileId: TileId): TileSelectionResult {
        // v1.5.3：covered tile 点击时先揭开，再按同一次点击进槽（同事 D 方案）
        if (this.board.isCovered(tileId)) {
            this.board.revealCoveredTile(tileId);
        }

        // v1.5.3：golden tile 点击后送入槽，再用邻居 type 触发棋盘全消
        const isGolden = this.board.isGolden(tileId);

        const tile = this.board.collectTile(tileId);
        if (!tile) return this.rejectTile(tileId, 'Tile is blocked or missing');

        this.audio.play('click', 0.8);
        this.session.recordMove();

        // 飞入动画：计算目标槽位世界坐标后让 BoardManager 播贝塞尔，飞完才落到 slot
        // v1.5.5：用 pendingFlyCount 预占槽位，避免 0.35s 飞行期间多次点击撞同一格
        const targetIndex = this.slot.getCount() + this.pendingFlyCount;
        const slotWorldPos = this.slot.getSlotWorldPosition(Math.min(targetIndex, this.slot.getCapacity() - 1));
        this.pendingFlyCount += 1;

        this.board.playFlyToSlot(tileId, slotWorldPos, () => {
            this.pendingFlyCount = Math.max(0, this.pendingFlyCount - 1);
            const slotResult = this.slot.addTile(tile);

            if (isGolden && !slotResult.matched) {
                // 金色 tile 消除规则（仅当未触发三消时执行）：
                //   ① 取槽内紧邻金色的相邻 type 作为目标 type；若无邻居则兜底 goldenTargetType
                //   ② 棋盘上找离金色 tile 物理坐标最近的 *2 张* 该 type tile，移除
                //   ③ 槽内清掉「金色自己 + 紧邻金色那 1 张同 type tile」
                //   总效果：1 张槽内邻居 + 2 张棋盘最近同 type + 金色自己 = 4 个对象消失
                //
                //   若金色入槽触发了三消（slotResult.matched），则走普通三消流程，
                //   不再执行金色特殊消除，避免双重消除导致逻辑混乱。
                const targetMatchKey = this.slot.getNeighborMatchKeyOfTile(tile.id) ?? this.board.getGoldenTargetMatchKey(tileId);
                if (targetMatchKey) {
                    const nearestIds = this.board.getNearestTilesOfMatchKey(targetMatchKey, tileId, 2);
                    if (nearestIds.length > 0) {
                        this.board.forceRemoveTiles(nearestIds);
                    }
                    const slotIds = this.slot.getTileIds();
                    const slotMatchKeys = this.slot.getCurrentMatchKeys();
                    const goldenIdx = slotIds.indexOf(tile.id);
                    let neighborSlotId: TileId | null = null;
                    if (goldenIdx >= 0) {
                        if (slotMatchKeys[goldenIdx + 1] === targetMatchKey) neighborSlotId = slotIds[goldenIdx + 1];
                        else if (slotMatchKeys[goldenIdx - 1] === targetMatchKey) neighborSlotId = slotIds[goldenIdx - 1];
                    }
                    this.slot.removeTilesByPredicate((slotTile) =>
                        slotTile.id === tile.id || slotTile.id === neighborSlotId,
                    );
                    const boardIdsToRemove: TileId[] = [tile.id];
                    if (neighborSlotId) boardIdsToRemove.push(neighborSlotId);
                    this.board.forceRemoveTiles(boardIdsToRemove);
                    this.audio.play('match', 1.0);
                    this.playMatchEffect([this.slot.getSlotWorldPosition(Math.max(0, this.slot.getCount()))]);
                    this.syncSnapshot('Golden cleared 2 nearest tiles.');
                } else {
                    this.slot.removeTilesByPredicate((slotTile) => slotTile.id === tile.id);
                    this.board.forceRemoveTiles([tile.id]);
                    this.syncSnapshot('Golden vanished (no target).');
                }
            } else if (isGolden && slotResult.matched) {
                // 金色 tile 触发了三消：棋盘上也移除金色 tile（它已经被 collectTile 标记 selected）
                this.board.forceRemoveTiles([tile.id]);
            }

            if (slotResult.matched) {
                this.audio.play('match', 0.9);
                // ⭐ 碎片爆裂特效: 在每张被消除的 slot tile 位置喷碎片
                this.spawnMatchEffectsForSlotMatch(slotResult.matchedTileIds);
                // ⭐ 派发事件让 ComboFeedback 收到
                director.emit(EventKeys.TileMatched, slotResult.matchedTileIds);
                this.board.markMatched(slotResult.matchedTileIds);
            }
            // === v1.6 hub 槽抖动 ===
            // - 普通投入 (无 match): 4=小, 5=中, 6=大
            // - 触发合并: combo 1 = 中波动; combo 2+ = 大波动
            this.applyHubShake(slotResult);
            this.session.slotTileIds = this.slot.getTileIds();
            this.session.remainingTiles = this.board.getRemainingCount();

            const slotFull = this.slot.getCount() >= this.slot.getEffectiveCapacity();
            if (this.board.getRemainingCount() === 0 && !this.board.hasRemainingPiggies()) {
                this.finishLevel(true);
            } else if (slotFull) {
                this.finishLevel(false);
            } else {
                this.syncSnapshot(slotResult.matched ? `Matched ${tile.icon}.` : `Picked ${tile.icon}.`);
            }
        });

        return {
            tileId,
            tileType: tile.type,
            accepted: true,
            // 飞入是异步的, 同步 return 时 match 结果还未产生; HUD 通过 syncSnapshot 异步刷新
            matched: false,
            matchedTileIds: [],
            slotFull: false,
        };
    }

    /**
     * v1.5.2：调用同事 MatchEffect v6.3 在每个被消除 tile 的槽内位置喷瀑布
     */
    private playMatchEffect(slotWorldPositions: Vec3[]): void {
        if (!this.effectLayer || !this.effectLayer.isValid) return;
        if (!slotWorldPositions || slotWorldPositions.length === 0) return;
        slotWorldPositions.forEach((pos) => {
            MatchEffect.playAt(pos, this.effectLayer);
        });
    }

    private syncSnapshot(message: string): void {
        this.session.message = message;
        this.session.slotTileIds = this.slot?.getTileIds?.() ?? [];
        this.session.remainingTiles = this.board?.getRemainingCount?.() ?? this.session.remainingTiles;
        this.updateHud();
    }

    /**
     * v1.6: 投入瓷砖后, 决定 hub 槽是否抖动以及抖动等级
     * 规则:
     *   - 若本次触发 match: combo 内第 1 次 = medium, combo 第 2+ 次 = large
     *   - 若未 match: 槽内总数 4=small, 5=medium, 6=large, 其他不动
     * @param slotResult addTile 返回结果
     */
    private applyHubShake(slotResult: { matched: boolean; countBeforeMatch: number }): void {
        const hubCfg = this.currentTheme?.effects?.hubShake;
        if (hubCfg?.enabled === false) return;
        const now = director.getTotalTime() / 1000;
        if (slotResult.matched) {
            const comboWindow = this.currentTheme?.effects?.combo?.comboWindowSec ?? LevelFlowController.COMBO_WINDOW_SEC;
            if (now - this.lastMatchTime > comboWindow) {
                this.comboCount = 1;
            } else {
                this.comboCount += 1;
            }
            this.lastMatchTime = now;
            const level: ShakeLevel = this.comboCount >= 2
                ? (hubCfg?.rules?.matchedCombo ?? 'large')
                : (hubCfg?.rules?.matchedFirst ?? 'medium');
            this.slot.playShake(level);
            return;
        }
        const n = slotResult.countBeforeMatch;
        const level = hubCfg?.rules?.unmatchedCounts?.[n];
        if (level) this.slot.playShake(level);
    }

    /**
     * 三消瞬间, 在 slot 中匹配掉的 N 张 tile 位置各喷一束碎片
     * 注: addTile 后已经把 matchedTileIds 拼出来, 但此时 slot 里只有最后一张未消除前的状态
     * 所以从 slot 现有 tile 数 + matched 数推回每张应在的槽位 index
     */
    private spawnMatchEffectsForSlotMatch(matchedTileIds: TileId[]): void {
        if (!this.effectLayer || !this.effectLayer.isValid) return;
        if (!matchedTileIds || matchedTileIds.length === 0) return;
        const count = matchedTileIds.length;
        // 三消时 slot 已经把 matched 三张移除, 取它们之前所在的最后 N 个槽位
        // 简化: 直接用 slot 中心点 + 槽间距估算, 让用户能看到从 slot 区域散开
        const slotCount = this.slot.getCount();
        // 被消除的 N 张原本占据的位置: index = slotCount, slotCount+1, ..., slotCount+N-1
        for (let i = 0; i < count; i += 1) {
            const idx = Math.min(slotCount + i, GAME_CONFIG.slotCapacity - 1);
            const worldPos = this.slot.getSlotWorldPosition(idx);
            MatchEffect.playAt(worldPos, this.effectLayer);
        }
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
