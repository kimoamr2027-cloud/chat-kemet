// 🔐 اختبار سباق الدخول في src/pb/client.js (من غير سيرفر): بنشغّل الملف نفسه بعد ما نستبدل import.meta.env
// node server/test/client-login.test.mjs
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
const here = path.dirname(fileURLToPath(import.meta.url))
const src = readFileSync(path.join(here, '../../src/pb/client.js'), 'utf8').replace(/import\.meta\.env\.\w+/g, 'undefined')
const tmp = path.join(here, '../../src/pb/.client.test-tmp.mjs')
writeFileSync(tmp, src)
let C
try { C = await import(pathToFileURL(tmp).href) } finally { unlinkSync(tmp) }

let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// السيرفر الوهمي: بيرد بتوكن العضو بعد وقت بنحدده
const delays = {}
C.pb.send = async (p, { body }) => { const uid = body.idToken.split(':')[1]; await sleep(delays[uid] || 10); return { token: 'tok-' + uid, record: { id: uid } } }
C.pb.authStore.save = function (token, record) { this._t = token; this._r = record }
C.pb.authStore.clear = function () { this._t = ''; this._r = null }
Object.defineProperty(C.pb.authStore, 'record', { get() { return this._r }, configurable: true })
Object.defineProperty(C.pb.authStore, 'isValid', { get() { return !!this._t }, configurable: true })
const fb = (uid) => ({ uid, getIdToken: async () => 'id:' + uid })

await t('switching accounts mid-login ends on the NEW account (not the old token)', async () => {
  C.pbLogout(); delays.A = 80; delays.B = 10
  const pa = C.pbLogin(fb('A'))
  const pb2 = C.pbLogin(fb('B'))
  ok(pa !== pb2, 'B reused A\'s pending login')
  await Promise.all([pa, pb2])
  ok(C.pb.authStore.record?.id === 'B', 'logged in as ' + C.pb.authStore.record?.id)
})
await t('logout during a pending login stays logged out', async () => {
  C.pbLogout(); delays.A = 50
  const pa = C.pbLogin(fb('A'))
  C.pbLogin(null)
  await pa
  ok(!C.pb.authStore.record && !C.pb.authStore.isValid, 'still logged in as ' + C.pb.authStore.record?.id)
})
await t('same account twice shares one request', async () => {
  C.pbLogout(); delays.A = 20
  const p1 = C.pbLogin(fb('A')); const p2 = C.pbLogin(fb('A'))
  ok(p1 === p2, 'two requests')
  await p1
  ok(C.pb.authStore.record?.id === 'A')
})
await t('already logged in returns immediately', async () => {
  const r = await C.pbLogin(fb('A'))
  ok(r?.id === 'A')
})
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
