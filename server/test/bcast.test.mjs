// 📣 إشعار من اللوحة لكل الأعضاء — اختبار السيرفر على PocketBase محلي بس
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid الأدمن> node server/test/bcast.test.mjs
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m)) }
async function api(p, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + p, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null; try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male', guest: false } })
  return { id, token: a.token }
}
const A = await login(process.env.ADMIN_ID, 'الأدمن')
const M = await login(('bcm' + tag + '000000000000').slice(0, 15), 'عضو ' + tag.slice(-3))
// نبدأ من غير طابور قديم (محلي بس)
const clear = async () => { for (const id of ['bcast']) await api(`/api/collections/config/records/${id}`, { method: 'DELETE', token: su }) }
await clear()

await t('member cannot read or send', async () => {
  ok((await api('/api/kemet/admin/bcast', { token: M.token })).status === 403, 'get')
  ok((await api('/api/kemet/admin/bcast', { method: 'POST', token: M.token, body: { title: 'xx', body: 'yy' } })).status === 403, 'post')
})
await t('admin sees audiences + counts', async () => {
  const r = await api('/api/kemet/admin/bcast', { token: A.token })
  ok(r.status === 200 && r.j.auds.all && r.j.counts.all.members >= 1 && typeof r.j.counts.vip.members === 'number', r.j)
})
await t('validation: short title / outside link refused', async () => {
  ok((await api('/api/kemet/admin/bcast', { method: 'POST', token: A.token, body: { title: 'x', body: 'نص' } })).status === 400, 'title')
  ok((await api('/api/kemet/admin/bcast', { method: 'POST', token: A.token, body: { title: 'عنوان', body: 'نص', url: 'https://evil.example' } })).status === 400, 'url')
  ok((await api('/api/kemet/admin/bcast', { method: 'POST', token: A.token, body: { title: 'عنوان', body: 'نص', url: '//evil.example' } })).status === 400, 'url2')
})
let cur
await t('admin sends → member gets in-app notification with title/body/link', async () => {
  const r = await api('/api/kemet/admin/bcast', { method: 'POST', token: A.token, body: { title: 'مسابقة الليلة ' + tag, body: 'تعالوا الساعة ٩', url: '#/events', aud: 'all' } })
  ok(r.status === 200 && r.j.cur.id, r.j)
  cur = r.j.cur
  // الكرون بيكمل لو الدفعة الأولى ماخلصتش؛ محلياً الأعضاء أقل من ١٠٠٠ فالإشعار بيتكتب على طول
  const n = await api(`/api/collections/notifications/records?filter=${encodeURIComponent(`owner="${M.id}" && type="bcast"`)}`, { token: M.token })
  const it = n.j.items.find((x) => x.roomName.includes(tag))
  ok(it && it.text === 'تعالوا الساعة ٩' && it.msgId === '/events' && it.fromName === 'الأدمن', n.j)
  const own = await api(`/api/collections/notifications/records?filter=${encodeURIComponent(`owner="${A.id}" && type="bcast"`)}`, { token: A.token })
  ok(!own.j.items.some((x) => x.roomName.includes(tag)), 'sender should not get own')
})
await t('second send within 10 minutes refused; log has it', async () => {
  const r = await api('/api/kemet/admin/bcast', { method: 'POST', token: A.token, body: { title: 'تاني', body: 'تاني' } })
  ok(r.status === 400, r.j)
  const g = await api('/api/kemet/admin/bcast', { token: A.token })
  ok(g.j.log[0].id === cur.id && g.j.cur.id === cur.id, g.j)
})
await t('vip audience only reaches VIP members', async () => {
  await clear()
  const V = await login(('bcv' + tag + '000000000000').slice(0, 15), 'في اي بي')
  await api('/api/kemet/vip/grant', { method: 'POST', token: A.token, body: { uid: V.id, level: 2, days: 3 } })
  const r = await api('/api/kemet/admin/bcast', { method: 'POST', token: A.token, body: { title: 'للـ VIP ' + tag, body: 'هدية', aud: 'vip' } })
  ok(r.status === 200, r.j)
  const q = (u) => api(`/api/collections/notifications/records?filter=${encodeURIComponent(`owner="${u.id}" && type="bcast" && roomName~"VIP ${tag}"`)}`, { token: u.token })
  ok((await q(V)).j.items.length === 1, 'vip got it')
  ok((await q(M)).j.items.length === 0, 'non-vip did not')
})
await t('member can mark read / delete own broadcast notification', async () => {
  const n = await api(`/api/collections/notifications/records?filter=${encodeURIComponent(`owner="${M.id}" && type="bcast"`)}`, { token: M.token })
  const id = n.j.items[0].id
  ok((await api(`/api/collections/notifications/records/${id}`, { method: 'PATCH', token: M.token, body: { read: true } })).status === 200, 'read')
  ok((await api(`/api/collections/notifications/records/${id}`, { method: 'DELETE', token: M.token })).status === 204, 'delete')
})
await clear()
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
