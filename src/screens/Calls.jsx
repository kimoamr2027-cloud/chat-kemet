// 📞 سجل المكالمات: الفايتة بالأحمر، ودوسة على السماعة ترجّع الاتصال
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav.jsx'
import { Avatar, Loading, useToast } from '../components/ui.jsx'
import { Back, PhoneCall } from '../components/Icons.jsx'
import { useAuth } from '../auth.jsx'
import { useAvatar } from '../dm.js'
import { fmtWhen, colorIndex } from '../rooms.js'
import { ar } from '../utils.js'
import { myCalls, markCallsSeen, dial } from '../calls.js'
import './calls-log.css'

const mmss = (s) => `${ar(String(Math.floor(s / 60)).padStart(2, '0'))}:${ar(String(s % 60).padStart(2, '0'))}`

// شكل المكالمة من ناحيتي: صادرة/واردة/فايتة/رفضتها/اترفضت
export function callLine(c, me) {
  const out = c.caller === me
  const secs = c.answeredAt && c.endedAt ? Math.max(0, Math.round((new Date(c.endedAt) - new Date(c.answeredAt)) / 1000)) : 0
  if (c.status === 'missed') return out ? { k: 'out', t: '↗ ماردّش' } : { k: 'miss', t: '↙ فايتة' }
  if (c.status === 'declined') return out ? { k: 'out', t: '↗ رفض المكالمة' } : { k: 'miss', t: '✕ رفضتها' }
  if (c.status === 'ringing') return { k: out ? 'out' : 'in', t: out ? '↗ بترن...' : '↙ بترن...' }
  return { k: out ? 'out' : 'in', t: `${out ? '↗ صادرة' : '↙ واردة'}${secs ? ` · ${mmss(secs)}` : ''}` }
}

function Row({ c, me, onCall }) {
  const out = c.caller === me
  const other = out ? c.callee : c.caller
  const name = (out ? c.calleeName : c.callerName) || 'عضو'
  const src = useAvatar(other)
  const l = callLine(c, me)
  return (
    <div className={`clog-row clog-${l.k}`}>
      <Link to={`/dm/${other}`} className="clog-who" aria-label={`محادثة ${name}`}>
        <Avatar text={name.charAt(0)} c={colorIndex(other)} size={46} round src={src || undefined} uid={other} />
        <span className="clog-txt"><b>{name}</b><small>{l.t}</small></span>
      </Link>
      <time className="clog-when">{fmtWhen(new Date(c.created))}</time>
      <button type="button" className="clog-call" aria-label={`اتصل بـ ${name}`} onClick={() => onCall(other, name)}><PhoneCall /></button>
    </div>
  )
}

export default function Calls() {
  const { user } = useAuth()
  const me = user.uid
  const nav = useNavigate()
  const [list, setList] = useState(null)
  const [err, setErr] = useState(false)
  const [toast, showToast] = useToast()
  useEffect(() => {
    let on = true
    myCalls(me).then((l) => { if (on) setList(l) }).catch(() => { if (on) setErr(true) })
    markCallsSeen()
    return () => { on = false }
  }, [me])
  const call = (other, name) => dial(other, name).catch((e) => showToast(e?.response?.message || e?.message || 'المكالمة ماوصلتش، جرب تاني'))
  return (
    <main className="screen">
      <header className="head head-row">
        <button type="button" className="icon-btn" aria-label="رجوع" onClick={() => nav(-1)}><Back /></button>
        <h1 className="h-big" style={{ flex: 1 }}>المكالمات</h1>
      </header>
      <div className="kemet-bg list list-tight clog">
        {err && <p className="empty">مقدرناش نجيب المكالمات. اتأكد من النت وجرب تاني.</p>}
        {!err && list === null && <Loading />}
        {list?.map((c) => <Row key={c.id} c={c} me={me} onCall={call} />)}
        {list?.length === 0 && <p className="empty">مفيش مكالمات لسه.<br />اتصل بأي حد من زرار 📞 في المحادثة الخاصة.</p>}
      </div>
      {toast}
      <BottomNav />
    </main>
  )
}
