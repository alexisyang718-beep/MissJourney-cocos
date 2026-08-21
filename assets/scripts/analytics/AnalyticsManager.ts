/**
 * AnalyticsManager — MissJourney 埋点核心管理器。
 * 依据《MissJourney_事件埋点需求.xlsx》实现第一版 7 个事件：
 *   app_start / session_end / home_show / home_start_click / level_start / level_end / level_restart
 * 需求文档明确：第一版不接 tile_click / combo 等高频事件。
 *
 * 职责：
 * - 自动补齐公共字段：user_id / session_id / app_version / platform / channel / client_time_ms
 * - 会话管理：前台周期 = 一个 session；退后台/关闭时上报 session_end（含局内汇总信息，即"合并上报"）
 * - 尝试管理：attempt_id / attempt_no / restart_no_in_level 生成与持久化
 * - 道具汇总：hint/shuffle/undo 使用次数随 level_end 一起上报（不单独打高频事件）
 * - 上报通道：注册的 sinks（默认 FirebaseSink → 原生 Firebase Analytics SDK）
 *
 * 依赖 cc（sys/game）与 ProgressRepository；PlayerIdentity 为纯逻辑可测模块。
 */
import { sys } from 'cc';

import { APP_VERSION } from '../core/Constants';
import { ProgressRepository } from '../data/repositories/ProgressRepository';
import { PlayerIdentity, getPlayerId } from './PlayerIdentityRuntime';
import { firebaseSink, type AnalyticsParams, type AnalyticsSink } from './FirebaseSink';

export type LevelStartSource = 'home' | 'next' | 'retry' | 'chapter_start';
export type LevelResult = 'win' | 'fail';
export type FailReason = 'slot_full' | 'quit' | 'unknown';

const ATTEMPT_NO_KEY = 'missjourney:attempt-no:v1';

interface AttemptInfo {
  id: string;
  levelId: number;
  startMs: number;
}

function storage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  return sys.localStorage ?? null;
}

function readJsonMap(key: string): Record<number, number> {
  try {
    const raw = storage()?.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, number>;
      const out: Record<number, number> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (/^\d+$/.test(k) && typeof v === 'number') out[Number(k)] = v;
      }
      return out;
    }
  } catch (error) {
    console.warn('[Analytics] read map failed', key, error);
  }
  return {};
}

function writeJsonMap(key: string, map: Record<number, number>): void {
  try {
    storage()?.setItem(key, JSON.stringify(map));
  } catch (error) {
    console.warn('[Analytics] persist map failed', key, error);
  }
}

export class AnalyticsManager {
  private static _instance: AnalyticsManager | null = null;

  public static get instance(): AnalyticsManager {
    if (!AnalyticsManager._instance) {
      AnalyticsManager._instance = new AnalyticsManager();
    }
    return AnalyticsManager._instance;
  }

  private readonly sinks: AnalyticsSink[] = [firebaseSink];

  // ---- 会话状态（前台周期） ----
  private sessionId = '';
  private sessionStartMs = 0;
  private sessionActive = false;
  private homeShowIndex = 0;
  private appStarted = false;

  // ---- 会话汇总（session_end 合并上报用） ----
  private sLevelsStarted = 0;
  private sLevelsCompleted = 0;
  private sLevelsFailed = 0;
  private sRestarts = 0;
  private sMaxLevelReached = 0;

  // ---- 尝试状态 ----
  private attempt: AttemptInfo | null = null;
  private lastAttempt: AttemptInfo | null = null;
  private attemptSeq = 0;
  private boosterUsed = { hint: 0, shuffle: 0, undo: 0 };
  private restartNoByLevel: Record<number, number> = {};
  private attemptNoCache: Record<number, number> | null = null;

  private constructor() {
    this.beginSession();
  }

  // ===== 生命周期 =====

  /** 冷启动：app_start。仅调用一次。 */
  public trackAppStart(): void {
    if (this.appStarted) return;
    this.appStarted = true;
    const launchIndex = PlayerIdentity.recordLaunch();
    this.emit('app_start', {
      is_new_user: PlayerIdentity.isNewUser(),
      install_days: PlayerIdentity.getInstallDays(),
      launch_index: launchIndex,
    });
  }

