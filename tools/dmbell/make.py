"""جرس إشعار الخاص في الغرفة: الـ GIF جاي بخلفية مربعات مرسومة (مش شفافة) → rembg لكل فريم + شيل الحتت الصغيرة → WebP متحرك شفاف
python3 tools/dmbell/make.py tools/dmbell/bell-src.gif public/dm/bell.webp"""
import sys
import numpy as np
from PIL import Image, ImageSequence
from rembg import remove, new_session
from scipy import ndimage
src, out = sys.argv[1], sys.argv[2]
ses = new_session('isnet-general-use')
im = Image.open(src)
frames, durs = [], []
for f in ImageSequence.Iterator(im):
    durs.append(f.info.get('duration', 140))
    a = np.array(remove(f.convert('RGB'), session=ses, post_process_mask=True))
    lab, k = ndimage.label(a[..., 3] > 30)
    if k > 1:
        sizes = np.bincount(lab.ravel())[1:]
        keep = np.isin(lab, np.where(sizes >= sizes.max() * 0.04)[0] + 1)
        a[..., 3][~keep] = 0
    frames.append(Image.fromarray(a))
box = None
for f in frames:
    b = f.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox()
    box = b if not box else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
w, h = box[2] - box[0], box[3] - box[1]; s = max(w, h) + 6
res = []
for f in frames:
    c = Image.new('RGBA', (s, s), (0, 0, 0, 0)); c.paste(f.crop(box), ((s - w) // 2, (s - h) // 2))
    res.append(c.resize((160, 160), Image.LANCZOS))
res[0].save(out, save_all=True, append_images=res[1:], duration=durs, loop=0, quality=86, method=6)
print(len(res), box)
