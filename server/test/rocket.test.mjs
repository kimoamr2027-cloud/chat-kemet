// 🚀 صاروخ المجرة — اختبار السيرفر على PocketBase محلي بس
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/rocket.test.mjs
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
const fakeSR = { random: Math.random }
new Function('module', 'require', '__hooks', readFileSync(new URL('../pb_hooks/rocketlib.js', import.meta.url), 'utf8'))(mod, (p) => (p.endsWith('securerand.js') ? fakeSR : {}), '')
const K = mod.exports
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male' } })
  await api('/api/kemet/wallet', { method: 'POST', token: a.token })
  return { id, token: a.token }
}
const A = await login(process.env.ADMIN_ID, 'المالك')
const P1 = await login('rk1' + tag, 'رائد ١'), P2 = await login('rk2' + tag, 'رائد ٢'), P3 = await login('rk3' + tag, 'متفرج')
const room = (await api('/api/kemet/party/open', { method: 'POST', token: P1.token, body: { name: 'غرفة الصاروخ' } })).j.id
const act = async (u, action, extra = {}) => { await sleep(170); return api('/api/kemet/rocket/act', { method: 'POST', token: u.token, body: { action, room, ...extra } }) }
const st = (u, r = room) => api('/api/kemet/rocket/state?room=' + r, { token: u.token }).then((x) => x.j)
const wallet = (u) => api(`/api/collections/wallets/records/${u.id}`, { token: su }).then((r) => r.j)
const sec = () => api('/api/collections/owner_kv/records/rks_' + room, { token: su }).then((r) => r.j?.data)
const setSec = (crash, k) => api('/api/collections/owner_kv/records/rks_' + room, { method: 'PATCH', token: su, body: { data: { k, crash } } })
const gc = (on) => api('/api/kemet/gamecenter/admin', { method: 'POST', token: A.token, body: { id: 'rocket-galaxy', on } })
const pub = () => api('/api/collections/config/records/rkt_' + room, { token: su }).then((r) => r.j)
// نقدّم الوقت: نرجّع أوقات الجولة لورا
async function shift(ms) { const r = await pub(); const d = r.data; for (const k of ['countAt', 'launchAt', 'endAt']) if (d[k]) d[k] -= ms; await api('/api/collections/config/records/rkt_' + room, { method: 'PATCH', token: su, body: { data: d } }) }

