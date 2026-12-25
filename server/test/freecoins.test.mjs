// 🪙 مستوى الكوينز المجانية: الافتراضي «زي ما هي»، المالية بتغيّره، وبيأثر على الترحيب وهدايا التسجيل بس (مش الأرصدة)
// PB محلي بس: PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid أدمن> node server/test/freecoins.test.mjs
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
async function api(path, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null
  try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const login = async (id) => { const r = await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } }); return { id: r.j.record.id, token: r.j.token } }
const tag = Date.now().toString(36)
const A = await login(process.env.ADMIN_ID)
const wal = async (u) => (await api('/api/collections/wallets/records/' + u.id, { token: su })).j
const set = (u, level) => api('/api/kemet/free', { method: 'POST', token: u.token, body: { level } })
const start = (await api('/api/kemet/free', { token: A.token })).j.level
const fresh = async (k) => { const u = await login('fc' + k + tag); await api('/api/kemet/wallet', { method: 'POST', token: u.token }); return u }

await t('default is «full»: welcome 300 and day-1 gift 50 (internal)', async () => {
  ok((await set(A, 'full')).status === 200)
  const U = await fresh('a')
  ok((await api('/api/kemet/free', { token: U.token })).j.mul === 1)
  ok((await wal(U)).coins === 300, 'welcome ' + (await wal(U)).coins)
  const d = await api('/api/kemet/daily', { method: 'POST', token: U.token })
  ok(d.status === 200 && d.j.reward === 50, JSON.stringify(d.j))
})
await t('members cannot change it; bad values refused', async () => {
  const U = await fresh('b')
  ok([400, 403].includes((await set(U, 'quarter')).status))
  ok((await set(A, 'zero')).status === 400)
})
await t('«half»: new member welcome 150, day-1 gift 25; existing balances untouched', async () => {
  const old = await fresh('c'); const before = (await wal(old)).coins
  ok((await set(A, 'half')).status === 200)
  ok((await wal(old)).coins === before, 'old balance unchanged')
  const U = await fresh('d')
  ok((await wal(U)).coins === 150, 'welcome ' + (await wal(U)).coins)
  const d = await api('/api/kemet/daily', { method: 'POST', token: U.token })
  ok(d.j.reward === 25, JSON.stringify(d.j))
})
await t('«quarter»: welcome 75; audit has the change', async () => {
  ok((await set(A, 'quarter')).status === 200)
  const U = await fresh('e')
  ok((await wal(U)).coins === 75, 'welcome ' + (await wal(U)).coins)
  const au = (await api(`/api/collections/audit/records?perPage=5&sort=-created&filter=${encodeURIComponent("kind='money'")}`, { token: su })).j.items.map((x) => x.action)
  ok(au.some((a) => a.includes('الكوينز المجانية: النص ← الربع')), au.join(' | '))
})
await set(A, start || 'full')
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
