package com.kemet.chat.audio;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import java.util.concurrent.atomic.AtomicInteger;

/** Debug-only device check. Samples go to a level meter and then are discarded. */
public final class PlaybackCaptureTestActivity extends Activity {
    private static final int AUDIO_PERMISSION = 101;
    private static final int SYSTEM_CONSENT = 102;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final AtomicInteger peak = new AtomicInteger();
    private Button start;
    private Button stop;
    private TextView status;
    private ProgressBar meter;
    private boolean captureRequested;
    private int chromeUid;

    private final Runnable drawLevel = new Runnable() {
        @Override public void run() {
            if (!captureRequested) return;
            int value = peak.getAndSet(0);
            meter.setProgress(value);
            ui.postDelayed(this, 120);
        }
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        root.setBackgroundColor(Color.rgb(19, 15, 24));
        int padding = Math.round(24 * getResources().getDisplayMetrics().density);
        root.setPadding(padding, padding, padding, padding);
        TextView title = new TextView(this);
        title.setText("اختبار صوت التطبيقات");
        title.setTextSize(24);
        title.setTextColor(Color.rgb(247, 221, 154));
        root.addView(title);

        status = new TextView(this);
        status.setTextColor(Color.WHITE);
        status.setTextSize(16);
        status.setText("ابدأ الاختبار، وافق في نافذة أندرويد، ثم افتح تطبيق موسيقى يسمح بالتقاط الصوت. المؤشر يوضح مستوى الصوت الملتقط على الجهاز.");
        root.addView(status);

        meter = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        meter.setMax(100);
        meter.setContentDescription("مستوى صوت التطبيق الملتقط");
        root.addView(meter);

        start = new Button(this);
        start.setText("ابدأ اختبار الالتقاط");
        start.setOnClickListener(v -> requestCapture());
        root.addView(start);

        stop = new Button(this);
        stop.setText("إيقاف الاختبار");
        stop.setEnabled(false);
        stop.setOnClickListener(v -> PlaybackCaptureService.stop(this));
        root.addView(stop);
        setContentView(root);

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            start.setEnabled(false);
            status.setText("اختبار التقاط صوت التطبيقات يتطلب أندرويد 10 أو أحدث.");
        }
    }

    private void requestCapture() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || captureRequested) return;
        try {
            // The test fixture uses Chrome as its TWA provider and excludes all of its playback.
            chromeUid = getPackageManager().getApplicationInfo("com.android.chrome", 0).uid;
        } catch (PackageManager.NameNotFoundException error) {
            status.setText("تجربة المطوّر دي تتطلب Chrome على الجهاز عشان نستبعد صوت الروم من الالتقاط.");
            return;
        }
        start.setEnabled(false);
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{ Manifest.permission.RECORD_AUDIO }, AUDIO_PERMISSION);
            return;
        }
        requestSystemConsent();
    }

    private void requestSystemConsent() {
        try {
            startActivityForResult(PlaybackCaptureService.consentIntent(this), SYSTEM_CONSENT);
        } catch (RuntimeException error) {
            reset("أندرويد ما قدرش يفتح نافذة التقاط الصوت.");
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != AUDIO_PERMISSION) return;
        if (results.length != 0 && results[0] == PackageManager.PERMISSION_GRANTED) requestSystemConsent();
        else reset("إذن الصوت مرفوض. تقدر تبدأ الاختبار لما تسمح بالإذن.");
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != SYSTEM_CONSENT) return;
        if (result != RESULT_OK || data == null) {
            reset("تم إلغاء إذن الالتقاط.");
            return;
        }
        try {
            PlaybackCaptureService.start(this, result, data, chromeUid, new PlaybackCaptureService.Sink() {
                @Override public void onPcm(short[] pcm, int samples) {
                    int max = 0;
                    for (int i = 0; i < samples; i++) max = Math.max(max, Math.abs((int) pcm[i]));
                    int progress = Math.min(100, (int) (200 * Math.sqrt(max / 32768.0)));
                    peak.accumulateAndGet(progress, Math::max);
                }

                @Override public void onClosed(Exception error) {
                    reset(error == null ? "الاختبار وقف." : "أندرويد أوقف الالتقاط. تقدر تبدأ جلسة تانية.");
                }
            });
            captureRequested = true;
            stop.setEnabled(true);
            status.setText("الاختبار شغّال محليًا. افتح تطبيق موسيقى مسموح، وبعدين ارجع تشوف المؤشر.");
            ui.post(drawLevel);
        } catch (RuntimeException error) {
            reset("تعذّر بدء جلسة الالتقاط.");
        }
    }

    private void reset(String message) {
        captureRequested = false;
        ui.removeCallbacks(drawLevel);
        peak.set(0);
        meter.setProgress(0);
        stop.setEnabled(false);
        start.setEnabled(!isFinishing() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q);
        status.setText(message);
    }

    @Override protected void onDestroy() {
        ui.removeCallbacks(drawLevel);
        if (captureRequested) PlaybackCaptureService.stop(this);
        super.onDestroy();
    }
}
