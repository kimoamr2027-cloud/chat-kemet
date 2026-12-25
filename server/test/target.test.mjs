// 🏅 التارجت (مرحلة ٣): اليوم الصالح + مكافأة المضيف الجديد + مكافأة جلب مضيف + البونص الشهري بموافقة المالك
// PocketBase محلي بس (ممنوع الإنتاج):
//   PB_URL=http://127.0.0.1:8098 PB_DB=<pb_data/data.db المحلي> SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/target.test.mjs
// دقايق المايك بتتعد من فحص الغرف كل دقيقة (محتاج LiveKit) — هنا بنكتبها مباشرة في host_days ونختبر الباقي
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
const S = await login('tgS' + tag, 'داعم'), O = await login('tgO' + tag, 'وكيل')
const H = await login('tgH' + tag, 'مضيفة جديدة'), OLD = await login('tgL' + tag, 'مضيف قديم'), INV = await login('tgI' + tag, 'اللي جاب'), H2 = await login('tgK' + tag, 'مضيف مدعو')
const X = await login('tgX' + tag, 'برا الوكالة'), B = await login('tgB' + tag, 'مضيف شاطر'), C = await login('tgC' + tag, 'مضيف كسلان')
const room = (await api('/api/collections/rooms/records?perPage=1', { token: su })).j.items[0]?.id || (await create('rooms', { name: 'اختبار' })).id
const gift = (to, g = 'g_teddy') => api('/api/kemet/voice/gift', { method: 'POST', token: S.token, body: { gift: g, to: to.id, room, n: 1, nonce: 'n' + Math.random().toString(36).slice(2, 12) } })
const me = (u) => api('/api/kemet/earn/me', { token: u.token }).then((r) => r.j)
const kinds = async (uid, kind) => (await list('earnings', `uid="${uid}" && kind="${kind}"`))

// الإعداد: الداعم بيشحن، ووكالة فيها المضيفين، ونظام الأرباح شغال
const tp = await api('/api/kemet/topup', { method: 'POST', token: S.token, body: { pack: 4, sender: '01012345678', proof: 'data:image/jpeg;base64,' + Buffer.from('tg-' + tag).toString('base64') } })
await api('/api/kemet/topup/decide', { method: 'POST', token: A.token, body: { id: tp.j.id, ok: true } })
// كوينز الترحيب (مجانية) بتتصرف الأول ومابتعملش أرباح — نصرفها على عضو برا الوكالة قبل الاختبار
await api('/api/kemet/voice/gift', { method: 'POST', token: S.token, body: { gift: 'g_crown', to: X.id, room, n: 1, nonce: 'w' + tag } })
const ag = await create('agencies', { name: 'وكالة تارجت ' + tag, nameKey: 'tg' + tag, owner: O.id, status: 'active', points: 0 })
for (const u of [O, H, OLD, H2, B, C]) await create('agency_members', { agency: ag.id, member: u.id, role: u === O ? 'owner' : 'member' })
age([OLD.id, INV.id], 90)
// إعادة التشغيل على نفس النسخة المحلية: امسح علامة «اتصرف» بتاعة البونص
await api('/api/collections/owner_kv/records/tgtbonus', { method: 'DELETE', token: su })
await save({ on: false })
await save({ on: true, hostPct: 40, holdDays: 7, who: 'agency', free: 'no', tOn: false, validH: 2, needEarn: true, tierSet: 'mid', tiers: 4, topBonus: 12, newAmt: 2000, newDays: 14, invite: 20000 })

