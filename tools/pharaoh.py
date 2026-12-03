# 👑 رمز الفرعون في السلوت: قناع الفرعون من فوق ماكينة slots.jpg (GrabCut علشان الخلفية بنفسجي زي النمس)
import cv2, numpy as np
from PIL import Image
from scipy import ndimage
im = Image.open("assets/games-src/slots.jpg").convert("RGB")
k = im.width / 1932
x0, y0, x1, y1 = (int(v * k) for v in (770, 45, 1085, 410))
c = np.array(im.crop((x0, y0, x1, y1)))
bgr = cv2.cvtColor(c, cv2.COLOR_RGB2BGR); h, w = c.shape[:2]
m = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
yy, xx = np.mgrid[:h, :w]
# الوش والطاقية في النص، والكتاف تحت أعرض
cx = w * 0.5
face = (np.abs(xx - cx) < w * 0.16) & (yy > h * 0.12) & (yy < h * 0.75)
bust = (np.abs(xx - cx) < (w * 0.12 + (yy / h) * w * 0.34)) & (yy > h * 0.05)
m[bust] = cv2.GC_PR_FGD
m[face] = cv2.GC_FGD
m[:, :int(w * 0.04)] = cv2.GC_BGD; m[:, -int(w * 0.04):] = cv2.GC_BGD; m[:3, :] = cv2.GC_BGD
bg, fg = np.zeros((1, 65)), np.zeros((1, 65))
cv2.grabCut(bgr, m, None, bg, fg, 10, cv2.GC_INIT_WITH_MASK)
mask = (m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)
lab, n = ndimage.label(mask); sz = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
mask = ndimage.binary_fill_holes(lab == 1 + int(np.argmax(sz)))
mask = ndimage.binary_opening(mask, structure=np.ones((5, 5)))
mask[int(h * 0.9):, :] = False  # بنقص تحت التمثال علشان رف الماكينة
alpha = (ndimage.gaussian_filter(mask.astype(float), 1.0) * 255).astype(np.uint8)
o = Image.fromarray(np.dstack([c, alpha]), "RGBA"); o = o.crop(o.getbbox()); o.thumbnail((200, 200), Image.LANCZOS)
o.save("public/games/art/s-pharaoh.webp", "WEBP", quality=88); print(o.size)
