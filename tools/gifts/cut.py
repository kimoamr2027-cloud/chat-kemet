"""هدايا Gemini: شيل الخلفية السادة (بيضا أو سودا) بالـ flood fill من الأطراف، وقص الفاضي، وطلّع webp مربع.
python3 tools/gifts/cut.py <صورة> <المخرج.webp> [white|black|auto|ai] [المقاس=320] [حد auto=34] [fill = املا الفتحات المقفولة]"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
bg = sys.argv[3] if len(sys.argv) > 3 else 'white'
size = int(sys.argv[4]) if len(sys.argv) > 4 else 320
im = Image.open(src).convert('RGB')
a = np.asarray(im).astype(np.int16)
if bg == 'ai':  # موديل rembg (isnet، مفتوح المصدر ومحلي) للصور اللي الـ flood fill بياكل منها (كوباية فاتحة، زجاج عربية…)
    from rembg import remove, new_session
    m = np.asarray(remove(im, session=new_session(sys.argv[5] if len(sys.argv) > 5 else 'isnet-general-use'), only_mask=True)).astype(np.float32)
    m[m < 40] = 0
    fg = m > 128
    flab, fn = ndimage.label(fg)
    if fn > 1:
        fs = ndimage.sum(fg, flab, range(1, fn + 1))
        m[~ndimage.binary_dilation(np.isin(flab, [i + 1 for i, sz in enumerate(fs) if sz >= fs.max() * 0.03]), iterations=4)] = 0
    rgba = im.copy(); rgba.putalpha(Image.fromarray(m.astype(np.uint8)))
    rgba = rgba.crop(rgba.getbbox()); w, h = rgba.size; s = max(w, h)
    sq = Image.new('RGBA', (s, s), (0, 0, 0, 0)); sq.paste(rgba, ((s - w) // 2, (s - h) // 2))
    sq.resize((size, size), Image.LANCZOS).save(out, 'WEBP', quality=88, method=6)
    print(out, 'ai'); sys.exit()
# المسافة عن لون الخلفية. auto = خلفية رمادي/ملمس (بتتحسب من متوسط الأطراف، والصورة بتتنعم الأول علشان الملمس)
if bg == 'auto':
    sm = np.asarray(im.filter(ImageFilter.MedianFilter(7))).astype(np.int16)
    border = np.concatenate([sm[:8].reshape(-1, 3), sm[-8:].reshape(-1, 3), sm[:, :8].reshape(-1, 3), sm[:, -8:].reshape(-1, 3)])
    ref = np.median(border, axis=0)
    dist = np.abs(sm - ref).max(axis=2)
    near = dist < int(sys.argv[5]) if len(sys.argv) > 5 else dist < 34
else:
    ref = 255 if bg == 'white' else 0
    dist = np.abs(a - ref).max(axis=2)
    near = dist < 28
# الخلفية = البكسلات القريبة من لون الخلفية والمتوصلة بأطراف الصورة بس (علشان الأبيض جوه الهدية يفضل)
lab, _ = ndimage.label(near)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bgmask = np.isin(lab, list(edge))
# الفتحات المقفولة (زي جوه لفّة الشريط) لو لونها خلفية صافية تقريباً، بتتشال هي كمان
pure = dist < 8 if bg != 'auto' else np.zeros_like(near)
plab, pn = ndimage.label(pure)
if pn:
    sizes = ndimage.sum(pure, plab, range(1, pn + 1))
    # بس الفتحات القريبة من بره (جوه حاجة رفيعة زي الشريط)، مش اللمعة البيضا اللي في نص الهدية
    near_out = ndimage.binary_dilation(bgmask, iterations=int(max(a.shape[:2]) * 0.012))
    holes = [i + 1 for i, sz in enumerate(sizes) if sz > 60 and (near_out & (plab == i + 1)).any()]
    bgmask |= np.isin(plab, holes)
# حافة ناعمة: ألفا متدرجة على حسب البعد عن لون الخلفية جنب الحدود
alpha = np.where(bgmask, 0, 255).astype(np.float32)
ring = ndimage.binary_dilation(bgmask, iterations=2) & ~bgmask
alpha[ring] = np.clip((dist[ring] - 10) / 40 * 255, 0, 255)
# شيل النقط الصغيرة المتفرقة (بواقي ملمس الخلفية): نسيب بس الأجزاء اللي حجمها ≥ 3% من أكبر جزء
fg = alpha > 128
flab, fn = ndimage.label(fg)
if fn > 1:
    fs = ndimage.sum(fg, flab, range(1, fn + 1))
    keep = [i + 1 for i, sz in enumerate(fs) if sz >= fs.max() * 0.03]
    alpha[~ndimage.binary_dilation(np.isin(flab, keep), iterations=3)] = 0
if len(sys.argv) > 6 and sys.argv[6] == 'fill':
    alpha[ndimage.binary_fill_holes(alpha > 128)] = 255
if bg == 'auto':  # حافة رمادي بسيطة بتفضل من الظل، بناكل 3 بكسل
    alpha[~ndimage.binary_erosion(alpha > 128, iterations=3)] = 0
alpha = Image.fromarray(alpha.astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
rgba = im.copy(); rgba.putalpha(alpha)
box = rgba.getbbox()
rgba = rgba.crop(box)
w, h = rgba.size; s = max(w, h)
sq = Image.new('RGBA', (s, s), (0, 0, 0, 0)); sq.paste(rgba, ((s - w) // 2, (s - h) // 2))
sq.resize((size, size), Image.LANCZOS).save(out, 'WEBP', quality=88, method=6)
print(out, box)
