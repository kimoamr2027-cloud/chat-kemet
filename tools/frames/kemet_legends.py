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

def auto_key(px, want):
    """لون الخلفية الفعلي = متوسط حواف الفريم، بشرط يكون قريب من اللون المطلوب (أخضر/ماجنتا)."""
    b = np.concatenate([px[:8].reshape(-1, 3), px[-8:].reshape(-1, 3), px[:, :8].reshape(-1, 3), px[:, -8:].reshape(-1, 3)])
    k = np.median(b, 0)
    w = np.array(want, float)
    same = (np.argmax(k) == np.argmax(w)) if w[1] > 128 else (k[1] < min(k[0], k[2]))
    return [float(x) for x in k] if same else want

def big_parts(a):
    """الأجزاء الكبيرة في فريم واحد (من غير جزيئات وشرار)."""
    lab, n = ndimage.label(a > 0.4)
    if not n: return np.zeros(a.shape, bool)
    sz = ndimage.sum(np.ones_like(a), lab, range(1, n + 1))
    return np.isin(lab, np.nonzero(sz > a.size * 0.002)[0] + 1)

def body_mask(A):
    """جسم الإطار على مدار الفيديو كله."""
    keep = np.zeros(A.shape[1:], bool)
    for a in A[:: max(1, len(A) // 24)]:
        keep |= big_parts(a)
    return keep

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
    key = None
    for f in files:
        im = Image.open(f)
        if im.mode == 'RGBA':  # شفافية حقيقية
            a4 = np.asarray(im).astype(float); px, a = a4[..., :3], a4[..., 3] / 255
        else:
            px = np.asarray(im.convert('RGB')).astype(float)
            if key is None:
                key = auto_key(px, job.get('key', CFG['key']))
            px, a = key_alpha(px, key)
        rgb.append(px); alpha.append(a)
    A = np.stack(alpha)
    # ثبات الحواف عبر الزمن (من غير رعشة) + نعومة الحافة
    A = (np.roll(A, 1, 0) + 2 * A + np.roll(A, -1, 0)) / 4
    A = np.stack([ndimage.gaussian_filter(a, 0.6) for a in A])
    # الفتحة: الجزء الفاضي الموصول بالنص في كل الفريمات
    body = body_mask(A)
    rest = big_parts(np.median(A[:: max(1, len(A) // 30)], 0))  # شكل الإطار في وضع الراحة (الأجنحة اللي بتعدي مش بتحسب)
    empty = ~ndimage.binary_dilation(rest, iterations=2)
    h, w = empty.shape
    lab, _ = ndimage.label(empty)
    c = lab[h // 2, w // 2]
    if not c:
        return {'id': job['id'], 'ok': False, 'why': 'فتحة الصورة مسدودة في النص'}
    reg = lab == c
    if reg[0].any() or reg[-1].any() or reg[:, 0].any() or reg[:, -1].any():
        return {'id': job['id'], 'ok': False, 'why': 'الفتحة مش مقفولة — الإطار مفتوح من جنب'}
    # الدايرة الحقيقية اللي الإطار الدهبي حاضنها (العناصر اللي داخلة على الحرف زي رؤوس الصقور مش بتصغّرها)
    import cv2
    ys_, xs_ = np.nonzero(reg)
    (fx, fy), r = cv2.minEnclosingCircle(np.stack([xs_, ys_], 1).astype(np.float32))
    cx, cy, r = int(round(fx)), int(round(fy)), float(r)
    yy, xx = np.mgrid[0:h, 0:w]
    hole = np.hypot(xx - cx, yy - cy) < r * 0.985
    # تحقق: ثبات مكان الفتحة (كل فريم لوحده قبل ما نفضّيها)، واللوب، والحرف
    # الكاميرا: مطابقة نقاط مميزة بين كل فريم وأول فريم (RANSAC بيتجاهل الأجنحة والجزيئات اللي بتتحرك)
    import cv2
    g0 = cv2.cvtColor(rgb[0].astype(np.uint8), cv2.COLOR_RGB2GRAY)
    orb = cv2.ORB_create(1500); k0, d0 = orb.detectAndCompute(g0, None)
    bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
    cam = 0.0
    for i in range(0, len(rgb), max(1, len(rgb) // 12)):
        g = cv2.cvtColor(rgb[i].astype(np.uint8), cv2.COLOR_RGB2GRAY); k1, d1 = orb.detectAndCompute(g, None)
        if d0 is None or d1 is None: continue
        m = bf.match(d0, d1)
        if len(m) < 12: continue
        M, _ = cv2.estimateAffinePartial2D(np.float32([k0[x.queryIdx].pt for x in m]), np.float32([k1[x.trainIdx].pt for x in m]), method=cv2.RANSAC, ransacReprojThreshold=2)
        if M is None: continue
        sc = float(np.hypot(M[0, 0], M[1, 0]))
        cam = max(cam, float(np.hypot(M[0, 2] + (sc - 1) * cx, M[1, 2] + (sc - 1) * cy)), abs(sc - 1) * r * 4)
    # كام فريم فيه عنصر كبير (جناح مثلاً) داخل الفتحة — بيتقص بنعومة بس بننبّه
    intr = float(np.mean([big_parts(a)[hole].mean() > 0.01 for a in A[:: max(1, len(A) // 24)]]))
    drift = cam
    # جوه الفتحة: نشيل الجزيئات والشرار الصغير اللي فوق الوش، والعناصر الكبيرة (صقر/جناح) تفضل فوق الصورة زي التصميم
    inside = np.clip((r * 0.99 - np.hypot(xx - cx, yy - cy)) / (r * 0.04), 0, 1)
    for i in range(len(A)):
        keep = ndimage.gaussian_filter(ndimage.binary_dilation(big_parts(A[i]), iterations=2).astype(float), 1.2)
        A[i] *= 1 - inside * (1 - keep)
    loop = float(np.mean(np.abs(np.dstack([rgb[0], A[0][..., None] * 255]) - np.dstack([rgb[-1], A[-1][..., None] * 255]))))
    edge = float(max(body[:3].any(), body[-3:].any(), body[:, :3].any(), body[:, -3:].any()))
    ys, xs = np.nonzero(body)
    half = int(max(cx - xs.min(), xs.max() - cx, cy - ys.min(), ys.max() - cy) * (1 + CFG['margin']))
    def sq(i):
        im = Image.fromarray(np.dstack([rgb[i], A[i] * fade * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
        out = Image.new('RGBA', (2 * half, 2 * half)); out.paste(im, (half - cx, half - cy)); return out
    fd = ndimage.distance_transform_edt(np.pad(np.ones((2 * half - 2, 2 * half - 2)), 1))  # بُعد كل بكسل عن حرف المربع
    fd = np.clip(fd / max(1, half * CFG['margin']), 0, 1)
    fade = np.zeros((h, w)); y0, x0 = half - cy, half - cx
    sy, sx = slice(max(0, -y0), min(h, 2 * half - y0)), slice(max(0, -x0), min(w, 2 * half - x0))
    fade[sy, sx] = fd[sy.start + y0: sy.stop + y0, sx.start + x0: sx.stop + x0]
    seq = [sq(i) for i in range(len(A))]
    os.makedirs(d, exist_ok=True)
    ms = int(1000 / CFG['fps'])
    def anim(size, path, q):
        s = [x.resize((size, size), Image.LANCZOS) for x in seq]
        budget = CFG['max_bytes_256'] * (size / 256) ** 1.5
        while True:
            s[0].save(path, save_all=True, append_images=s[1:], duration=ms, loop=0, quality=q, method=4)
            if os.path.getsize(path) <= budget or q <= 30: return os.path.getsize(path)
            q -= 10
    seq[0].resize((1024, 1024), Image.LANCZOS).save(f'{d}/master.png')
    seq[0].resize((512, 512), Image.LANCZOS).save(f'{d}/static.png')
    seq[0].resize((256, 256), Image.LANCZOS).save(f'{d}/thumbnail.webp', quality=85)
    sizes = {'512': anim(512, f'{d}/animated.webp', 60), '256': anim(256, f'{d}/animated-256.webp', 65), '128': anim(128, f'{d}/preview.webp', 70)}
    holeR = round(r / (2 * half), 4)
    problems = []
    warnings = []
    if drift > max(4, r * 0.04): problems.append('الكاميرا بتتحرك أو بتقرّب (لازم تكون ثابتة)')
    if intr > 0: warnings.append(f'عناصر كبيرة فوق حرف الصورة في {round(intr * 100)}% من الوقت (زي رؤوس الصقور أو الأجنحة)')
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
        'validation': {'frames': len(seq), 'camera_shift_px': round(drift, 1), 'opening_intrusion': round(intr, 2), 'warnings': warnings, 'loop_diff': round(loop, 2), 'edge_touch': round(edge, 2), 'bytes': sizes, 'problems': problems},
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
    return {'id': job['id'], 'ok': not problems, 'hole': holeR, 'bytes': sizes, 'problems': problems, 'warnings': warnings}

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
