// بيانات اختبار محلية فقط (127.0.0.1:8098) لحالات البروفايل
const fs = require('fs'); const { execSync } = require('child_process')
const SP = process.env.SP || __dirname, PB = 'http://127.0.0.1:8098', DB = SP + '/pb/pb_data/data.db'
const api = async (p, o = {}) => { const r = await fetch(PB + p, { method: o.method || 'GET', headers: { 'content-type': 'application/json', ...(o.token ? { Authorization: o.token } : {}) }, body: o.body ? JSON.stringify(o.body) : undefined }); const j = await r.json().catch(() => null); if (!r.ok) console.log('  api', p, r.status, j?.message || ''); return j }
async function mkUser(prefix, name, gender, extra = {}) {
  const id = prefix + Math.random().toString(36).slice(2, 10)
  const t = await api('/api/kemet/auth', { method: 'POST', body: { idToken: 'member:' + id } })
  await api(`/api/collections/users/records/${id}`, { method: 'PATCH', token: t.token, body: { name, gender, age: 25, ...extra } })
  return { id, token: t.token, name }
}
;(async () => {
  const av1 = fs.readFileSync(SP + '/av.txt', 'utf8').trim(), av2 = fs.readFileSync(SP + '/av2.txt', 'utf8').trim()
  const A = await mkUser('pa', 'كيمو الفرعون', 'male', { avatar: av1, bio: 'ملك الشات وسيد الحفلات 👑' })
  const B = await mkUser('pb', 'نفرتاري', 'female', { avatar: av2, bio: 'جمال النيل' })
  const C = await mkUser('pc', 'عضو عادي', 'male', {})
  // ارتباط حقيقي عبر الـ API: رصيد لـ A محلي ثم طلب + موافقة
  execSync(`sqlite3 ${DB} "update wallets set coins=50000 where id='${A.id}'"`)
  const w = execSync(`sqlite3 ${DB} "select count(*) from wallets where id='${A.id}'"`).toString().trim()
  if (w === '0') execSync(`sqlite3 ${DB} "insert into wallets(id,coins,day,streak,updated,gday,gsum,vday,vmin,lucky) values('${A.id}',50000,0,0,'2026-12-09 00:00:00.000Z',0,0,0,0,0)"`)
  const pr = await api('/api/kemet/ring/propose', { method: 'POST', token: A.token, body: { to: B.id, ring: 3, rel: 'couple' } })
  await api('/api/kemet/ring/answer', { method: 'POST', token: B.token, body: { id: pr?.id, ok: true } })
  // VIP 6 لـ A محليًا (نفس شكل السجل اللي /vip/grant بيكتبه)
  const until = Date.now() + 30 * 864e5
  execSync(`sqlite3 ${DB} "insert or replace into vips(id,level,name,until,updated,warned,ended) values('${A.id}',6,'${A.name}',${until},'2026-12-09 00:00:00.000Z',0,0)"`)
  await api('/api/kemet/follows', { method: 'POST', token: B.token, body: { to: A.id } }).catch(() => {})
  fs.writeFileSync(SP + '/upusers.json', JSON.stringify({ A, B, C }, null, 1))
  console.log(A.id, B.id, C.id, 'proposal', pr?.id)
})()
