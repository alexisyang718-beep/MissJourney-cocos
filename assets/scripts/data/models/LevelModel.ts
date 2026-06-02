import { BoosterType, ChapterId, GameGoal, LevelId } from '../../core/Types';
import { LevelThemeOverride } from './LevelThemeModel';
import { TileConfig } from './TileModel';

/**
 * 关卡堆叠形状预设（仅用于设计参考 / D 侧批量生成提示，不影响运行时）。
 * - flat: 单层平铺
 * - pyramid: 金字塔（视频中关3）
 * - tower: 多层塔（视频中关4）
 * - irregular: 不规则手摆
 */
export type StackShape = 'flat' | 'pyramid' | 'tower' | 'irregular';

export interface StackProfile {
    /** 设计层数（仅描述用，运行时按 tile.layer 实际计算） */
    maxLayers: number;
    shape: StackShape;
    /** 总牌数提示（实际以 tiles.length 为准） */
    tileCountHint?: number;
}

/**
 * 道具配置：本关解锁哪些道具 + 进入本关时初始/补充的次数。
 * 跨关继承时，由 ProgressRepository 与本配置叠加。
 */
export interface LevelBoosterConfig {
    /** 本关解锁的道具（含历史已解锁项），未列出的视为锁定 */
    unlocked: BoosterType[];
    /**
     * 本关进入时为各道具补充到至少 N 次（不会扣减玩家已有的多余次数）。
     * 用法：进入关卡时 inventory[type] = max(inventory[type], grantTo[type] ?? 0)
     */
    grantTo?: Partial<Record<BoosterType, number>>;
}

/** v1.5.3: 障碍物（小猪）—— 2×2 大小，placed 在 layer 之间 */
export interface PiggyObstacle {
    /** 唯一 id（关卡内） */
    id: string;
    /** 锚点行（小猪占 [row, row+1] × [col, col+1]） */
    row: number;
    /** 锚点列 */
    col: number;
    /**
     * 被 cover 的目标 layer（消除该 layer 上 4 个对应格的 tile 后小猪移除）。
     * 默认 0（最表层）
     */
    coverLayer?: number;
}

/** v1.5.3: 关卡级机制配置（part1 玩法扩展） */
export interface LevelMechanics {
    /** 难度1：开局黑乌鸦叼走 N 个 tile 到槽位 */
    crowSnatchCount?: number;
    /** 难度2：随机遮挡 N 个 tile（玩家必须先点一次揭开，再点一次才送入槽） */
    coverTileCount?: number;
    /** 难度3：小猪范围遮挡列表 */
    piggies?: PiggyObstacle[];
    /** 难度4：收集槽锁死最右 N 个槽位 */
    slotLockRight?: number;
    /** 容易1：金色 tile 数量（随机抽 N 个 tile 标为金色） */
    goldenTileCount?: number;
}

export interface LevelModel {
    id: LevelId;
    name: string;
    difficulty: number;
    rows: number;
    cols: number;
    layers: number;
    /** v2: 归属章节 id（缺省时由 ChapterRepository 反查） */
    chapterId?: ChapterId;
    /** v2: 通关目标，缺省 { type:'clearAll' } */
    goal?: GameGoal;
    /** v2: 堆叠形状描述（设计参考） */
    stackProfile?: StackProfile;
    /** v2: 道具解锁/补充配置；缺省时回退到 allowedBoosters + ConfigRepository 的全局默认 */
    boosters?: LevelBoosterConfig;
    /** v3: 关卡级背景图 resources 相对路径（不带扩展名）。优先级高于章节默认背景 */
    background?: string;
    /** v4: 关卡主题覆盖。UI 配置（图标/底盘/背景等）统一由 level-themes 管理 */
    theme?: LevelThemeOverride;
    /** v1.5.3: 本关收集槽容量（不填则用 GAME_CONFIG.slotCapacity） */
    slotCapacity?: number;
    /** v1.5.3: 玩法机制配置（part1） */
    mechanics?: LevelMechanics;
    /** v1 兼容：本关允许出现哪些道具按钮 */
    allowedBoosters: BoosterType[];
    tiles: TileConfig[];
}
