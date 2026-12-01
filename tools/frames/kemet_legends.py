"""👑 أساطير كيمت — معالجة فيديوهات الإطارات (دفعة كاملة)
python3 tools/frames/kemet_legends.py status            ← مين جاهز ومين ناقص
python3 tools/frames/kemet_legends.py process [id ...]   ← يعالج اللي فيديوهاته موجودة
الفيديو بيتحط في: assets/frames/kemet-legends/<dir>/source.mp4
(خلفية #00FF00، والكوبرا #FF00FF — أو فيديو بشفافية حقيقية .mov/.webm)
الناتج: master.png, animated.webp (512), animated-256.webp, preview.webp (128), static.png, thumbnail.webp, metadata.json
+ نسخ التطبيق في public/frames/legends/<dir>/ (anim-320/128, static-320/128)"""
import json, os, shutil, subprocess, sys, tempfile, glob
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
JOBS = json.load(open(os.path.join(ROOT, 'tools/frames/legends.jobs.json')))
ASSETS = os.path.join(ROOT, 'assets/frames/kemet-legends')
PUB = os.path.join(ROOT, 'public/frames/legends')
CFG = JOBS['settings']

def key_alpha(px, key):
    """الشفافية من بُعد اللون عن لون الخلفية (في YCbCr علشان الضل والإضاءة)، + شيل انعكاس اللون (spill)."""
    k = np.array(key, float)
    def ycc(a):
        r, g, b = a[..., 0], a[..., 1], a[..., 2]
        return np.stack([0.5 * r - 0.4187 * g - 0.0813 * b, -0.1687 * r - 0.3313 * g + 0.5 * b], -1)
    d = np.linalg.norm(ycc(px) - ycc(k[None, None, :]), axis=-1)
    lo, hi = CFG['key_lo'], CFG['key_hi']
    a = np.clip((d - lo) / (hi - lo), 0, 1)
    out = px.copy()
    if key[1] > key[0] and key[1] > key[2]:      # أخضر: الأخضر مايزيدش عن max(أحمر، أزرق)
        out[..., 1] = np.minimum(out[..., 1], np.maximum(out[..., 0], out[..., 2]) + 6)
    else:                                         # ماجنتا: الأحمر والأزرق مايزيدوش عن الأخضر كتير
        cap = out[..., 1] + 40
        out[..., 0] = np.where(a < 1, np.minimum(out[..., 0], cap), out[..., 0])
        out[..., 2] = np.where(a < 1, np.minimum(out[..., 2], cap), out[..., 2])
    return out, a

def frames_of(src, fps, seconds):
    tmp = tempfile.mkdtemp()
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-t', str(seconds), '-i', src, '-vf', f'fps={fps}', f'{tmp}/f%04d.png'], check=True)
    return sorted(glob.glob(f'{tmp}/f*.png'))

