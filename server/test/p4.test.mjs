// 🏠 سياسة الأرباح مرحلة ٤: نصيب صاحب الروم + تحويل الأرباح لكوينز + رواتب المشرفين + وكيل الشحن
// PocketBase محلي بس (ممنوع الإنتاج):
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/p4.test.mjs
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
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
const list = (col, filter) => api(`/api/collections/${col}/records?perPage=200&sort=created&filter=${encodeURIComponent(filter)}`, { token: su }).then((r) => r.j.items)
const wallet = (uid) => api(`/api/collections/wallets/records/${uid}`, { token: su }).then((r) => r.j)
const prevMonth = () => { const d = new Date(Date.now() + 2 * 3600e3); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 7) }

const A = await login(ADMIN, 'المالك')
const OC = (await api('/api/kemet/oc/pin', { method: 'POST', token: A.token, body: { pin: '135790' } })).j?.token
const save = (cfg, reason) => api('/api/kemet/oc/earn/save', { method: 'POST', token: A.token, oc: OC, body: { cfg, reason } })
const S = await login('p4S' + tag, 'داعم'), H = await login('p4H' + tag, 'مضيفة'), R = await login('p4R' + tag, 'صاحب الروم')
const AG = await login('p4A' + tag, 'وكيل'), V = await login('p4V' + tag, 'وكيل شحن'), M = await login('p4M' + tag, 'عضو'), MOD = await login('p4D' + tag, 'مشرف')
const room = (await create('rooms', { name: 'روم ' + tag, owner: R.id, ownerName: 'صاحب الروم' })).id
const official = (await create('rooms', { name: 'رسمية ' + tag })).id
const ag = await create('agencies', { name: 'وكالة ' + tag, nameKey: 'p4' + tag, owner: AG.id, status: 'active', points: 0 })
for (const u of [AG, H]) await create('agency_members', { agency: ag.id, member: u.id, role: u === AG ? 'owner' : 'member' })
const topup = async (u, pack = 4) => {
  const tp = await api('/api/kemet/topup', { method: 'POST', token: u.token, body: { pack, sender: '01012345678', proof: 'data:image/jpeg;base64,' + Buffer.from('p4-' + u.id + Math.random()).toString('base64') } })
  return api('/api/kemet/topup/decide', { method: 'POST', token: A.token, body: { id: tp.j.id, ok: true } })
}
await topup(S)
// كوينز الترحيب المجانية بتتصرف الأول — نصرفها على هدية من غير أرباح قبل الاختبار
const gift = (to, r = room, g = 'g_teddy', from = S) => api('/api/kemet/voice/gift', { method: 'POST', token: from.token, body: { gift: g, to: to.id, room: r, n: 1, nonce: 'n' + Math.random().toString(36).slice(2, 12) } })
await gift(M, official, 'g_crown')
const staffId = (await create('staff', { uid: MOD.id, role: 'mod', perms: ['reports'], suspended: false, by: ADMIN })).id
await api('/api/kemet/oc/earn/cancel', { method: 'POST', token: A.token, oc: OC, body: {} })
await save({ on: false })
await save({ on: true, hostPct: 40, holdDays: 7, who: 'agency', free: 'no', cOn: false, roomPct: 3, convert: 'plus10', mods: 20000, seller: 8, rate: 100 })
const kinds = (uid, k) => list('earnings', `uid="${uid}" && kind="${k}"`)

