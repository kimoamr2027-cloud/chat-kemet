// 🎁 هدية كل يوم بعد الـ٧ أيام: مقفولة افتراضياً، والمالك/المالية بس بيحدد رقمها
// PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid أدمن> node server/test/dailyafter.test.mjs
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
const SU = { identity: process.env.SU_EMAIL || 'su@test.local', password: process.env.SU_PASS || 'SuperPass123!' }
const ADMIN = process.env.ADMIN_ID
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
const api = async (p, { method = 'GET', token, body } = {}) => { const r = await fetch(PB + p, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined }); let j = null; try { j = await r.json() } catch {}; return { status: r.status, j } }
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: SU })).j.token
const tag = Date.now().toString(36)
const login = async (id) => (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
const OC = async (a) => (await api('/api/kemet/oc/pin', { method: 'POST', token: a.token, body: { pin: '135790' } })).j?.token
const A = await login(ADMIN), M = await login('old' + tag), N = await login('new' + tag)
await OC(A)
const coins = async (uid) => (await api(`/api/collections/wallets/records/${uid}`, { token: su })).j?.coins
// العضو القديم: اتسجّل من ٢٠ يوم
const ago = new Date(Date.now() - 20 * 86400000).toISOString().replace('T', ' ')
for (const [u, nm] of [[M, 'قديم'], [N, 'جديد']]) await api(`/api/collections/users/records/${u.record.id}`, { method: 'PATCH', token: su, body: { name: nm + tag.slice(-4), gender: 'male' } })
const sqlite = process.env.DB
if (sqlite) { const { execFileSync } = await import('node:child_process'); execFileSync('sqlite3', [sqlite, `update users set created='${ago}' where id='${M.record.id}'`]) }
const setN = (tok, n) => api('/api/kemet/free/daily', { method: 'POST', token: tok, body: { n } })
let before = null
await t('off by default (or reset to 0): old member (day 20) gets nothing', async () => {
  before = (await api('/api/kemet/free', { token: A.token })).j.after
  ok((await setN(A.token, 0)).status === 200)
  await api('/api/kemet/wallet', { method: 'POST', token: M.token })
  const r = await api('/api/kemet/daily', { method: 'POST', token: M.token }); ok(r.status === 400 && /خلصت/.test(r.j.message), JSON.stringify(r.j))
})
await t('members cannot set it; bad numbers refused', async () => {
  ok((await setN(M.token, 100)).status === 403)
  for (const n of [-1, 1.5, 5001, 'x']) ok((await setN(A.token, n)).status === 400, 'n=' + n)
})
await t('owner sets 100 → old member gets exactly 100 once a day (not scaled), shown in /free', async () => {
  ok((await setN(A.token, 100)).j.after === 100)
  ok((await api('/api/kemet/free', { token: M.token })).j.after === 100)
  const c0 = await coins(M.record.id)
  const r = await api('/api/kemet/daily', { method: 'POST', token: M.token }); ok(r.status === 200 && r.j.reward === 100, JSON.stringify(r.j))
  ok((await coins(M.record.id)) - c0 === 100, 'wallet')
  const r2 = await api('/api/kemet/daily', { method: 'POST', token: M.token }); ok(r2.status === 400 && /النهارده/.test(r2.j.message), JSON.stringify(r2.j))
})
await t('new member (day 1) still gets the normal sign-up gift, not the daily amount', async () => {
  await api('/api/kemet/wallet', { method: 'POST', token: N.token })
  const r = await api('/api/kemet/daily', { method: 'POST', token: N.token }); ok(r.status === 200 && r.j.reward > 0 && r.j.reward !== 100, JSON.stringify(r.j))
})
await setN(A.token, before || 0)
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
