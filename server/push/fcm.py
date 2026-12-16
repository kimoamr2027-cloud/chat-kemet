#!/usr/bin/env python3
"""بيبعت رسالة FCM (بيانات بس، أولوية عالية) لأجهزة تطبيق أندرويد. PocketBase بيناديه ويديله ملف JSON:
{"tokens": [{"id", "token"}], "data": {...}, "ttl": 45}
وبيطبع {"sent": n, "gone": [ids]} (التوكنات اللي اتلغت علشان تتمسح).
محتاج ملف service account من Firebase في $KEMET_PUSH_DIR/fcm.json (على السيرفر بس، مش في الريبو)."""
import json, os, sys
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

d = os.environ.get('KEMET_PUSH_DIR', '/opt/kemet/push')
base = os.environ.get('KEMET_FCM_URL', 'https://fcm.googleapis.com')  # بيتغير في الاختبار المحلي بس
job = json.load(open(sys.argv[1]))
info = json.load(open(os.path.join(d, 'fcm.json')))
creds = service_account.Credentials.from_service_account_info(
    info, scopes=['https://www.googleapis.com/auth/firebase.messaging'])
s = AuthorizedSession(creds)
url = '%s/v1/projects/%s/messages:send' % (base, info['project_id'])
data = {k: str(v) for k, v in (job.get('data') or {}).items()}
ttl = '%ds' % int(job.get('ttl') or 60)
sent, gone = 0, []
for t in job.get('tokens', []):
    try:
        r = s.post(url, json={'message': {'token': t['token'], 'data': data,
                                          'android': {'priority': 'HIGH', 'ttl': ttl}}}, timeout=10)
        if r.status_code == 200:
            sent += 1
        elif r.status_code == 404 or 'UNREGISTERED' in r.text:
            gone.append(t['id'])
    except Exception:
        pass
print(json.dumps({'sent': sent, 'gone': gone}))
