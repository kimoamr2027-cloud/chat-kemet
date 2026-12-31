// 💎 سياسة الأرباح (مرحلة ١): الكوينز المدفوعة بس + الوكيل + قاعدة السبع أيام + صلاحيات اللوحة
// PocketBase محلي بس (ممنوع الإنتاج):
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid أدمن> node server/test/earn.test.mjs
// الدخول بـ idToken = 'member:<id>' (سيرفر تسجيل دخول وهمي محلي في KEMET_IDTK_URL)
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
const rec = (col, id) => api(`/api/collections/${col}/records/${id}`, { token: su }).then((r) => r.j)
const create = (col, body) => api(`/api/collections/${col}/records`, { method: 'POST', token: su, body }).then((r) => { if (r.status !== 200) throw new Error(col + ' ' + JSON.stringify(r.j)); return r.j })
const earnOf = async (uid) => (await api(`/api/collections/earnings/records?perPage=200&filter=${encodeURIComponent(`uid="${uid}"`)}&sort=created`, { token: su })).j.items
const wallet = (uid) => rec('wallets', uid)

const A = await login(ADMIN, 'الأدمن')
const H = await login('earnH' + tag, 'مضيفة'), S = await login('earnS' + tag, 'داعم'), O = await login('earnO' + tag, 'وكيل'), X = await login('earnX' + tag, 'عضو برا')
const room = (await api('/api/collections/rooms/records?perPage=1', { token: su })).j.items[0]?.id || (await create('rooms', { name: 'اختبار' })).id
const gift = (from, to, g, n = 1) => api('/api/kemet/voice/gift', { method: 'POST', token: from.token, body: { gift: g, to: to.id, room, n, nonce: 'n' + Math.random().toString(36).slice(2, 12) } })

// المالك: أول أدمن يعيّن رقم سري (محلي)
let OC = (await api('/api/kemet/oc/pin', { method: 'POST', token: A.token, body: { pin: '135790' } })).j?.token
const P = () => api('/api/kemet/oc/earn', { token: A.token, oc: OC })
const save = (cfg, reason) => api('/api/kemet/oc/earn/save', { method: 'POST', token: A.token, oc: OC, body: { cfg, reason } })

await t('owner panel loads: system OFF by default, balanced = recommended values', async () => {
  const r = await P()
  ok(r.status === 200, 'status ' + r.status + ' ' + JSON.stringify(r.j))
  ok(r.j.cfg.on === false && r.j.cfg.hostPct === 40 && r.j.cfg.holdDays === 0 && r.j.cfg.free === 'no' && r.j.cfg.who === 'agency', JSON.stringify(r.j.cfg))
  ok(r.j.presets.safe.cfg.hostPct === 30 && r.j.presets.growth.cfg.hostPct === 50 && r.j.notice === 7)
})
await t('non-owner members get 404 on the panel (even an admin without the PIN token)', async () => {
  ok((await api('/api/kemet/oc/earn', { token: S.token })).status === 404)
  ok((await api('/api/kemet/oc/earn/save', { method: 'POST', token: H.token, body: { cfg: { on: true } } })).status === 404)
  ok((await api('/api/kemet/oc/earn', { token: A.token })).status === 401, 'admin without X-OC')
})

// الداعم: كوينز الترحيب (مجانية) + شحن ١٠٠ جنيه = ٦٠٠٠ مدفوعة
const W0 = (await wallet(S.id)).coins
await t('top-up marks coins as paid; welcome coins stay free', async () => {
  const r = await api('/api/kemet/topup', { method: 'POST', token: S.token, body: { pack: 3, sender: '01012345678', proof: 'data:image/jpeg;base64,' + Buffer.from('earn-' + tag).toString('base64') } })
  ok(r.status === 200, 'topup ' + JSON.stringify(r.j))
  const d = await api('/api/kemet/topup/decide', { method: 'POST', token: A.token, body: { id: r.j.id, ok: true } })
  ok(d.status === 200, 'decide ' + JSON.stringify(d.j))
  const w = await wallet(S.id)
  ok(W0 > 100 && w.coins === W0 + 5000 && w.paid === 5000, JSON.stringify({ coins: w.coins, paid: w.paid }))
})
await t('system OFF: gifts create no earnings (and the 20% coin-back still works)', async () => {
  const hb = (await wallet(H.id)).coins
  ok((await gift(S, H, 'g_teddy')).status === 200)
  ok((await earnOf(H.id)).length === 0)
  ok((await wallet(H.id)).coins - hb === 20, 'coin back')
  const w = await wallet(S.id)
  ok(w.coins === W0 + 4900 && w.paid === 4900, 'paid coins spent first ' + JSON.stringify({ coins: w.coins, paid: w.paid }))
})
await t('turning ON while off applies immediately (nobody is earning yet)', async () => {
  const r = await save({ on: true })
  ok(r.status === 200 && r.j.immediate === true && r.j.cfg.on === true, JSON.stringify(r.j))
})
// الوكالة: الوكيل O صاحبها، والمضيفة H عضوة
const ag = await create('agencies', { name: 'وكالة اختبار ' + tag, nameKey: 'ag' + tag, owner: O.id, status: 'active', points: 0 })
await create('agency_members', { agency: ag.id, member: O.id, role: 'owner' })
await create('agency_members', { agency: ag.id, member: H.id, role: 'member' })

