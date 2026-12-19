// 👋 جولة الترحيب: ٣ شاشات صغيرة أول مرة العضو الجديد يفتح التطبيق (مرة واحدة على الجهاز)
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { isNewbie, useRewardsPublic } from '../../welcome.js'
import './welcome.css'

const KEY = 'kemet-tour-1'
const seen = () => { try { return localStorage.getItem(KEY) === '1' } catch { return true } }
const markSeen = () => { try { localStorage.setItem(KEY, '1') } catch { /* مش مهم */ } }
const SLIDES = [
  { e: '🎙️', t: 'ادخل غرفة واتكلم', d: 'من «الغرف» اختار أي غرفة، واطلع على المايك واتعرّف على الناس.' },
  { e: '🎁', t: 'ابعت هدية', d: 'دوس على الهدية جوه الغرفة وفرّح حد. الهدايا بتظهر لكل اللي في الغرفة.' },
  { e: '➕', t: 'تابع اللي بتحبهم', d: 'من بروفايل أي حد دوس «متابعة»، وهيوصلك إشعار لما يفتح لايف أو يدخل غرفة.' },
]

// هل الجولة هتظهر؟ (علشان صندوق الترحيب يستنى لحد ماتخلص ومايتفتحوش فوق بعض)
export const tourWanted = (profile) => !seen() && !!profile && isNewbie(profile, 2)

export default function WelcomeTour({ profile, onDone }) {
  const pub = useRewardsPublic()
  const [i, setI] = useState(0)
  const [on, setOn] = useState(() => !seen())
  const navigate = useNavigate()
  if (!on || !profile || !isNewbie(profile, 2)) return null
  const close = () => { markSeen(); setOn(false); onDone?.() }
  const last = i === SLIDES.length - 1
  const room = pub?.welcomeRoom
  const s = SLIDES[i]
  return createPortal(
    <div className="wg-back wt-back">
      <div className="wg-card wt-card" role="dialog" aria-modal="true" aria-label="جولة الترحيب">
        <button type="button" className="wt-skip" onClick={close}>تخطي</button>
        <div className="wt-e" key={i} aria-hidden="true">{s.e}</div>
        <h3>{s.t}</h3>
        <p className="wg-sub">{s.d}</p>
        <div className="wt-dots" aria-hidden="true">{SLIDES.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
        <div className="wg-acts">
          {!last && <button type="button" className="btn-primary" onClick={() => setI(i + 1)}>التالي</button>}
          {last && room?.id && <button type="button" className="btn-primary" onClick={() => { close(); navigate(`/voice/${room.id}`) }}>🌱 ادخل غرفة الترحيب{room.name ? ` «${room.name}»` : ''}</button>}
          {last && <button type="button" className={room?.id ? 'pill-btn' : 'btn-primary'} onClick={close}>يلا نبدأ</button>}
        </div>
      </div>
    </div>, document.body)
}
