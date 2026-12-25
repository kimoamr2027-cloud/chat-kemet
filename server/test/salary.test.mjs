// 💎 راتب المضيف بالماس (أسبوعي، على طريقة فوفو): الماس من الهدايا المدفوعة + هدايا الحظ 10% + جدول المستويات + 70% لو الأيام ناقصة + صرف المالك + VIP
// PocketBase محلي بس (ممنوع الإنتاج):
//   PB_URL=http://127.0.0.1:8098 PB_DB=<pb_data/data.db المحلي> SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/salary.test.mjs
import { execFileSync } from 'node:child_process'
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
const DB = process.env.PB_DB
if (!DB) { console.log('PB_DB (local data.db) is required'); process.exit(1) }
const ADMIN = process.env.ADMIN_ID
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
async function api(path, { method = 'GET', token, body, oc } = {}) {
  const r = await fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}), ...(oc ? { 'X-OC': oc } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null
  try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male' } })
  await api('/api/kemet/wallet', { method: 'POST', token: a.token })
  return { id, token: a.token }
}
const create = (col, body) => api(`/api/collections/${col}/records`, { method: 'POST', token: su, body }).then((r) => { if (r.status !== 200) throw new Error(col + ' ' + JSON.stringify(r.j)); return r.j })
const list = (col, filter) => api(`/api/collections/${col}/records?perPage=200${col === 'host_days' ? '' : '&sort=created'}&filter=${encodeURIComponent(filter)}`, { token: su }).then((r) => { if (!r.j?.items) throw new Error(col + ' list ' + JSON.stringify(r.j)); return r.j.items })
const age = (ids, days) => execFileSync('python3', ['-c', `import sqlite3,sys,datetime
c=sqlite3.connect(sys.argv[1], timeout=10)
d=(datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(days=int(sys.argv[2]))).strftime('%Y-%m-%d %H:%M:%S.000Z')
for i in sys.argv[3:]: c.execute('UPDATE users SET created=? WHERE id=?',(d,i))
c.commit()`, DB, String(days), ...ids])
// اليوم والشهر بتوقيت مصر (UTC+2 في الشتا)
const cairo = (ms = Date.now()) => new Date(ms + 2 * 3600e3).toISOString().slice(0, 10)
const TODAY = cairo(), MONTH = TODAY.slice(0, 7)
const pm = new Date(Date.UTC(+MONTH.slice(0, 4), +MONTH.slice(5, 7) - 2, 1)).toISOString().slice(0, 7)
const daysAgo = (n) => cairo(Date.now() - n * 86400e3)
const hd = (uid, day, mic, earn = 0, valid = false) => create('host_days', { uid, day, month: day.slice(0, 7), mic, earn, valid, paid: 0 })

const A = await login(ADMIN, 'المالك')
const OC = (await api('/api/kemet/oc/pin', { method: 'POST', token: A.token, body: { pin: '135790' } })).j?.token
const save = (cfg, reason) => api('/api/kemet/oc/earn/save', { method: 'POST', token: A.token, oc: OC, body: { cfg, reason } })
const S = await login('slS' + tag, 'داعم'), O = await login('slO' + tag, 'وكيل')
const H = await login('slH' + tag, 'مضيفة'), H2 = await login('slK' + tag, 'مضيفة كسلانة'), X = await login('slX' + tag, 'برا الوكالة')
const room = (await api('/api/collections/rooms/records?perPage=1', { token: su })).j.items[0]?.id || (await create('rooms', { name: 'اختبار' })).id
const gift = (to, g = 'g_crown') => api('/api/kemet/voice/gift', { method: 'POST', token: S.token, body: { gift: g, to: to.id, room, n: 1, nonce: 'n' + Math.random().toString(36).slice(2, 12) } })
const me = (u) => api('/api/kemet/earn/me', { token: u.token }).then((r) => r.j)
const kinds = async (uid, kind) => (await list('earnings', `uid="${uid}" && kind="${kind}"`))
const sal = () => api('/api/kemet/oc/earn/salary', { token: A.token, oc: OC })

// الإعداد: الداعم بيشحن (كوينز مدفوعة)، ووكالة فيها المضيفات، ونظام الراتب شغال
const tp = await api('/api/kemet/topup', { method: 'POST', token: S.token, body: { pack: 4, sender: '01012345678', proof: 'data:image/jpeg;base64,' + Buffer.from('sl-' + tag).toString('base64') } })
await api('/api/kemet/topup/decide', { method: 'POST', token: A.token, body: { id: tp.j.id, ok: true } })
await api('/api/kemet/voice/gift', { method: 'POST', token: S.token, body: { gift: 'g_crown', to: X.id, room, n: 1, nonce: 'w' + tag } }) // كوينز الترحيب المجانية تتصرف الأول
const ag = await create('agencies', { name: 'وكالة ماس ' + tag, nameKey: 'sl' + tag, owner: O.id, status: 'active', points: 0 })
for (const u of [O, H, H2]) await create('agency_members', { agency: ag.id, member: u.id, role: u === O ? 'owner' : 'member' })
await api('/api/collections/config/records/salary', { method: 'DELETE', token: su })
await api('/api/collections/owner_kv/records/salpaid', { method: 'DELETE', token: su })
await api('/api/collections/owner_kv/records/salshare', { method: 'DELETE', token: su }) // علامة «اتصرف» من تشغيل قديم
await save({ on: false })
await save({ on: true, mode: 'salary', who: 'agency', free: 'no', lucky: false, rate: 100, holdDays: 7, tOn: false, cOn: false })

