"""أيقونة جيش أنوبيس: تفريغ الخلفية (rembg) من صورة الجيش → public/gifts/army.webp"""
from PIL import Image
from rembg import remove, new_session
S = new_session('isnet-general-use')
im = Image.open('tools/army/src/icon.webp').convert('RGB').crop((110, 0, 410, 512))  # أنوبيس اللي في النص
out = remove(im, session=S, post_process_mask=True)
out = out.crop(out.getchannel('A').point(lambda a: 255 if a > 30 else 0).getbbox())
out.thumbnail((320, 320), Image.LANCZOS)
out.save('public/gifts/army.webp', quality=88, method=6)
