# 关卡主题配置框架

本框架用于把每关的背景、瓷砖底板、瓷砖 icon、音效、动效集中配置，减少后续多人分工时的代码冲突。

## 改哪里

- 全局默认：`assets/scripts/config/level-themes/defaultTheme.ts`
- 单关配置：`assets/scripts/config/level-themes/level-XXX.ts`
- 20 关索引：`assets/scripts/config/level-themes/index.ts`（一般不要改）
- 类型定义：`assets/scripts/data/models/LevelThemeModel.ts`

优先改对应单关文件，例如第 8 关只改 `level-008.ts`。

## 覆盖优先级

从低到高：

1. `defaultTheme.ts`
2. 旧关卡 JSON 里的 `background` / `tileBase`
3. `level-XXX.ts`
4. 关卡 JSON 内联 `theme`

## 常用示例

```ts
import { LevelThemeOverride } from '../../data/models/LevelThemeModel';

export const LEVEL_008_THEME: LevelThemeOverride = {
    label: 'Level 008 · Argentina',
    background: 'art/bg/levelbg_argentina_08',
    tileBase: 'art/tile_base/base_argentina',
    tileIcons: {
        gem_purple: { iconAsset: 'art/tile/argentina/gem_purple', icon: 'G', color: '#9B5DE5' },
        snowflake: { iconAsset: 'art/tile/argentina/snowflake', icon: 'S', color: '#A0E4FF' },
    },
    audio: {
        bgm: { path: 'audio/bgm/bgm_argentina', volume: 0.22 },
        sfx: {
            match: { path: 'audio/sfx/match_argentina', volume: 1.1 },
        },
    },
    effects: {
        match: {
            enabled: true,
            gravity: -2475,
            emitDuration: 0.8,
        },
        combo: {
            comboWindowSec: 1.5,
            randomAnimationEnabled: true,
        },
        hubShake: {
            rules: {
                unmatchedCounts: { 4: 'small', 5: 'medium', 6: 'large' },
                matchedFirst: 'medium',
                matchedCombo: 'large',
            },
        },
    },
};
```

## 当前已接入的运行时能力

- `background`：关卡背景。
- `tileBase`：棋盘和槽内 tile 底板。
- `tileIcons`：按 tile `type` 覆盖 icon 图片、文字兜底、颜色。
- `audio.bgm` / `audio.sfx`：BGM 和点击、消除、道具、胜负音效。
- `effects.boardEnter`：开局瓷砖下落。
- `effects.shuffle`：shuffle 龙卷风、中心球、棋盘抖动。
- `effects.match`：三消碎片瀑布粒子。
- `effects.combo`：中央/周边随机动图与 Great/Excellent 等飞字。
- `effects.hubShake`：收集槽抖动幅度、时长和触发规则。
- `effects.mechanics.crow/piggy/golden`：乌鸦、小猪、金色 tile 的视觉参数。

## 协作规则

1. 不同人尽量只改自己负责的 `level-XXX.ts`。
2. 新增资源时，放到 `assets/resources/...`，并提交 `.meta`。
3. 新增字段先补 `LevelThemeModel.ts`，再接入运行时代码。
4. 如果只是换素材，优先改配置，不要改 `BoardManager` / `LevelFlowController` 等核心流程。
