package com.kemet.chat;

// 🫧 الشريط العائم فوق التطبيقات التانية (وانت في مكالمة أو غرفة وخرجت من التطبيق)
// - شريط أفقي أبيض وذهبي: الصورة + الاسم + الوقت + المايك + الإنهاء
// - اسحبه للحرف يبقى فقاعة دايرية، ودوسة على الفقاعة ترجّع الشريط
// - دوسة على الاسم/الصورة في الشريط ترجّعك للتطبيق
// - بيظهر بس لو العضو وافق على «الظهور فوق التطبيقات»، وبيستخبى أول ما ترجع للتطبيق

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Chronometer;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

final class FloatWindow {
    private static final int GOLD = 0xFFD5A959;
    private static final int GREEN = 0xFF1E7D32;
    private static final int RED = 0xFFE5484D;

    private static FloatWindow cur;

    private final Context ctx;
    private final WindowManager wm;
    private final WindowManager.LayoutParams lp;
    private final FrameLayout root;
    private final SharedPreferences sp;
    private boolean bubble;

    private FloatWindow(Context c) {
        ctx = c.getApplicationContext();
        wm = (WindowManager) ctx.getSystemService(Context.WINDOW_SERVICE);
        sp = ctx.getSharedPreferences("kemet", Context.MODE_PRIVATE);
        bubble = sp.getBoolean("float_bubble", false);
        root = new FrameLayout(ctx);
        @SuppressWarnings("deprecation")
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        lp = new WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.x = sp.getInt("float_x", dp(16));
        lp.y = sp.getInt("float_y", screenH() / 3);
    }

