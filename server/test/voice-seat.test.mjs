// 🎙 اختبار الكراسي: اتنين بيقعدوا على نفس الكرسي في نفس اللحظة — واحد بس ياخده
// PB محلي بس: PB_URL=http://127.0.0.1:8098 DB=.../data.db node server/test/voice-seat.test.mjs
import { execFileSync } from 'node:child_process'
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
const DB = process.env.DB
const sql = (q) => execFileSync('sqlite3', [DB, q]).toString().trim()
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
async function api(path, { method = 'GET', token, body } = {}) {
  const r = await fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  let j = null
  try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const login = async (id) => { const r = await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } }); return { id: r.j.record.id, token: r.j.token } }
const tag = Date.now().toString(36)
const room = process.env.ROOM || 'kings'
const seatsOf = () => JSON.parse(sql(`select seats from voice where id='${room}'`))
// كرسي فاضي ومش مقفول في الدايرة
const free = () => { const s = seatsOf(); return s.ring.findIndex((x, i) => !x && !(s.locked || []).includes(i)) }

for (let round = 1; round <= 5; round++) {
  await t(`round ${round}: 6 members race for the same seat → exactly one gets it`, async () => {
    const us = await Promise.all(Array.from({ length: 6 }, (_, i) => login(`seat${round}x${i}` + tag)))
    const seat = free()
    ok(seat >= 0, 'no free seat')
    const rs = await Promise.all(us.map((u) => api('/api/kemet/voice/act', { method: 'POST', token: u.token, body: { room, action: 'sit', side: 'ring', seat } })))
    const okN = rs.filter((r) => r.status === 200).length
    const holder = seatsOf().ring[seat]?.uid
    // ننضّف: الكل يقوم
    await Promise.all(us.map((u) => api('/api/kemet/voice/act', { method: 'POST', token: u.token, body: { room, action: 'leave' } })))
    ok(okN === 1, `${okN} members were told they sat (statuses ${rs.map((r) => r.status).join(',')}), seat holder ${holder}`)
  })
}
await t('moving to another seat keeps you on exactly one seat', async () => {
  const u = await login('mover' + tag)
  const a = free()
  await api('/api/kemet/voice/act', { method: 'POST', token: u.token, body: { room, action: 'sit', side: 'ring', seat: a } })
  const b = free()
  const r = await api('/api/kemet/voice/act', { method: 'POST', token: u.token, body: { room, action: 'sit', side: 'ring', seat: b } })
  const s = seatsOf()
  const mine = s.ring.filter((x) => x?.uid === u.id).length + s.center.filter((x) => x?.uid === u.id).length
  await api('/api/kemet/voice/act', { method: 'POST', token: u.token, body: { room, action: 'leave' } })
  ok(r.status === 200 && mine === 1 && s.ring[b]?.uid === u.id, `status ${r.status} seats ${mine}`)
})
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
