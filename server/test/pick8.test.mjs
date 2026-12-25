// 🎩🐉 كنز الساحر + كنوز التنين (محرك pick8 المشترك) — اختبار السيرفر على PocketBase محلي بس
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/pick8.test.mjs
import { readFileSync } from 'node:fs'
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function api(path, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null; try { j = await r.json() } catch {}
  return { status: r.status, j }
}
// نحمّل المحرك محلياً علشان نختبر العدالة (التوزيع) من غير سيرفر
const load = (file) => { const m = { exports: {} }; new Function('module', 'require', '__hooks', readFileSync(new URL('../pb_hooks/' + file, import.meta.url), 'utf8'))(m, (p) => (p.endsWith('pick8lib.js') ? load('pick8lib.js') : p.endsWith('securerand.js') ? { random: Math.random, int: (n) => Math.floor(Math.random() * n) } : {}), ''); return m.exports }
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male' } })
  await api('/api/kemet/wallet', { method: 'POST', token: a.token })
  return { id, token: a.token }
}
const A = await login(process.env.ADMIN_ID, 'المالك')
const P = []; for (let i = 0; i < 8; i++) P.push(await login('p8' + i + tag, 'لاعب ' + (i + 1)))
const wallet = (u) => api(`/api/collections/wallets/records/${u.id}`, { token: su }).then((r) => r.j)

