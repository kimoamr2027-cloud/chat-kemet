"""🛠 إصلاح ستيكرات كيمت (من النسخة الاحتياطية → public/stickers) من غير حذف أي ستيكر
- يشيل بواقي الجيران بس من الستيكرات اللي اتراجعت بالعين (JUNK) — الزينة (قلوب، zzz، !!، كونفيتي) بتفضل
- ينضّف الهالة الفاتحة الباهتة على الحواف
- يليّن القص المستقيم تحت (التماثيل النصفية)
- يوسّط الستيكر بهامش ثابت
python3 tools/stickers/fix.py <backup_dir> <out_dir>
"""
import os, sys, glob
import numpy as np
from PIL import Image
from scipy import ndimage

OUT = 160
MARGIN = .05

# ستيكرات اتشافت بالعين: الحتت الصغيرة على الحرف فيها بواقي جيران (مش زينة)
JUNK = {412, 415, 436, 437, 438, 439, 442, 443, 607}

def fix(img, flat_ok=False, junk=False, strong=False):
    a = np.asarray(img.convert('RGBA')).astype(float)
    al = a[..., 3] / 255; rgb = a[..., :3]
    solid = al > .35
    lab, n = ndimage.label(solid)
    if n == 0: return img, {}
    areas = ndimage.sum(solid, lab, range(1, n + 1)); main = int(np.argmax(areas)) + 1
    mainm = lab == main; S = solid.shape[0]
    dist = ndimage.distance_transform_edt(~mainm)
    ys, xs = np.nonzero(solid); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    removed = 0
    for k in range(1, n + 1):
        if k == main: continue
        m = lab == k; my, mx_ = np.nonzero(m)
        atEdge = my.min() <= y0 + 2 or my.max() >= y1 - 2 or mx_.min() <= x0 + 2 or mx_.max() >= x1 - 2
        small = areas[k - 1] / areas[main - 1] < .04
        farAway = dist[m].min() / S > .03
        if junk and atEdge and small and farAway:
            al[ndimage.binary_dilation(m, iterations=2)] = 0; removed += 1
    # الهالة: بكسلات الحافة الفاتحة الباهتة → شفافة تدريجيًا (لفتين)
    halo = 0
    for _ in range(5 if strong else 2):
        solid = al > .35
        ring = solid & ~ndimage.binary_erosion(solid, iterations=1)
        mx = rgb.max(2); mn = rgb.min(2); sat = (mx - mn) / np.maximum(mx, 1)
        bad = ring & (mx > 205) & (sat < .16)
        if strong:  # بقايا التوهج البيج/الوردي الفاتح على الحرف بس (الجوه مش بيتلمس)
            r_, g_, b_ = rgb[..., 0], rgb[..., 1], rgb[..., 2]
            bad |= ring & (mx > 188) & (sat < .32) & (r_ >= g_) & (g_ >= b_ - 6)
        halo += int(bad.sum())
        al[bad] *= .1
    # تليين القص المستقيم تحت
    solid = al > .35
    ys, xs = np.nonzero(solid); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    soft = False
    if not flat_ok:
        bottom = solid[y1, x0:x1 + 1].mean()
        if bottom > .45:
            h = max(3, int((y1 - y0) * .06))
            for t in range(h):
                al[y1 - t] *= (t + 1) / (h + 1)
            soft = True
    al = ndimage.gaussian_filter(al, .4) * (al > .02)
    out = np.dstack([rgb, np.clip(al * 255, 0, 255)]).astype(np.uint8)
    solid = out[..., 3] > 20
    ys, xs = np.nonzero(solid)
    crop = Image.fromarray(out, 'RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    side = int(max(crop.size) / (1 - 2 * MARGIN))
    sq = Image.new('RGBA', (side, side)); sq.paste(crop, ((side - crop.size[0]) // 2, (side - crop.size[1]) // 2))
    return sq.resize((OUT, OUT), Image.LANCZOS), {'removed': removed, 'halo_px': halo, 'softened': soft}

if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    os.makedirs(dst, exist_ok=True)
    stats = {'removed': 0, 'halo': 0, 'soft': 0}
    for p in sorted(glob.glob(os.path.join(src, '*.webp'))):
        sid = int(os.path.basename(p)[:-5])
        im, st = fix(Image.open(p), flat_ok=500 <= sid < 600, junk=sid in JUNK, strong=400 <= sid < 460)  # الكلام شكله مستطيل أصلًا
        im.save(os.path.join(dst, f'{sid}.webp'), quality=84)
        stats['removed'] += st.get('removed', 0); stats['halo'] += 1 if st.get('halo_px', 0) > 20 else 0; stats['soft'] += 1 if st.get('softened') else 0
    print(stats)
