// 🎁 العضو الجديد: لو وصله صندوق ترحيب بيظهر بحركة فتح (مرة واحدة)، وبعدين القطع بتبقى في حقيبته
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { welcomeInbox, openWelcomeBox } from '../../welcome.js'
import { ar } from '../../utils.js'
import { usePopupSlot } from '../../popupGate.js'
import './welcome.css'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
// عنوان كل نوع مكافأة
const HEAD = {
  box: (b) => ['وصلك صندوق الترحيب!', b.byName ? `${b.byName} بيرحّب بيك في كيمت 🌱` : 'أهلاً بيك في كيمت 🌱', '🎁'],
  streak: () => ['🔥 مكافأة أيام الدخول!', 'علشان فتحت كيمت أيام ورا بعض — كمّل!', '🔥'],
  'arena-wealth': () => ['جايزة ترتيب الثروة!', 'قطع جائزتك اتضافت للحقيبة', '🏆'],
  'arena-charm': () => ['جايزة ترتيب السحر!', 'قطع جائزتك اتضافت للحقيبة', '✦'],
  level: () => ['⭐ مكافأة المستوى!', 'مبروك المستوى الجديد', '⭐'],
}
const ICON = { frame: '🖼️', entry: '🎬', wave: '🌊', theme: '🏛️', bubble: '💬' }

export default function WelcomeInbox({ hold = false }) {
  const [box, setBox] = useState(null)
  const [opened, setOpened] = useState(false)
  useEffect(() => {
    if (!IS_PB) return
    let on = true
    const check = () => welcomeInbox().then((l) => { if (on && l?.length) setBox((b) => b || l[0]) }).catch(() => {})
    const t0 = setTimeout(check, 2500)
    window.addEventListener('kemet-rewards', check)
    const iv = setInterval(check, 120000)
    const vis = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', vis)
    return () => { on = false; clearTimeout(t0); clearInterval(iv); document.removeEventListener('visibilitychange', vis); window.removeEventListener('kemet-rewards', check) }
  }, [])
  // نافذة واحدة بس في المرة: لو هدية التسجيل مفتوحة في الألعاب، الصندوق بيستنى لحد ما تتقفل
  const turn = usePopupSlot('inbox', !!box && !hold)
  if (!box || hold || !turn) return null
  // بعد ما يقفل: لو فيه مكافأة تانية مستنية بتظهر على طول
  const close = () => { openWelcomeBox(box.id).catch(() => {}).finally(() => setTimeout(() => window.dispatchEvent(new Event('kemet-rewards')), 600)); setBox(null); setOpened(false) }
  const [title, sub, icon] = (HEAD[box.kind] || HEAD.box)(box)
  return createPortal(
    <div className="wg-back wg-inbox">
      <div className="wg-card" role="dialog" aria-modal="true">
        {!opened ? <>
          <button type="button" className="wg-big" onClick={() => setOpened(true)} aria-label="افتح الصندوق"><span>{icon}</span></button>
          <h3>{title}</h3>
          <p className="wg-sub">{sub}</p>
          <button type="button" className="btn-primary" onClick={() => setOpened(true)}>افتح الصندوق</button>
        </> : <>
          <div className="wg-burst" aria-hidden="true">✨🎉✨</div>
          <h3>مبروك! دي هداياك</h3>
          <ul className="wg-items wg-got">{box.items.map((it, i) => <li key={it.kind + it.id} style={{ animationDelay: `${i * 0.12}s` }}><i>{ICON[it.kind] || '🎁'}</i>{it.name} <b>{ar(it.days)} يوم</b></li>)}</ul>
          <p className="wg-sub">{box.kind.startsWith('arena-') ? 'تقدر تستخدم القطع من المتجر ← الحقيبة.' : 'لبسناك الهدايا لوحدها، وتقدر تغيّرها من المتجر ← الحقيبة.'}</p>
          <div className="wg-acts">
            <Link to="/me" className="btn-primary" onClick={close}>👤 شوف شكلك الجديد</Link>
            <button type="button" className="pill-btn" onClick={close}>تمام</button>
          </div>
        </>}
      </div>
    </div>, document.body)
}
