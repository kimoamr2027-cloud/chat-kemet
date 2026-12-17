"""طبقات البروفايل الملكي من التصميم المرجعي المعتمد (reference.png — 1092×1440)
بيقص كل عنصر لوحده، ويمسح الكلام والصور اللي جوه الكروت (inpaint) علشان التطبيق يكتب البيانات الحقيقية مكانها.
الطبقات دقتها محدودة بدقة الصورة المرجعية — شوف PROFILE_ASSETS_REQUIRED.md للنسخ عالية الدقة المطلوبة.
تشغيل: python3 -I tools/profile-premium/extract.py tools/profile-premium/reference.png public/assets/profile-premium
"""
import sys, os
import numpy as np, cv2
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
REF = cv2.imread(src, cv2.IMREAD_COLOR)
H, W = REF.shape[:2]


def text_mask(img, margin=10, thr=38, k=31, dil=3):
    """الكلام والأيقونات الرفيعة: الفرق بين الصورة ونسخة متغبّشة (median) — من غير الحواف"""
    med = cv2.medianBlur(img, k)
    diff = cv2.absdiff(img, med).max(axis=2)
    m = (diff > thr).astype(np.uint8) * 255
    h, w = m.shape
    inner = np.zeros_like(m); inner[margin:h - margin, margin:w - margin] = 255
    m = cv2.bitwise_and(m, inner)
    return cv2.dilate(m, np.ones((dil * 2 + 1, dil * 2 + 1), np.uint8))


def inpaint(img, mask, r=6):
    return cv2.inpaint(img, mask, r, cv2.INPAINT_TELEA)


def fill_rows(img, mask):
    """جوه الكروت الخامة متدرّجة بالطول: كل سطر بيتملي بخط مستقيم بين اللونين اللي على جنبه، وبعدين تنعيم بسيط"""
    out = img.astype(np.float32).copy()
    h, w = mask.shape
    for y in range(h):
        row = mask[y] > 0
        if not row.any(): continue
        x = 0
        while x < w:
            if not row[x]: x += 1; continue
            x0 = x
            while x < w and row[x]: x += 1
            l = out[y, x0 - 1] if x0 > 0 else (out[y, x] if x < w else out[y, x0])
            r = out[y, x] if x < w else l
            t = np.linspace(0, 1, x - x0 + 2)[1:-1, None]
            out[y, x0:x] = l * (1 - t) + r * t
    sm = cv2.GaussianBlur(out, (0, 0), 3.5)
    k = cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), 2)[..., None]
    return (out * (1 - k) + sm * k).clip(0, 255).astype(np.uint8)


def save(name, bgr, alpha=None, q=90):
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    im = Image.fromarray(rgb)
    if alpha is not None: im.putalpha(Image.fromarray(alpha))
    im.save(os.path.join(out, name), 'WEBP', quality=q, method=6)


def crop(x1, y1, x2, y2): return REF[y1:y2, x1:x2].copy()


