import { JsonAsset, resources } from 'cc';
import { GAME_CONFIG, RESOURCE_PATHS } from '../../core/Constants';
import { LevelId } from '../../core/Types';
import { LevelModel } from '../models/LevelModel';
import { ChapterRepository } from './ChapterRepository';

export class LevelRepository {
    static loadLevel(levelId: LevelId): Promise<LevelModel> {
        const path = `${RESOURCE_PATHS.levels}/level-${this.padLevelId(levelId)}`;
        return this.loadJson<LevelModel>(path)
            .then((level) => this.normalize(level))
            .then((level) => this.validateLevel(level));
    }

    static async loadLevelList(from = 1, to = 10): Promise<LevelModel[]> {
        const levels: LevelModel[] = [];
        for (let id = from; id <= to; id += 1) {
            try {
                levels.push(await this.loadLevel(id));
            } catch (_error) {
                // 关卡缺失视为不存在，跳过
            }
        }
        return levels;
    }

    /**
     * 对 v1 关卡 JSON 补全 v2 字段，向下兼容。
     * - 缺失 goal → clearAll
     * - 缺失 boosters → 用 allowedBoosters 推导 unlocked
     * - 缺失 chapterId → 通过 ChapterRepository.findByLevel 反查
     * - 缺失 stackProfile → 用 tiles 实际数据推断
     */
    private static async normalize(raw: LevelModel): Promise<LevelModel> {
        const level: LevelModel = { ...raw };

        if (!level.goal) {
            level.goal = { type: 'clearAll' };
        }

        if (!level.boosters) {
            level.boosters = {
                unlocked: [...(level.allowedBoosters ?? [])],
            };
        } else if (!level.boosters.unlocked) {
            level.boosters.unlocked = [...(level.allowedBoosters ?? [])];
        }

        if (!level.chapterId) {
            const chapter = await ChapterRepository.findByLevel(level.id);
            if (chapter) level.chapterId = chapter.id;
        }

        if (!level.stackProfile) {
            const maxLayer = level.tiles.reduce((m, t) => Math.max(m, t.layer ?? 0), 0);
            const shape = maxLayer === 0 ? 'flat' : maxLayer >= 3 ? 'tower' : 'pyramid';
            level.stackProfile = {
                maxLayers: maxLayer + 1,
                shape,
                tileCountHint: level.tiles.length,
            };
        }

        return level;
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
