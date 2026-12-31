// 🌱 مهام العضو الجديد (أول ٧ أيام): قايمة صغيرة بتعرّفه على الشات
// ⚠️ من غير أي جوايز أو كوينز — لو الإدارة عايزة جوايز ليها لازم موافقة المالك الأول
import { Link } from 'react-router-dom'
import { pb } from '../../pb/client.js'
import { loadLocalPhotos } from '../../store.js'

const WEEK = 7 * 86400000
const key = (uid, k) => `kemet.nb.${k}:${uid}`
// بيتعلّموا من PresenceKeeper (دخل غرفة صوتية / بعت هدية)
export const markNewbie = (uid, k) => { try { if (uid) localStorage.setItem(key(uid, k), '1') } catch { /* مفيش تخزين */ } }
const done = (uid, k) => { try { return localStorage.getItem(key(uid, k)) === '1' } catch { return false } }

export default function NewbieTasks({ uid, profile }) {
  const created = new Date(String(pb.authStore.record?.created || '').replace(' ', 'T')).getTime()
  if (!uid || !profile || !created || Date.now() - created > WEEK) return null
  const avatar = profile.avatar || loadLocalPhotos(uid).avatar
  const tasks = [
    { k: 'photo', ok: !!avatar, t: '📸 حط صورة لبروفايلك', to: '/profile' },
    { k: 'bio', ok: !!String(profile.bio || '').trim(), t: '✍️ اكتب نبذة عنك', to: '/profile' },
    { k: 'room', ok: done(uid, 'room'), t: '🎙 ادخل غرفة صوتية', to: '/rooms' },
    { k: 'gift', ok: done(uid, 'gift'), t: '🎁 ابعت أول هدية لحد في غرفة', to: '/rooms' },
  ]
  const n = tasks.filter((x) => x.ok).length
  if (n === tasks.length) return null
  return (
    <section className="wa-card rw-card nb-tasks" aria-labelledby="nb-h">
      <h2 id="nb-h" className="rw-daily-h">🌱 أول خطواتك في كيمت <small>{n}/{tasks.length}</small></h2>
      <ul>
        {tasks.map((x) => (
          <li key={x.k} className={x.ok ? 'on' : ''}>
            {x.ok ? <span>✓ {x.t.slice(2)}</span> : <Link to={x.to}>{x.t} <i aria-hidden="true">‹</i></Link>}
          </li>
        ))}
      </ul>
    </section>
  )
}
