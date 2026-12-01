"""📒 سجل ستيكرات كيمت: id + الباقة + التصنيفات + بصمة شكل (للمتشابهات) → src/stickerRegistry.json
python3 tools/stickers/registry.py
المتشابهات: مقارنة بصرية (بصمة dHash للشكل + صورة مصغّرة ملونة 8×8) — مش بالاسم
"""
import json, os, glob, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from categories import SEQ, PACK_DEFAULT, EXTRA, RETIRED

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DIR = os.path.join(ROOT, 'public/stickers')
PACKS = {100: ('فراعنة', '🗿'), 200: ('وشوش', '😄'), 300: ('حكايات', '🐊'), 400: ('كيمت', '🐪'), 600: ('رموز', '👍'), 700: ('حب', '💞'), 800: ('كلام', '💬')}

def flat(im):
    bg = Image.new('RGBA', im.size, (128, 128, 128, 255)); bg.alpha_composite(im.convert('RGBA')); return bg.convert('RGB')

ids = sorted(int(os.path.basename(p)[:-5]) for p in glob.glob(os.path.join(DIR, '*.webp')))
audit = json.load(open(os.path.join(os.path.dirname(__file__), 'audit.json')))['stickers']
items, feats = [], {}
for i in ids:
    base = i // 100 * 100
    seq = SEQ.get(base, [])
    c = seq[i - base] if i - base < len(seq) else None
    cats = [x for x in ([c] if c else [PACK_DEFAULT[base]]) + EXTRA.get(i, [])]
    if base == 700: cats = ['love', 'romance'] + [x for x in EXTRA.get(i, [])]
    cats = list(dict.fromkeys(cats))
    im = flat(Image.open(os.path.join(DIR, f'{i}.webp')))
    g = np.asarray(im.convert('L').resize((13, 12), Image.LANCZOS)).astype(int)
    dh = (g[:, 1:] > g[:, :-1]).flatten()
    col = np.asarray(im.resize((8, 8), Image.LANCZOS)).astype(float).flatten() / 255
    feats[i] = (dh, col)
    flags = audit.get(str(i), {}).get('flags', [])
    items.append({'id': i, 'p': base, 'c': cats, 'h': ''.join('%x' % int(''.join('1' if b else '0' for b in dh[k:k + 4]).ljust(4, '0'), 2) for k in range(0, len(dh), 4)), **({'w': 1} if flags else {}), **({'x': 1} if i in RETIRED else {})})
# المتشابهات: ترتيب بمسافة مركّبة
pairs = []
live = [x for x in ids if x not in RETIRED]
for a in range(len(live)):
    for b in range(a + 1, len(live)):
        i, j = live[a], live[b]
        dh = int((feats[i][0] != feats[j][0]).sum()) / 144
        dc = float(np.sqrt(((feats[i][1] - feats[j][1]) ** 2).mean()))
        score = dh * .6 + dc * 1.6
        pairs.append((round(score, 3), i, j))
pairs.sort()
similar = [[i, j, s] for s, i, j in pairs[:80]]
out = {'packs': [{'p': k, 'name': v[0], 'icon': v[1]} for k, v in PACKS.items()], 'items': items, 'similar': similar}
json.dump(out, open(os.path.join(ROOT, 'src/stickerRegistry.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
print(len(items), 'stickers'); print(Counter(c for it in items for c in it['c'])); print('top similar', similar[:12])
