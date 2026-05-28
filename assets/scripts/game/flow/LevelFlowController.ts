import { _decorator, Component, Node, Sprite, UITransform, Vec3, director } from 'cc';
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
import { SequenceFrameRenderer } from '../../ui/effects/SequenceFrameRenderer';
import { ComboFeedback } from '../../ui/effects/ComboFeedback';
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
    private effectLayer!: Node;

    protected start(): void {
        void this.bootstrap();
    }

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
        // 刷新背景图：按章节配置加载
        await this.applyChapterBackground(level.chapterId);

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
            onRevive: () => this.reviveAndContinue(),
            stuckTypes: this.slot?.getCurrentTypes?.() ?? [],
        });
        return this.getSnapshot();
    }

    /** 复活: 清空槽位继续游戏, 不重启关卡 */
    private reviveAndContinue(): GameSnapshot {
        this.slot.reset();
        this.session.state = GameState.Playing;
        this.session.message = 'Revived';
        this.result.hide();
        this.syncSnapshot('Revived: tray cleared, keep going!');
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

    private buildRuntimeView(): void {
        this.node.removeAllChildren();
        this.audio = new AudioFeedback(this.node);
        this.audio.playBgm(0.22);
        ensureTransform(this.node, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        this.fitDesignToCanvas();
        this.drawGameBackground();

        const slotNode = createNode(this.node, 'Slot', 0, 650, 980, 134);
        slotNode.setSiblingIndex(10);
        this.slot = slotNode.addComponent(SlotManager);

        const boardNode = createNode(this.node, 'Board', 0, 50, 980, 1120);
        boardNode.setSiblingIndex(20);
        this.board = boardNode.addComponent(BoardManager);
        this.bindCanvasPointerFallback();

        const hudNode = createNode(this.node, 'HUD', 0, 0);
        hudNode.setSiblingIndex(30);
        this.hud = hudNode.addComponent(HudView);
        this.hud.bind({
            onBack: () => this.backToHome(),
            onRestart: () => { void this.restartLevel(); },
            onTileDebugSelect: (tileId) => this.selectTile(tileId),
            onBooster: (type) => this.useBooster(type),
            onGotoLevel: (levelId) => { void this.startLevel(Math.max(1, levelId)); },
        });

        const resultNode = createNode(this.node, 'Result', 0, 0, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        resultNode.setSiblingIndex(40);
        this.result = resultNode.addComponent(ResultView);
        this.result.hide();

        // 顶层特效层 (碎片爆裂 + Combo 文字), 全屏覆盖, 最高 sibling
        const effectLayer = createNode(this.node, 'EffectLayer', 0, 0, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        effectLayer.setSiblingIndex(50);
        this.effectLayer = effectLayer;
        // ComboFeedback 监听 EventKeys.TileMatched 自动弹文字
        effectLayer.addComponent(ComboFeedback);
        // 预加载碎片图 (异步, 第一次三消时基本已就绪)
        MatchEffect.preload();

        // ============ SequenceFrameRenderer 烟雾测试 — 5 个 PNG 序列帧动画画廊 ============
        this.scheduleOnce(() => {
            if (!this.effectLayer || !this.effectLayer.isValid) return;
            const gallery: { name: string; pos: [number, number]; scale: number }[] = [
                { name: 'wellDone3Bird',    pos: [-300,  500], scale: 0.5 },
                { name: 'ToastWellDone',    pos: [ 300,  500], scale: 0.5 },
                { name: 'PassCelebrate1',   pos: [   0,  150], scale: 0.4 },
                { name: 'ReviveSorrowBird', pos: [-300, -250], scale: 0.5 },
                { name: 'GoldenPig',        pos: [ 300, -250], scale: 0.6 },
            ];
            for (const item of gallery) {
                const testNode = createNode(this.effectLayer, `Seq_${item.name}`, item.pos[0], item.pos[1]);
                testNode.setScale(item.scale, item.scale, 1);
                const renderer = testNode.addComponent(SequenceFrameRenderer);
                renderer.autoPlay = true;
                renderer.autoLoop = true;
                renderer.load(item.name, () => {
                    console.log(`[SeqFrame] ${item.name} loaded, anims=${renderer.listAnimations().join(',')}`);
                });
            }
        }, 0.5);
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

        // 飞入动画: 计算目标槽位世界坐标后让 BoardManager 播贝塞尔, 飞完才落到 slot
        const targetIndex = this.slot.getCount();
        const slotWorldPos = this.slot.getSlotWorldPosition(Math.min(targetIndex, GAME_CONFIG.slotCapacity - 1));

        this.board.playFlyToSlot(tileId, slotWorldPos, () => {
            const slotResult = this.slot.addTile(tile);
            if (slotResult.matched) {
                this.audio.play('match', 0.9);
                // ⭐ 碎片爆裂特效: 在每张被消除的 slot tile 位置喷碎片
                //    被消除的 tile 此时还在 slot 视图里 (markMatched 之前), 用 slot 槽位世界坐标
                this.spawnMatchEffectsForSlotMatch(slotResult.matchedTileIds);
                // ⭐ 派发事件让 ComboFeedback 收到
                director.emit(EventKeys.TileMatched, slotResult.matchedTileIds);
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
        });

        return {
            tileId,
            tileType: tile.type,
            accepted: true,
            matched: false,
            matchedTileIds: [],
            slotFull: false,
        };
    }

    private syncSnapshot(message: string): void {
        this.session.message = message;
        this.session.slotTileIds = this.slot?.getTileIds?.() ?? [];
        this.session.remainingTiles = this.board?.getRemainingCount?.() ?? this.session.remainingTiles;
        this.updateHud();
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
