// 📞 المكالمات: الاتصال السري وهي بترن — اختبار السيرفر على PocketBase محلي بس
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/callprep.test.mjs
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
const U1 = await login(('cpa' + tag + '000000000000').slice(0, 15), 'متصل ' + tag.slice(-3))
const U2 = await login(('cpb' + tag + '000000000000').slice(0, 15), 'مستقبل ' + tag.slice(-3))
const U3 = await login(('cpc' + tag + '000000000000').slice(0, 15), 'غريب ' + tag.slice(-3))
if ((await api(`/api/collections/settings/records/${U2.id}`, { method: 'PATCH', token: su, body: { callWho: 'all' } })).status === 404) await api('/api/collections/settings/records', { method: 'POST', token: su, body: { id: U2.id, callWho: 'all', blocked: {} } })
const jwt = (t) => JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString())
const start = await api('/api/kemet/call/start', { method: 'POST', token: U1.token, body: { to: U2.id } })
const id = start.j?.id
await t('call starts (ringing)', async () => ok(start.status === 200 && id, start))
await t('callee gets a silent pass while ringing (no listen, no talk)', async () => {
  const r = await api('/api/kemet/call/prep', { method: 'POST', token: U2.token, body: { id } })
  ok(r.status === 200 && r.j.token, r)
  const v = jwt(r.j.token).video
  ok(v.room === 'call-' + id && v.roomJoin === true, v)
  ok(v.canSubscribe === false && v.canPublish === false && v.canPublishData === false, v)
})
await t('caller cannot use the silent pass route', async () => {
  const r = await api('/api/kemet/call/prep', { method: 'POST', token: U1.token, body: { id } })
  ok(r.status === 403, r.status)
})
await t('stranger cannot use the silent pass route', async () => {
  const r = await api('/api/kemet/call/prep', { method: 'POST', token: U3.token, body: { id } })
  ok(r.status === 403, r.status)
})
await t('answer gives full pass (listen + talk)', async () => {
  const r = await api('/api/kemet/call/answer', { method: 'POST', token: U2.token, body: { id, ok: true } })
  ok(r.status === 200 && r.j.token, r)
  const v = jwt(r.j.token).video
  ok(v.canSubscribe === true && v.canPublish === true, v)
})
await t('no silent pass after the call is answered', async () => {
  const r = await api('/api/kemet/call/prep', { method: 'POST', token: U2.token, body: { id } })
  ok(r.status === 400, r.status)
})
await api('/api/kemet/call/end', { method: 'POST', token: U1.token, body: { id } })
await t('no silent pass after the call ended', async () => {
  const r = await api('/api/kemet/call/prep', { method: 'POST', token: U2.token, body: { id } })
  ok(r.status === 400, r.status)
})
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