// الأسبوع الحالي واللي فات (من الاتنين، توقيت مصر — الاختبار بيفترض الشتوي +2)
const DN = Math.floor((Date.now() + 2 * 3600e3) / 86400e3)
const WK = DN - ((new Date(DN * 86400e3).getUTCDay() + 6) % 7), PW = WK - 7
const ds = (n) => new Date(n * 86400e3).toISOString().slice(0, 10)
const prev = { n: PW, key: ds(PW), m: ds(PW).slice(0, 7) }
const pday = (i) => ds(PW + i - 1)

await t('policy has the salary mode; switching is immediate', async () => {
  const p = (await api('/api/kemet/oc/earn', { token: A.token, oc: OC })).j
  ok(p.cfg.mode === 'salary' && p.schema.some((g) => g.items.some((i) => i.k === 'mode')), JSON.stringify(p.cfg.mode))
})
await t('a paid gift gives diamonds (= coins ×30), not a percent earning', async () => {
  const g = await gift(H)
  ok(g.status === 200, JSON.stringify(g.j))
  const d = await kinds(H.id, 'dia')
  ok(d.length === 1 && d[0].amount === 0 && d[0].base > 0 && d[0].month === ds(WK).slice(0, 7) && d[0].pct === WK, JSON.stringify(d))
  ok((await kinds(H.id, 'gift')).length === 0, 'no percent earning')
  ok((await kinds(O.id, 'agent')).length === 0, 'no agent commission per gift')
  const m = await me(H)
  ok(m.mode === 'salary' && m.sal && m.sal.dia === d[0].base * 30 && m.sal.see === false && m.sal.tiers.length === 0 && m.sal.week === ds(WK) && (!m.sal.next || m.sal.next.egp == null), JSON.stringify(m.sal).slice(0, 300))
})
await t('salary table is hidden until the owner sends it; then visible to that member only', async () => {
  const shr = (body) => api('/api/kemet/oc/earn/salary/share', { method: 'POST', token: A.token, oc: OC, body })
  ok([403, 404].includes((await api('/api/kemet/oc/earn/salary/share', { method: 'POST', token: H.token, body: { who: H.id, on: true } })).status), 'members cannot share')
  const r = await shr({ who: H.id, on: true })
  ok(r.status === 200 && r.j.list.some((x) => x.uid === H.id), JSON.stringify(r.j))
  const m = (await me(H)).sal
  ok(m.see && m.tiers.length === 20 && m.tiers[0].dia === 100000, 'sent member sees the table')
  ok((await me(H2)).sal.tiers.length === 0, 'others still hidden')
  ok((await shr({ all: true })).j.all === true && (await me(H2)).sal.tiers.length === 20, 'open for all')
  ok((await shr({ all: false })).j.all === false && (await me(H2)).sal.tiers.length === 0, 'hidden again')
  ok((await shr({ who: H.id, on: false })).j.list.length === 0 && (await me(H)).sal.tiers.length === 0, 'removed')
})
await t('lucky gifts give 10% diamonds', async () => {
  const before = (await me(H)).sal.dia
  const g = await gift(H, 'lk_box')
  ok(g.status === 200, JSON.stringify(g.j))
  const d = (await kinds(H.id, 'dia')).at(-1)
  ok(d.base > 0 && (await me(H)).sal.dia === before + d.base * 30, JSON.stringify(d))
})
await t('diamonds → coins exchange: multiples of 1,500 at 50%, taken off the week counter, coins are free (no diamonds loop)', async () => {
  const ex = (u, amount) => api('/api/kemet/earn/dia/exchange', { method: 'POST', token: u.token, body: { amount } })
  const before = (await me(H)).sal
  ok(before.ex && before.ex.unit === 1500 && before.ex.coins === 750, JSON.stringify(before.ex))
  ok((await ex(H, 1000)).status === 400, 'not a multiple')
  ok((await ex(H, before.dia + 15000)).status === 400, 'more than I have')
  const w0 = (await api('/api/collections/wallets/records/' + H.id, { token: su })).j
  const r = await ex(H, 1500)
  ok(r.status === 200 && r.j.coins === 750 && r.j.left === before.dia - 1500, JSON.stringify(r.j))
  ok((await me(H)).sal.dia === before.dia - 1500, 'week counter went down')
  const w1 = (await api('/api/collections/wallets/records/' + H.id, { token: su })).j
  ok(w1.coins - (w0?.coins || 0) === 25 && (w1.paid || 0) === (w0?.paid || 0), JSON.stringify({ w0, w1 }))
  ok((await ex(H, 1500)).status === 400, 'cooldown')
})
await t('members outside an agency get no diamonds (who = agency)', async () => {
  ok((await gift(X)).status === 200)
  ok((await kinds(X.id, 'dia')).length === 0)
})

