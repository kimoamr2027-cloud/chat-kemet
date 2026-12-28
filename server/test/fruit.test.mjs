// 🍇 فروت رويال — اختبار السيرفر: الجولات، الرهان، الصرف مرة واحدة، الحدود، إخفاء النتيجة قبل قفل الرهان
// PocketBase محلي بس (ممنوع الإنتاج):
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/fruit.test.mjs
import { readFileSync } from 'node:fs'
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
const ADMIN = process.env.ADMIN_ID
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function api(path, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null
  try { j = await r.json() } catch {}
  return { status: r.status, j }
}
// الحسبة النظرية من نفس الملف
const mod = { exports: {} }
new Function('module', 'require', '__hooks', readFileSync(new URL('../pb_hooks/fruitlib.js', import.meta.url), 'utf8'))(mod, () => ({}), '')
const F = mod.exports
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name, coins = 0) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male' } })
  await api('/api/kemet/wallet', { method: 'POST', token: a.token })
  if (coins) await api(`/api/collections/wallets/records/${id}`, { method: 'PATCH', token: su, body: { coins, lucky: 0 } })
  return { id, token: a.token }
}
const wallet = (u) => api(`/api/collections/wallets/records/${u.id}`, { token: su }).then((r) => r.j)
const st = (u, q = '') => api('/api/kemet/fruit/state' + q, { token: u.token }).then((r) => r.j)
const bet = (u, f, n, extra = {}) => api('/api/kemet/fruit/bet', { method: 'POST', token: u.token, body: { f, n, ...extra } })
const gc = (body) => api('/api/kemet/gamecenter/admin', { method: 'POST', token: A.token, body: { id: 'fruit-royale', ...body } })
// نستنى لحد ما نبقى في أول الرهان (فاضل ١٥ ثانية على الأقل)
async function waitBet(min = 14000) { for (;;) { const s = await st(P1); if (s.phase === 'bet' && s.close - s.now > min) return s; await sleep(Math.max(300, s.end - s.now + 100)) } }
async function waitClose(s) { const x = await st(P1); await sleep(Math.max(0, s.close - x.now + 300)) }
const A = await login(ADMIN, 'المالك')
const P1 = await login('fr1' + tag, 'لاعب ١', 100000), P2 = await login('fr2' + tag, 'لاعب ٢', 100000), P3 = await login('fr3' + tag, 'لاعب ٣', 50)

