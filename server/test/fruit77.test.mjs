// 🍉 فروت 77 — اختبار السيرفر على PocketBase محلي بس
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/fruit77.test.mjs
import { readFileSync } from 'node:fs'
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
async function api(path, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null; try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const mod = { exports: {} }
new Function('module', 'require', '__hooks', '$security', readFileSync(new URL('../pb_hooks/fruit77lib.js', import.meta.url), 'utf8'))(mod, () => ({}), '', {})
const F = mod.exports
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male' } })
  return { id, token: a.token }
}
const A = await login(process.env.ADMIN_ID, 'المالك')
const U = await login('f7a' + tag, 'ثعلب'), V = await login('f7b' + tag, 'أرنب'), W = await login('f7c' + tag, 'متفرج')
const gc = (on) => api('/api/kemet/gamecenter/admin', { method: 'POST', token: A.token, body: { id: 'fruit-77', on } })
const st = (u) => api('/api/kemet/f77/state', { token: u.token })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const key = () => 'k' + Math.random().toString(36).slice(2, 14)
const bet = async (u, animal, chip, extra = {}) => { await wait(70); return api('/api/kemet/f77/submit', { method: 'POST', token: u.token, body: { symbol: animal, chip, key: key(), ...extra } }) }
const bal = async (u) => (await api(`/api/collections/f7_wallets/records/${u.id}`, { token: su })).j?.balance
const setBal = (u, balance) => api(`/api/collections/f7_wallets/records/${u.id}`, { method: 'PATCH', token: su, body: { balance } })
// نتحكم في الوقت: الجولة الحالية تبدأ من offsetMs فات، برقم جولة جديد كل مرة (للاختبار بس، بالـ superuser)
let K = Math.floor(Date.now() / 10)
async function at(offsetMs, extra = {}) {
  K += 1000
  const data = { cur: { ...F.cleanSet({}), start: Date.now() - offsetMs, k0: K, v: 1, ...extra }, paused: false }
  const r = await api('/api/collections/config/records/fruit77cfg', { token: su })
  if (r.status === 200) await api('/api/collections/config/records/fruit77cfg', { method: 'PATCH', token: su, body: { data } })
  else await api('/api/collections/config/records', { method: 'POST', token: su, body: { id: 'fruit77cfg', data } })
  await wait(50)
  return K
}
import { createHash } from 'node:crypto'
const SEL = 12000, SPIN = 4000
const post = async (path, o) => { await wait(70); return api(path, o) }
const R = (k) => api(`/api/collections/f7_rounds/records?filter=${encodeURIComponent(`k=${k}`)}`, { token: su }).then((r) => r.j.items[0])
async function move(k, offsetMs) {
  const start = Date.now() - offsetMs
  await api('/api/collections/config/records/fruit77cfg', { method: 'PATCH', token: su, body: { data: { cur: { ...F.cleanSet({}), start, k0: k, v: 1 }, paused: false } } })
  const r = await R(k)
  if (r) await api(`/api/collections/f7_rounds/records/${r.id}`, { method: 'PATCH', token: su, body: { opens_at: start, locks_at: start + SEL, reveal_at: start + SEL + SPIN, ends_at: start + SEL + SPIN + 5000 } })
}
const sub = (u, s, chip) => bet(u, s, chip)

