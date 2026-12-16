package com.kemet.chat;

// 📞 Firebase بيتجهّز هنا (قبل أي حاجة) علشان رسالة المكالمة توصل حتى والتطبيق مقفول
// إعدادات Firebase بتيجي من GitHub Secrets وقت البناء (مش في الريبو)، ولو مش موجودة المكالمات بتشتغل زي الأول من غير رنة والتطبيق مقفول

import android.app.Application;

import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;

public class KemetApp extends Application {
    static boolean fcmReady;

    @Override
    public void onCreate() {
        super.onCreate();
        fcmReady = init(this);
    }

    static boolean configured() {
        return !BuildConfig.FCM_APP_ID.isEmpty() && !BuildConfig.FCM_PROJECT_ID.isEmpty()
                && !BuildConfig.FCM_API_KEY.isEmpty() && !BuildConfig.FCM_SENDER_ID.isEmpty();
    }

    private static boolean init(Application app) {
        if (!configured()) return false;
        try {
            if (FirebaseApp.getApps(app).isEmpty()) {
                FirebaseApp.initializeApp(app, new FirebaseOptions.Builder()
                        .setApplicationId(BuildConfig.FCM_APP_ID)
                        .setProjectId(BuildConfig.FCM_PROJECT_ID)
                        .setApiKey(BuildConfig.FCM_API_KEY)
                        .setGcmSenderId(BuildConfig.FCM_SENDER_ID)
                        .build());
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