await t('target is OFF by default: no progress shown and gifts do not track days', async () => {
  ok((await me(H)).tgt === null)
  ok((await gift(H)).status === 200)
  ok((await list('host_days', `uid="${H.id}"`)).length === 0)
})
await t('turning targets on is immediate while the earnings system is ON', async () => {
  const r = await save({ tOn: true })
  ok(r.status === 200 && r.j.immediate === true && r.j.cfg.tOn === true, JSON.stringify(r.j))
})
await t('progress: 4 tiers (3/6/9/12%) on the medium set, nothing valid yet', async () => {
  const p = (await me(H)).tgt
  ok(p && p.on && p.validH === 2 && p.tiers.length === 4, JSON.stringify(p))
  ok(p.tiers.map((x) => x.pct).join() === '3,6,9,12' && p.tiers[1].days === 15 && p.tiers[1].earn === 150000, JSON.stringify(p.tiers))
  ok(p.days === 0 && p.tier === null && p.next.n === 1)
})
await t('2 mic hours but no earnings yet = not valid (earnings required)', async () => {
  await hd(H.id, TODAY, 120)
  const p = (await me(H)).tgt
  ok(p.today.mic === 120 && p.today.valid === false, JSON.stringify(p.today))
})
await t('a paid gift completes the day → valid + new-host reward (held like other earnings)', async () => {
  ok((await gift(H)).status === 200)
  const d = (await list('host_days', `uid="${H.id}" && day="${TODAY}"`))[0]
  ok(d.valid === true && d.earn === 40 && d.paid === 2000, JSON.stringify(d))
  const nb = await kinds(H.id, 'newbie')
  ok(nb.length === 1 && nb[0].amount === 2000 && nb[0].avail > Date.now() + 6 * 86400e3, JSON.stringify(nb))
  const p = (await me(H)).tgt
  ok(p.today.valid && p.days === 1 && p.newbieTotal === 2000, JSON.stringify(p))
})
await t('one reward per day: another gift the same day pays nothing extra', async () => {
  ok((await gift(H)).status === 200)
  ok((await kinds(H.id, 'newbie')).length === 1)
})
await t('short mic time (1 hour) + gift = not valid', async () => {
  await hd(C.id, TODAY, 60)
  ok((await gift(C)).status === 200)
  ok((await list('host_days', `uid="${C.id}" && day="${TODAY}"`))[0].valid === false)
})
await t('old accounts do not get the new-host reward (but the day is still valid)', async () => {
  await hd(OLD.id, TODAY, 150)
  ok((await gift(OLD)).status === 200)
  const d = (await list('host_days', `uid="${OLD.id}" && day="${TODAY}"`))[0]
  ok(d.valid === true && d.paid === 0 && (await kinds(OLD.id, 'newbie')).length === 0, JSON.stringify(d))
})
await t('non-agency member earns nothing (who = agency members), so no day tracking', async () => {
  await hd(X.id, TODAY, 150)
  ok((await gift(X)).status === 200)
  const d = (await list('host_days', `uid="${X.id}" && day="${TODAY}"`))[0]
  ok(d.valid === false && (await kinds(X.id, 'newbie')).length === 0, JSON.stringify(d))
})
await t('invite reward: the inviter gets 20K once, when the invited host reaches 7 valid days', async () => {
  await api(`/api/collections/users/records/${H2.id}`, { method: 'PATCH', token: su, body: { invitedBy: INV.id } })
  for (let i = 1; i <= 6; i++) await hd(H2.id, daysAgo(i), 130, 50, true)
  await hd(H2.id, TODAY, 125)
  ok((await kinds(INV.id, 'invite')).length === 0)
  ok((await gift(H2)).status === 200)
  const inv = await kinds(INV.id, 'invite')
  ok(inv.length === 1 && inv[0].amount === 20000 && inv[0].src === H2.id, JSON.stringify(inv))
  // H2 مكافأة المضيف الجديد: أول يوم صالح كان من ٦ أيام، فلسه جوه الـ ١٤ يوم
  ok((await kinds(H2.id, 'newbie')).length === 1, 'invited host newbie')
})
await t('invite reward is never paid twice', async () => {
  const d2 = (await list('host_days', `uid="${H2.id}" && day="${TODAY}"`))[0]
  await api(`/api/collections/host_days/records/${d2.id}`, { method: 'PATCH', token: su, body: { valid: false } })
  ok((await gift(H2)).status === 200)
  ok((await kinds(INV.id, 'invite')).length === 1)
})

// الشهر اللي فات: B عنده ١٦ يوم صالح و٢٠٠ ألف أرباح هدايا (= مستوى فضي ٦٪)، وC ٥ أيام بس
for (let i = 1; i <= 16; i++) await hd(B.id, `${pm}-${String(i).padStart(2, '0')}`, 140, 1000, true)
for (let i = 1; i <= 5; i++) await hd(C.id, `${pm}-${String(i).padStart(2, '0')}`, 140, 1000, true)
for (const u of [B, C]) await create('earnings', { uid: u.id, amount: 200000, kind: 'gift', src: S.id, base: 500000, pct: 40, avail: Date.now() - 1000, month: pm, cfgv: 1 })

