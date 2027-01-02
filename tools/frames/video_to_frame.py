"""🎬 تحويل فيديو إطار (من Veo/Gemini أو Blender، خلفية سودا سادة) لأصول إطار متحرك:
   anim-320.webp + anim-128.webp (WebP متحرك شفاف) + static-320/128 + hole (نص قطر الفتحة)
الاستخدام:
  python3 video_to_frame.py input.mp4 out_dir --start 0 --seconds 4 --fps 12 [--rembg]
الخلفية بتتشال بالسطوع (سريع، للخلفية السودا)، أو بـ rembg (أبطأ بس أدق لو فيه أجزاء غامقة).
المتطلبات: ffmpeg، Pillow، numpy، scipy (و rembg اختياري)."""
import argparse, json, os, subprocess, tempfile, glob
import numpy as np
from PIL import Image
from scipy import ndimage

ap = argparse.ArgumentParser()
ap.add_argument('video'); ap.add_argument('out')
ap.add_argument('--start', type=float, default=0); ap.add_argument('--seconds', type=float, default=4)
ap.add_argument('--fps', type=int, default=12); ap.add_argument('--rembg', action='store_true')
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
tmp = tempfile.mkdtemp()
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', str(a.start), '-t', str(a.seconds), '-i', a.video,
                '-vf', f'fps={a.fps}', f'{tmp}/f%04d.png'], check=True)
files = sorted(glob.glob(f'{tmp}/f*.png'))
sess = None
if a.rembg:
    from rembg import remove, new_session
    sess = new_session('isnet-general-use')
frames = []
for f in files:
    im = Image.open(f).convert('RGB'); px = np.asarray(im).astype(float)
    if sess:
        m = np.asarray(remove(im, session=sess, only_mask=True)).astype(float) / 255
    else:
        # لون الخلفية من أطراف الصورة، وأي حاجة بعيدة عنه = الإطار
        edge = np.concatenate([px[:6].reshape(-1, 3), px[-6:].reshape(-1, 3), px[:, :6].reshape(-1, 3), px[:, -6:].reshape(-1, 3)])
        bg = np.median(edge, axis=0)
        m = np.clip((np.abs(px - bg).max(axis=2) - 18) / 40, 0, 1)
    frames.append(np.dstack([px, m * 255]).astype(np.uint8))
# مكان الفتحة: أكبر دايرة فاضية في النص (من متوسط الشفافية في كل الفريمات)
avg = np.mean([fr[..., 3] for fr in frames], axis=0) / 255
h, w = avg.shape
empty = avg < 0.15
lab, _ = ndimage.label(empty)
c = lab[h // 2, w // 2]
dist = ndimage.distance_transform_edt(lab == c) if c else ndimage.distance_transform_edt(empty)
cy, cx = np.unravel_index(np.argmax(dist), dist.shape); r = float(dist[cy, cx])
# مربع مركزه الفتحة وواخد الإطار كله
ys, xs = np.nonzero(avg > 0.05)
half = int(max(cx - xs.min(), xs.max() - cx, cy - ys.min(), ys.max() - cy)) + 4
def crop(fr):
    out = Image.new('RGBA', (2 * half, 2 * half))
    out.paste(Image.fromarray(fr, 'RGBA'), (half - cx, half - cy))
    return out
sq = [crop(fr) for fr in frames]
ms = int(1000 / a.fps)
for size in (320, 128):
    seq = [s.resize((size, size), Image.LANCZOS) for s in sq]
    seq[0].save(f'{a.out}/anim-{size}.webp', save_all=True, append_images=seq[1:], duration=ms, loop=0, quality=65 if size > 200 else 70, method=4)
    seq[0].save(f'{a.out}/static-{size}.webp', quality=85)
info = {'hole': round(r / (2 * half), 4), 'frames': len(sq), 'fps': a.fps}
json.dump(info, open(f'{a.out}/info.json', 'w'))
print(info)
