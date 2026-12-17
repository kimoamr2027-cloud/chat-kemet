// 🛡 اختبار أمان: عضو عادي بيحاول يعمل حاجات مش من حقه عن طريق الـ API مباشرة
// بيشتغل على PocketBase محلي بس (مش السيرفر الحقيقي). الدخول بـ "member:<id>" (وضع الاختبار المحلي).
// PB_URL=http://127.0.0.1:8098 DB=path/to/data.db node server/test/security.test.mjs
import { execFileSync } from 'node:child_process'
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
const DB = process.env.DB
const sql = (q) => (DB ? execFileSync('sqlite3', [DB, q]).toString().trim() : '')
let pass = 0, fail = 0
const results = []
const t = async (name, fn) => {
  try { await fn(); pass++; results.push(['✓', name]); console.log('✓', name) } catch (e) { fail++; results.push(['✗', name, e.message]); console.log('✗', name, '-', e.message) }
}
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
const denied = (r) => r.status >= 400
async function api(path, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null
  try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const login = async (id) => { const r = await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } }); if (r.status !== 200) throw new Error('auth ' + r.status); return { id: r.j.record.id, token: r.j.token } }

const tag = Date.now().toString(36)
const A = await login('secA' + tag) // المهاجم
const B = await login('secB' + tag) // الضحية
await api(`/api/collections/users/records/${A.id}`, { method: 'PATCH', token: A.token, body: { name: 'مهاجم' } })
await api(`/api/collections/users/records/${B.id}`, { method: 'PATCH', token: B.token, body: { name: 'ضحية' } })
const room = sql("select id from rooms where hidden = 0 limit 1") || 'kings'

// ===== الأرصدة =====
await t('member cannot create a wallet record directly', async () => {
  const r = await api('/api/collections/wallets/records', { method: 'POST', token: A.token, body: { id: A.id, coins: 999999 } })
  ok(denied(r), 'status ' + r.status)
})
await t('member cannot edit own wallet coins', async () => {
  await api('/api/kemet/wallet', { method: 'POST', token: A.token })
  const r = await api(`/api/collections/wallets/records/${A.id}`, { method: 'PATCH', token: A.token, body: { coins: 999999 } })
  ok(denied(r), 'status ' + r.status)
})
await t('member cannot write coinlog', async () => {
  const r = await api('/api/collections/coinlog/records', { method: 'POST', token: A.token, body: { uid: A.id, amount: 5000, kind: 'topup' } })
  ok(denied(r), 'status ' + r.status)
})
await t('member cannot approve a topup', async () => {
  const r = await api('/api/kemet/topup/decide', { method: 'POST', token: A.token, body: { id: 'x', ok: true } })
  ok(r.status === 403, 'status ' + r.status)
})
await t('member cannot list topups (proof images)', async () => {
  const r = await api('/api/kemet/topups', { token: A.token })
  ok(r.status === 403, 'status ' + r.status)
  const r2 = await api('/api/collections/topups/records', { token: A.token })
  ok(denied(r2) || (r2.j?.items || []).length === 0, 'collection list ' + r2.status)
})

// ===== الإعدادات العامة =====
await t('member cannot change the Vodafone Cash number (config/pay)', async () => {
  const r1 = await api('/api/kemet/pay', { method: 'POST', token: A.token, body: { vodafone: '01000000000' } })
  ok(r1.status === 403, 'route ' + r1.status)
  const r2 = await api('/api/collections/config/records/pay', { method: 'PATCH', token: A.token, body: { data: { vodafone: '01000000000' } } })
  const r3 = await api('/api/collections/config/records', { method: 'POST', token: A.token, body: { id: 'pay', data: { vodafone: '01000000000' } } })
  ok(denied(r2) && denied(r3), `patch ${r2.status} create ${r3.status}`)
})
await t('member cannot rewrite roles config', async () => {
  const r = await api('/api/collections/config/records/roles', { method: 'PATCH', token: A.token, body: { data: { admins: [A.id] } } })
  ok(denied(r), 'status ' + r.status)
})

