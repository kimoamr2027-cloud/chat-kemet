// 🌳 مهرجان الغابة — اختبار السيرفر على PocketBase محلي بس
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/forest.test.mjs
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
new Function('module', 'require', '__hooks', readFileSync(new URL('../pb_hooks/forestlib.js', import.meta.url), 'utf8'))(mod, () => ({}), '')
const F = mod.exports
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male' } })
  return { id, token: a.token }
}
const A = await login(process.env.ADMIN_ID, 'المالك')
const U = await login('ffa' + tag, 'ثعلب'), V = await login('ffb' + tag, 'أرنب'), W = await login('ffc' + tag, 'متفرج')
const gc = (on) => api('/api/kemet/gamecenter/admin', { method: 'POST', token: A.token, body: { id: 'forest-festival', on } })
const st = (u) => api('/api/kemet/forest/state', { token: u.token })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const key = () => 'k' + Math.random().toString(36).slice(2, 14)
const bet = async (u, animal, chip, extra = {}) => { await wait(70); return api('/api/kemet/forest/predict', { method: 'POST', token: u.token, body: { animal, chip, key: key(), ...extra } }) }
const bal = async (u) => (await api(`/api/collections/ff_wallets/records/${u.id}`, { token: su })).j?.balance
const setBal = (u, balance) => api(`/api/collections/ff_wallets/records/${u.id}`, { method: 'PATCH', token: su, body: { balance } })
// نتحكم في الوقت: الجولة الحالية تبدأ من offsetMs فات، برقم جولة جديد كل مرة (للاختبار بس، بالـ superuser)
let K = Math.floor(Date.now() / 10)
async function at(offsetMs, extra = {}) {
  K += 1000
  const data = { cur: { ...F.cleanSet({}), start: Date.now() - offsetMs, k0: K, v: 1, ...extra }, paused: false }
  const r = await api('/api/collections/config/records/forestcfg', { token: su })
  if (r.status === 200) await api('/api/collections/config/records/forestcfg', { method: 'PATCH', token: su, body: { data } })
  else await api('/api/collections/config/records', { method: 'POST', token: su, body: { id: 'forestcfg', data } })
  await wait(50)
  return K
}
const SEL = 15000, REV = 4000
const post = async (path, o) => { await wait(70); return api(path, o) }
// نفس الجولة k بس كأن الوقت عدّى offsetMs من بدايتها (بنحرك الإعدادات ومواعيد الجولة المتسجلة مع بعض)
async function move(k, offsetMs) {
  const start = Date.now() - offsetMs
  await api('/api/collections/config/records/forestcfg', { method: 'PATCH', token: su, body: { data: { cur: { ...F.cleanSet({}), start, k0: k, v: 1 }, paused: false } } })
  const r = (await api(`/api/collections/ff_rounds/records?filter=${encodeURIComponent(`k=${k}`)}`, { token: su })).j.items[0]
  if (r) await api(`/api/collections/ff_rounds/records/${r.id}`, { method: 'PATCH', token: su, body: { opens_at: start, locks_at: start + SEL, reveal_at: start + SEL + REV, ends_at: start + SEL + REV + 6000 } })
}

