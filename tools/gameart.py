# صور جوه ألعاب مركز النشاط (مقصوصة من صور جيميناي في assets/games-src)
from pathlib import Path
from PIL import Image
from rembg import remove, new_session
S = new_session("isnet-general-use")
src, out = Path("assets/games-src"), Path("public/games/art")
def cut(name):
    im = Image.open(src / (name + ".jpg")).convert("RGB")
    c = remove(im, session=S).convert("RGBA")
    c.putalpha(c.split()[3].point(lambda v: 0 if v < 24 else v))
    return c
def biggest(im):
    # بيسيب أكبر جزء متصل بس (يشيل بواقي الشبكة والنبات)
    import numpy as np
    from scipy import ndimage
    a = np.array(im); lab, n = ndimage.label(a[..., 3] > 40)
    if n > 1:
        sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)); keep = 1 + int(np.argmax(sizes))
        a[..., 3] = np.where(lab == keep, a[..., 3], 0)
    return Image.fromarray(a)
def save(im, name, size):
    im = im.crop(im.getbbox()) if im.mode == "RGBA" else im
    im.thumbnail((size, size), Image.LANCZOS)
    im.save(out / (name + ".webp"), "WEBP", quality=88); print(name, im.size)
S2 = 2000 / 1932  # إحداثيات الصورة المعروضة → الأصلية
box = lambda x0, y0, x1, y1: tuple(int(v * S2) for v in (x0, y0, x1, y1))
save(cut("lion"), "lion-board", 760)
h = cut("horus"); save(h.crop(box(40, 300, 1060, 1720)), "horus-card", 420); save(h.crop(box(990, 320, 1920, 1680)), "anubis-card", 420)
save(cut("chariot"), "chariot", 360)
f = cut("fish"); save(biggest(f.crop(box(435, 690, 1425, 1335))), "fish", 240)
sl = Image.open(src / "slots.jpg").convert("RGB")
for n, (cx, cy) in {"s-scarab": (745, 990), "s-ankh": (905, 965), "s-eye": (1120, 950)}.items():
    c = remove(sl.crop(box(cx - 92, cy - 80, cx + 92, cy + 80)), session=S).convert("RGBA")
    save(biggest(c), n, 200)
sc = cut("slots"); save(sc.crop(box(780, 60, 960, 420)), "s-pharaoh", 200)
save(sc, "slots-machine", 560)
# رموز السلوت الباقية + التمساح
for n, out_name, size in [("a-pyramid", "s-pyramid", 200), ("a-cat", "s-cat", 200), ("a-vase", "s-vase", 200), ("a-croc", "croc", 260)]:
    save(biggest(cut(n)), out_name, size)
