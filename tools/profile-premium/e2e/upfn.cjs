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
const U = require(SP + '/upusers.json'); const DB = SP + '/pb/pb_data/data.db'
const sq = (q) => execSync(`sqlite3 ${DB} "${q}"`).toString().trim()
;(async () => {
  const b = await chromium.launch()
  const { p: pc, ctx } = await login(b, U.C)
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:4179' })
  const res = []; const T = async (name, fn) => { try { const r = await fn(); res.push([r ? 'PASS' : 'FAIL', name]) } catch (e) { res.push(['FAIL', name, e.message.split('\n')[0]]) } }
  const go = async (h) => { await pc.evaluate((h) => { location.hash = h }, h); await pc.waitForTimeout(2500) }
  const close = async () => { await pc.keyboard.press('Escape'); await pc.waitForTimeout(400); if (await pc.locator('.sheet').count()) { await pc.mouse.click(195, 30); await pc.waitForTimeout(600) } }
  const coinsBefore = sq(`select coins from wallets where id='${U.A.id}'`)
  await go('#/u/' + U.A.id)
  await T('بروفايل عضو تاني: مفيش محفظة/متجر', async () => (await pc.locator('.up-tile').count()) === 0)
  await T('بروفايل عضو تاني: مفيش ترس', async () => (await pc.locator('.up-gear').count()) === 0)
  await T('تاج VIP6 ظاهر', async () => pc.locator('.up-crown').isVisible())
  await T('نسخ الـ ID', async () => { await pc.click('.up-id'); await pc.waitForTimeout(500); const t = await pc.evaluate(() => navigator.clipboard.readText()); return /^\d+$/.test(t.trim()) })
  await T('متابعة تتسجل في السيرفر', async () => { await pc.click('.up-acts button:has-text("متابعة")'); await pc.waitForTimeout(1500); return sq(`select count(*) from follows where a='${U.C.id}' and b='${U.A.id}'`) === '1' })
  await T('إلغاء المتابعة', async () => { await pc.click('.up-acts button:has-text("بتتابعه")'); await pc.waitForTimeout(1500); return sq(`select count(*) from follows where a='${U.C.id}' and b='${U.A.id}'`) === '0' })
  await T('شيت ⋯ فيه صداقة/بلاغ/حظر (الارتباط مخفي لأنه مرتبط)', async () => { await pc.click('.up-act-sq'); await pc.waitForTimeout(800); const t = await pc.locator('.pv3-more').innerText(); console.log('MORE:', t.replace(/\n/g, ' / ')); await close(); return /صديق|صداق/.test(t) && /بلاغ/.test(t) && /حظر|بلوك|امنع/.test(t) })
  await T('الهدايا تفتح', async () => { await pc.click('.up-btn-gifts'); await pc.waitForTimeout(800); const ok = await pc.locator('.sheet').count() > 0; await close(); return ok })
  await T('الداعمين تفتح', async () => { await pc.click('.up-btn-sups'); await pc.waitForTimeout(800); const ok = await pc.locator('.sheet .pv3-sups').count() > 0; await close(); return ok })
  await T('شرح المستوى يفتح', async () => { await pc.click('.up-level'); await pc.waitForTimeout(800); const ok = await pc.locator('.sheet').count() > 0; await close(); return ok })
  await T('قايمة المتابعين تفتح', async () => { await pc.click('.up-stats button:first-child'); await pc.waitForTimeout(800); const ok = await pc.locator('.sheet').count() > 0; await close(); return ok })
  await T('قلب الشريك يفتح بروفايل الشريك', async () => { await pc.click('.up-partner'); await pc.waitForTimeout(2000); return pc.evaluate((id) => location.hash.includes(id), U.B.id) })
  await T('زرار رسالة يفتح الشات الخاص', async () => { await pc.click('.up-act-main'); await pc.waitForTimeout(1500); return pc.evaluate((id) => location.hash.includes('/dm/' + id), U.B.id) })
  await go('#/me')
  await T('بروفايلي: ترس + محفظة + متجر', async () => (await pc.locator('.up-gear').count()) === 1 && (await pc.locator('.up-tile').count()) === 2)
  await T('بروفايلي: مفيش زرار تعديل ولا بروفايلي للناس ولا القبيلة', async () => { const t = await pc.locator('.up').innerText(); return !/تعديل البروفايل|بروفايلي للناس|القبيلة/.test(t) })
  await T('المحفظة تفتح', async () => { await pc.click('.up-tile-wallet'); await pc.waitForTimeout(1000); const ok = await pc.locator('.sheet').count() > 0; await close(); return ok })
  await T('الترس يودّي الإعدادات وفيها تعديل + بروفايلي زي الناس', async () => { await pc.click('.up-gear'); await pc.waitForTimeout(1500); const t = await pc.locator('main').innerText(); return /تعديل بياناتي/.test(t) && /بروفايلي زي ما الناس شايفاه/.test(t) })
  await T('صفحة التعديل فيها الغلاف', async () => { await go('#/profile'); return (await pc.locator('.cover-edit').count()) > 0 })
  await T('الرصيد ماتغيرش', async () => sq(`select coins from wallets where id='${U.A.id}'`) === coinsBefore)
  const { p: pa } = await login(b, U.A)
  await pa.evaluate((h) => { location.hash = h }, '#/u/' + U.B.id); await pa.waitForTimeout(2500)
  await T('فك الارتباط متاح من ⋯ في بروفايل الشريك', async () => { await pa.click('.up-act-sq'); await pa.waitForTimeout(800); return /فك الارتباط/.test(await pa.locator('.pv3-more').innerText()) })
  await T('الارتباط لسه موجود (مادوسناش)', async () => sq(`select partner from perks where id='${U.A.id}'`) === U.B.id)
  for (const r of res) console.log(r.join(' | '))
  console.log('TOTAL', res.filter((r) => r[0] === 'PASS').length + '/' + res.length, 'pageErrors', JSON.stringify(pc.errs), 'prod-blocked', pc.prod)
  await b.close()
})().catch((e) => { console.error(e); process.exit(1) })
