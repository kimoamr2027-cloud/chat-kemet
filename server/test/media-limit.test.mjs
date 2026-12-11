// 📎 اختبار حد رفع الملفات (١٥٠ في الساعة) + نوع الملف — PB محلي بس
// PB_URL=http://127.0.0.1:8098 DB=.../data.db node server/test/media-limit.test.mjs
import { execFileSync } from 'node:child_process'
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
const DB = process.env.DB
const sql = (q) => execFileSync('sqlite3', [DB, q]).toString().trim()
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
const tag = Date.now().toString(36)
const login = async (id) => { const r = await fetch(PB + '/api/kemet/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: 'member:' + id }) }); const j = await r.json(); return { id: j.record.id, token: j.token } }
// JPEG صغير حقيقي (1x1)
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64')
const room = sql("select id from rooms where hidden = 0 limit 1")
const up = async (u, buf, type, name) => {
  const fd = new FormData()
  fd.append('room', room); fd.append('type', 'image'); fd.append('file', new Blob([buf], { type }), name)
  const r = await fetch(PB + '/api/collections/media/records', { method: 'POST', headers: { Authorization: u.token }, body: fd })
  let j = null; try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const U = await login('medU' + tag)
await t('normal upload works', async () => { const r = await up(U, JPG, 'image/jpeg', 'a.jpg'); ok(r.status === 200, r.status + ' ' + JSON.stringify(r.j)) })
await t('a non-image file renamed to .jpg is rejected (content sniffing)', async () => {
  const r = await up(U, Buffer.from('<script>alert(1)</script>'.repeat(20)), 'image/jpeg', 'x.jpg')
  ok(r.status === 400, 'status ' + r.status)
})
await t('upload #151 in one hour is refused, the first 150 are fine', async () => {
  // نحط ١٤٨ سجل قديمين للعضو ده بتاريخ دلوقتي (أسرع من رفع ١٥٠ ملف)
  const now = new Date().toISOString().replace('T', ' ')
  const rows = Array.from({ length: 148 }, (_, k) => `('m${tag}${String(k).padStart(4, '0')}','${U.id}','${room}','image','${now}')`)
  sql(`insert into media (id, owner, room, type, created) values ${rows.join(',')}`)
  const r150 = await up(U, JPG, 'image/jpeg', 'b.jpg')
  const r151 = await up(U, JPG, 'image/jpeg', 'c.jpg')
  ok(r150.status === 200, '150th ' + r150.status)
  ok(r151.status === 400, '151st ' + r151.status)
  sql(`delete from media where owner='${U.id}' and file = ''`)
})
await t('another member is not affected by that limit', async () => {
  const V = await login('medV' + tag)
  const r = await up(V, JPG, 'image/jpeg', 'd.jpg'); ok(r.status === 200, 'status ' + r.status)
})
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
