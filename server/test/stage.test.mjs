// 🎉 حفلة المسرح — اختبار السيرفر على PocketBase محلي بس (كوينز حقيقية من محفظة الاختبار)
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/stage.test.mjs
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
new Function('module', 'require', '__hooks', readFileSync(new URL('../pb_hooks/stagelib.js', import.meta.url), 'utf8'))(mod, () => ({}), '')
const S = mod.exports

// ===== قواعد صافية (من غير سيرفر) =====
await t('pure: 10 outcomes, weights sum 1000, payouts include the stake, groups pay every member', async () => {
  ok(S.OUTCOMES.length === 10 && S.OUTCOMES.reduce((a, o) => a + S.WEIGHTS[o], 0) === S.TOTAL_W)
  const all = {}; S.SLOTS.forEach((a) => { all[a] = 10 })
  S.SLOTS.forEach((a) => ok(S.payout(all, a).total === 10 * S.MULT[a], a))
  ok(S.payout(all, 'big').total === 10 * (10 + 15 + 25 + 45))
  ok(S.payout(all, 'small').total === 10 * 20)
  ok(S.payout({}, 'big4').total === 0)
})
await t('pure: default expected return of every character is below 99% (house never loses on average)', async () => {
  const ex = S.expected(S.WEIGHTS, S.MULT)
  S.SLOTS.forEach((a) => ok(ex[a] <= S.RTP_MAX && ex[a] > 0.9, a + ' ' + ex[a]))
})
await t('pure: 400,000 simulated rounds match the published expected return (±1.5%)', async () => {
  const got = {}; S.SLOTS.forEach((a) => { got[a] = 0 })
  const N = 400000
  for (let i = 0; i < N; i++) { const o = S.drawFrom(Math.random(), S.WEIGHTS); S.matched(o).forEach((a) => { got[a] += S.MULT[a] }) }
  const ex = S.expected(S.WEIGHTS, S.MULT)
  S.SLOTS.forEach((a) => ok(Math.abs(got[a] / N - ex[a]) < 0.015 + (S.MULT[a] > 20 ? 0.03 : 0), `${a} sim ${(got[a] / N).toFixed(3)} vs ${ex[a]}`))
})
await t('pure: invalid admin input is detected (weights sum, multiplier range)', async () => {
  ok(S.invalid({ weights: { ...S.WEIGHTS, big4: 50 } }), 'sum')
  ok(S.invalid({ mult: { ...S.MULT, big4: 1 } }), 'mult low')
  ok(!S.invalid({ weights: S.WEIGHTS, mult: S.MULT }), 'defaults ok')
})

