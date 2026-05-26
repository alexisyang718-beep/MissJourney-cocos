# Team Rules

## Branches

- `main`: stable branch, merged only by A.
- `feat/*`: feature branches for B/C/D.
- `chore/*`: project setup or architecture changes by A.
- `spike/*`: experiments and prototypes.

## Ownership

| Role | Owns | Must Not Change |
|---|---|---|
| A | `assets/scripts/core/`, `assets/scripts/data/`, `assets/scripts/game/flow/`, `docs/` | N/A |
| B | `assets/scripts/game/board/`, `assets/scripts/game/slot/`, `assets/scripts/game/booster/` | `ui/`, `core/`, `data/models/`, `resources/config/` |
| C | `assets/scripts/ui/` | `game/`, `core/`, `data/models/`, `resources/config/` |
| D | `assets/resources/config/`, `assets/scripts/tools/`, `docs/test/` | `game/board/`, `game/slot/`, `game/flow/`, `ui/` |

## Rules

1. Do not push directly to `main`.
2. One branch does one task.
3. Do not create new top-level folders without A.
4. Do not change files owned by another role without A.
5. `main` must stay openable and runnable every day.
6. Zip transfer and manual folder overwrite are forbidden.
