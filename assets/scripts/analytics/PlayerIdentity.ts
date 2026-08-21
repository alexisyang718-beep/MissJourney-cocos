/**
 * 玩家游客身份 (UUID v4) + 安装/启动元数据。
 * 纯逻辑模块：不依赖 cc，可被 vitest 直接测试。
 * 系统存储绑定与全局单例见 PlayerIdentityRuntime.ts。
 *
 * 生命周期：
 * - playerId 只在「localStorage 读不到合法 UUID」时生成（首次启动 / 重装 / 清数据），
 *   正常启动永远复用同一个 ID。
 * - firstLaunchDate 与 playerId 同时生成；installDays / launchIndex 由本模块持久化维护。
 */

export const PLAYER_ID_KEY = 'missjourney:player-id:v1';
export const FIRST_LAUNCH_DATE_KEY = 'missjourney:first-launch-date:v1';
export const LAUNCH_INDEX_KEY = 'missjourney:launch-index:v1';

export interface PlayerIdentityStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isPlayerId(value: string): boolean {
  return UUID_RE.test(value);
}

function formatBytes(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function v4FromBytes(bytes: Uint8Array): string {
  // RFC 4122 v4: version=4, variant=10
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  return formatBytes(bytes);
}

function cryptoUuid(): string | null {
  const cryptoApi = (globalThis as {
    crypto?: {
      randomUUID?: () => string;
      getRandomValues?: (array: Uint8Array) => Uint8Array;
    };
  }).crypto;
  if (!cryptoApi) return null;
  if (typeof cryptoApi.randomUUID === 'function') {
    try {
      const value = cryptoApi.randomUUID();
      if (isPlayerId(value)) return value;
    } catch {
      // fall through to next source
    }
  }
  if (typeof cryptoApi.getRandomValues === 'function') {
    try {
      const bytes = new Uint8Array(16);
      cryptoApi.getRandomValues(bytes);
      return v4FromBytes(bytes);
    } catch {
      // fall through to Math.random
    }
  }
  return null;
}

function mathRandomUuid(): string {
  const bytes = new Uint8Array(16);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Math.floor(Math.random() * 256);
  }
  return v4FromBytes(bytes);
}

/**
 * 生成 v4 UUID。
 * 优先 Web Crypto (randomUUID → getRandomValues);
 * Android JSB 无 crypto 时降级 Math.random (格式仍为合法 v4)。
 */
export function generatePlayerId(): string {
  return cryptoUuid() ?? mathRandomUuid();
}

function dateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const NOOP_STORAGE: PlayerIdentityStorage = Object.freeze({
  getItem: (): string | null => null,
  setItem: (): void => undefined,
});

export class PlayerIdentityStore {
  private readonly storage: PlayerIdentityStorage;
  private readonly now: () => Date;
  private id: string;
  /** 本次构造是否新建了身份（= 是否为首次启动用户，供 app_start.is_new_user 使用） */
  private readonly newlyCreated: boolean;

  public constructor(storage?: PlayerIdentityStorage, now?: () => Date) {
    this.storage = storage ?? NOOP_STORAGE;
    this.now = now ?? (() => new Date());
    const persisted = this.storage.getItem(PLAYER_ID_KEY);
    if (persisted && isPlayerId(persisted)) {
      this.id = persisted;
      this.newlyCreated = false;
      this.ensureFirstLaunchDate();
    } else {
      this.id = this.issueNewId();
      this.newlyCreated = true;
      this.storage.setItem(FIRST_LAUNCH_DATE_KEY, dateString(this.now()));
    }
  }

  public getId(): string {
    return this.id;
  }

  /** 本次启动是否为「新建身份」——即首次启动用户。 */
  public isNewUser(): boolean {
    return this.newlyCreated;
  }

  /** 距离首次启动的天数，首日为 0。 */
  public getInstallDays(): number {
    const first = this.storage.getItem(FIRST_LAUNCH_DATE_KEY);
    if (!first) return 0;
    const firstMs = new Date(`${first}T00:00:00`).getTime();
    if (Number.isNaN(firstMs)) return 0;
    const todayStart = new Date(this.now().getFullYear(), this.now().getMonth(), this.now().getDate()).getTime();
    return Math.max(0, Math.round((todayStart - firstMs) / 86400000));
  }

  /** 用户历史启动次数（自 1 开始），调用一次 +1 并持久化。 */
  public recordLaunch(): number {
    const raw = this.storage.getItem(LAUNCH_INDEX_KEY);
    const prev = raw && /^\d+$/.test(raw) ? parseInt(raw, 10) : 0;
    const next = prev + 1;
    try {
      this.storage.setItem(LAUNCH_INDEX_KEY, String(next));
    } catch (error) {
      console.warn('[PlayerIdentity] persist launch index failed', error);
    }
    return next;
  }

  /** 调试/风控用：强制换新身份并持久化。正常流程永不调用。 */
  public reset(): string {
    this.id = this.issueNewId();
    this.storage.setItem(FIRST_LAUNCH_DATE_KEY, dateString(this.now()));
    return this.id;
  }

  private ensureFirstLaunchDate(): void {
    if (!this.storage.getItem(FIRST_LAUNCH_DATE_KEY)) {
      this.storage.setItem(FIRST_LAUNCH_DATE_KEY, dateString(this.now()));
    }
  }

  private issueNewId(): string {
    const id = generatePlayerId();
    try {
      this.storage.setItem(PLAYER_ID_KEY, id);
    } catch (error) {
      console.warn('[PlayerIdentity] persist failed', error);
    }
    return id;
  }
}
