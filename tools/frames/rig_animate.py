"""🎞 تحريك إطار بطريقة القصّ (cut-out rig): بنقص أجزاء من الإطار (جناح، راس، لهب)
ونحرّك كل جزء حوالين مفصله، ونطلع WebP متحرك بخلفية شفافة + صورة ثابتة.
الاستخدام: python3 rig_animate.py rig.json   (الإعدادات في ملف JSON جنب الإطار)
ده أداة نموذج أولي؛ الأصول النهائية الأحسن تيجي من فيديو (video_to_frame.py)."""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

def poly_mask(size, pts, feather):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255)
    return m.filter(ImageFilter.GaussianBlur(feather)) if feather else m

def main(cfg_path):
    cfg = json.load(open(cfg_path))
    src = Image.open(cfg['src']).convert('RGBA')
    S = src.size
    cx, cy, rin, rout = cfg['ring']  # الحلقة نفسها ثابتة (مابتتحركش مع الأجزاء)
    yy, xx = np.mgrid[0:S[1], 0:S[0]]
    ring = np.clip(1 - np.abs(np.hypot(xx - cx, yy - cy) - (rin + rout) / 2) / ((rout - rin) / 2), 0, 1) ** 0.5
    parts = []
    base_a = np.asarray(src).astype(float)
    keep = np.ones(S[::-1])
    for p in cfg['parts']:
        m = np.asarray(poly_mask(S, p['poly'], p.get('feather', 3))).astype(float) / 255
        m = m * (1 - ring)  # الجزء مايخدش الحلقة
        layer = base_a.copy(); layer[..., 3] *= m
        parts.append((p, Image.fromarray(layer.astype(np.uint8), 'RGBA')))
        keep *= (1 - m * p.get('cut', 0.0))
    # الجزء الأصلي بيفضل تحت (أغمق شوية) علشان مايبقاش فيه فراغ لما الجزء يتحرك
    base = base_a.copy(); base[..., 3] *= keep
    dim = 1 - (1 - keep) * 0.0
    base[..., :3] *= (0.62 + 0.38 * keep)[..., None]
    base = Image.fromarray(base.astype(np.uint8), 'RGBA')
    n = cfg.get('frames', 36); out = []
    for f in range(n):
        t = f / n
        fr = Image.new('RGBA', S)
        under = [x for x in parts if x[0].get('z', 'over') == 'under']
        over = [x for x in parts if x[0].get('z', 'over') != 'under']
        for p, img in under:
            fr.alpha_composite(move(img, p, t))
        fr.alpha_composite(base)
        for p, img in over:
            fr.alpha_composite(move(img, p, t))
        out.append(fr.resize((cfg['size'], cfg['size']), Image.LANCZOS))
    ms = int(cfg.get('seconds', 3) * 1000 / n)
    out[0].save(cfg['out_anim'], save_all=True, append_images=out[1:], duration=ms, loop=0, quality=cfg.get('quality', 72), method=4)
    src.resize((cfg['size'], cfg['size']), Image.LANCZOS).save(cfg['out_static'], quality=85, method=6)
    print('frames', n, 'ms', ms)

def move(img, p, t):
    kind = p['move']
    ph = 2 * math.pi * (t * p.get('speed', 1) + p.get('phase', 0))
    if kind == 'rotate':  # رفرفة / هزّة حوالين المفصل
        a = p['amp'] * math.sin(ph)
        return img.rotate(a, resample=Image.BICUBIC, center=tuple(p['pivot']))
    if kind == 'flap':  # جناح: لفّ + ضغط بسيط ناحية المفصل
        a = p['amp'] * math.sin(ph)
        px, py = p['pivot']; sc = 1 + p.get('squash', 0.04) * math.sin(ph)
        w, h = img.size
        im2 = img.transform(img.size, Image.AFFINE, (1 / sc, 0, px - px / sc, 0, 1, 0), resample=Image.BICUBIC)
        return im2.rotate(a, resample=Image.BICUBIC, center=(px, py))
    if kind == 'wave':  # لهب / ريش: موجة بتمشي على الأجزاء
        a = np.asarray(img).copy(); h, w = a.shape[:2]
        out = np.zeros_like(a)
        for y in range(h):
            dx = int(p['amp'] * math.sin(ph + y * p.get('freq', 0.08)))
            out[y] = np.roll(a[y], dx, axis=0)
        return Image.fromarray(out, 'RGBA')
    return img

if __name__ == '__main__':
    main(sys.argv[1])