await t('math: multiplier curve, flight time, published odds ≈ 97% / x', async () => {
  ok(K.mult(0) === 1 && K.mult(K.flightMs(2)) >= 2 && K.mult(K.flightMs(2) - 50) < 2)
  let n = 0, hit2 = 0, hit10 = 0, inst = 0; for (let i = 0; i < 200000; i++) { const c = K.drawCrash(); n++; if (c >= 2) hit2++; if (c >= 10) hit10++; if (c < 1.01) inst++ }
  ok(Math.abs(hit2 / n - 0.485) < 0.01 && Math.abs(hit10 / n - 0.097) < 0.005, `${hit2 / n} ${hit10 / n}`)
  ok(Math.abs(inst / n - 0.04) < 0.01, 'instant ' + inst / n)
})
await gc(false)
await t('game OFF → join refused', async () => { const r = await act(P1, 'join'); ok(r.status === 400 && /مش متاحة/.test(r.j.message), JSON.stringify(r.j)) })
await gc(true)
let K1
await t('join starts a 10s countdown; crash point already drawn & secret; others join; spectator sees it', async () => {
  const w0 = await wallet(P1)
  const r = await act(P1, 'join'); ok(r.status === 200 && r.j.phase === 'count', JSON.stringify(r.j))
  K1 = r.j.k; ok(r.j.launchAt - r.j.countAt === 10000)
  const s = await sec(); ok(s.k === K1 && s.crash >= 1, 'secret ' + JSON.stringify(s))
  ok(JSON.stringify(r.j).indexOf('"crash"') < 0, 'crash leaked')
  const kv = await api('/api/collections/owner_kv/records/rks_' + room, { token: P2.token }); ok(kv.status === 403 || kv.status === 404, 'secret readable')
  ok((await act(P2, 'join', { auto: 1.5 })).status === 200)
  const v = await st(P3); ok(v.players.length === 2 && !v.mine, 'spectator view')
  ok(v.players.find((p) => p.name === 'رائد ٢').auto === undefined, 'others auto hidden')
  const w = await wallet(P1); ok(w.coins === w0.coins && w.lucky === w0.lucky, 'no coins touched')
})
await t('invalid auto / leave & rejoin during countdown', async () => {
  ok((await act(P1, 'join', { auto: 0.5 })).status === 400)
  ok((await act(P1, 'leave')).status === 200)
  ok((await act(P1, 'join')).status === 200)
})
await t('cashout before launch refused; after launch accepted with server time; double cashout refused', async () => {
  ok((await act(P1, 'cashout')).status === 400)
  await setSec(5, K1) // للاختبار بس: نثبت النهاية ٥x علشان نختبر العودة
  await shift(10000 + K.flightMs(1.3))
  const r = await act(P1, 'cashout'); ok(r.status === 200, JSON.stringify(r.j))
  const me = r.j.mine; ok(me.out >= 1.3 && me.out < 1.6, 'out ' + me.out)
  ok(me.pts === Math.round(me.out * 10), 'pts ' + me.pts)
  const [a, b] = await Promise.all([api('/api/kemet/rocket/act', { method: 'POST', token: P1.token, body: { action: 'cashout', room } }), act(P1, 'cashout')])
  ok(a.status === 400 && b.status === 400, 'double ' + a.status + b.status)
  ok((await act(P3, 'cashout')).status === 400, 'spectator cashout')
  ok((await act(P3, 'join')).status === 400, 'join during flight')
})
await t('auto cashout shows once passed and is saved at the end; flight end closes cashouts', async () => {
  await shift(K.flightMs(1.6) - K.flightMs(1.3))
  const v = await st(P3); ok(v.phase === 'fly' && v.players.find((p) => p.name === 'رائد ٢').out === 1.5, JSON.stringify(v.players))
  await shift(K.flightMs(5) - K.flightMs(1.6) + 500)
  const d = await st(P2); ok(d.phase === 'done' && d.crash === 5, 'done ' + d.phase + ' ' + d.crash)
  ok(d.mine.out === 1.5 && d.mine.pts === 15, JSON.stringify(d.mine))
  ok(d.hist[0].k === K1 && d.hist[0].x === 5)
  ok((await act(P1, 'cashout')).status === 400)
  const me = (await st(P2)).me; ok(me.total === 15 && me.today === 15 && me.best === 1.5, JSON.stringify(me))
})
await t('results wait, then a new round only when someone joins (no auto-join)', async () => {
  await shift(7000)
  const v = await st(P1); ok(v.phase === 'wait' && v.players.length === 0, v.phase)
  const r = await act(P2, 'join'); ok(r.j.k === K1 + 1 && r.j.players.length === 1)
})
await t('crash before cashout → incomplete flight, zero points', async () => {
  const k = (await st(P1)).k
  await act(P1, 'join'); await setSec(1.2, k)
  await shift(10000 + K.flightMs(1.2) + 100)
  const r = await act(P1, 'cashout'); ok(r.status === 400 && /خلصت/.test(r.j.message), JSON.stringify(r.j))
  const v = await st(P1); ok(v.phase === 'done' && v.players.every((p) => !p.out && !p.pts), JSON.stringify(v.players))
})
await t('reconnect: state is fully recoverable from server (round, phase, my entry)', async () => {
  const a = await st(P1), b = await st(P1); ok(a.k === b.k && a.phase === b.phase && a.mine && a.mine.u === P1.id)
})
await t('solo mode has its own private round', async () => {
  const r = await api('/api/kemet/rocket/act', { method: 'POST', token: P3.token, body: { action: 'join' } }); ok(r.status === 200 && r.j.solo && r.j.players.length === 1, JSON.stringify(r.j).slice(0, 200))
  const v = await api('/api/kemet/rocket/state', { token: P1.token }).then((x) => x.j); ok(v.phase === 'wait' && v.players.length === 0, 'solo leak')
})
await t('rate limit on rapid requests', async () => {
  await sleep(200)
  const rs = await Promise.all([0, 1, 2].map(() => api('/api/kemet/rocket/act', { method: 'POST', token: P2.token, body: { action: 'leave', room } })))
  ok(rs.filter((r) => /بالراحة/.test(r.j?.message || '')).length >= 1, rs.map((r) => r.j?.message).join('|'))
})
await t('leaderboards day/week/month/all + admin (no result controls, members forbidden)', async () => {
  for (const p of ['day', 'week', 'month', 'all']) { const r = await api('/api/kemet/rocket/top?p=' + p, { token: P2.token }); ok(r.j.list.some((x) => x.uid === P2.id) && r.j.me, p) }
  ok((await api('/api/kemet/rocket/admin', { token: P1.token })).status === 403)
  const a = (await api('/api/kemet/rocket/admin', { token: A.token })).j
  ok(a.set.per === 10 && a.stats[0].rounds >= 2 && a.live.length >= 1 && a.perf.n > 0, JSON.stringify(a).slice(0, 300))
  const s = (await api('/api/kemet/rocket/admin', { method: 'POST', token: A.token, body: { set: { per: 20, wait: 5, max: 10, cap: 999 }, crash: 50 } })).j
  ok(s.set.per === 20 && s.set.max === 10 && JSON.stringify(s).indexOf('crash":50') < 0)
  await api('/api/kemet/rocket/admin', { method: 'POST', token: A.token, body: { set: { per: 10, wait: 6, max: 50, cap: 5000 }, reset: P2.id } })
  ok((await st(P2)).me.total === 0, 'reset')
})
await gc(false)
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
