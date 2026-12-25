// 🗿 KEMET EMOJI STUDIO PRO — اختبار السيرفر على PocketBase محلي بس (مع LiveKit وهمي لشات الغرفة الصوتية)
//   PB_URL=http://127.0.0.1:8098 SU_EMAIL=... SU_PASS=... ADMIN_ID=<uid المالك> [LK_FAKE_PORT=7999] node server/test/emojipro.test.mjs
// الملفات اللي بيرفعها متولّدة هنا (صوت نغمة + فيديو دايرة على خلفية خضرا بـ ffmpeg) — مفيش أي ملف من برّه
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const PB = process.env.PB_URL || 'http://127.0.0.1:8098'
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(PB)) { console.log('local PocketBase only'); process.exit(1) }
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m)) }
async function api(p, { method = 'GET', token, body, form } = {}) {
  const r = await fetch(PB + p, { method, headers: { ...(form ? {} : { 'content-type': 'application/json' }), ...(token ? { Authorization: token } : {}) }, body: form || (body ? JSON.stringify(body) : undefined) })
  let j = null; try { j = await r.json() } catch {}
  return { status: r.status, j }
}
const sent = []
const LKP = Number(process.env.LK_FAKE_PORT || 0)
let lkServer
if (LKP) {
  lkServer = http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => { b += c }); req.on('end', () => {
      const m = req.url.split('/').pop(), j = JSON.parse(b || '{}')
      if (m === 'SendData') sent.push({ room: j.room, data: JSON.parse(Buffer.from(j.data, 'base64').toString('utf8')) })
      res.setHeader('content-type', 'application/json'); res.end(m === 'ListParticipants' ? '{"participants":[]}' : '{}')
    })
  }).listen(LKP, '127.0.0.1')
}
// ملفات الاختبار
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'emopro-'))
const WEBP = fs.readFileSync(new URL('../../public/stickers/100.webp', import.meta.url))
function wav(sec = 1) {
  const sr = 8000, n = sr * sec, b = Buffer.alloc(44 + n * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / sr * 2 * Math.PI * 880) * 9000 * (1 - i / n)), 44 + i * 2)
  return b
}
let MP4 = null
try {
  const f = path.join(dir, 'v.mp4')
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=0x00ff00:s=240x240:d=2', '-vf', "geq=r='if(lt(hypot(X-120-40*sin(T*3),Y-120),50),230,0)':g='if(lt(hypot(X-120-40*sin(T*3),Y-120),50),180,255)':b='if(lt(hypot(X-120-40*sin(T*3),Y-120),50),40,0)'", '-pix_fmt', 'yuv420p', '-movflags', '+faststart', f])
  MP4 = fs.readFileSync(f)
} catch (e) { console.log('(ffmpeg مش موجود — اختبار الفيديو هيتخطّى)') }
const blob = (buf, type) => new Blob([buf], { type })

const su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.SU_EMAIL, password: process.env.SU_PASS } })).j.token
const tag = Date.now().toString(36)
async function login(id, name) {
  const a = (await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })).j
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: su, body: { name, gender: 'male', guest: false } })
  return { id, token: a.token }
}
const A = await login(process.env.ADMIN_ID, 'المالك')
const U1 = await login(('epa' + tag + '000000000000').slice(0, 15), 'عضو ' + tag.slice(-3))
const E = (p, o = {}) => api('/api/kemet/emoji' + p, { token: A.token, method: o.body || o.form ? 'POST' : 'GET', ...o })
const pubList = async (tok) => (await api('/api/collections/emojis/records?perPage=500&sort=sid', { token: tok })).j.items
let up = [], snd, vid

