import { JsonAsset, resources } from 'cc';
import { GAME_CONFIG, RESOURCE_PATHS } from '../../core/Constants';
import { LevelId } from '../../core/Types';
import { LevelModel } from '../models/LevelModel';

export class LevelRepository {
    static loadLevel(levelId: LevelId): Promise<LevelModel> {
        const path = `${RESOURCE_PATHS.levels}/level-${this.padLevelId(levelId)}`;
        return this.loadJson<LevelModel>(path).then((level) => this.validateLevel(level));
    }

    static async loadLevelList(from = 1, to = 10): Promise<LevelModel[]> {
        const levels: LevelModel[] = [];
        for (let id = from; id <= to; id += 1) {
            levels.push(await this.loadLevel(id));
        }
        return levels;
    }

    private static loadJson<T>(path: string): Promise<T> {
        return new Promise((resolve, reject) => {
            resources.load(path, JsonAsset, (error, asset) => {
                if (error || !asset) {
                    reject(new Error(`Config not found: ${path}`));
                    return;
                }
                resolve(asset.json as T);
            });
        });
    }

    private static padLevelId(levelId: LevelId): string {
        return String(levelId).padStart(3, '0');
    }

    private static validateLevel(level: LevelModel): LevelModel {
        if (!level || !Array.isArray(level.tiles)) {
            throw new Error('Invalid level config: missing tiles');
        }
        if (level.tiles.length % GAME_CONFIG.matchCount !== 0) {
            throw new Error(`Invalid level ${level.id}: tile count must be divisible by ${GAME_CONFIG.matchCount}`);
        }
        const ids = new Set<string>();
        level.tiles.forEach((tile) => {
            if (ids.has(tile.id)) throw new Error(`Invalid level ${level.id}: duplicated tile id ${tile.id}`);
            ids.add(tile.id);
        });
        return level;
    }
}
