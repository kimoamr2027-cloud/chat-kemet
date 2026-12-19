package com.kemet.chat;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

// 🚀 تحديث التطبيق من جوه التطبيق: بيحمّل الـ APK الجديد بشريط تحميل، وبعدين أندرويد بيسأل «تحديث؟»
// (نسخة الموقع بس — نسخة جوجل بلاي بتتحدّث من المتجر)
// بيقبل لينكات إصدارات شات كيمت على GitHub بس، وبيتأكد إن الملف هو تطبيقنا (نفس الباكدج) قبل التثبيت
final class AppUpdater {
    private static final String ALLOWED = "https://github.com/kimoamr2027-cloud/chat-kemet/releases/";
    private static volatile boolean busy;
    private static boolean waitingPermission;

    private AppUpdater() {}

    static boolean supported() {
        return "apk".equals(BuildConfig.STORE);
    }

    private static File apk(Activity a) {
        File dir = new File(a.getCacheDir(), "updates");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        return new File(dir, "kemet-update.apk");
    }

    private static void emit(String state, int p, String err) {
        try {
            JSONObject o = new JSONObject().put("s", state).put("p", p);
            if (err != null) o.put("err", err);
            MainActivity.toWeb("update", o.toString());
        } catch (Exception ignored) { /* مش مهم */ }
    }

    static void start(Activity a, String url) {
        if (!supported() || busy || url == null || !url.startsWith(ALLOWED) || !url.endsWith(".apk")) {
            if (!busy) emit("error", 0, "bad");
            return;
        }
        busy = true;
        new Thread(() -> {
            File out = apk(a);
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                if (c.getResponseCode() != 200) throw new Exception("http " + c.getResponseCode());
                long total = c.getContentLengthLong();
                long got = 0;
                int last = -1;
                try (InputStream in = c.getInputStream(); FileOutputStream fo = new FileOutputStream(out)) {
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        fo.write(buf, 0, n);
                        got += n;
                        int p = total > 0 ? (int) (got * 100 / total) : 0;
                        if (p != last) { last = p; emit("progress", p, null); }
                    }
                }
                // الملف لازم يكون تطبيقنا نفسه (نفس الباكدج)، وأندرويد بيتأكد من التوقيع وهو بيحدّث
                PackageInfo info = a.getPackageManager().getPackageArchiveInfo(out.getAbsolutePath(), 0);
                if (info == null || !a.getPackageName().equals(info.packageName)) throw new Exception("not ours");
                emit("done", 100, null);
                a.runOnUiThread(() -> install(a));
            } catch (Exception e) {
                //noinspection ResultOfMethodCallIgnored
                out.delete();
                emit("error", 0, String.valueOf(e.getMessage()));
            } finally {
                if (c != null) c.disconnect();
                busy = false;
            }
        }).start();
    }

    // بيفتح رسالة أندرويد «تحديث التطبيق؟» (وأول مرة بيطلب إذن «تثبيت تطبيقات من المصدر ده»)
    static void install(Activity a) {
        File f = apk(a);
        if (!f.exists()) { emit("error", 0, "missing"); return; }
        if (Build.VERSION.SDK_INT >= 26 && !a.getPackageManager().canRequestPackageInstalls()) {
            waitingPermission = true;
            emit("permission", 100, null);
            try {
                a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName())));
            } catch (Exception e) { waitingPermission = false; emit("error", 0, "settings"); }
            return;
        }
        Uri u = FileProvider.getUriForFile(a, a.getPackageName() + ".files", f);
        Intent i = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(u, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try { a.startActivity(i); } catch (Exception e) { emit("error", 0, "installer"); }
    }

    // رجع من شاشة الإذن: لو وافق نكمّل التثبيت على طول
    static void onResume(Activity a) {
        if (!waitingPermission) return;
        waitingPermission = false;
        if (Build.VERSION.SDK_INT < 26 || a.getPackageManager().canRequestPackageInstalls()) install(a);
        else emit("denied", 100, null);
    }
}
