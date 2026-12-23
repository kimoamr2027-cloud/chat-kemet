// 🍲 فود رويال — اختبار السيرفر على PocketBase محلي بس
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/food.test.mjs
import { readFileSync } from 'node:fs'
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function api(path, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null; try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const mod = { exports: {} }
new Function('module', 'require', '__hooks', readFileSync(new URL('../pb_hooks/foodlib.js', import.meta.url), 'utf8'))(mod, (p) => (p.endsWith('securerand.js') ? { random: Math.random } : {}), '')
const F = mod.exports
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male' } })
  await api('/api/kemet/wallet', { method: 'POST', token: a.token })
  return { id, token: a.token }
}
const A = await login(process.env.ADMIN_ID, 'المالك')
const P = []; for (let i = 0; i < 8; i++) P.push(await login('fd' + i + tag, 'شيف ' + (i + 1)))
const st = (u) => api('/api/kemet/food/state', { token: u.token }).then((r) => r.j)
const pick = (u, f, k) => api('/api/kemet/food/pick', { method: 'POST', token: u.token, body: { f, ...(k != null ? { k } : {}) } })
const gc = (on) => api('/api/kemet/gamecenter/admin', { method: 'POST', token: A.token, body: { id: 'food-royale', on } })
const wallet = (u) => api(`/api/collections/wallets/records/${u.id}`, { token: su }).then((r) => r.j)
// نتحكم في الوقت: نخلي الجولة الحالية في لحظة معينة (للاختبار بس، بالـ superuser)
async function at(offsetMs, k0) {
  const r = await api('/api/collections/config/records/foodcfg', { token: su })
  const d = r.status === 200 ? r.j.data : {}
  const cur = { ...F.cleanSet(d.cur || {}), start: Date.now() - offsetMs, k0 }
  const data = { cur }
  if (r.status === 200) await api('/api/collections/config/records/foodcfg', { method: 'PATCH', token: su, body: { data } })
  else await api('/api/collections/config/records', { method: 'POST', token: su, body: { id: 'foodcfg', data } })
}
const K = 500000 + Math.floor(Math.random() * 100000)