  /** 退后台/关闭/页面隐藏：session_end（同一 session 只报一次）。 */
  public trackSessionEnd(): void {
    if (!this.sessionActive) return;
    this.sessionActive = false;
    const durationSec = Math.max(0, Math.round((Date.now() - this.sessionStartMs) / 1000));
    this.emit('session_end', {
      duration_sec: durationSec,
      levels_started: this.sLevelsStarted,
      levels_completed: this.sLevelsCompleted,
      levels_failed: this.sLevelsFailed,
      restart_count: this.sRestarts,
      max_level_reached: this.sMaxLevelReached,
      max_cleared_level_id: this.maxClearedLevelId(),
    });
  }

  /** 重新回到前台：开启新 session（新 session_id），汇总计数清零。 */
  public resumeSession(): void {
    if (this.sessionActive) return;
    this.beginSession();
  }

  // ===== 首页 =====

  /** home_show：每次回到首页都上报，show_index 每 session 从 1 开始。 */
  public trackHomeShow(nextLevelId: number): void {
    this.homeShowIndex += 1;
    this.emit('home_show', {
      show_index: this.homeShowIndex,
      next_level_id: nextLevelId,
      max_cleared_level_id: this.maxClearedLevelId(),
    });
  }

  /** home_start_click：首页 Start Journey / Play 点击（章节起始页不算）。 */
  public trackHomeStartClick(nextLevelId: number): void {
    this.emit('home_start_click', {
      next_level_id: nextLevelId,
      max_cleared_level_id: this.maxClearedLevelId(),
    });
  }

  // ===== 关卡 =====

  /**
   * level_start：棋盘准备好、玩家可操作时触发。
   * 生成 attempt_id（a_<levelId>_<seq>）、attempt_no（同 user_id+level_id 持久递增）、
   * 记录尝试开始时间与道具计数基线。
   */
  public trackLevelStart(levelId: number, source: LevelStartSource): void {
    this.attemptSeq += 1;
    this.attempt = {
      id: `a_${levelId}_${String(this.attemptSeq).padStart(3, '0')}`,
      levelId,
      startMs: Date.now(),
    };
    this.lastAttempt = null;
    this.boosterUsed = { hint: 0, shuffle: 0, undo: 0 };
    if (source !== 'retry') {
      this.restartNoByLevel[levelId] = 0;
    }
    const attemptNo = this.incrementAttemptNo(levelId);
    this.sLevelsStarted += 1;
    this.sMaxLevelReached = Math.max(this.sMaxLevelReached, levelId);
    this.emit('level_start', {
      level_id: levelId,
      attempt_id: this.attempt.id,
      attempt_no: attemptNo,
      source,
      is_restart: source === 'retry',
    });
  }

  /**
   * level_end：关卡胜利/失败结果确定时触发（同一 attempt_id 只报一次）。
   * 汇总本尝试的道具使用次数与耗时；可选统计 move_count / remaining_tiles / slot_count。
   */
  public trackLevelEnd(
    result: LevelResult,
    failReason?: FailReason,
    stats?: { moves?: number; remainingTiles?: number; slotCount?: number },
  ): void {
    const current = this.attempt;
    if (!current) return;
    const durationSec = Math.max(0, Math.round((Date.now() - current.startMs) / 1000));
    this.emit('level_end', {
      level_id: current.levelId,
      attempt_id: current.id,
      result,
      duration_sec: durationSec,
      fail_reason: result === 'fail' ? (failReason ?? 'unknown') : null,
      move_count: stats?.moves ?? 0,
      remaining_tiles: stats?.remainingTiles ?? 0,
      slot_count: stats?.slotCount ?? 0,
      booster_hint_used: this.boosterUsed.hint,
      booster_shuffle_used: this.boosterUsed.shuffle,
      booster_undo_used: this.boosterUsed.undo,
    });
    if (result === 'win') {
      this.sLevelsCompleted += 1;
    } else {
      this.sLevelsFailed += 1;
    }
    this.lastAttempt = current;
    this.attempt = null;
  }

