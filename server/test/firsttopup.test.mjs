// 🎁 عرض أول شحنة: مقفول افتراضياً، الأدمن بيفتحه، الهدية كوينز مجانية على أول شحنة لنفسك بس
// PB محلي بس: PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid أدمن> node server/test/firsttopup.test.mjs
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
async function api(path, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null
  try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const login = async (id) => { const r = await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } }); await api('/api/kemet/wallet', { method: 'POST', token: r.j.token }); return { id: r.j.record.id, token: r.j.token, num: r.j.record.num } }
const tag = Date.now().toString(36)
const img = (k) => 'data:image/jpeg;base64,' + Buffer.from('ft-' + tag + '-' + k).toString('base64')
const A = await login(process.env.ADMIN_ID)
const U = await login('ftU' + tag), F = await login('ftF' + tag), G = await login('ftG' + tag)
const wal = async (u) => (await api('/api/collections/wallets/records/' + u.id, { token: su })).j
const pay = (u) => api('/api/kemet/pay', { token: u.token }).then((r) => r.j)
const setPay = (u, body) => api('/api/kemet/pay', { method: 'POST', token: u.token, body })
const before = await pay(A)
const adm = (await api('/api/kemet/pay/admin', { token: A.token })).j
const need = adm.methods.some((m) => m.to) ? {} : { methods: { vodafone: '01011112222' } }
if (need.methods) await setPay(A, need)
const topup = async (u, pack, extra = {}) => {
  const r = await api('/api/kemet/topup', { method: 'POST', token: u.token, body: { pack, method: 'vodafone', sender: '01012345678', proof: img(u.id + pack + Math.random()), ...extra } })
  ok(r.status === 200, 'topup ' + JSON.stringify(r.j)); return r.j.id
}
const decide = (id, ok_) => api('/api/kemet/topup/decide', { method: 'POST', token: A.token, body: { id, ok: ok_, note: ok_ ? '' : 'اختبار' } })

await t('off by default: no offer shown, admin sees it closed', async () => {
  await setPay(A, { firstPct: 0 })
  ok((await pay(U)).first === null, 'member sees no offer')
  const a = (await api('/api/kemet/pay/admin', { token: A.token })).j
  ok(a.firstPct === 0 && a.firstPcts.join() === '0,20,50,100', JSON.stringify(a))
})
await t('only allowed values; members cannot change it', async () => {
  ok((await setPay(A, { firstPct: 33 })).status === 400)
  ok((await setPay(A, { firstPct: 50, firstMax: 999 })).status === 400)
  ok([400, 403].includes((await setPay(U, { firstPct: 100 })).status), 'member cannot save')
  ok((await setPay(A, { firstPct: 50, firstMax: 2500 })).status === 200)
})
await t('member with no top-up sees the offer; first approval adds FREE bonus coins (capped)', async () => {
  const p = await pay(U)
  ok(p.first && p.first.pct === 50 && p.first.max === 2500, JSON.stringify(p.first))
  const w0 = await wal(U)
  const id = await topup(U, 4) // ٢٠٠ ج = ١٠٬٠٠٠ → ٥٠% = ٥٠٠٠ بس الحد ٢٥٠٠
  ok((await decide(id, true)).status === 200)
  const w1 = await wal(U)
  ok(w1.coins - w0.coins === 10000 + 2500, 'coins +' + (w1.coins - w0.coins))
  ok(w1.paid - w0.paid === 10000, 'bonus is free (paid +' + (w1.paid - w0.paid) + ')')
  const log = (await api(`/api/collections/coinlog/records?filter=${encodeURIComponent(`owner='${U.id}' && kind='first-topup'`)}`, { token: su })).j.items
  ok(log.length === 1 && log[0].amount === 2500, JSON.stringify(log))
  ok((await pay(U)).first === null, 'offer gone after first top-up')
})
await t('second top-up: no bonus again', async () => {
  const w0 = await wal(U)
  const id = await topup(U, 0)
  ok((await decide(id, true)).status === 200)
  ok((await wal(U)).coins - w0.coins === 500, 'only pack coins')
})
await t('bonus below the cap = exact %; rejected request does not use the offer', async () => {
  const r = await topup(F, 0)
  ok((await decide(r, false)).status === 200)
  ok((await pay(F)).first, 'still eligible after rejection')
  const w0 = await wal(F)
  const id = await topup(F, 1) // ٢٥ ج = ١٢٥٠ → ٥٠% = ٦٢٥
  ok((await decide(id, true)).status === 200)
  ok((await wal(F)).coins - w0.coins === 1250 + 625, '+' + ((await wal(F)).coins - w0.coins))
})
await t('top-up FOR a friend: the friend gets no first bonus and keeps their own offer', async () => {
  const gw0 = await wal(G)
  const id = await topup(F, 0, { to: String(G.num) })
  ok((await decide(id, true)).status === 200)
  ok((await wal(G)).coins - gw0.coins === 500, 'friend gets pack only')
  ok((await pay(G)).first, 'friend still has own first offer')
})
await t('audit mentions the bonus', async () => {
  const au = (await api(`/api/collections/audit/records?perPage=20&sort=-created&filter=${encodeURIComponent("kind='money'")}`, { token: su })).j.items.map((x) => x.action)
  ok(au.some((a) => a.includes('هدية أول شحنة 18,750 كوين')), au.slice(0, 5).join(' | '))
})
// رجّع الإعدادات
await setPay(A, { firstPct: before.first ? before.first.pct : 0 })
if (need.methods) await setPay(A, { methods: { vodafone: '' } })
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
