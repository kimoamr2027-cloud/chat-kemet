package com.kemet.chat;

// 📞🔔 إشعارات FCM (مجانية من جوجل): بتوصل حتى والتطبيق مقفول
// - type=call: رنّة بشاشة كاملة + «رد» و«رفض»
// - type=callend: المكالمة خلصت → الرنّة تقف
// - غير كده: إشعار عادي بيفتح الصفحة (لو التطبيق مش قدامك)

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;

public class KemetPush extends FirebaseMessagingService {
    static final String CH_CALLS = "calls-v2"; // v2: رنة كيمت الأصلية (صوت القناة مايتغيرش بعد إنشائها)
    static final String CH_MSGS = "messages";
    static final int CALL_ID = 7001;
    static final String PREFS = "kemet";

    @Override
    public void onNewToken(String token) {
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString("fcm", token).apply();
        MainActivity.toWeb("fcm", token);
    }

    @Override
    public void onMessageReceived(RemoteMessage msg) {
        Map<String, String> d = msg.getData();
        String type = d.get("type");
        if ("call".equals(type)) ring(this, d);
        else if ("callend".equals(type)) {
            stopRing(this, d.get("id"));
            if (!MainActivity.visible) simple(this, d);
        } else if (!MainActivity.visible) simple(this, d);
    }

    // ===== الرنّة =====
    static void ring(Context c, Map<String, String> d) {
        String id = d.get("id"), caller = d.get("caller"), name = d.get("callerName");
        if (id == null || caller == null) return;
        if (MainActivity.visible) return; // التطبيق قدامك: الموقع نفسه بيعرض المكالمة
        NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        channels(c, nm);
        c.getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString("ringing", id).apply();
        String site = "https://" + MainActivity.HOST + "/?source=" + BuildConfig.STORE + "#/dm/" + caller;
        PendingIntent full = open(c, 1, site, true);
        PendingIntent answer = open(c, 2, site + "?callans=" + id, true);
        Intent no = new Intent(c, Decline.class).putExtra("id", id).putExtra("dk", d.get("dk"));
        PendingIntent decline = PendingIntent.getBroadcast(c, 3, no, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String who = name == null || name.isEmpty() ? "عضو في شات كيمت" : name;
        Person p = new Person.Builder().setName(who).setImportant(true).build();
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_CALLS)
                .setSmallIcon(R.drawable.ic_call)
                .setContentTitle(who)
                .setContentText("📞 مكالمة صوتية من شات كيمت")
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setAutoCancel(true)
                .setTimeoutAfter(45000)
                .setContentIntent(full)
                .setFullScreenIntent(full, true)
                .setStyle(NotificationCompat.CallStyle.forIncomingCall(p, decline, answer));
        Notification n = b.build();
        n.flags |= Notification.FLAG_INSISTENT; // تفضل ترن لحد ما ترد أو ترفض
        try { nm.notify(CALL_ID, n); } catch (SecurityException ignored) { /* الإشعارات مقفولة */ }
    }

    static void stopRing(Context c, String id) {
        android.content.SharedPreferences sp = c.getSharedPreferences(PREFS, MODE_PRIVATE);
        String cur = sp.getString("ringing", null);
        if (id != null && cur != null && !cur.equals(id)) return;
        sp.edit().remove("ringing").apply();
        ((NotificationManager) c.getSystemService(NOTIFICATION_SERVICE)).cancel(CALL_ID);
    }

    // إشعار عادي (رسالة، مكالمة فايتة...)
    static void simple(Context c, Map<String, String> d) {
        String title = d.get("title");
        if (title == null || title.isEmpty()) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        channels(c, nm);
        String url = d.get("url");
        String site = "https://" + MainActivity.HOST + "/?source=" + BuildConfig.STORE + (url != null && url.startsWith("#") ? url : "");
        String tag = d.get("tag");
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_MSGS)
                .setSmallIcon(R.drawable.ic_voice)
                .setContentTitle(title)
                .setContentText(d.get("body"))
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setContentIntent(open(c, (tag == null ? title : tag).hashCode(), site, false));
        try { nm.notify(tag == null ? "kemet" : tag, 1, b.build()); } catch (SecurityException ignored) { /* الإشعارات مقفولة */ }
    }

    static PendingIntent open(Context c, int code, String url, boolean call) {
        Intent i = new Intent(c, MainActivity.class).setAction(Intent.ACTION_VIEW).setData(Uri.parse(url))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (call) i.putExtra("kemetCall", true);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void channels(Context c, NotificationManager nm) {
        if (Build.VERSION.SDK_INT < 26) return;
        if (nm.getNotificationChannel("calls-v1") != null) nm.deleteNotificationChannel("calls-v1");
        if (nm.getNotificationChannel(CH_CALLS) == null) {
            NotificationChannel ch = new NotificationChannel(CH_CALLS, "المكالمات", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("رنّة المكالمات الجاية");
            ch.setSound(Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.kemet_ring),
                    new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            ch.enableVibration(true);
            ch.setVibrationPattern(new long[]{0, 800, 600, 800, 600});
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CH_MSGS) == null) {
            NotificationChannel ch = new NotificationChannel(CH_MSGS, "الرسايل والتنبيهات", NotificationManager.IMPORTANCE_HIGH);
            nm.createNotificationChannel(ch);
        }
    }

    // «رفض» من الإشعار: بيقول للسيرفر على طول (بمفتاح المكالمة دي بس، من غير تسجيل دخول)
    public static class Decline extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent intent) {
            String id = intent.getStringExtra("id"), dk = intent.getStringExtra("dk");
            stopRing(c, id);
            if (id == null || dk == null) return;
            PendingResult pr = goAsync();
            new Thread(() -> {
                try {
                    HttpURLConnection h = (HttpURLConnection) new URL(BuildConfig.API + "/api/kemet/call/decline").openConnection();
                    h.setRequestMethod("POST");
                    h.setConnectTimeout(8000);
                    h.setReadTimeout(8000);
                    h.setDoOutput(true);
                    h.setRequestProperty("content-type", "application/json");
                    JSONObject o = new JSONObject();
                    o.put("id", id);
                    o.put("dk", dk);
                    try (OutputStream os = h.getOutputStream()) { os.write(o.toString().getBytes("UTF-8")); }
                    h.getResponseCode();
                    h.disconnect();
                } catch (Exception ignored) {
                    // مفيش نت: المكالمة هتخلص لوحدها بعد ٤٥ ثانية
                } finally {
                    pr.finish();
                }
            }).start();
        }
    }
}
