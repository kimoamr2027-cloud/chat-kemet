# قلب الكابل: GIF متحرك (شفاف) → WebP متحرك مربع ومقصوص على القلب
import sys
from PIL import Image, ImageSequence
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src)
frames, durs = [], []
for f in ImageSequence.Iterator(im):
    frames.append(f.convert('RGBA')); durs.append(f.info.get('duration', 100))
box = None
for f in frames:
    b = f.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    if b: box = b if not box else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
w, h = box[2] - box[0], box[3] - box[1]; s = max(w, h) + 8
res = []
for f in frames:
    c = Image.new('RGBA', (s, s), (0, 0, 0, 0)); c.paste(f.crop(box), ((s - w) // 2, (s - h) // 2))
    res.append(c.resize((256, 256), Image.LANCZOS))
res[0].save(out, save_all=True, append_images=res[1:], duration=durs, loop=0, quality=88, method=6, lossless=False)
print(len(res), s, box)