await t('monthly bonus review (owner only): silver tier 6% → 12,000 for B, nothing for C', async () => {
  ok((await api('/api/kemet/oc/earn/bonus', { token: B.token })).status === 404)
  const r = await api('/api/kemet/oc/earn/bonus', { token: A.token, oc: OC })
  ok(r.status === 200 && r.j.month === pm && !r.j.done, JSON.stringify(r.j).slice(0, 300))
  const b = r.j.list.find((x) => x.uid === B.id)
  ok(b && b.tier === 'فضي' && b.pct === 6 && b.bonus === 12000 && b.days === 16 && b.ok, JSON.stringify(b))
  ok(!r.j.list.some((x) => x.uid === C.id), 'C below tier 1')
})
await t('excluding someone needs a reason; paying is once per month and only for last month', async () => {
  let r = await api('/api/kemet/oc/earn/bonus/pay', { method: 'POST', token: A.token, oc: OC, body: { month: pm, skip: [B.id] } })
  ok(r.status === 400 && /سبب/.test(r.j.message), JSON.stringify(r.j))
  r = await api('/api/kemet/oc/earn/bonus/pay', { method: 'POST', token: A.token, oc: OC, body: { month: MONTH } })
  ok(r.status === 400, 'current month refused')
  r = await api('/api/kemet/oc/earn/bonus/pay', { method: 'POST', token: A.token, oc: OC, body: { month: pm } })
  ok(r.status === 200 && r.j.n >= 1 && r.j.total >= 12000, JSON.stringify(r.j))
  const bb = await kinds(B.id, 'bonus')
  ok(bb.length === 1 && bb[0].amount === 12000 && bb[0].gift === 'bonus:' + pm, JSON.stringify(bb))
  r = await api('/api/kemet/oc/earn/bonus/pay', { method: 'POST', token: A.token, oc: OC, body: { month: pm } })
  ok(r.status === 400 && /قبل كده/.test(r.j.message), JSON.stringify(r.j))
  const rv = (await api('/api/kemet/oc/earn/bonus', { token: A.token, oc: OC })).j
  ok(rv.done && rv.done.n >= 1 && rv.list.find((x) => x.uid === B.id).paid === 12000)
})
await t('bonus and rewards count as earnings (and are withdrawable once ready)', async () => {
  const d = await me(B)
  ok(d.available >= 212000 && d.month >= 0, JSON.stringify({ a: d.available }))
  const au = (await api(`/api/collections/audit/records?perPage=20&sort=-created&filter=${encodeURIComponent("kind='money'")}`, { token: su })).j.items.map((x) => x.action)
  ok(au.some((a) => a.includes('صرف بونص التارجت')), au.slice(0, 3).join(' | '))
})
await t('changing target rules while ON is scheduled after 7 days (with a reason)', async () => {
  const r = await save({ validH: 3 }, 'تعديل ساعات اليوم الصالح')
  ok(r.status === 200 && r.j.immediate === false, JSON.stringify(r.j))
  ok((await api('/api/kemet/oc/earn/cancel', { method: 'POST', token: A.token, oc: OC, body: {} })).status === 200)
})
await t('turning targets off is immediate; host_days is closed to the public API', async () => {
  const r = await save({ tOn: false })
  ok(r.status === 200 && r.j.immediate === true)
  ok([403, 404].includes((await api('/api/collections/host_days/records', { token: H.token })).status))
})
await t('while targets are OFF, setting newbie/invite to «مقفول» (0) applies immediately', async () => {
  const r = await save({ newAmt: 0, invite: 0 })
  ok(r.status === 200 && r.j.immediate === true && r.j.cfg.newAmt === 0 && r.j.cfg.invite === 0, JSON.stringify(r.j))
})
await t('targets back ON with rewards off: card shows, newbie/invite are 0, no newbie reward on a valid day', async () => {
  ok((await save({ tOn: true })).j.immediate === true)
  const N = await login('tgN' + tag, 'مضيف جديد ٢')
  await create('agency_members', { agency: ag.id, member: N.id, role: 'member' })
  const d = (await me(N)).tgt
  ok(d && d.newAmt === 0 && d.invite === 0 && Array.isArray(d.tiers) && d.tiers.length > 0, JSON.stringify(d))
  await hd(N.id, TODAY, 150)
  ok((await gift(N)).status === 200)
  ok((await kinds(N.id, 'newbie')).length === 0, 'newbie paid')
})
await t('with targets ON, changing a reward is scheduled again (7-day notice)', async () => {
  const r = await save({ newAmt: 1000 }, 'رجوع المكافأة')
  ok(r.status === 200 && r.j.immediate === false, JSON.stringify(r.j))
  ok((await api('/api/kemet/oc/earn/cancel', { method: 'POST', token: A.token, oc: OC, body: {} })).status === 200)
  ok((await save({ tOn: false })).j.immediate === true)
})

await save({ on: false })
await save({ tOn: false, validH: 2, needEarn: true, tierSet: 'mid', tiers: 4, topBonus: 12, newAmt: 2000, newDays: 14, invite: 20000 })
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
