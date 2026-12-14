// كارت الغرفة الصوتية في قايمة الغرف
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useIsGuest, SignupSheet } from './Signup.jsx'
import { Avatar } from './ui.jsx'
import { colorIndex } from '../rooms.js'
import { ar } from '../utils.js'
import { useVoiceRoom, seatedCount, VOICE_ROOM } from '../voice.js'

export default function VoiceCard({ onEnter }) {
  const v = useVoiceRoom(VOICE_ROOM)
  const guest = useIsGuest()
  const [ask, setAsk] = useState(false)
  if (!v) return null
  const seated = [...v.seats.center, ...v.seats.ring].filter(Boolean)
  const n = seatedCount(v)
  const listening = Math.max(0, (v.here || 0) - n)
  return (
    <>
    <Link to={`/voice/${v.id}`} className="voice-card" onClick={(e) => { if (guest) { e.preventDefault(); setAsk(true) } else if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) onEnter?.() }}>
      <span className="voice-thumb">{v.cover ? <img src={v.cover} alt="" /> : '👑'}</span>
      <span className="voice-b">
        <b>{v.name}{n > 0 && <span className="voice-live"><i />مباشر</span>}</b>
        <small>{v.num ? <i className="room-idt">ID {v.num}</i> : null}🎙 غرفة صوتية{n ? ` · ${ar(n)} على الكراسي` : ''}{listening ? ` · ${ar(listening)} بيسمعوا` : ''}{!n && !listening ? ' · ادخل وابدأ الكلام' : ''}</small>
        {seated.length > 0 && (
          <span className="voice-faces">{seated.slice(0, 5).map((s) => <Avatar key={s.uid} text={s.name.charAt(0)} c={colorIndex(s.uid)} size={24} round />)}</span>
        )}
      </span>
      <span className="voice-join">{guest ? '🔒 للمسجّلين' : 'ادخل 🎧'}</span>
    </Link>
    {ask && <SignupSheet onClose={() => setAsk(false)} icon="🎙🔒" title="الغرفة الصوتية للأعضاء المسجّلين" why="سجّل حسابك ببلاش في ثانية، وتقدر تتكلم وتسمع وتبعت هدايا" />}
    </>
  )
}