def process(job):
    d = os.path.join(ASSETS, job['dir'])
    src = next((p for p in [os.path.join(d, n) for n in ('source.mov', 'source.webm', 'source.mp4')] if os.path.exists(p)), None)
    if not src:
        return {'id': job['id'], 'ok': False, 'why': 'الفيديو مش موجود (source.mp4)'}
    files = frames_of(src, CFG['fps'], CFG['seconds'])
    if len(files) < 8:
        return {'id': job['id'], 'ok': False, 'why': 'الفيديو قصير أوي'}
    rgb, alpha = [], []
    for f in files:
        im = Image.open(f)
        if im.mode == 'RGBA':  # شفافية حقيقية
            a4 = np.asarray(im).astype(float); px, a = a4[..., :3], a4[..., 3] / 255
        else:
            px, a = key_alpha(np.asarray(im.convert('RGB')).astype(float), job.get('key', CFG['key']))
        rgb.append(px); alpha.append(a)
    A = np.stack(alpha)
    # ثبات الحواف عبر الزمن (من غير رعشة) + نعومة الحافة
    A = (np.roll(A, 1, 0) + 2 * A + np.roll(A, -1, 0)) / 4
    A = np.stack([ndimage.gaussian_filter(a, 0.6) for a in A])
    # الفتحة: الجزء الفاضي الموصول بالنص في كل الفريمات
    empty = A.max(0) < 0.2
    h, w = empty.shape
    lab, _ = ndimage.label(empty)
    c = lab[h // 2, w // 2]
    if not c:
        return {'id': job['id'], 'ok': False, 'why': 'فتحة الصورة مسدودة في النص'}
    dist = ndimage.distance_transform_edt(lab == c)
    cy, cx = np.unravel_index(np.argmax(dist), dist.shape); r = float(dist[cy, cx])
    yy, xx = np.mgrid[0:h, 0:w]
    hole = np.hypot(xx - cx, yy - cy) < r * 0.985
    # تحقق: ثبات مكان الفتحة (كل فريم لوحده قبل ما نفضّيها)، واللوب، والحرف
    # نصف قطر الفراغ حوالين المركز الثابت في كل فريم؛ لو اتغير كتير يبقى الكاميرا بتتحرك أو حاجة بتدخل الفتحة
    rr = []
    for a in A[:: max(1, len(A) // 12)]:
        dl = ndimage.distance_transform_edt(a < 0.2)
        rr.append(float(dl[cy, cx]))
    A[:, hole] = 0  # الفتحة فاضية تمامًا
    drift = float(max(rr) - min(rr)) if rr else 0.0
    loop = float(np.mean(np.abs(np.dstack([rgb[0], A[0][..., None] * 255]) - np.dstack([rgb[-1], A[-1][..., None] * 255]))))
    edge = float(max(A[:, :3].max(), A[:, -3:].max(), A[:, :, :3].max(), A[:, :, -3:].max()))
    ys, xs = np.nonzero(A.max(0) > 0.05)
    half = int(max(cx - xs.min(), xs.max() - cx, cy - ys.min(), ys.max() - cy) * (1 + CFG['margin']))
    def sq(i):
        im = Image.fromarray(np.dstack([rgb[i], A[i] * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
        out = Image.new('RGBA', (2 * half, 2 * half)); out.paste(im, (half - cx, half - cy)); return out
    seq = [sq(i) for i in range(len(A))]
    os.makedirs(d, exist_ok=True)
    ms = int(1000 / CFG['fps'])
    def anim(size, path, q):
        s = [x.resize((size, size), Image.LANCZOS) for x in seq]
        s[0].save(path, save_all=True, append_images=s[1:], duration=ms, loop=0, quality=q, method=4)
        return os.path.getsize(path)
    seq[0].resize((1024, 1024), Image.LANCZOS).save(f'{d}/master.png')
    seq[0].resize((512, 512), Image.LANCZOS).save(f'{d}/static.png')
    seq[0].resize((256, 256), Image.LANCZOS).save(f'{d}/thumbnail.webp', quality=85)
    sizes = {'512': anim(512, f'{d}/animated.webp', 60), '256': anim(256, f'{d}/animated-256.webp', 65), '128': anim(128, f'{d}/preview.webp', 70)}
    holeR = round(r / (2 * half), 4)
    problems = []
    if drift > max(6, r * 0.15): problems.append('الفتحة بتتغير بين الفريمات (كاميرا بتتحرك أو عنصر بيدخل الفتحة)')
    if loop > CFG['max_loop_diff']: problems.append('اللوب فيه قفزة بين آخر فريم وأوله')
    if edge > 0.3: problems.append('فيه حاجة مقصوصة عند حرف الفيديو (جناح أو جزيئات)')
    if sizes['256'] > CFG['max_bytes_256']: problems.append('حجم نسخة ٢٥٦ كبير')
    if holeR < 0.12: problems.append('فتحة الصورة صغيرة أوي')
    meta = {
        'id': job['id'], 'name_ar': job['ar'], 'name_en': job['en'], 'collection': 'Kemet Legends', 'rarity': job['rarity'],
        'price': JOBS['rarity_prices'][job['rarity']], 'days': 30, 'format': 'animated-webp',
        'dimensions': {'master': 1024, 'anim': [512, 256, 128]}, 'fps': CFG['fps'], 'loop_seconds': round(len(seq) / CFG['fps'], 2),
        'files': {'master': 'master.png', 'animated': 'animated.webp', 'animated_256': 'animated-256.webp', 'preview': 'preview.webp', 'static': 'static.png', 'thumbnail': 'thumbnail.webp'},
        'avatar_opening': {'radius_ratio': holeR}, 'safe_margin': CFG['margin'],
        'quality_levels': {'high': 'animated-256 (UI ≤ 320px)', 'low': 'preview (128)', 'off': 'static'},
        'validation': {'frames': len(seq), 'hole_drift_px': round(drift, 1), 'loop_diff': round(loop, 2), 'edge_touch': round(edge, 2), 'bytes': sizes, 'problems': problems},
    }
    json.dump(meta, open(f'{d}/metadata.json', 'w'), ensure_ascii=False, indent=2)
    if not problems:  # التطبيق ياخد بس الإطار اللي عدّى كل الفحوصات
        p = os.path.join(PUB, job['dir']); os.makedirs(p, exist_ok=True)
        shutil.copy(f'{d}/animated-256.webp', f'{p}/anim-320.webp'); shutil.copy(f'{d}/preview.webp', f'{p}/anim-128.webp')
        seq[0].resize((320, 320), Image.LANCZOS).save(f'{p}/static-320.webp', quality=85)
        seq[0].resize((128, 128), Image.LANCZOS).save(f'{p}/static-128.webp', quality=85)
        cat_p = os.path.join(PUB, 'catalog.json'); cat = json.load(open(cat_p))
        e = next((f for f in cat['frames'] if f['id'] == job['id']), None)
        if not e:
            e = {'id': job['id'], 'dir': job['dir'], 'days': 30}; cat['frames'].append(e)
        e.update({'name': job['ar'], 'rarity': job['rarity'], 'hole': holeR, 'status': 'ready'})
        e.pop('note', None)
        json.dump(cat, open(cat_p, 'w'), ensure_ascii=False, indent=1)
    return {'id': job['id'], 'ok': not problems, 'hole': holeR, 'bytes': sizes, 'problems': problems}

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'status'
    only = set(sys.argv[2:])
    for job in JOBS['frames']:
        if only and job['id'] not in only and job['dir'] not in only: continue
        d = os.path.join(ASSETS, job['dir'])
        has = any(os.path.exists(os.path.join(d, n)) for n in ('source.mp4', 'source.mov', 'source.webm'))
        if cmd == 'status':
            print(('✅' if has else '⏳'), job['id'], job['ar'], '' if has else '← محتاج source.mp4')
        else:
            print(json.dumps(process(job), ensure_ascii=False))
