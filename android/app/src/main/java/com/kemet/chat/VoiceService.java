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
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioPlaybackConfiguration;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.os.SystemClock;
import android.util.Base64;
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
    private static final String CHANNEL = "voice-live"; // جديدة: بتظهر على شاشة القفل (القديمة كانت «مخفية»)
    private static final String OLD_CHANNEL = "voice-room";
    private static final int NOTE_ID = 7;
    private static final String ACT_MIC = "com.kemet.chat.MIC";
    private static final String ACT_LEAVE = "com.kemet.chat.LEAVE";
    private static final String ACT_SHOW = "com.kemet.chat.SHOW";

    private static VoiceService running;
    private static String title = "غرفة صوتية";
    private static boolean mic;
    private static boolean canTalk;
    // 🫧 بيانات الشريط والإشعار: مكالمة ولا غرفة، الاسم، الصورة، ومن إمتى
    private static String kind = "room";
    private static String fname = "";
    private static long since;
    private static String avatarUrl = "";
    private static android.graphics.Bitmap avatarBmp;

    static String floatName() { return fname == null || fname.isEmpty() ? title : fname; }
    static long since() { return since; }
    static boolean isCall() { return "call".equals(kind); }
    static boolean micOn() { return mic; }
    static boolean canTalkNow() { return canTalk; }
    static android.graphics.Bitmap avatar() { return avatarBmp; }

    // من الموقع: {kind, name, avatar, since}
    static void info(Context c, org.json.JSONObject o) {
        kind = o.optString("kind", "room");
        fname = o.optString("name", "");
        long s = o.optLong("since", 0);
        if (s > 0) since = s;
        String url = o.optString("avatar", "");
        if (!url.equals(avatarUrl)) {
            avatarUrl = url;
            avatarBmp = null;
            if (url.startsWith("https://") || url.startsWith("data:image/")) loadAvatar(url);
        }
        if (running != null) running.update();
        FloatWindow.refresh();
    }

    private static void loadAvatar(String url) {
        new Thread(() -> {
            android.graphics.Bitmap b = null;
            try {
                if (url.startsWith("data:")) {
                    byte[] raw = Base64.decode(url.substring(url.indexOf(',') + 1), Base64.DEFAULT);
                    b = android.graphics.BitmapFactory.decodeByteArray(raw, 0, raw.length);
                } else {
                    java.net.HttpURLConnection h = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                    h.setConnectTimeout(8000);
                    h.setReadTimeout(8000);
                    try (java.io.InputStream in = h.getInputStream()) { b = android.graphics.BitmapFactory.decodeStream(in); }
                    h.disconnect();
                }
            } catch (Exception ignored) {
                // مفيش صورة: هنعرض أول حرف
            }
            final android.graphics.Bitmap got = b;
            new Handler(Looper.getMainLooper()).post(() -> {
                if (!url.equals(avatarUrl)) return;
                avatarBmp = got;
                if (running != null) running.update();
                FloatWindow.refresh();
            });
        }, "kemet-avatar").start();
    }

    private PowerManager.WakeLock wake;
    private WifiManager.WifiLock wifi;
    private TelephonyManager phone;
    private Object callWatcher;

    // 🎵 صوت أغاني الموبايل (من أي تطبيق) — من جوه الموبايل مش من المايك، فمفيش صدى
    private static final int RATE = 48000;
    private static final int FRAME = RATE / 25; // ٤٠ مللي ثانية
    private boolean captureWanted;
    private MediaProjection projection;
    private AudioRecord rec;
    private volatile boolean capturingNow;
    static volatile boolean webMedia; // الموقع نفسه بيشغّل صوت (مشغّل الغرفة/أغانيك)
    // ⏸ وقفنا النقل من الزرار: الإذن بيفضل لحد ما تخرج من الغرفة، فمش هيسألك تاني لما تشغّله
    static volatile boolean paused;
    private Thread capThread;

    // 🎵 فيه أغنية شغالة من برنامج تاني؟ (من غير أي إذن) → الموقع يشغّل «وضع الموسيقى» لوحده
    private final Handler musicWatch = new Handler(Looper.getMainLooper());
    private boolean musicWatching;
    private boolean otherMusicOn;
    private int musicStreak;
    private final Runnable musicTick = new Runnable() {
        @Override
        public void run() {
            if (running != VoiceService.this) { musicWatching = false; return; }
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            boolean now = !webMedia && otherAppMusic(am);
            // تشغيل بعد ثانيتين، وإيقاف بعد ٤ ثواني (علشان الفاصل بين الأغاني مايقلبش الوضع)
            musicStreak = now == otherMusicOn ? 0 : musicStreak + 1;
            if (musicStreak >= (now ? 2 : 4)) {
                otherMusicOn = now;
                musicStreak = 0;
                MainActivity.toWeb("othermusic", now ? "on" : "off");
            }
            musicWatch.postDelayed(this, 1000);
        }
    };

    static void resendOtherMusic() {
        if (running != null && running.otherMusicOn) MainActivity.toWeb("othermusic", "on");
    }

    static boolean isRunning() { return running != null; }
    static boolean capturing() { return running != null && running.capturingNow; }

    static void startCapture(Context c, int code, Intent data) {
        if (running == null) { MainActivity.toWeb("capture", "error"); return; }
        running.beginCapture(code, data);
    }

    static void stopCapture() {
        if (running != null) running.endCapture(false);
    }

    static void pauseCapture(boolean p) { paused = p; }

    @android.annotation.SuppressLint("MissingPermission")
    private void beginCapture(int code, Intent data) {
        if (Build.VERSION.SDK_INT < 29) { MainActivity.toWeb("capture", "unsupported"); return; }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { MainActivity.toWeb("capture", "error"); return; }
        endCapture(true);
        try {
            // أندرويد ١٤+: الخدمة لازم تبقى «تصوير/تسجيل» قبل ما ناخد الإذن
            captureWanted = true;
            update();
            MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
            projection = mpm.getMediaProjection(code, data);
            if (projection == null) throw new IllegalStateException("no projection");
            projection.registerCallback(new MediaProjection.Callback() {
                @Override
                public void onStop() {
                    if (projection != null) { endCapture(false); MainActivity.toWeb("capture", "stopped"); }
                }
            }, new Handler(Looper.getMainLooper()));
            AudioPlaybackCaptureConfiguration cfg = new AudioPlaybackCaptureConfiguration.Builder(projection)
                    .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                    .addMatchingUsage(AudioAttributes.USAGE_GAME)
                    .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                    .excludeUid(Process.myUid()) // صوت الغرفة نفسها مايرجعش تاني
                    .build();
            int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            rec = new AudioRecord.Builder()
                    .setAudioFormat(new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(RATE).setChannelMask(AudioFormat.CHANNEL_IN_MONO).build())
                    .setBufferSizeInBytes(Math.max(min, FRAME * 2 * 4))
                    .setAudioPlaybackCaptureConfig(cfg)
                    .build();
            rec.startRecording();
            capturingNow = true;
            paused = false;
            final AudioRecord r = rec;
            capThread = new Thread(() -> pump(r), "kemet-capture");
            capThread.start();
            MainActivity.toWeb("capture", "on");
        } catch (Exception e) {
            endCapture(false);
            MainActivity.toWeb("capture", "error");
        }
    }

    // بنقرا ٤٠ مللي ثانية ونبعتها للموقع (والسكوت مش بيتبعت)
    // ولو فيه أغنية شغالة من تطبيق تاني وإحنا مش سامعين منها حاجة ٣ ثواني: التطبيق ده بيمنع سحب الصوت → «blocked»
    private void pump(AudioRecord r) {
        short[] buf = new short[FRAME];
        byte[] bytes = new byte[FRAME * 2];
        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
        long lastSound = SystemClock.elapsedRealtime();
        long lastCheck = 0;
        int streak = 0;
        boolean blocked = false;
        while (capturingNow && r == rec) {
            int n = r.read(buf, 0, FRAME);
            if (n <= 0) continue;
            int peak = 0;
            for (int i = 0; i < n; i++) {
                int v = buf[i];
                if (v < 0) v = -v;
                if (v > peak) peak = v;
                bytes[i * 2] = (byte) (buf[i] & 0xff);
                bytes[i * 2 + 1] = (byte) ((buf[i] >> 8) & 0xff);
            }
            long now = SystemClock.elapsedRealtime();
            if (paused) {
                lastSound = now;
                if (blocked) { blocked = false; streak = 0; MainActivity.toWeb("capture", "clear"); }
                continue;
            }
            if (peak >= 8) {
                lastSound = now;
                MainActivity.toWebPcm(Base64.encodeToString(bytes, 0, n * 2, Base64.NO_WRAP));
            }
            if (now - lastCheck < 1000) continue;
            lastCheck = now;
            boolean want = !webMedia && now - lastSound > 3000 && otherAppMusic(am);
            streak = want == blocked ? 0 : streak + 1;
            if (streak >= 3) {
                blocked = want;
                streak = 0;
                MainActivity.toWeb("capture", blocked ? "blocked" : "clear");
            }
        }
        if (blocked) MainActivity.toWeb("capture", "clear");
    }

    // فيه أغنية/فيديو شغال على الموبايل (مش مكالمة ولا كلام)
    private static boolean otherAppMusic(AudioManager am) {
        if (Build.VERSION.SDK_INT < 26) return false;
        try {
            if (!am.isMusicActive()) return false;
            for (AudioPlaybackConfiguration c : am.getActivePlaybackConfigurations()) {
                AudioAttributes a = c.getAudioAttributes();
                int u = a.getUsage();
                if ((u == AudioAttributes.USAGE_MEDIA || u == AudioAttributes.USAGE_GAME)
                        && a.getContentType() != AudioAttributes.CONTENT_TYPE_SPEECH) return true;
            }
        } catch (Exception ignored) {
            // مش مهم
        }
        return false;
    }

    private void endCapture(boolean quiet) {
        capturingNow = false;
        if (rec != null) {
            try { rec.stop(); } catch (Exception ignored) { /* خلاص */ }
            rec.release();
            rec = null;
        }
        capThread = null;
        if (projection != null) {
            MediaProjection p = projection;
            projection = null;
            try { p.stop(); } catch (Exception ignored) { /* خلاص */ }
        }
        if (captureWanted) {
            captureWanted = false;
            if (!quiet) update();
        }
    }

    // ===== من الـ Activity =====
    static void show(Context c, String t, boolean micOn, boolean talk) {
        title = t == null || t.isEmpty() ? "غرفة صوتية" : t;
        mic = micOn;
        canTalk = talk;
        if (running != null) { running.update(); FloatWindow.refresh(); return; }
        kind = t != null && t.startsWith("📞") ? "call" : "room";
        fname = "";
        since = System.currentTimeMillis();
        avatarUrl = "";
        avatarBmp = null;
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
        if (!musicWatching) { musicWatching = true; musicWatch.postDelayed(musicTick, 1000); }
        return START_NOT_STICKY;
    }

    private void channel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(OLD_CHANNEL) != null) nm.deleteNotificationChannel(OLD_CHANNEL);
        if (nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "المكالمات والغرف الشغالة", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("إشعار ثابت وانت في مكالمة أو غرفة: الوقت والمايك وأزرار التحكم (حتى على شاشة القفل)");
        ch.setShowBadge(false);
        ch.setSound(null, null);
        ch.enableVibration(false);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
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
        boolean call = isCall();
        String state = canTalk ? (mic ? "🎙 المايك مفتوح" : "🔇 المايك مقفول") : "🎧 بتسمع";
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(call ? R.drawable.ic_call : R.drawable.ic_voice)
                .setContentTitle(call ? "📞 " + floatName() : "🎙️ " + floatName())
                .setContentText((call ? "مكالمة شغالة · " : "غرفة صوتية · ") + state)
                .setSubText("شات كيمت")
                .setColor(0xFFD5A959)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC) // 🔒 الأزرار تبان على شاشة القفل
                .setContentIntent(openPi);
        if (since > 0) b.setWhen(since).setShowWhen(true).setUsesChronometer(true); // ⏱ الوقت بيعد لوحده
        if (avatarBmp != null || call) b.setLargeIcon(FloatWindow.circle(avatarBmp, floatName(), 128));
        if (canTalk) b.addAction(0, mic ? "🔇 اكتم" : "🎙 افتح المايك", self(ACT_MIC, 2));
        b.addAction(0, "↩ رجوع", openPi);
        b.addAction(0, call ? "إنهاء" : "خروج", self(ACT_LEAVE, 3));
        Notification n = b.build();

        int type = 0;
        if (Build.VERSION.SDK_INT >= 29) {
            type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK;
            // نوع «مايك» لازم إذن المايك يكون موجود (أندرويد ١٤+)، غير كده الخدمة بتقع
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
            }
            if (captureWanted) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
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
        FloatWindow.hide();
        since = 0;
        endCapture(true);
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
        musicWatch.removeCallbacks(musicTick);
        musicWatching = false;
        endCapture(true);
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