for (const G of [{ name: 'magic', id: 'magic-treasure', p: 'mgt', file: 'magiclib.js' }, { name: 'dragon', id: 'dragon-treasure', p: 'drg', file: 'dragonlib.js' }, { name: 'beast', id: 'beast-royale', p: 'bst', file: 'beastlib.js' }]) {
  const L = load(G.file), IDS = L.IDS, SC = L.DEF.score
  const st = (u) => api(`/api/kemet/${G.name}/state`, { token: u.token }).then((r) => r.j)
  const pick = (u, f, k, room) => api(`/api/kemet/${G.name}/pick`, { method: 'POST', token: u.token, body: { f, ...(k != null ? { k } : {}), ...(room ? { room } : {}) } })
  const gc = (on) => api('/api/kemet/gamecenter/admin', { method: 'POST', token: A.token, body: { id: G.id, on } })
  async function at(offsetMs, k0, extra = {}) {
    const r = await api(`/api/collections/config/records/${G.p}cfg`, { token: su })
    const data = { cur: { ...L.cleanSet(extra), start: Date.now() - offsetMs, k0 } }
    if (r.status === 200) await api(`/api/collections/config/records/${G.p}cfg`, { method: 'PATCH', token: su, body: { data } })
    else await api('/api/collections/config/records', { method: 'POST', token: su, body: { id: G.p + 'cfg', data } })
  }
  // حالة نضيفة للعبة دي بس على PocketBase المحلي (جولات واختيارات اختبارات قديمة)
  const clean = async () => { for (const [c, id] of [['owner_kv', G.p], ['config', G.p], ['config', G.p + 'cfg']]) await api(`/api/collections/${c}/records/${id}`, { method: 'DELETE', token: su }) }
  await clean()
  const K = Math.floor(Date.now() / 1000) // دايماً أكبر من الجولات القديمة (التخزين بيحتفظ بآخر ٣٠ بس)
  const D = L.cleanSet({})
  console.log('—', G.name)
  await t(`${G.name}: 8 symbols, fixed scores, equal 12.5% odds (secure draw)`, async () => {
    ok(IDS.length === 8, 'ids')
    const s = await (async () => { await gc(true); await at(1000, K); return st(P[0]) })()
    ok(s.cfg.prob === 0.125 && s.cfg.start === 100 && IDS.every((k) => s.cfg.score[k] === SC[k]) && Object.keys(s.cfg.score).length === 8 && s.cfg.syms.join() === IDS.join(), JSON.stringify(s.cfg))
  })
  await gc(false)
  await t(`${G.name}: game OFF → picks refused`, async () => { await at(1000, K); const r = await pick(P[0], IDS[0]); ok(r.status === 400 && /مش متاحة/.test(r.j.message), JSON.stringify(r.j)) })
  await gc(true)
  let R1
  await t(`${G.name}: selecting — synced round, every symbol pickable, change allowed, result hidden, wallet untouched`, async () => {
    await at(2000, K)
    const w0 = await wallet(P[0])
    const s = await st(P[0]); ok(s.phase === 'select' && s.k === K && s.res === null && s.me.balance === 100, s.phase + ' ' + JSON.stringify(s.me))
    for (let i = 0; i < 8; i++) { const r = await pick(P[i], IDS[(i + 1) % 8], K); ok(r.status === 200, JSON.stringify(r.j)) }
    await sleep(200); ok((await pick(P[0], IDS[0], K)).j.mine === IDS[0], 'change')
    const v = await st(P[3]); ok(v.players === 8 && v.counts[IDS[0]] === 2 && v.counts[IDS[1]] === 0 && v.mine === IDS[4], JSON.stringify(v.counts))
    const pub = await api(`/api/collections/config/records/${G.p}`, { token: P[1].token }); ok(pub.status !== 200 || !(pub.j.data.res || []).some((r) => r.k === K), 'early result')
    const kv = await api(`/api/collections/owner_kv/records/${G.p}`, { token: P[1].token }); ok(kv.status === 403 || kv.status === 404, 'picks readable')
    const w = await wallet(P[0]); ok(w.coins === w0.coins && w.lucky === w0.lucky, 'wallet touched')
    ok((await pick(P[0], 'nope', K)).status === 400 && (await pick(P[0], IDS[1], K - 1)).status === 400, 'bad sym / old round')
  })
  await t(`${G.name}: rate limit`, async () => {
    await sleep(200)
    const rs = await Promise.all([pick(P[1], IDS[2]), pick(P[1], IDS[2]), pick(P[1], IDS[2])])
    ok(rs.some((r) => r.status === 200) && rs.some((r) => /بالراحة/.test(r.j?.message || '')), rs.map((r) => r.status).join())
    await sleep(200); await pick(P[1], IDS[2], K)
  })
  await t(`${G.name}: lock refuses picks; one result; exactly the right winners get the symbol score once`, async () => {
    await at((D.sel + 0.5) * 1000, K)
    const r = await pick(P[2], IDS[0]); ok(r.status === 400 && /قفل/.test(r.j.message))
    await at((D.sel + D.lock + 1) * 1000, K)
    const s = await st(P[0]); ok(s.phase === 'anim' && s.res && s.res.k === K && IDS[s.res.i] === s.res.f, s.phase); R1 = s.res
    if (G.name === 'beast') { // قرعة البطولة: الـ٨ موجودين، كل كسبان من مواجهته، والبطل = النتيجة
      const b = s.res.br, pairs = (l, w) => w.every((x, j) => x === l[2 * j] || x === l[2 * j + 1])
      ok(b && [...b.qf].sort().join() === '0,1,2,3,4,5,6,7' && b.sf.length === 4 && b.fi.length === 2 && pairs(b.qf, b.sf) && pairs(b.sf, b.fi) && b.fi.includes(s.res.i), JSON.stringify(b))
    } else ok(!s.res.br, 'no extra for ' + G.name)
    for (let i = 0; i < 5; i++) await st(P[i]) // طلبات كتير مايصرفوش تاني
    await at((D.sel + D.lock + D.anim + 1) * 1000, K)
    const v = await st(P[0]); ok(v.phase === 'show' && v.res.f === R1.f)
    const picks = [IDS[0], IDS[2], IDS[3], IDS[4], IDS[5], IDS[6], IDS[7], IDS[0]]
    let winners = 0
    for (let i = 0; i < 8; i++) {
      const me = (await st(P[i])).me, exp = picks[i] === R1.f ? SC[R1.f] : 0
      ok(me.won === exp && me.balance === 100 + exp && me.today === exp, `P${i} ${picks[i]} vs ${R1.f}: ${me.won} != ${exp}`)
      ok(me.hist[0].k === K && me.hist[0].n === exp)
      if (exp) winners++
    }
    ok(v.winners.length === Math.min(5, winners) && v.last[0].f === R1.f, 'winners ' + winners)
  })
  await t(`${G.name}: reconnect restores my pick`, async () => { await at(1000, K + 1); await pick(P[5], IDS[3]); const a = await st(P[5]); ok(a.k === K + 1 && a.mine === IDS[3]) })
  await t(`${G.name}: allowed rooms + solo switch (from next round), admin only, no outcome controls, audit`, async () => {
    ok((await api(`/api/kemet/${G.name}/admin`, { token: P[0].token })).status === 403)
    const a = (await api(`/api/kemet/${G.name}/admin`, { method: 'POST', token: A.token, body: { set: { sel: 30, rooms: 'abcde12345, zzzzz99999', solo: false, score: { [IDS[0]]: 7 } }, result: IDS[0] } })).j
    ok(a.next && a.next.k0 === K + 2 && a.next.sel === 30 && a.next.rooms.length === 2 && a.next.solo === false && a.next.score[IDS[0]] === 7 && a.cur.sel === D.sel, JSON.stringify(a.next))
    ok(JSON.stringify(a).indexOf('"result"') < 0 && a.stats.length >= 1 && a.last.length >= 1 && a.perf.n > 0)
    await at(1000, K + 3, { rooms: ['abcde12345'], solo: false })
    await sleep(200); ok(/الغرف بس/.test((await pick(P[6], IDS[1])).j.message), 'solo blocked')
    await sleep(200); ok(/الغرفة دي/.test((await pick(P[6], IDS[1], null, 'qqqqq11111')).j.message), 'room blocked')
    await sleep(200); ok((await pick(P[6], IDS[1], null, 'abcde12345')).status === 200, 'allowed room')
    const au = await api(`/api/collections/owner_audit/records?filter=${encodeURIComponent(`target="${G.id}"`)}&sort=-created&perPage=1`, { token: su })
    ok(au.status !== 200 || au.j.items.length >= 1, 'audit')
  })
  await t(`${G.name}: leaderboards day/week/month/all`, async () => {
    for (const p of ['day', 'week', 'month', 'all']) { const r = await api(`/api/kemet/${G.name}/top?p=${p}`, { token: P[0].token }); ok(Array.isArray(r.j.list), p) }
  })
  await clean()
  await gc(false)
}
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