// ===== الغرف =====
await t('member cannot rename/delete an existing room', async () => {
  const r1 = await api(`/api/collections/rooms/records/${room}`, { method: 'PATCH', token: A.token, body: { name: 'hacked' } })
  const r2 = await api(`/api/collections/rooms/records/${room}`, { method: 'DELETE', token: A.token })
  ok(denied(r1) && denied(r2), `patch ${r1.status} delete ${r2.status}`)
})
await t('member cannot ban another member app-wide', async () => {
  const r = await api('/api/collections/bans/records', { method: 'POST', token: A.token, body: { id: B.id, name: 'ضحية', reason: 'x' } })
  ok(denied(r), 'status ' + r.status)
})
await t('member cannot mute/kick another member in a room (restrict)', async () => {
  const r = await api('/api/collections/restrict/records', { method: 'POST', token: A.token, body: { room, uid: B.id, name: 'ضحية', type: 'mute', until: Date.now() + 3600000 } })
  ok(denied(r), 'status ' + r.status)
})

// ===== الرسايل =====
await t('member cannot post a room message as someone else', async () => {
  const r = await api('/api/collections/messages/records', { method: 'POST', token: A.token, body: { room, uid: B.id, name: 'ضحية', text: 'spoof', kind: 'text' } })
  ok(denied(r) || r.j?.uid === A.id, 'status ' + r.status + ' uid ' + r.j?.uid)
})
await t("member cannot delete someone else's room message", async () => {
  const m = await api('/api/collections/messages/records', { method: 'POST', token: B.token, body: { room, uid: B.id, name: 'ضحية', text: 'hello ' + tag, kind: 'text' } })
  ok(m.status === 200, 'victim post ' + m.status + ' ' + JSON.stringify(m.j))
  const r = await api(`/api/collections/messages/records/${m.j.id}`, { method: 'DELETE', token: A.token })
  ok(denied(r), 'delete status ' + r.status)
})
await t("member cannot read other people's private messages", async () => {
  const r = await api('/api/collections/dms/records?perPage=50', { token: A.token })
  ok((r.j?.items || []).every((x) => x.a === A.id || x.b === A.id), 'leaked')
  const c = await api('/api/collections/chats/records?perPage=50', { token: A.token })
  ok((c.j?.items || []).every((x) => x.a === A.id || x.b === A.id), 'chats leaked')
})
await t('member cannot inject a DM into a chat between two other people', async () => {
  const r = await api('/api/collections/dms/records', { method: 'POST', token: A.token, body: { a: B.id, b: 'someone', uid: B.id, text: 'spoof', kind: 'text' } })
  ok(denied(r), 'status ' + r.status)
})
await t("member cannot see someone else's notifications", async () => {
  const r = await api('/api/collections/notifications/records?perPage=50', { token: A.token })
  ok((r.j?.items || []).every((x) => x.owner === A.id), 'leaked')
})
await t("member cannot overwrite someone else's presence/settings", async () => {
  const r1 = await api(`/api/collections/presence/records/${B.id}`, { method: 'PATCH', token: A.token, body: { room: 'x' } })
  const r2 = await api(`/api/collections/settings/records/${B.id}`, { method: 'PATCH', token: A.token, body: { data: {} } })
  const r3 = await api('/api/collections/settings/records', { method: 'POST', token: A.token, body: { id: B.id } })
  ok(denied(r1) && denied(r2) && denied(r3), `${r1.status} ${r2.status} ${r3.status}`)
})
await t("member cannot edit someone else's profile", async () => {
  const r = await api(`/api/collections/users/records/${B.id}`, { method: 'PATCH', token: A.token, body: { name: 'hacked' } })
  ok(denied(r), 'status ' + r.status)
})
await t('member cannot grant himself a special ID / guest flag / tribe', async () => {
  const r = await api(`/api/collections/users/records/${A.id}`, { method: 'PATCH', token: A.token, body: { num: 7, numVip: true } })
  ok(denied(r), 'status ' + r.status)
})
await t('member cannot read private media of others', async () => {
  const r = await api('/api/collections/media/records?perPage=100', { token: A.token })
  ok((r.j?.items || []).every((x) => x.room || x.a === A.id || x.b === A.id), 'leaked')
})
await t('member cannot read admin diag/reports', async () => {
  const r1 = await api('/api/collections/diag/records', { token: A.token })
  const r2 = await api('/api/collections/reports/records', { token: A.token })
  ok(denied(r1) || (r1.j?.items || []).length === 0, 'diag ' + r1.status)
  ok(denied(r2) || (r2.j?.items || []).length === 0, 'reports ' + r2.status)
})

