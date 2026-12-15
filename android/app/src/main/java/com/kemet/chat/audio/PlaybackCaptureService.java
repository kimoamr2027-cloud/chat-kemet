package com.kemet.chat.audio;

import android.Manifest;
import android.annotation.TargetApi;
import android.app.Activity;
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
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import java.io.IOException;
import java.util.Objects;
import java.util.concurrent.atomic.AtomicReference;

/** Captures consenting Android apps' playback as PCM, without a video surface or microphone. */
@TargetApi(Build.VERSION_CODES.Q)
public final class PlaybackCaptureService extends Service {
    public static final int SAMPLE_RATE = 48_000;
    public static final int CHANNEL_COUNT = 2;
    private static final int FRAME_BYTES = CHANNEL_COUNT * Short.BYTES;
    private static final String CHANNEL = "kemet_playback";
    private static final int NOTIFICATION = 410;
    private static final String STOP = "com.kemet.chat.audio.STOP_PLAYBACK";
    private static final String CONSENT = "projection_consent";
    private static final AtomicReference<Session> SESSION = new AtomicReference<>();

    public interface Sink {
        /** Called on the capture thread. Consume synchronously or copy; the array is reused. */
        void onPcm(short[] pcm, int samples);
        /** Called on the main thread with a failure cause, or null for a normal stop. */
        void onClosed(Exception cause);
    }

    private static final class Session {
        final int browserUid;
        final Sink sink;

        Session(int browserUid, Sink sink) {
            this.browserUid = browserUid;
            this.sink = sink;
        }
    }

    private final Handler main = new Handler(Looper.getMainLooper());
    private Session session;
    private MediaProjection projection;
    private AudioRecord record;
    private Thread reader;
    private volatile boolean capturing;
    private boolean closed;
    private final MediaProjection.Callback projectionCallback = new MediaProjection.Callback() {
        @Override public void onStop() {
            finish(null);
        }
    };

    /** Launch from a visible Android activity using its activity result launcher. */
    public static Intent consentIntent(Context context) {
        requireSupported(context);
        return context.getSystemService(MediaProjectionManager.class).createScreenCaptureIntent();
    }

    /**
     * Call once for a new successful result from the system dialog. The caller must own
     * the authenticated room publication and provide the actual TWA provider's UID.
     */
    public static void start(Context context, int resultCode, Intent consent, int browserUid, Sink sink) {
        requireSupported(context);
        if (resultCode != Activity.RESULT_OK || consent == null || browserUid <= 0) {
            throw new IllegalArgumentException("A fresh system consent and verified browser UID are required");
        }
        Session next = new Session(browserUid, Objects.requireNonNull(sink));
        if (!SESSION.compareAndSet(null, next)) {
            throw new IllegalStateException("An audio capture is already running");
        }
        try {
            context.startForegroundService(new Intent(context, PlaybackCaptureService.class).putExtra(CONSENT, consent));
        } catch (RuntimeException error) {
            SESSION.compareAndSet(next, null);
            throw error;
        }
    }

    /** Room exit, seat loss, and revoked publish permission must call this. */
    public static void stop(Context context) {
        context.stopService(new Intent(context, PlaybackCaptureService.class));
    }

    private static void requireSupported(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            throw new UnsupportedOperationException("Playback capture requires Android 10 or later");
        }
        if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            throw new SecurityException("Android's audio permission is required before capture");
        }
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || STOP.equals(intent.getAction())) {
            finish(null);
            return START_NOT_STICKY;
        }
        if (session != null) return START_NOT_STICKY;
        session = SESSION.get();
        Intent consent = intent.getParcelableExtra(CONSENT);
        if (session == null || consent == null) {
            finish(new IllegalStateException("Capture consent expired"));
            return START_NOT_STICKY;
        }

        try {
            requireSupported(this);
            startForeground(NOTIFICATION, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
            projection = getSystemService(MediaProjectionManager.class)
                    .getMediaProjection(Activity.RESULT_OK, consent);
            if (projection == null) throw new SecurityException("Android denied playback capture");
            projection.registerCallback(projectionCallback, main);
            AudioPlaybackCaptureConfiguration capture = new AudioPlaybackCaptureConfiguration.Builder(projection)
                    .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                    .addMatchingUsage(AudioAttributes.USAGE_GAME)
                    .excludeUid(getApplicationInfo().uid)
                    .excludeUid(session.browserUid)
                    .build();
            AudioFormat format = new AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(SAMPLE_RATE)
                    .setChannelMask(AudioFormat.CHANNEL_IN_STEREO)
                    .build();
            int minimum = AudioRecord.getMinBufferSize(SAMPLE_RATE, AudioFormat.CHANNEL_IN_STEREO,
                    AudioFormat.ENCODING_PCM_16BIT);
            if (minimum <= 0) throw new IOException("Stereo playback capture is unavailable");
            record = new AudioRecord.Builder()
                    .setAudioFormat(format)
                    .setBufferSizeInBytes(Math.max(minimum * 2, FRAME_BYTES * SAMPLE_RATE / 10))
                    .setAudioPlaybackCaptureConfig(capture)
                    .build();
            if (record.getState() != AudioRecord.STATE_INITIALIZED) throw new IOException("Audio capture initialization failed");
            record.startRecording();
            if (record.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) {
                throw new IOException("Android could not start playback capture");
            }
            capturing = true;
            AudioRecord source = record;
            Sink sink = session.sink;
            reader = new Thread(() -> read(source, sink), "kemet-playback-capture");
            reader.start();
        } catch (Exception error) {
            finish(error);
        }
        return START_NOT_STICKY;
    }

    private void read(AudioRecord source, Sink sink) {
        short[] pcm = new short[CHANNEL_COUNT * SAMPLE_RATE / 50];
        try {
            while (capturing) {
                int size = source.read(pcm, 0, pcm.length, AudioRecord.READ_BLOCKING);
                if (!capturing) break;
                if (size < 0) throw new IOException("Android ended the playback stream (" + size + ")");
                if (size > 0) sink.onPcm(pcm, size);
            }
        } catch (Exception error) {
            main.post(() -> { if (capturing) finish(error); });
        }
    }

    private Notification notification() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "بث صوت الجهاز", NotificationManager.IMPORTANCE_LOW));
        Intent stop = new Intent(this, PlaybackCaptureService.class).setAction(STOP);
        PendingIntent action = PendingIntent.getService(this, 0, stop, PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, CHANNEL)
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setContentTitle("شات كيمت")
                .setContentText("جاري التقاط صوت التطبيقات المسموح بها")
                .setOngoing(true)
                .addAction(new Notification.Action.Builder(null, "إيقاف البث", action).build())
                .build();
    }

    private void closeCapture(Exception error) {
        if (closed) return;
        closed = true;
        capturing = false;
        if (record != null) {
            if (record.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) {
                try { record.stop(); } catch (IllegalStateException ignored) { }
            }
            record.release();
            record = null;
        }
        if (reader != null) {
            reader.interrupt();
            reader = null;
        }
        if (projection != null) {
            projection.unregisterCallback(projectionCallback);
            projection.stop();
            projection = null;
        }
        if (session != null) session.sink.onClosed(error);
    }

    private void finish(Exception error) {
        try { closeCapture(error); } finally { stopSelf(); }
    }

    @Override public void onDestroy() {
        if (session == null) session = SESSION.get();
        try {
            closeCapture(null);
        } finally {
            if (session != null) SESSION.compareAndSet(session, null);
            super.onDestroy();
        }
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
