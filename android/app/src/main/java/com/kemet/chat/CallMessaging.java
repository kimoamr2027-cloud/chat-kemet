package com.kemet.chat;

// 📞 رسايل FCM من السيرفر: مكالمة جاية (رنة) أو المكالمة خلصت (الرنة تقف، وإشعار «فايتة» لو ماردّش)

import android.content.Context;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

public class CallMessaging extends FirebaseMessagingService {
    static final String PREFS = "kemet";

    @Override
    public void onNewToken(String token) {
        save(this, token);
        MainActivity.toWeb("fcm", token); // لو التطبيق مفتوح الموقع يسجّله على طول
    }

    static void save(Context c, String token) {
        c.getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString("fcmToken", token).apply();
    }

    static String saved(Context c) {
        return c.getSharedPreferences(PREFS, MODE_PRIVATE).getString("fcmToken", "");
    }

    @Override
    public void onMessageReceived(RemoteMessage msg) {
        Map<String, String> d = msg.getData();
        String type = d.get("type");
        String id = d.get("id");
        if (id == null || id.isEmpty()) return;
        if ("call".equals(type)) {
            long ring = 45000;
            try { ring = Long.parseLong(d.get("ring")); } catch (Exception ignored) { }
            CallNotify.ring(this, id, str(d.get("from")), str(d.get("name")), str(d.get("key")), ring);
        } else if ("call_end".equals(type)) {
            CallNotify.stop(this, id, "1".equals(d.get("missed")), str(d.get("from")), str(d.get("name")));
        }
    }

    private static String str(String s) { return s == null ? "" : s; }
}
