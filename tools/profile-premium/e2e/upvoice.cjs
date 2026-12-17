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
const ui = (p) => p.evaluate(() => { const b = document.querySelector('.v-mic-btn') || document.querySelector('.vbub-mic') || document.querySelector('.vmini-btn'); return b ? (/on/.test(b.className) ? 'ON' : 'off') : 'none' })
const U = require(SP + '/upusers.json')
;(async () => {
  const owner = await mkUser('mo', 'صاحب الحفلة', 'male')
  const A = U.A, B = U.B
  const P = (await api('/api/kemet/party/open', { method: 'POST', token: owner.token, body: { name: 'اختبار البروفايل' } })).id
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] })
  const { p: pa } = await login(b, A)
  const { p: pb } = await login(b, B)
  for (const p of [pa, pb]) await p.evaluate((P) => { location.hash = '#/voice/' + P }, P)
  await pa.waitForTimeout(4000)
  await api('/api/kemet/voice/act', { method: 'POST', token: A.token, body: { room: P, action: 'sit', side: 'ring', seat: 2 } })
  await api('/api/kemet/voice/act', { method: 'POST', token: B.token, body: { room: P, action: 'sit', side: 'ring', seat: 4 } })
  await pa.waitForTimeout(5000)
  await pa.evaluate(() => { window.__noReload = 1 })
  const state = async (step) => {
    await pa.waitForTimeout(2500)
    const d = await pa.evaluate((uid) => ({ hash: location.hash, noReload: window.__noReload === 1, mySeat: !!document.querySelector(`button.vs[data-uid="${uid}"]`), sheet: !!document.querySelector('.up-sheet .up') }), A.id)
    const r = { step, uiMic: await ui(pa), lkMic: await lkMic(P, A.id), ...d }; console.log(JSON.stringify(r)); return r
  }
  const res = [await state('0 قاعد على الكرسي قبل فتح أي بروفايل')]
  await pa.click(`button.vs[data-uid="${B.id}"]`); res.push(await state('1 فتح بروفايل عضو تاني من الكرسي'))
  await pa.screenshot({ path: SP + '/ups/voice-other-390.png' })
  await pa.evaluate(() => { const s = document.querySelector('.up-sheet'); const el = [s, ...s.querySelectorAll('*')].find(e => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (el) el.scrollTop = el.scrollHeight }); await pa.waitForTimeout(800)
  await pa.screenshot({ path: SP + '/ups/voice-other-actions-390.png' })
  await pa.keyboard.press('Escape'); await pa.mouse.click(195, 40); res.push(await state('2 قفل البروفايل'))
  await pa.click(`button.vs[data-uid="${A.id}"]`); res.push(await state('3 فتح بروفايله هو من الكرسي'))
  await pa.screenshot({ path: SP + '/ups/voice-self-390.png' }); await pa.evaluate(() => { const s = document.querySelector('.up-sheet'); const el = [s, ...s.querySelectorAll('*')].find(e => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (el) el.scrollTop = el.scrollHeight }); await pa.waitForTimeout(800); await pa.screenshot({ path: SP + '/ups/voice-self-actions-390.png' })
  // من جوه البروفايل في الغرفة: يفتح قايمة المتابعين ويقفلها
  await pa.mouse.click(195, 40); res.push(await state('4 قفل البروفايل تاني'))
  const ok = res.every((r) => r.uiMic === 'ON' && r.lkMic === 'ON' && r.mySeat && r.noReload && r.hash.includes(P))
  console.log('RESULT', ok ? 'PASS' : 'FAIL', 'errors', [...new Set(pa.errs)], 'prod-blocked', pa.prod + pb.prod)
  await api('/api/kemet/party/close', { method: 'POST', token: owner.token, body: { id: P } })
  await b.close()
})().catch((e) => { console.error(e); process.exit(1) })
