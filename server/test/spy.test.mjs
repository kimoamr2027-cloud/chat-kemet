// 🕵️ مين الجاسوس؟ — اختبار السيرفر: الأدوار، إخفاء السر، التصويت، التخمين، النقاط، الإدارة
// PocketBase محلي بس (ممنوع الإنتاج):
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/spy.test.mjs
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
const ADMIN = process.env.ADMIN_ID
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function api(path, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null
  try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male' } })
  return { id, token: a.token, name, last: 0 }
}
const A = await login(ADMIN, 'المالك')
const U = []
for (let i = 0; i < 13; i++) U.push(await login('spy' + i + tag, 'لاعب ' + (i + 1)))
const SPEC = await login('spyS' + tag, 'متفرج')
const room = 'spy' + tag
// كل عضو: طلب كل ٣٠٠ ملي ثانية على الأقل (السيرفر بيمنع الضغط المتكرر)
async function act(u, action, extra = {}) {
  const w = 300 - (Date.now() - u.last); if (w > 0) await sleep(w)
  u.last = Date.now()
  return api('/api/kemet/spy/lobby', { method: 'POST', token: u.token, body: { action, room, ...extra } })
}
const me = (u) => api('/api/kemet/spy/me?room=' + room, { token: u.token }).then((r) => r.j)
const cfgRec = () => api('/api/collections/config/records/spylb_' + room, { token: su }).then((r) => r.j)
// نخلّص وقت المرحلة الحالية (بدل ما نستنى دقايق)
async function expire() {
  const r = await cfgRec(); const d = r.data; d.phaseEnd = Date.now() - 1
  if (d.phase === 'talk') d.phaseAt = Date.now() - 60000
  await api('/api/collections/config/records/spylb_' + room, { method: 'PATCH', token: su, body: { data: d } })
  await me(SPEC) // أي طلب بيخلّي السيرفر يقدّم المرحلة
}
const gc = (body) => api('/api/kemet/gamecenter/admin', { method: 'POST', token: A.token, body: { id: 'who-is-the-spy', ...body } })
async function roles(ps) {
  const out = { spy: null, dets: [], locs: new Set() }
  for (const u of ps) { const m = (await me(u)).mine; if (m.role === 'spy') { out.spy = u; ok(!('loc' in m), 'spy got loc!') } else { out.dets.push(u); out.locs.add(m.loc.ar) } }
  return out
}
const P4 = U.slice(0, 4)