    static boolean allowed(Context c) {
        return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c);
    }

    // التطبيق راح للخلفية وفيه غرفة صوتية شغالة (المكالمات الخاصة مالهاش شريط برّه: بتتقفل من جوه التطبيق أو من الإشعار)
    static void show(Context c) {
        if (!VoiceService.isRunning() || VoiceService.isCall() || !allowed(c)) return;
        try {
            if (cur == null) {
                cur = new FloatWindow(c);
                cur.build();
                cur.wm.addView(cur.root, cur.lp);
            } else {
                cur.build();
            }
        } catch (Exception e) {
            cur = null; // أندرويد رفض (الإذن اتشال مثلاً)
        }
    }

    static void hide() {
        if (cur == null) return;
        try { cur.wm.removeView(cur.root); } catch (Exception ignored) { /* اتشال خلاص */ }
        cur = null;
    }

    // الحالة اتغيرت (المايك، الاسم، الصورة)
    static void refresh() {
        if (cur != null) cur.build();
    }

    // ===== الشكل =====
    private void build() {
        root.removeAllViews();
        root.addView(bubble ? bubbleView() : barView());
        if (bubble) snapToSide(lp.x + dp(33) < screenW() / 2);
        else lp.x = Math.max(dp(8), Math.min(lp.x, screenW() - dp(300)));
        try { wm.updateViewLayout(root, lp); } catch (Exception ignored) { /* لسه ماتضافش */ }
    }

    private View barView() {
        LinearLayout bar = new LinearLayout(ctx);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        bar.setPadding(dp(8), dp(6), dp(8), dp(6));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0xF2FFFFFF);
        bg.setCornerRadius(dp(30));
        bg.setStroke(dp(1.5f), GOLD);
        bar.setBackground(bg);
        bar.setElevation(dp(8));

        LinearLayout who = new LinearLayout(ctx);
        who.setOrientation(LinearLayout.HORIZONTAL);
        who.setGravity(Gravity.CENTER_VERTICAL);
        who.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        who.addView(avatar(dp(42)));
        LinearLayout txt = new LinearLayout(ctx);
        txt.setOrientation(LinearLayout.VERTICAL);
        txt.setPadding(dp(8), 0, dp(8), 0);
        TextView name = new TextView(ctx);
        name.setText(VoiceService.floatName());
        name.setTextColor(0xFF2A2110);
        name.setTypeface(Typeface.DEFAULT_BOLD);
        name.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        name.setMaxLines(1);
        name.setMaxWidth(dp(120));
        name.setEllipsize(android.text.TextUtils.TruncateAt.END);
        txt.addView(name);
        txt.addView(timer(12.5f));
        who.addView(txt);
        drag(who, () -> openApp());
        bar.addView(who);

        if (VoiceService.canTalkNow()) {
            boolean on = VoiceService.micOn();
            bar.addView(round(on ? "🎙" : "🔇", on ? 0xFFF3EFE6 : 0xFFFBE3E3, on ? 0xFF2A2110 : RED, v -> MainActivity.toWeb("mic", null), on ? "اقفل المايك" : "افتح المايك"));
        }
        bar.addView(round("✆", RED, Color.WHITE, v -> {
            MainActivity.toWeb("leave", null);
            VoiceService.stop(ctx);
        }, VoiceService.isCall() ? "إنهاء المكالمة" : "خروج من الغرفة"));
        return bar;
    }

    private View bubbleView() {
        FrameLayout b = new FrameLayout(ctx);
        int s = dp(66);
        b.setPadding(dp(3), dp(3), dp(3), dp(10));
        View av = avatar(s - dp(6));
        GradientDrawable ring = new GradientDrawable();
        ring.setShape(GradientDrawable.OVAL);
        ring.setColor(Color.WHITE);
        ring.setStroke(dp(2.5f), GOLD);
        av.setBackground(ring);
        av.setPadding(dp(3), dp(3), dp(3), dp(3));
        av.setElevation(dp(6));
        b.addView(av, new FrameLayout.LayoutParams(s, s));
        Chronometer t = timer(10.5f);
        t.setPadding(dp(6), 0, dp(6), 0);
        GradientDrawable tb = new GradientDrawable();
        tb.setColor(Color.WHITE);
        tb.setCornerRadius(dp(8));
        tb.setStroke(dp(1), GOLD);
        t.setBackground(tb);
        t.setElevation(dp(7));
        FrameLayout.LayoutParams tl = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        tl.bottomMargin = -dp(8);
        b.addView(t, tl);
        if (VoiceService.canTalkNow() && !VoiceService.micOn()) {
            TextView m = new TextView(ctx);
            m.setText("🔇");
            m.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            m.setGravity(Gravity.CENTER);
            GradientDrawable mb = new GradientDrawable();
            mb.setShape(GradientDrawable.OVAL);
            mb.setColor(RED);
            m.setBackground(mb);
            m.setElevation(dp(8));
            b.addView(m, new FrameLayout.LayoutParams(dp(22), dp(22), Gravity.TOP | Gravity.START));
        }
        b.setContentDescription(VoiceService.floatName() + " — دوس علشان تكبّر الشريط");
        drag(b, () -> { bubble = false; save(); build(); });
        return b;
    }

    private Chronometer timer(float size) {
        Chronometer t = new Chronometer(ctx);
        long since = VoiceService.since();
        t.setBase(SystemClock.elapsedRealtime() - Math.max(0, System.currentTimeMillis() - (since > 0 ? since : System.currentTimeMillis())));
        t.setTextColor(GREEN);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, size);
        t.start();
        return t;
    }

    private ImageView avatar(int size) {
        ImageView iv = new ImageView(ctx);
        iv.setLayoutParams(new LinearLayout.LayoutParams(size, size));
        iv.setImageBitmap(circle(VoiceService.avatar(), VoiceService.floatName(), size));
        return iv;
    }

    private TextView round(String label, int bg, int fg, View.OnClickListener click, String desc) {
        TextView v = new TextView(ctx);
        v.setText(label);
        v.setTextColor(fg);
        v.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        v.setGravity(Gravity.CENTER);
        v.setContentDescription(desc);
        GradientDrawable d = new GradientDrawable();
        d.setShape(GradientDrawable.OVAL);
        d.setColor(bg);
        v.setBackground(d);
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(dp(40), dp(40));
        l.setMarginStart(dp(6));
        v.setLayoutParams(l);
        v.setOnClickListener(x -> {
            x.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            x.animate().scaleX(.88f).scaleY(.88f).setDuration(70).withEndAction(() -> x.animate().scaleX(1f).scaleY(1f).setDuration(90).start()).start();
            click.onClick(x);
        });
        return v;
    }

    // سحب: بيتحرك مع صباعك — لو سبته جنب الحرف يبقى فقاعة، والفقاعة بتلزق في أقرب جنب
    @SuppressLint("ClickableViewAccessibility")
    private void drag(View v, Runnable tap) {
        final float[] s = new float[4];
        final boolean[] moved = new boolean[1];
        v.setOnTouchListener((x, e) -> {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    s[0] = e.getRawX(); s[1] = e.getRawY(); s[2] = lp.x; s[3] = lp.y;
                    moved[0] = false;
                    return true;
                case MotionEvent.ACTION_MOVE:
                    float dx = e.getRawX() - s[0], dy = e.getRawY() - s[1];
                    if (!moved[0] && Math.hypot(dx, dy) < dp(8)) return true;
                    moved[0] = true;
                    lp.x = (int) (s[2] + dx);
                    lp.y = Math.max(dp(40), Math.min(screenH() - dp(120), (int) (s[3] + dy)));
                    try { wm.updateViewLayout(root, lp); } catch (Exception ignored) { /* خلاص */ }
                    return true;
                case MotionEvent.ACTION_UP:
                    if (!moved[0]) { x.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY); tap.run(); return true; }
                    float rx = e.getRawX();
                    boolean edge = rx < dp(44) || rx > screenW() - dp(44);
                    if (!bubble && edge) { bubble = true; x.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS); save(); build(); return true; }
                    if (bubble) snapToSide(rx < screenW() / 2f);
                    save();
                    try { wm.updateViewLayout(root, lp); } catch (Exception ignored) { /* خلاص */ }
                    return true;
                case MotionEvent.ACTION_CANCEL:
                    return true;
                default:
                    return false;
            }
        });
    }

    private void snapToSide(boolean left) {
        lp.x = left ? dp(6) : screenW() - dp(72);
    }

    private void save() {
        sp.edit().putBoolean("float_bubble", bubble).putInt("float_x", lp.x).putInt("float_y", lp.y).apply();
    }

    private void openApp() {
        Intent i = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        try { ctx.startActivity(i); } catch (Exception ignored) { /* أندرويد منع */ }
    }

    // صورة دايرية (أو أول حرف من الاسم على خلفية دهبي فاتح)
    static Bitmap circle(Bitmap src, String name, int size) {
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(out);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        if (src != null) {
            int m = Math.min(src.getWidth(), src.getHeight());
            Bitmap sq = Bitmap.createBitmap(src, (src.getWidth() - m) / 2, (src.getHeight() - m) / 2, m, m);
            Bitmap sc = Bitmap.createScaledBitmap(sq, size, size, true);
            p.setShader(new BitmapShader(sc, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
            cv.drawCircle(size / 2f, size / 2f, size / 2f, p);
        } else {
            p.setColor(0xFFEFE3C8);
            cv.drawCircle(size / 2f, size / 2f, size / 2f, p);
            p.setColor(0xFF8A6A1E);
            p.setTextAlign(Paint.Align.CENTER);
            p.setTypeface(Typeface.DEFAULT_BOLD);
            p.setTextSize(size * .45f);
            String t = name == null || name.trim().isEmpty() ? "؟" : name.trim().substring(0, name.trim().offsetByCodePoints(0, 1));
            Paint.FontMetrics fm = p.getFontMetrics();
            cv.drawText(t, size / 2f, size / 2f - (fm.ascent + fm.descent) / 2, p);
        }
        Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG);
        ring.setStyle(Paint.Style.STROKE);
        ring.setStrokeWidth(size * .05f);
        ring.setColor(GOLD);
        cv.drawCircle(size / 2f, size / 2f, size / 2f - size * .025f, ring);
        return out;
    }

    private int dp(float v) { return (int) (v * ctx.getResources().getDisplayMetrics().density + .5f); }
    private int screenW() { return ctx.getResources().getDisplayMetrics().widthPixels; }
    private int screenH() { return ctx.getResources().getDisplayMetrics().heightPixels; }
}
