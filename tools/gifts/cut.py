"""هدايا Gemini: شيل الخلفية السادة (بيضا أو سودا) بالـ flood fill من الأطراف، وقص الفاضي، وطلّع webp مربع.
python3 tools/gifts/cut.py <صورة> <المخرج.webp> [white|black] [المقاس=320]"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
bg = sys.argv[3] if len(sys.argv) > 3 else 'white'
size = int(sys.argv[4]) if len(sys.argv) > 4 else 320
im = Image.open(src).convert('RGB')
a = np.asarray(im).astype(np.int16)
# المسافة عن لون الخلفية
ref = 255 if bg == 'white' else 0
dist = np.abs(a - ref).max(axis=2)
near = dist < 28
# الخلفية = البكسلات القريبة من لون الخلفية والمتوصلة بأطراف الصورة بس (علشان الأبيض جوه الهدية يفضل)
lab, _ = ndimage.label(near)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bgmask = np.isin(lab, list(edge))
# الفتحات المقفولة (زي جوه لفّة الشريط) لو لونها خلفية صافية تقريباً، بتتشال هي كمان
pure = dist < 8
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
alpha = Image.fromarray(alpha.astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
rgba = im.copy(); rgba.putalpha(alpha)
box = rgba.getbbox()
rgba = rgba.crop(box)
w, h = rgba.size; s = max(w, h)
sq = Image.new('RGBA', (s, s), (0, 0, 0, 0)); sq.paste(rgba, ((s - w) // 2, (s - h) // 2))
sq.resize((size, size), Image.LANCZOS).save(out, 'WEBP', quality=88, method=6)
print(out, box)
