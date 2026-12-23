// 🎞 إطارات VIP من فيديو — اختبار السيرفر على PocketBase محلي بس
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> node server/test/vipframes.test.mjs
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
import fs from 'node:fs'
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m)) }
async function api(p, { method = 'GET', token, body, form } = {}) {
  const r = await fetch(PB + p, { method, headers: { ...(form ? {} : { 'content-type': 'application/json' }), ...(token ? { Authorization: token } : {}) }, body: form || (body ? JSON.stringify(body) : undefined) })
  let j = null; try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const WEBP = fs.readFileSync(new URL('../../public/stickers/100.webp', import.meta.url))
const file = (n) => new Blob([WEBP], { type: 'image/webp' })
const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male', guest: false } })
  return { id, token: a.token }
}
const A = await login(process.env.ADMIN_ID, 'المالك')
const U1 = await login(('vfa' + tag + '000000000000').slice(0, 15), 'عضو ' + tag.slice(-3))
const V = (p, o = {}) => api('/api/kemet/vipart/' + p, { token: A.token, method: o.body || o.form ? 'POST' : 'GET', ...o })
const made = []
const up = (cfg, extra = {}) => {
  const f = new FormData()
  f.append('art', file(), 'art.webp'); f.append('poster', file(), 'poster.webp')
  if (extra.lite !== false) f.append('lite', file(), 'lite.webp')
  f.append('piece', 'frame'); f.append('level', String(extra.level ?? 0)); f.append('name', 'اختبار ' + tag); f.append('cfg', JSON.stringify(cfg))
  return V('upload', { form: f })
}

await t('upload: animated frame keeps lite file + safe settings', async () => {
  const r = await up({ kind: 'sprite', cols: 8, rows: 2, n: 16, fps: 10, fw: 200, fh: 210, mode: 'anim', loop: 'fade', fx: { shine: 'gold', parts: 'hearts', pulse: true }, lite: { cols: 8, rows: 1, n: 8, fps: 5, fw: 120, fh: 126 } })
  ok(r.status === 200, r); made.push(r.j.id)
  ok(r.j.lite && r.j.poster && r.j.art, 'files')
  ok(r.j.cfg.mode === 'anim' && r.j.cfg.loop === 'fade', r.j.cfg)
  ok(r.j.cfg.fx.shine === 'gold' && r.j.cfg.fx.parts === 'hearts' && r.j.cfg.fx.pulse === true, r.j.cfg.fx)
  ok(r.j.cfg.lite.n === 8 && r.j.cfg.lite.fw === 120, r.j.cfg.lite)
})
await t('cfg: bad values are cleaned (unknown fx, bad loop, huge numbers)', async () => {
  const r = await up({ kind: 'evil', mode: 'x', loop: 'boom', fx: { shine: 'url(javascript:1)', parts: '<b>', pulse: 'yes' }, lite: { cols: 999, fps: -5, fw: 99999 }, extra: 'drop me' }, { lite: false })
  ok(r.status === 200, r); made.push(r.j.id)
  const c = r.j.cfg
  ok(c.kind === 'img' && c.mode === 'anim' && c.loop === 'cut', c)
  ok(c.fx.shine === '' && c.fx.parts === '' && c.fx.pulse === false, c.fx)
  ok(c.lite.cols === 16 && c.lite.fps === 1 && c.lite.fw === 1024, c.lite)
  ok(!('extra' in c), 'unknown key dropped')
})
await t('update: new art without lite clears the old lite version', async () => {
  const f = new FormData(); f.append('id', made[0]); f.append('art', file(), 'art2.webp')
  const r = await V('update', { form: f })
  ok(r.status === 200, r)
  ok(!r.j.lite && !r.j.cfg.lite, r.j)
})
await t('update: settings-only change keeps files', async () => {
  const r = await V('update', { body: { id: made[1], cfg: { kind: 'img', mode: 'still', fx: { shine: 'silver' } } } })
  ok(r.status === 200 && r.j.art && r.j.cfg.mode === 'still' && r.j.cfg.fx.shine === 'silver', r.j)
})
await t('published still frame is visible to members with lite field', async () => {
  await V('update', { body: { id: made[1], status: 'published' } })
  const r = await api(`/api/collections/vip_art/records/${made[1]}`, { token: U1.token })
  ok(r.status === 200 && r.j.cfg.mode === 'still', r)
})
await t('members cannot upload frames', async () => {
  const f = new FormData(); f.append('art', file(), 'a.webp'); f.append('piece', 'frame'); f.append('level', '0')
  const r = await api('/api/kemet/vipart/upload', { method: 'POST', token: U1.token, form: f })
  ok(r.status === 403, r.status)
})
for (const id of made) await V('delete', { body: { id } })
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