await t('permissions: member gets 403 on every studio route, stats collection closed', async () => {
  for (const [p, b] of [['/all'], ['/stats'], ['/update', { sid: 100, name: 'x' }], ['/order', { sids: [100] }], ['/trash', { sids: [100] }], ['/purge', { sids: [1000] }], ['/cfg', { soundCd: 3 }]]) {
    const r = await api('/api/kemet/emoji' + p, { method: b ? 'POST' : 'GET', token: U1.token, body: b }); ok(r.status === 403, p + ' ' + r.status)
  }
  const s = await api('/api/collections/emoji_stats/records', { token: U1.token }); ok(s.status === 403 || (s.status === 200 && !s.j.items.length), 'stats ' + s.status)
  const w = await api('/api/collections/emojis/records', { method: 'POST', token: U1.token, body: { sid: 5000, status: 'published' } }); ok(w.status >= 400, 'create ' + w.status)
})
await t('migration: existing emojis untouched (kind empty/static), config seeded', async () => {
  const r = await E('/all'); ok(r.status === 200 && Array.isArray(r.j.rows), r.j)
  ok(r.j.rows.every((x) => x.kind === 'static' && x.status !== 'trash'), 'kinds')
  ok(r.j.cfg.soundCd === 5 && Array.isArray(r.j.cfg.packs), r.j.cfg)
})
await t('upload static images into a pack → drafts hidden from members', async () => {
  const fd = new FormData(); fd.append('files', blob(WEBP, 'image/webp'), 'a.webp'); fd.append('files', blob(WEBP, 'image/webp'), 'b.webp'); fd.append('files', blob(WEBP, 'image/webp'), 'c.webp')
  fd.append('cats', JSON.stringify(['happy'])); fd.append('pk', 'tst' + tag.slice(-4))
  const r = await E('/upload', { form: fd }); ok(r.status === 200 && r.j.sids.length === 3, r.j); up = r.j.sids
  const l = await pubList(U1.token); ok(!l.some((x) => up.includes(x.sid)), 'drafts leaked')
})
await t('names, English name, shortcode, keywords (Arabic/English/Franco) saved and cleaned', async () => {
  const r = await E('/update', { body: { sid: up[0], name: 'فرعون بيحب', nameEn: 'Pharaoh love', short: ':فرعون بيحب:', kw: 'بحبك, love ,ba7ebak، LOVE' } }); ok(r.status === 200, r.j)
  const x = (await E('/all')).j.rows.find((y) => y.sid === up[0])
  ok(x.name === 'فرعون بيحب' && x.nameEn === 'Pharaoh love' && x.short === 'فرعون_بيحب' && x.kw.join('|') === 'بحبك|love|ba7ebak|love', x)
})
await t('bulk: publish several at once, move to another pack, add a category', async () => {
  ok((await E('/update', { body: { sids: up, status: 'published' } })).j.n === 3, 'publish')
  ok((await E('/update', { body: { sids: up.slice(1), pk: 'p200', addCats: ['love'] } })).status === 200, 'move')
  const rows = (await E('/all')).j.rows.filter((y) => up.includes(y.sid))
  ok(rows.every((y) => y.status === 'published') && rows.filter((y) => y.pk === 'p200').length === 2 && rows[1].cats.join() === 'happy,love', rows)
  const l = await pubList(U1.token); ok(up.every((s) => l.some((x) => x.sid === s)), 'members see published')
  ok((await E('/update', { body: { sids: [up[0]], pk: 'BAD PACK' } })).status === 400, 'bad pack rejected')
})
await t('reorder inside a pack (drag) saves ord', async () => {
  ok((await E('/order', { body: { sids: [up[2], up[1], 100] } })).status === 200, 'order')
  const rows = (await E('/all')).j.rows
  ok(rows.find((y) => y.sid === up[2]).ord === 1 && rows.find((y) => y.sid === up[1]).ord === 2 && rows.find((y) => y.sid === 100).ord === 3, 'ord')
})
await t('member sends a published sticker in DM → counted in stats (number only)', async () => {
  const chat = [A.id, U1.id].sort().join('_')
  await api(`/api/collections/settings/records/${A.id}`, { method: 'PATCH', token: A.token, body: { dmWho: 'all' } })
  const before = (await E('/stats')).j.stats[up[0]]?.[0] || 0
  const r = await api('/api/collections/dms/records', { method: 'POST', token: U1.token, body: { chat, kind: 'sticker', sticker: up[0] } })
  ok(r.status === 200, r.j)
  const s = await E('/stats'); ok(s.j.stats[up[0]][0] === before + 1 && s.j.stats[up[0]][1] >= 1 && s.j.stats[up[0]][3] === s.j.today, s.j.stats[up[0]])
})
await t('delete ONE → trash: gone for members, sending it fails, restore brings it back', async () => {
  ok((await E('/trash', { body: { sids: [up[0]] } })).j.n === 1, 'trash')
  ok(!(await pubList(U1.token)).some((x) => x.sid === up[0]), 'still visible')
  const chat = [A.id, U1.id].sort().join('_')
  const r = await api('/api/collections/dms/records', { method: 'POST', token: U1.token, body: { chat, kind: 'sticker', sticker: up[0] } }); ok(r.status === 400, 'sent trashed ' + r.status)
  ok((await E('/trash', { body: { sids: [up[0]], restore: true } })).status === 200, 'restore')
  ok((await E('/all')).j.rows.find((y) => y.sid === up[0]).status === 'draft', 'restored as draft')
})
await t('delete MANY (incl. a built-in) → built-in hidden from members via its record, cannot be purged', async () => {
  ok((await E('/trash', { body: { sids: [...up, 101] } })).j.n === 4, 'trash many')
  const l = await pubList(U1.token); const b = l.find((x) => x.sid === 101); ok(b && b.status === 'trash', 'builtin record visible as trash to members (so it disappears)')
  const p = await E('/purge', { body: { sids: [101] } }); ok(p.status === 400, 'builtin purge ' + p.status)
  ok((await E('/trash', { body: { sids: [101], restore: true } })).status === 200, 'restore builtin')
  ok((await E('/all')).j.rows.find((y) => y.sid === 101).status === 'published', 'builtin back')
})
await t('permanent delete: only from trash, record + files gone', async () => {
  const r = await E('/purge', { body: { sids: up } }); ok(r.status === 200 && r.j.n === 3, r.j)
  ok(!(await E('/all')).j.rows.some((y) => up.includes(y.sid)), 'still there')
  ok((await E('/purge', { body: { sids: up } })).status === 400, 'second purge')
})
await t('sound emoji: needs audio, length limit enforced, saved with gain', async () => {
  const bad = new FormData(); bad.append('kind', 'sound'); bad.append('file', blob(WEBP, 'image/webp'), 'p.webp')
  ok((await E('/media', { form: bad })).status === 400, 'no audio')
  const long = new FormData(); long.append('kind', 'sound'); long.append('file', blob(WEBP, 'image/webp'), 'p.webp'); long.append('audio', blob(wav(1), 'audio/wav'), 's.wav'); long.append('dur', '7')
  ok((await E('/media', { form: long })).status === 400, 'too long')
  const fd = new FormData(); fd.append('kind', 'sound'); fd.append('file', blob(WEBP, 'image/webp'), 'p.webp'); fd.append('audio', blob(wav(1), 'audio/wav'), 's.wav'); fd.append('dur', '1')
  fd.append('anim', JSON.stringify({ gain: 0.8 })); fd.append('name', 'نغمة'); fd.append('pk', 'snd' + tag.slice(-4))
  const r = await E('/media', { form: fd }); ok(r.status === 200 && r.j.sid >= 1000, r.j); snd = r.j.sid
  const x = (await E('/all')).j.rows.find((y) => y.sid === snd); ok(x.kind === 'sound' && x.audio && x.file && x.anim.gain === 0.8 && x.dur === 1, x)
  await E('/update', { body: { sid: snd, status: 'published' } })
})
await t('video sticker (green-screen mp4) uploads with poster', async () => {
  if (!MP4) return
  const fd = new FormData(); fd.append('kind', 'video'); fd.append('file', blob(WEBP, 'image/webp'), 'p.webp'); fd.append('media', blob(MP4, 'video/mp4'), 'v.mp4'); fd.append('dur', '2'); fd.append('anim', JSON.stringify({ chroma: true, gain: 1 }))
  const r = await E('/media', { form: fd }); ok(r.status === 200, r.j); vid = r.j.sid
  const x = (await E('/all')).j.rows.find((y) => y.sid === vid); ok(x.kind === 'video' && x.media.endsWith('.mp4'), x)
  ok((await E('/media', { form: (() => { const f = new FormData(); f.append('kind', 'video'); f.append('sid', '100'); f.append('media', blob(MP4, 'video/mp4'), 'v.mp4'); return f })() })).status === 400, 'builtin cannot become video')
})
await t('packs config: names, order, hide; bad names rejected; cooldown range', async () => {
  const packs = [{ k: 'p100', name: 'فراعنة 3D', nameEn: 'Pharaohs 3D', icon: 100 }, { k: 'snd' + tag.slice(-4), name: 'أصوات', emo: '🔊' }, { k: 'p300', name: 'حكايات', off: true }]
  const r = await E('/cfg', { body: { packs, soundCd: 2 } }); ok(r.status === 200 && r.j.cfg.packs.length === 3 && r.j.cfg.soundCd === 2 && r.j.cfg.packs[2].off === true, r.j)
  ok((await E('/cfg', { body: { packs: [{ k: 'x1', name: '' }] } })).status === 400, 'empty name')
  ok((await E('/cfg', { body: { soundCd: 999 } })).status === 400, 'cooldown')
  const c = await api('/api/collections/config/records/emojipro', { token: U1.token }); ok(c.status === 200 && c.j.data.packs.length === 3, 'members can read packs')
})
await t('voice room: sound emoji cooldown, room owner can turn sound emojis off, trashed sticker refused', async () => {
  if (!LKP) return
  const vr = (await api('/api/collections/voice/records?perPage=1', { token: su })).j.items[0]; ok(vr, 'need a voice room')
  const rid = vr.id, look0 = vr.roomLook || {}
  const j = await api('/api/kemet/voice/join', { method: 'POST', token: U1.token, body: { room: rid } })
  ok(j.status === 200, 'join ' + JSON.stringify(j.j))
  const say = (s) => api('/api/kemet/voice/say', { method: 'POST', token: U1.token, body: { room: rid, s } })
  const a = await say(snd); ok(a.status === 200, a.j)
  ok(sent.some((m) => m.room === rid && m.data.s === snd), 'broadcast')
  const b = await say(snd); ok(b.status === 400 && /استنى/.test(b.j.message), b.j)
  ok((await say(102)).status === 200, 'normal sticker not limited')
  await new Promise((r) => setTimeout(r, 2100))
  const look = await api('/api/collections/voice/records/' + rid, { method: 'PATCH', token: su, body: { roomLook: { ...look0, esnd: 'off' } } }); ok(look.status === 200, 'look')
  const c = await say(snd); ok(c.status === 400 && /مقفولة/.test(c.j.message), c.j)
  await api('/api/collections/voice/records/' + rid, { method: 'PATCH', token: su, body: { roomLook: look0 } })
  await E('/trash', { body: { sids: [103] } })
  ok((await say(103)).status === 400, 'trashed builtin refused in voice')
  await E('/trash', { body: { sids: [103], restore: true } })
  ok((await say(99999)).status === 400, 'unknown sticker refused')
})
// تنضيف
await t('cleanup: test emojis purged, packs reset', async () => {
  const mine = [snd, vid].filter(Boolean)
  await E('/trash', { body: { sids: mine } }); const r = await E('/purge', { body: { sids: mine } }); ok(r.status === 200, r.j)
  await E('/cfg', { body: { packs: [], soundCd: 5 } })
})
fs.rmSync(dir, { recursive: true, force: true })
lkServer?.close()
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