// ===== الأدمن =====
// الميدان: مسح بوست/كومنت حد تاني (صاحبه أو الأدمن بس)
await t("member cannot delete someone else's post or comment in the square", async () => {
  const post = await api('/api/collections/posts/records', { method: 'POST', token: B.token, body: { uid: B.id, name: 'ضحية', text: 'post ' + tag } })
  ok(post.status === 200, 'victim post ' + post.status + ' ' + JSON.stringify(post.j).slice(0, 100))
  const c = await api('/api/kemet/square/comment', { method: 'POST', token: B.token, body: { post: post.j.id, text: 'c ' + tag } })
  const cid = c.j?.id || sql(`select id from postcomments where post='${post.j.id}' limit 1`)
  const r1 = await api('/api/kemet/square/delete', { method: 'POST', token: A.token, body: { id: post.j.id } })
  const r2 = await api('/api/kemet/square/uncomment', { method: 'POST', token: A.token, body: { id: cid } })
  ok(r1.status === 403, 'delete post ' + r1.status)
  ok(!cid || r2.status === 403, 'delete comment ' + r2.status)
})
// كل الراوتات اللي للأدمن بس: لازم ترجع 403 للعضو العادي (مش 404 ولا 200)
const ADMIN_ONLY = [
  ['POST', '/api/kemet/stars', { uid: A.id, on: true }], ['GET', '/api/kemet/diag'], ['DELETE', '/api/kemet/diag'],
  ['GET', '/api/kemet/reports'], ['DELETE', '/api/kemet/reports/x'], ['GET', '/api/kemet/emoji/all'],
  ['POST', '/api/kemet/emoji/upload', {}], ['POST', '/api/kemet/emoji/update', {}], ['POST', '/api/kemet/emoji/replace', {}], ['POST', '/api/kemet/emoji/restore', {}],
  ['POST', '/api/kemet/chest/drop', {}], ['GET', '/api/kemet/admin/growth'], ['POST', '/api/kemet/live/ban', { uid: B.id }], ['GET', '/api/kemet/live/banned'],
  ['POST', '/api/kemet/framecat', {}], ['POST', '/api/kemet/banners', {}], ['POST', '/api/kemet/room/clear', { room }],
  ['POST', '/api/kemet/square/restore', {}],
  ['POST', '/api/kemet/pay', { vodafone: '01000000000' }], ['GET', '/api/kemet/topups'], ['POST', '/api/kemet/topup/decide', { id: 'x', ok: true }],
  ['GET', '/api/kemet/earnings'], ['POST', '/api/kemet/vip/grant', { uid: A.id, level: 6 }],
]
for (const [method, path, body] of ADMIN_ONLY) {
  await t(`member gets 403 on admin route ${method} ${path}`, async () => {
    const r = await api(path, { method, token: A.token, body })
    ok(r.status === 403, 'status ' + r.status + ' ' + JSON.stringify(r.j).slice(0, 80))
  })
}
await t('anonymous cannot read rooms/users', async () => {
  const r1 = await api('/api/collections/users/records')
  const r2 = await api('/api/collections/messages/records')
  ok((denied(r1) || (r1.j?.items || []).length === 0) && (denied(r2) || (r2.j?.items || []).length === 0), `${r1.status} ${r2.status}`)
})

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
