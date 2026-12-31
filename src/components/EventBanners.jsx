// 🎉 بانرات الأحداث المتحركة فوق الغرف (بيلف لوحده + عدّاد + فكّرني)
import './events.css'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBannerImage, useBanners } from '../party.js'
import { isGuest, useAuth } from '../auth.jsx'
import { bannerItems, countdown, setReminder, useNow, useReminders } from '../events.js'

export function Countdown({ ms, label }) {
  return (
    <span className="evb-cd"><em>{label}</em>{countdown(ms).map(([n, u]) => <i key={u}>{n} {u}</i>)}</span>
  )
}

export function RemindBtn({ b, showToast, className = 'evb-btn' }) {
  const mine = useReminders()
  const [busy, setBusy] = useState(false)
  const on = mine.has(b.id)
  const toggle = (e) => {
    e.stopPropagation()
    if (busy) return
    setBusy(true)
    setReminder(b.id, !on)
      .then(() => showToast?.(on ? 'اتلغى التفكير' : '✅ هنفكّرك قبل الحدث بـ10 دقايق'))
      .catch((err) => showToast?.(err?.response?.message || 'حصلت مشكلة'))
      .finally(() => setBusy(false))
  }
  return <button type="button" className={`${className}${on ? ' on' : ''}`} disabled={busy} onClick={toggle}>{on ? '✔ هنفكّرك' : '🔔 فكّرني'}</button>
}

function Banner({ b, now, showToast, guest }) {
  const navigate = useNavigate()
  const go = (to) => (e) => { e?.stopPropagation(); if (to) navigate(to) }
  const body = b.st === 'hot' || b.st === 'crown' ? b.link : '/arena?view=events' + (b.id && b.at ? '&event=' + encodeURIComponent(b.id) : '')
  let sub = b.sub
  let action = null
  if (b.st === 'upcoming') action = guest ? null : <RemindBtn b={b} showToast={showToast} />
  else if (b.st === 'live' && b.link) action = <button type="button" className="evb-btn" onClick={go(b.link)}>ادخل الغرفة ›</button>
  else if (b.st === 'hot') action = <button type="button" className="evb-btn" onClick={go(b.link)}>ادخل ›</button>
  else if (b.st === 'crown') action = <button type="button" className="evb-btn ghost" onClick={go('/arena?view=rank')}>لوحة الشرف ›</button>
  else if (b.st === 'done') { sub = `🏆 الفايز: ${b.winner} — مبروك 🎉`; action = <button type="button" className="evb-btn ghost" onClick={go('/arena?view=events')}>الأحداث ›</button> }
  else if (b.st === 'plain' && b.link) action = <span className="evb-go">›</span>
  const title = b.title
  const img = useBannerImage(b)
  const bare = img && b.st !== 'done' && (b.imgOnly || !(title || sub)) // الصورة عليها الكلام أو مفيش كلام: مانكتبش فوقها
  return (
    <div role="link" tabIndex={0} aria-label={bare ? title || 'بانر' : undefined} className={`evb bnr-${b.color || 'gold'} evs-${b.st}${img ? ' has-img' : ''}${bare ? ' img-only' : ''}`} onClick={go(b.st === 'plain' ? b.link : body)} onKeyDown={(e) => e.key === 'Enter' && go(b.st === 'plain' ? b.link : body)()}>
      {img && <img className="evb-img" src={img} alt="" draggable="false" />}
      {b.st === 'live' && <span className="evb-live">● LIVE</span>}
      {(b.st === 'hot' || b.st === 'crown') && <span className="evb-auto">تلقائي</span>}
      {!img && <span className="evb-e">{b.st === 'done' ? '🏆' : (b.e || '🎉')}</span>}
      <span className="evb-t">
        {!bare && title && <b>{title}</b>}
        {!bare && sub && <small>{sub}</small>}
        {b.st === 'upcoming' && <Countdown ms={b.at - now} label="يبدأ بعد" />}
        {b.st === 'crown' && <Countdown ms={b.at - now} label="باقي" />}
      </span>
      {action}
    </div>
  )
}

export default function EventBanners({ parties, showToast, admin }) {
  const { list } = useBanners(false)
  const navigate = useNavigate()
  const now = useNow(15000)
  const { user, profile } = useAuth()
  const guest = isGuest(user, profile)
  const items = bannerItems(list, parties, now)
  const [i, setI] = useState(0)
  const timer = useRef(null)
  const touch = useRef(0)
  const n = items.length
  useEffect(() => {
    if (n < 2) return
    timer.current = setInterval(() => setI((x) => (x + 1) % n), 4500)
    return () => clearInterval(timer.current)
  }, [n])
  if (!n) {
    // مفيش أحداث: الأعضاء مش شايفين حاجة، والأدمن شايف مكانه علشان يعمل حدث
    if (!admin || list === null) return null
    return (
      <div className="evb-wrap evb-empty">
        <div role="link" tabIndex={0} className="evb" onClick={() => navigate('/admin?tab=banners')} onKeyDown={(e) => e.key === 'Enter' && navigate('/admin?tab=banners')}>
          <span className="evb-e">📅</span>
          <span className="evb-t"><b>مفيش أحداث دلوقتي</b><small>مخفي عن الأعضاء لحد ما تعمل حدث</small></span>
          <button type="button" className="evb-btn">＋ حدث جديد</button>
        </div>
      </div>
    )
  }
  const k = i % n
  const go = (d) => { clearInterval(timer.current); setI((x) => (x + d + n) % n) }
  return (
    <div className={`evb-wrap${n > 1 ? '' : ' evb-one'}`} onTouchStart={(e) => { touch.current = e.touches[0].clientX }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 40) go(d > 0 ? 1 : -1) }}>
      <div className="evb-track" style={{ transform: `translateX(${k * 100}%)` }}>
        {items.map((b) => <div key={b.id} className="evb-slide"><Banner b={b} now={now} showToast={showToast} guest={guest} /></div>)}
      </div>
      {n > 1 && <span className="evb-dots">{items.map((b, j) => <i key={b.id} className={j === k ? 'on' : ''} onClick={() => go(j - k)} />)}</span>}
    </div>
  )
}
