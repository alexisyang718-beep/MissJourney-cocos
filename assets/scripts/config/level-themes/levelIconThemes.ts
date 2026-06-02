import { LevelId, TileTypeId } from '../../core/Types';
import { TileSkinMap } from '../../data/models/LevelThemeModel';

/**
 * 关卡视觉主题统一配置：图标主题 + 底盘
 *
 * 图标主题：每关对应一个 theme-XX 文件夹（art/level-theme-icons/theme-XX/）
 * 底盘：每关对应一张 base_XXX.png（art/tile_base/base_XXX.png）
 *
 * 两者都在此文件管理，关卡 JSON 不再包含 UI 相关字段。
 */

// ── 图标主题 ──────────────────────────────────────────────

const LEVEL_ICON_THEME_ORDER = [
    1, 2, 3, 5, 6, 4, 7, 8, 9, 10,
] as const;

const LEVEL_ICON_THEME_COUNTS: Record<number, number> = {
    1: 11,
    2: 13,
    3: 14,
    4: 16,
    5: 18,
    6: 18,
    7: 21,
    8: 22,
    9: 23,
    10: 33,
};

// ── 底盘配置 ──────────────────────────────────────────────

/** 每关对应的底盘编号（1~33），指向 art/tile_base/base_XXX.png */
const LEVEL_TILE_BASE: Record<number, number> = {
    1: 1,
    2: 2,
    3: 3,
    4: 4,
    5: 5,
    6: 6,
    7: 7,
    8: 8,
    9: 9,
    10: 10,
    11: 11,
    12: 12,
    13: 13,
    14: 14,
    15: 15,
    16: 16,
    17: 17,
    18: 18,
    19: 19,
    20: 20,
};

// ── 公开 API ──────────────────────────────────────────────

export function getLevelIconThemeId(levelId: LevelId): number {
    const index = ((levelId - 1) % LEVEL_ICON_THEME_ORDER.length + LEVEL_ICON_THEME_ORDER.length) % LEVEL_ICON_THEME_ORDER.length;
    return LEVEL_ICON_THEME_ORDER[index];
}

/** 获取指定关卡的底盘资源路径（resources 相对路径，不带扩展名） */
export function getLevelTileBase(levelId: LevelId): string {
    const baseNum = LEVEL_TILE_BASE[levelId] ?? 1;
    return `art/tile_base/base_${String(baseNum).padStart(3, '0')}`;
}

export function buildLevelTileIcons(levelId: LevelId, tileTypes: TileTypeId[]): TileSkinMap {
    const themeId = getLevelIconThemeId(levelId);
    const iconCount = LEVEL_ICON_THEME_COUNTS[themeId] ?? 0;
    const orderedTypes = [...new Set(tileTypes)].filter((type) => type !== 'golden').sort();
    if (orderedTypes.length === 0) return {};
    if (orderedTypes.length > iconCount) {
        throw new Error(`Level ${levelId} needs ${orderedTypes.length} icons, but theme ${themeId} only has ${iconCount}.`);
    }

    return orderedTypes.reduce<TileSkinMap>((acc, type, index) => {
        const slotNo = String(index + 1).padStart(3, '0');
        acc[type] = {
            iconAsset: `art/level-theme-icons/theme-${String(themeId).padStart(2, '0')}/${slotNo}`,
            matchKey: `slot-${slotNo}`,
        };
        return acc;
    }, {});
}
