package com.kemet.chat;

// 🎙️ خدمة «إنت في غرفة صوتية»: بتخلي أندرويد مايقفلش التطبيق ولا المايك لما العضو يروح واتساب أو يقفل الشاشة
// + إشعار ثابت فيه: اكتم/افتح المايك، ارجع للغرفة، خروج
// + المكالمات: أول ما تيجي مكالمة المايك يتقفل، ويرجع بعد ما تخلص

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.telephony.PhoneStateListener;
import android.telephony.TelephonyCallback;
import android.telephony.TelephonyManager;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

public class VoiceService extends Service {
    private static final String CHANNEL = "voice-room";
    private static final int NOTE_ID = 7;
    private static final String ACT_MIC = "com.kemet.chat.MIC";
    private static final String ACT_LEAVE = "com.kemet.chat.LEAVE";
    private static final String ACT_SHOW = "com.kemet.chat.SHOW";

    private static VoiceService running;
    private static String title = "غرفة صوتية";
    private static boolean mic;
    private static boolean canTalk;

    private PowerManager.WakeLock wake;
    private WifiManager.WifiLock wifi;
    private TelephonyManager phone;
    private Object callWatcher;

    // ===== من الـ Activity =====
    static void show(Context c, String t, boolean micOn, boolean talk) {
        title = t == null || t.isEmpty() ? "غرفة صوتية" : t;
        mic = micOn;
        canTalk = talk;
        if (running != null) { running.update(); return; }
        Intent i = new Intent(c, VoiceService.class).setAction(ACT_SHOW);
        try {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
            else c.startService(i);
        } catch (Exception ignored) {
            // أندرويد رفض يشغّل الخدمة (التطبيق مش قدام) — الصوت هيشتغل عادي وهو مفتوح
        }
    }

    static void refresh(Context c) {
        if (running != null) running.update();
    }

    static void stop(Context c) {
        if (running != null) running.stopAll();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        running = this;
        String action = intent != null ? intent.getAction() : null;
        if (ACT_MIC.equals(action)) MainActivity.toWeb("mic", null);
        else if (ACT_LEAVE.equals(action)) { MainActivity.toWeb("leave", null); stopAll(); return START_NOT_STICKY; }
        update();
        if (wake == null) hold();
        if (callWatcher == null) watchCalls();
        return START_NOT_STICKY;
    }

    private void channel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "الغرفة الصوتية", NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("إشعار ثابت وانت في غرفة صوتية علشان الصوت يفضل شغال");
        ch.setShowBadge(false);
        nm.createNotificationChannel(ch);
    }

    private PendingIntent self(String action, int code) {
        Intent i = new Intent(this, VoiceService.class).setAction(action);
        return PendingIntent.getService(this, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private void update() {
        channel();
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        PendingIntent openPi = PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_voice)
                .setContentTitle("🎙️ إنت في غرفة صوتية")
                .setContentText(title + (canTalk ? (mic ? " · المايك مفتوح" : " · المايك مقفول") : " · بتسمع"))
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setContentIntent(openPi);
        if (canTalk) b.addAction(0, mic ? "اكتم المايك" : "افتح المايك", self(ACT_MIC, 2));
        b.addAction(0, "ارجع للغرفة", openPi);
        b.addAction(0, "خروج", self(ACT_LEAVE, 3));
        Notification n = b.build();

        int type = 0;
        if (Build.VERSION.SDK_INT >= 29) {
            type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK;
            // نوع «مايك» لازم إذن المايك يكون موجود (أندرويد ١٤+)، غير كده الخدمة بتقع
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
            }
        }
        try {
            ServiceCompat.startForeground(this, NOTE_ID, n, type);
        } catch (Exception e) {
            try { ServiceCompat.startForeground(this, NOTE_ID, n, Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0); }
            catch (Exception ignored) { /* هنكمل من غير خدمة */ }
        }
    }

    @SuppressWarnings("deprecation")
    private void hold() {
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "kemet:voice");
        wake.setReferenceCounted(false);
        wake.acquire(6 * 60 * 60 * 1000L); // أقصى حاجة ٦ ساعات
        WifiManager wm = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
        if (wm != null) {
            wifi = wm.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "kemet:voice");
            wifi.setReferenceCounted(false);
            wifi.acquire();
        }
    }

    // 📞 المكالمات: busy = فيه مكالمة (بترن أو شغالة)، idle = خلصت
    @SuppressWarnings("deprecation")
    private void watchCalls() {
        if (checkSelfPermission(Manifest.permission.READ_PHONE_STATE) != PackageManager.PERMISSION_GRANTED) return;
        phone = (TelephonyManager) getSystemService(TELEPHONY_SERVICE);
        if (phone == null) return;
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                CallWatcher w = new CallWatcher();
                phone.registerTelephonyCallback(getMainExecutor(), w);
                callWatcher = w;
            } else {
                PhoneStateListener l = new PhoneStateListener() {
                    @Override
                    public void onCallStateChanged(int state, String number) { onCall(state); }
                };
                phone.listen(l, PhoneStateListener.LISTEN_CALL_STATE);
                callWatcher = l;
            }
        } catch (Exception ignored) {
            callWatcher = null;
        }
    }

    private static void onCall(int state) {
        MainActivity.toWeb("call", state == TelephonyManager.CALL_STATE_IDLE ? "idle" : "busy");
    }

    private static class CallWatcher extends TelephonyCallback implements TelephonyCallback.CallStateListener {
        @Override
        public void onCallStateChanged(int state) { onCall(state); }
    }

    @SuppressWarnings("deprecation")
    private void stopAll() {
        if (phone != null && callWatcher != null) {
            try {
                if (Build.VERSION.SDK_INT >= 31 && callWatcher instanceof TelephonyCallback) phone.unregisterTelephonyCallback((TelephonyCallback) callWatcher);
                else if (callWatcher instanceof PhoneStateListener) phone.listen((PhoneStateListener) callWatcher, PhoneStateListener.LISTEN_NONE);
            } catch (Exception ignored) { /* خلاص */ }
        }
        callWatcher = null;
        if (wake != null && wake.isHeld()) wake.release();
        if (wifi != null && wifi.isHeld()) wifi.release();
        wake = null;
        wifi = null;
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
        if (running == this) running = null;
    }

    @Override
    public void onDestroy() {
        if (running == this) running = null;
        if (wake != null && wake.isHeld()) wake.release();
        if (wifi != null && wifi.isHeld()) wifi.release();
        super.onDestroy();
    }

    // العضو قفل التطبيق من قايمة التطبيقات المفتوحة: نخرج من الغرفة
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        MainActivity.toWeb("leave", null);
        stopAll();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
