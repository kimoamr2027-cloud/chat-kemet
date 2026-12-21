// 🎉 البانرات المتحركة + صور الموجودين + كارت الحفلة
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Avatar, Sheet } from './ui.jsx'
import { Members, Mic, Temple } from './Icons.jsx'
import { useAvatar } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { ar } from '../utils.js'
import { useBanners, openParty } from '../party.js'
import frame1 from '../assets/rank/frame1.webp'
import frame2 from '../assets/rank/frame2.webp'
import frame3 from '../assets/rank/frame3.webp'
import qcRank from '../assets/rank/qc-rank.webp'
import qcCp from '../assets/rank/qc-cp.webp'
import qcEvents from '../assets/rank/qc-events.webp'
import { useAuth } from '../auth.jsx'

function Face({ uid, name, size }) {
  const src = useAvatar(uid)
  return <Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid)} size={size} round src={src || undefined} />
}

// صور فوق بعض + العدد
export function Faces({ list, n, size = 26 }) {
  if (!n) return null
  const more = n - list.length
  return (
    <span className="faces">
      {list.slice(0, 4).map((f) => <span key={f.uid} className="faces-i"><Face uid={f.uid} name={f.name} size={size} /></span>)}
      {more > 0 && <span className="faces-more" style={{ width: size, height: size }}>+{ar(more)}</span>}
    </span>
  )
}

// البانرات: بتاعة الأدمن + الثابتة (لوحة الشرف وتحدي الميدان)
const FIXED = [
  { id: 'honor', title: '🏆 لوحة الشرف', sub: 'مين الأغنى ومين النجم النهارده؟ شوف ترتيبك', e: '👑', color: 'gold', link: '/honor' },
  { id: 'square', title: '🏛 تحدي الأسبوع في حالاتي', sub: 'نزّل صورتك واكسب لحد 500 كوين', e: '📷', color: 'purple', link: '/square' },
]
export function BannerCarousel() {
  const { list } = useBanners(false)
  const navigate = useNavigate()
  const items = [...(list || []), ...FIXED]
  const [i, setI] = useState(0)
  const ref = useRef(null)
  const touch = useRef(0)
  useEffect(() => {
    if (items.length < 2) return
    ref.current = setInterval(() => setI((x) => (x + 1) % items.length), 5000)
    return () => clearInterval(ref.current)
  }, [items.length])
  const go = (d) => { clearInterval(ref.current); setI((x) => (x + d + items.length) % items.length) }
  const b = items[i % items.length]
  if (!b) return null
  return (
    <div className="bnr-wrap" onTouchStart={(e) => { touch.current = e.touches[0].clientX }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 40) go(d > 0 ? 1 : -1) }}>
      <button type="button" key={b.id} className={`bnr bnr-${b.color || 'gold'}`} onClick={() => b.link && navigate(b.link)}>
        <span className="bnr-e">{b.e || '🎉'}</span>
        <span className="bnr-t"><b>{b.title}</b>{b.sub && <small>{b.sub}</small>}</span>
        {b.link && <span className="bnr-go">›</span>}
      </button>
      {items.length > 1 && <span className="bnr-dots">{items.map((x, k) => <i key={x.id} className={k === i % items.length ? 'on' : ''} />)}</span>}
    </div>
  )
}

export function PartyCard({ p, rank = 0 }) {
  const avatar = useAvatar(p.cover ? null : p.owner)
  const src = p.cover || avatar
  const count = Math.max(p.here, p.seated.length)
  const microphones = p.seated.filter((s) => !p.muted?.[s.uid]).map((s) => s.name)
  return (
    <div className={`party-tile-wrap${rank ? ` party-rank party-rank-${rank}` : ''}`}>
    <Link to={`/voice/${p.id}`} className="party-tile" aria-label={rank ? `${p.name} — المركز ${ar(rank)} في هدايا الأسبوع` : undefined}>
      {src
        ? <img className="party-tile-cover" src={src} alt="" loading="lazy" decoding="async" />
        : <span className="party-tile-fallback" aria-hidden="true"><Temple size={49} /></span>}
      <span className="party-tile-top">
        <span className="party-tile-kind"><Mic size={12} /> غرفة صوتية</span>
        <span className={`party-tile-count${count ? ' is-active' : ''}`} aria-label={`${ar(count)} موجودين`}><Members size={14} />{ar(count)}{count > 0 && <span className="party-wave" aria-hidden="true"><i /><i /><i /><i /></span>}</span>
      </span>
      <span className="party-tile-info">
        <b className="party-tile-name">{p.fav ? '❤️ ' : ''}{p.locked ? '🔒 ' : ''}{p.name}</b>
        <small className="party-tile-host">{p.ownerName}{p.num ? <span dir="ltr">ID {p.num}</span> : null}</small>
        {microphones.length > 0 && <small className="party-tile-mics">🎤 {microphones.slice(0, 3).join('، ')}{microphones.length > 3 ? ` +${ar(microphones.length - 3)}` : ''}</small>}
      </span>
    </Link>
    {rank > 0 && <img className="party-rank-frame" src={FRAMES[rank - 1]} alt="" aria-hidden="true" draggable="false" />}
    </div>
  )
}

