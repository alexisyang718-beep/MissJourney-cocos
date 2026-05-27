# Level JSON Schema (v2)

路径：

```text
assets/resources/config/levels/level-001.json
```

## 完整示例

```json
{
  "id": 1,
  "name": "Level 1",
  "difficulty": 1,
  "chapterId": "fuji",
  "rows": 8,
  "cols": 7,
  "layers": 3,
  "goal": { "type": "clearAll" },
  "stackProfile": {
    "maxLayers": 2,
    "shape": "flat",
    "tileCountHint": 24
  },
  "boosters": {
    "unlocked": ["hint"],
    "grantTo": { "hint": 2 }
  },
  "allowedBoosters": ["hint", "shuffle", "undo"],
  "tiles": [
    { "id": "L001_T001", "type": "cherry", "row": 0, "col": 0, "layer": 0 },
    { "id": "L001_T002", "type": "cherry", "row": 0, "col": 1, "layer": 0, "x": -250, "y": 395 }
  ]
}
```

## 字段说明

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | number | 是 | 关卡 id，全局唯一 |
| `name` | string | 是 | 内部名 |
| `difficulty` | number | 是 | 1~5，仅用于参考 |
| `chapterId` | string | 否（v2） | 归属章节 id；缺省时由 `ChapterRepository.findByLevel` 自动反查 |
| `rows` / `cols` | number | 是 | 网格行列数 |
| `layers` | number | 是 | 设计层数（实际以 `tiles[].layer` 为准） |
| `goal` | object | 否（v2） | 通关目标，缺省 `{ "type": "clearAll" }` |
| `stackProfile` | object | 否（v2） | 堆叠形状描述，仅供 D 设计参考；不影响运行时 |
| `boosters` | object | 否（v2） | 本关道具配置（unlocked + grantTo），缺省时回退到 `allowedBoosters` |
| `allowedBoosters` | string[] | 是（v1 兼容） | 允许出现的道具按钮 |
| `tiles` | array | 是 | 牌列表 |

### `goal.type`

| 值 | 说明 |
|---|---|
| `clearAll` | 清空所有牌即胜利（默认） |
| `stepLimit` | 步数限制内清空，`goal.value` 为最大步数（预留） |
| `timeLimit` | 时间限制内清空，`goal.value` 为秒数（预留） |

### `stackProfile.shape`

| 值 | 视频参考 |
|---|---|
| `flat` | 单层平铺（关 1） |
| `pyramid` | 金字塔（关 3，中间高边缘低） |
| `tower` | 多层塔（关 4，4+ 层堆叠） |
| `irregular` | 不规则手摆 |

### `boosters` 字段

| 字段 | 说明 |
|---|---|
| `unlocked` | 本关已解锁的道具列表（未列出的按钮显示锁状态） |
| `grantTo` | 进入本关时为各道具补充到至少 N 次（取 `max(已有次数, target)`，不会扣减已有的多余次数） |

例：

```json
"boosters": {
  "unlocked": ["hint"],
  "grantTo": { "hint": 2 }
}
```

含义：本关只解锁 hint 道具；进入本关时若玩家已有 hint < 2 则补到 2，已有 >= 2 则保持不变。

### `tiles[]`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 关卡内唯一 |
| `type` | string | 是 | 必须存在于 `tile-types.json` |
| `row` | number | 是 | 0..rows-1 |
| `col` | number | 是 | 0..cols-1 |
| `layer` | number | 是 | 0..layers-1 |
| `x` | number | 否（v2） | 绝对像素 x，覆盖 row/col 推算（用于半格不规则摆放） |
| `y` | number | 否（v2） | 绝对像素 y，覆盖 row/col 推算 |

## 校验规则

1. `tiles.length` 必须是 3 的倍数（matchCount）。
2. `type` 必须在 `assets/resources/config/game/tile-types.json` 中存在。
3. `row` ∈ `[0, rows)`，`col` ∈ `[0, cols)`，`layer` ∈ `[0, layers)`。
4. `id` 在同一关卡内唯一。
5. `chapterId` 若填，必须在 `chapters.json` 中存在。

## 向下兼容

- v1 关卡 JSON 缺失 `goal / chapterId / stackProfile / boosters / x / y` 时，`LevelRepository.normalize` 会按规则自动补全，可直接运行。
- 旧的 `level-001.json` 不需要改动。
