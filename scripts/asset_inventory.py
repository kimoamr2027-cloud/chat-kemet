#!/usr/bin/env python3
"""جرد أصول العرض (قراءة بس، مابيعدّلش أي ملف): المقاس، الشفافية، حدود المحتوى المرئي، عدد اللقطات، الحجم، والتصنيف.
python3 -I scripts/asset_inventory.py public docs/visual-v2/inventory.json"""
import sys, os, json, hashlib
from PIL import Image

ROOT, OUT = sys.argv[1], sys.argv[2]
SCAN = ['vip']
TYPE = {'round_avatar': 'avatar_frame', 'square_avatar': 'avatar_frame', 'mic_wave': 'mic_ring', 'message_bubble': 'chat_bubble',
        'badge': 'vip_badge', 'name_banner': 'nameplate', 'membership_card': 'profile_card', 'profile_cover': 'profile_card',
        'mic_seat': 'seat_skin', 'seat': 'seat_skin', 'seat-clear': 'seat_skin', 'emblem': 'vip_badge', 'info_frame': 'profile_card',
        'entrance': 'entrance_effect', 'upgrade': 'entrance_effect', 'round': 'avatar_frame', 'square': 'avatar_frame',
        'message': 'chat_bubble', 'entry': 'entrance_banner', 'theme': 'room_background'}
rows = []
for top in SCAN:
    for dp, _, fs in os.walk(os.path.join(ROOT, top)):
        for f in sorted(fs):
            p = os.path.join(dp, f); rel = os.path.relpath(p, ROOT); base, ext = os.path.splitext(f)
            r = {'id': rel.replace('/', ':'), 'path': rel, 'format': ext[1:].lower(), 'bytes': os.path.getsize(p),
                 'sha1': hashlib.sha1(open(p, 'rb').read()).hexdigest()[:12], 'type': TYPE.get(base, 'unknown'),
                 'animated': '/m/' in '/' + rel.replace(os.sep, '/') or ext in ('.webm',)}
            if ext.lower() in ('.webp', '.png', '.jpg', '.jpeg'):
                try:
                    im = Image.open(p); r['px'] = list(im.size); r['frames'] = getattr(im, 'n_frames', 1)
                    r['alpha'] = im.mode in ('RGBA', 'LA') or 'transparency' in im.info
                    a = im.convert('RGBA').getchannel('A'); bb = a.point(lambda v: 255 if v > 16 else 0).getbbox()
                    r['contentBounds'] = list(bb) if bb else None
                    if bb:
                        w, h = im.size; r['paddingRatio'] = round(1 - ((bb[2] - bb[0]) * (bb[3] - bb[1])) / (w * h), 3)
                    r['status'] = 'compatible' if r['type'] != 'unknown' else 'needs_metadata'
                    if r['type'] == 'chat_bubble' and 'royal' not in rel: r['status'] = 'needs_layer_split'
                except Exception as e:
                    r['status'] = 'unsupported'; r['error'] = str(e)[:80]
            elif ext.lower() in ('.webm', '.ogg', '.mp3'):
                r['status'] = 'compatible'
            else:
                r['status'] = 'unsupported'
            rows.append(r)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(rows, open(OUT, 'w'), ensure_ascii=False, indent=1)
from collections import Counter
print(len(rows), 'assets', dict(Counter(r['status'] for r in rows)), dict(Counter(r['type'] for r in rows)))
