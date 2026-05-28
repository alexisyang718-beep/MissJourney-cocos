import { BoosterType, ChapterId, GameGoal, LevelId } from '../../core/Types';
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
    /** v3: 砖块底板图 resources 相对路径（不带扩展名）。如 "art/tile_base/base_white" */
    tileBase?: string;
    /** v1 兼容：本关允许出现哪些道具按钮 */
    allowedBoosters: BoosterType[];
    tiles: TileConfig[];
}
