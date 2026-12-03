# 🎡 عجلة الحظ 3D من صورة الأدمن (assets/games-src/a-wheel3d.jpg):
# الإطار الدهب واللمبات والسهم من الصورة، ووش العجلة (الألوان) بيتعمل CSS ويلف تحت الإطار
from PIL import Image, ImageDraw
from rembg import remove, new_session
import numpy as np
S = new_session("isnet-general-use")
im = Image.open("assets/games-src/a-wheel3d.jpg").convert("RGB")
W, H = im.size
fr = remove(im, session=S).convert("RGBA")
a = np.array(fr)
# بنخرم وش العجلة (القطع الملونة) علشان الوش اللي بيلف يبان من تحته — ماعدا السهم
hole = Image.new("L", (W, H), 0); d = ImageDraw.Draw(hole)
CX, CY, RX, RY = 635, 397, 430, 264
d.ellipse((CX - RX, CY - RY, CX + RX, CY + RY), fill=255)
d.polygon([(572, 40), (692, 40), (632, 160)], fill=0)
h = np.array(hole) > 0
a[..., 3] = np.where(h, 0, a[..., 3])
Image.fromarray(a).save("public/games/art/wheel-frame.webp", "WEBP", quality=90)
# المحور (العنخ) لوحده فوق الوش
m = Image.new("L", (W, H), 0); d = ImageDraw.Draw(m)
d.ellipse((518, 298, 750, 452), fill=255); d.rectangle((520, 375, 748, 440), fill=255); d.ellipse((520, 404, 748, 476), fill=255)
hub = np.array(im.convert("RGBA")); hub[..., 3] = np.array(m)
hub = Image.fromarray(hub).crop((514, 294, 754, 480))
hub.save("public/games/art/wheel-hub.webp", "WEBP", quality=90)
print("frame", (W, H), "hub", hub.size)
