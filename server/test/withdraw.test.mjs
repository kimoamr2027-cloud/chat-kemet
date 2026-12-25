// 💸 سحب الأرباح (مرحلة ٢): القواعد + الخصم والرجوع + المراجعة بصلاحية + الخصوصية
// PocketBase محلي بس (ممنوع الإنتاج):
//   PB_URL=http://127.0.0.1:8098 PB_DB=<pb_data/data.db المحلي> SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/withdraw.test.mjs
// PB_DB: علشان نرجّع تاريخ إنشاء حسابات الاختبار لورا (قاعدة «عمر الحساب») — على النسخة المحلية بس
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
  return { id, token: a.token }
}
const create = (col, body) => api(`/api/collections/${col}/records`, { method: 'POST', token: su, body }).then((r) => { if (r.status !== 200) throw new Error(col + ' ' + JSON.stringify(r.j)); return r.j })
const age = (ids, days) => execFileSync('python3', ['-c', `import sqlite3,sys,datetime
c=sqlite3.connect(sys.argv[1], timeout=10)
d=(datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(days=int(sys.argv[2]))).strftime('%Y-%m-%d %H:%M:%S.000Z')
for i in sys.argv[3:]: c.execute('UPDATE users SET created=? WHERE id=?',(d,i))
c.commit()`, DB, String(days), ...ids])
const earn = (uid, amount, readyIn = -1000) => create('earnings', { uid, amount, kind: 'gift', src: 'srcX' + tag, base: amount, pct: 40, avail: Date.now() + readyIn, month: new Date().toISOString().slice(0, 7), cfgv: 1 })

const A = await login(ADMIN, 'المالك')
let OC = (await api('/api/kemet/oc/pin', { method: 'POST', token: A.token, body: { pin: '135790' } })).j?.token
if (!OC) OC = (await api('/api/kemet/oc/unlock', { method: 'POST', token: A.token, body: { pin: '135790' } })).j?.token
const save = (cfg, reason) => api('/api/kemet/oc/earn/save', { method: 'POST', token: A.token, oc: OC, body: { cfg, reason } })
const H = await login('wdH' + tag, 'مضيفة'), H2 = await login('wdK' + tag, 'مضيف كبير'), M = await login('wdM' + tag, 'مساعد مالي'), N = await login('wdN' + tag, 'أدمن عادي'), S = await login('wdS' + tag, 'عضو')
const me = (u) => api('/api/kemet/earn/me', { token: u.token }).then((r) => r.j)
const req = (u, body) => api('/api/kemet/earn/withdraw', { method: 'POST', token: u.token, body })
const decide = (u, body) => api('/api/kemet/payouts/decide', { method: 'POST', token: u.token, body })
const VC = { method: 'vodafone', account: '010 1234 5678' }

// البداية: نظام الأرباح شغال، السحب مقفول، الإعدادات على المقترح
await save({ on: false })
await save({ on: true, hostPct: 40, holdDays: 7, who: 'agency', wOn: false, minW: 500, freq: 'weekly', monthMax: 20000, age: 30, wMethods: 'all' })
await earn(H.id, 100000) // ١٠٠٠ ج جاهزة
await earn(H.id, 50000, 5 * 86400000) // ٥٠٠ ج لسه في الانتظار

