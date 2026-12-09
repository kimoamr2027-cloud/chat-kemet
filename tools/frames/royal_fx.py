"""👑 KEMET Royal FX — من صورة إطار ثابتة (خلفية فاتحة) لإطار متحرك جاهز لـ«أساطير كيمت».

الخطوات (كلها مجانية ومحلية، من غير أي API):
  1. تفريغ الخلفية اللي برّه + الدايرة اللي في النص (flood من الحواف ومن المركز) وتنضيف الهالة البيضا من الحواف.
  2. حساب فتحة الصورة (المركز ونص القطر) وتوسيط الإطار بحيث الفتحة تبقى في نص الصورة بالظبط.
  3. «طبخ» المؤثرات جوه WebP متحرك شفاف (مفيش أي تكلفة على الموبايل وقت التشغيل):
     لمعة دهب بتعدّي على الدهب بس، بريق على الأحجار، نبض إضاءة ملكي، تراب دهب طاير، وهالة بتلف ورا الإطار.
  الفتحة نفسها مابيتحطش فيها أي حاجة، فصورة العضو عمرها ما تتغطى ولا تتشوه.

الاستخدام:
  python3 tools/frames/royal_fx.py <config.json>
الإعدادات (في JSON): src, out_dir, fx {sheen, glints, pulse, dust, halo, ...}, palette, seconds, fps
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi


def cut_background(rgb, thr=28, shadow_sat=52, shadow_reach=0.035):
    """بيرجّع alpha: الخلفية الفاتحة المتصلة بالحواف + الدايرة المتصلة بالمركز = شفاف."""
    a = rgb.astype(float)
    lum = a.mean(-1)
    sat = a.max(-1) - a.min(-1)
    # «بُعد» البكسل عن الأبيض/الرمادي الفاتح: الخلفية فاتحة ومن غير لون
    d = np.maximum(255 - lum, 0) * 0.55 + sat * 1.4
    near = d < thr
    lab, n = ndi.label(near)
    H, W = near.shape
    keep = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    c = lab[H // 2, W // 2]
    keep.add(c)
    keep.discard(0)
    bg = np.isin(lab, list(keep))
    # ظل الصورة الأصلية (رمادي دافي من غير لون): بنمد الخلفية جواه لمسافة محدودة بس
    # (محدودة علشان مانكلش الألماس الأبيض اللي على أطراف الإطار)
    shadow = (sat < shadow_sat) & (lum > 100)
    outer = np.isin(lab, [k for k in keep if k != c])
    for _ in range(int(min(H, W) * shadow_reach)):
        grown = ndi.binary_dilation(outer) & shadow
        if grown.sum() == outer.sum():
            break
        outer = outer | grown
    bg = bg | outer
    # حافة ناعمة: البكسلات اللي جنب الخلفية بتاخد شفافية على قد قربها من الأبيض
    zone = ndi.binary_dilation(bg, iterations=4)
    soft = np.clip((d - thr * 0.35) / (thr * 1.6), 0, 1)
    alpha = np.where(bg, 0.0, np.where(zone, soft, 1.0))
    # شيل الجزر الصغيرة اللي فضلت (غبار الضغط)
    solid = alpha > 0.5
    lab2, n2 = ndi.label(solid)
    if n2:
        sizes = ndi.sum(solid, lab2, range(1, n2 + 1))
        big = np.argmax(sizes) + 1
        alpha = np.where(ndi.binary_dilation(lab2 == big, iterations=3), alpha, 0)
    return alpha, (lab == c)


def decontaminate(rgb, alpha):
    """يشيل الهالة البيضا من الحواف النص-شفافة (unpremultiply على أبيض)."""
    a = np.clip(alpha, 1e-3, 1)[..., None]
    out = (rgb.astype(float) - (1 - a) * 247) / a
    return np.clip(out, 0, 255)


def hole_of(hole_mask):
    ys, xs = np.nonzero(hole_mask)
    cy, cx = ys.mean(), xs.mean()
    r = math.sqrt(hole_mask.sum() / math.pi)
    return cx, cy, r


def gold_weight(rgb):
    a = rgb / 255.0
    mx, mn = a.max(-1), a.min(-1)
    s = (mx - mn) / np.maximum(mx, 1e-3)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # دهب: أحمر وأخضر عاليين والأزرق واطي
    goldish = np.clip((r - b) * 2.2, 0, 1) * np.clip((g - b) * 2.6, 0, 1) * np.clip(1 - np.abs(r - g * 1.18) * 3, 0, 1)
    return np.clip(goldish * np.clip(s * 1.5, 0, 1) * np.clip(mx * 1.4 - 0.25, 0, 1), 0, 1)


def shine_weight(rgb, mode):
    """ماسك اللمعة للإطارات اللي مش دهب: bright = الأجزاء الفاتحة/اللامعة، all = الإطار كله."""
    a = rgb / 255.0
    lum = a.mean(-1)
    if mode == 'all':
        return np.clip(lum * 1.6, 0.35, 1)
    return np.clip((lum - 0.45) * 2.2, 0, 1)


def gem_points(rgb, alpha, n_blue=8, n_white=6, n_green=0, n_pink=0, n_purple=0):
    a = rgb.astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    blue = (b > r + 45) & (b > 120) & (alpha > 0.9)
    white = (a.min(-1) > 215) & (alpha > 0.95)
    green = (g > r + 50) & (g > b + 20) & (g > 150) & (alpha > 0.9)
    pink = (r > 225) & (b > g + 8) & (g < 200) & (alpha > 0.9)
    purple = (b > g + 50) & (r > g + 25) & (b > 140) & (alpha > 0.9)
    pts = []
    for m, k, kind in ((blue, n_blue, 'blue'), (white, n_white, 'white'), (green, n_green, 'blue'), (pink, n_pink, 'white'), (purple, n_purple, 'blue')):
        if not k:
            continue
        lab, n = ndi.label(ndi.binary_opening(m, iterations=1))
        if not n:
            continue
        sizes = ndi.sum(m, lab, range(1, n + 1))
        order = np.argsort(sizes)[::-1]
        chosen = []
        for i in order:
            if len(chosen) >= k or sizes[i] < 12:
                break
            cy, cx = ndi.center_of_mass(m, lab, i + 1)
            if all(math.hypot(cx - x, cy - y) > 60 for x, y, _ in chosen):
                chosen.append((cx, cy, math.sqrt(sizes[i])))
        pts += [(x, y, s, kind) for x, y, s in chosen]
    return pts


def star(size, color):
    """نجمة بريق ٤ أطراف (sprite)."""
    s = size
    yy, xx = np.mgrid[-s:s + 1, -s:s + 1].astype(float)
    rr = np.hypot(xx, yy) + 1e-3
    arms = np.exp(-(np.abs(xx) / (s * 0.055)) ** 2) * np.exp(-(np.abs(yy) / s) ** 1.6) + \
        np.exp(-(np.abs(yy) / (s * 0.055)) ** 2) * np.exp(-(np.abs(xx) / s) ** 1.6)
    diag = (np.exp(-(np.abs(xx - yy) / (s * 0.05)) ** 2) + np.exp(-(np.abs(xx + yy) / (s * 0.05)) ** 2)) * np.exp(-(rr / (s * 0.45)) ** 2) * 0.5
    core = np.exp(-(rr / (s * 0.14)) ** 2)
    v = np.clip(arms + diag + core, 0, 1)
    out = np.zeros(v.shape + (4,))
    out[..., :3] = np.array(color, float)
    out[..., 3] = v
    return out


def add_sprite(canvas, spr, x, y, k):
    h, w = spr.shape[:2]
    x0, y0 = int(round(x - w / 2)), int(round(y - h / 2))
    H, W = canvas.shape[:2]
    xa, ya, xb, yb = max(x0, 0), max(y0, 0), min(x0 + w, W), min(y0 + h, H)
    if xa >= xb or ya >= yb:
        return
    s = spr[ya - y0:yb - y0, xa - x0:xb - x0]
    a = s[..., 3:4] * k
    canvas[ya:yb, xa:xb, :3] += s[..., :3] * a
    canvas[ya:yb, xa:xb, 3:4] = np.maximum(canvas[ya:yb, xa:xb, 3:4], a)


def outside_hole_of(S, half, hole_r):
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    return np.clip((np.hypot(xx - half, yy - half) - hole_r * 1.01) / 3, 0, 1)


def build(cfg):
    src = Image.open(cfg['src']).convert('RGB')
    rgb0 = np.asarray(src)
    alpha, hole_mask = cut_background(rgb0, cfg.get('thr', 28), cfg.get('shadow_sat', 52), cfg.get('shadow_reach', 0.035))
    rgb = decontaminate(rgb0, alpha)
    cx, cy, r = hole_of(hole_mask)
    # توسيط: الفتحة في النص بالظبط، ومساحة زيادة للهالة والتراب
    H, W = alpha.shape
    ys, xs = np.nonzero(alpha > 0.05)
    ext = max(cx - xs.min(), xs.max() - cx, cy - ys.min(), ys.max() - cy)
    half = int(ext * (1 + cfg.get('pad', 0.06)))
    S = 2 * half
    full = np.zeros((S, S, 4))
    ox, oy = int(round(half - cx)), int(round(half - cy))
    x0, y0 = max(0, -ox), max(0, -oy)
    x1, y1 = min(W, S - ox), min(H, S - oy)
    full[y0 + oy:y1 + oy, x0 + ox:x1 + ox, :3] = rgb[y0:y1, x0:x1]
    full[y0 + oy:y1 + oy, x0 + ox:x1 + ox, 3] = alpha[y0:y1, x0:x1]
    hole_r = r
    hole_ratio = hole_r / S
    base_rgb, base_a = full[..., :3], full[..., 3]
    mode = cfg.get('mask', 'gold')
    gw = (gold_weight(base_rgb) if mode == 'gold' else shine_weight(base_rgb, mode)) * base_a
    gems = gem_points(base_rgb, base_a, cfg.get('blue_gems', 8), cfg.get('white_gems', 6), cfg.get('green_gems', 0), cfg.get('pink_gems', 0), cfg.get('purple_gems', 0))
    # البريق عمره ما يطلع جوه فتحة الصورة
    gems = [g for g in gems if math.hypot(g[0] - half, g[1] - half) > hole_r * 1.08]
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    dx, dy = (xx - half) / half, (yy - half) / half
    rad = np.hypot(dx, dy)
    ang = np.arctan2(dy, dx)
    outside_hole = np.clip((np.hypot(xx - half, yy - half) - hole_r * 1.01) / 3, 0, 1)
    out = cfg['out_dir']
    os.makedirs(out, exist_ok=True)
    still_np = np.concatenate([np.clip(base_rgb, 0, 255), (base_a * outside_hole_of(S, half, hole_r) * 255)[..., None]], -1)
    still_img = Image.fromarray(still_np.astype(np.uint8), 'RGBA')
    if not cfg.get('bake'):
        # 🟢 الوضع الأساسي: المؤثرات بتشتغل لايف في المتصفح (CSS) فوق صورة ثابتة خفيفة
        for px in (320, 128):
            still_img.resize((px, px), Image.LANCZOS).save(f'{out}/static-{px}.webp', quality=88, method=6)
        # ماسك الدهب: اللمعة بتعدّي على الدهب بس (أبيض + شفافية = قد إيه البكسل دهب)
        m = np.clip(gw * cfg.get('mask_gain', 3.2), 0, 1) ** 0.75 * outside_hole_of(S, half, hole_r)
        mask = np.zeros((S, S, 4), np.uint8); mask[..., :3] = 255; mask[..., 3] = (m * 255).astype(np.uint8)
        Image.fromarray(mask, 'RGBA').resize((320, 320), Image.LANCZOS).save(f'{out}/gold-320.webp', quality=80, method=6)
        info = {'hole': round(hole_r / S, 4), 'size': S,
                'gems': [[round(x / S * 100, 1), round(y / S * 100, 1), round(min(9, max(3.5, g * 2.3 / S * 100)), 1), 1 if k == 'blue' else 0] for x, y, g, k in gems]}
        json.dump(info, open(f'{out}/fx.json', 'w'))
        print(json.dumps(info))
        return
    fx = cfg.get('fx', {})
    pal = cfg.get('palette', {})
    sheen_c = np.array(pal.get('sheen', [255, 246, 214]), float)
    glow_c = np.array(pal.get('glow', [255, 196, 80]), float)
    rng = np.random.default_rng(7)
    n_dust = fx.get('dust', 46)
    dust = [(rng.uniform(0, 2 * math.pi), rng.uniform(hole_r * 1.08, half * 0.96), rng.uniform(0, 1), rng.uniform(0.6, 1.4), rng.uniform(1.2, 3.2)) for _ in range(n_dust)]
    fps, secs = cfg.get('fps', 12), cfg.get('seconds', 4)
    n = int(fps * secs)
    spr_cache = {}
    frames = []
    for f in range(n):
        t = f / n
        rgbf = base_rgb.copy()
        af = base_a.copy()
        # 1) نبض ملكي: الدهب بينوّر ويهدى
        if fx.get('pulse', 0.07):
            k = 1 + fx.get('pulse', 0.07) * math.sin(2 * math.pi * t)
            rgbf = rgbf * (1 + (k - 1) * gw[..., None])
        # 2) لمعة دهب: شريط نور مايل بيعدّي على الدهب بس
        if fx.get('sheen', 0.75):
            p = -1.5 + 3.0 * ((t * fx.get('sheen_speed', 1)) % 1)
            u = (dx * 0.8 + dy * 0.6)
            band = np.exp(-((u - p) / fx.get('sheen_width', 0.13)) ** 2)
            k = (band * gw * fx.get('sheen', 0.75))[..., None]
            rgbf = rgbf + (sheen_c - rgbf) * k
        # 3) إضاءة جوه النقوش: موجة نور بتلف حوالين الحلقة
        if fx.get('engrave', 0.35):
            wave = (0.5 + 0.5 * np.cos(ang - 2 * math.pi * t)) ** 6
            ring = np.exp(-((rad * half - hole_r * 1.28) / (hole_r * 0.2)) ** 2)
            k = (wave * ring * gw * fx.get('engrave', 0.35))[..., None]
            rgbf = rgbf + (glow_c - rgbf) * k
        # كله premultiplied: P = لون × شفافية، A = شفافية (علشان الهالة والتراب مايطلعوش رمادي على الخلفيات الفاتحة)
        P = np.zeros((S, S, 3)); A = np.zeros((S, S))
        # 4) هالة نور ورا الإطار (برّه الفتحة بس)
        if fx.get('halo', 0.32):
            rays = (0.55 + 0.45 * np.cos(ang * 10 + 2 * math.pi * t)) ** 2
            fall = np.exp(-((rad - 0.8) / 0.18) ** 2)
            ha = np.clip(rays * fall * fx.get('halo', 0.32) * outside_hole, 0, 1)
            P, A = glow_c * ha[..., None], ha
        # الإطار فوق الهالة
        fa = af
        P = rgbf * fa[..., None] + P * (1 - fa[..., None])
        A = fa + A * (1 - fa)
        # 5) بريق الأحجار + 6) تراب دهب (طبقة إضافة فوق)
        over = np.zeros((S, S, 4))
        for i, (gx, gy, gs, kind) in enumerate(gems):
            ph = (t * fx.get('glint_speed', 1) + i * 0.37) % 1
            k = max(0.0, math.sin(math.pi * min(ph / 0.35, 1))) if ph < 0.35 else 0.0
            if k <= 0:
                continue
            size = int(max(14, gs * 2.3) * fx.get('glint_size', 1))
            key = (size, kind)
            if key not in spr_cache:
                spr_cache[key] = star(size, [200, 225, 255] if kind == 'blue' else [255, 255, 250])
            add_sprite(over, spr_cache[key], gx, gy, k * fx.get('glints', 1))
        # 6) تراب دهب طاير
        for a0, rr, ph, sp, sz in dust:
            life = (t * sp + ph) % 1
            a = a0 + 0.6 * life * (1 if sp > 1 else -1)
            rr2 = rr + half * 0.06 * life
            x, y = half + math.cos(a) * rr2, half + math.sin(a) * rr2 - half * 0.12 * life
            if math.hypot(x - half, y - half) < hole_r * 1.04:
                continue
            k = math.sin(math.pi * life) * 0.9
            key = ('d', int(sz * S / 320))
            if key not in spr_cache:
                s = max(2, key[1])
                g = np.mgrid[-s * 2:s * 2 + 1, -s * 2:s * 2 + 1].astype(float)
                v = np.exp(-(np.hypot(g[0], g[1]) / s) ** 2)
                spr = np.zeros(v.shape + (4,)); spr[..., :3] = [255, 214, 120]; spr[..., 3] = v
                spr_cache[key] = spr
            add_sprite(over, spr_cache[key], x, y, k)
        oa = np.clip(over[..., 3], 0, 1) * outside_hole
        oc = np.clip(over[..., :3] / np.maximum(over[..., 3:4], 1e-3), 0, 255)
        P = P * (1 - oa[..., None]) + oc * oa[..., None] + oc * oa[..., None] * fa[..., None] * 0.35
        A = A + oa * (1 - A)
        # الفتحة: شفافة ١٠٠٪ دايمًا
        A = np.clip(A * outside_hole, 0, 1)
        rgbo = np.clip(P / np.maximum(A, 1e-3)[..., None], 0, 255)
        canvas = np.concatenate([rgbo, (A * 255)[..., None]], -1)
        frames.append(Image.fromarray(canvas.astype(np.uint8), 'RGBA'))
    still = np.concatenate([np.clip(base_rgb, 0, 255), (base_a * outside_hole * 255)[..., None]], -1)
    still = Image.fromarray(still.astype(np.uint8), 'RGBA')
    out = cfg['out_dir']
    os.makedirs(out, exist_ok=True)
    ms = int(1000 / fps)
    # النسخة الصغيرة (الكراسي والقوايم) بنص عدد الفريمات علشان تبقى خفيفة
    for px, q, step in ((320, cfg.get('q320', 62), 1), (128, cfg.get('q128', 60), 2)):
        fr = [im.resize((px, px), Image.LANCZOS) for im in frames[::step]]
        fr[0].save(f'{out}/anim-{px}.webp', save_all=True, append_images=fr[1:], duration=ms * step, loop=0, quality=q, method=6)
        still.resize((px, px), Image.LANCZOS).save(f'{out}/static-{px}.webp', quality=88, method=6)
    still.save(f'{out}/source-clean.png')
    info = {'hole': round(hole_ratio, 4), 'size': S, 'gems': len(gems), 'frames': n, 'fps': fps}
    json.dump(info, open(f'{out}/info.json', 'w'))
    print(json.dumps(info))


if __name__ == '__main__':
    build(json.load(open(sys.argv[1])))
