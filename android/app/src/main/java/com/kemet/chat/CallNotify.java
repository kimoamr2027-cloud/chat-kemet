package com.kemet.chat;

// 📞 إشعار المكالمة الجاية: بيرن بنغمة الموبايل ويهز لحد ما يرد أو يرفض أو المكالمة تخلص (٤٥ ثانية)
// «رد» بيفتح التطبيق ويرد على طول، «رفض» بيرفض من غير ما التطبيق يفتح، والضغط على الإشعار بيفتح شاشة المكالمة

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;

import androidx.core.app.NotificationCompat;

public class CallNotify {
    static final String CH_RING = "calls_ring";
    static final String CH_MISSED = "calls_missed";
    static final String ACT_OPEN = "com.kemet.chat.CALL_OPEN";
    static final String ACT_ANSWER = "com.kemet.chat.CALL_ANSWER";
    static final String ACT_DECLINE = "com.kemet.chat.CALL_DECLINE";

    // المكالمة اللي بترن دلوقتي (واحدة بس في المرة)
    static String ringingId;

    private static int notifId(String id) { return 0x0CA11 + (id.hashCode() & 0xffff); }
    private static int missedId(String id) { return 0x40000 + (id.hashCode() & 0xffff); }

    static void ring(Context c, String id, String from, String name, String key, long ringMs) {
        // التطبيق قدامه ومفتوح: الموقع نفسه بيرن ويعرض شاشة المكالمة
        if (MainActivity.inFront()) return;
        channels(c);
        ringingId = id;
        String who = name.isEmpty() ? "عضو في شات كيمت" : name;

        PendingIntent open = activity(c, ACT_OPEN, id, from, 1);
        PendingIntent answer = activity(c, ACT_ANSWER, id, from, 2);
        Intent dec = new Intent(c, CallReceiver.class).setAction(ACT_DECLINE)
                .putExtra("id", id).putExtra("key", key).putExtra("from", from).putExtra("name", name);
        PendingIntent decline = PendingIntent.getBroadcast(c, notifId(id) + 3, dec,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification n = new NotificationCompat.Builder(c, CH_RING)
                .setSmallIcon(R.drawable.ic_voice)
                .setContentTitle("📞 " + who)
                .setContentText("مكالمة صوتية من شات كيمت")
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setAutoCancel(true)
                .setTimeoutAfter(ringMs)
                .setContentIntent(open)
                .setFullScreenIntent(open, true)
                .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), android.media.AudioManager.STREAM_RING)
                .setVibrate(new long[]{0, 800, 600, 800, 600})
                .addAction(0, "رفض", decline)
                .addAction(0, "رد", answer)
                .build();
        n.flags |= Notification.FLAG_INSISTENT; // الرنة تفضل تتكرر لحد ما حد يتصرف
        nm(c).notify(notifId(id), n);
    }

    // الرنة تقف، ولو ماردّش: إشعار «مكالمة فايتة» (بيفتح الرسايل معاه)
    static void stop(Context c, String id, boolean missed, String from, String name) {
        nm(c).cancel(notifId(id));
        if (id.equals(ringingId)) ringingId = null;
        if (!missed || MainActivity.inFront()) return;
        channels(c);
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://" + MainActivity.HOST + "/#/dm/" + Uri.encode(from)), c, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(c, missedId(id), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        nm(c).notify(missedId(id), new NotificationCompat.Builder(c, CH_MISSED)
                .setSmallIcon(R.drawable.ic_voice)
                .setContentTitle("📞 مكالمة فايتة")
                .setContentText("من " + (name.isEmpty() ? "عضو في شات كيمت" : name))
                .setCategory("missed_call")
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build());
    }

    static void cancel(Context c, String id) {
        if (id == null) return;
        nm(c).cancel(notifId(id));
        if (id.equals(ringingId)) ringingId = null;
    }

    private static PendingIntent activity(Context c, String action, String id, String from, int code) {
        Intent i = new Intent(c, MainActivity.class).setAction(action)
                .putExtra("callId", id).putExtra("callFrom", from)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, notifId(id) + code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static NotificationManager nm(Context c) {
        return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
    }

    // صوت القناة بيتحدد مرة واحدة: نغمة رنين الموبايل + هزاز
    private static void channels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager m = nm(c);
        if (m.getNotificationChannel(CH_RING) == null) {
            NotificationChannel ch = new NotificationChannel(CH_RING, "المكالمات الجاية", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("رنة المكالمات الصوتية من الرسايل الخاصة");
            ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            ch.enableVibration(true);
            ch.setVibrationPattern(new long[]{0, 800, 600, 800, 600});
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            ch.setBypassDnd(false);
            m.createNotificationChannel(ch);
        }
        if (m.getNotificationChannel(CH_MISSED) == null) {
            m.createNotificationChannel(new NotificationChannel(CH_MISSED, "المكالمات الفايتة", NotificationManager.IMPORTANCE_DEFAULT));
        }
    }
}