await t('gift from a member with paid coins: the whole gift earns (paid spent first)', async () => {
  // W0 مجاني + ٤٩٠٠ مدفوع. تاج ٥٠٠ = من المدفوع كله
  const paidPart = 500
  { const g = await gift(S, H, 'g_crown'); ok(g.status === 200, 'gift ' + JSON.stringify(g.j)) }
  const e = await earnOf(H.id)
  ok(e.length === 1 && e[0].base === paidPart && e[0].amount === Math.floor(paidPart * 0.4) && e[0].kind === 'gift' && e[0].pct === 40, JSON.stringify(e))
  const a = await earnOf(O.id)
  ok(a.length === 1 && a[0].amount === Math.floor(paidPart * 0.08) && a[0].kind === 'agent' && a[0].pct === 8, 'agent 8% ' + JSON.stringify(a))
  const w = await wallet(S.id)
  ok(w.coins === W0 + 4900 - paidPart && w.paid === 4900 - paidPart, JSON.stringify({ coins: w.coins, paid: w.paid }))
})
await t('fully paid gift: host 40%, agent 8% from the chat share (host not reduced)', async () => {
  ok((await gift(S, H, 'g_car')).status === 200)
  const e = (await earnOf(H.id)).at(-1), a = (await earnOf(O.id)).at(-1)
  ok(e.base === 2000 && e.amount === 800, JSON.stringify(e))
  ok(a.amount === 160, JSON.stringify(a))
  ok(e.avail <= Date.now() + 60000, 'ready right away (holdDays 0)')
})
await t('member outside any agency earns nothing (who = agency members only)', async () => {
  ok((await gift(S, X, 'g_crown')).status === 200)
  ok((await earnOf(X.id)).length === 0)
})
await t('lucky gifts earn nothing by default', async () => {
  const before = (await earnOf(H.id)).length
  ok((await gift(S, H, 'lk_box')).status === 200)
  ok((await earnOf(H.id)).length === before)
})
await t('free coins received later are spent after the paid ones (paid part not over-counted)', async () => {
  ok((await api('/api/kemet/gift', { method: 'POST', token: A.token, body: { uid: S.id, amount: 1000 } })).status === 200)
  const before = await wallet(S.id)
  ok(before.coins - before.paid === W0 + 1000, 'free W0+1000 ' + JSON.stringify(before))
  const paidPart = Math.min(2000, before.paid)
  ok((await gift(S, H, 'g_car')).status === 200) // المدفوع الأول، والباقي من المجاني
  const e = (await earnOf(H.id)).at(-1)
  ok(e.base === paidPart && e.amount === Math.floor(paidPart * 0.4), JSON.stringify({ e, paidPart }))
  ok((await wallet(S.id)).paid === before.paid - paidPart, 'paid went down first')
})
await t('agency owner receiving a gift: host share only, no commission to himself', async () => {
  // المدفوع اتصرف كله في الهدايا اللي فاتت (المدفوع بيتصرف الأول): نزوّد ٥٠٠ مدفوعة (محلي بس)
  { const w = await rec('wallets', S.id); await api('/api/collections/wallets/records/' + S.id, { method: 'PATCH', token: su, body: { coins: w.coins + 500, paid: Math.min(w.paid || 0, w.coins) + 500 } }) }
  const before = (await earnOf(O.id)).length
  ok((await gift(S, O, 'g_crown')).status === 200)
  const e = await earnOf(O.id)
  ok(e.length === before + 1 && e.at(-1).kind === 'gift' && e.at(-1).amount === 200, JSON.stringify(e.slice(before)))
})

