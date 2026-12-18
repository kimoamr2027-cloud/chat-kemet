"""علم 3D بيرفرف على عمود دهب (webp متحرك) من صورة علم مسطحة.
python3 tools/gifts/flag3d.py <علم.png> <المخرج.webp> [المقاس=320] [عدد الفريمات=16]
الأعلام نفسها من flag-icons (MIT) — تصميم العلم الرسمي، علشان الكتابة والتفاصيل تبقى مظبوطة."""
import sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 320
frames = int(sys.argv[4]) if len(sys.argv) > 4 else 16
S = 800  # بنرسم كبير وبعدين نصغّر
FW, FH = 540, 405
flag = np.asarray(Image.open(src).convert('RGB').resize((FW, FH), Image.LANCZOS)).astype(np.float32) / 255
PX, PY = 170, 150  # مكان طرف العلم عند العمود

def pole():
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    x0, w = PX - 20, 20
    for i in range(w):  # دهب بتدرج علشان يبان مدوّر
        t = i / (w - 1); k = 0.55 + 0.45 * math.sin(math.pi * (0.15 + 0.85 * t))
        d.line([(x0 + i, 120), (x0 + i, 640)], fill=(int(255 * k), int(200 * k), int(80 * k), 255))
    cx, cy, r = x0 + w / 2, 104, 26  # الكورة اللي فوق
    for rr in range(r, 0, -1):
        k = 0.6 + 0.4 * (1 - rr / r)
        d.ellipse([cx - rr - (r - rr) * 0.3, cy - rr - (r - rr) * 0.3, cx + rr - (r - rr) * 0.3, cy + rr - (r - rr) * 0.3], fill=(int(255 * k), int(210 * k), int(90 * k), 255))
    d.ellipse([cx - 28, 630, cx + 28, 654], fill=(150, 105, 35, 255))
    return im

P = pole()
yy, xx = np.mgrid[0:FH + 120, 0:FW + 10].astype(np.float32)
imgs = []
for f in range(frames):
    ph = 2 * math.pi * f / frames
    amp = (xx / FW) ** 1.1 * 26 + 2          # الموجة بتكبر كل ما نبعد عن العمود
    wave = np.sin(xx / FW * 2.3 * math.pi - ph)
    sx = xx * (1 + 0.02 * np.cos(xx / FW * 2.3 * math.pi - ph))
    sy = yy - 50 - amp * wave
    ok = (sx >= 0) & (sx <= FW - 1) & (sy >= 0) & (sy <= FH - 1)
    rgb = np.stack([ndimage.map_coordinates(flag[..., c], [sy, sx], order=1, mode='nearest') for c in range(3)], -1)
    shade = 1 + 0.28 * np.cos(xx / FW * 2.3 * math.pi - ph) * np.minimum(1, xx / 80)  # إضاءة القماش
    hi = np.clip(np.cos(xx / FW * 2.3 * math.pi - ph - 0.6), 0, 1) ** 6 * 0.18       # لمعة الحرير
    rgb = np.clip(rgb * shade[..., None] + hi[..., None], 0, 1)
    a = ok.astype(np.float32)
    a = ndimage.gaussian_filter(a, 0.7)
    cloth = Image.fromarray((np.dstack([rgb, a]) * 255).astype(np.uint8), 'RGBA')
    fr = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sh = Image.new('RGBA', cloth.size, (0, 0, 0, 0)); sh.putalpha(cloth.getchannel('A').point(lambda v: v * 0.35))
    fr.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)), (PX + 6, PY - 50 + 14))
    fr.alpha_composite(cloth, (PX, PY - 50))
    fr.alpha_composite(P)
    box = (60, 60, 740, 800 - 0)
    fr = fr.crop((50, 40, 50 + 720, 40 + 760)).resize((size * 720 // 760, size), Image.LANCZOS)
    sq = Image.new('RGBA', (size, size), (0, 0, 0, 0)); sq.alpha_composite(fr, ((size - fr.size[0]) // 2, 0))
    imgs.append(sq)
imgs[0].save(out, 'WEBP', save_all=True, append_images=imgs[1:], duration=70, loop=0, quality=86, method=6)
print(out)
