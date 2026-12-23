// 🛡 Kemet Guard — اختبار السيرفر على PocketBase محلي بس (مع LiveKit وهمي محلي لشات الغرفة الصوتية)
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> [LK_FAKE_PORT=7999] node server/test/guard.test.mjs
import http from 'node:http'
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m)) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function api(path, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null; try { j = await r.json() } catch {}
  return { status: r.status, j }
}
// LiveKit وهمي: بيسجّل SendData ويرد على ListParticipants
const sent = []
const LKP = Number(process.env.LK_FAKE_PORT || 0)
if (LKP) {
  http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => { b += c }); req.on('end', () => {
      const m = req.url.split('/').pop(), j = JSON.parse(b || '{}')
      if (m === 'SendData') sent.push({ room: j.room, data: JSON.parse(Buffer.from(j.data, 'base64').toString('utf8')), auth: !!req.headers.authorization })
      res.setHeader('content-type', 'application/json'); res.end(m === 'ListParticipants' ? '{"participants":[]}' : '{}')
    })
  }).listen(LKP, '127.0.0.1')
}
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male', guest: false } })
  // الخاص مفتوح للكل علشان نختبر الفلتر (مش الخصوصية)
  const st = await api(`/api/collections/settings/records/${id}`, { method: 'PATCH', token: a.token, body: { dmWho: 'all' } })
  if (st.status === 404) await api('/api/collections/settings/records', { method: 'POST', token: a.token, body: { id, dmWho: 'all', blocked: {} } })
  return { id, token: a.token }
}
const A = await login(process.env.ADMIN_ID, 'المالك')
const U1 = await login(('gta' + tag + '000000000000').slice(0, 15), 'عضو ' + tag.slice(-3)), U2 = await login(('gtb' + tag + '000000000000').slice(0, 15), 'عضو2 ' + tag.slice(-3)), U3 = await login(('gtc' + tag + '000000000000').slice(0, 15), 'عضو3 ' + tag.slice(-3))
const G = (p, o = {}) => api('/api/kemet/guard' + p, { token: A.token, ...o })
const cfg = (c) => G('/cfg', { method: 'POST', body: c })
const DEFAREAS = { room: { on: true, action: 'block', links: true, spam: true, punish: true }, dm: { on: true, action: 'block', links: false, spam: true, punish: true }, live: { on: true, action: 'block', links: true, spam: true, punish: true } }
const chat = (a, b) => [a.id, b.id].sort().join('_')
const dm = (from, to, text) => api('/api/collections/dms/records', { method: 'POST', token: from.token, body: { chat: chat(from, to), kind: 'text', text } })
const reset = (u) => G('/user', { method: 'POST', body: { uid: u.id, op: 'clear' } })
const W = 'زفت' + tag.slice(-2) // كلمة خاصة بالاختبار ده
let ov0
await t('setup: legacy words were copied by the migration, defaults are safe', async () => {
  const r = await G(''); ok(r.status === 200, r.j); ov0 = r.j
  ok(r.j.cfg.on === true && r.j.cfg.areas.dm.action === 'block' && r.j.cfg.areas.name.action === 'block', r.j.cfg)
  ok(r.j.areas.length === 6 && r.j.cats.indexOf('insult') >= 0, 'areas')
})
await t('permissions: normal member gets 403 on every admin route, and server-only collections are closed', async () => {
  for (const [p, m, b] of [['', 'GET'], ['/cfg', 'POST', { on: false }], ['/words', 'GET'], ['/words', 'POST', { bulk: 'x' }], ['/word', 'POST', { id: 'x', del: true }], ['/test', 'POST', { text: 'x' }], ['/logs', 'GET'], ['/user', 'POST', { uid: U1.id, op: 'clear' }], ['/export', 'GET'], ['/import', 'POST', { words: [] }], ['/restore', 'POST', { at: 1 }]]) {
    const r = await api('/api/kemet/guard' + p, { method: m, token: U1.token, body: b }); ok(r.status === 403, p + ' ' + r.status)
    const n = await api('/api/kemet/guard' + p, { method: m, body: b }); ok(n.status === 401, 'anon ' + p + ' ' + n.status)
  }
  for (const c of ['guard_words', 'guard_log', 'guard_users']) { const r = await api(`/api/collections/${c}/records`, { token: U1.token }); ok(r.status === 403 || (r.status === 200 && r.j.items.length === 0), c + ' ' + r.status) }
  const k = await api('/api/collections/owner_kv/records/grd_cfg', { token: U1.token }); ok(k.status === 404 || k.status === 403, 'owner_kv ' + k.status)
  const w = await api('/api/collections/guard_words/records', { method: 'POST', token: U1.token, body: { w: 'x', kind: 'allow' } }); ok(w.status >= 400, 'create ' + w.status)
})
await t('words: bulk import (commas + new lines), duplicates skipped, search + category filter', async () => {
  const r = await G('/words', { method: 'POST', body: { bulk: `${W}, ${W}x\n${W}y،${W}`, cat: 'insult', sev: 2 } })
  ok(r.status === 200 && r.j.added === 3 && r.j.dup === 1, r.j)
  const l = await G('/words?q=' + encodeURIComponent(W) + '&cat=insult'); ok(l.j.total === 3 && l.j.items.length === 3, l.j)
  const l2 = await G('/words?q=' + encodeURIComponent(W) + '&cat=drugs'); ok(l2.j.total === 0, l2.j)
})
let wid
await t('words: edit (category, severity, variants), disable, delete — applies immediately', async () => {
  const l = await G('/words?q=' + encodeURIComponent(W + 'y')); wid = l.j.items[0].id
  const e = await G('/word', { method: 'POST', body: { id: wid, cat: 'drugs', sev: 3, alts: ['zeft' + tag.slice(-2)] } }); ok(e.j.cat === 'drugs' && e.j.sev === 3 && e.j.alts.length === 1, e.j)
  ok((await G('/test', { method: 'POST', body: { text: 'ZEEEFT' + tag.slice(-2).toUpperCase() } })).j.would === 'block', 'variant')
  await G('/word', { method: 'POST', body: { id: wid, on: false } })
  ok((await G('/test', { method: 'POST', body: { text: 'zeft' + tag.slice(-2) } })).j.would === 'allow', 'disabled')
  await G('/word', { method: 'POST', body: { id: wid, del: true } })
  ok((await G('/words?q=' + encodeURIComponent(W + 'y'))).j.total === 0, 'deleted')
})
await t('live test endpoint: normalization, bypass tricks, exceptions, mask preview', async () => {
  const cases = [[W, 'block'], ['يا ' + [...W].join(' '), 'block'], [[...W].join('ـــ'), 'block'], [[...W].join('\u200B'), 'block'], ['اهلا وسهلا', 'allow']]
  for (const [x, want] of cases) { const r = await G('/test', { method: 'POST', body: { text: x } }); ok(r.j.would === want, x + ' → ' + JSON.stringify(r.j)) }
  await G('/words', { method: 'POST', body: { kind: 'allow', bulk: W + 'x' } })
  ok((await G('/test', { method: 'POST', body: { text: W + 'x' } })).j.would === 'allow', 'exception wins')
  await cfg({ areas: { ...DEFAREAS, room: { ...DEFAREAS.room, action: 'mask' } } })
  const m = await G('/test', { method: 'POST', body: { text: 'انت ' + W + ' جدا', area: 'room' } }); ok(m.j.would === 'mask' && /^انت \*+ جدا$/.test(m.j.masked), m.j)
  await cfg({ areas: DEFAREAS })
})
await t('DM: blocked before delivery, nothing saved, log has NO message text', async () => {
  await reset(U1)
  const r = await dm(U1, U2, 'انت ' + W); ok(r.status === 400 && /🛡/.test(r.j.message), r.j)
  const saved = await api(`/api/collections/dms/records?filter=${encodeURIComponent(`chat='${chat(U1, U2)}'`)}`, { token: su }); ok(saved.j.items.every((x) => x.text.indexOf(W) < 0), 'not saved')
  const lg = await G('/logs?uid=' + U1.id + '&area=dm'); ok(lg.j.items.length >= 1 && lg.j.items.every((x) => x.sn === '' && x.area === 'dm'), lg.j.items)
  ok((await dm(U1, U2, 'ازيك عامل ايه')).status === 200, 'clean dm passes')
  // التعديل بيعدي على نفس الفلتر
  const last = (await api(`/api/collections/dms/records?filter=${encodeURIComponent(`chat='${chat(U1, U2)}'`)}&sort=-created`, { token: su })).j.items[0]
  const ed = await api('/api/kemet/dm/edit', { method: 'POST', token: U1.token, body: { id: last.id, text: W } }); ok(ed.status === 400, ed.j)
})
await t('DM mask mode: delivered with stars (the bad word is never stored)', async () => {
  await reset(U1)
  await cfg({ areas: { ...DEFAREAS, dm: { ...DEFAREAS.dm, action: 'mask' } } })
  const r = await dm(U1, U2, 'صباح ال' + W + ' عليك'); ok(r.status === 200 && /^صباح \*+ عليك$/.test(r.j.text), r.j)
  await cfg({ areas: DEFAREAS })
})
// النقاط = درجة خطورة الكلمة (كلمة الاختبار درجتها ٢)
await t('punishment ladder: warn → temporary mute → temporary suspension → admin review (points = severity, counted in window)', async () => {
  await reset(U3)
  await cfg({ areas: DEFAREAS, ladder: { window: 24, warn: 1, muteAt: 3, muteMin: 5, suspendAt: 7, suspendH: 1, reviewAt: 11 } })
  const r1 = await dm(U3, U2, W); ok(/تحذير/.test(r1.j.message), r1.j)
  const r2 = await dm(U3, U2, W); ok(/اتكتمت/.test(r2.j.message), r2.j)
  const muted = await dm(U3, U2, 'سلام'); ok(muted.status === 403 && /مكتوم/.test(muted.j.message), muted.j)
  const me = await api('/api/kemet/guard/me', { token: U3.token }); ok(me.j.muted > Date.now(), me.j)
  // الكتم بيمنع الكلام بس، مش تغيير النبذة (والنبذة نفسها بتتفلتر)
  const bio = await api(`/api/collections/users/records/${U3.id}`, { method: 'PATCH', token: U3.token, body: { bio: 'نبذة عادية' } }); ok(bio.status === 200, bio.j)
  await G('/user', { method: 'POST', body: { uid: U3.id, op: 'unmute' } })
  await dm(U3, U2, W) // 3 pts (still mute level)
  await G('/user', { method: 'POST', body: { uid: U3.id, op: 'unmute' } })
  const r4 = await dm(U3, U2, W); ok(/اتوقف/.test(r4.j.message), r4.j)
  const susp = await api(`/api/collections/users/records/${U3.id}`, { method: 'PATCH', token: U3.token, body: { name: 'اسم جديد' } }); ok(susp.status === 403 && /موقوف/.test(susp.j.message), susp.j)
  await G('/user', { method: 'POST', body: { uid: U3.id, op: 'unsuspend' } })
  await dm(U3, U2, W); await G('/user', { method: 'POST', body: { uid: U3.id, op: 'unsuspend' } })
  const r6 = await dm(U3, U2, W); ok(/مراجعة/.test(r6.j.message), r6.j)
  const ov = await G(''); const row = ov.j.review.find((x) => x.uid === U3.id); ok(row && row.review === 'pending', ov.j.review)
  // لسه مش محظور نهائي — ده بيحصل بإيد الأدمن بس
  ok((await api(`/api/collections/bans/records/${U3.id}`, { token: su })).status === 404, 'not auto-banned')
})
await t('permanent ban only after admin review (uses the existing bans system)', async () => {
  const b = await G('/user', { method: 'POST', body: { uid: U3.id, op: 'ban' } }); ok(b.status === 200 && b.j.banned === true && b.j.review === 'banned', b.j)
  ok((await api(`/api/collections/bans/records/${U3.id}`, { token: su })).status === 200, 'ban record')
  const own = await G('/user', { method: 'POST', body: { uid: A.id, op: 'ban' } }); ok(own.status === 403, 'cannot ban admin')
  await api(`/api/collections/bans/records/${U3.id}`, { method: 'DELETE', token: su })
  await reset(U3)
  await cfg({ areas: DEFAREAS, ladder: {} })
})
await t('usernames, bios, room names: blocked server-side (direct API), reserved-name rule still works', async () => {
  await reset(U1)
  const n = await api(`/api/collections/users/records/${U1.id}`, { method: 'PATCH', token: U1.token, body: { name: [...W].join(' ') } }); ok(n.status === 400 && /الاسم/.test(n.j.message), n.j)
  const b = await api(`/api/collections/users/records/${U1.id}`, { method: 'PATCH', token: U1.token, body: { bio: 'زوروا www.spam-site.com' } }); ok(b.status === 400 && /اللينكات/.test(b.j.message), b.j)
  const okn = await api(`/api/collections/users/records/${U1.id}`, { method: 'PATCH', token: U1.token, body: { name: 'عضو محترم', bio: 'بحب الشات' } }); ok(okn.status === 200, okn.j)
  const rr = await api(`/api/collections/users/records/${U1.id}`, { method: 'PATCH', token: U1.token, body: { name: 'admin' } }); ok(rr.status === 400 && /محجوز/.test(rr.j.message), rr.j)
  const p = await api('/api/kemet/party/open', { method: 'POST', token: U2.token, body: { name: 'حفلة ' + W } }); ok(p.status === 400 && /اسم الغرفة/.test(p.j.message), p.j)
  const mr = await api('/api/kemet/myroom', { method: 'POST', token: U2.token, body: { name: W + ' روم' } }); ok(mr.status === 400, mr.j)
})
await t('independent areas: turning DM filter off does not affect usernames', async () => {
  await cfg({ areas: { ...DEFAREAS, dm: { ...DEFAREAS.dm, on: false } } })
  ok((await dm(U1, U2, 'انت ' + W)).status === 200, 'dm off → allowed')
  const n = await api(`/api/collections/users/records/${U1.id}`, { method: 'PATCH', token: U1.token, body: { name: W } }); ok(n.status === 400, 'name still filtered')
  await cfg({ areas: DEFAREAS })
})
let live
await t('live comments: blocked + links blocked + punishments recorded even though the request failed', async () => {
  await reset(U1)
  const lv = await api('/api/collections/lives/records', { method: 'POST', token: su, body: { host: U2.id, hostName: 'مضيف', title: 'لايف', status: 'live', startAt: Date.now() } }); live = lv.j.id; ok(lv.status === 200, lv.j)
  const c1 = await api('/api/kemet/live/comment', { method: 'POST', token: U1.token, body: { id: live, action: 'send', text: [...W].join('.') } }); ok(c1.status === 400 && /التعليق/.test(c1.j.message), c1.j)
  const c2 = await api('/api/kemet/live/comment', { method: 'POST', token: U1.token, body: { id: live, action: 'send', text: 'ادخلوا t.me/spam' } }); ok(c2.status === 400 && /اللينكات/.test(c2.j.message), c2.j)
  const lg = await G('/logs?uid=' + U1.id + '&area=live'); ok(lg.j.items.length === 2 && lg.j.items.some((x) => x.cat === 'link'), lg.j.items)
  await sleep(2600)
  await reset(U1) // المخالفتين دول عملوا كتم (٢+١ نقطة)
  const c3 = await api('/api/kemet/live/comment', { method: 'POST', token: U1.token, body: { id: live, action: 'send', text: 'لايف جميل' } }); ok(c3.status === 200, c3.j)
})
await t('spam: same message repeated / too fast → blocked', async () => {
  await reset(U2)
  await cfg({ areas: DEFAREAS, spam: { rate: 4, rateSec: 10, repeat: 3, repeatSec: 60, run: 12 } })
  let last
  for (let i = 0; i < 3; i++) last = await dm(U2, U1, 'نفس الرسالة')
  ok(last.status === 400 && /تكرار/.test(last.j.message), last.j)
  await reset(U2)
  const run = await dm(U2, U1, 'هههههههههههههههههههههههه'); ok(run.status === 400 && /مكررة/.test(run.j.message), run.j)
  await cfg({ areas: DEFAREAS, spam: {} })
  await reset(U2)
})
await t('filter OFF → falls back to the old word list (nothing breaks), and realtime version bumps', async () => {
  const v0 = (await api('/api/collections/config/records/guard', { token: U1.token })).j.data
  await cfg({ on: false })
  const v1 = (await api('/api/collections/config/records/guard', { token: U1.token })).j.data
  ok(v1.on === false && v1.v > v0.v, [v0, v1])
  ok((await dm(U1, U2, 'انت ' + W)).status === 200, 'new words not enforced when off')
  await cfg({ on: true })
  await reset(U1)
  const back = await dm(U1, U2, 'انت ' + W); ok(back.status === 400 && /🛡/.test(back.j.message), back.j)
})
await t('settings history + restore (rollback point), export/import backup', async () => {
  const ov = await G(''); ok(ov.j.hist.length >= 3, ov.j.hist)
  const target = ov.j.hist.find((h) => h.on === false); ok(target, 'off version in history')
  const r = await G('/restore', { method: 'POST', body: { at: ov.j.hist[ov.j.hist.indexOf(target)].at } }); ok(r.status === 200 && r.j.cfg.on === false, r.j)
  await cfg({ on: true })
  const ex = await G('/export'); ok(ex.status === 200 && ex.j.words.length >= 3 && ex.j.cfg.areas, 'export')
  const im = await G('/import', { method: 'POST', body: { words: [{ w: W + 'imp', kind: 'block', cat: 'other', sev: 1 }] } }); ok(im.j.added === 1, im.j)
  ok((await G('/test', { method: 'POST', body: { text: W + 'imp' } })).j.would === 'block', 'imported word active')
})
await t('admin/staff with the words permission are filtered but never punished', async () => {
  const r = await dm(A, U1, W); ok(r.status === 400 && !/تحذير|اتكتمت/.test(r.j.message), r.j)
  ok((await api('/api/kemet/guard/me', { token: A.token })).j.warns === 0, 'no warns')
})
if (LKP) {
  await t('voice room chat: goes through the server, filtered, sent by the server (not the client)', async () => {
    await reset(U1)
    const vr = (await api('/api/collections/voice/records?perPage=1', { token: su })).j.items[0]; ok(vr, 'need a voice room')
    const j = await api('/api/kemet/voice/join', { method: 'POST', token: U1.token, body: { room: vr.id } }); ok(j.status === 200, j.j)
    const bad = await api('/api/kemet/voice/say', { method: 'POST', token: U1.token, body: { room: vr.id, text: 'يا ' + W } }); ok(bad.status === 400 && /🛡/.test(bad.j.message), bad.j)
    ok(sent.length === 0, 'nothing sent')
    const good = await api('/api/kemet/voice/say', { method: 'POST', token: U1.token, body: { room: vr.id, text: 'مساء الفل' } }); ok(good.status === 200, good.j)
    await sleep(100)
    ok(sent.length === 1 && sent[0].room === vr.id && sent[0].data.t === 'chat' && sent[0].data.srv === 1 && sent[0].data.uid === U1.id && sent[0].data.text === 'مساء الفل' && sent[0].auth, sent)
    const out = await api('/api/kemet/voice/say', { method: 'POST', token: U2.token, body: { room: vr.id, text: 'اهلا' } }); ok(out.status === 403, 'not in room → refused')
    const st = await api('/api/kemet/voice/say', { method: 'POST', token: U1.token, body: { room: vr.id, s: 120 } }); ok(st.status === 200 && st.j.s === 120, st.j)
  })
}
await t('stats + logs for the dashboard', async () => {
  const ov = await G(''); ok(ov.j.stats.days.length > 0 && ov.j.stats.cats.length > 0, ov.j.stats)
  const lg = await G('/logs'); ok(lg.j.items.length > 0 && lg.j.items.every((x) => x.area !== 'dm' || x.sn === ''), 'dm text never logged')
})
// تنضيف: نرجّع الإعدادات الافتراضية ونشيل كلمات الاختبار
await cfg({ on: true, areas: {}, ladder: {}, spam: {} })
for (const k of ['block', 'allow']) { const l = await G(`/words?kind=${k}&q=` + encodeURIComponent(W)); for (const it of l.j.items) await G('/word', { method: 'POST', body: { id: it.id, del: true } }) }
if (live) await api(`/api/collections/lives/records/${live}`, { method: 'DELETE', token: su })
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
