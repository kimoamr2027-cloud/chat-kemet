// 🔐 اختبار الوصول للنسخة الاحتياطية (PocketBase محلي بس)
// PB_URL=http://127.0.0.1:8098 DB=.../data.db OFFSITE=.../kemet-backup.enc ADMIN=<admin uid> node server/test/backup-access.test.mjs
import { readFileSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
const OFFSITE = process.env.OFFSITE
const DB = process.env.DB
const ADMIN = process.env.ADMIN || (DB ? execFileSync('sqlite3', [DB, "select json_extract(data,'$.admins[0]') from config where id='roles'"]).toString().trim() : '')
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
const req = (path, { method = 'GET', token, hdr = {}, body } = {}) => fetch(PB + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}), ...hdr }, body: body ? JSON.stringify(body) : undefined })
const login = async (id) => { const r = await req('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } }); const j = await r.json(); return { id: j.record.id, token: j.token } }
const tag = Date.now().toString(36)
const M = await login('bkm' + tag)
const A = await login(ADMIN)
const size = statSync(OFFSITE).size

for (const p of ['/api/kemet/backup/status', '/api/kemet/backup/file']) {
  await t(`anonymous gets 403 on ${p}`, async () => { const r = await req(p); ok(r.status === 403, 'status ' + r.status) })
  await t(`member gets 403 on ${p}`, async () => { const r = await req(p, { token: M.token }); ok(r.status === 403, 'status ' + r.status) })
  await t(`wrong token gets 403 on ${p}`, async () => { const r = await req(p, { hdr: { 'X-Kemet-Backup-Token': 'x'.repeat(48) } }); ok(r.status === 403, 'status ' + r.status) })
  await t(`empty token gets 403 on ${p}`, async () => { const r = await req(p, { hdr: { 'X-Kemet-Backup-Token': '' } }); ok(r.status === 403, 'status ' + r.status) })
}
await t('member cannot create/read the access token', async () => { const r = await req('/api/kemet/backup/token', { method: 'POST', token: M.token }); ok(r.status === 403, 'status ' + r.status) })
await t('anonymous cannot create/read the access token', async () => { const r = await req('/api/kemet/backup/token', { method: 'POST' }); ok(r.status >= 400, 'status ' + r.status) })
await t('admin can see backup status', async () => { const r = await req('/api/kemet/backup/status', { token: A.token }); const j = await r.json(); ok(r.status === 200 && j.ok && j.size === size, JSON.stringify(j)) })
await t('admin can download the backup (same bytes)', async () => {
  const r = await req('/api/kemet/backup/file', { token: A.token }); const b = Buffer.from(await r.arrayBuffer())
  ok(r.status === 200 && b.equals(readFileSync(OFFSITE)) && r.headers.get('cache-control') === 'no-store', `status ${r.status} len ${b.length}`)
})
let tok = ''
await t('admin gets a 48-char access token', async () => { const r = await req('/api/kemet/backup/token', { method: 'POST', token: A.token }); tok = (await r.json()).token; ok(r.status === 200 && /^[A-Za-z0-9]{48}$/.test(tok), tok) })
await t('same token returned again (stable)', async () => { const r = await req('/api/kemet/backup/token', { method: 'POST', token: A.token }); ok((await r.json()).token === tok) })
await t('token file is private (0600) and next to the backup, not public', async () => {
  const f = OFFSITE.replace(/[^/]*$/, '') + 'backup.token'
  ok((statSync(f).mode & 0o777) === 0o600, (statSync(f).mode & 0o777).toString(8))
  ok(readFileSync(f, 'utf8').trim() === tok)
})
await t('GitHub job (token header) can read status', async () => { const r = await req('/api/kemet/backup/status', { hdr: { 'X-Kemet-Backup-Token': tok } }); ok(r.status === 200 && (await r.json()).ok) })
await t('GitHub job (token header) can download the same bytes', async () => {
  const r = await req('/api/kemet/backup/file', { hdr: { 'X-Kemet-Backup-Token': tok } }); const b = Buffer.from(await r.arrayBuffer())
  ok(r.status === 200 && b.equals(readFileSync(OFFSITE)), 'status ' + r.status)
})
await t('token with one wrong character is refused', async () => { const bad = tok.slice(0, -1) + (tok.at(-1) === 'a' ? 'b' : 'a'); const r = await req('/api/kemet/backup/file', { hdr: { 'X-Kemet-Backup-Token': bad } }); ok(r.status === 403) })
await t('rotate: old token stops working, new one works', async () => {
  const r = await req('/api/kemet/backup/token', { method: 'POST', token: A.token, body: { rotate: true } }); const nt = (await r.json()).token
  ok(nt && nt !== tok, 'not rotated')
  ok((await req('/api/kemet/backup/file', { hdr: { 'X-Kemet-Backup-Token': tok } })).status === 403, 'old still works')
  ok((await req('/api/kemet/backup/file', { hdr: { 'X-Kemet-Backup-Token': nt } })).status === 200, 'new fails')
})
for (const p of ['/kemet-backup.enc', '/offsite/kemet-backup.enc', '/backup.token', '/offsite/backup.token', '/api/files/backup.token', '/_/../offsite/kemet-backup.enc']) {
  await t(`no public link: ${p}`, async () => { const r = await req(p); const b = Buffer.from(await r.arrayBuffer()); ok(!b.equals(readFileSync(OFFSITE)) && !b.toString().includes(tok.slice(0, 10)), 'served! ' + r.status) })
}
await t('built-in PocketBase backups API is superuser-only', async () => { const r = await req('/api/backups', { token: A.token }); ok(r.status === 401 || r.status === 403, 'status ' + r.status) })
// ===== صفحة حالة السيرفر =====
await t('public /api/kemet/status shows only ok + voice (no infrastructure)', async () => {
  const r = await req('/api/kemet/status'); const j = await r.json()
  ok(r.status === 200 && j.ok === true && Object.keys(j).sort().join(',') === 'ok,voice', JSON.stringify(j))
})
await t('anonymous gets 403 on /api/kemet/status/full', async () => { ok((await req('/api/kemet/status/full')).status === 403) })
await t('member gets 403 on /api/kemet/status/full', async () => { ok((await req('/api/kemet/status/full', { token: M.token })).status === 403) })
await t('admin sees server details on /api/kemet/status/full', async () => {
  const r = await req('/api/kemet/status/full', { token: A.token }); const j = await r.json()
  ok(r.status === 200 && j.server && 'mem' in j.server && 'disk' in j.server && 'commit' in j, JSON.stringify(j).slice(0, 200))
})
await t('ops token can read /api/kemet/status/full (GitHub check)', async () => {
  const cur = readFileSync(OFFSITE.replace(/[^/]*$/, '') + 'backup.token', 'utf8').trim()
  const r = await req('/api/kemet/status/full', { hdr: { 'X-Kemet-Backup-Token': cur } }); ok(r.status === 200, 'status ' + r.status)
})
await t('PocketBase /api/health still public (monitoring)', async () => { ok((await req('/api/health')).status === 200) })
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