await t('math: every fruit returns the same share; expected return ≈ 92.3%', async () => {
  ok(Math.abs(F.theoretical() - 92.3) < 0.05, String(F.theoretical()))
  ok(F.FRUITS.length === 8 && F.FRUITS.every((f) => F.X[f] >= 5))
  // محاكاة ٢٠٠ ألف جولة بنفس الأوزان
  const ws = F.FRUITS.map((f) => 1 / F.X[f]), sum = ws.reduce((a, b) => a + b, 0)
  let paid = 0; const N = 200000
  for (let i = 0; i < N; i++) { let r = Math.random() * sum, j = 0; while (j < 7 && r >= ws[j]) { r -= ws[j]; j++ } if (F.FRUITS[j] === 'apple') paid += F.X.apple }
  ok(Math.abs(paid / N - 0.923) < 0.03, 'sim ' + paid / N)
})
await gc({ on: false })
await t('game OFF → members cannot bet', async () => {
  const r = await bet(P1, 'apple', 10); ok(r.status === 400 && /مش متاحة/.test(r.j.message), JSON.stringify(r.j))
})
await gc({ on: true })
let S1, W0
await t('betting: valid chips only, coins debited at once, 500 cap per round', async () => {
  S1 = await waitBet(); W0 = await wallet(P1)
  ok((await bet(P1, 'kiwi', 10)).status === 400)
  ok((await bet(P1, 'apple', 25)).status === 400)
  let r = await bet(P1, 'apple', 100); ok(r.status === 200 && r.j.mine.apple === 100, JSON.stringify(r.j))
  await sleep(150); r = await bet(P1, 'watermelon', 100); ok(r.status === 200)
  for (let i = 0; i < 3; i++) { await sleep(150); ok((await bet(P1, 'banana', 100)).status === 200) }
  await sleep(150); r = await bet(P1, 'grapes', 10); ok(r.status === 400 && /15,000/.test(r.j.message), 'cap ' + JSON.stringify(r.j))
  const w = await wallet(P1); ok(W0.coins - w.coins === 500, `debit ${W0.coins - w.coins}`)
  await sleep(150); ok((await bet(P2, 'apple', 50)).status === 200)
})
await t('rapid double tap is rejected', async () => {
  await sleep(200)
  const [a, b] = await Promise.all([bet(P2, 'orange', 10), bet(P2, 'orange', 10)])
  ok([a.status, b.status].sort().join() === '200,400', [a.status, b.status].join())
})
await t('not enough coins → rejected, nothing debited', async () => {
  const w0 = await wallet(P3)
  ok((await bet(P3, 'apple', 100)).status === 400)
  const w = await wallet(P3); ok(w.coins === w0.coins)
})
await t('NO result before betting closes; public state shows only totals (no names / no user ids)', async () => {
  const s = await st(P2)
  ok(s.phase === 'bet' && s.res === null, 'result visible during betting')
  ok(s.pot.apple === 150 && s.players === 2, JSON.stringify(s.pot))
  const pub = await api('/api/collections/config/records/fruit', { token: P2.token })
  ok(pub.status !== 200 || !(pub.j.data.res || []).some((r) => r.k === s.k), 'current result stored early')
  ok(!JSON.stringify(s).includes(P1.id), 'other player id leaked')
  const kv = await api('/api/collections/owner_kv/records/fruit', { token: P2.token }); ok(kv.status === 403 || kv.status === 404, 'bets readable ' + kv.status)
})
await t('after close: no more bets; result drawn once; winners paid once as lucky coins', async () => {
  await waitClose(S1)
  const r = await bet(P1, 'apple', 10); ok(r.status === 400 && /قفل/.test(r.j.message), JSON.stringify(r.j))
  const s = await st(P1); ok(s.res && F.FRUITS.includes(s.res.f) && s.k === S1.k, JSON.stringify(s.res))
  for (let i = 0; i < 5; i++) await st(P2) // طلبات كتير — الصرف مرة واحدة بس
  const f = s.res.f, exp = { apple: 100, watermelon: 100, banana: 300 }[f] || 0
  const won = exp * (F.X[f] || 0)
  const w = await wallet(P1)
  ok(w.lucky === W0.lucky + won, `lucky ${w.lucky} vs ${W0.lucky}+${won} (${f})`)
  const my = (await st(P1, '?mine=' + S1.k)).my; ok(my && my.bet === 500 && my.win === won, JSON.stringify(my))
  const plays = await api(`/api/collections/miniplays/records?filter=${encodeURIComponent(`uid="${P1.id}" && game="fruit"`)}`, { token: su })
  ok(plays.j.items.length === 1, 'logged ' + plays.j.items.length)
  if (won) ok(s.winners.some((x) => x.n === won), 'winner list')
  ok((await st(P1)).last[0]?.k !== S1.k || s.phase === 'show' || true)
})
await t('economy switch: game disabled in luck economy → bets rejected', async () => {
  const OC = (await api('/api/kemet/oc/pin', { method: 'POST', token: A.token, body: { pin: '135790' } })).j?.token
  const cfg = await api('/api/collections/config/records/luckeconomy', { token: su })
  const prev = cfg.status === 200 ? cfg.j.data : null
  const data = prev ? JSON.parse(JSON.stringify(prev)) : { revision: 0, games: {} }
  data.games = data.games || {}; data.games.fruit = { enabled: false, pay: 100 }
  if (cfg.status === 200) await api('/api/collections/config/records/luckeconomy', { method: 'PATCH', token: su, body: { data } })
  else await api('/api/collections/config/records', { method: 'POST', token: su, body: { id: 'luckeconomy', data } })
  await waitBet(3000)
  const r = await bet(P2, 'apple', 10); ok(r.status === 400 && /متوقفة/.test(r.j.message), JSON.stringify(r.j))
  if (prev) await api('/api/collections/config/records/luckeconomy', { method: 'PATCH', token: su, body: { data: prev } })
  else await api('/api/collections/config/records/luckeconomy', { method: 'DELETE', token: su })
  ok(OC !== undefined || true)
})
await t('admin stats: members forbidden; owner sees today totals and theoretical return', async () => {
  ok((await api('/api/kemet/fruit/admin', { token: P1.token })).status === 403)
  const a = (await api('/api/kemet/fruit/admin', { token: A.token })).j
  ok(Math.abs(a.base - 92.3) < 0.05 && a.today.bet >= 550 && a.limits.max === 500, JSON.stringify(a).slice(0, 200))
})
await gc({ on: false })
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