await t('pure rules: 9 sectors (4/4/1), multipliers 2/2/8, odds 4/9 4/9 1/9', async () => {
  ok(F.SECTORS.length === 9 && F.SECTORS.filter((s) => s === 'seven').length === 1)
  const p = F.probabilities(F.WEIGHTS); ok(Math.abs(p.plum - 4 / 9) < 1e-12 && Math.abs(p.seven - 1 / 9) < 1e-12)
  F.SECTORS.forEach((s) => ok(F.payout({ plum: 100, melon: 500, seven: 1000 }, s) === { plum: 200, melon: 1000, seven: 8000 }[s], s))
})
await t('game is hidden from members while off (admin can test)', async () => {
  await gc(false); await at(1000)
  ok((await st(U)).status === 400, 'member blocked'); ok((await st(A)).status === 200, 'admin ok')
  await gc(true)
})
await t('snapshot: wallet 10,000, OPEN round with server times, commitment, sector hidden', async () => {
  await at(1000)
  const s = (await st(U)).j
  ok(s.wallet.balance === 10000, 'balance'); ok(s.round.status === 'OPEN' && s.round.sector === null && s.round.result === null, 'hidden')
  ok(/^[0-9a-f]{64}$/.test(s.round.commit), 'commit'); ok(s.round.locks_at - s.round.opens_at === SEL && s.round.reveal_at - s.round.locks_at === SPIN, 'times')
  ok(Math.abs(s.now - Date.now()) < 3000, 'server clock')
})
await t('one debit per request; same key retried is not charged again', async () => {
  const k1 = key()
  const a = await api('/api/kemet/f77/submit', { method: 'POST', token: U.token, body: { symbol: 'seven', chip: 100, key: k1 } })
  const b = await api('/api/kemet/f77/submit', { method: 'POST', token: U.token, body: { symbol: 'seven', chip: 100, key: k1 } })
  ok(a.status === 200 && b.j?.dup, JSON.stringify(b.j)); ok(await bal(U) === 9900)
})
await t('illegal amount, unknown symbol, missing key, low balance refused; never negative', async () => {
  ok((await sub(U, 'seven', 200)).status === 400); ok((await sub(U, 'kiwi', 100)).status === 400); ok((await sub(U, 'plum', 100.5)).status === 400)
  ok((await api('/api/kemet/f77/submit', { method: 'POST', token: U.token, body: { symbol: 'plum', chip: 100 } })).status === 400)
  await st(V); await setBal(V, 100); ok((await sub(V, 'plum', 100)).status === 200); ok((await sub(V, 'plum', 100)).status === 400, 'zero balance'); ok(await bal(V) === 0)
})
await t('reconnect: snapshot restores allocation; cancel returns all once', async () => {
  await sub(U, 'plum', 1000); await sub(U, 'plum', 500)
  const s = (await st(U)).j; ok(s.alloc.seven === 100 && s.alloc.plum === 1500, JSON.stringify(s.alloc))
  const c = await post('/api/kemet/f77/cancel', { method: 'POST', token: U.token, body: { key: key() } })
  ok(c.status === 200 && c.j.back === 1600 && await bal(U) === 10000, JSON.stringify(c.j))
  ok((await post('/api/kemet/f77/cancel', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'nothing left')
})
await t('timer: no submit/cancel/repeat after locks_at; sector sent at spin start, result after reveal', async () => {
  const k = await at(1000); await setBal(U, 10000); ok((await sub(U, 'melon', 500)).status === 200)
  await move(k, SEL + 500)
  ok((await sub(U, 'melon', 100)).status === 400, 'submit'); ok((await post('/api/kemet/f77/cancel', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'cancel')
  ok((await post('/api/kemet/f77/repeat', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'repeat')
  const s = (await st(U)).j; ok(s.round.status === 'LOCKED' && Number.isInteger(s.round.sector) && s.round.result === null, JSON.stringify(s.round))
  ok(await bal(U) === 9500, 'no early payout')
  await move(k, SEL + SPIN + 500); const s2 = (await st(U)).j
  ok(s2.round.sector === s.round.sector && s2.round.result === F.SECTORS[s.round.sector], 'pointer sector = result')
  const want = createHash('sha256').update(k + ':' + s2.round.sector + ':' + s2.round.salt).digest('hex')
  ok(s2.round.commit === want, 'commitment verifies')
})
await t('settlement: balance = before − staked + stake × multiplier, once; non-player untouched', async () => {
  const k = await at(1000)
  await st(U); await st(V); await st(W); await setBal(U, 10000); await setBal(V, 10000); await setBal(W, 10000)
  const alloc = { plum: 1000, melon: 500, seven: 100 }
  for (const s in alloc) ok((await sub(U, s, alloc[s])).status === 200, s)
  ok((await sub(V, 'seven', 5000)).status === 200)
  await move(k, SEL + SPIN + 500)
  const s = (await st(U)).j, res = s.round.result
  const want = 10000 - 1600 + F.payout(alloc, res)
  ok(await bal(U) === want, `U ${await bal(U)} want ${want} (${res})`); ok(s.mine.won === F.payout(alloc, res))
  for (let i = 0; i < 3; i++) await st(V)
  ok(await bal(V) === 5000 + F.payout({ seven: 5000 }, res), 'V'); ok(await bal(U) === want, 'no double settlement')
  ok(await bal(W) === 10000, 'non-player unchanged')
  const r = await R(k); ok(r.status === 'SETTLED' && r.players === 2 && r.staked === 6600, JSON.stringify(r))
})
await t('repeat: copies my previous round into an empty open round, all-or-nothing', async () => {
  await at(1000); await setBal(U, 10000)
  const r = await post('/api/kemet/f77/repeat', { method: 'POST', token: U.token, body: { key: key() } })
  ok(r.status === 200 && r.j.alloc.plum === 1000 && r.j.alloc.melon === 500 && r.j.alloc.seven === 100 && await bal(U) === 8400, JSON.stringify(r.j))
  ok((await post('/api/kemet/f77/repeat', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'not empty')
  await post('/api/kemet/f77/cancel', { method: 'POST', token: U.token, body: { key: key() } }); await setBal(U, 1000)
  ok((await post('/api/kemet/f77/repeat', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'balance'); ok(await bal(U) === 1000)
  ok((await post('/api/kemet/f77/repeat', { method: 'POST', token: W.token, body: { key: key() } })).status === 400, 'no history')
})
await t('pause refunds unsettled rounds (VOID + reason), resume', async () => {
  await at(1000); await setBal(U, 10000); ok((await sub(U, 'seven', 1000)).status === 200)
  const p = await api('/api/kemet/f77/admin', { method: 'POST', token: A.token, body: { paused: true } })
  ok(p.j?.paused && await bal(U) === 10000, 'refunded ' + await bal(U))
  ok((await sub(U, 'seven', 100)).status === 400, 'paused'); const r = await R(K); ok(r.status === 'VOID' && r.note)
  ok((await api('/api/kemet/f77/admin', { method: 'POST', token: A.token, body: { paused: false } })).j.paused === false)
})
await t('refill only under 100, in an open round, without picks', async () => {
  await at(1000); await setBal(U, 100)
  ok((await post('/api/kemet/f77/refill', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'not under 100')
  await setBal(U, 100); ok((await sub(U, 'plum', 100)).status === 200)
  ok((await post('/api/kemet/f77/refill', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'has picks')
  const k = K; await move(k, SEL + 500)
  ok((await post('/api/kemet/f77/refill', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'locked round')
  await at(1000); await setBal(U, 50)
  const r = await post('/api/kemet/f77/refill', { method: 'POST', token: U.token, body: { key: key() } }); ok(r.status === 200 && await bal(U) === 10000, JSON.stringify(r.j))
})
await t('history per round; members cannot reach admin or tables', async () => {
  const h = (await api('/api/kemet/f77/history', { token: U.token })).j
  ok(Array.isArray(h) && h.some((x) => x.won > 0 || x.result), JSON.stringify(h.slice(0, 2)))
  ok((await api('/api/kemet/f77/admin', { token: U.token })).status === 403)
  const d = await api('/api/collections/f7_wallets/records', { token: U.token }); ok(d.status !== 200 || d.j.items.length === 0)
})
await t('admin settings apply from the next round with a new version; bad weights refused', async () => {
  await at(1000)
  const r = await api('/api/kemet/f77/admin', { method: 'POST', token: A.token, body: { set: { sel: 15 } } })
  ok(r.j?.next?.sel === 15 && r.j.next.k0 === K + 1 && r.j.next.v === 2, JSON.stringify(r.j?.next))
  ok((await st(U)).j.cfg.sel === 12, 'current unchanged')
  ok((await api('/api/kemet/f77/admin', { method: 'POST', token: A.token, body: { set: { weights: [1, 1] } } })).status === 400)
})
await at(1000)
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
