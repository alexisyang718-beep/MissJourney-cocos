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

/** 每关直接对应同编号的 theme 文件夹（level 1 → theme-01, level 2 → theme-02 …） */
const LEVEL_ICON_THEME_ORDER = [
    1, 2, 3, 4, 5, 6, 7, 8, 9,
] as const;

/** 每个 theme 文件夹中的 icon 数量 */
const LEVEL_ICON_THEME_COUNTS: Record<number, number> = {
    1: 11,
    2: 33,
    3: 14,
    4: 16,
    5: 18,
    6: 18,
    7: 21,
    8: 22,
    9: 23,
};

// ── 底盘配置 ──────────────────────────────────────────────

/** 每关对应的底盘编号（1~32），指向 art/tile_base/base_XXX.png */
const LEVEL_TILE_BASE: Record<number, number> = {
    1: 1, 2: 2, 3: 3, 4: 4, 5: 5,
    6: 6, 7: 7, 8: 8, 9: 9, 10: 10,
    11: 11, 12: 12, 13: 13, 14: 14, 15: 15,
    16: 16, 17: 17, 18: 18, 19: 19, 20: 20,
    21: 21, 22: 22, 23: 23, 24: 24, 25: 25,
    26: 26, 27: 27, 28: 28, 29: 29, 30: 30,
    31: 31, 32: 32,
};

// ── 公开 API ──────────────────────────────────────────────

export function getLevelIconThemeId(levelId: LevelId): number {
    const index = ((levelId - 1) % LEVEL_ICON_THEME_ORDER.length + LEVEL_ICON_THEME_ORDER.length) % LEVEL_ICON_THEME_ORDER.length;
    return LEVEL_ICON_THEME_ORDER[index];
}

/**
 * 根据所需 icon 数量挑选 theme：
 * 1) 优先使用按关卡 id 循环出来的默认 theme；
 * 2) 默认 theme icon 不够时，沿 LEVEL_ICON_THEME_ORDER 顺次寻找容量足够的下一个 theme（环绕一圈）；
 * 3) 仍找不到才报错。
 */
function pickIconThemeForLevel(levelId: LevelId, requiredIcons: number): number {
    const total = LEVEL_ICON_THEME_ORDER.length;
    const startIdx = ((levelId - 1) % total + total) % total;
    for (let step = 0; step < total; step += 1) {
        const themeId = LEVEL_ICON_THEME_ORDER[(startIdx + step) % total];
        const cap = LEVEL_ICON_THEME_COUNTS[themeId] ?? 0;
        if (cap >= requiredIcons) return themeId;
    }
    return LEVEL_ICON_THEME_ORDER[startIdx];
}

/** 获取指定关卡的底盘资源路径（resources 相对路径，不带扩展名） */
export function getLevelTileBase(levelId: LevelId): string {
    const baseNum = LEVEL_TILE_BASE[levelId] ?? 1;
    return `art/tile_base/base_${String(baseNum).padStart(3, '0')}`;
}

export function buildLevelTileIcons(levelId: LevelId, tileTypes: TileTypeId[]): TileSkinMap {
    const orderedTypes = [...new Set(tileTypes)].filter((type) => type !== 'golden').sort();
    if (orderedTypes.length === 0) return {};
    const themeId = pickIconThemeForLevel(levelId, orderedTypes.length);
    const iconCount = LEVEL_ICON_THEME_COUNTS[themeId] ?? 0;
    if (orderedTypes.length > iconCount) {
        throw new Error(`Level ${levelId} needs ${orderedTypes.length} icons, but no theme has enough (best fallback: theme ${themeId} = ${iconCount}).`);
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
