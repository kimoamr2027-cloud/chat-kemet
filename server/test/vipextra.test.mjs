// 👑 VIP7 وVIP8: مقفولين افتراضياً، الإدارة بتفتحهم، والشراء بيخصم السعر الصح
// PB محلي بس: PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid أدمن> node server/test/vipextra.test.mjs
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
const login = async (id) => { const r = await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } }); await api('/api/kemet/wallet', { method: 'POST', token: r.j.token }); return { id: r.j.record.id, token: r.j.token } }
const tag = Date.now().toString(36)
const A = await login(process.env.ADMIN_ID)
const U = await login('vxU' + tag), F = await login('vxF' + tag)
const wal = async (u) => (await api('/api/collections/wallets/records/' + u.id, { token: su })).j
const give = async (u, n) => { const w = await wal(u); await api('/api/collections/wallets/records/' + u.id, { method: 'PATCH', token: su, body: { coins: w.coins + n } }) }
const extra = (u, body) => api('/api/kemet/vip/extra', body ? { method: 'POST', token: u.token, body } : { token: u.token })
const buy = (u, level, to) => api('/api/kemet/vip/buy', { method: 'POST', token: u.token, body: { level, to: to || '' } })
const before = (await extra(A)).j

await t('closed by default: members cannot buy VIP7/VIP8', async () => {
  await extra(A, { on7: false, on8: false })
  const e = (await extra(U)).j
  ok(e.on7 === false && e.on8 === false, JSON.stringify(e))
  await give(U, 30000)
  const r = await buy(U, 7)
  ok(r.status === 400 && /مش متاح/.test(r.j?.message || ''), JSON.stringify(r))
  ok((await buy(U, 8)).status === 400)
  ok((await buy(U, 9)).status === 400, 'level 9 rejected')
})
await t('only admin/content staff can open them', async () => {
  ok((await extra(U, { on7: true })).status === 403)
  ok((await extra(U)).j.on7 === false)
})
await t('admin opens VIP7 → member buys it for 18000, VIP8 stays closed', async () => {
  ok((await extra(A, { on7: true })).j.on7 === true)
  const c0 = (await wal(U)).coins
  const r = await buy(U, 7)
  ok(r.status === 200 && r.j.level === 7, JSON.stringify(r))
  ok((await wal(U)).coins === c0 - 18000, 'charged 18000')
  ok((await buy(U, 8)).status === 400, 'VIP8 still closed')
  const v = (await api('/api/collections/vips/records/' + U.id, { token: su })).j
  ok(v.level === 7 && v.owned['7'] > Date.now(), JSON.stringify(v))
})
await t('VIP8 open: gift to a friend + wearing a lower owned level works', async () => {
  ok((await extra(A, { on8: true })).j.on8 === true)
  await give(U, 25000)
  const c0 = (await wal(U)).coins
  ok((await buy(U, 8, F.id)).status === 200)
  ok((await wal(U)).coins === c0 - 25000)
  ok((await api('/api/collections/vips/records/' + F.id, { token: su })).j.level === 8)
  await give(U, 1000); ok((await buy(U, 1)).status === 200)
  const w = await api('/api/kemet/vip/wear', { method: 'POST', token: U.token, body: { level: 1 } }); ok(w.status === 200, JSON.stringify(w))
  const w2 = await api('/api/kemet/vip/wear', { method: 'POST', token: U.token, body: { level: 7 } }); ok(w2.status === 200 && w2.j.level === 7, JSON.stringify(w2))
})
await t('admin can grant VIP8 directly', async () => {
  const r = await api('/api/kemet/vip/grant', { method: 'POST', token: A.token, body: { uid: F.id, level: 8, days: 5 } })
  ok(r.status === 200 && r.j.level === 8, JSON.stringify(r))
})
await extra(A, { on7: before.on7, on8: before.on8 })
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