const FRAMES = [frame1, frame2, frame3]

// 🏆💞🎉 كروت الأقسام: صور جاهزة وجواها وشوش أعلى ناس الأسبوع
const pos = (v) => ({ left: `${v[0]}%`, top: `${v[1]}%`, width: `${v[2]}%`, height: `${v[3]}%` })
function Hole({ box, uid, name, sq, children }) {
  return <span className={`qc-hole${sq ? ' qc-sq' : ''}`} style={pos(box)}>{uid ? <Face uid={uid} name={name} size={44} /> : children}</span>
}
export function QuickCards({ honor, events }) {
  const g = honor?.givers || []
  const cp = honor?.couple
  const ev = (events || []).filter((b) => b.e).slice(0, 3)
  return (
    <nav className="quick-cards" aria-label="أقسام سريعة">
      <Link to="/honor" className="qc qc-rank">
        <img className="qc-art" src={qcRank} alt="" aria-hidden="true" draggable="false" />
        <Hole box={[37.8, 24.8, 24.4, 40.3]} uid={g[0]?.uid} name={g[0]?.name} />
        <Hole box={[75.6, 32.1, 14.4, 23.7]} uid={g[1]?.uid} name={g[1]?.name} />
        <b className="qc-label" style={pos([25.6, 79.1, 48.6, 14.6])}>الترتيب</b>
      </Link>
      <Link to="/honor" className="qc qc-cp" aria-label={cp ? `الثنائي: ${cp.aName} و${cp.bName}` : 'الثنائي'}>
        <img className="qc-art" src={qcCp} alt="" aria-hidden="true" draggable="false" />
        <Hole box={[9.6, 28.7, 15.2, 30.4]} uid={cp?.a} name={cp?.aName}><i>💞</i></Hole>
        <Hole box={[74.8, 28.7, 15.2, 29.8]} uid={cp?.b} name={cp?.bName}><i>💞</i></Hole>
        <b className="qc-label" style={pos([25.6, 76, 46.5, 17.5])}>الثنائي</b>
      </Link>
      <Link to="/events" className="qc qc-events">
        <img className="qc-art" src={qcEvents} alt="" aria-hidden="true" draggable="false" />
        {[[75.5, 20.4, 12.5, 15.1], [11.3, 38, 13.1, 15.8], [75.3, 54.2, 12.8, 15.1]].map((b, k) => <Hole key={k} box={b} sq><i>{ev[k]?.e || ['🎉', '🎁', '🎤'][k]}</i></Hole>)}
        <b className="qc-label" style={pos([23.6, 81.4, 52.5, 11.8])}>الأحداث</b>
      </Link>
    </nav>
  )
}

export function OpenPartySheet({ onClose, showToast }) {
  const { profile } = useAuth()
  const first = (profile?.name || '').split(' ')[0]
  const ideas = [first && `سهرة ${first} 🎶`, 'قعدة الصحاب ☕', 'حكايات بالليل 🌙', 'أغاني وطرب 🎤', 'دردشة وضحك 😂', 'نتعرف على بعض 🤝'].filter(Boolean)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const go = () => {
    const n = name.trim()
    if (n.length < 2) return showToast('اكتب اسم الحفلة')
    setBusy(true)
    openParty(n).then((r) => navigate(`/voice/${r.id}`)).catch((e) => showToast(e?.response?.message || 'مقدرناش نفتح الحفلة')).finally(() => setBusy(false))
  }
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">🎙 افتح حفلتك</h2>
      <p className="sheet-sub">غرفة صوتية باسمك، وانت صاحبها: بتقعد على أول كرسي، وبتقعّد الناس على الكراسي وتكتم وتنزّل اللي يضايق، والهدايا اللي تجيلك فيها ليك. لو فضيت 3 أيام بتتقفل لوحدها.</p>
      <form className="new-room" onSubmit={(e) => { e.preventDefault(); go() }}>
        <input className="input" placeholder="اسم الحفلة" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
        <div className="party-ideas">{ideas.map((x) => <button key={x} type="button" className={`pill-btn ${name === x ? 'pill-gold' : ''}`} onClick={() => setName(x.slice(0, 30))}>{x}</button>)}</div>
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'لحظة...' : '🎉 افتح الحفلة'}</button>
      </form>
    </Sheet>
  )
}
