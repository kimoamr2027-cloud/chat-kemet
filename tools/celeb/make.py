"""هدايا المشاهير 3D: أيقونة شفافة (rembg) + فيديو جاهز للويب.
python3 tools/celeb/make.py sopdet hathor ...  (من tools/celeb/src لـ public/gifts/<id>.webp و <id>.mp4)"""
import subprocess, sys
from PIL import Image
from rembg import remove, new_session
S = new_session('isnet-general-use')
for n in sys.argv[1:]:
    im = Image.open(f'tools/celeb/src/{n}.png').convert('RGB')
    out = remove(im, session=S, post_process_mask=True)
    bb = out.getchannel('A').point(lambda a: 255 if a > 30 else 0).getbbox()
    out = out.crop(bb)
    out.thumbnail((320, 320), Image.LANCZOS)
    out.save(f'public/gifts/{n}.webp', quality=88, method=6)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'tools/celeb/src/{n}.mp4', '-c:v', 'libx264', '-crf', '24', '-preset', 'slow', '-pix_fmt', 'yuv420p',
                    '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', f'public/gifts/{n}.mp4'], check=True)
    print(n, out.size)
