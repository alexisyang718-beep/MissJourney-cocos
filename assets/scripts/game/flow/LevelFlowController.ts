import { _decorator, Component } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import { GameState } from '../../core/GameState';
import { BoosterType, LevelId, TileId, TileSelectionResult, BoosterUseResult } from '../../core/Types';
import { ConfigRepository } from '../../data/repositories/ConfigRepository';
import { LevelRepository } from '../../data/repositories/LevelRepository';
import { GameSession, GameSnapshot } from './GameSession';

const { ccclass } = _decorator;

@ccclass('LevelFlowController')
export class LevelFlowController extends Component {
    private readonly session = new GameSession();

    getSnapshot(): GameSnapshot {
        return this.session.getSnapshot();
    }

    async startLevel(levelId: LevelId = GAME_CONFIG.defaultLevelId): Promise<GameSnapshot> {
        this.session.state = GameState.Loading;
        const [level, boosters] = await Promise.all([
            LevelRepository.loadLevel(levelId),
            ConfigRepository.loadBoosters(),
        ]);
        this.session.start(level, boosters);
        return this.getSnapshot();
    }

    async restartLevel(): Promise<GameSnapshot> {
        const levelId = this.session.level?.id ?? GAME_CONFIG.defaultLevelId;
        return this.startLevel(levelId);
    }

    backToHome(): GameSnapshot {
        this.session.state = GameState.Home;
        this.session.message = 'Back to home';
        return this.getSnapshot();
    }

    selectTile(tileId: TileId): TileSelectionResult {
        if (this.session.state !== GameState.Playing) {
            return this.rejectTile(tileId, 'Game is not playing');
        }
        this.session.recordMove();
        this.session.message = `Selected ${tileId}`;
        return {
            tileId,
            tileType: '',
            accepted: true,
            matched: false,
            matchedTileIds: [],
            slotFull: false,
        };
    }

    useBooster(type: BoosterType): BoosterUseResult {
        if (this.session.state !== GameState.Playing) {
            return { success: false, type, message: 'Game is not playing' };
        }
        if (!this.session.consumeBooster(type)) {
            return { success: false, type, message: `No ${type} left` };
        }
        this.session.message = `${type} used`;
        return { success: true, type, message: this.session.message };
    }

    finishLevel(win: boolean): GameSnapshot {
        this.session.setResult(win);
        this.session.message = win ? 'Level cleared' : 'Game over';
        return this.getSnapshot();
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