await t('math: published probabilities sum to 100%, events off by default, rarer = higher multiplier', async () => {
  const s = F.cleanSet({}), p = F.probs(s), sum = Object.values(p.foods).reduce((a, b) => a + b, 0) + p.salad + p.pizza
  ok(Math.abs(sum - 1) < 1e-9 && p.salad === 0 && p.pizza === 0)
  ok(p.foods.lobster < p.foods.fish && p.foods.fish < p.foods.shrimp && p.foods.shrimp < p.foods.steak && p.foods.steak < p.foods.onion)
  const e = F.cleanSet({ salad: { on: true, p: 2 }, pizza: { on: true, p: 1 } }), q = F.probs(e)
  ok(Math.abs(Object.values(q.foods).reduce((a, b) => a + b, 0) + q.salad + q.pizza - 1) < 1e-9 && q.salad === 0.02)
  const cnt = {}; for (let i = 0; i < 100000; i++) { const r = F.draw(e); cnt[r.f] = (cnt[r.f] || 0) + 1 }
  ok(Math.abs(cnt.salad / 1e5 - 0.02) < 0.004 && Math.abs(cnt.lobster / 1e5 - q.foods.lobster) < 0.003, JSON.stringify(cnt))
  ok(F.mulFor('onion', { f: 'salad', ev: 'salad' }) === 5 && F.mulFor('lobster', { f: 'pizza', ev: 'pizza' }) === 45 && F.mulFor('onion', { f: 'pizza', ev: 'pizza' }) === 0 && F.mulFor('fish', { f: 'fish', ev: '' }) === 25 && F.mulFor('fish', { f: 'shrimp', ev: '' }) === 0)
})
await gc(false)
await t('game OFF → picks refused', async () => { await at(3000, K); const r = await pick(P[0], 'fish'); ok(r.status === 400 && /مش متاحة/.test(r.j.message), JSON.stringify(r.j)) })
await gc(true)
let R1
await t('selection phase: synced round, all 8 symbols pickable, change allowed, counts public, no coins touched', async () => {
  await at(3000, K)
  const w0 = await wallet(P[0])
  const s = await st(P[0]); ok(s.phase === 'select' && s.k === K && s.selEnd - s.now > 15000, s.phase + ' ' + s.k)
  for (let i = 0; i < 8; i++) { const r = await pick(P[i], F.FOODS[(i + 1) % 8], K); ok(r.status === 200, JSON.stringify(r.j)) }
  await sleep(200); ok((await pick(P[0], F.FOODS[0], K)).j.mine === 'lobster', 'change pick')
  const v = await st(P[3]); ok(v.players === 8 && v.counts.lobster === 2 && v.counts.fish === 0 && v.people.length === 8 && v.mine === F.FOODS[4], JSON.stringify(v.counts))
  ok(v.res === null, 'result visible during selection')
  const pub = await api('/api/collections/config/records/food', { token: P[1].token })
  ok(pub.status !== 200 || !(pub.j.data.res || []).some((r) => r.k === K), 'result stored early')
  const kv = await api('/api/collections/owner_kv/records/food', { token: P[1].token }); ok(kv.status === 403 || kv.status === 404)
  const w = await wallet(P[0]); ok(w.coins === w0.coins && w.lucky === w0.lucky, 'coins touched')
  ok((await pick(P[0], 'pizza', K)).status === 400 && (await pick(P[0], 'fish', K - 1)).status === 400)
})
await t('rate limit + duplicate taps are harmless (same pick)', async () => {
  await sleep(200)
  const rs = await Promise.all([pick(P[1], 'steak'), pick(P[1], 'steak'), pick(P[1], 'steak')])
  ok(rs.some((r) => r.status === 200) && rs.some((r) => /بالراحة/.test(r.j?.message || '')), rs.map((r) => r.status).join())
  await sleep(200); await pick(P[1], F.FOODS[2], K)
})
await t('lock: picks refused; result drawn once, exactly one winner, points = stake × multiplier (atomic, once)', async () => {
  const c = F.cleanSet({})
  await at((c.sel + 0.5) * 1000, K)
  const r = await pick(P[2], 'fish'); ok(r.status === 400 && /قفل/.test(r.j.message), JSON.stringify(r.j))
  await at((c.sel + c.lock + 1) * 1000, K)
  const s = await st(P[0]); ok(s.phase === 'spin' && s.res && s.res.k === K, s.phase); R1 = s.res
  for (let i = 0; i < 4; i++) await st(P[i])
  await at((c.sel + c.lock + c.spin + 1) * 1000, K)
  const v = await st(P[0]); ok(v.phase === 'show' && v.res.f === R1.f, 'same result')
  const picks = [F.FOODS[0], F.FOODS[2], F.FOODS[3], F.FOODS[4], F.FOODS[5], F.FOODS[6], F.FOODS[7], F.FOODS[0]]
  let winners = 0
  for (let i = 0; i < 8; i++) {
    const me = (await st(P[i])).me, exp = 10 * F.mulFor(picks[i], R1)
    ok(me.total === exp && me.today === exp, `P${i} ${picks[i]} vs ${R1.f}: ${me.total} != ${exp}`)
    ok(me.hist[0].k === K && me.hist[0].p === picks[i] && me.hist[0].n === exp)
    if (exp) winners++
  }
  ok(winners >= 1 && v.winners.length === Math.min(5, winners), 'winners ' + winners + ' ' + v.winners.length)
  ok(v.last[0].k === K && v.last[0].f === R1.f)
})
await t('reconnect mid-round: full state from server, my pick restored', async () => {
  await at(1000, K + 1); await pick(P[5], 'tomato')
  const a = await st(P[5]); ok(a.k === K + 1 && a.mine === 'tomato' && a.phase === 'select')
})
await t('admin: members forbidden; settings apply from NEXT round only; no outcome controls', async () => {
  ok((await api('/api/kemet/food/admin', { token: P[0].token })).status === 403)
  const a = (await api('/api/kemet/food/admin', { method: 'POST', token: A.token, body: { set: { sel: 30, stake: 20, salad: { on: true, p: 3 } }, result: 'lobster', uid: P[0].id } })).j
  ok(a.next && a.next.k0 === K + 2 && a.next.sel === 30 && a.next.stake === 20 && a.next.salad.on && a.next.salad.p === 3, JSON.stringify(a.next))
  ok(a.cur.sel === 25 && a.cur.stake === 10, 'current changed')
  const s = await st(P[0]); ok(s.k === K + 1 && s.cfg.stake === 10 && s.cfg.next.k === K + 2)
  ok(a.stats.length >= 1 && a.last.length >= 1 && Math.abs(Object.values(a.probs.foods).reduce((x, y) => x + y, 0) - 1) < 1e-9)
  ok(JSON.stringify(a).indexOf('"result":"lobster"') < 0)
})
await t('leaderboards day/week/all', async () => {
  const win = P.find((_, i) => i < 8)
  for (const p of ['day', 'week', 'all']) { const r = await api('/api/kemet/food/top?p=' + p, { token: win.token }); ok(Array.isArray(r.j.list), p) }
})
// رجوع الإعدادات الافتراضية
await api('/api/collections/config/records/foodcfg', { method: 'DELETE', token: su })
await gc(false)
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