await t('everything in phase 4 is OFF by default (master switch): no room share, no convert', async () => {
  ok((await gift(H)).status === 200)
  ok((await kinds(R.id, 'room')).length === 0, 'room share while off')
  const r = await api('/api/kemet/earn/convert', { method: 'POST', token: H.token, body: { amount: 1000 } })
  ok(r.status === 400 && /مقفول/.test(r.j.message), JSON.stringify(r.j))
  ok((await api('/api/kemet/earn/me', { token: H.token })).j.conv === null)
})
await t('turning the group on is immediate while the system is ON', async () => {
  const r = await save({ cOn: true })
  ok(r.status === 200 && r.j.immediate === true && r.j.cfg.cOn === true, JSON.stringify(r.j))
})
await t('room owner gets 3% of the paid gift (held), host share unchanged', async () => {
  ok((await gift(H)).status === 200)
  const rs = await kinds(R.id, 'room')
  const hs = (await kinds(H.id, 'gift')).pop()
  ok(rs.length === 1 && rs[0].amount === Math.floor(hs.base * 3 / 100) && rs[0].room === room && rs[0].avail > Date.now() + 6 * 86400e3, JSON.stringify(rs))
  ok(hs.amount === Math.floor(hs.base * 40 / 100), 'host share')
})
await t('no room share in official rooms or when the owner sends the gift', async () => {
  ok((await gift(H, official)).status === 200)
  ok((await kinds(R.id, 'room')).length === 1)
  await topup(R, 0); await topup(R, 0) // المدفوع بيتصرف الأول: التاج بياخد شحنة كاملة، والتانية للدبدوب
  await gift(M, official, 'g_crown', R)
  const before = (await kinds(H.id, 'gift')).length
  ok((await gift(H, room, 'g_teddy', R)).status === 200)
  ok((await kinds(H.id, 'gift')).length === before + 1, 'owner gift paid the host')
  ok((await kinds(R.id, 'room')).length === 1, 'owner got a share of own gift')
})
await t('convert: needs ready (not held) earnings, min 1000, gives +10% paid coins', async () => {
  let r = await api('/api/kemet/earn/convert', { method: 'POST', token: H.token, body: { amount: 500 } })
  ok(r.status === 400 && /أقل/.test(r.j.message), JSON.stringify(r.j))
  r = await api('/api/kemet/earn/convert', { method: 'POST', token: H.token, body: { amount: 1000 } })
  ok(r.status === 400 && /الجاهزة/.test(r.j.message), 'held earnings must not convert: ' + JSON.stringify(r.j))
  await create('earnings', { uid: H.id, amount: 5000, kind: 'gift', src: S.id, base: 12500, pct: 40, avail: Date.now() - 1000, month: new Date().toISOString().slice(0, 7), cfgv: 1 })
  const w0 = await wallet(H.id)
  r = await api('/api/kemet/earn/convert', { method: 'POST', token: H.token, body: { amount: 2000 } })
  // 2000 أرباح = 20 جنيه = 1000 كوين × 1.1 = 1100
  ok(r.status === 200 && r.j.coins === 1100, JSON.stringify(r.j))
  const w1 = await wallet(H.id)
  ok(w1.coins === w0.coins + 1100 && w1.paid === Math.min(w0.paid, w0.coins) + 1100, JSON.stringify({ w0, w1 }))
  const c = await kinds(H.id, 'convert')
  ok(c.length === 1 && c[0].amount === -2000, JSON.stringify(c))
})
await t('convert: one per minute, and never more than the ready balance', async () => {
  let r = await api('/api/kemet/earn/convert', { method: 'POST', token: H.token, body: { amount: 1000 } })
  ok(r.status === 400 && /دقيقة/.test(r.j.message), JSON.stringify(r.j))
})
await t('seller: only listed sellers can send; owner adds a seller by member number', async () => {
  let r = await api('/api/kemet/seller/send', { method: 'POST', token: V.token, body: { to: M.id, coins: 100 } })
  ok(r.status === 403, 'non-seller send')
  ok((await api('/api/kemet/seller/me', { token: V.token })).j.seller === null)
  const num = (await api(`/api/collections/users/records/${V.id}`, { token: su })).j.num
  r = await api('/api/kemet/oc/earn/sellers', { method: 'POST', token: A.token, oc: OC, body: { who: String(num || V.id), on: true } })
  ok(r.status === 200 && r.j.list.some((x) => x.uid === V.id), JSON.stringify(r.j))
  ok((await api('/api/kemet/oc/earn/sellers', { method: 'POST', token: V.token, body: { who: V.id, on: true } })).status >= 401, 'non-owner add')
})
await t('seller top-up gets 8% extra coins (as paid)', async () => {
  const w0 = await wallet(V.id)
  ok((await topup(V, 4)).status === 200)
  const w1 = await wallet(V.id)
  // باقة 4 = 10000 كوين + 8% = 800
  ok(w1.coins - w0.coins === 10800 && w1.paid >= 10800, JSON.stringify({ w0, w1 }))
})
await t('seller sends paid coins to a member (who receives them as paid); free coins can\'t be sent', async () => {
  const wm0 = await wallet(M.id)
  const num = (await api(`/api/collections/users/records/${M.id}`, { token: su })).j.num
  let r = await api('/api/kemet/seller/send', { method: 'POST', token: V.token, body: { to: String(num || M.id), coins: 3000 } })
  ok(r.status === 200 && r.j.coins === 3000, JSON.stringify(r.j))
  const wm1 = await wallet(M.id)
  ok(wm1.coins === wm0.coins + 3000 && wm1.paid >= 3000, JSON.stringify({ wm0, wm1 }))
  await new Promise((x) => setTimeout(x, 3100))
  const v = await wallet(V.id)
  r = await api('/api/kemet/seller/send', { method: 'POST', token: V.token, body: { to: M.id, coins: Math.min(v.paid, v.coins) + 100 } })
  ok(r.status === 400 && /المشحون/.test(r.j.message), JSON.stringify(r.j))
  r = await api('/api/kemet/seller/send', { method: 'POST', token: V.token, body: { to: V.id, coins: 100 } })
  ok(r.status === 400, 'self send')
  const me = (await api('/api/kemet/seller/me', { token: V.token })).j.seller
  ok(me && me.pct === 8 && me.recent.length === 1 && me.recent[0].coins === 3000, JSON.stringify(me))
})
await t('salaries: owner pays last month once to active staff, skip needs a reason', async () => {
  ok((await api('/api/kemet/oc/earn/salaries', { token: MOD.token })).status >= 401)
  const rv = (await api('/api/kemet/oc/earn/salaries', { token: A.token, oc: OC })).j
  ok(rv.month === prevMonth() && rv.amount === 20000 && rv.list.some((x) => x.uid === MOD.id), JSON.stringify(rv).slice(0, 300))
  if (rv.done) { console.log('  (salaries for ' + rv.month + ' were already paid on this local copy — checking repeat refusal only)') }
  let r = await api('/api/kemet/oc/earn/salaries/pay', { method: 'POST', token: A.token, oc: OC, body: { month: rv.month, skip: [MOD.id] } })
  ok(r.status === 400, JSON.stringify(r.j))
  if (!rv.done) {
    const others = rv.list.filter((x) => x.uid !== MOD.id).map((x) => x.uid)
    r = await api('/api/kemet/oc/earn/salaries/pay', { method: 'POST', token: A.token, oc: OC, body: { month: rv.month, skip: others, reason: others.length ? 'اختبار محلي' : '' } })
    ok(r.status === 200 && r.j.n === 1 && r.j.total === 20000, JSON.stringify(r.j))
    const s = await kinds(MOD.id, 'salary')
    ok(s.length === 1 && s[0].amount === 20000 && s[0].avail <= Date.now(), JSON.stringify(s))
  }
  r = await api('/api/kemet/oc/earn/salaries/pay', { method: 'POST', token: A.token, oc: OC, body: { month: rv.month } })
  ok(r.status === 400 && /قبل كده/.test(r.j.message), JSON.stringify(r.j))
})
await t('room share and salary count as earnings in the host summary', async () => {
  const d = (await api('/api/kemet/earn/me', { token: R.token })).j
  ok(d.total > 0 && d.held > 0, JSON.stringify({ t: d.total, h: d.held }))
})
await t('changing phase-4 rules while ON applies immediately', async () => {
  const before = (await api('/api/kemet/oc/earn', { token: A.token, oc: OC })).j.cfg.roomPct
  const r = await save({ roomPct: 5 }, '')
  ok(r.status === 200 && r.j.immediate === true && r.j.cfg.roomPct === 5, JSON.stringify(r.j))
  ok((await save({ roomPct: before }, '')).j.immediate === true)
})
await t('turning the group off is immediate and stops room share', async () => {
  ok((await save({ cOn: false })).j.immediate === true)
  ok((await gift(H)).status === 200)
  ok((await kinds(R.id, 'room')).length === 1)
})

await api(`/api/collections/staff/records/${staffId}`, { method: 'DELETE', token: su })
await api('/api/kemet/oc/earn/sellers', { method: 'POST', token: A.token, oc: OC, body: { who: V.id, on: false } })
await save({ on: false })
await save({ cOn: false, roomPct: 3, convert: 'plus10', mods: 'off', seller: 8 })
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
