// 💳 اختبار طلبات الشحن: الحد (٣ مستنيين) مع طلبات متزامنة، ونفس صورة التحويل مرتين، والأدمن يوافق مرة واحدة بس
// PB محلي بس: PB_URL=http://127.0.0.1:8098 DB=.../data.db ADMIN_ID=<uid أدمن> node server/test/topup.test.mjs
import { execFileSync } from 'node:child_process'
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
const DB = process.env.DB
const sql = (q) => execFileSync('sqlite3', [DB, q]).toString().trim()
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
async function api(path, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null
  try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const login = async (id) => { const r = await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } }); return { id: r.j.record.id, token: r.j.token } }
const tag = Date.now().toString(36)
// صورة صغيرة مختلفة لكل طلب (أو نفس الصورة لما نختبر التكرار)
const img = (k) => 'data:image/jpeg;base64,' + Buffer.from('proof-' + tag + '-' + k).toString('base64')
const U = await login('topU' + tag)
const coins = () => parseInt(sql(`select coalesce((select coins from wallets where id='${U.id}'),0)`), 10)
await api('/api/kemet/wallet', { method: 'POST', token: U.token })

let acceptedIdx = []
await t('8 simultaneous top-up requests: at most 3 stay pending', async () => {
  const rs = await Promise.all(Array.from({ length: 8 }, (_, i) => api('/api/kemet/topup', { method: 'POST', token: U.token, body: { pack: 0, sender: '01012345678', proof: img('c' + i) } })))
  const n = parseInt(sql(`select count(*) from topups where owner='${U.id}' and status='pending'`), 10)
  acceptedIdx = rs.map((r, i) => (r.status === 200 ? i : -1)).filter((i) => i >= 0)
  ok(n === 3, `pending=${n} statuses=${rs.map((r) => r.status).join(',')}`)
})

// الأدمن: نخلّي عضو أدمن في الاختبار المحلي
const ADM = await login('topA' + tag)
const roles = JSON.parse(sql("select data from config where id='roles'") || '{}')
const restoreRoles = JSON.stringify(roles)
roles.admins = [...(roles.admins || []), ADM.id]
sql(`update config set data='${JSON.stringify(roles).replace(/'/g, "''")}' where id='roles'`)
try {
  await t('admin approves; same proof image cannot be reused for a new request', async () => {
    const list = await api('/api/kemet/topups', { token: ADM.token })
    ok(list.status === 200, 'admin list ' + list.status)
    const mine = list.j.pending.filter((x) => x.owner === U.id)
    const before = coins()
    for (const x of mine) { const d = await api('/api/kemet/topup/decide', { method: 'POST', token: ADM.token, body: { id: x.id, ok: true } }); ok(d.status === 200, 'decide ' + d.status) }
    ok(coins() - before === 500 * mine.length, `coins +${coins() - before}`)
    const firstProofHash = sql(`select proofHash from topups where owner='${U.id}' and status='approved' limit 1`)
    ok(firstProofHash.length === 64, 'hash stored: ' + firstProofHash)
    // نبعت تاني نفس صورة طلب اتوافق عليه بالفعل (وصورته اتمسحت من السيرفر)
    const r = await api('/api/kemet/topup', { method: 'POST', token: U.token, body: { pack: 0, sender: '01012345678', proof: img('c' + acceptedIdx[0]) } })
    ok(r.status === 400 && /اتبعتت قبل كده/.test(r.j?.message || ''), 'duplicate accepted: ' + r.status + ' ' + JSON.stringify(r.j))
  })
  await t('approving the same request twice adds coins once', async () => {
    const r = await api('/api/kemet/topup', { method: 'POST', token: U.token, body: { pack: 1, sender: '01012345678', proof: img('twice') } })
    ok(r.status === 200, 'create ' + r.status + ' ' + JSON.stringify(r.j))
    const before = coins()
    const [d1, d2] = await Promise.all([1, 2].map(() => api('/api/kemet/topup/decide', { method: 'POST', token: ADM.token, body: { id: r.j.id, ok: true } })))
    ok(coins() - before === 1375, `coins +${coins() - before} (${d1.status}/${d2.status})`)
  })
  await t('a rejected proof can be sent again (member fixes the mistake)', async () => {
    const r = await api('/api/kemet/topup', { method: 'POST', token: U.token, body: { pack: 0, sender: '01012345678', proof: img('rej') } })
    await api('/api/kemet/topup/decide', { method: 'POST', token: ADM.token, body: { id: r.j.id, ok: false } })
    const again = await api('/api/kemet/topup', { method: 'POST', token: U.token, body: { pack: 0, sender: '01012345678', proof: img('rej') } })
    ok(again.status === 200, 'status ' + again.status + ' ' + JSON.stringify(again.j))
  })
} finally {
  sql(`update config set data='${restoreRoles.replace(/'/g, "''")}' where id='roles'`)
}
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
