export const GAME_CONFIG = {
    designWidth: 1080,
    designHeight: 1920,
    defaultLevelId: 1,
    slotCapacity: 7,
    matchCount: 3,
    boardRows: 8,
    boardCols: 7,
    boardLayers: 3,
    tileWidth: 88,
    tileHeight: 88,
    tileGapX: 74,
    tileGapY: 68,
    layerOffsetX: 10,
    layerOffsetY: -8,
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
