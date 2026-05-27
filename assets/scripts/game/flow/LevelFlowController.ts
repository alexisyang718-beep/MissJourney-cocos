import { _decorator, Component, Sprite } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { GameState } from '../../core/GameState';
import { BoosterType, LevelId, TileId, TileSelectionResult, BoosterUseResult } from '../../core/Types';
import { ConfigRepository } from '../../data/repositories/ConfigRepository';
import { LevelRepository } from '../../data/repositories/LevelRepository';
import { BoardManager } from '../board/BoardManager';
import { SlotManager } from '../slot/SlotManager';
import { HudView } from '../../ui/hud/HudView';
import { ResultView } from '../../ui/result/ResultView';
import { AudioFeedback } from '../feedback/AudioFeedback';
import { colorFromHex, createLabel, createNode, drawCircle, drawRect, ensureTransform, loadSpriteFrameFromResources } from '../../ui/common/UiFactory';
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

        this.session.start(level, boosters);
        this.result.hide();
        this.slot.reset();
        this.board.setup(level, tileTypes, (tile) => this.handleTilePicked(tile.id));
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
        if (!this.session.consumeBooster(type)) {
            this.syncSnapshot(`No ${type} left.`);
            return { success: false, type, message: this.session.message };
        }

        if (type === 'hint') {
            const target = this.board.getHintTile(this.slot.getCurrentTypes());
            if (!target) {
                this.session.boosters[type] += 1;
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
            this.session.boosters[type] += 1;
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
        this.result.show(win, {
            onNext: () => { void this.startLevel(this.session.level?.id ?? GAME_CONFIG.defaultLevelId); },
            onRetry: () => { void this.restartLevel(); },
            onHome: () => this.backToHome(),
            onRevive: () => this.reviveAndContinue(),
            stuckTypes: this.slot?.getCurrentTypes?.() ?? [],
        });
        return this.getSnapshot();
    }

    /**
     * 复活: 不重启关卡, 只清空槽位让玩家继续 (相当于一次免费的 Magic Wand)。
     * 截图死亡画面的"复活"按钮即此行为。
     */
    private reviveAndContinue(): GameSnapshot {
        this.slot.reset();
        this.session.state = GameState.Playing;
        this.session.message = 'Revived';
        this.result.hide();
        this.syncSnapshot('Revived: tray cleared, keep going!');
        return this.getSnapshot();
    }

    private async bootstrap(): Promise<void> {
        this.buildRuntimeView();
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
        });

        const resultNode = createNode(this.node, 'Result', 0, 0, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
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

    private drawGameBackground(): void {
        const fallback = createNode(this.node, 'SkyFallback', 0, 0, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        fallback.setSiblingIndex(0);
        drawRect(fallback, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight, colorFromHex('#86C9F8'), undefined, 0, 0);

        const bgNode = createNode(this.node, 'FujiSakuraBackground', 0, 0, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        bgNode.setSiblingIndex(1);
        const sprite = bgNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.loadBackgroundSprite(sprite);

    }

    private loadBackgroundSprite(sprite: Sprite): void {
        // 优先用新合并的 levelbg_france (来自 demo, 200KB JPG),
        // 失败才回退到旧版 levelbg_france_49_v2.png
        loadSpriteFrameFromResources('art/bg/levelbg_france', (frame) => {
            if (frame) { sprite.spriteFrame = frame; return; }
            loadSpriteFrameFromResources('art/bg/levelbg_france_49_v2', (fallback) => {
                if (fallback) sprite.spriteFrame = fallback;
            });
        });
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

        // 计算目标槽位世界坐标 (来自 TileTripGameReal flyToSlot 移植)
        const targetIndex = this.slot.getCount();
        const slotWorldPos = this.slot.getSlotWorldPosition(Math.min(targetIndex, GAME_CONFIG.slotCapacity - 1));

        // 飞入动画结束后, 真正把 tile 加入 slot 数据 + 触发匹配判定
        this.board.playFlyToSlot(tileId, slotWorldPos, () => {
            const slotResult = this.slot.addTile(tile);
            if (slotResult.matched) {
                this.audio.play('match', 0.9);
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
            matched: false,                 // 飞入动画异步完成, 同步返回时尚未匹配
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
