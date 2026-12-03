# ✊✋✌️ إيدين حجر ورقة مقص 3D (مقصوصة من صورة mora.jpg)
from pathlib import Path
from PIL import Image
from rembg import remove, new_session
import numpy as np
from scipy import ndimage
S = new_session("isnet-general-use")
out = Path("public/games/art")
im = Image.open("assets/games-src/mora.jpg").convert("RGB")
k = im.width / 1932
def biggest(a):
    lab, n = ndimage.label(a[..., 3] > 40)
    if n > 1:
        sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)); keep = 1 + int(np.argmax(sizes))
        a[..., 3] = np.where(lab == keep, a[..., 3], 0)
    return a
for name, b in {"h-paper": (620, 0, 1575, 990), "h-rock": (25, 975, 800, 1600), "h-scissors": (1005, 935, 1910, 1660)}.items():
    c = remove(im.crop(tuple(int(v * k) for v in b)), session=S).convert("RGBA")
    a = np.array(c); a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])
    c = Image.fromarray(biggest(a)); c = c.crop(c.getbbox()); c.thumbnail((220, 220), Image.LANCZOS)
    c.save(out / (name + ".webp"), "WEBP", quality=88); print(name, c.size)