await t('pure rules: 10 outcomes, weights 100, every multiplier and both groups', async () => {
  ok(F.OUTCOMES.length === 10 && F.OUTCOMES.reduce((a, o) => a + F.WEIGHTS[o], 0) === 100)
  const all = {}; F.ANIMALS.forEach((a) => { all[a] = 1000 })
  F.ANIMALS.forEach((a) => ok(F.payout(all, a).total === 1000 * F.MULT[a], a))
  ok(F.payout(all, 'wild').total === 1000 * (10 + 15 + 25 + 45))
  ok(F.payout(all, 'leaf').total === 1000 * 20)
  ok(F.payout({}, 'lion').total === 0)
})
await t('game is hidden from members while off (admin can test)', async () => {
  await gc(false); await at(1000)
  ok((await st(U)).status === 400, 'member blocked'); ok((await st(A)).status === 200, 'admin ok')
  await gc(true)
})
await t('snapshot: new wallet 100,000, OPEN round with server times and published odds', async () => {
  await at(1000)
  const r = await st(U); ok(r.status === 200, JSON.stringify(r.j))
  const s = r.j
  ok(s.wallet.balance === 100000, 'balance'); ok(s.round.status === 'OPEN' && s.round.result === null, 'open')
  ok(s.round.locks_at - s.round.opens_at === SEL && s.round.reveal_at - s.round.locks_at === REV, 'times')
  ok(Math.abs(s.now - Date.now()) < 3000, 'server clock'); ok(s.cfg.probs.lion === 0.01, 'odds')
})
await t('one debit per request; the same key retried does not debit again', async () => {
  const k1 = key()
  const a = await api('/api/kemet/forest/predict', { method: 'POST', token: U.token, body: { animal: 'lion', chip: 1000, key: k1 } })
  const b = await api('/api/kemet/forest/predict', { method: 'POST', token: U.token, body: { animal: 'lion', chip: 1000, key: k1 } })
  ok(a.status === 200 && b.status === 200 && b.j.dup, JSON.stringify(b.j))
  ok(await bal(U) === 99000, 'balance ' + await bal(U))
})
await t('wrong amount, unknown animal, missing key and low balance are refused without debit', async () => {
  ok((await bet(U, 'lion', 2000)).status === 400); ok((await bet(U, 'dragon', 1000)).status === 400)
  ok((await api('/api/kemet/forest/predict', { method: 'POST', token: U.token, body: { animal: 'fox', chip: 1000 } })).status === 400)
  ok((await bet(U, 'lion', 1000.5)).status === 400)
  await st(V); await setBal(V, 3000); ok((await bet(V, 'fox', 5000)).status === 400, 'low balance')
  ok(await bal(U) === 99000 && await bal(V) === 3000)
})
await t('reconnect: a fresh snapshot restores my allocation', async () => {
  await bet(U, 'lion', 5000); await bet(U, 'fox', 10000)
  const s = (await st(U)).j; ok(s.alloc.lion === 6000 && s.alloc.fox === 10000, JSON.stringify(s.alloc))
})
await t('cancel before lock refunds everything', async () => {
  const c = await post('/api/kemet/forest/cancel', { method: 'POST', token: U.token, body: { key: key() } })
  ok(c.status === 200 && c.j.back === 16000, JSON.stringify(c.j)); ok(await bal(U) === 100000)
})
await t('timer end: no bets or cancel after locks_at, result hidden until reveal', async () => {
  await at(1000); await setBal(U, 100000); ok((await bet(U, 'deer', 1000)).status === 200)
  const k = K; await move(k, SEL + 500)
  ok((await bet(U, 'deer', 1000)).status === 400, 'bet after lock')
  ok((await post('/api/kemet/forest/cancel', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'cancel after lock')
  const s = (await st(U)).j; ok(s.round.round_id === k && s.round.status === 'LOCKED' && s.round.result === null, JSON.stringify(s.round))
  ok(await bal(U) === 99000, 'no early payout')
  await move(k, SEL + REV + 500); await st(U) // نخلّص الجولة دي علشان ماتأثرش على اللي بعدها
})
await t('settlement: balance = before − staked + Σ(alloc × multiplier), once; non-player untouched', async () => {
  const k = await at(1000)
  await st(U); await st(V); await st(W); await setBal(U, 100000); await setBal(V, 100000); await setBal(W, 100000)
  const alloc = { fox: 1000, wolf: 5000, tiger: 1000, lion: 1000, squirrel: 10000, deer: 1000, sheep: 5000, rabbit: 1000 }
  for (const a in alloc) ok((await bet(U, a, alloc[a])).status === 200, a)
  ok((await bet(V, 'rabbit', 50000)).status === 200)
  await move(k, SEL + REV + 500)
  const s = (await st(U)).j, res = s.round.result
  ok(s.round.round_id === k && F.OUTCOMES.includes(res), JSON.stringify(s.round))
  const staked = Object.values(alloc).reduce((a, b) => a + b, 0), want = 100000 - staked + F.payout(alloc, res).total
  ok(await bal(U) === want, `U ${await bal(U)} want ${want} (${res})`)
  ok(s.mine.won === F.payout(alloc, res).total, 'mine')
  ok(await bal(V) === 50000 + F.payout({ rabbit: 50000 }, res).total, 'V')
  for (let i = 0; i < 3; i++) await st(V)
  ok(await bal(U) === want, 'no double settlement')
  const wins = (await api(`/api/collections/ff_ledger/records?filter=${encodeURIComponent(`uid='${U.id}' && kind='win' && k=${k}`)}`, { token: su })).j
  ok(wins.totalItems <= 1, 'one win row')
  ok(await bal(W) === 100000, 'non-player unchanged')
  const r = (await api(`/api/collections/ff_rounds/records?filter=${encodeURIComponent(`k=${k}`)}`, { token: su })).j.items[0]
  ok(r.status === 'SETTLED' && r.players === 2 && r.staked === staked + 50000, JSON.stringify(r))
})
await t('pause before settlement refunds the open round (VOID with a reason), resume works', async () => {
  await at(1000); await setBal(U, 100000)
  ok((await bet(U, 'tiger', 10000)).status === 200); ok(await bal(U) === 90000)
  const p = await api('/api/kemet/forest/admin', { method: 'POST', token: A.token, body: { paused: true } })
  ok(p.status === 200 && p.j.paused, JSON.stringify(p.j)); ok(await bal(U) === 100000, 'refunded')
  ok((await bet(U, 'tiger', 1000)).status === 400, 'no bets while paused')
  const r = (await api(`/api/collections/ff_rounds/records?filter=${encodeURIComponent(`k=${K}`)}`, { token: su })).j.items[0]
  ok(r.status === 'VOID' && r.note, JSON.stringify(r))
  ok((await api('/api/kemet/forest/admin', { method: 'POST', token: A.token, body: { paused: false } })).j.paused === false)
})
await t('free refill only below 1,000 and with no open allocation', async () => {
  await at(1000); await setBal(U, 5000)
  ok((await post('/api/kemet/forest/refill', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'too rich')
  await setBal(U, 1000); ok((await bet(U, 'fox', 1000)).status === 200)
  ok((await post('/api/kemet/forest/refill', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'open bet')
  await post('/api/kemet/forest/cancel', { method: 'POST', token: U.token, body: { key: key() } }); await setBal(U, 500)
  const r = await post('/api/kemet/forest/refill', { method: 'POST', token: U.token, body: { key: key() } })
  ok(r.status === 200 && await bal(U) === 100000, JSON.stringify(r.j))
})
await t('history lists my ledger; wallet endpoint; members cannot reach admin', async () => {
  const h = (await api('/api/kemet/forest/history', { token: U.token })).j
  ok(Array.isArray(h) && h.some((x) => x.kind === 'refill') && h.some((x) => x.kind === 'bet'))
  ok((await api('/api/kemet/forest/wallet', { token: U.token })).j.balance === 100000)
  ok((await api('/api/kemet/forest/admin', { token: U.token })).status === 403)
  ok((await api('/api/collections/ff_wallets/records', { token: U.token })).status !== 200 || (await api('/api/collections/ff_wallets/records', { token: U.token })).j.items.length === 0, 'no direct access')
})
await t('admin settings apply from the next round with a new config version', async () => {
  await at(1000)
  const r = await api('/api/kemet/forest/admin', { method: 'POST', token: A.token, body: { set: { sel: 20 } } })
  ok(r.status === 200 && r.j.next && r.j.next.sel === 20 && r.j.next.k0 === K + 1 && r.j.next.v === 2, JSON.stringify(r.j.next))
  const s = (await st(U)).j; ok(s.cfg.sel === 15 && s.cfg.next.k === K + 1, 'current round unchanged')
  const bad = await api('/api/kemet/forest/admin', { method: 'POST', token: A.token, body: { set: { weights: { ...F.WEIGHTS, lion: 50 } } } })
  ok(bad.status === 400, 'weights must sum to 100')
})
await at(1000)
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
