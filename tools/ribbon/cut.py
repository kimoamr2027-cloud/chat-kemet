"""شريط الهدايا 3D: تفريغ الخلفية البيضا (rembg) + قص على قد الشريط + WebP.
python3 tools/ribbon/cut.py  (من tools/ribbon/src لـ public/gifts/ribbon-*.webp)"""
from PIL import Image
from rembg import remove, new_session
S = new_session('isnet-general-use')
for n in ('ribbon-sm', 'ribbon-big'):
    im = Image.open(f'tools/ribbon/src/{n}.png').convert('RGB')
    out = remove(im, session=S, post_process_mask=True)
    bb = out.getchannel('A').point(lambda a: 255 if a > 30 else 0).getbbox()
    out = out.crop(bb)
    w, h = out.size
    W = 960
    out = out.resize((W, round(h * W / w)), Image.LANCZOS)
    out.save(f'public/gifts/{n}.webp', quality=88, method=6)
    print(n, out.size, 'ratio', round(out.size[0] / out.size[1], 3))
