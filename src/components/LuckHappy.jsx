// ⏰ إعلان «ساعة الحظ» للأعضاء (الحالة من السيرفر بس، والعداد محلي)
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import './luck-happy.css'

let cache = null, at = 0
export function useLuckHappy() {
  const [s, setS] = useState(cache || { on: false })
  const [, tick] = useState(0)
  useEffect(() => {
    if (import.meta.env.VITE_BACKEND !== 'pb') return
    let on = true
    const load = () => {
      if (cache && Date.now() - at < 60000) { setS(cache); return }
      pb.send('/api/kemet/luck/happy', { method: 'GET', requestKey: null })
        .then((r) => { cache = r || { on: false }; at = Date.now(); if (on) setS(cache) }).catch(() => {})
    }
    load()
    const t = setInterval(load, 120000)
    const c = setInterval(() => tick((x) => x + 1), 30000)
    return () => { on = false; clearInterval(t); clearInterval(c) }
  }, [])
  // لو الوقت خلص قبل التحديث الجاي، اخفيه
  return s.on && s.until > Date.now() ? s : { ...s, on: false }
}

const ar = (n) => Number(n).toLocaleString('ar-EG')
function leftText(ms) {
  const m = Math.max(1, Math.round((ms - Date.now()) / 60000))
  return m >= 60 ? `${ar(Math.floor(m / 60))} س ${ar(m % 60)} د` : `${ar(m)} دقيقة`
}

// شريط صغير (في الغرفة وفي مركز النشاط)
export function LuckHappyStrip({ onClick, compact }) {
  const h = useLuckHappy()
  if (!h.on) return null
  return (
    <button type="button" className={`lh-strip ${compact ? 'lh-compact' : ''}`} onClick={onClick} aria-label="ساعة الحظ شغالة">
      <span className="lh-ic" aria-hidden="true">⏰</span>
      <b>ساعة الحظ!</b>
      <span>المكاسب أعلى · فاضل {leftText(h.until)}</span>
    </button>
  )
}