// ===== السيرفر =====
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male' } })
  return { id, token: a.token }
}
const A = await login(process.env.ADMIN_ID, 'المالك')
const U = await login('psa' + tag, 'لاعب١'), V = await login('psb' + tag, 'لاعب٢'), W = await login('psc' + tag, 'متفرج')
const gc = (on) => api('/api/kemet/gamecenter/admin', { method: 'POST', token: A.token, body: { id: 'party-stage', on } })
const st = (u) => api('/api/kemet/stage/state', { token: u.token })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const key = () => 'k' + Math.random().toString(36).slice(2, 14)
const bet = async (u, slot, chip, extra = {}) => { await wait(70); return api('/api/kemet/stage/bet', { method: 'POST', token: u.token, body: { slot, chip, key: key(), ...extra } }) }
const post = async (path, o) => { await wait(70); return api(path, o) }
const coins = async (u) => (await api(`/api/collections/wallets/records/${u.id}`, { token: su })).j?.coins
const setCoins = async (u, c) => {
  const r = await api(`/api/collections/wallets/records/${u.id}`, { method: 'PATCH', token: su, body: { coins: c, paid: 0 } })
  if (r.status === 404) await api('/api/collections/wallets/records', { method: 'POST', token: su, body: { id: u.id, coins: c, day: 0, streak: 0 } })
}
const clearLedger = async (u) => { const r = (await api(`/api/collections/ps_ledger/records?perPage=500&filter=${encodeURIComponent(`uid='${u.id}'`)}`, { token: su })).j; for (const x of r.items) await api(`/api/collections/ps_ledger/records/${x.id}`, { method: 'DELETE', token: su }) }
let K = Math.floor(Date.now() / 10)
const SEL = S.DEF.sel * 1000, REV = S.DEF.reveal * 1000
async function at(offsetMs, extra = {}) {
  K += 1000
  const data = { cur: { ...S.cleanSet({}), start: Date.now() - offsetMs, k0: K, v: 1, ...extra }, paused: false }
  const r = await api('/api/collections/config/records/stagecfg', { token: su })
  if (r.status === 200) await api('/api/collections/config/records/stagecfg', { method: 'PATCH', token: su, body: { data } })
  else await api('/api/collections/config/records', { method: 'POST', token: su, body: { id: 'stagecfg', data } })
  await wait(50)
  return K
}
async function move(k, offsetMs, extra = {}) {
  const start = Date.now() - offsetMs
  await api('/api/collections/config/records/stagecfg', { method: 'PATCH', token: su, body: { data: { cur: { ...S.cleanSet({}), start, k0: k, v: 1, ...extra }, paused: false } } })
  const r = (await api(`/api/collections/ps_rounds/records?filter=${encodeURIComponent(`k=${k}`)}`, { token: su })).j.items[0]
  if (r) await api(`/api/collections/ps_rounds/records/${r.id}`, { method: 'PATCH', token: su, body: { opens_at: start, locks_at: start + SEL, reveal_at: start + SEL + REV, ends_at: start + SEL + REV + 7000 } })
}
const roundOf = async (k) => (await api(`/api/collections/ps_rounds/records?filter=${encodeURIComponent(`k=${k}`)}`, { token: su })).j.items[0]
const coinlog = async (u, kind) => (await api(`/api/collections/coinlog/records?perPage=200&filter=${encodeURIComponent(`owner='${u.id}' && kind='${kind}'`)}`, { token: su })).j?.totalItems

