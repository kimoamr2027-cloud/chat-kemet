// 🎙🏛 ترتيب وإخفاء الموجات والخلفيات — اختبار السيرفر على PocketBase محلي بس
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid الأدمن> node server/test/shopcat.test.mjs
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m)) }
async function api(p, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + p, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null; try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male', guest: false } })
  return { id, token: a.token }
}
const A = await login(process.env.ADMIN_ID, 'الأدمن')
const M = await login(('scm' + tag + '000000000000').slice(0, 15), 'عضو ' + tag.slice(-3))
// نبدأ من غير طابور قديم (محلي بس)
const reset = () => api('/api/kemet/admin/shopcat', { method: 'POST', token: A.token, body: {} })
// العضو محتاج كوينز علشان يشتري (محلي بس)
const coins = async (n) => { const w = await api(`/api/collections/wallets/records/${M.id}`, { token: su }); if (w.status === 200) await api(`/api/collections/wallets/records/${M.id}`, { method: 'PATCH', token: su, body: { coins: n } }); else await api('/api/collections/wallets/records', { method: 'POST', token: su, body: { id: M.id, coins: n } }) }
await reset()
await t('member cannot change or see admin view; can read public order', async () => {
  ok((await api('/api/kemet/admin/shopcat', { method: 'POST', token: M.token, body: { wave: { hidden: ['gold'] } } })).status === 403, 'post')
  ok((await api('/api/kemet/admin/shopcat', { token: M.token })).status === 403, 'admin get')
  const r = await api('/api/kemet/shopcat', { token: M.token })
  ok(r.status === 200 && Array.isArray(r.j.wave.hidden) && Array.isArray(r.j.theme.order), r.j)
})
await t('admin saves order + hidden; unknown ids dropped', async () => {
  const r = await api('/api/kemet/admin/shopcat', { method: 'POST', token: A.token, body: { wave: { hidden: ['nile', 'bogus'], order: ['fire', 'gold', 'fire', 'x'] }, theme: { hidden: [], order: ['giza'] } } })
  ok(r.status === 200 && JSON.stringify(r.j.cat.wave) === JSON.stringify({ hidden: ['nile'], order: ['fire', 'gold'] }) && r.j.cat.theme.order[0] === 'giza', r.j)
  const g = await api('/api/kemet/admin/shopcat', { token: A.token })
  ok(g.status === 200 && typeof g.j.owners.wave === 'object', g.j)
})
await t('hidden wave cannot be bought; visible one still can (same price)', async () => {
  await coins(20000)
  const h = await api('/api/kemet/item/buy', { method: 'POST', token: M.token, body: { kind: 'wave', id: 'nile' } })
  ok(h.status === 400, h.j)
  const v = await api('/api/kemet/item/buy', { method: 'POST', token: M.token, body: { kind: 'wave', id: 'gold' } })
  ok(v.status === 200, v.j)
  const w = await api(`/api/collections/wallets/records/${M.id}`, { token: su })
  ok(w.j.coins === 14000, 'price unchanged 6000, coins=' + w.j.coins)
})
await t('owner keeps wearing after it gets hidden; owners count shows it', async () => {
  await api('/api/kemet/admin/shopcat', { method: 'POST', token: A.token, body: { wave: { hidden: ['gold'] } } })
  const r = await api('/api/kemet/item/wear', { method: 'POST', token: M.token, body: { kind: 'wave', id: 'gold' } })
  ok(r.status === 200, r.j)
  const g = await api('/api/kemet/admin/shopcat', { token: A.token })
  ok((g.j.owners.wave.gold || 0) >= 1, g.j.owners)
})
await t('admin can still gift a hidden item', async () => {
  const r = await api('/api/kemet/item/buy', { method: 'POST', token: A.token, body: { kind: 'wave', id: 'gold', to: M.id } })
  ok(r.status === 200, r.j)
})
await reset()
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
