// اختبار المايك في الغرفة الصوتية مع LiveKit حقيقي (محلي)
// node mic.cjs <port> <label>
const { chromium } = require('playwright')
const crypto = require('crypto')
const { execSync } = require('child_process')
const SP = process.env.SP || __dirname
const PORT = '4179'
const LABEL = process.argv[3] || 'run'
const PB = 'http://127.0.0.1:8098'
const SECRET = 'kemet-local-test-secret-0123456789abcdef'
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url')
const api = async (p, o = {}) => { const r = await fetch(PB + p, { method: o.method || 'GET', headers: { 'content-type': 'application/json', ...(o.token ? { Authorization: o.token } : {}) }, body: o.body ? JSON.stringify(o.body) : undefined }); const j = await r.json().catch(() => null); if (!r.ok) console.log('  api', p, o.body?.action || '', r.status, j?.message || ''); return j }
const hs = (payload) => { const h = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64(payload); return h + '.' + crypto.createHmac('sha256', SECRET).update(h).digest('base64url') }
// الحقيقة من سيرفر الصوت نفسه: العضو ناشر صوت ومش مكتوم؟
async function lkMic(room, uid) {
  const now = Math.floor(Date.now() / 1000)
  const t = hs({ iss: 'kemet', sub: 'test', nbf: now - 5, exp: now + 600, video: { roomAdmin: true, room } })
  const r = await fetch('http://127.0.0.1:7880/twirp/livekit.RoomService/ListParticipants', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t }, body: JSON.stringify({ room }) })
  const j = await r.json().catch(() => ({}))
  const p = (j.participants || []).find((x) => x.identity === uid)
  if (!p) return 'absent'
  const a = (p.tracks || []).find((x) => x.type === 'AUDIO' || x.type === 0 || x.source === 'MICROPHONE')
  return a ? (a.muted ? 'muted' : 'ON') : 'off'
}
async function mkUser(prefix, name, gender) {
  const id = prefix + Math.random().toString(36).slice(2, 10)
  const t = await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: t.token, body: { name, gender, age: 25 } })
  return { id, token: t.token, name }
}
async function login(b, u) {
  const jwt = b64({ alg: 'none', typ: 'JWT' }) + '.' + b64({ user_id: u.id, sub: u.id, m: 1, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, aud: 'chat-kemet', iss: 'https://securetoken.google.com/chat-kemet', firebase: { sign_in_provider: 'password' } }) + '.sig'
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] })
  const p = await ctx.newPage(); p.setDefaultTimeout(15000)
  p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message))
  p.prod = 0; await p.route(/sslip\.io/, (r) => { p.prod++; r.abort() })
  await p.route(/identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com/, (r) => {
    const url = r.request().url()
    const body = url.includes('accounts:lookup') ? { users: [{ localId: u.id, email: u.id + '@x.com', providerUserInfo: [{ providerId: 'password', email: u.id + '@x.com' }] }] }
      : url.includes('securetoken') ? { id_token: jwt, refresh_token: 'r', expires_in: '3600', user_id: u.id } : { idToken: jwt, refreshToken: 'r', expiresIn: '3600', localId: u.id }
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })
  })
  await p.goto(`http://localhost:${PORT}/`); await p.waitForTimeout(1500)
  await p.click('text=عندي حساب'); await p.fill('#username', u.id.slice(0, 12)); await p.fill('#password', '123456'); await p.click('button:has-text("دخول")'); await p.waitForTimeout(3500); p.on('console',m=>{if(/pb.login|kemetmic/i.test(m.text()))console.log('  console',m.text().slice(0,200))}); p.on('response',r=>{if(r.url().includes('8098')&&r.status()>=400)console.log('  resp',r.status(),r.url().slice(0,120))})
  return { p, ctx }
}
const U = require(SP + '/upusers.json'); const OUT = SP + '/ups/'
const shot = async (p, name, full = true) => { await p.waitForTimeout(2200)
  const vp = p.viewportSize()
  if (full) { const h = await p.evaluate(() => { const s = document.querySelector('.up'); if (!s) return 900; let b = 0; for (const c of s.querySelectorAll(':scope > *')) { const r = c.getBoundingClientRect(); if (r.height > 0 && getComputedStyle(c).position !== 'absolute') b = Math.max(b, r.bottom) } return Math.ceil(b) + 90 }); await p.setViewportSize({ width: vp.width, height: Math.max(vp.height, h) }); await p.waitForTimeout(700) }
  await p.screenshot({ path: OUT + name + '.png' }); if (full) await p.setViewportSize(vp); console.log('shot', name, p.errs.length ? 'ERR ' + p.errs.join('; ').slice(0, 200) : '') }
const go = (p, h) => p.evaluate((h) => { location.hash = h }, h)
;(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })
  const { p: pa, ctx: ca } = await login(b, U.A)
  // ١) بروفايلي (VIP6 + مرتبط) بكل المقاسات
  for (const w of [320, 360, 375, 390, 414, 430, 768, 1280]) { await pa.setViewportSize({ width: w, height: 900 }); await go(pa, '#/me'); await shot(pa, 'mine-' + w) }
  await pa.setViewportSize({ width: 390, height: 844 })
  await go(pa, '#/me'); await shot(pa, 'mine-390-fold', false)
  await go(pa, '#/u/' + U.A.id + '?as=public'); await shot(pa, 'mine-public-390')
  await go(pa, '#/u/' + U.B.id); await shot(pa, 'other-coupled-B-390')
  await go(pa, '#/u/' + U.C.id); await shot(pa, 'other-normal-C-390')
  await go(pa, '#/settings'); await shot(pa, 'settings-390', false)
  // ٢) عضو عادي (غير VIP، غير مرتبط) بيشوف نفسه وبيشوف A
  const { p: pc } = await login(b, U.C)
  await go(pc, '#/me'); await shot(pc, 'normal-mine-390')
  await go(pc, '#/u/' + U.A.id); await shot(pc, 'normal-views-vip-390')
  for (const w of [320, 768]) { await pc.setViewportSize({ width: w, height: 900 }); await go(pc, '#/u/' + U.A.id); await shot(pc, 'other-vip-' + w) }
  console.log('prod requests blocked:', pa.prod, pc.prod)
  await b.close()
})()
