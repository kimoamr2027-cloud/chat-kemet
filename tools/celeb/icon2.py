"""أيقونة من فريم فيه خلفية صعبة (سحاب/تلج): rembg + نشيل أي حتت صغيرة ونسيب أكبر جزء بس.
python3 tools/celeb/icon2.py jet:u2net tiger:isnet-general-use"""
import sys
import numpy as np
from PIL import Image
from rembg import remove, new_session
from scipy import ndimage
for arg in sys.argv[1:]:
    n, model = arg.split(':')
    o = remove(Image.open(f'tools/celeb/src/{n}.png').convert('RGB'), session=new_session(model), post_process_mask=True)
    a = np.array(o)
    lab, k = ndimage.label(a[..., 3] > 30)
    if k > 1:
        a[..., 3][lab != np.argmax(np.bincount(lab.ravel())[1:]) + 1] = 0
    o = Image.fromarray(a)
    o = o.crop(o.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox())
    o.thumbnail((320, 320), Image.LANCZOS)
    o.save(f'public/gifts/{n}.webp', quality=88, method=6)
    print(n, o.size)
