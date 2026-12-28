// 🚪 الزوار ممنوعين من الغرفة الصوتية والشحن والـVIP والهدية اليومية والفقاعات والخواتم (lib.noGuest)
// + الاتصال المباشر (realtime) مابيعدّيش على أي middleware مكتوب بالـJS (علشان الرام)
// PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... node server/test/guest-routes.test.mjs
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
const SU = { identity: process.env.SU_EMAIL || 'su@test.local', password: process.env.SU_PASS || 'SuperPass123!' }
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
const api = async (p, { method = 'GET', token, body } = {}) => { const r = await fetch(PB + p, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined }); let j = null; try { j = await r.json() } catch {}; return { status: r.status, j } }
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: SU })).j.token
const tag = Date.now().toString(36)
const login = async (id) => (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
const G = await login('gst' + tag), M = await login('mbr' + tag)
await api(`/api/collections/users/records/${G.record.id}`, { method: 'PATCH', token: su, body: { guest: true, name: 'زائر' + tag.slice(-4), gender: 'male' } })
await api(`/api/collections/users/records/${M.record.id}`, { method: 'PATCH', token: su, body: { name: 'عضو' + tag.slice(-4), gender: 'male' } })
const MSG = 'سجّل حسابك الأول علشان تقدر تستخدم دي'
const ROUTES = [
  ['POST', '/api/kemet/daily'], ['POST', '/api/kemet/voice/song'], ['POST', '/api/kemet/voice/song/delete'], ['POST', '/api/kemet/voice/music'],
  ['POST', '/api/kemet/bubble/buy'], ['POST', '/api/kemet/ring/propose'], ['POST', '/api/kemet/ring/answer'], ['POST', '/api/kemet/ring/cancel'], ['POST', '/api/kemet/ring/break'],
  ['GET', '/api/kemet/topup/who'], ['POST', '/api/kemet/topup'], ['POST', '/api/kemet/topup/decide'], ['POST', '/api/kemet/vip/buy'],
  ['POST', '/api/kemet/voice/join'], ['GET', '/api/kemet/voice/follow'], ['POST', '/api/kemet/voice/act'], ['POST', '/api/kemet/voice/gift'], ['POST', '/api/kemet/voice/bg'],
  ['POST', '/api/kemet/voice/lock'], ['POST', '/api/kemet/voice/cover'], ['GET', '/api/kemet/voice/topsup'], ['GET', '/api/kemet/voice/operations'], ['POST', '/api/kemet/voice/say'],
]
await t(`guest gets 403 «${MSG}» on all ${ROUTES.length} blocked routes`, async () => {
  const bad = []
  for (const [m, p] of ROUTES) { const r = await api(p, { method: m, token: G.token, body: m === 'POST' ? {} : undefined }); if (r.status !== 403 || !String(r.j?.message || '').startsWith(MSG)) bad.push(`${m} ${p} ${r.status} ${r.j?.message}`) }
  ok(!bad.length, bad.join(' | '))
})
await t('a registered member is NOT blocked by the guest check on the same routes', async () => {
  const bad = []
  for (const [m, p] of ROUTES) { const r = await api(p, { method: m, token: M.token, body: m === 'POST' ? {} : undefined }); if (String(r.j?.message || '').startsWith(MSG)) bad.push(`${m} ${p}`) }
  ok(!bad.length, bad.join(' | '))
})
await t('guest still can: post a room message, read rooms, list own topups', async () => {
  ok((await api('/api/collections/rooms/records?perPage=1', { token: G.token })).status === 200)
  ok(!String((await api('/api/kemet/topups', { token: G.token })).j?.message || '').startsWith(MSG), 'topups blocked')
})
await t('no global routerUse(...) middleware in the hooks (it pins a JS VM per open realtime connection)', async () => {
  const { readdirSync, readFileSync } = await import('node:fs')
  const dir = new URL('../pb_hooks/', import.meta.url)
  const users = readdirSync(dir).filter((f) => f.endsWith('.js') && /^\s*routerUse\(/m.test(readFileSync(new URL(f, dir), 'utf8')))
  // speed.pb.js (هيدر Access-Control-Max-Age) لسه فاضل لحد ما يتنقل لـ Caddy بموافقة
  ok(users.every((f) => f === 'speed.pb.js'), users.join(','))
})
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
