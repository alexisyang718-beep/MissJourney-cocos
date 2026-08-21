/****************************************************************************
Copyright (c) 2015-2016 Chukong Technologies Inc.
Copyright (c) 2017-2018 Xiamen Yaji Software Co., Ltd.

http://www.cocos2d-x.org

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
****************************************************************************/
package com.cocos.game;

import android.os.Bundle;
import android.content.Intent;
import android.content.res.Configuration;

import com.cocos.service.SDKWrapper;
import com.cocos.lib.CocosActivity;
import com.cocos.admob.AdServiceHub;

import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.analytics.FirebaseAnalytics;

import org.json.JSONObject;

public class AppActivity extends CocosActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // DO OTHER INITIALIZATION BELOW
        SDKWrapper.shared().init(this);

        // Init the AdServiceHub
        AdServiceHub.instance().init(this);

        // Firebase Analytics 手动初始化（占位符未替换时自动跳过，不影响其他功能）
        initFirebaseAnalytics();

    }

    @Override
    protected void onResume() {
        super.onResume();
        SDKWrapper.shared().onResume();
    }

    @Override
    protected void onPause() {
        super.onPause();
        SDKWrapper.shared().onPause();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        // Workaround in https://stackoverflow.com/questions/16283079/re-launch-of-activity-on-home-button-but-only-the-first-time/16447508
        if (!isTaskRoot()) {
            return;
        }
        // Destroy the adManager
        AdServiceHub.instance().destroy();

        SDKWrapper.shared().onDestroy();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        SDKWrapper.shared().onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        SDKWrapper.shared().onNewIntent(intent);
    }

    @Override
    protected void onRestart() {
        super.onRestart();
        SDKWrapper.shared().onRestart();
    }

    @Override
    protected void onStop() {
        super.onStop();
        SDKWrapper.shared().onStop();
    }

    @Override
    public void onBackPressed() {
        SDKWrapper.shared().onBackPressed();
        super.onBackPressed();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        SDKWrapper.shared().onConfigurationChanged(newConfig);
        super.onConfigurationChanged(newConfig);
    }

    @Override
    protected void onRestoreInstanceState(Bundle savedInstanceState) {
        SDKWrapper.shared().onRestoreInstanceState(savedInstanceState);
        super.onRestoreInstanceState(savedInstanceState);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        SDKWrapper.shared().onSaveInstanceState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    protected void onStart() {
        SDKWrapper.shared().onStart();
        super.onStart();
    }

    @Override
    public void onLowMemory() {
        SDKWrapper.shared().onLowMemory();
        super.onLowMemory();
    }

    // ===== Firebase Analytics（手动初始化模式） =====
    // 三个值均来自 Firebase 控制台 -> 项目设置 -> 你的 Android 应用
    // （由 /Users/ivan/Downloads/com.missjourney.game2.json 抄录；不需要把 json 文件放进项目/代码库）：
    //   google-services.json 字段                     对应这里的常量
    //   client[].api_key[].current_key         -> FIREBASE_API_KEY
    //   client[].client_info.mobilesdk_app_id  -> FIREBASE_APP_ID (com.missjourney.game 的 client)
    //   project_info.project_id                -> FIREBASE_PROJECT_ID
    private static final String FIREBASE_API_KEY = "AIzaSyBeD8LbgV1bR3zaUPZb1QnphadeZ_tu_ow";
    private static final String FIREBASE_APP_ID = "1:931366712066:android:c45ca765c6bea3373f081b";
    private static final String FIREBASE_PROJECT_ID = "roblcok";

    /** Firebase Analytics 实例；未成功初始化（占位符未替换）时保持 null，事件桥自动静默降级。 */
    private static FirebaseAnalytics sFirebaseAnalytics;
    /** Firebase App Instance ID（设备/安装级唯一标识，合规匿名）。首次获取后缓存，后续事件直接复用。 */
    private static volatile String sAppInstanceId;

    private void initFirebaseAnalytics() {
        if (FIREBASE_API_KEY.startsWith("REPLACE_WITH_")) {
            // 占位符未替换，说明 Firebase 项目还未创建/配置，直接跳过，不影响其余功能。
            android.util.Log.w("Firebase", "Firebase Analytics skipped: placeholder keys not replaced yet");
            return;
        }
        try {
            FirebaseOptions options = new FirebaseOptions.Builder()
                    .setApiKey(FIREBASE_API_KEY)
                    .setApplicationId(FIREBASE_APP_ID)
                    .setProjectId(FIREBASE_PROJECT_ID)
                    .build();
            FirebaseApp app = FirebaseApp.initializeApp(this, options);
            if (app != null) {
                sFirebaseAnalytics = FirebaseAnalytics.getInstance(this);
                // 提前异步获取 App Instance ID（设备级标识），供后续事件统一附加。
                fetchAppInstanceId();
            }
        } catch (Throwable t) {
            android.util.Log.w("Firebase", "initFirebaseAnalytics failed: " + t.getMessage());
        }
    }

    /** 异步获取 Firebase App Instance ID（安装级唯一，合规匿名）；失败保持 null，事件不带 device_id。 */
    private static void fetchAppInstanceId() {
        try {
            if (sFirebaseAnalytics == null) return;
            sFirebaseAnalytics.getAppInstanceId().addOnCompleteListener(task -> {
                if (task.isSuccessful() && task.getResult() != null) {
                    sAppInstanceId = task.getResult();
                }
            });
        } catch (Throwable t) {
            android.util.Log.w("Firebase", "fetchAppInstanceId failed: " + t.getMessage());
        }
    }

    /**
     * Firebase Analytics 事件桥（通用化版本：eventId + paramsJson 任意字段）。
     * Cocos JS 侧签名：('com/cocos/game/AppActivity', 'firebaseOnEvent',
     *                  '(Ljava/lang/String;Ljava/lang/String;)V', eventId, paramsJson)
     * Firebase 事件命名：字母/数字/下划线，长度<=40，不能以数字开头；布尔值统一转字符串。
     * 自动附加 device_id（App Instance ID，设备/安装级唯一标识）。
     */
    public static void firebaseOnEvent(String eventId, String paramsJson) {
        // TrackAudit 审计日志：必须放在任何 return/try 之前，证明业务代码调用到了此方法。
        android.util.Log.i("TrackAudit", "sdk=firebase event=" + eventId + " params=" + paramsJson);
        if (sFirebaseAnalytics == null || eventId == null || eventId.isEmpty()) return;
        try {
            final Bundle params = new Bundle();
            JSONObject json = paramsJson == null ? new JSONObject() : new JSONObject(paramsJson);
            java.util.Iterator<String> keys = json.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                Object value = json.get(key);
                if (value instanceof Integer) {
                    params.putInt(key, (Integer) value);
                } else if (value instanceof Long) {
                    params.putLong(key, (Long) value);
                } else if (value instanceof Double) {
                    params.putDouble(key, (Double) value);
                } else {
                    params.putString(key, String.valueOf(value));
                }
            }
            // 设备级标识：App Instance ID 已缓存则直接附加，未缓存则等 ID 返回后补发（保证首屏事件也带 device_id）。
            final String instanceId = sAppInstanceId;
            if (instanceId != null) {
                params.putString("device_id", instanceId);
                sFirebaseAnalytics.logEvent(eventId, params);
                return;
            }
            sFirebaseAnalytics.getAppInstanceId().addOnCompleteListener(task -> {
                try {
                    String id = task.isSuccessful() ? task.getResult() : null;
                    if (id != null) {
                        sAppInstanceId = id;
                        params.putString("device_id", id);
                    }
                    sFirebaseAnalytics.logEvent(eventId, params);
                } catch (Throwable t) {
                    android.util.Log.w("Firebase", "firebaseOnEvent async send failed: " + t.getMessage());
                }
            });
        } catch (Throwable t) {
            // 埋点失败绝不影响游戏主流程
            android.util.Log.w("Firebase", "firebaseOnEvent failed: " + t.getMessage());
        }
    }
}
