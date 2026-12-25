package com.kemet.chat;

// شات كيمت للأندرويد: الموقع شغال جوه WebView في تطبيقنا (مش جوه Chrome)
// علشان المايك والصوت يبقوا تبع التطبيق، ويفضلوا شغالين في الخلفية بخدمة «إنت في غرفة صوتية»

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentUris;
import android.database.Cursor;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceResponse;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class MainActivity extends Activity {
    static final String HOST = BuildConfig.SITE;
    private static final int REQ_WEB_PERMS = 11;
    private static final int REQ_ROOM_PERMS = 12;
    private static final int REQ_FILE = 21;
    private static final int REQ_CAMERA_FOR_FILE = 13;
    private static final int REQ_CAPTURE = 31;
    private static final int REQ_SONGS = 14;
    private static final String SONG_PATH = "/__/kemet-song/";

    private static MainActivity current;
    // التطبيق قدامك دلوقتي؟ (الإشعارات والرنّة بتتعرض من الموقع نفسه)
    static volatile boolean visible;

    private WebView web;
    private PermissionRequest pendingWebPerm;
    private ValueCallback<Uri[]> fileCallback;
    private WebChromeClient.FileChooserParams fileParams;
    private Uri cameraOutput;
    private boolean roomPermsAsked;
    private String pendingGoogle; // تذكرة جوجل وصلت قبل ما الصفحة تحمّل
    private static final String PREFS = "kemet";

    // 🎵 صوت أغاني الموبايل (من أي تطبيق) بيتبعت للموقع حتت صغيرة (PCM 48kHz mono, base64)
    static void toWebPcm(String b64) {
        MainActivity a = current;
        if (a == null || a.web == null) return;
        a.runOnUiThread(() -> a.web.evaluateJavascript("window.__kemetPcm&&window.__kemetPcm('" + b64 + "')", null));
    }

    // الخدمة (أزرار الإشعار، المكالمات) بتبعت للموقع من هنا
    static void toWeb(String action, String state) {
        MainActivity a = current;
        if (a == null || a.web == null) return;
        String detail = "{action:" + JSONObject.quote(action) + (state != null ? ",state:" + JSONObject.quote(state) : "") + "}";
        a.runOnUiThread(() -> a.web.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('kemet-native',{detail:" + detail + "}))", null));
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        current = this;
        watchOutputs();
        getWindow().setStatusBarColor(Color.parseColor("#0d0b12"));
        getWindow().setNavigationBarColor(Color.parseColor("#0d0b12"));

        // 🎙️ لو فيه غرفة صوتية أو مكالمة شغالة وخرجت من التطبيق: الصفحة تفضل «ظاهرة» للمتصفح
        // علشان مايبطّأش العدّادات ويقطع الاتصال بالصوت (الخدمة اللي في الإشعار شغالة أصلاً)
        web = new WebView(this) {
            @Override
            protected void onWindowVisibilityChanged(int visibility) {
                super.onWindowVisibilityChanged(visibility != View.VISIBLE && VoiceService.isRunning() ? View.VISIBLE : visibility);
            }
        };
        web.setBackgroundColor(Color.parseColor("#0d0b12"));
        // أندرويد ١٥+ بيرسم التطبيق تحت شريط الحالة والأزرار: الـ WebView جوه إطار، والإطار هو اللي بياخد مسافتهم (والكيبورد)
        // (الـ padding على الـ WebView نفسه مابيأثرش على الصفحة، فكانت بتستخبى تحت الأزرار)
        android.widget.FrameLayout box = new android.widget.FrameLayout(this);
        box.setBackgroundColor(Color.parseColor("#0d0b12"));
        box.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
        setContentView(box);
        box.setOnApplyWindowInsetsListener((v, insets) -> {
            int l, t, r, b;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                l = i.left; t = i.top; r = i.right; b = i.bottom;
            } else {
                l = insets.getSystemWindowInsetLeft(); t = insets.getSystemWindowInsetTop();
                r = insets.getSystemWindowInsetRight(); b = insets.getSystemWindowInsetBottom();
            }
            v.setPadding(l, t, r, b);
            // الصفحة جوه خلاص بعيد عن الأشرطة: مانبعتش المسافات للـ WebView تاني علشان ماتتحسبش مرتين
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : insets.consumeSystemWindowInsets();
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " KemetApp/" + BuildConfig.VERSION_CODE);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);

        web.addJavascriptInterface(new Bridge(), "KemetAndroid");
        web.setWebViewClient(new Client());
        // الأغنية بتتقري من الموبايل لما الموقع يطلب /__/kemet-song/<رقمها> (حتى لو الطلب عدّى على الـ Service Worker)
        if (Build.VERSION.SDK_INT >= 24) {
            ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) { return songResponse(request); }
            });
        }
        web.setWebChromeClient(new Chrome());

        String url = startUrl(getIntent());
        googleBack(getIntent());
        callScreen(getIntent());
        fcmInit();
        askAllOnce();
        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(url);
    }

    private String startUrl(Intent intent) {
        Uri data = intent != null ? intent.getData() : null;
        if (data != null && HOST.equals(data.getHost())) {
            String u = data.toString();
            if (!u.contains("source=")) u += (u.contains("?") ? "&" : "?") + "source=" + BuildConfig.STORE;
            return u;
        }
        return getString(R.string.launch_url);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (googleBack(intent)) return;
        callScreen(intent);
        // 📞 مكالمة والصفحة شغالة: بنغيّر الصفحة بس من غير ما نحمّل من الأول
        Uri cd = intent.getData();
        if (intent.getBooleanExtra("kemetCall", false) && cd != null && cd.getFragment() != null
                && web.getUrl() != null && ourPage(Uri.parse(web.getUrl()))) {
            web.evaluateJavascript("location.hash=" + JSONObject.quote("#" + cd.getFragment()), null);
            return;
        }
        if (intent.getData() != null && HOST.equals(intent.getData().getHost())) web.loadUrl(startUrl(intent));
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true); // مانقفلش التطبيق: لو فيه غرفة صوتية تفضل شغالة
    }

    @Override
    protected void onResume() {
        super.onResume();
        visible = true;
        KemetPush.stopRing(this, null); // فتحت التطبيق: الرنّة تقف والموقع بيكمّل
        AppUpdater.onResume(this); // رجع من إذن «تثبيت التطبيقات»: نكمّل التحديث
    }

    // 🫧 خرجت من التطبيق وانت في مكالمة/غرفة: الشريط يظهر فوق التطبيقات التانية، ورجعت: يستخبى
    @Override
    protected void onStart() {
        super.onStart();
        FloatWindow.hide();
    }

    @Override
    protected void onStop() {
        if (!isFinishing() && !isChangingConfigurations()) FloatWindow.show(this);
        super.onStop();
    }

    @Override
    protected void onPause() {
        visible = false;
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(false); setTurnScreenOn(false); }
        super.onPause();
    }

    // 📞 المكالمة فتحت التطبيق: يظهر فوق قفل الشاشة وينوّرها
    private void callScreen(Intent intent) {
        if (intent == null || !intent.getBooleanExtra("kemetCall", false)) return;
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        else getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | android.view.WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
    }

    // 🔔 رقم الجهاز في FCM (بيتبعت للموقع، والموقع بيسجّله في السيرفر)
    private void fcmInit() {
        try {
            com.google.firebase.messaging.FirebaseMessaging.getInstance().getToken().addOnSuccessListener(t -> {
                if (t == null) return;
                getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString("fcm", t).apply();
                toWeb("fcm", t);
            });
        } catch (Exception ignored) {
            // Firebase مش متاح على الجهاز ده
        }
    }

    @Override
    protected void onDestroy() {
        if (current == this) current = null;
        FloatWindow.hide();
        try { ((AudioManager) getSystemService(AUDIO_SERVICE)).unregisterAudioDeviceCallback(outputsCb); } catch (Exception ignored) { /* خلاص */ }
        // لو التطبيق اتقفل خالص: الغرفة بتقفل (الصوت كان جوه الـ WebView ده)
        VoiceService.stop(this);
        proximity(false);
        web.destroy();
        super.onDestroy();
    }

    private boolean has(String perm) {
        return checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED;
    }

    // ===== الدخول بجوجل =====
    // الأول: نافذة جوجل الأصلية من جوه التطبيق (Credential Manager) — العضو بيختار حسابه وخلاص، من غير متصفح.
    // لو مش متاحة (موبايل من غير خدمات جوجل، أو بصمة التطبيق لسه مش متسجلة في Firebase، أو مفيش حساب جوجل على الموبايل)
    // بنرجع للطريقة القديمة بالمتصفح تحت، فمحدش بيتقفل عليه الدخول.
    private boolean googleBusy;

    private void startGoogle() {
        if (googleBusy) return;
        String clientId;
        try { clientId = getString(R.string.default_web_client_id); } catch (Exception e) { clientId = null; }
        if (clientId == null || clientId.isEmpty()) { startGoogleBrowser(); return; }
        googleBusy = true;
        GetCredentialRequest req = new GetCredentialRequest.Builder()
                .addCredentialOption(new GetSignInWithGoogleOption.Builder(clientId).build())
                .build();
        try {
            CredentialManager.create(this).getCredentialAsync(this, req, null, ContextCompat.getMainExecutor(this),
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override
                        public void onResult(GetCredentialResponse r) {
                            googleBusy = false;
                            String idt = null;
                            Credential c = r.getCredential();
                            if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                                try { idt = GoogleIdTokenCredential.createFrom(c.getData()).getIdToken(); } catch (Exception ignored) { }
                            }
                            if (idt == null) { startGoogleBrowser(); return; }
                            try {
                                JSONObject o = new JSONObject();
                                o.put("idToken", idt);
                                pendingGoogle = o.toString();
                                deliverGoogle();
                            } catch (Exception e) { startGoogleBrowser(); }
                        }

                        @Override
                        public void onError(GetCredentialException e) {
                            googleBusy = false;
                            // العضو قفل النافذة بنفسه: نقول للموقع إنه لغى (من غير مانفتح المتصفح غصب عنه)
                            if (e instanceof GetCredentialCancellationException) toWeb("google", "{}");
                            else startGoogleBrowser();
                        }
                    });
        } catch (Throwable t) {
            googleBusy = false;
            startGoogleBrowser();
        }
    }

    // الطريقة القديمة (احتياطي): جوجل بيمنع الدخول من جوه WebView، فبنفتح صفحة الدخول في متصفح الموبايل،
    // وهي بترجّع التذكرة لتطبيقنا بالاسم (intent بـ package) + رقم سري (state) عملناه هنا علشان محدش يزوّرها
    private void startGoogleBrowser() {
        byte[] b = new byte[16];
        new SecureRandom().nextBytes(b);
        StringBuilder st = new StringBuilder();
        for (byte x : b) st.append(String.format("%02x", x));
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString("gstate", st.toString()).apply();
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://" + HOST + "/#/app-login?state=" + st));
        i.addCategory(Intent.CATEGORY_BROWSABLE);
        try { startActivity(i); } catch (ActivityNotFoundException e) { toWeb("google", "{}"); }
    }

    private boolean googleBack(Intent intent) {
        Uri d = intent != null ? intent.getData() : null;
        if (d == null || !"kemetauth".equals(d.getScheme())) return false;
        String expected = getSharedPreferences(PREFS, MODE_PRIVATE).getString("gstate", null);
        String state = intent.getStringExtra("state");
        String idt = intent.getStringExtra("idt");
        String at = intent.getStringExtra("at");
        if (expected == null || !expected.equals(state) || idt == null) return true; // مش احنا اللي طلبناها
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().remove("gstate").apply();
        try {
            JSONObject o = new JSONObject();
            o.put("idToken", idt);
            if (at != null) o.put("accessToken", at);
            pendingGoogle = o.toString();
        } catch (Exception ignored) {
            return true;
        }
        // لو الصفحة شغالة نبعت على طول، غير كده لما تحمّل (onPageFinished)
        if (web != null && web.getUrl() != null && ourPage(Uri.parse(web.getUrl()))) deliverGoogle();
        return true;
    }

    private void deliverGoogle() {
        if (pendingGoogle == null) return;
        String t = pendingGoogle;
        pendingGoogle = null;
        toWeb("google", t);
    }

    private static boolean ourPage(Uri u) {
        return u != null && "https".equals(u.getScheme()) && HOST.equals(u.getHost());
    }

    // أول مرة يفتح التطبيق: كل الأذونات مرة واحدة (زي التطبيقات التانية)
    // الإشعارات، الميكروفون، الأجهزة المجاورة (سماعات البلوتوث)، الهاتف (المكالمات)، الكاميرا
    private void askAllOnce() {
        android.content.SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (sp.getBoolean("permsAsked", false)) return;
        sp.edit().putBoolean("permsAsked", true).apply();
        List<String> need = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS)) need.add(Manifest.permission.POST_NOTIFICATIONS);
        if (!has(Manifest.permission.RECORD_AUDIO)) need.add(Manifest.permission.RECORD_AUDIO);
        if (Build.VERSION.SDK_INT >= 31 && !has(Manifest.permission.BLUETOOTH_CONNECT)) need.add(Manifest.permission.BLUETOOTH_CONNECT);
        if (!has(Manifest.permission.READ_PHONE_STATE)) need.add(Manifest.permission.READ_PHONE_STATE);
        if (!has(Manifest.permission.CAMERA)) need.add(Manifest.permission.CAMERA);
        roomPermsAsked = true;
        if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), REQ_ROOM_PERMS);
    }

    // أول مرة يدخل غرفة صوتية: الإشعارات + المكالمات + البلوتوث (لو موصّل سماعة)
    private void askRoomPerms() {
        if (roomPermsAsked) return;
        roomPermsAsked = true;
        List<String> need = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS)) need.add(Manifest.permission.POST_NOTIFICATIONS);
        if (!has(Manifest.permission.READ_PHONE_STATE)) need.add(Manifest.permission.READ_PHONE_STATE);
        if (Build.VERSION.SDK_INT >= 31 && bluetoothHeadset() && !has(Manifest.permission.BLUETOOTH_CONNECT)) need.add(Manifest.permission.BLUETOOTH_CONNECT);
        if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), REQ_ROOM_PERMS);
    }

    private android.os.PowerManager.WakeLock nearEar;

    // الشاشة تطفي لما الموبايل يقرّب من ودنك (وانت على سماعة الودن بس)
    private void proximity(boolean on) {
        try {
            if (on) {
                if (nearEar == null) {
                    android.os.PowerManager pm = (android.os.PowerManager) getSystemService(POWER_SERVICE);
                    if (!pm.isWakeLockLevelSupported(android.os.PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) return;
                    nearEar = pm.newWakeLock(android.os.PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK, "kemet:call");
                    nearEar.setReferenceCounted(false);
                }
                if (!nearEar.isHeld()) nearEar.acquire(3 * 60 * 60 * 1000L);
            } else if (nearEar != null && nearEar.isHeld()) {
                nearEar.release();
            }
        } catch (Exception ignored) { /* الجهاز مافيهوش حساس قرب */ }
    }

    @SuppressWarnings("deprecation")
    private String callRoute; // null = مفيش مكالمة · on/off = السبيكر/الودن
    private int pickedOut = -1; // سماعة اختارها العضو بإيده من قايمة «الصوت»

    private void route(String mode) {
        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
        try {
            if ("reset".equals(mode)) {
                callRoute = null;
                pickedOut = -1;
                proximity(false);
                if (Build.VERSION.SDK_INT >= 31) am.clearCommunicationDevice();
                else am.setSpeakerphoneOn(true);
                return;
            }
            boolean on = "on".equals(mode);
            callRoute = on ? "on" : "off";
            if (on) pickedOut = -1;
            boolean headset = !on && hasHeadset(am);
            am.setMode(AudioManager.MODE_IN_COMMUNICATION);
            if (Build.VERSION.SDK_INT >= 31 && !on && pickedOut >= 0) {
                for (AudioDeviceInfo d : am.getAvailableCommunicationDevices()) {
                    if (d.getId() != pickedOut) continue;
                    am.setCommunicationDevice(d);
                    proximity(d.getType() == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE);
                    return;
                }
                pickedOut = -1; // السماعة اللي اختارها اتفصلت
            }
            if (Build.VERSION.SDK_INT >= 31) {
                AudioDeviceInfo pick = null;
                for (AudioDeviceInfo d : am.getAvailableCommunicationDevices()) {
                    int t = d.getType();
                    if (on && t == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) pick = d;
                    if (!on && !headset && t == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE) pick = d;
                }
                if (pick != null) am.setCommunicationDevice(pick);
                else am.clearCommunicationDevice();
            } else {
                am.setSpeakerphoneOn(on);
            }
            proximity(!on && !headset);
        } catch (Exception ignored) { /* هنسيب الصوت زي ما هو */ }
    }

    private boolean hasHeadset(AudioManager am) {
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            int t = d.getType();
            if (t == AudioDeviceInfo.TYPE_WIRED_HEADSET || t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES
                    || t == AudioDeviceInfo.TYPE_BLUETOOTH_SCO || t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP
                    || (Build.VERSION.SDK_INT >= 26 && t == AudioDeviceInfo.TYPE_USB_HEADSET)) return true;
        }
        return false;
    }

    // ===== 🎧 الصوت يطلع منين (أندرويد ١٢+) =====
    private static String outKind(int t) {
        if (t == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE) return "earpiece";
        if (t == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) return "speaker";
        if (t == AudioDeviceInfo.TYPE_BLUETOOTH_SCO || t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP || t == AudioDeviceInfo.TYPE_HEARING_AID
                || (Build.VERSION.SDK_INT >= 31 && (t == AudioDeviceInfo.TYPE_BLE_HEADSET || t == AudioDeviceInfo.TYPE_BLE_SPEAKER))) return "bt";
        if (t == AudioDeviceInfo.TYPE_WIRED_HEADSET || t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES) return "wired";
        if (Build.VERSION.SDK_INT >= 26 && t == AudioDeviceInfo.TYPE_USB_HEADSET) return "usb";
        return null;
    }

    private String outputsJson() {
        JSONArray a = new JSONArray();
        if (Build.VERSION.SDK_INT < 31) return a.toString();
        try {
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            AudioDeviceInfo now = am.getCommunicationDevice();
            java.util.Set<String> seen = new java.util.HashSet<>();
            for (AudioDeviceInfo d : am.getAvailableCommunicationDevices()) {
                String k = outKind(d.getType());
                if (k == null) continue;
                String nm = "bt".equals(k) && d.getProductName() != null ? d.getProductName().toString() : "";
                if (!seen.add(k + nm)) continue; // نفس السماعة متكررة
                JSONObject o = new JSONObject();
                o.put("id", d.getId());
                o.put("kind", k);
                o.put("name", nm);
                o.put("on", now != null && now.getId() == d.getId());
                a.put(o);
            }
        } catch (Exception ignored) { /* هنرجّع اللي لقيناه */ }
        return a.toString();
    }

    private void pickOutput(int id) {
        if (Build.VERSION.SDK_INT < 31) return;
        try {
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            for (AudioDeviceInfo d : am.getAvailableCommunicationDevices()) {
                if (d.getId() != id) continue;
                am.setMode(AudioManager.MODE_IN_COMMUNICATION);
                am.setCommunicationDevice(d);
                pickedOut = d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER ? -1 : id;
                proximity(d.getType() == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE);
                return;
            }
        } catch (Exception ignored) { /* هنسيب الصوت زي ما هو */ }
    }

    // وصّلت سماعة (بلوتوث/سلك) وانت في مكالمة: الصوت يتنقل لها لوحده — وفصلتها: يرجع زي ما كان
    private final android.media.AudioDeviceCallback outputsCb = new android.media.AudioDeviceCallback() {
        @Override
        public void onAudioDevicesAdded(AudioDeviceInfo[] added) {
            if (callRoute != null && Build.VERSION.SDK_INT >= 31) {
                for (AudioDeviceInfo d : added) {
                    String k = outKind(d.getType());
                    if (k == null || "earpiece".equals(k) || "speaker".equals(k) || !d.isSink()) continue;
                    AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
                    for (AudioDeviceInfo c : am.getAvailableCommunicationDevices()) {
                        if (outKind(c.getType()) != null && outKind(c.getType()).equals(k)) { pickOutput(c.getId()); break; }
                    }
                    break;
                }
            }
            toWeb("outputs", "changed");
        }

        @Override
        public void onAudioDevicesRemoved(AudioDeviceInfo[] removed) {
            if (callRoute != null) route(callRoute);
            toWeb("outputs", "changed");
        }
    };

    private void watchOutputs() {
        try { ((AudioManager) getSystemService(AUDIO_SERVICE)).registerAudioDeviceCallback(outputsCb, new android.os.Handler(android.os.Looper.getMainLooper())); }
        catch (Exception ignored) { /* مش مهم */ }
    }

    // ===== 🫧 إذن «الظهور فوق التطبيقات» + 📞 «الشاشة الكاملة للمكالمات» — بنسأل مرة واحدة بس =====
    private void askFloatPerms(boolean call) {
        android.content.SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
        web.postDelayed(() -> {
            if (isFinishing() || !visible) return;
            if (!call && !FloatWindow.allowed(this) && !sp.getBoolean("overlayAsked", false)) {
                sp.edit().putBoolean("overlayAsked", true).apply();
                new android.app.AlertDialog.Builder(this)
                        .setTitle("🫧 خلّي الغرفة قدامك")
                        .setMessage("علشان الشريط يفضل ظاهر فوق أي تطبيق وانت في غرفة صوتية (تكتم أو تخرج من غير ما تفتح شات كيمت)، اسمح لشات كيمت بالظهور فوق التطبيقات التانية.\n\nلو مش عاوز، الغرفة هتفضل شغالة عادي من الإشعار.")
                        .setPositiveButton("اسمح", (d, w) -> {
                            try { startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()))); }
                            catch (Exception ignored) { /* الموبايل مافيهوش الصفحة دي */ }
                        })
                        .setNegativeButton("مش دلوقتي", null)
                        .setOnDismissListener(d -> askFullScreen(sp))
                        .show();
            } else {
                askFullScreen(sp);
            }
        }, 2500);
    }

    // أندرويد ١٤+: رنّة المكالمة بشاشة كاملة والموبايل مقفول محتاجة إذن منفصل
    private void askFullScreen(android.content.SharedPreferences sp) {
        if (Build.VERSION.SDK_INT < 34 || sp.getBoolean("fullScreenAsked", false)) return;
        android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm.canUseFullScreenIntent()) return;
        sp.edit().putBoolean("fullScreenAsked", true).apply();
        new android.app.AlertDialog.Builder(this)
                .setTitle("📞 المكالمات والموبايل مقفول")
                .setMessage("علشان لما حد يتصل بيك والشاشة مقفولة تنور وتشوف مين بيتصل وترد على طول، فعّل «إشعارات بشاشة كاملة» لشات كيمت.")
                .setPositiveButton("فعّلها", (d, w) -> {
                    try { startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getPackageName()))); }
                    catch (Exception ignored) { /* الموبايل مافيهوش الصفحة دي */ }
                })
                .setNegativeButton("مش دلوقتي", null)
                .show();
    }

    private boolean bluetoothHeadset() {
        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            int t = d.getType();
            if (t == AudioDeviceInfo.TYPE_BLUETOOTH_SCO || t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP
                    || (Build.VERSION.SDK_INT >= 31 && t == AudioDeviceInfo.TYPE_BLE_HEADSET)) return true;
        }
        return false;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        if (code == REQ_WEB_PERMS && pendingWebPerm != null) {
            PermissionRequest req = pendingWebPerm;
            pendingWebPerm = null;
            List<String> ok = new ArrayList<>();
            for (String r : req.getResources()) {
                if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && has(Manifest.permission.RECORD_AUDIO)) ok.add(r);
                if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && has(Manifest.permission.CAMERA)) ok.add(r);
            }
            if (ok.isEmpty()) req.deny();
            else req.grant(ok.toArray(new String[0]));
        } else if (code == REQ_ROOM_PERMS) {
            VoiceService.refresh(this); // لو وافق على المايك/الإشعارات بعد ما الخدمة اشتغلت
        } else if (code == REQ_CAMERA_FOR_FILE) {
            openChooser(has(Manifest.permission.CAMERA));
        } else if (code == REQ_SONGS) {
            if (has(songPerm())) loadSongs();
            else toWeb("songs", "denied");
        }
    }

    // ===== رفع الملفات (صورة البروفايل، الأغاني...) + التصوير من الكاميرا =====
    private void openChooser(boolean withCamera) {
        Intent pick = fileParams.createIntent();
        if (fileParams.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        Intent chooser = Intent.createChooser(pick, "اختار");
        java.util.ArrayList<Intent> extra = new java.util.ArrayList<>();
        // 🖼 المعرض على طول (بدل ما يفتح «الملفات» بس)
        if (onlyImages(fileParams)) {
            Intent gallery = new Intent(Intent.ACTION_PICK, MediaStore.Images.Media.EXTERNAL_CONTENT_URI);
            gallery.setType("image/*");
            if (fileParams.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) gallery.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            extra.add(gallery); // لو مفيش تطبيق معرض، قايمة الاختيار بتتجاهله لوحدها
        }
        cameraOutput = null;
        if (withCamera) {
            try {
                File dir = new File(getCacheDir(), "camera");
                if (!dir.exists()) dir.mkdirs();
                File f = new File(dir, "photo-" + System.currentTimeMillis() + ".jpg");
                cameraOutput = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
                Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                cam.putExtra(MediaStore.EXTRA_OUTPUT, cameraOutput);
                cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                extra.add(cam);
            } catch (Exception e) {
                cameraOutput = null;
            }
        }
        if (!extra.isEmpty()) chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, extra.toArray(new Intent[0]));
        try {
            startActivityForResult(chooser, REQ_FILE);
        } catch (ActivityNotFoundException e) {
            finishFile(null);
        }
    }

    private boolean onlyImages(WebChromeClient.FileChooserParams p) {
        String[] types = p.getAcceptTypes();
        if (types == null || types.length == 0) return false;
        for (String t : types) {
            if (t == null || !(t.startsWith("image") || t.equals(".jpg") || t.equals(".jpeg") || t.equals(".png") || t.equals(".webp"))) return false;
        }
        return true;
    }

    private boolean wantsImage(WebChromeClient.FileChooserParams p) {
        for (String t : p.getAcceptTypes()) {
            if (t == null || t.isEmpty() || t.startsWith("image") || t.equals("*/*")) return true;
        }
        return false;
    }

    private void finishFile(Uri[] result) {
        if (fileCallback != null) fileCallback.onReceiveValue(result);
        fileCallback = null;
        fileParams = null;
    }

    @Override
    protected void onActivityResult(int code, int resultCode, Intent data) {
        super.onActivityResult(code, resultCode, data);
        if (code == REQ_CAPTURE) {
            if (resultCode == RESULT_OK && data != null) VoiceService.startCapture(this, resultCode, data);
            else toWeb("capture", "denied");
            return;
        }
        if (code != REQ_FILE) return;
        if (resultCode != RESULT_OK) { finishFile(null); return; }
        Uri[] picked = null;
        if (data != null && data.getClipData() != null) {
            int n = data.getClipData().getItemCount();
            picked = new Uri[n];
            for (int i = 0; i < n; i++) picked[i] = data.getClipData().getItemAt(i).getUri();
        } else if (data != null && data.getData() != null) {
            picked = new Uri[]{data.getData()};
        } else if (cameraOutput != null) {
            picked = new Uri[]{cameraOutput};
        }
        finishFile(picked);
    }

    private class Chrome extends WebChromeClient {
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            runOnUiThread(() -> {
                if (!ourPage(request.getOrigin())) { request.deny(); return; }
                List<String> need = new ArrayList<>();
                List<String> resources = Arrays.asList(request.getResources());
                if (resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) && !has(Manifest.permission.RECORD_AUDIO)) need.add(Manifest.permission.RECORD_AUDIO);
                if (resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) && !has(Manifest.permission.CAMERA)) need.add(Manifest.permission.CAMERA);
                if (need.isEmpty()) {
                    request.grant(request.getResources());
                    VoiceService.refresh(MainActivity.this);
                    return;
                }
                if (pendingWebPerm != null) pendingWebPerm.deny();
                pendingWebPerm = request;
                requestPermissions(need.toArray(new String[0]), REQ_WEB_PERMS);
            });
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            fileParams = params;
            boolean camera = wantsImage(params);
            if (camera && !has(Manifest.permission.CAMERA)) {
                requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA_FOR_FILE);
            } else {
                openChooser(camera);
            }
            return true;
        }
    }

    // ===== 🎵 مشغّل الأغاني: قايمة أغاني الموبايل =====
    private static String songPerm() {
        return Build.VERSION.SDK_INT >= 33 ? Manifest.permission.READ_MEDIA_AUDIO : Manifest.permission.READ_EXTERNAL_STORAGE;
    }

    private void loadSongs() {
        new Thread(() -> {
            JSONArray list = new JSONArray();
            String[] cols = {MediaStore.Audio.Media._ID, MediaStore.Audio.Media.TITLE, MediaStore.Audio.Media.ARTIST, MediaStore.Audio.Media.DURATION};
            String where = MediaStore.Audio.Media.IS_MUSIC + " != 0 AND " + MediaStore.Audio.Media.DURATION + " >= 20000";
            try (Cursor c = getContentResolver().query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, cols, where, null, MediaStore.Audio.Media.DATE_ADDED + " DESC")) {
                while (c != null && c.moveToNext() && list.length() < 3000) {
                    JSONObject o = new JSONObject();
                    o.put("id", c.getLong(0));
                    o.put("title", c.getString(1) == null ? "" : c.getString(1));
                    String artist = c.getString(2);
                    o.put("artist", artist == null || artist.startsWith("<") ? "" : artist);
                    o.put("dur", c.getLong(3) / 1000);
                    list.put(o);
                }
                toWeb("songs", list.toString());
            } catch (Exception e) {
                toWeb("songs", "error");
            }
        }, "kemet-songs").start();
    }

    // بنرجّع ملف الأغنية نفسه للموقع (من موبايلك لموبايلك، مابيترفعش على أي سيرفر)
    WebResourceResponse songResponse(WebResourceRequest request) {
        Uri u = request.getUrl();
        if (u == null || !HOST.equals(u.getHost()) || u.getPath() == null || !u.getPath().startsWith(SONG_PATH)) return null;
        try {
            long id = Long.parseLong(u.getPath().substring(SONG_PATH.length()));
            if (!has(songPerm())) return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", new HashMap<>(), new java.io.ByteArrayInputStream(new byte[0]));
            Uri song = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id);
            String type = getContentResolver().getType(song);
            InputStream in = getContentResolver().openInputStream(song);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-store");
            return new WebResourceResponse(type == null ? "audio/mpeg" : type, null, 200, "OK", h, in);
        } catch (Exception e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new java.io.ByteArrayInputStream(new byte[0]));
        }
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            WebResourceResponse r = songResponse(request);
            return r != null ? r : super.shouldInterceptRequest(view, request);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri u = request.getUrl();
            String scheme = u.getScheme() == null ? "" : u.getScheme();
            String host = u.getHost() == null ? "" : u.getHost();
            // صفحاتنا + تسجيل الدخول (Firebase) جوه التطبيق، وأي لينك تاني (واتساب، يوتيوب...) يفتح في تطبيقه
            if (scheme.equals("https") && (host.equals(HOST) || host.endsWith(".firebaseapp.com"))) return false;
            try {
                Intent i = scheme.equals("intent") ? Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME) : new Intent(Intent.ACTION_VIEW, u);
                i.addCategory(Intent.CATEGORY_BROWSABLE);
                i.setComponent(null);
                i.setSelector(null);
                startActivity(i);
            } catch (Exception ignored) {
                // مفيش تطبيق يفتحه
            }
            return true;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            // الموقع لسه بيحمّل: نستنى ثانية علشان يكون بيسمع
            if (pendingGoogle != null) view.postDelayed(MainActivity.this::deliverGoogle, 1500);
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame()) return;
            String retry = getString(R.string.launch_url);
            view.loadDataWithBaseURL(null,
                    "<html dir='rtl'><body style='background:#0d0b12;color:#f1e3cc;font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:90vh;text-align:center'>"
                            + "<div style='font-size:48px'>📶</div><h3>مفيش اتصال بالنت</h3><p>اتأكد من النت وجرّب تاني</p>"
                            + "<a href='" + retry + "' style='background:#c9a45c;color:#1a1208;padding:12px 28px;border-radius:24px;text-decoration:none;font-weight:bold'>جرّب تاني</a></body></html>",
                    "text/html", "utf-8", null);
        }
    }

    // ===== الجسر: الموقع بيكلّم التطبيق (window.KemetAndroid) =====
    private class Bridge {
        // الغرفة الصوتية: {on, title, mic, canTalk}
        @JavascriptInterface
        public void voice(String json) {
            runOnUiThread(() -> {
                if (!ourPage(Uri.parse(web.getUrl() == null ? "" : web.getUrl()))) return;
                try {
                    JSONObject o = new JSONObject(json);
                    if (o.optBoolean("on")) {
                        askRoomPerms();
                        askFloatPerms(o.optString("title", "").startsWith("📞"));
                        VoiceService.show(MainActivity.this, o.optString("title", "غرفة صوتية"), o.optBoolean("mic"), o.optBoolean("canTalk"));
                    } else {
                        VoiceService.stop(MainActivity.this);
                    }
                } catch (Exception ignored) {
                    // JSON بايظ
                }
            });
        }

        @JavascriptInterface
        public void googleLogin() {
            runOnUiThread(() -> {
                if (!ourPage(Uri.parse(web.getUrl() == null ? "" : web.getUrl()))) return;
                startGoogle();
            });
        }

        // 🎵 أغاني الموبايل للغرفة: أندرويد بيسأل مرة («السماح بتسجيل صوت الجهاز»)، وبعدها أي أغنية من أي تطبيق بتتبث
        @JavascriptInterface
        public void capture(boolean on) {
            runOnUiThread(() -> {
                if (!ourPage(Uri.parse(web.getUrl() == null ? "" : web.getUrl()))) return;
                // ⏸ بنوقف الإرسال بس (الإذن بيفضل لحد ما تخرج من الغرفة) علشان رسالة أندرويد ماتطلعش كل شوية
                if (!on) { VoiceService.pauseCapture(true); return; }
                if (Build.VERSION.SDK_INT < 29) { toWeb("capture", "unsupported"); return; }
                if (VoiceService.capturing()) { VoiceService.pauseCapture(false); toWeb("capture", "on"); return; }
                if (!VoiceService.isRunning()) { toWeb("capture", "error"); return; }
                try {
                    android.media.projection.MediaProjectionManager mpm = (android.media.projection.MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
                    startActivityForResult(mpm.createScreenCaptureIntent(), REQ_CAPTURE);
                } catch (Exception e) {
                    toWeb("capture", "error");
                }
            });
        }

        // 🎵 قايمة أغاني الموبايل (بيسأل إذن «الموسيقى والمقاطع الصوتية» أول مرة)
        @JavascriptInterface
        public void songs() {
            runOnUiThread(() -> {
                if (!ourPage(Uri.parse(web.getUrl() == null ? "" : web.getUrl()))) return;
                if (has(songPerm())) loadSongs();
                else requestPermissions(new String[]{songPerm()}, REQ_SONGS);
            });
        }

        // الموقع نفسه بيشغّل صوت (مشغّل الغرفة أو أغانيك): مانحسبوش «أغنية من تطبيق تاني»
        @JavascriptInterface
        public void media(boolean busy) {
            VoiceService.webMedia = busy;
        }

        // الموقع اتفتح من جديد: يعرف لو فيه أغنية شغالة دلوقتي
        @JavascriptInterface
        public void otherMusic() {
            VoiceService.resendOtherMusic();
        }

        // ⏮ ⏯ ⏭ للتطبيق اللي شغّال الأغنية (زي زراير السماعة بالظبط، من غير أي إذن)
        @JavascriptInterface
        public void mediaKey(String key) {
            int code = "next".equals(key) ? android.view.KeyEvent.KEYCODE_MEDIA_NEXT
                    : "prev".equals(key) ? android.view.KeyEvent.KEYCODE_MEDIA_PREVIOUS
                    : "toggle".equals(key) ? android.view.KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE : 0;
            if (code == 0) return;
            runOnUiThread(() -> {
                if (!ourPage(Uri.parse(web.getUrl() == null ? "" : web.getUrl()))) return;
                AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
                am.dispatchMediaKeyEvent(new android.view.KeyEvent(android.view.KeyEvent.ACTION_DOWN, code));
                am.dispatchMediaKeyEvent(new android.view.KeyEvent(android.view.KeyEvent.ACTION_UP, code));
            });
        }

        // 🫧 بيانات الشريط والإشعار: {kind, name, avatar, since}
        @JavascriptInterface
        public void floatInfo(String json) {
            runOnUiThread(() -> {
                if (!ourPage(Uri.parse(web.getUrl() == null ? "" : web.getUrl()))) return;
                try { VoiceService.info(MainActivity.this, new JSONObject(json)); } catch (Exception ignored) { /* JSON بايظ */ }
            });
        }

        // 🎧 السماعات المتاحة للمكالمة: [{id, kind, name, on}]
        @JavascriptInterface
        public String outputs() {
            return outputsJson();
        }

        @JavascriptInterface
        public void output(String id) {
            runOnUiThread(() -> {
                if (!ourPage(Uri.parse(web.getUrl() == null ? "" : web.getUrl()))) return;
                try { pickOutput(Integer.parseInt(id)); } catch (NumberFormatException ignored) { /* رقم بايظ */ }
            });
        }

        // 🔊 مكبر الصوت في المكالمات: on = السبيكر، off = سماعة الودن (أو السماعة المتوصلة)، reset = زي ما كان
        @JavascriptInterface
        public void speaker(String mode) {
            runOnUiThread(() -> {
                if (!ourPage(Uri.parse(web.getUrl() == null ? "" : web.getUrl()))) return;
                route(mode);
            });
        }

        // 🎧 فيه سماعة متوصلة؟ (سلك أو بلوتوث)
        @JavascriptInterface
        public boolean headphones() {
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                int t = d.getType();
                if (t == AudioDeviceInfo.TYPE_WIRED_HEADSET || t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES
                        || (Build.VERSION.SDK_INT >= 26 && t == AudioDeviceInfo.TYPE_USB_HEADSET)) return true;
            }
            return bluetoothHeadset();
        }

        // 🔔 رقم الجهاز في FCM (فاضي لو لسه ماوصلش — وبيوصل بعدها بحدث «fcm»)
        // ولو الإشعارات مقفولة على أندرويد ١٣+ بنسأل مرة واحدة (علشان الرنّة)
        @JavascriptInterface
        public String fcmToken() {
            runOnUiThread(() -> {
                android.content.SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
                if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS) && !sp.getBoolean("notifAsked2", false)) {
                    sp.edit().putBoolean("notifAsked2", true).apply();
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_ROOM_PERMS);
                }
            });
            return getSharedPreferences(PREFS, MODE_PRIVATE).getString("fcm", "");
        }

        // 🚀 تحديث التطبيق من جوه التطبيق (نسخة الموقع بس): تحميل بشريط، وبعدين «تحديث؟» من أندرويد
        // التقدم بيوصل للموقع بحدث «update»: {s: progress|done|permission|denied|error, p: 0..100}
        @JavascriptInterface
        public boolean canSelfUpdate() {
            return AppUpdater.supported();
        }

        @JavascriptInterface
        public void updateApp(String url) {
            runOnUiThread(() -> {
                if (!ourPage(Uri.parse(web.getUrl() == null ? "" : web.getUrl()))) return;
                AppUpdater.start(MainActivity.this, url);
            });
        }

        @JavascriptInterface
        public void installUpdate() {
            runOnUiThread(() -> {
                if (!ourPage(Uri.parse(web.getUrl() == null ? "" : web.getUrl()))) return;
                AppUpdater.install(MainActivity.this);
            });
        }

        @JavascriptInterface
        public String platform() {
            return "android:" + BuildConfig.VERSION_CODE + ":" + BuildConfig.STORE;
        }
    }
}
