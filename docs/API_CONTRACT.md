# API Contract

## High-level Flow

```text
UI -> LevelFlowController -> Board/Slot/Booster -> GameSession -> UI Snapshot
```

## UI Contract

C only talks to `LevelFlowController`:

- `startLevel(levelId)`
- `restartLevel()`
- `selectTile(tileId)`
- `useBooster(type)`
- `backToHome()`
- `getSnapshot()`

C must not call `BoardManager` or `SlotManager` directly.

## Game Logic Contract

B uses models from `data/models`:

- `LevelModel`
- `TileConfig`
- `TileRuntimeModel`
- `BoosterConfig`

B must not define duplicate level/tile/booster schemas.

## Config Contract

D writes JSON files that match `LEVEL_JSON_SCHEMA.md` and model files under `assets/scripts/data/models/`.