await t('withdrawals are closed by default: the host sees it and a request is refused', async () => {
  const d = await me(H)
  ok(d.show && d.wd && d.wd.on === false && d.wd.can === false && d.wd.why.includes('مقفول'), JSON.stringify(d.wd))
  ok(d.available === 100000 && d.held === 50000, JSON.stringify({ a: d.available, h: d.held }))
  const r = await req(H, { egp: 600, ...VC })
  ok(r.status === 400 && /مقفول/.test(r.j.message), JSON.stringify(r.j))
})
await t('opening withdrawals is immediate even while the system is ON', async () => {
  const r = await save({ wOn: true })
  ok(r.status === 200 && r.j.immediate === true && r.j.cfg.wOn === true, JSON.stringify(r.j))
})
await t('a new account (younger than 30 days) cannot withdraw yet', async () => {
  const r = await req(H, { egp: 600, ...VC })
  ok(r.status === 400 && /30 يوم/.test(r.j.message), JSON.stringify(r.j))
})
age([H.id, H2.id, M.id], 40)
await t('amount rules: below minimum, above READY earnings (held excluded), bad numbers', async () => {
  let r = await req(H, { egp: 400, ...VC }); ok(r.status === 400 && /أقل سحب 500/.test(r.j.message), 'min ' + JSON.stringify(r.j))
  r = await req(H, { egp: 1200, ...VC }); ok(r.status === 400 && /1000 جنيه بس/.test(r.j.message), 'avail ' + JSON.stringify(r.j))
  r = await req(H, { egp: 600, method: 'vodafone', account: '01112345678' }); ok(r.status === 400 && /010/.test(r.j.message), 'vc prefix ' + JSON.stringify(r.j))
  r = await req(H, { egp: 600, method: 'instapay', account: 'nour@instapay' }); ok(r.status === 400 && /الاسم/.test(r.j.message), 'ip holder ' + JSON.stringify(r.j))
  r = await req(H, { egp: 600, method: 'bank', account: 'EG12', holder: 'نور محمد' }); ok(r.status === 400 && /IBAN/.test(r.j.message), 'bank ' + JSON.stringify(r.j))
  r = await req(H, { egp: 600, method: 'paypal', account: 'x' }); ok(r.status === 400 && /مش متاحة/.test(r.j.message), 'method ' + JSON.stringify(r.j))
})
let w1
await t('valid request (Arabic digits ok): deducted from ready earnings at once; earned stats unchanged', async () => {
  const r = await req(H, { egp: '٦٠٠', method: 'vodafone', account: '٠١٠١٢٣٤٥٦٧٨' })
  ok(r.status === 200 && r.j.status === 'pending' && r.j.egp === 600 && r.j.amount === 60000 && r.j.account === '01012345678', JSON.stringify(r.j))
  w1 = r.j
  const d = await me(H)
  ok(d.available === 40000 && d.total === 90000 && d.today === 150000, JSON.stringify({ a: d.available, t: d.total, today: d.today }))
  ok(d.wd.can === false && /بيتراجع/.test(d.wd.why) && d.wd.list[0].id === w1.id && !('byName' in d.wd.list[0]), JSON.stringify(d.wd))
  ok(d.wd.last.account === '01012345678', 'remembers last account')
})
await t('only one pending request at a time', async () => {
  const r = await req(H, { egp: 500, ...VC })
  ok(r.status === 400 && /بيتراجع/.test(r.j.message), JSON.stringify(r.j))
})
await t('review queue: 404 for members and staff WITHOUT the payouts permission', async () => {
  ok((await api('/api/kemet/oc/staff/save', { method: 'POST', token: A.token, oc: OC, body: { uid: N.id, role: 'manager' } })).status === 200)
  ok((await api('/api/kemet/payouts', { token: S.token })).status === 404)
  ok((await api('/api/kemet/payouts', { token: N.token })).status === 404, 'manager role has no payouts by default')
  ok((await decide(N, { id: w1.id, ok: true, ref: '123456' })).status === 404)
})
await t('assistant WITH payouts permission sees the queue with account + fraud hints', async () => {
  const s = await api('/api/kemet/oc/staff/save', { method: 'POST', token: A.token, oc: OC, body: { uid: M.id, role: 'custom', perms: ['payouts'] } })
  ok(s.status === 200, JSON.stringify(s.j))
  const q = await api('/api/kemet/payouts', { token: M.token })
  ok(q.status === 200, JSON.stringify(q.j))
  const p = q.j.pending.find((x) => x.id === w1.id)
  ok(p && p.account === '01012345678' && p.name === 'مضيفة' && p.ageDays >= 39 && p.earned === 150000 && p.topPct === 100 && p.paidBefore === 0, JSON.stringify(p))
  ok(q.j.totals.pendingEgp >= 600)
})
await t('reject needs a reason; rejecting returns the earnings', async () => {
  let r = await decide(M, { id: w1.id, ok: false })
  ok(r.status === 400 && /سبب/.test(r.j.message), JSON.stringify(r.j))
  r = await decide(M, { id: w1.id, ok: false, note: 'الرقم مش باسمك' })
  ok(r.status === 200 && r.j.status === 'rejected' && r.j.byName === 'مساعد مالي', JSON.stringify(r.j))
  const d = await me(H)
  ok(d.available === 100000 && d.wd.list[0].status === 'rejected' && d.wd.list[0].note === 'الرقم مش باسمك', JSON.stringify({ a: d.available, l: d.wd.list[0] }))
  ok((await decide(M, { id: w1.id, ok: true, ref: '999' })).status === 400, 'cannot decide twice')
})
await t('a rejected request does not count toward the weekly limit; the host can cancel a pending one', async () => {
  const r = await req(H, { egp: 500, method: 'instapay', account: 'nour@instapay', holder: 'نور محمد' })
  ok(r.status === 200, JSON.stringify(r.j))
  ok((await api('/api/kemet/earn/withdraw/cancel', { method: 'POST', token: S.token, body: { id: r.j.id } })).status === 400, 'others cannot cancel')
  const c = await api('/api/kemet/earn/withdraw/cancel', { method: 'POST', token: H.token, body: { id: r.j.id } })
  ok(c.status === 200, JSON.stringify(c.j))
  ok((await me(H)).available === 100000)
})
let w3
await t('paid needs the transfer reference; paid stays deducted and the host sees the reference', async () => {
  w3 = (await req(H, { egp: 700, ...VC })).j
  ok(w3 && w3.status === 'pending', JSON.stringify(w3))
  let r = await decide(M, { id: w3.id, ok: true })
  ok(r.status === 400 && /رقم عملية/.test(r.j.message), JSON.stringify(r.j))
  r = await decide(M, { id: w3.id, ok: true, ref: 'VC-778899' })
  ok(r.status === 200 && r.j.status === 'paid', JSON.stringify(r.j))
  const d = await me(H)
  ok(d.available === 30000 && d.wd.list[0].ref === 'VC-778899', JSON.stringify({ a: d.available, l: d.wd.list[0] }))
})
await t('weekly limit: after a paid request the next one waits for next week (date shown)', async () => {
  await earn(H.id, 100000)
  const d = await me(H)
  ok(d.wd.can === false && /الأسبوع/.test(d.wd.why) && d.wd.nextAt > Date.now(), JSON.stringify(d.wd))
  const r = await req(H, { egp: 500, ...VC })
  ok(r.status === 400 && /الأسبوع/.test(r.j.message), JSON.stringify(r.j))
})
await t('monthly maximum', async () => {
  await earn(H2.id, 2500000)
  const r = await req(H2, { egp: 20001, ...VC })
  ok(r.status === 400 && /20000 جنيه بس/.test(r.j.message), JSON.stringify(r.j))
})
await t('staff cannot approve their own request (the owner can review any)', async () => {
  await earn(M.id, 100000)
  const r = (await req(M, { egp: 500, ...VC })).j
  ok(r && r.status === 'pending', JSON.stringify(r))
  const x = await decide(M, { id: r.id, ok: true, ref: 'self-1' })
  ok(x.status === 400 && /بتاعك/.test(x.j.message), JSON.stringify(x.j))
  const y = await decide(A, { id: r.id, ok: false, note: 'اختبار المالك' })
  ok(y.status === 200 && y.j.status === 'rejected', JSON.stringify(y.j))
})
await t('narrowing payment methods applies immediately (no 7-day wait)', async () => {
  const before = (await api('/api/kemet/oc/earn', { token: A.token, oc: OC })).j.cfg.wMethods
  const r = await save({ wMethods: 'vc' }, '')
  ok(r.status === 200 && r.j.immediate === true && r.j.cfg.wMethods === 'vc', JSON.stringify(r.j))
  ok((await save({ wMethods: before }, '')).j.immediate === true)
})
await t('closing withdrawals is immediate; a pending request can still be reviewed', async () => {
  const p = (await req(H2, { egp: 1000, method: 'bank', account: 'EG380019000500000000263180002', holder: 'مضيف كبير', bank: 'البنك الأهلي' })).j
  ok(p && p.status === 'pending' && p.bank === 'البنك الأهلي', JSON.stringify(p))
  const r = await save({ wOn: false })
  ok(r.status === 200 && r.j.immediate === true, JSON.stringify(r.j))
  ok((await decide(A, { id: p.id, ok: true, ref: 'BANK-1' })).status === 200)
})
await t('owner panel shows payout totals; earned total excludes withdrawals; audit has the money trail', async () => {
  const d = (await api('/api/kemet/oc/earn', { token: A.token, oc: OC })).j
  ok(d.stats.payouts.paidEgp >= 1700 && d.stats.owed < d.stats.all, JSON.stringify(d.stats.payouts) + ' ' + d.stats.owed + '/' + d.stats.all)
  ok(d.schema.find((g) => g.g === 'withdraw').items.some((i) => i.k === 'wOn'))
  const au = (await api(`/api/collections/audit/records?perPage=50&sort=-created&filter=${encodeURIComponent("kind='money'")}`, { token: su })).j.items.map((x) => x.action)
  ok(au.some((a) => /دفع سحب #\w{6} 700/.test(a)) && au.some((a) => /رفض سحب #\w{6} 600/.test(a)) && au.some((a) => a.includes('طلب سحب')), au.slice(0, 6).join(' | '))
})
await t('withdrawals and earnings tables are closed to the public API', async () => {
  ok([403, 404].includes((await api('/api/collections/withdrawals/records', { token: H.token })).status))
  ok([403, 404].includes((await api(`/api/collections/withdrawals/records/${w3.id}`, { token: H.token })).status))
})

// ===== 💸 السحب الاحترافي: المحافظ + رقم الطلب + صورة التحويل + سعر دولار واحد =====
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const W1 = await login('wdE' + tag, 'مضيف اتصالات'), W2 = await login('wdO' + tag, 'مضيفة أورنج'), W3 = await login('wdW' + tag, 'مضيف وي')
age([W1.id, W2.id, W3.id], 40)
for (const u of [W1, W2, W3]) await earn(u.id, 100000)
await save({ wOn: true })
let pw
await t('new wallets: Etisalat/Orange/WE with their own number prefix, no holder name needed', async () => {
  const d = await me(W1)
  const keys = d.wd.methods.map((m) => m[0]).join(',')
  ok(keys === 'vodafone,etisalat,orange,we,instapay,bank', keys)
  let r = await req(W1, { egp: 500, method: 'etisalat', account: '01012345678' })
  ok(r.status === 400 && /011/.test(r.j.message) && /اتصالات كاش/.test(r.j.message), JSON.stringify(r.j))
  r = await req(W1, { egp: 500, method: 'etisalat', account: '011 1234 5678' }); ok(r.status === 200 && r.j.account === '01112345678', JSON.stringify(r.j)); pw = r.j
  r = await req(W2, { egp: 500, method: 'orange', account: '01112345678' }); ok(r.status === 400 && /012/.test(r.j.message), JSON.stringify(r.j))
  r = await req(W2, { egp: 500, method: 'orange', account: '01212345678' }); ok(r.status === 200, JSON.stringify(r.j))
  r = await req(W3, { egp: 500, method: 'we', account: '01512345678' }); ok(r.status === 200, JSON.stringify(r.j))
})
await t('order number: shown to the host and in the review queue', async () => {
  ok(pw.no === '#' + pw.id.slice(-6).toUpperCase(), JSON.stringify(pw))
  const d = await me(W1)
  ok(d.wd.list[0].no === pw.no && d.wd.list[0].hasProof === false, JSON.stringify(d.wd.list[0]))
  const q = (await api('/api/kemet/payouts', { token: A.token })).j
  const p = q.pending.find((x) => x.id === pw.id)
  ok(p && p.no === pw.no && q.methods.etisalat === 'اتصالات كاش', JSON.stringify(p))
})
await t('one dollar rate for the whole site (from the top-up settings)', async () => {
  const usd = (await api('/api/kemet/pay', { token: W1.token })).j.usd
  const d = await me(W1)
  ok(usd > 0 && d.usdRate === usd, usd + ' vs ' + d.usdRate)
  ok(Math.abs(pw.usd - Math.round((500 / usd) * 100) / 100) < 0.001, pw.usd + ' / ' + usd)
  const oc = (await api('/api/kemet/oc/earn', { token: A.token, oc: OC })).j
  ok(!oc.schema.some((g) => g.items.some((i) => i.k === 'usdRate')), 'old usdRate option is gone from the earnings panel')
})
await t('transfer proof: bad image refused; paid with proof → host (and reviewer) can open it, others cannot', async () => {
  let r = await decide(A, { id: pw.id, ok: true, ref: 'ET-1', proof: 'data:text/html;base64,AAAA' })
  ok(r.status === 400 && /صورة التحويل/.test(r.j.message), JSON.stringify(r.j))
  r = await decide(A, { id: pw.id, ok: true, ref: 'ET-1', proof: PNG })
  ok(r.status === 200 && r.j.status === 'paid' && r.j.hasProof === true, JSON.stringify(r.j))
  ok(!('proof' in r.j), 'proof is not sent in lists')
  const d = await me(W1)
  ok(d.wd.list[0].hasProof === true && !('proof' in d.wd.list[0]), JSON.stringify(d.wd.list[0]))
  const g = (u) => api('/api/kemet/earn/withdraw/proof?id=' + pw.id, { token: u.token })
  let x = await g(W1); ok(x.status === 200 && x.j.proof === PNG && x.j.no === pw.no, JSON.stringify(x.j).slice(0, 120))
  x = await g(A); ok(x.status === 200, 'reviewer')
  x = await g(W2); ok(x.status === 404, 'other host ' + x.status)
  x = await g(S); ok(x.status === 404, 'member ' + x.status)
  const au = (await api(`/api/collections/audit/records?perPage=5&sort=-created&filter=${encodeURIComponent("kind='money'")}`, { token: su })).j.items.map((y) => y.action)
  ok(au.some((a) => a.includes('دفع سحب ' + pw.no)), au.join(' | '))
})
await t('reject ignores any proof; paid without proof still works', async () => {
  const q = (await api('/api/kemet/payouts', { token: A.token })).j.pending
  const o = q.find((x) => x.method === 'orange'), w = q.find((x) => x.method === 'we')
  let r = await decide(A, { id: o.id, ok: false, note: 'الرقم غلط', proof: PNG })
  ok(r.status === 200 && r.j.hasProof === false, JSON.stringify(r.j))
  r = await decide(A, { id: w.id, ok: true, ref: 'WE-1' })
  ok(r.status === 200 && r.j.hasProof === false, JSON.stringify(r.j))
  ok((await api('/api/kemet/earn/withdraw/proof?id=' + w.id, { token: W3.token })).status === 404)
})
await t('the host sees a support contact', async () => {
  const d = await me(W1)
  ok(d.wd.support && d.wd.support.uid, JSON.stringify(d.wd.support))
})

// رجّع الإعدادات زي ما كانت
await save({ on: false })
await save({ wOn: false, minW: 500, freq: 'weekly', monthMax: 20000, age: 30, wMethods: 'all' })
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