await gc({ on: false })
await t('game OFF → members cannot create a match', async () => {
  const r = await act(U[0], 'create')
  ok(r.status === 400 && /مش متاحة/.test(r.j.message), JSON.stringify(r.j))
})
await gc({ on: true })
let R1
await t('lobby: create, join, min 4 players, everyone ready', async () => {
  ok((await act(U[0], 'create', { talk: 180, mode: 'turn' })).status === 200)
  for (const u of U.slice(1, 3)) ok((await act(u, 'join')).status === 200)
  let r = await act(U[0], 'start'); ok(r.status === 400 && /4/.test(r.j.message), 'start with 3: ' + JSON.stringify(r.j))
  ok((await act(U[3], 'join')).status === 200)
  r = await act(U[0], 'start'); ok(r.status === 400 && /جاهزين/.test(r.j.message), 'not ready: ' + JSON.stringify(r.j))
  for (const u of U.slice(1, 4)) await act(u, 'ready', { on: true })
  r = await act(U[0], 'start'); ok(r.status === 200 && r.j.lb.phase === 'role', JSON.stringify(r.j).slice(0, 200))
  ok(r.j.lb.set.talk === 180 && r.j.lb.set.mode === 'turn' && r.j.lb.order.length === 4)
})
await t('exactly one spy; spy has NO location; all detectives share one location', async () => {
  R1 = await roles(P4)
  ok(R1.spy && R1.dets.length === 3 && R1.locs.size === 1, JSON.stringify({ d: R1.dets.length, l: [...R1.locs] }))
})
await t('SECRET ISOLATION: public state, raw config record, spectator and spy never see the location or the spy', async () => {
  const loc = [...R1.locs][0]
  const pub = JSON.stringify((await me(SPEC)).lb), raw = JSON.stringify(await cfgRec())
  ok(!pub.includes(loc) && !raw.includes(loc), 'location leaked in public state')
  ok(!/"spies":|"loc":|"role":|"opts":/.test(pub), 'secret keys in public state')
  ok((await me(SPEC)).mine === null, 'spectator got a role')
  const spyView = JSON.stringify(await me(R1.spy))
  ok(!spyView.includes(loc), 'spy response contains the location')
  // الأسرار مقفولة: الموبايل مايقدرش يقرا owner_kv
  const kv = await api('/api/collections/owner_kv/records/spysec_' + room, { token: R1.spy.token })
  ok(kv.status === 403 || kv.status === 404, 'owner_kv readable: ' + kv.status)
  const kvl = await api('/api/collections/owner_kv/records', { token: R1.spy.token })
  ok(kvl.status !== 200 || !(kvl.j.items || []).length, 'owner_kv list readable')
})
await t('phases are server-controlled: no voting during role/talk, host can skip only after 30s', async () => {
  let r = await act(U[1], 'vote', { u: U[2].id }); ok(r.status === 400 && /مش وقت/.test(r.j.message))
  r = await act(U[1], 'skip'); ok(r.status === 403, 'non-host skip')
  await expire() // role → talk
  ok((await me(U[0])).lb.phase === 'talk')
  const rec = await cfgRec(); rec.data.phaseAt = Date.now(); await api('/api/collections/config/records/spylb_' + room, { method: 'PATCH', token: su, body: { data: rec.data } })
  r = await act(U[0], 'skip'); ok(r.status === 400 && /بادئ/.test(r.j.message), 'early skip: ' + JSON.stringify(r.j))
  rec.data.phaseAt = Date.now() - 31000; await api('/api/collections/config/records/spylb_' + room, { method: 'PATCH', token: su, body: { data: rec.data } })
  r = await act(U[0], 'skip'); ok(r.status === 200 && r.j.lb.phase === 'vote', JSON.stringify(r.j).slice(0, 160))
})
await t('secret voting: no self vote, spectator cannot vote, one vote only, choices hidden until the end', async () => {
  let r = await act(U[1], 'vote', { u: U[1].id }); ok(r.status === 400 && /لنفسك/.test(r.j.message))
  r = await act(SPEC, 'vote', { u: U[1].id }); ok(r.status === 403)
  const voters = P4.filter((u) => u !== R1.spy)
  r = await act(voters[0], 'vote', { u: R1.spy.id }); ok(r.status === 200 && r.j.lb.voted.length === 1)
  r = await act(voters[0], 'vote', { u: voters[1].id }); ok(r.status === 400 && /مايتغيرش/.test(r.j.message), 'vote changed')
  ok(r.j && true)
  const pub = JSON.stringify((await me(SPEC)).lb)
  ok(!pub.includes('"tally"') && !pub.includes(R1.spy.id + '":'), 'votes visible before close')
  ok((await me(voters[0])).mine.vote === R1.spy.id, 'own vote restored')
  for (const v of voters.slice(1)) ok((await act(v, 'vote', { u: R1.spy.id })).status === 200)
  r = await act(R1.spy, 'vote', { u: voters[0].id })
  ok(r.status === 200 && r.j.lb.phase === 'guess' && r.j.lb.caught === R1.spy.id, 'spy caught → guess: ' + JSON.stringify(r.j.lb).slice(0, 200))
})
await t('spy final guess: 12 shuffled options incl. the answer, only the spy sees them, wrong guess → detectives win + points', async () => {
  const m = (await me(R1.spy)).mine, loc = [...R1.locs][0]
  ok(m.opts.length === 12 && m.opts.some((o) => o.ar === loc), 'options')
  ok(m.opts.every((o) => Object.keys(o).sort().join() === 'ar,en,id'), 'answer marked in metadata: ' + JSON.stringify(m.opts[0]))
  ok(!(await me(R1.dets[0])).mine.opts && !(await me(SPEC)).mine, 'others see options')
  let r = await act(R1.dets[0], 'guess', { loc: m.opts[0].id }); ok(r.status === 403)
  r = await act(R1.spy, 'guess', { loc: 'nope' }); ok(r.status === 400)
  const wrong = m.opts.find((o) => o.ar !== loc)
  r = await act(R1.spy, 'guess', { loc: wrong.id })
  const res = r.j.lb.results
  ok(r.status === 200 && r.j.lb.status === 'done' && res.win === 'det' && res.why === 'guessBad', JSON.stringify(res).slice(0, 200))
  ok(res.loc.ar === loc && res.spies[0] === R1.spy.id && res.guess.ar === wrong.ar && res.tally[R1.spy.id] === 3)
  ok(res.pts[R1.dets[0].id] === 100 && res.pts[R1.spy.id] === 0, JSON.stringify(res.pts))
  r = await act(R1.spy, 'guess', { loc: wrong.id }); ok(r.status === 400, 'second guess')
  const p = (await me(R1.dets[0])).me; ok(p.total >= 100 && p.detWins === 1 && p.goodVotes === 1 && p.ach.includes('F'), JSON.stringify(p))
})
let R2
await t('rematch: everyone votes → new round, new spy draw, different location', async () => {
  for (const u of P4) await act(u, 'rematch')
  const l = (await me(U[0])).lb; ok(l.status === 'live' && l.round === 2 && l.phase === 'role', JSON.stringify(l).slice(0, 150))
  R2 = await roles(P4); ok([...R2.locs][0] !== [...R1.locs][0], 'same location twice')
})
await t('innocent player caught → spy wins', async () => {
  await expire(); await expire()
  const inno = R2.dets[0]
  for (const u of P4) await act(u, 'vote', { u: u === inno ? R2.dets[1].id : inno.id })
  const res = (await me(U[0])).lb.results
  ok(res && res.win === 'spy' && res.why === 'innocent' && res.pts[R2.spy.id] === 100, JSON.stringify(res).slice(0, 200))
})
await t('tie → spy wins', async () => {
  for (const u of P4) await act(u, 'rematch')
  const R = await roles(P4); await expire(); await expire()
  const [a, b] = [R.spy, R.dets[0]]
  // صوتين للجاسوس وصوتين للمحقق
  const others = P4.filter((u) => u !== a && u !== b)
  await act(a, 'vote', { u: b.id }); await act(b, 'vote', { u: a.id }); await act(others[0], 'vote', { u: a.id }); await act(others[1], 'vote', { u: b.id })
  const res = (await me(U[0])).lb.results; ok(res.win === 'spy' && res.why === 'tie', JSON.stringify(res).slice(0, 160))
})
await t('nobody votes (timeout) → spy wins; abstainers just do not count', async () => {
  for (const u of P4) await act(u, 'rematch')
  await expire(); await expire(); await expire()
  const res = (await me(U[0])).lb.results; ok(res.win === 'spy' && res.why === 'none', JSON.stringify(res).slice(0, 160))
})
await t('spy guess timeout → counts as wrong (detectives win)', async () => {
  for (const u of P4) await act(u, 'rematch')
  const R = await roles(P4); await expire(); await expire()
  for (const u of R.dets) await act(u, 'vote', { u: R.spy.id })
  await expire() // vote closes (spy abstained) → guess
  ok((await me(U[0])).lb.phase === 'guess')
  await expire()
  const res = (await me(U[0])).lb.results; ok(res.win === 'det' && res.why === 'timeout' && !res.guess, JSON.stringify(res).slice(0, 160))
})
await t('correct guess → spy wins + guess achievement', async () => {
  for (const u of P4) await act(u, 'rematch')
  const R = await roles(P4); await expire(); await expire()
  for (const u of P4) await act(u, 'vote', { u: u === R.spy ? R.dets[0].id : R.spy.id })
  const m = (await me(R.spy)).mine, loc = [...R.locs][0]
  const r = await act(R.spy, 'guess', { loc: m.opts.find((o) => o.ar === loc).id })
  ok(r.j.lb.results.win === 'spy' && r.j.lb.results.why === 'guessOk', JSON.stringify(r.j.lb.results).slice(0, 160))
  ok((await me(R.spy)).me.ach.includes('G'))
})
await t('leaderboard lists players with points', async () => {
  const r = await api('/api/kemet/spy/top', { token: U[0].token })
  ok(r.status === 200 && r.j.list.length >= 1 && r.j.list[0].n >= 100, JSON.stringify(r.j).slice(0, 200))
})
await t('12 players OK, 13th is rejected; leaving mid-match is blocked; host cancel works', async () => {
  await act(U[0], 'cancel')
  ok((await act(U[0], 'create')).status === 200)
  for (const u of U.slice(1, 12)) ok((await act(u, 'join')).status === 200)
  let r = await act(U[12], 'join'); ok(r.status === 400 && /كامل/.test(r.j.message), JSON.stringify(r.j))
  for (const u of U.slice(1, 12)) await act(u, 'ready', { on: true })
  r = await act(U[0], 'start'); ok(r.status === 200 && r.j.lb.order.length === 12)
  const R = await roles(U.slice(0, 12)); ok(R.spy && R.dets.length === 11 && R.locs.size === 1)
  r = await act(U[3], 'leave'); ok(r.status === 400, 'left mid match')
  r = await act(U[0], 'cancel'); ok(r.status === 200 && r.j.lb.status === 'cancelled')
  ok((await me(R.dets[0])).mine === null, 'secret still served after cancel')
})
await t('admin: settings, disable locations, add location/question; members forbidden', async () => {
  ok((await api('/api/kemet/spy/admin', { token: U[1].token })).status === 403)
  ok((await api('/api/kemet/spy/admin', { method: 'POST', token: U[1].token, body: { set: {} } })).status === 403)
  const g = (await api('/api/kemet/spy/admin', { token: A.token })).j
  ok(g.locs.length >= 200 && g.qs >= 100 && Object.keys(g.cats).length === 10, 'data size ' + g.locs.length + '/' + g.qs)
  let r = await api('/api/kemet/spy/admin', { method: 'POST', token: A.token, body: { set: { ...g.set, vote: 90, pts: { spy: 150, det: 80, play: 5 } } } })
  ok(r.status === 200 && r.j.set.vote === 90 && r.j.set.pts.spy === 150)
  r = await api('/api/kemet/spy/admin', { method: 'POST', token: A.token, body: { off: g.locs.map((l) => l.id) } }); ok(r.status === 400, 'can disable all')
  r = await api('/api/kemet/spy/admin', { method: 'POST', token: A.token, body: { off: g.locs.filter((l) => l.cat === 'food').map((l) => l.id) } }); ok(r.status === 200 && r.j.off.length === 21)
  r = await api('/api/kemet/spy/admin', { method: 'POST', token: A.token, body: { addLoc: { cat: 'daily', ar: 'محل ' + tag, en: 'Shop ' + tag } } }); ok(r.status === 200 && r.j.extra.some((l) => l.ar === 'محل ' + tag))
  r = await api('/api/kemet/spy/admin', { method: 'POST', token: A.token, body: { addQ: ['سؤال ' + tag, 'Q ' + tag] } }); ok(r.status === 200)
  ok((await api('/api/kemet/spy/me?q=1', { token: U[1].token })).j.qs.some((q) => q[0] === 'سؤال ' + tag))
  // رجّع الإعدادات
  const x = r.j.extra.find((l) => l.ar === 'محل ' + tag)
  await api('/api/kemet/spy/admin', { method: 'POST', token: A.token, body: { delLoc: x.id } })
  await api('/api/kemet/spy/admin', { method: 'POST', token: A.token, body: { delQ: r.j.extraQs.length - 1 } })
  await api('/api/kemet/spy/admin', { method: 'POST', token: A.token, body: { off: [] } })
  await api('/api/kemet/spy/admin', { method: 'POST', token: A.token, body: { set: g.defaults } })
})
await t('rate limit: rapid repeated actions are rejected', async () => {
  const a = await api('/api/kemet/spy/lobby', { method: 'POST', token: U[5].token, body: { action: 'decline', room } })
  const b = await api('/api/kemet/spy/lobby', { method: 'POST', token: U[5].token, body: { action: 'decline', room } })
  ok(a.status !== 429 && b.status === 400 && /بالراحة/.test(b.j.message), JSON.stringify([a.status, b.j]))
})
await gc({ on: false })
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
