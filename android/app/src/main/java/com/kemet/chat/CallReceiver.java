package com.kemet.chat;

// 📞 زرار «رفض» في إشعار المكالمة: بيرفض عند السيرفر من غير ما التطبيق يفتح
// المفتاح (key) جه مع الرنة من السيرفر، فالسيرفر بيعرف إن الرفض ده من صاحب المكالمة

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

public class CallReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        if (!CallNotify.ACT_DECLINE.equals(intent.getAction())) return;
        String id = intent.getStringExtra("id");
        String key = intent.getStringExtra("key");
        CallNotify.cancel(c, id);
        if (id == null || key == null || key.isEmpty()) return;
        PendingResult done = goAsync();
        new Thread(() -> {
            try {
                JSONObject body = new JSONObject();
                body.put("id", id);
                body.put("key", key);
                HttpURLConnection h = (HttpURLConnection) new URL(BuildConfig.API + "/api/kemet/call/decline").openConnection();
                h.setRequestMethod("POST");
                h.setConnectTimeout(8000);
                h.setReadTimeout(8000);
                h.setDoOutput(true);
                h.setRequestProperty("content-type", "application/json");
                try (OutputStream o = h.getOutputStream()) { o.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
                h.getResponseCode();
                h.disconnect();
            } catch (Exception ignored) {
                // مفيش نت: المكالمة هتخلص لوحدها بعد ٤٥ ثانية
            } finally {
                done.finish();
            }
        }).start();
    }
}
