export const GAME_CONFIG = {
    designWidth: 1080,
    designHeight: 1920,
    defaultLevelId: 1,
    slotCapacity: 7,
    matchCount: 3,
    boardRows: 8,
    boardCols: 7,
    boardLayers: 3,
    // 以下尺寸全部按 1080x1920 设计区计算 (历史: 旧版 demo 按 720x1280, 现 ×1.5 同步)
    tileWidth: 168,
    tileHeight: 168,
    tileGapX: 156,
    tileGapY: 138,
    layerOffsetX: 39,
    layerOffsetY: -36,
    animationFast: 0.12,
    animationNormal: 0.22,
    animationSlow: 0.36,
} as const;

export const RESOURCE_PATHS = {
    levels: 'config/levels',
    boosters: 'config/game/boosters',
    tileTypes: 'config/game/tile-types',
} as const;

export const SCENE_NAMES = {
    home: 'Home',
    levelSelect: 'LevelSelect',
    game: 'Game',
} as const;
