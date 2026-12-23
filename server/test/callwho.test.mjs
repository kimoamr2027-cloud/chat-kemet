// 📞 مين يقدر يتصل بيك: الأصدقاء / الكل / محدش — اختبار السيرفر على PocketBase محلي بس
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/callwho.test.mjs
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m)) }
async function api(p, { method = 'GET', token, body, form } = {}) {
  const r = await fetch(PB + p, { method, headers: { ...(form ? {} : { 'content-type': 'application/json' }), ...(token ? { Authorization: token } : {}) }, body: form || (body ? JSON.stringify(body) : undefined) })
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
const mk = (p, n) => login((p + tag + '000000000000').slice(0, 15), n + ' ' + tag.slice(-3))
const X = await mk('cwx', 'المستقبل'), F = await mk('cwf', 'صاحب'), P = await mk('cwp', 'طلب'), O = await mk('cwo', 'متابع'), S = await mk('cws', 'غريب')
const setWho = async (v) => {
  const body = v === undefined ? { callWho: null } : { callWho: v }
  if ((await api(`/api/collections/settings/records/${X.id}`, { method: 'PATCH', token: su, body })).status === 404) await api('/api/collections/settings/records', { method: 'POST', token: su, body: { id: X.id, blocked: {}, ...body } })
}
const sql = async (coll, body) => api(`/api/collections/${coll}/records`, { method: 'POST', token: su, body })
// F صاحب مقبول، P طلب لسه مستني، O متابع لـ X بس، S غريب
const pair = (a, b) => [a, b].sort().join('_')
await sql('friends', { id: pair(X.id, F.id), a: X.id, b: F.id, status: 'ok' })
await sql('friends', { id: pair(X.id, P.id), a: P.id, b: X.id, status: 'pending' })
await sql('follows', { id: (O.id + '_' + X.id).slice(0, 64), a: X.id, b: O.id }).catch(() => {})
const tryCall = async (u) => {
  const r = await api('/api/kemet/call/start', { method: 'POST', token: u.token, body: { to: X.id } })
  if (r.status === 200) await api('/api/kemet/call/end', { method: 'POST', token: u.token, body: { id: r.j.id } })
  return r
}
await t('default (nothing chosen) = friends only', async () => {
  await setWho(undefined)
  ok((await tryCall(F)).status === 200, 'friend allowed')
  const s = await tryCall(S); ok(s.status === 403 && /أصدقائه/.test(s.j.message), s.j)
})
await t('friends: accepted friend can call', async () => { await setWho('friends'); ok((await tryCall(F)).status === 200) })
await t('friends: pending request cannot call', async () => ok((await tryCall(P)).status === 403))
await t('friends: someone I follow (not friend) cannot call', async () => ok((await tryCall(O)).status === 403))
await t('friends: stranger cannot call + hint to send friend request', async () => { const r = await tryCall(S); ok(r.status === 403 && /طلب صداقة/.test(r.j.message), r.j) })
await t('old "follow" setting now behaves as friends', async () => { await setWho('follow'); ok((await tryCall(F)).status === 200 && (await tryCall(O)).status === 403) })
await t('all: anyone can call', async () => { await setWho('all'); ok((await tryCall(S)).status === 200 && (await tryCall(P)).status === 200) })
await t('none: even a friend cannot call', async () => { await setWho('none'); const r = await tryCall(F); ok(r.status === 403 && !/أصدقائه/.test(r.j.message), r.j) })
await t('member can save "friends" in own settings', async () => {
  const r = await api(`/api/collections/settings/records/${X.id}`, { method: 'PATCH', token: X.token, body: { callWho: 'friends' } })
  ok(r.status === 200 && r.j.callWho === 'friends', r)
})
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
