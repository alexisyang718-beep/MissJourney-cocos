# Chapter JSON Schema (v2)

路径：

```text
assets/resources/config/game/chapters.json
```

数组文件，每个元素描述一个章节。章节按 `order` 升序加载。

## 完整示例

```json
[
  {
    "id": "fuji",
    "name": "富士山",
    "landmarkName": "富士山与樱花",
    "description": "富士山是日本的象征，山脚下盛开的樱花与雪山交相辉映，宁静而壮美。",
    "backgroundImage": "art/bg/levelbg_france",
    "levelRange": [1, 4],
    "unlockAfterLevel": null,
    "order": 1
  },
  {
    "id": "paris",
    "name": "巴黎",
    "landmarkName": "埃菲尔铁塔",
    "description": "埃菲尔铁塔是巴黎的象征，融合了工程奇迹和浪漫魅力。",
    "backgroundImage": "art/bg/levelbg_paris",
    "levelRange": [5, 8],
    "unlockAfterLevel": 4,
    "order": 2
  }
]
```

## 字段说明

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 章节唯一 id（建议小写英文，如 `fuji`、`paris`、`sweden`） |
| `name` | string | 是 | 章节展示名（如「巴黎」） |
| `landmarkName` | string | 是 | 地标名（章节切换页大标题，如「埃菲尔铁塔」） |
| `description` | string | 是 | 章节文案介绍（章节切换页正文） |
| `backgroundImage` | string | 是 | 背景图 resources 相对路径（不带扩展名），如 `art/bg/levelbg_paris` |
| `levelRange` | `[number, number]` | 是 | 章节包含的关卡 id 闭区间 `[from, to]` |
| `unlockAfterLevel` | `number \| null` | 否 | 通关此关卡后解锁本章；首章为 `null` |
| `order` | number | 是 | 显示顺序（小的在前） |

## 章节切换触发规则

由 `LevelFlowController` 在通关时通过 `ChapterRepository.detectChapterTransition` 判定：

- 本关 `id === fromChapter.levelRange[1]`（即本章最后一关）
- 且存在 `order` 排在下一位的章节

满足以上两条 → 派发 `EventKeys.ChapterTransitionStart` 事件并切到 `GameState.ChapterTransition`。

## 关卡 → 章节的归属

- 优先看关卡 JSON 里的 `chapterId` 字段。
- 缺省时 `LevelRepository.normalize` 会通过 `levelRange` 反查。

## 章节解锁存档

`ProgressRepository.unlockChapter(chapterId)` 在首次进入该章节时自动调用，存档键 `tile-explorer:progress:v1`。

## 默认背景兜底链

```text
chapter.backgroundImage → art/bg/levelbg_france → art/bg/levelbg_france_49_v2
```

任何一级加载成功即停止。

## D 的工作流

1. 在 `chapters.json` 数组里追加新章节。
2. 把对应背景图放到 `assets/resources/art/bg/`（带 `.meta`）。
3. 新增 `level-NNN.json`，可选填 `chapterId`（不填则按 `levelRange` 反查）。
4. 不需要修改任何 ts 代码。
