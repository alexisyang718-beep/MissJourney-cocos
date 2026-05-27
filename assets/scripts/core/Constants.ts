export const GAME_CONFIG = {
    designWidth: 1080,
    designHeight: 1920,
    defaultLevelId: 1,
    slotCapacity: 7,
    matchCount: 3,
    boardRows: 8,
    boardCols: 7,
    boardLayers: 3,
    tileWidth: 112,
    tileHeight: 112,
    tileGapX: 104,
    tileGapY: 92,
    layerOffsetX: 26,
    layerOffsetY: -24,
    animationFast: 0.12,
    animationNormal: 0.22,
    animationSlow: 0.36,
} as const;

export const RESOURCE_PATHS = {
    levels: 'config/levels',
    boosters: 'config/game/boosters',
    tileTypes: 'config/game/tile-types',
    /** v2: 章节配置（数组形式的 chapters.json） */
    chapters: 'config/game/chapters',
} as const;

/** v2: 关卡进度存档使用的 localStorage key */
export const STORAGE_KEYS = {
    progress: 'tile-explorer:progress:v1',
} as const;

export const SCENE_NAMES = {
    home: 'Home',
    levelSelect: 'LevelSelect',
    game: 'Game',
} as const;