// ⚡ من غير فترة الـ٧ أيام: أي تغيير بيتطبق على طول ومن غير سبب
// باقة ١٠٠ ج بقت ٥٬٠٠٠ (بعد #160) بدل ٦٬٠٠٠ — نزوّد رصيد عضو الاختبار علشان الهدايا الجاية (محلي بس)
{ const w = await rec('wallets', S.id); await api('/api/collections/wallets/records/' + S.id, { method: 'PATCH', token: su, body: { coins: w.coins + 2000, paid: (w.paid || 0) + 2000 } }) }
await t('a live change while ON applies immediately, no reason needed (old earnings stay as they were)', async () => {
  const r = await save({ hostPct: 45 }, '')
  ok(r.status === 200 && r.j.immediate === true && r.j.cfg.hostPct === 45 && !r.j.pending, JSON.stringify(r.j))
  const old = (await earnOf(H.id)).map((x) => x.amount).join(',')
  { const g = await gift(S, H, 'g_crown'); ok(g.status === 200, 'gift ' + JSON.stringify(g.j)) }
  const e = await earnOf(H.id)
  ok(e.at(-1).pct === 45 && e.at(-1).amount === 225, JSON.stringify(e.at(-1)))
  ok(e.slice(0, -1).map((x) => x.amount).join(',') === old, 'old earnings unchanged')
})
// تغيير متجدول قديم (من قبل الإلغاء) لسه بيتطبق في معاده، والمالك يقدر يلغيه
const inject = async (at, cfgPatch) => {
  const kv = await rec('owner_kv', 'earnpolicy')
  kv.data.pending = { cfg: Object.assign({}, kv.data.cfg, cfgPatch), at, reason: 'تغيير قديم', by: A.id, created: Date.now(), changes: [{ k: 'minW', q: 'أقل سحب', from: '-', to: '-', live: true }] }
  return api('/api/collections/owner_kv/records/earnpolicy', { method: 'PATCH', token: su, body: { data: kv.data } })
}
await t('an old scheduled change can still be cancelled', async () => {
  ok((await inject(Date.now() + 86400000, { minW: 1000 })).status === 200)
  ok((await P()).j.pending, 'pending shown')
  ok((await api('/api/kemet/oc/earn/cancel', { method: 'POST', token: A.token, oc: OC })).j.ok === true)
  ok((await P()).j.pending === null)
})
await t('an old scheduled change still applies by itself on its date', async () => {
  const minW = (await P()).j.cfg.minW === 1000 ? 500 : 1000
  ok((await inject(Date.now() - 1000, { minW })).status === 200)
  { const g = await gift(S, H, 'g_rose'); ok(g.status === 200, 'gift ' + JSON.stringify(g.j)) }
  const p = await P()
  ok(p.j.cfg.minW === minW && p.j.pending === null && p.j.cfg.hostPct === 45, JSON.stringify({ c: p.j.cfg.minW, pe: p.j.pending }))
})
await t('next-phase settings (community etc.) apply immediately — nobody affected yet', async () => {
  const r = await save({ famMax: 100 }, '')
  ok(r.status === 200 && r.j.immediate === true && r.j.cfg.famMax === 100, JSON.stringify(r.j))
})
await t('invalid values are ignored (only the offered choices are accepted)', async () => {
  const r = await save({ hostPct: 99, holdDays: 5, minW: 'x' }, '')
  ok(r.status === 200 && r.j.changes.length === 0 && (await P()).j.cfg.hostPct === 45)
})
await t('pausing the system is immediate and keeps existing earnings', async () => {
  const before = (await earnOf(H.id)).length
  const r = await save({ on: false }, '')
  ok(r.status === 200 && r.j.immediate === true && r.j.cfg.on === false)
  { const g = await gift(S, H, 'g_crown'); ok(g.status === 200, 'gift ' + JSON.stringify(g.j)) }
  ok((await earnOf(H.id)).length === before, 'no new earnings while paused')
  const m = await api('/api/kemet/earn/me', { token: H.token })
  ok(m.j.show && m.j.total > 0 && m.j.on === false, 'host still sees old earnings')
})
await t('member with no earnings and system off: earnings screen hidden', async () => {
  ok((await api('/api/kemet/earn/me', { token: X.token })).j.show === false)
})
await t('earnings ledger is closed to the public API', async () => {
  ok((await api('/api/collections/earnings/records', { token: H.token })).status !== 200 || (await api('/api/collections/earnings/records', { token: H.token })).j.items.length === 0)
})
// ترجيع الحالة (محلي): السياسة مقفولة
await save({ on: false, hostPct: 40, minW: 500, famMax: 50 }, 'رجوع')
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