def grabcut_alpha(img, pad=4, feather=1.2):
    """قص عنصر من الخلفية (GrabCut) — بيرجّع قناة الشفافية"""
    h, w = img.shape[:2]
    m = np.zeros((h, w), np.uint8)
    bg, fg = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(img, m, (pad, pad, w - 2 * pad, h - 2 * pad), bg, fg, 6, cv2.GC_INIT_WITH_RECT)
    a = np.where((m == 1) | (m == 3), 255, 0).astype(np.uint8)
    a = cv2.morphologyEx(a, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return cv2.GaussianBlur(a, (0, 0), feather)


def circle(h, w, cx, cy, r, val=255):
    m = np.zeros((h, w), np.uint8); cv2.circle(m, (int(cx), int(cy)), int(r), val, -1); return m


# ===== ١) خلفية الرأس (السما والأهرامات والعمود) من غير أي عنصر فوقها =====
top = crop(0, 0, W, 520)
m = np.zeros(top.shape[:2], np.uint8)
cv2.circle(m, (95, 52), 50, 255, -1)                 # الترس
cv2.circle(m, (541, 222), 186, 255, -1)              # إطار الصورة
cv2.rectangle(m, (450, 0), (625, 110), 255, -1)      # التاج
cv2.rectangle(m, (595, 195), (812, 378), 255, -1)    # قلب الشريك + القلب الصغير
cv2.rectangle(m, (98, 205), (340, 470), 255, -1)     # الوكالة + صورتها
cv2.rectangle(m, (320, 350), (805, 500), 255, -1)    # التاج الصغير + الاسم + الـ ID
cv2.rectangle(m, (40, 486), (1052, 520), 255, -1)    # أطراف لوحات البيانات اللي تحت
cv2.rectangle(m, (365, 380), (455, 500), 255, -1)    # بقايا شارة المستوى
m = cv2.dilate(m, np.ones((7, 7), np.uint8))
bg = inpaint(top, m, 9)
# نعّم الحتت اللي اتملت علشان ماتبانش مبقّعة
blur = cv2.GaussianBlur(bg, (0, 0), 9)
soft = cv2.GaussianBlur(m, (0, 0), 12).astype(np.float32)[..., None] / 255
bg = (bg * (1 - soft) + blur * soft).astype(np.uint8)
save('bg-top.webp', bg, q=86)

# ===== ٢) الأعمدة وتماثيل أنوبيس (الجنبين) =====
def strip(x1, x2, fade_left):
    s = crop(x1, 430, x2, H)
    h, w = s.shape[:2]
    a = np.full((h, w), 255, np.float32)
    ramp = np.linspace(0, 1, 18)
    if fade_left: a[:, :18] *= ramp
    else: a[:, w - 18:] *= ramp[::-1]
    a[:30, :] *= np.linspace(0, 1, 30)[:, None]
    # فوق التاج بتاع العمود: الجزء الداخلي فيه أطراف لوحات المرجع (البيانات/النبذة) — نشيلها ونسيب العمود بس
    edge = np.clip((np.arange(w) - 28) / 6, 0, 1) if not fade_left else np.clip((72 - np.arange(w)) / 6, 0, 1)
    a[:235, :] *= (1 - edge)[None, :]
    # تحت تاج العمود لحد أنوبيس: طرف كارت الكابل الوردي بتاع المرجع — نشيله (الكارت الحقيقي بيتحرك مع المسافات)
    edge2 = np.clip((np.arange(w) - 62) / 6, 0, 1) if not fade_left else np.clip((42 - np.arange(w)) / 6, 0, 1)
    a[235:345, :] *= (1 - edge2)[None, :]
    return s, a.astype(np.uint8)
save('pillar-left.webp', *strip(0, 104, False))
save('pillar-right.webp', *strip(988, W, True))
# جذع العمود لوحده (بيتكرر فوق في الشاشات الطويلة علشان العمود يكمّل لحد تحت)
for nm, (x1, x2, fl_) in {'left': (0, 104, False), 'right': (988, W, True)}.items():
    s_, a_ = strip(x1, x2, fl_)
    save(f'pillar-shaft-{nm}.webp', s_[60:220].copy(), a_[60:220].copy())
# ===== ٣) أرضية الإضاءة تحت =====
fl = crop(100, 1325, 990, H)
save('floor-glow.webp', fl, q=84)

# ===== ٤) الترس =====
g = crop(44, 2, 146, 104)
save('icon-settings.webp', g, circle(102, 102, 51, 50, 49))

# ===== ٥) إطار الصورة الملكي (من غير التاج) وفاضي من جوه =====
x1, y1 = 352, 60
ring = crop(x1, y1, 732, 405)
h, w = ring.shape[:2]
cx, cy = 541 - x1, 222 - y1
a = circle(h, w, cx, cy, 186)
a = cv2.subtract(a, circle(h, w, cx, cy, 133))
# الحتة اللي فوق مكان التاج بتتشال (التاج طبقة لوحده)
cv2.rectangle(a, (0, 0), (w, 108 - y1), 0, -1)
hsv = cv2.cvtColor(ring, cv2.COLOR_BGR2HSV)
gold = ((hsv[..., 0] >= 8) & (hsv[..., 0] <= 34) & (hsv[..., 1] > 70) & (hsv[..., 2] > 150)) | ((hsv[..., 2] > 235) & (hsv[..., 1] < 90))
gold = cv2.morphologyEx(gold.astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
band = cv2.subtract(circle(h, w, cx, cy, 154), circle(h, w, cx, cy, 133))
# الزخارف برّه الحلقة: بس في الحتة اللي وراها خلفية غامقة (تحت النص، والجنبين)
outer = cv2.subtract(circle(h, w, cx, cy, 178), circle(h, w, cx, cy, 154))
outer[: cy - 40, :] = 0
outer[240 - y1:, 640 - x1:] = 0          # طرف إطار القلب والقلب الصغير
outer[383 - y1:, :] = 0                  # الاسم تحت
dark_bg = cv2.GaussianBlur(hsv[..., 2], (0, 0), 6) < 200
orn = cv2.bitwise_and(outer, gold)
alpha = cv2.bitwise_or(band, orn)
cv2.rectangle(alpha, (596 - x1, 286 - y1), (668 - x1, 356 - y1), 0, -1)
# الجنب اليمين تحت متغطي بإطار القلب في المرجع: الحلقة متماثلة، فبناخد الجنب الشمال معكوس
mir_img, mir_a = ring[:, ::-1].copy(), alpha[:, ::-1].copy()
shift = (w - 1 - cx) - cx           # علشان المركز يفضل في مكانه بعد العكس
M = np.float32([[1, 0, -shift], [0, 1, 0]])
mir_img = cv2.warpAffine(mir_img, M, (w, h)); mir_a = cv2.warpAffine(mir_a, M, (w, h))
yy, xx = np.mgrid[0:h, 0:w]
right = (xx > cx + 20) & (yy > cy - 70)
ring[right] = mir_img[right]; alpha[right] = mir_a[right]
save('frame-avatar.webp', ring, cv2.GaussianBlur(alpha, (0, 0), 1))

# ===== ٦) التاج =====
# التاج لامس حافة الصورة فوق، فـ GrabCut بالمستطيل بيرجّع فاضي — بنبدأ بقناع مرسوم يدوي
cr = crop(452, 0, 622, 96); ch, cw = cr.shape[:2]
cm = np.full((ch, cw), cv2.GC_BGD, np.uint8)
cv2.fillPoly(cm, [np.array([(8,48),(26,14),(58,8),(75,0),(97,8),(128,14),(152,40),(164,66),(154,94),(16,94),(6,66)], np.int32)], cv2.GC_PR_FGD)
cv2.fillPoly(cm, [np.array([(30,40),(60,22),(85,12),(110,22),(140,42),(140,80),(30,80)], np.int32)], cv2.GC_FGD)
cv2.grabCut(cr, cm, None, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_MASK)
ca = cv2.morphologyEx(np.where((cm == 1) | (cm == 3), 255, 0).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
fade = np.ones((ch, 1), np.float32); fade[ch - 8:] = np.linspace(1, 0, 8)[:, None]
save('crown.webp', cr, (cv2.GaussianBlur(ca, (0, 0), 1.0) * fade).astype(np.uint8))

# ===== ٧) إطار قلب الشريك (من غير الصورة اللي جوه) =====
hx, hy = 642, 192
hf = crop(hx, hy, 810, 380)
h, w = hf.shape[:2]
ga = grabcut_alpha(hf, 3)
inner = np.zeros((h, w), np.uint8)
# شكل القلب الداخلي (المكان اللي الصورة بتتحط فيه)
pts = []
for t in np.linspace(0, 2 * np.pi, 120):
    x = 16 * np.sin(t) ** 3
    y = 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)
    pts.append((724 - hx + x * 3.55, 296 - hy - y * 3.55))
cv2.fillPoly(inner, [np.array(pts, np.int32)], 255)
save('frame-heart.webp', hf, cv2.subtract(ga, cv2.GaussianBlur(inner, (0, 0), 1.2)))
cv2.imwrite(os.path.join(out, '..', 'heart-mask-debug.png'), inner) if False else None

# ===== ٨) القلب الصغير، التاج الصغير جنب الاسم =====
ph = crop(598, 290, 666, 352); save('heart-small.webp', ph, grabcut_alpha(ph, 2))
nc = crop(330, 356, 424, 424); save('crown-small.webp', nc, grabcut_alpha(nc, 2))

# ===== ٩) لوحة الـ ID (من غير الكلام) =====
idp = crop(382, 436, 734, 498)
save('plate-id.webp', inpaint(idp, text_mask(idp, 14, 34, 21)), grabcut_alpha(idp, 2, 0.8))

# ===== ١٠) الكروت: بنمسح الكلام والصور ونسيب الإطار والخامة =====
def card(name, x1, y1, x2, y2, extra=None, thr=38, margin=9, keep=None):
    c = crop(x1, y1, x2, y2)
    mk = text_mask(c, margin, thr)
    if keep is not None:
        for (a1, b1, a2, b2) in keep: mk[b1 - y1:b2 - y1, a1 - x1:a2 - x1] = 0
    if extra:
        for e in extra:
            if e[0] == 'c': cv2.circle(mk, (e[1] - x1, e[2] - y1), e[3], 255, -1)
            else: cv2.rectangle(mk, (e[1] - x1, e[2] - y1), (e[3] - x1, e[4] - y1), 255, -1)
    save(name, fill_rows(c, mk))
card('pill-left.webp', 58, 512, 352, 560, [('r', 70, 520, 340, 552)])
card('pill-mid.webp', 446, 510, 662, 562, [('r', 452, 518, 655, 555)])
card('pill-right.webp', 672, 512, 1034, 560, [('r', 682, 520, 1024, 552)])
card('bar-bio.webp', 68, 568, 1024, 620, [('r', 80, 575, 1012, 612)])
card('card-couple.webp', 66, 628, 1027, 780,
     [('c', 440, 705, 56), ('c', 650, 705, 56), ('r', 110, 650, 330, 765), ('r', 768, 650, 990, 765)],
     keep=[(470, 660, 620, 760)])
card('panel-stats.webp', 113, 855, 978, 952, [('r', 130, 862, 330, 945), ('r', 345, 862, 535, 945), ('r', 555, 862, 745, 945), ('r', 760, 862, 960, 945)])
card('btn-wide.webp', 328, 972, 748, 1053, [('r', 345, 985, 730, 1040)])
card('card-store.webp', 108, 1068, 542, 1210, [('r', 280, 1085, 525, 1195)], keep=[(140, 1075, 270, 1200)])
card('card-wallet.webp', 553, 1068, 984, 1210, [('r', 760, 1085, 965, 1195)], keep=[(590, 1072, 755, 1205)])
card('btn-supporters.webp', 110, 1226, 537, 1322, [('r', 125, 1235, 360, 1312)], keep=[(362, 1238, 432, 1305)])
card('btn-gifts.webp', 555, 1226, 982, 1322, [('r', 570, 1235, 790, 1312)], keep=[(792, 1238, 860, 1305)])
# ===== ١١) شارات: المستوى (الأحمر والبرتقاني) و VIP =====
lv = crop(368, 494, 448, 570); save('badge-lv.webp', inpaint(lv, text_mask(lv, 16, 30, 15)), grabcut_alpha(lv, 2, 0.8))
lv2 = crop(740, 783, 830, 832); save('badge-lv2.webp', inpaint(lv2, text_mask(lv2, 8, 30, 15)), grabcut_alpha(lv2, 2, 0.8))
vp = crop(562, 516, 644, 556); save('badge-vip.webp', vp, grabcut_alpha(vp, 2, 0.8))
# ===== ١٢) أيقونات منفصلة =====
for n, b in [('icon-wallet.webp', (598, 1073, 744, 1207)), ('icon-store.webp', (145, 1078, 262, 1200)), ('icon-supporters.webp', (364, 1240, 430, 1302)), ('icon-gifts.webp', (794, 1240, 858, 1302)), ('icon-info.webp', (282, 788, 324, 830)), ('icon-link.webp', (864, 518, 902, 552))]:
    c = crop(*b); save(n, c, grabcut_alpha(c, 2, 0.8))
print('ok', sorted(os.listdir(out)))
