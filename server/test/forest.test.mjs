// 🌳 مهرجان الغابة (بكوينز الشات) — اختبار السيرفر على PocketBase محلي بس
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
// 🪙 اللعب بكوينز الشات (wallets.coins) بالوحدة الداخلية — القيم ٣٣/١٦٧/٣٣٣/١٦٦٧
const W0 = async (u) => (await api(`/api/collections/wallets/records/${u.id}`, { token: su })).j
const bal = async (u) => (await W0(u))?.coins
const paidOf = async (u) => (await W0(u))?.paid
const setBal = async (u, coins, paid = 0) => { await api('/api/kemet/wallet', { method: 'POST', token: u.token }); return api(`/api/collections/wallets/records/${u.id}`, { method: 'PATCH', token: su, body: { coins, paid } }) }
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

await t('pure rules: 11 outcomes incl. storm, weights from rtp sum 1000, every animal ≤ rtp', async () => {
  ok(F.OUTCOMES.length === 11 && F.OUTCOMES.includes('storm'))
  for (const rtp of [80, 90, 97]) {
    const w = F.weightsFor(rtp), p = F.probabilities(w), ex = F.expected(w)
    ok(F.OUTCOMES.reduce((a, o) => a + w[o], 0) === 1000, 'sum ' + rtp)
    F.ANIMALS.forEach((a) => ok(ex[a] <= rtp / 100 + 1e-9 && ex[a] > rtp / 100 - 0.06, `${rtp} ${a} ${ex[a]}`))
    ok(p.storm > 0, 'storm ' + rtp)
  }
  const all = {}; F.ANIMALS.forEach((a) => { all[a] = 33 })
  F.ANIMALS.forEach((a) => ok(F.payout(all, a).total === 33 * F.MULT[a], a))
  ok(F.payout(all, 'wild').total === 33 * (10 + 15 + 25 + 45)); ok(F.payout(all, 'leaf').total === 33 * 20)
  ok(F.payout(all, 'storm').total === 0, 'storm pays nobody')
})
await t('game is hidden from members while off (admin can test)', async () => {
  await gc(false); await at(1000)
  ok((await st(U)).status === 400, 'member blocked'); ok((await st(A)).status === 200, 'admin ok')
  await gc(true)
})
await t('snapshot: balance = chat coins, OPEN round with server times and published odds (rtp 90)', async () => {
  await at(1000); await setBal(U, 10000, 10000)
  const r = await st(U); ok(r.status === 200, JSON.stringify(r.j))
  const s = r.j
  ok(s.wallet.balance === 10000 && !s.wallet.canRefill, 'balance ' + s.wallet.balance); ok(s.round.status === 'OPEN' && s.round.result === null, 'open')
  ok(s.round.locks_at - s.round.opens_at === SEL && s.round.reveal_at - s.round.locks_at === REV, 'times')
  ok(s.cfg.rtp === 90 && s.cfg.probs.storm > 0 && JSON.stringify(s.cfg.chips) === '[33,167,333,1667]', JSON.stringify(s.cfg.chips))
})
await t('one debit per request (coins + paid first); the same key retried does not debit again', async () => {
  const k1 = key()
  const a = await api('/api/kemet/forest/predict', { method: 'POST', token: U.token, body: { animal: 'lion', chip: 33, key: k1 } })
  const b = await api('/api/kemet/forest/predict', { method: 'POST', token: U.token, body: { animal: 'lion', chip: 33, key: k1 } })
  ok(a.status === 200 && b.status === 200 && b.j.dup, JSON.stringify(b.j))
  ok(await bal(U) === 9967 && await paidOf(U) === 9967, 'balance ' + await bal(U) + ' paid ' + await paidOf(U))
})
await t('wrong amount, unknown animal, missing key and low balance are refused without debit', async () => {
  ok((await bet(U, 'lion', 1000)).status === 400); ok((await bet(U, 'dragon', 33)).status === 400)
  ok((await api('/api/kemet/forest/predict', { method: 'POST', token: U.token, body: { animal: 'fox', chip: 33 } })).status === 400)
  ok((await bet(U, 'lion', 33.5)).status === 400)
  await setBal(V, 100); ok((await bet(V, 'fox', 167)).status === 400, 'low balance')
  ok(await bal(U) === 9967 && await bal(V) === 100)
})
await t('reconnect: a fresh snapshot restores my allocation', async () => {
  await bet(U, 'lion', 167); await bet(U, 'fox', 333)
  const s = (await st(U)).j; ok(s.alloc.lion === 200 && s.alloc.fox === 333, JSON.stringify(s.alloc))
})
await t('cancel before lock refunds everything and restores the paid part', async () => {
  const c = await post('/api/kemet/forest/cancel', { method: 'POST', token: U.token, body: { key: key() } })
  ok(c.status === 200 && c.j.back === 533, JSON.stringify(c.j)); ok(await bal(U) === 10000 && await paidOf(U) === 10000, 'paid ' + await paidOf(U))
  // رهان تاني من مجاني بعد الإلغاء: الإلغاء التاني مايرجعش مدفوع زيادة
  await setBal(U, 10000, 0); ok((await bet(U, 'deer', 33)).status === 200)
  await post('/api/kemet/forest/cancel', { method: 'POST', token: U.token, body: { key: key() } })
  ok(await bal(U) === 10000 && await paidOf(U) === 0, 'no extra paid ' + await paidOf(U))
})
await t('old free-points round: no coin bets allowed (wait for next round)', async () => {
  const k = await at(1000)
  await st(U)
  const r = (await api(`/api/collections/ff_rounds/records?filter=${encodeURIComponent(`k=${k}`)}`, { token: su })).j.items[0]
  await api(`/api/collections/ff_rounds/records/${r.id}`, { method: 'PATCH', token: su, body: { weights: { fox: 8, wolf: 5, tiger: 3, lion: 1, squirrel: 19, deer: 19, sheep: 19, rabbit: 19, wild: 2, leaf: 5 } } })
  ok((await bet(U, 'fox', 33)).status === 400, 'old round refused'); ok(await bal(U) === 10000)
})
await t('timer end: no bets or cancel after locks_at, result hidden until reveal', async () => {
  await at(1000); await setBal(U, 10000); ok((await bet(U, 'deer', 33)).status === 200)
  const k = K; await move(k, SEL + 500)
  ok((await bet(U, 'deer', 33)).status === 400, 'bet after lock')
  ok((await post('/api/kemet/forest/cancel', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'cancel after lock')
  const s = (await st(U)).j; ok(s.round.round_id === k && s.round.status === 'LOCKED' && s.round.result === null, JSON.stringify(s.round))
  ok(await bal(U) === 9967, 'no early payout')
  await move(k, SEL + REV + 500); await st(U)
})
await t('settlement: coins = before − staked + Σ(alloc × multiplier), once; non-player untouched', async () => {
  const k = await at(1000)
  await setBal(U, 10000); await setBal(V, 10000); await setBal(W, 10000)
  const alloc = { fox: 33, wolf: 167, tiger: 33, lion: 33, squirrel: 333, deer: 33, sheep: 167, rabbit: 33 }
  for (const a in alloc) ok((await bet(U, a, alloc[a])).status === 200, a)
  ok((await bet(V, 'rabbit', 1667)).status === 200)
  await move(k, SEL + REV + 500)
  const s = (await st(U)).j, res = s.round.result
  ok(s.round.round_id === k && F.OUTCOMES.includes(res), JSON.stringify(s.round))
  const staked = Object.values(alloc).reduce((a, b) => a + b, 0), want = 10000 - staked + F.payout(alloc, res).total
  ok(await bal(U) === want, `U ${await bal(U)} want ${want} (${res})`)
  ok(s.mine.won === F.payout(alloc, res).total, 'mine')
  ok(await bal(V) === 10000 - 1667 + F.payout({ rabbit: 1667 }, res).total, 'V')
  for (let i = 0; i < 3; i++) await st(V)
  ok(await bal(U) === want, 'no double settlement')
  ok(await bal(W) === 10000, 'non-player unchanged')
  const r = (await api(`/api/collections/ff_rounds/records?filter=${encodeURIComponent(`k=${k}`)}`, { token: su })).j.items[0]
  ok(r.status === 'SETTLED' && r.players === 2 && r.staked === staked + 1667, JSON.stringify(r))
  const log = (await api(`/api/collections/coinlog/records?filter=${encodeURIComponent(`owner='${U.id}'`)}&perPage=50`, { token: su })).j
  ok(!log || !log.items || log.items.some((x) => /مهرجان الغابة/.test(x.note || '')), 'coin log note')
})
await t('pause before settlement refunds the open round in coins (VOID with a reason), resume works', async () => {
  await at(1000); await setBal(U, 10000, 10000)
  ok((await bet(U, 'tiger', 333)).status === 200); ok(await bal(U) === 9667)
  const p = await api('/api/kemet/forest/admin', { method: 'POST', token: A.token, body: { paused: true } })
  ok(p.status === 200 && p.j.paused, JSON.stringify(p.j)); ok(await bal(U) === 10000 && await paidOf(U) === 10000, 'refunded')
  ok((await bet(U, 'tiger', 33)).status === 400, 'no bets while paused')
  const r = (await api(`/api/collections/ff_rounds/records?filter=${encodeURIComponent(`k=${K}`)}`, { token: su })).j.items[0]
  ok(r.status === 'VOID' && r.note, JSON.stringify(r))
  ok((await api('/api/kemet/forest/admin', { method: 'POST', token: A.token, body: { paused: false } })).j.paused === false)
})
await t('free refill is gone', async () => {
  await at(1000); await setBal(U, 0)
  ok((await post('/api/kemet/forest/refill', { method: 'POST', token: U.token, body: { key: key() } })).status === 400)
  ok(await bal(U) === 0)
})
await t('history lists my ledger; wallet endpoint = coins; members cannot reach admin', async () => {
  const h = (await api('/api/kemet/forest/history', { token: U.token })).j
  ok(Array.isArray(h) && h.some((x) => x.kind === 'bet'))
  await setBal(U, 777); ok((await api('/api/kemet/forest/wallet', { token: U.token })).j.balance === 777)
  ok((await api('/api/kemet/forest/admin', { token: U.token })).status === 403)
})
await t('admin rtp applies from the next round with a new config version; out of range refused', async () => {
  await at(1000)
  const r = await api('/api/kemet/forest/admin', { method: 'POST', token: A.token, body: { set: { sel: 20, rtp: 85 } } })
  ok(r.status === 200 && r.j.next && r.j.next.sel === 20 && r.j.next.rtp === 85 && r.j.next.k0 === K + 1 && r.j.next.v === 2, JSON.stringify(r.j.next))
  ok(r.j.next.weights.storm === F.weightsFor(85).storm, 'weights from rtp')
  const s = (await st(U)).j; ok(s.cfg.sel === 15 && s.cfg.rtp === 90 && s.cfg.next.k === K + 1, 'current round unchanged')
  ok((await api('/api/kemet/forest/admin', { method: 'POST', token: A.token, body: { set: { rtp: 99 } } })).status === 400, 'rtp 99 refused')
  ok((await api('/api/kemet/forest/admin', { method: 'POST', token: A.token, body: { set: { rtp: 70 } } })).status === 400, 'rtp 70 refused')
})
await at(1000)
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
