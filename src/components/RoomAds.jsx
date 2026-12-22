// 📢 إعلانات وسط الغرف (بعد أول ٤ غرف): بتتقلب بسحب الإيد، ولوحدها لو الأدمن حدد ثواني
import './events.css'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBannerImage } from '../party.js'
import { useNow } from '../events.js'

function Ad({ b }) {
  const navigate = useNavigate()
  const img = useBannerImage(b)
  const pic = img ? <img src={img} alt="إعلان" draggable="false" /> : null
  return b.link
    ? <button type="button" className="rad-slide" aria-label="افتح الإعلان" onClick={() => navigate(b.link)}>{pic}</button>
    : <div className="rad-slide">{pic}</div>
}

export default function RoomAds({ list }) {
  const now = useNow(30000)
  const ads = (list || []).filter((b) => b.place === 'rooms' && (!b.until || b.until > now))
  const n = ads.length
  const [i, setI] = useState(0)
  const [held, setHeld] = useState(false)
  const track = useRef(null)
  const k = Math.min(i, n - 1)
  const secs = ads[k]?.secs || 0
  // الصفحة يمين لشمال: السكرول بالسالب
  const go = (to, smooth = true) => {
    const el = track.current
    if (el) el.scrollTo({ left: -to * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' })
  }
  const onScroll = () => {
    const el = track.current
    if (el?.clientWidth) setI(Math.round(Math.abs(el.scrollLeft) / el.clientWidth))
  }
  useEffect(() => {
    if (n < 2 || !secs || held || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = setTimeout(() => go((k + 1) % n), secs * 1000)
    return () => clearTimeout(t)
  }, [k, n, secs, held])
  if (!n) return null
  return (
    <section className="rad" aria-label="إعلانات">
      <div className="rad-track" ref={track} onScroll={onScroll} onTouchStart={() => setHeld(true)} onTouchEnd={() => setHeld(false)} onTouchCancel={() => setHeld(false)}>
        {ads.map((b) => <Ad key={b.id} b={b} />)}
      </div>
      {n > 1 && <span className="rad-dots">{ads.map((b, j) => <button type="button" key={b.id} aria-label={`إعلان ${j + 1}`} className={j === k ? 'on' : ''} onClick={() => go(j)} />)}</span>}
    </section>
  )
}
