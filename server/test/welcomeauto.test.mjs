// 🎁 صندوق الترحيب التلقائي (#90): مقفول افتراضياً، ولما يتفتح العضو الجديد بياخده مرة واحدة بس — PB محلي بس (127.0.0.1:8098)
const PB = 'http://127.0.0.1:8098'
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
const api = async (p, { method = 'GET', token, body } = {}) => { const r = await fetch(PB + p, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined }); let j = null; try { j = await r.json() } catch {}; return { status: r.status, j } }
const login = async (id) => { const r = await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } }); return { id: r.j.record.id, token: r.j.token } }
const tag = Date.now().toString(36)
const A = await login('w9zT4g6X0cfWiLideNZUSvubRoW2')
const cfg0 = (await api('/api/kemet/rewards/admin', { token: A.token })).j.config
const cat = (await api('/api/kemet/rewards/admin', { token: A.token })).j.catalog
const kind = Object.keys(cat).find((k) => (cat[k] || []).length)
const id = cat[kind][0].id
const items = cfg0.box.items.length ? cfg0.box.items : [{ kind, id, days: 3 }]
const save = (box) => api('/api/kemet/rewards/admin', { method: 'POST', token: A.token, body: { ...cfg0, box: { ...cfg0.box, items, ...box } } })
await t('auto OFF (default): a new member gets nothing by themselves', async () => {
  ok((await save({ on: true, auto: false })).status === 200)
  const U = await login('wbA' + tag)
  ok((await api('/api/kemet/welcome/inbox', { token: U.token })).j.length === 0)
})
await t('auto ON: new member gets the box once from «شات كيمت» (no duplicates)', async () => {
  ok((await save({ on: true, auto: true })).j.box.auto === true)
  const U = await login('wbB' + tag)
  const [a, b] = await Promise.all([api('/api/kemet/welcome/inbox', { token: U.token }), api('/api/kemet/welcome/inbox', { token: U.token })])
  const c = (await api('/api/kemet/welcome/inbox', { token: U.token })).j
  ok(c.length === 1 && c[0].byName === 'شات كيمت' && c[0].items.length === items.length, JSON.stringify(c))
})
await t('box OFF overrides auto', async () => {
  ok((await save({ on: false, auto: true })).status === 200)
  const U = await login('wbC' + tag)
  ok((await api('/api/kemet/welcome/inbox', { token: U.token })).j.length === 0)
})
await save({ on: cfg0.box.on, auto: true }) // نسيبه شغال علشان صورة الشاشة
console.log(`\n${pass} passed, ${fail} failed`)
