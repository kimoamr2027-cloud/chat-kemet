# 🦁 أكلات عجلة الأسد من صور جيميناي بخلفية بيضا (assets/games-src/a-f-*.jpg)
# اللي لسه مالوش صورة بيفضل من tools/foodart.py
from pathlib import Path
from PIL import Image
from rembg import remove, new_session
import numpy as np
from scipy import ndimage
S = new_session("isnet-general-use")
for p in sorted(Path("assets/games-src").glob("a-f-*.jpg")):
    name = p.stem[4:]
    c = remove(Image.open(p).convert("RGB"), session=S).convert("RGBA")
    a = np.array(c); a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])
    lab, n = ndimage.label(a[..., 3] > 40)
    if n > 1:
        sz = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)); keep = [i + 1 for i, v in enumerate(sz) if v > 0.05 * sz.max()]
        a[..., 3] = np.where(np.isin(lab, keep), a[..., 3], 0)
    o = Image.fromarray(a); o = o.crop(o.getbbox()); o.thumbnail((128, 128), Image.LANCZOS)
    o.save(f"public/games/art/f-{name}.webp", "WEBP", quality=88); print(name, o.size)
