// 👁️ إخفاء هدية أساسية من لوحة إدارة الهدايا: السيرفر بيرفض بعتها، وبعد الإظهار بتتبعت عادي
// PocketBase محلي بس: PB_URL=http://127.0.0.1:8098 PB_DB=<data.db المحلي> SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/giftoff.test.mjs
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
const S = await login('goS' + tag, 'داعم'), T = await login('goT' + tag, 'مستلم')
const room = (await api('/api/collections/rooms/records?perPage=1', { token: su })).j.items[0]?.id
const gift = (g) => api('/api/kemet/voice/gift', { method: 'POST', token: S.token, body: { gift: g, to: T.id, room, n: 1, nonce: 'n' + Math.random().toString(36).slice(2, 12) } })
const tog = (token, off) => api('/api/kemet/vgift/categories', { method: 'POST', token, body: { gift: 'g_rose', off } })
await t('members cannot hide gifts', async () => { ok([403, 404].includes((await tog(S.token, true)).status)) })
await t('owner hides the rose: listed in _off and the server refuses sending it', async () => {
  ok((await gift('g_rose')).status === 200, 'rose works first')
  ok((await tog(A.token, true)).status === 200)
  const c = (await api('/api/kemet/vgift/categories', { token: S.token })).j
  ok(Array.isArray(c._off) && c._off.includes('g_rose'), JSON.stringify(c))
  ok((await gift('g_rose')).status === 400, 'hidden rose refused')
  ok((await gift('g_coffee')).status === 200, 'other gifts still work')
})
await t('owner shows it again: sending works', async () => {
  ok((await tog(A.token, false)).status === 200)
  ok(!(await api('/api/kemet/vgift/categories', { token: S.token })).j._off.includes('g_rose'))
  ok((await gift('g_rose')).status === 200)
})
await t('stats include built-in gifts', async () => {
  const st = (await api('/api/kemet/vgift/stats', { token: A.token })).j
  ok(st.g_rose && st.g_rose.n >= 2, JSON.stringify(st.g_rose))
})
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
