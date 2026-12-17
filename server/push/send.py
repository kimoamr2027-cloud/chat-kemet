#!/usr/bin/env python3
"""بيبعت إشعار لموبايلات عضو. PocketBase بيناديه ويديله ملف JSON:
{"subs": [{"id", "endpoint", "keys": {"p256dh", "auth"}}], "payload": {...}, "ttl": ثواني, "urgent": bool}
وبيطبع {"sent": n, "gone": [ids]} (الاشتراكات اللي اتلغت من الموبايل علشان تتمسح).

نوعين اشتراكات:
- Web Push (المتصفح): endpoint = https://...
- تطبيق أندرويد (FCM، مجاني): endpoint = "fcm:<رقم الجهاز>" — محتاج مفتاح السيرفر في KEMET_PUSH_DIR/fcm.json
  (من Firebase: Project settings ← Service accounts ← Generate new private key). من غيره بيتخطّاهم بس.
"""
import base64, json, os, sys, time, urllib.error, urllib.parse, urllib.request
from pywebpush import webpush, WebPushException

d = os.environ.get('KEMET_PUSH_DIR', '/opt/kemet/push')
job = json.load(open(sys.argv[1]))
ttl = int(job.get('ttl') or 86400)
urgent = bool(job.get('urgent'))
sent, gone = 0, []


def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


# ===== FCM: تصريح جوجل (بيتجدد كل ساعة، ومحفوظ في ملف علشان مانطلبوش مع كل إشعار) =====
_fcm = None


def fcm_auth():
    global _fcm
    if _fcm is not None:
        return _fcm
    _fcm = False
    try:
        sa = json.load(open(os.path.join(d, 'fcm.json')))
    except Exception:
        return _fcm
    cache = os.path.join(d, 'fcm-token.json')
    try:
        c = json.load(open(cache))
        if c.get('exp', 0) > time.time() + 120:
            _fcm = (sa['project_id'], c['token'])
            return _fcm
    except Exception:
        pass
    try:
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import padding
        now = int(time.time())
        head = b64(json.dumps({'alg': 'RS256', 'typ': 'JWT'}).encode())
        body = b64(json.dumps({'iss': sa['client_email'], 'scope': 'https://www.googleapis.com/auth/firebase.messaging',
                               'aud': sa.get('token_uri', 'https://oauth2.googleapis.com/token'), 'iat': now, 'exp': now + 3600}).encode())
        key = serialization.load_pem_private_key(sa['private_key'].encode(), password=None)
        sig = b64(key.sign(f'{head}.{body}'.encode(), padding.PKCS1v15(), hashes.SHA256()))
        data = urllib.parse.urlencode({'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion': f'{head}.{body}.{sig}'}).encode()
        r = json.load(urllib.request.urlopen(urllib.request.Request(sa.get('token_uri', 'https://oauth2.googleapis.com/token'), data=data), timeout=10))
        tok = r['access_token']
        fd = os.open(cache, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, 'w') as f:
            json.dump({'token': tok, 'exp': now + int(r.get('expires_in', 3600))}, f)
        _fcm = (sa['project_id'], tok)
    except Exception:
        _fcm = False
    return _fcm


def fcm_send(token, payload):
    auth = fcm_auth()
    if not auth:
        return None  # مفيش مفتاح: نتخطّى
    project, tok = auth
    # data بس (كل القيم نصوص): التطبيق نفسه بيعرض الإشعار أو الرنّة
    data = {k: str(v) for k, v in payload.items() if v is not None and not isinstance(v, (dict, list))}
    msg = {'message': {'token': token, 'data': data, 'android': {'priority': 'HIGH' if urgent or data.get('type') else 'NORMAL', 'ttl': f'{ttl}s'}}}
    req = urllib.request.Request(os.environ.get('KEMET_FCM_URL', 'https://fcm.googleapis.com') + f'/v1/projects/{project}/messages:send', data=json.dumps(msg).encode(),
                                 headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'})
    try:
        urllib.request.urlopen(req, timeout=10).read()
        return True
    except urllib.error.HTTPError as e:
        try:
            err = json.load(e)
        except Exception:
            err = {}
        txt = json.dumps(err)
        if e.code == 404 or 'UNREGISTERED' in txt or ('INVALID_ARGUMENT' in txt and 'token' in txt.lower()):
            return 'gone'
        return False
    except Exception:
        return False


for s in job.get('subs', []):
    ep = s.get('endpoint', '')
    if ep.startswith('fcm:'):
        r = fcm_send(ep[4:], job['payload'])
        if r is True:
            sent += 1
        elif r == 'gone':
            gone.append(s['id'])
        continue
    if not job['payload'].get('title'):
        continue  # Web Push لازم يعرض إشعار: اللي من غير عنوان (زي «وقّف الرنّة») للتطبيق بس
    try:
        extra = {'headers': {'Urgency': 'high'}} if urgent else {}
        webpush(subscription_info={'endpoint': ep, 'keys': s['keys']},
                data=json.dumps(job['payload'], ensure_ascii=False),
                vapid_private_key=os.path.join(d, 'vapid.pem'),
                vapid_claims={'sub': 'https://kimoamr2027-cloud.github.io'},
                ttl=ttl, timeout=10, **extra)
        sent += 1
    except WebPushException as e:
        code = e.response.status_code if e.response is not None else 0
        if code in (404, 410):
            gone.append(s['id'])
    except Exception:
        pass
print(json.dumps({'sent': sent, 'gone': gone}))
