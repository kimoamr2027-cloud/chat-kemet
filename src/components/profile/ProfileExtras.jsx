// مسابقة كيمت والصور بتظهر تحت البروفايل لو فيها بيانات.
import { usePhotos } from '../../media.js'
import { useQuizTitles, nextTitle } from '../../titles.js'
import { ar } from '../../utils.js'

export function ProfileExtras({ uid, mine, onPhoto }) {
  const photos = usePhotos(uid) || []
  const { t: quiz } = useQuizTitles()
  const pts = quiz[uid] || 0
  const next = nextTitle(pts)
  if (!pts && !photos.length) return null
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
