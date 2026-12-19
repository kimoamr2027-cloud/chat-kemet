// 🎁 العضو الجديد: لو وصله صندوق ترحيب بيظهر بحركة فتح (مرة واحدة)، وبعدين القطع بتبقى في حقيبته
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { welcomeInbox, openWelcomeBox } from '../../welcome.js'
import { ar } from '../../utils.js'
import './welcome.css'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
const ICON = { frame: '🖼️', entry: '🎬', wave: '🌊', theme: '🏛️', bubble: '💬' }

export default function WelcomeInbox({ hold = false }) {
  const [box, setBox] = useState(null)
  const [opened, setOpened] = useState(false)
  useEffect(() => {
    if (!IS_PB) return
    let on = true
    const check = () => welcomeInbox().then((l) => { if (on && l?.length) setBox((b) => b || l[0]) }).catch(() => {})
    const t0 = setTimeout(check, 2500)
    const iv = setInterval(check, 120000)
    const vis = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', vis)
    return () => { on = false; clearTimeout(t0); clearInterval(iv); document.removeEventListener('visibilitychange', vis) }
  }, [])
  if (!box || hold) return null
  const close = () => { openWelcomeBox(box.id).catch(() => {}); setBox(null); setOpened(false) }
  return createPortal(
    <div className="wg-back wg-inbox">
      <div className="wg-card" role="dialog" aria-modal="true">
        {!opened ? <>
          <button type="button" className="wg-big" onClick={() => setOpened(true)} aria-label="افتح الصندوق"><span>🎁</span></button>
          <h3>وصلك صندوق الترحيب!</h3>
          <p className="wg-sub">{box.byName ? `${box.byName} بيرحّب بيك في كيمت 🌱` : 'أهلاً بيك في كيمت 🌱'}</p>
          <button type="button" className="btn-primary" onClick={() => setOpened(true)}>افتح الصندوق</button>
        </> : <>
          <div className="wg-burst" aria-hidden="true">✨🎉✨</div>
          <h3>مبروك! دي هداياك</h3>
          <ul className="wg-items wg-got">{box.items.map((it, i) => <li key={it.kind + it.id} style={{ animationDelay: `${i * 0.12}s` }}><i>{ICON[it.kind] || '🎁'}</i>{it.name} <b>{ar(it.days)} يوم</b></li>)}</ul>
          <p className="wg-sub">لبسناك الهدايا لوحدها، وتقدر تغيّرها من المتجر ← الحقيبة.</p>
          <div className="wg-acts">
            <Link to="/me" className="btn-primary" onClick={close}>👤 شوف شكلك الجديد</Link>
            <button type="button" className="pill-btn" onClick={close}>تمام</button>
          </div>
        </>}
      </div>
    </div>, document.body)
}
