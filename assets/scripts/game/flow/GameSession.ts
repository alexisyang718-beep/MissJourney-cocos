import { GameState } from '../../core/GameState';
import { BoosterType, LevelId, TileId } from '../../core/Types';
import { BoosterConfig, BoosterInventory } from '../../data/models/BoosterModel';
import { LevelModel } from '../../data/models/LevelModel';

export interface GameSnapshot {
    state: GameState;
    levelId: LevelId | null;
    moves: number;
    remainingTiles: number;
    slotTileIds: TileId[];
    boosters: BoosterInventory;
    message: string;
}

export class GameSession {
    state: GameState = GameState.Home;
    level: LevelModel | null = null;
    moves = 0;
    remainingTiles = 0;
    slotTileIds: TileId[] = [];
    boosters: BoosterInventory = { hint: 0, shuffle: 0, undo: 0 };
    message = '';

    start(level: LevelModel, boosterConfigs: BoosterConfig[]): void {
        this.state = GameState.Playing;
        this.level = level;
        this.moves = 0;
        this.remainingTiles = level.tiles.length;
        this.slotTileIds = [];
        this.boosters = { hint: 0, shuffle: 0, undo: 0 };
        boosterConfigs.forEach((booster) => {
            this.boosters[booster.id] = booster.initialCount;
        });
        this.message = `Level ${level.id} started`;
    }

    consumeBooster(type: BoosterType): boolean {
        if (this.boosters[type] <= 0) return false;
        this.boosters[type] -= 1;
        return true;
    }

    recordMove(): void {
        this.moves += 1;
    }

    setResult(win: boolean): void {
        this.state = win ? GameState.Win : GameState.Lose;
    }

    getSnapshot(): GameSnapshot {
        return {
            state: this.state,
            levelId: this.level?.id ?? null,
            moves: this.moves,
            remainingTiles: this.remainingTiles,
            slotTileIds: [...this.slotTileIds],
            boosters: { ...this.boosters },
            message: this.message,
        };
    }
}