  /**
   * level_restart：玩家主动点击 Retry/Restart 时，先报本事件再进入新的 level_start。
   * from_result=true 表示从失败/结果页点击 Retry；false 为 HUD 主动重开。
   */
  public trackLevelRestart(fromResult: boolean): void {
    const source = this.attempt ?? this.lastAttempt;
    if (!source) return;
    const durationSec = Math.max(0, Math.round((Date.now() - source.startMs) / 1000));
    this.restartNoByLevel[source.levelId] = (this.restartNoByLevel[source.levelId] ?? 0) + 1;
    this.sRestarts += 1;
    this.emit('level_restart', {
      level_id: source.levelId,
      attempt_id: source.id,
      duration_before_restart_sec: durationSec,
      restart_no_in_level: this.restartNoByLevel[source.levelId],
      from_result: fromResult,
    });
    this.attempt = null;
    this.lastAttempt = null;
  }

  /** 记录本尝试中某道具的成功使用次数（随 level_end 汇总上报）。 */
  public recordBoosterUsed(type: 'hint' | 'shuffle' | 'undo'): void {
    this.boosterUsed[type] += 1;
  }

  // ===== 内部 =====

  private beginSession(): void {
    this.sessionId = this.newSessionId();
    this.sessionStartMs = Date.now();
    this.sessionActive = true;
    this.homeShowIndex = 0;
    this.sLevelsStarted = 0;
    this.sLevelsCompleted = 0;
    this.sLevelsFailed = 0;
    this.sRestarts = 0;
    this.sMaxLevelReached = 0;
    this.restartNoByLevel = {};
  }

  private newSessionId(): string {
    const d = new Date();
    const pad = (n: number, len = 2): string => String(n).padStart(len, '0');
    const date = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    const seq = Math.floor(Math.random() * 900 + 100);
    return `s_${date}_${seq}`;
  }

  private maxClearedLevelId(): number {
    try {
      return ProgressRepository.load().maxClearedLevelId;
    } catch (error) {
      return 0;
    }
  }

  private incrementAttemptNo(levelId: number): number {
    if (!this.attemptNoCache) {
      this.attemptNoCache = readJsonMap(ATTEMPT_NO_KEY);
    }
    const next = (this.attemptNoCache[levelId] ?? 0) + 1;
    this.attemptNoCache[levelId] = next;
    writeJsonMap(ATTEMPT_NO_KEY, this.attemptNoCache);
    return next;
  }

  private detectPlatform(): string {
    // 生产构建下 sys.platform 字符串可能被混淆（如 web 上为 DESKTOP_BROWSER），
    // 用 isNative/isBrowser + sys.os 判断更可靠：
    try {
      if (sys.isNative) {
        const os = String(sys.os);
        if (os.indexOf('iOS') >= 0) return 'ios';
        if (os.indexOf('Android') >= 0) return 'android';
        return 'unknown';
      }
      if (sys.isBrowser) return 'web';
    } catch (error) {
      // fall through
    }
    const p = String(sys.platform);
    if (p === 'android' || p === 'ios') return p;
    if (p === 'win32' || p === 'macos' || p === 'linux' || p.indexOf('BROWSER') >= 0) return 'web';
    return 'unknown';
  }

  private emit(eventId: string, params: AnalyticsParams): void {
    const common: AnalyticsParams = {
      user_id: getPlayerId(),
      session_id: this.sessionId,
      app_version: APP_VERSION.replace(/^v/, ''),
      platform: this.detectPlatform(),
      channel: 'unknown',
      client_time_ms: Date.now(),
    };
    const merged: AnalyticsParams = { ...common };
    for (const [key, value] of Object.entries(params)) {
      if (value !== null && value !== undefined) {
        merged[key] = value;
      }
    }
    for (const sink of this.sinks) {
      try {
        sink.send(eventId, merged);
      } catch (error) {
        console.warn(`[Analytics] sink failed for ${eventId}`, error);
      }
    }
    console.log(`[Analytics] ${eventId}`, JSON.stringify(merged));
  }
}
