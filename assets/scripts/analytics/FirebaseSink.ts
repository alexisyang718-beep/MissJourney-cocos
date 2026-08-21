/**
 * Firebase Analytics Sink：把 AnalyticsManager.track 的事件桥到 Firebase。
 * 纯运行时环境探测，不 import cc（用 globalThis 探测 jsb/reflection）。
 *
 * 双通道（同一份事件同时走两条路）：
 * - 通道 1（原生 SDK，走 GMS）：Android 原生 → AppActivity.firebaseOnEvent(eventId, paramsJson)
 *   注意：Firebase SDK 非 debug 上传依赖 Google Play Services 测量服务；
 *   国内精简 GMS 的设备（如部分小米/红米）GMS 被禁用时此通道数据无法出网（仅本地排队）。
 * - 通道 2（GA4 Measurement Protocol 直发，不依赖 GMS）：HTTP POST 直发
 *   https://www.google-analytics.com/mp/collect，事件会进入 GA4 Realtime / 报表。
 *   需填入项目的 measurement_id（形如 G-XXXX）与 api_secret（控制台 数据流→事件→
 *   Measurement Protocol API 密钥）；未填占位符时自动跳过（零影响）。
 *
 * 降级设计：
 * - Android 原生：jsb.reflection 存在 → 调 AppActivity.firebaseOnEvent(eventId, paramsJson)
 *   Java 侧占位符未替换时静默跳过（REPLACE_WITH_ 检测），游戏功能零影响；
 * - Web：window.__firebaseLogEvent 由构建模板注入，未注入时静默跳过；
 * - 通道 2：占位符未填 / 环境无 XMLHttpRequest → 静默跳过；
 * - 全部占位符未填 = 纯 no-op，不抛错、不干扰主流程。
 *
 * 接入：AnalyticsManager 构造时注册 [firebaseSink]，事件统一走 AnalyticsManager.emit。
 */

export type AnalyticsParamValue = string | number | boolean | null | undefined;

export type AnalyticsParams = Record<string, AnalyticsParamValue>;

export interface AnalyticsSink {
  send(eventId: string, params: AnalyticsParams): void;
}

// ===== GA4 Measurement Protocol 直发通道（不依赖 GMS，绕开精简 GMS 设备上传卡死） =====
// 获取方式（Google Analytics 管理后台，非 Firebase 控制台）：
//   https://analytics.google.com → 左下角 Admin(齿轮) → Property 列选中 GA4 属性
//   → Data Streams → 点开 Android 应用流：
//     measurement_id：数据流详情页「数据流 ID」字段（App 数据流是纯数字，没有 G- 前缀）
//     api_secret：同一数据流详情页 → Measurement Protocol API secrets → Create
// 当前值（cbd-data 属性 / blockwin 数据流 / com.blockwin.game，接收 com.missjourney.game 上报）：
const GA4_MEASUREMENT_ID = '15461478568';
const GA4_API_SECRET = 'REPLACE_WITH_SECRET';
const MEASUREMENT_PROTOCOL_ENDPOINT = 'https://www.google-analytics.com/mp/collect';

interface JsbReflection {
  callStaticMethod(className: string, methodName: string, signature: string, ...args: string[]): unknown;
}

function nativeReflection(): JsbReflection | null {
  const jsb = (globalThis as { jsb?: { reflection?: JsbReflection } }).jsb;
  return jsb?.reflection ?? null;
}

/**
 * 构造 GA4 Measurement Protocol 请求体（纯函数，可测）。
 * MP 限制：参数名/值 ≤100 字符；值只支持 string/number/boolean（null 跳过）。
 * client_id 用玩家 UUID（user_id），保证跨会话可归因。
 */
export function formatMeasurementProtocolPayload(
  eventId: string,
  params: AnalyticsParams,
  clientId: string,
): string {
  const safeParams: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined) continue;
    if (typeof value === 'string') {
      safeParams[key] = value.length > 100 ? value.slice(0, 100) : value;
    } else {
      safeParams[key] = value;
    }
  }
  return JSON.stringify({
    client_id: clientId,
    events: [{ name: eventId, params: safeParams }],
  });
}

export class FirebaseSink implements AnalyticsSink {
  public send(eventId: string, params: AnalyticsParams): void {
    const reflection = nativeReflection();
    if (reflection) {
      this.sendNative(reflection, eventId, params);
    } else {
      this.sendWeb(eventId, params);
    }
    // 通道 2：GA4 Measurement Protocol（配置了就发，不依赖 GMS）
    this.sendMeasurementProtocol(eventId, params);
  }

  private sendNative(reflection: JsbReflection, eventId: string, params: AnalyticsParams): void {
    try {
      reflection.callStaticMethod(
        'com/cocos/game/AppActivity',
        'firebaseOnEvent',
        '(Ljava/lang/String;Ljava/lang/String;)V',
        eventId,
        JSON.stringify(params),
      );
    } catch (error) {
      console.warn('[Analytics] firebase native bridge failed', error);
    }
  }

  private sendWeb(eventId: string, params: AnalyticsParams): void {
    const hook = (globalThis as { __firebaseLogEvent?: (eventId: string, params: AnalyticsParams) => void }).__firebaseLogEvent;
    if (typeof hook !== 'function') return;
    try {
      hook(eventId, params);
    } catch (error) {
      console.warn('[Analytics] firebase web hook failed', error);
    }
  }

  private sendMeasurementProtocol(eventId: string, params: AnalyticsParams): void {
    if (GA4_MEASUREMENT_ID.startsWith('REPLACE_WITH_')) return;
    if (GA4_API_SECRET.startsWith('REPLACE_WITH_')) return;
    // GA4 MP 设计用于服务端；浏览器（预览/Web）直接调会被 CORS 拦截。
    // 仅在 native 环境（jsb 可用）发送，Web 预览跳过避免控制台 CORS 报错。
    const jsb = (globalThis as { jsb?: unknown }).jsb;
    if (typeof jsb === 'undefined') return;
    const XhrCtor = (globalThis as { XMLHttpRequest?: new () => { open(method: string, url: string): void; setRequestHeader(name: string, value: string): void; send(body: string): void } }).XMLHttpRequest;
    if (typeof XhrCtor !== 'function') return;
    try {
      const clientId = typeof params.user_id === 'string' && params.user_id.length > 0 ? params.user_id : 'missjourney';
      const body = formatMeasurementProtocolPayload(eventId, params, clientId);
      const url = `${MEASUREMENT_PROTOCOL_ENDPOINT}?measurement_id=${GA4_MEASUREMENT_ID}&api_secret=${GA4_API_SECRET}`;
      const request = new XhrCtor();
      request.open('POST', url);
      request.setRequestHeader('Content-Type', 'application/json');
      request.send(body);
    } catch (error) {
      console.warn('[Analytics] firebase measurement protocol failed', error);
    }
  }
}

/** 全局单例：AnalyticsManager 注册使用。 */
export const firebaseSink = new FirebaseSink();
