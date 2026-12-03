# 🍆 الباذنجان لوحده (لونه زي خلفية اللوحة، فبنستخدم GrabCut بدل قص الألوان)
import cv2, numpy as np
from PIL import Image
from scipy import ndimage
im = Image.open("assets/games-src/lion.jpg").convert("RGB")
k = im.width / 1932
c = np.array(im.crop(tuple(int(v * k) for v in (1495, 725, 1765, 1055))))
bgr = cv2.cvtColor(c, cv2.COLOR_RGB2BGR)
h, w = c.shape[:2]
hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
gold = (hsv[..., 0] > 8) & (hsv[..., 0] < 30) & (hsv[..., 1] > 90)
green = (hsv[..., 0] > 30) & (hsv[..., 0] < 85) & (hsv[..., 1] > 80)
m = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
yy, xx = np.mgrid[:h, :w]
# جسم الباذنجان بيضاوي مايل من تحت شمال لفوق يمين
cx, cy, a, b, t = 0.50 * w, 0.62 * h, 0.40 * w, 0.24 * h, np.deg2rad(-50)
u = ((xx - cx) * np.cos(t) + (yy - cy) * np.sin(t)) / a; v = (-(xx - cx) * np.sin(t) + (yy - cy) * np.cos(t)) / b
ell = u * u + v * v
m[ell < 1.25] = cv2.GC_PR_FGD
m[ell < 0.55] = cv2.GC_FGD
m[green] = cv2.GC_FGD
m[gold] = cv2.GC_BGD
m[:6, :] = m[-6:, :] = cv2.GC_BGD; m[:, :6] = cv2.GC_BGD; m[:, -4:] = cv2.GC_BGD
bg, fg = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
cv2.grabCut(bgr, m, None, bg, fg, 8, cv2.GC_INIT_WITH_MASK)
mask = (m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)
lab, n = ndimage.label(mask); sz = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
mask = ndimage.binary_fill_holes(lab == 1 + int(np.argmax(sz)))
mask = ndimage.binary_opening(mask, structure=np.ones((5, 5)))
alpha = (ndimage.gaussian_filter(mask.astype(float), 1.0) * 255).astype(np.uint8)
o = Image.fromarray(np.dstack([c, alpha]), "RGBA"); o = o.crop(o.getbbox()); o.thumbnail((128, 128), Image.LANCZOS)
o.save("public/games/art/f-eggplant.webp", "WEBP", quality=88); print(o.size)
