// 📅 صفحة الأحداث: شغال دلوقتي + الجاية + خلصت
import '../components/events.css'
import { useNavigate } from 'react-router-dom'
import { Back } from '../components/Icons.jsx'
import { useToast } from '../components/ui.jsx'
import { RemindBtn } from '../components/EventBanners.jsx'
import { useBanners } from '../party.js'
import { isGuest, useAuth } from '../auth.jsx'
import { evState, useNow, whenText } from '../events.js'

function Row({ b, st, showToast, guest }) {
  const navigate = useNavigate()
  const open = () => b.link && navigate(b.link)
  let when = ''
  if (st === 'live') when = `لحد ${whenText(b.end)}`
  else if (st === 'upcoming') when = whenText(b.at)
  else if (st === 'done') when = whenText(b.end)
  else if (st === 'crown') when = whenText(b.at)
  return (
    <div className={`ev-row ${st}`} role="link" tabIndex={0} onClick={open} onKeyDown={(e) => e.key === 'Enter' && open()}>
      <span className={`evb-e bnr-${b.color || 'gold'}`}>{st === 'done' && b.winner ? '🏆' : (b.e || '🎉')}</span>
      <span className="evb-t">
        <b>{b.title || 'حدث كيمت'}</b>
        {st === 'done' && b.winner ? <small>الفايز: {b.winner} 🎉</small> : b.sub && <small>{b.sub}</small>}
        {when && <span className="ev-when">{when}</span>}
      </span>
      {st === 'live' && b.link && <button type="button" className="ev-bell on" onClick={(e) => { e.stopPropagation(); open() }}>ادخل ›</button>}
      {st === 'upcoming' && !guest && <RemindBtn b={b} showToast={showToast} className="ev-bell" />}
    </div>
  )
}

export default function Events() {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const guest = isGuest(user, profile)
  const [toast, showToast] = useToast()
  const { list } = useBanners(false)
  const now = useNow(30000)
  const evs = (list || []).filter((b) => b.at && !b.crown)
  const live = evs.filter((b) => evState(b, now) === 'live')
  const next = evs.filter((b) => evState(b, now) === 'upcoming').sort((a, b) => a.at - b.at)
  const done = evs.filter((b) => evState(b, now) === 'done').sort((a, b) => b.end - a.end)
  const crown = (list || []).find((b) => b.crown)
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/rooms'))
  return (
    <main className="screen">
      <header className="head head-col">
        <div className="head-row">
          <button type="button" aria-label="رجوع" className="icon-btn" onClick={back}><Back /></button>
          <h1 className="h-mid">📅 الأحداث</h1>
        </div>
      </header>
      <div className="kemet-bg list">
        {list === null && <p className="empty">بيحمّل...</p>}
        {live.length > 0 && <><h3 className="ev-sect">🔴 شغال دلوقتي</h3>{live.map((b) => <Row key={b.id} b={b} st="live" showToast={showToast} guest={guest} />)}</>}
        {(next.length > 0 || crown) && <h3 className="ev-sect">⏳ الجاية</h3>}
        {next.map((b) => <Row key={b.id} b={b} st="upcoming" showToast={showToast} guest={guest} />)}
        {crown && <Row b={crown} st="crown" showToast={showToast} guest />}
        {done.length > 0 && <><h3 className="ev-sect">✅ خلصت</h3>{done.map((b) => <Row key={b.id} b={b} st="done" showToast={showToast} guest={guest} />)}</>}
        {list !== null && !live.length && !next.length && !done.length && !crown && <p className="empty">مفيش أحداث دلوقتي. تابع البانرات فوق الغرف 🎉</p>}
      </div>
      {toast}
    </main>
  )
}