await t('game is hidden from members while off (admin can test); guests refused', async () => {
  await gc(false); await at(1000)
  ok((await st(U)).status === 400, 'member blocked'); ok((await st(A)).status === 200, 'admin ok')
  await gc(true)
})
await t('snapshot: OPEN round, server times, real coin balance, published odds', async () => {
  await at(1000); await st(U); await setCoins(U, 10000)
  const s = (await st(U)).j
  ok(s.round.status === 'OPEN' && s.round.result === null, 'open')
  ok(s.round.locks_at - s.round.opens_at === SEL && s.round.reveal_at - s.round.locks_at === REV, 'times')
  ok(s.wallet.coins === 10000, 'coins ' + s.wallet.coins)
  ok(Math.abs(s.cfg.probs.big4 - 0.021) < 1e-9 && s.cfg.chips.join() === '10,50,100,500', 'odds/chips')
})
await t('bet debits real coins once; same key retried does not debit again; coinlog row written', async () => {
  const k1 = key()
  const a = await api('/api/kemet/stage/bet', { method: 'POST', token: U.token, body: { slot: 'big4', chip: 10, key: k1 } })
  const b = await api('/api/kemet/stage/bet', { method: 'POST', token: U.token, body: { slot: 'big4', chip: 10, key: k1 } })
  ok(a.status === 200 && b.status === 200 && b.j.dup, JSON.stringify(b.j))
  ok(await coins(U) === 9990, 'coins ' + await coins(U))
  ok(await coinlog(U, 'stage-bet') === 1, 'coinlog')
})
await t('wrong chip, unknown slot, missing key, fractional and low balance are refused without debit', async () => {
  ok((await bet(U, 'big4', 20)).status === 400, 'chip'); ok((await bet(U, 'dragon', 10)).status === 400, 'slot')
  ok((await api('/api/kemet/stage/bet', { method: 'POST', token: U.token, body: { slot: 'big1', chip: 10 } })).status === 400, 'key')
  ok((await bet(U, 'big4', 10.5)).status === 400, 'fraction')
  await st(V); await setCoins(V, 30); ok((await bet(V, 'big1', 50)).status === 400, 'low balance')
  ok(await coins(U) === 9990 && await coins(V) === 30)
  ok((await post('/api/kemet/stage/cancel', { method: 'POST', token: U.token, body: { key: key() } })).status === 200, 'clean up open bet')
})
await t('max bet per round is enforced', async () => {
  await at(1000); await setCoins(U, 100000); await clearLedger(U)
  for (let i = 0; i < 10; i++) ok((await bet(U, 'small1', 500)).status === 200, 'bet ' + i)
  const r = await bet(U, 'small1', 10); ok(r.status === 400 && /أقصى رهان/.test(r.j?.message), JSON.stringify(r.j))
  ok(await coins(U) === 95000)
})
await t('cancel before lock refunds everything', async () => {
  const c = await post('/api/kemet/stage/cancel', { method: 'POST', token: U.token, body: { key: key() } })
  ok(c.status === 200 && c.j.back === 5000, JSON.stringify(c.j)); ok(await coins(U) === 100000)
})
await t('daily loss limit: blocks bets once today\'s net loss would pass the limit (shown ×30)', async () => {
  await at(1000, { dayLoss: 1000 }); await setCoins(U, 100000); await clearLedger(U)
  ok((await bet(U, 'small1', 500, { k: K })).status === 200); ok((await bet(U, 'small2', 500)).status === 200)
  const r = await bet(U, 'small3', 10); ok(r.status === 400 && /حد الخسارة/.test(r.j?.message) && /30,000/.test(r.j?.message), JSON.stringify(r.j))
  await post('/api/kemet/stage/cancel', { method: 'POST', token: U.token, body: { key: key() } })
  ok((await bet(U, 'small3', 10)).status === 200, 'after cancel the limit frees up')
  await post('/api/kemet/stage/cancel', { method: 'POST', token: U.token, body: { key: key() } })
})
await t('timer end: no bets/cancel after lock, result hidden until reveal, no early payout', async () => {
  await at(1000); await setCoins(U, 10000); await clearLedger(U); ok((await bet(U, 'small2', 10)).status === 200)
  const k = K; await move(k, SEL + 500)
  ok((await bet(U, 'small2', 10)).status === 400, 'bet after lock')
  ok((await post('/api/kemet/stage/cancel', { method: 'POST', token: U.token, body: { key: key() } })).status === 400, 'cancel after lock')
  const s = (await st(U)).j; ok(s.round.round_id === k && s.round.status === 'LOCKED' && s.round.result === null, JSON.stringify(s.round))
  ok(await coins(U) === 9990, 'no early payout')
  await move(k, SEL + REV + 500); await st(U)
})
await t('settlement: coins = before − staked + Σ(bet × multiplier), paid once; non-player untouched; ledger balances', async () => {
  const k = await at(1000)
  await st(U); await st(V); await st(W); await setCoins(U, 10000); await setCoins(V, 10000); await setCoins(W, 10000); await clearLedger(U); await clearLedger(V)
  const alloc = { big1: 10, big2: 50, big3: 10, big4: 10, small1: 100, small2: 10, small3: 50, small4: 10 }
  for (const a in alloc) ok((await bet(U, a, alloc[a])).status === 200, a)
  ok((await bet(V, 'small4', 500)).status === 200)
  await move(k, SEL + REV + 500)
  const s = (await st(U)).j, res = s.round.result
  ok(s.round.round_id === k && S.OUTCOMES.includes(res), JSON.stringify(s.round))
  const staked = Object.values(alloc).reduce((a, b) => a + b, 0), won = S.payout(alloc, res).total, want = 10000 - staked + won
  ok(await coins(U) === want, `U ${await coins(U)} want ${want} (${res})`)
  ok(s.mine.won === won, 'mine')
  ok(await coins(V) === 9500 + S.payout({ small4: 500 }, res).total, 'V')
  for (let i = 0; i < 3; i++) await st(V)
  ok(await coins(U) === want, 'no double settlement')
  const L = (await api(`/api/collections/ps_ledger/records?perPage=200&filter=${encodeURIComponent(`uid='${U.id}' && k=${k}`)}`, { token: su })).j.items
  ok(L.filter((x) => x.kind === 'win').length === (won > 0 ? 1 : 0), 'one win row')
  ok(L.reduce((a, x) => a + x.amount, 0) === want - 10000, 'ledger sum = coin change')
  ok(await coins(W) === 10000, 'non-player unchanged')
  const r = await roundOf(k)
  ok(r.status === 'SETTLED' && r.players === 2 && r.staked === staked + 500, JSON.stringify(r))
  const tk = (await st(W)).j.ticker; ok(!r.paid || (tk && tk.n > 0), 'ticker shows a real winner')
})
await t('pause before settlement refunds the open round (VOID with a reason), resume works', async () => {
  await at(1000); await setCoins(U, 10000); await clearLedger(U)
  ok((await bet(U, 'big3', 100)).status === 200); ok(await coins(U) === 9900)
  const p = await api('/api/kemet/stage/admin', { method: 'POST', token: A.token, body: { paused: true } })
  ok(p.status === 200 && p.j.paused, JSON.stringify(p.j)); ok(await coins(U) === 10000, 'refunded ' + await coins(U))
  ok((await bet(U, 'big3', 10)).status === 400, 'no bets while paused')
  const r = await roundOf(K); ok(r.status === 'VOID' && r.note, JSON.stringify(r))
  ok((await api('/api/kemet/stage/admin', { method: 'POST', token: A.token, body: { paused: false } })).j.paused === false)
})
await t('history lists my moves; members cannot reach admin or the tables directly', async () => {
  const h = (await api('/api/kemet/stage/history', { token: U.token })).j
  ok(Array.isArray(h) && h.some((x) => x.kind === 'refund') && h.some((x) => x.kind === 'bet'))
  ok((await api('/api/kemet/stage/admin', { token: U.token })).status === 403)
  const d = await api('/api/collections/ps_ledger/records', { token: U.token })
  ok(d.status !== 200 || d.j.items.length === 0, 'no direct access')
})
await t('admin settings apply from the next round; RTP above 99% and bad weights are refused', async () => {
  await at(1000)
  const r = await api('/api/kemet/stage/admin', { method: 'POST', token: A.token, body: { set: { sel: 20, names: { ...S.NAMES, big4: 'الملك' } } } })
  ok(r.status === 200 && r.j.next && r.j.next.sel === 20 && r.j.next.k0 === K + 1 && r.j.next.names.big4 === 'الملك', JSON.stringify(r.j.next))
  const s = (await st(U)).j; ok(s.cfg.sel === S.DEF.sel && s.cfg.next.k === K + 1, 'current round unchanged')
  const hot = await api('/api/kemet/stage/admin', { method: 'POST', token: A.token, body: { set: { mult: { ...S.MULT, big4: 60 } } } })
  ok(hot.status === 400 && /فوق/.test(hot.j?.message), 'RTP > 99% refused: ' + JSON.stringify(hot.j))
  const bad = await api('/api/kemet/stage/admin', { method: 'POST', token: A.token, body: { set: { weights: { ...S.WEIGHTS, big4: 50 } } } })
  ok(bad.status === 400, 'weights must sum to 1000')
})
await at(1000)
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
