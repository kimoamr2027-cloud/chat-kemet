"""🎬 طبقات التحريك: لكل إيموشن عنده rig — جزء متحرك = صورة لوحدها، والطبقة الأساسية من غيره
والمكان اللي الجزء سابه جوه الجسم بيتملي بألوان اللي حواليه (OpenCV inpaint) علشان لما يتحرك مايبانش خرم
python3 tools/stickers/rigs.py → public/stickers/rig/<sid>-base.webp , <sid>-p<i>.webp
"""
import json, os
import numpy as np, cv2
from PIL import Image
from scipy import ndimage
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RIGS = json.load(open(os.path.join(os.path.dirname(__file__), 'rigparts.json')))
OUT = os.path.join(ROOT, 'public/stickers/rig'); os.makedirs(OUT, exist_ok=True)
S = 256
total = 0
for sid, parts in RIGS.items():
    if not parts: continue
    im = np.asarray(Image.open(os.path.join(ROOT, f'public/stickers/{sid}.webp')).convert('RGBA').resize((S, S), Image.LANCZOS)).astype(np.float32)
    rgb, al = im[..., :3], im[..., 3] / 255
    taken = np.zeros((S, S), bool)
    for i, p in enumerate(parts):
        x, y, w, h = [int(round(v / 100 * S)) for v in p['r']]
        reg = np.zeros((S, S), bool); reg[y:y + h, x:x + w] = True
        reg &= ~taken; taken |= reg
        # حافة ناعمة للجزء
        feather = ndimage.gaussian_filter(reg.astype(np.float32), 1.2)
        pa = al * feather
        Image.fromarray(np.dstack([rgb, pa * 255]).clip(0, 255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, f'{sid}-p{i}.webp'), quality=88)
    # الأساس: نفس الشكل بالظبط، بس مكان الأجزاء متملي بألوان اللي حواليه (inpaint) — مفيش خرم ولا نسخة تانية
    solid = al > .4
    rest = solid & ~taken
    hole = ndimage.binary_dilation(taken & solid, iterations=2) & (al > .02)
    idx = ndimage.distance_transform_edt(~rest, return_distances=False, return_indices=True)
    src = rgb[idx[0], idx[1]].clip(0, 255).astype(np.uint8)
    inp = cv2.inpaint(cv2.cvtColor(src, cv2.COLOR_RGB2BGR), (hole * 255).astype(np.uint8), 9, cv2.INPAINT_TELEA)
    inp = cv2.cvtColor(inp, cv2.COLOR_BGR2RGB).astype(np.float32)
    base_rgb = np.where(hole[..., None], inp, rgb)
    # الشكل في مكان الجزء: مصغّر شوية (علشان لما الجزء يتحرك الحافة تبان ناعمة جوه الجسم)
    shrink = ndimage.binary_erosion(solid, iterations=4)
    base_a = np.where(taken, np.where(shrink, al, al * .0), al)
    base_a = np.maximum(base_a, al * (1 - ndimage.gaussian_filter(taken.astype(np.float32), 2.5)))
    Image.fromarray(np.dstack([base_rgb, base_a * 255]).clip(0, 255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, f'{sid}-base.webp'), quality=88)
    total += 1
print('rigs', total, 'files', len(os.listdir(OUT)), sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024, 'KB')
