export const EventKeys = {
    GameStateChanged: 'game:state-changed',
    LevelLoaded: 'level:loaded',
    TileSelected: 'tile:selected',
    TileMatched: 'tile:matched',
    SlotChanged: 'slot:changed',
    BoosterUsed: 'booster:used',
    LevelWin: 'level:win',
    LevelLose: 'level:lose',
    HudRefresh: 'hud:refresh',
} as const;

export type EventKey = typeof EventKeys[keyof typeof EventKeys];
