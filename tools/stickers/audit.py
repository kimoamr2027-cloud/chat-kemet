"""🗿 فحص ستيكرات كيمت: حتت غريبة، هالة فاتحة، قص مستقيم، صغر/ضعف، وتكرار
python3 tools/stickers/audit.py [folder]  → tools/stickers/audit.json
"""
import json, os, sys, glob
import numpy as np
from PIL import Image
from scipy import ndimage

def dhash(img, n=12):
    g = img.convert('L').resize((n + 1, n), Image.LANCZOS)
    a = np.asarray(g).astype(int)
    return (a[:, 1:] > a[:, :-1]).flatten()

def analyse(path):
    im = Image.open(path).convert('RGBA'); a = np.asarray(im).astype(float)
    al = a[..., 3] / 255; rgb = a[..., :3]
    solid = al > .5
    lab, n = ndimage.label(solid)
    if n == 0: return {'empty': True}
    areas = ndimage.sum(solid, lab, range(1, n + 1)); main = int(np.argmax(areas)) + 1
    mainm = lab == main; S = solid.shape[0]
    dist = ndimage.distance_transform_edt(~mainm)
    frag = []
    for k in range(1, n + 1):
        if k == main: continue
        m = lab == k
        frag.append({'area': float(areas[k - 1] / areas[main - 1]), 'dist': float(dist[m].min() / S)})
    far = [f for f in frag if f['dist'] > .06 and f['area'] < .05]
    # هالة: حلقة الحافة فاتحة وباهتة
    ring = solid & ~ndimage.binary_erosion(solid, iterations=2)
    mx = rgb.max(2); mn = rgb.min(2); sat = (mx - mn) / np.maximum(mx, 1)
    halo = float(((mx > 205) & (sat < .16) & ring).sum() / max(1, ring.sum()))
    # قص مستقيم: صف/عمود طرفي في الـ bbox مليان على طوله
    ys, xs = np.nonzero(solid); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    def run(v):
        best = cur = 0
        for b in v:
            cur = cur + 1 if b else 0; best = max(best, cur)
        return best
    sides = [run(solid[y0]), run(solid[y1]), run(solid[:, x0]), run(solid[:, x1])]
    lens = [x1 - x0 + 1, x1 - x0 + 1, y1 - y0 + 1, y1 - y0 + 1]
    cut = float(max(s / l for s, l in zip(sides, lens)))
    fill = float(solid.mean())
    g = np.asarray(im.convert('L')).astype(float)
    sharp = float(ndimage.laplace(g)[ndimage.binary_erosion(solid, iterations=3)].var()) if solid.sum() > 500 else 0
    return {'frags': len(frag), 'far': len(far), 'halo': round(halo, 3), 'cut': round(cut, 2), 'fill': round(fill, 3), 'sharp': round(sharp, 1)}

def main(folder):
    files = sorted(glob.glob(os.path.join(folder, '*.webp')), key=lambda p: int(os.path.basename(p)[:-5]))
    rep, hashes = {}, {}
    for p in files:
        sid = int(os.path.basename(p)[:-5])
        r = analyse(p); flags = []
        if r.get('far'): flags.append('حتت غريبة')
        if r.get('halo', 0) > .22: flags.append('هالة فاتحة')
        if r.get('cut', 0) > .45: flags.append('قص مستقيم')
        if r.get('fill', 1) < .18: flags.append('صغير')
        if r.get('sharp', 999) < 60: flags.append('باهت/مش حاد')
        r['flags'] = flags; rep[sid] = r
        bg = Image.new('RGBA', (160, 160), (128, 128, 128, 255)); im = Image.open(p).convert('RGBA').resize((160, 160)); bg.alpha_composite(im)
        hashes[sid] = dhash(bg)
    ids = list(hashes); dups = []
    for i, a in enumerate(ids):
        for b in ids[i + 1:]:
            d = int((hashes[a] != hashes[b]).sum())
            if d <= 18: dups.append([a, b, d])
    out = {'stickers': rep, 'similar': sorted(dups, key=lambda x: x[2])}
    json.dump(out, open(os.path.join(os.path.dirname(__file__), 'audit.json'), 'w'), ensure_ascii=False, indent=1)
    fl = {k: v['flags'] for k, v in rep.items() if v['flags']}
    print('stickers', len(rep), 'flagged', len(fl), 'similar pairs', len(dups))
    from collections import Counter
    print(Counter(f for v in fl.values() for f in v))
    return out

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'public/stickers')
