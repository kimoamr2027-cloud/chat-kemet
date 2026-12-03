# أيقونات مركز النشاط: بيقص الخلفية البيضا (rembg) وبيقصّ على حدود الصورة، ويحفظ webp مربع 256
import sys, io
from pathlib import Path
from PIL import Image
from rembg import remove, new_session
S = new_session("isnet-general-use")
src, out = Path("assets/games-src"), Path("public/games")
for f in sorted(src.glob("*.jpg")) + sorted(src.glob("*.png")):
    if f.stem.startswith("a-") or (len(sys.argv) > 1 and f.stem not in sys.argv[1:]): continue
    im = Image.open(f).convert("RGB")
    cut = remove(im, session=S).convert("RGBA")
    # الشفافية الضعيفة (هالة الخلفية) بتتشال
    a = cut.split()[3].point(lambda v: 0 if v < 24 else v)
    cut.putalpha(a)
    box = cut.getbbox(); cut = cut.crop(box)
    w, h = cut.size; side = int(max(w, h) * 1.06)
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0)); sq.paste(cut, ((side - w) // 2, (side - h) // 2), cut)
    sq.resize((256, 256), Image.LANCZOS).save(out / (f.stem + ".webp"), "WEBP", quality=88)
    print(f.stem, (out / (f.stem + ".webp")).stat().st_size)