// الأسبوع اللي فات: H = ١٬٦٠٠٬٠٠٠ ماس و٣ أيام (مستوى كامل + VIP3)، H2 = ٧٥٠٬٠٠٠ ماس ويومين بس من ٤ (٧٠٪)
const putDia = (u, shown) => create('earnings', { uid: u.id, amount: 0, kind: 'dia', base: Math.ceil(shown / 30), pct: prev.n, month: prev.m, agency: ag.id, avail: 0, cfgv: 1 })
await putDia(H, 1600000); await putDia(H2, 750000)
for (let i = 1; i <= 3; i++) await create('host_days', { uid: H.id, day: pday(i), month: prev.m, mic: 130, earn: 0, valid: true, paid: 0 })
for (let i = 1; i <= 2; i++) await create('host_days', { uid: H2.id, day: pday(i), month: prev.m, mic: 130, earn: 0, valid: true, paid: 0 })

await t('review: tier by diamonds, full salary when days are met, 70% when not; host 80% / agent 20%', async () => {
  const r = (await sal()).j
  ok(r.week === prev.key && !r.done, JSON.stringify({ w: r.week, p: prev }))
  const a = r.list.find((x) => x.uid === H.id), b = r.list.find((x) => x.uid === H2.id)
  ok(a && a.tier === 1600000 && a.full && a.total === 656 && a.host === 524 && a.agent === 132 && a.agentUid === O.id && a.vip.level === 3 && a.vip.days === 3, JSON.stringify(a))
  ok(b && b.tier === 750000 && !b.full && b.total === 214 && b.host === 171 && b.agent === 43 && !b.vip, JSON.stringify(b))
})
await t('below the first tier: no salary', async () => {
  const L = await login('slL' + tag, 'مضيفة صغيرة')
  await create('agency_members', { agency: ag.id, member: L.id, role: 'member' })
  await putDia(L, 50000)
  const x = (await sal()).j.list.find((y) => y.uid === L.id)
  ok(x && !x.ok && x.total === 0, JSON.stringify(x))
})
await t('owner pays once: host/agent earnings (ready now) + VIP reward; a second pay is refused', async () => {
  const r = await api('/api/kemet/oc/earn/salary/pay', { method: 'POST', token: A.token, oc: OC, body: { week: prev.key } })
  ok(r.status === 200 && r.j.n >= 2 && r.j.total >= 656 + 214, JSON.stringify(r.j)) // ممكن يبقى فيه مضيفين من تشغيل قديم في نفس الأسبوع
  const hs = await kinds(H.id, 'hsal'), as = await kinds(O.id, 'asal')
  ok(hs.length === 1 && hs[0].amount === 52400 && hs[0].avail <= Date.now(), JSON.stringify(hs))
  ok(as.length === 2 && as.reduce((s, x) => s + x.amount, 0) === (132 + 43) * 100, JSON.stringify(as))
  const v = (await api('/api/collections/vips/records/' + H.id, { token: su })).j
  ok(v.level === 3 && v.until > Date.now() + 2 * 86400e3, JSON.stringify(v))
  const again = await api('/api/kemet/oc/earn/salary/pay', { method: 'POST', token: A.token, oc: OC, body: { week: prev.key } })
  ok(again.status === 400, 'second pay ' + again.status)
  const m = await me(H)
  ok(m.available >= 52400, 'salary is withdrawable ' + m.available)
})
await t('salary table is editable by the owner; a broken table is refused', async () => {
  const bad = await api('/api/kemet/oc/earn/salary/cfg', { method: 'POST', token: A.token, oc: OC, body: { tiers: [{ dia: 300000, egp: 100 }, { dia: 600000, egp: 50 }] } })
  ok(bad.status === 400, 'bad ' + bad.status)
  const good = await api('/api/kemet/oc/earn/salary/cfg', { method: 'POST', token: A.token, oc: OC, body: { missPct: 60, hostPct: 75 } })
  ok(good.status === 200 && good.j.missPct === 60 && good.j.hostPct === 75 && good.j.tiers.length === 20, JSON.stringify(good.j).slice(0, 200))
  ok([403, 404].includes((await api('/api/kemet/oc/earn/salary', { token: H.token })).status), 'members cannot read')
})
await t('back to percent mode: gifts earn a percentage again', async () => {
  ok((await save({ mode: 'pct' })).j.immediate === true)
  ok((await gift(H)).status === 200)
  ok((await kinds(H.id, 'gift')).length === 1)
})

await api('/api/collections/config/records/salary', { method: 'DELETE', token: su })
await api('/api/collections/owner_kv/records/salshare', { method: 'DELETE', token: su })
await save({ on: false })
await save({ mode: 'pct' })
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
