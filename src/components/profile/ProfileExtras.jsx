// ✨ حاجات كانت في تاب «نبذة» في البروفايل القديم (مسابقة كيمت، الإشراف، الصور) — مانشيلش وظيفة موجودة
// بتظهر تحت بس لو فيها بيانات فعلًا (من غير كروت فاضية)
import { Link } from 'react-router-dom'
import { useRooms } from '../../rooms.js'
import { useAuth } from '../../auth.jsx'
import { usePhotos } from '../../media.js'
import { useQuizTitles, nextTitle } from '../../titles.js'
import { ar } from '../../utils.js'

export function ProfileExtras({ uid, mine, onPhoto }) {
  const { roles } = useAuth()
  const { rooms } = useRooms()
  const photos = usePhotos(uid) || []
  const { t: quiz } = useQuizTitles()
  const pts = quiz[uid] || 0
  const next = nextTitle(pts)
  const modRooms = (rooms || []).filter((r) => (roles.mods?.[r.id] || []).includes(uid))
  if (!pts && !modRooms.length && !photos.length) return null
  return (
    <div className="up-extras">
      {pts > 0 && (
        <div className="pv3-card">
          <h4>❓ مسابقة كيمت <small>{ar(pts)} نقطة</small></h4>
          {next ? (
            <>
              <div className="title-bar"><i style={{ width: `${Math.round((pts / next.min) * 100)}%` }} /></div>
              <small className="pv3-sub">اللقب الجاي: {next.icon} {next.name} — {mine ? 'فاضلّك' : 'فاضله'} {ar(next.min - pts)} نقطة</small>
            </>
          ) : <small className="pv3-sub">☥ وصل لأعلى لقب في المسابقة</small>}
        </div>
      )}
      {modRooms.length > 0 && <div className="pv3-card"><h4>🛡 الإشراف</h4><div className="pv3-pills">{modRooms.map((r) => <Link key={r.id} to={`/rooms/${r.id}`}>🛡 {r.name}</Link>)}</div></div>}
      {photos.length > 0 && (
        <div className="pv3-card">
          <h4>📷 الصور <small>{ar(photos.length)}</small></h4>
          <div className="photo-grid">
            {photos.map((ph) => <button key={ph.id} type="button" className="photo photo-btn" onClick={() => onPhoto(ph.src)}><img src={ph.src} alt="صورة" /></button>)}
          </div>
        </div>
      )}
    </div>
  )
}
