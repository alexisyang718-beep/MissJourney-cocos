# Level JSON Schema

Path:

```text
assets/resources/config/levels/level-001.json
```

Example:

```json
{
  "id": 1,
  "name": "Level 1",
  "difficulty": 1,
  "rows": 8,
  "cols": 7,
  "layers": 3,
  "allowedBoosters": ["hint", "shuffle", "undo"],
  "tiles": [
    { "id": "L001_T001", "type": "cherry", "row": 0, "col": 0, "layer": 0 }
  ]
}
```

Rules:

1. Tile count must be divisible by 3.
2. Every `type` must exist in `assets/resources/config/game/tile-types.json`.
3. `row` range: `0 <= row < rows`.
4. `col` range: `0 <= col < cols`.
5. `layer` range: `0 <= layer < layers`.
6. IDs must be unique inside one level.
