"""أيقونة لعنة المومياء: تفريغ الخلفية البيضا (rembg) → public/gifts/mummy.webp"""
from PIL import Image
from rembg import remove, new_session
S = new_session('isnet-general-use')
im = Image.open('tools/mummy/src/portrait.png').convert('RGB')
out = remove(im, session=S, post_process_mask=True)
out = out.crop(out.getchannel('A').point(lambda a: 255 if a > 30 else 0).getbbox())
out.thumbnail((320, 320), Image.LANCZOS)
out.save('public/gifts/mummy.webp', quality=88, method=6)
