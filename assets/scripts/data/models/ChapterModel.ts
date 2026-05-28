import { ChapterId, LevelId } from '../../core/Types';

/**
 * 章节配置。一个章节由若干连续关卡组成，对应一个国家/地标主题。
 * 视频参考：富士山+樱花、巴黎埃菲尔铁塔、瑞典、美国、意大利、葡萄牙...
 */
export interface ChapterModel {
    id: ChapterId;
    /** 章节展示名，如「巴黎」 */
    name: string;
    /** 地标名，如「埃菲尔铁塔」（章节切换页大标题） */
    landmarkName: string;
    /** 章节文案介绍 */
    description: string;
    /** 章节背景图 resources 相对路径（不带扩展名），如 "art/bg/levelbg_paris" */
    backgroundImage: string;
    /** v1.5：地图页章节卡片缩略图 resources 相对路径（可省略，省略时复用 backgroundImage） */
    mapThumbnail?: string;
    /** v1.5：地图页章节图标 emoji（如 🇫🇷），可省略 */
    flagEmoji?: string;
    /** 章节包含的关卡范围（含两端，闭区间） */
    levelRange: [LevelId, LevelId];
    /** 解锁条件：通关此关卡后解锁本章（null 表示初始解锁） */
    unlockAfterLevel?: LevelId | null;
    /** 显示顺序（小的在前） */
    order: number;
}

export interface ChapterTransitionContext {
    fromChapter: ChapterModel;
    toChapter: ChapterModel;
    /** 触发跳转的关卡 id（通常是 fromChapter 的最后一关） */
    triggerLevelId: LevelId;
}
