"""أيقونات صفحة الألعاب 3D: تفريغ (rembg) + قص على قد الأيقونة + WebP صغير.
python3 tools/games3d/cut.py name [name...]  (من tools/games3d/src/<name>.png لـ public/games/ui/<name>.webp)"""
import sys
from PIL import Image
from rembg import remove, new_session
S = new_session('isnet-general-use')
for n in sys.argv[1:]:
    im = Image.open(f'tools/games3d/src/{n}.png').convert('RGB')
    out = remove(im, session=S, post_process_mask=True)
    bb = out.getchannel('A').point(lambda a: 255 if a > 20 else 0).getbbox()
    out = out.crop(bb)
    w, h = out.size; s = max(w, h); pad = int(s * 0.04)
    sq = Image.new('RGBA', (s + 2 * pad, s + 2 * pad), (0, 0, 0, 0)); sq.paste(out, ((s - w) // 2 + pad, (s - h) // 2 + pad), out)
    sq.resize((256, 256), Image.LANCZOS).save(f'public/games/ui/{n}.webp', quality=86, method=6)
    print(n, 'ok')
