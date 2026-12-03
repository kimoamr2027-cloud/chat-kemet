# 🦁 أكلات عجلة الأسد 3D (مقصوصة من lion.jpg) — بنفس ترتيب FOOD في اللعبة
# الخلفية بنفسجي، فبنشيل البنفسجي بالألوان وبعدين نشيل خطوط اللوحة الدهب الرفيعة
from pathlib import Path
from PIL import Image
import numpy as np
from scipy import ndimage
out = Path("public/games/art")
im = Image.open("assets/games-src/lion.jpg").convert("RGB")
k = im.width / 1932
B = [("corn", (355, 330, 660, 640)), ("tomato", (835, 180, 1095, 435)), ("carrot", (1275, 325, 1565, 625)), ("eggplant", (1495, 725, 1765, 1055)),
     ("fish", (1265, 1165, 1685, 1455)), ("steak", (750, 1420, 1150, 1780)), ("drumstick", (315, 1120, 660, 1460)), ("honey", (175, 765, 425, 1045))]
for name, b in B:
    if Path(f"assets/games-src/a-f-{name}.jpg").exists(): continue  # ليه صورة جيميناي: tools/foodart2.py
    if name == "eggplant": continue  # ليه سكريبت لوحده: tools/eggplant.py
    c = im.crop(tuple(int(v * k) for v in b))
    hsv = np.array(c.convert("HSV")).astype(int); h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    purple = (h > 175) & (h < 215) & (s > 70)
    m = ~purple
    if name in ("eggplant", "steak"):  # الباذنجان بنفسجي والستيك غامق: بنستعين بقص rembg
        from rembg import remove, new_session
        rm = (np.array(remove(c, session=new_session("isnet-general-use")).convert("RGBA"))[..., 3] > 120)
        m = rm if name == "eggplant" else (m | rm)
    # خطوط اللوحة الدهب رفيعة (~١٢ بكسل): الفتحة دي بتمسحها وبتسيب الأكلة
    m = ndimage.binary_opening(m, structure=np.ones((23, 23)))
    lab, n = ndimage.label(m)
    sz = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    # الجزء الأكبر في نص الصورة (مش حتة من الإطار)
    cy, cx = np.array(m.shape) / 2
    best = max(range(1, n + 1), key=lambda i: sz[i - 1] / (1 + np.hypot(*(np.array(ndimage.center_of_mass(lab == i)) - (cy, cx))) / 60))
    mask = ndimage.binary_fill_holes(lab == best)
    mask = ndimage.binary_dilation(mask, iterations=2)
    alpha = ndimage.gaussian_filter(mask.astype(float), 1.2) * 255
    a = np.dstack([np.array(c), alpha.astype(np.uint8)])
    o = Image.fromarray(a, "RGBA"); o = o.crop(o.getbbox()); o.thumbnail((128, 128), Image.LANCZOS)
    o.save(out / f"f-{name}.webp", "WEBP", quality=88); print(name, o.size)
