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
import rf1 from '../assets/rank2/f1.webp'
import rf2 from '../assets/rank2/f2.webp'
import rf3 from '../assets/rank2/f3.webp'
import rCrown from '../assets/rank2/crown.webp'
import rWings from '../assets/rank2/wings.webp'
import rBan2 from '../assets/rank2/ban2.webp'
import rBan3 from '../assets/rank2/ban3.webp'
import rBg from '../assets/rank2/bg.webp'
import { useAuth } from '../auth.jsx'
import { fmtC } from '../cu.js'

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
  { id: 'honor', title: '🏆 لوحة الشرف', sub: 'مين الأغنى ومين النجم النهارده؟ شوف ترتيبك', e: '👑', color: 'gold', link: '/arena?view=rank' },
  { id: 'square', title: '🏛 تحدي الأسبوع في حالاتي', sub: `نزّل صورتك واكسب لحد ${fmtC(500)} كوين`, e: '📷', color: 'purple', link: '/square' },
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
    <div className={`party-tile-wrap${rank && rank < 4 ? ` party-rank party-rank-${rank}` : ''}`}>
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
        <small className="party-tile-host">{p.ownerName}{p.num ? <> · <span dir="ltr">ID {p.num}</span></> : null}</small>
        {microphones.length > 0 && <small className="party-tile-mics">🎤 {microphones.slice(0, 3).join('، ')}{microphones.length > 3 ? ` +${ar(microphones.length - 3)}` : ''}</small>}
      </span>
    </Link>
    {rank > 0 && rank < 4 && <img className="party-rank-frame" src={FRAMES[rank - 1]} alt="" aria-hidden="true" draggable="false" />}
    </div>
  )
}

const FRAMES = [frame1, frame2, frame3]

// 🏆 أعلى ٣ في الأسبوع فوق الحفلات: توب الدعم (في النص)، توب الكابل، توب الحدث
// 🏆 نفس رسومات صفحة الترتيب: الأول بإطار النسر والجناحات والتاج، والجانبين على رايات
const TRIO_ART = { 1: { frame: rf1 }, 2: { frame: rf3, ban: rBan3 }, 3: { frame: rf2, ban: rBan2 } }
function TrioCard({ to, rank, title, icon, name, chip, children }) {
  const A = TRIO_ART[rank]
  return (
    <Link to={to} className={`trio-card trio-${rank}`} aria-label={`${title}${name ? `: ${name}` : ''}`} style={A.ban ? { backgroundImage: `url(${A.ban})` } : undefined}>
      <span className="trio-fr">
        {rank === 1 && <img className="trio-wings" src={rWings} alt="" aria-hidden="true" draggable="false" />}
        <span className="trio-ring">{children}</span>
        <img className="trio-frame" src={A.frame} alt="" aria-hidden="true" draggable="false" />
        <span className="trio-glint" style={{ '--m': `url(${A.frame})` }} aria-hidden="true" />
        {rank === 1 && <img className="trio-crown" src={rCrown} alt="" aria-hidden="true" draggable="false" />}
      </span>
      <span className="trio-name"><bdi>{name || '—'}</bdi></span>
      <b className="trio-title">{title} <i aria-hidden="true">{icon}</i></b>
      <small className="trio-chip">{chip}</small>
    </Link>
  )
}
export function TopTrio({ honor, events }) {
  const top = honor?.givers?.[0]
  const cp = honor?.couple
  const now = Date.now()
  const ev = (events || []).find((b) => b.at && b.at <= now && (!b.end || b.end > now)) || (events || []).find((b) => b.at && b.at > now) || (events || []).find((b) => b.at)
  return (
    <nav className="trio" aria-label="أعلى الأسبوع" style={{ backgroundImage: `url(${rBg})` }}>
      <TrioCard to="/arena?view=events" rank={3} title="توب ١ الحدث" icon="🎉" name={ev && (ev.title || 'حدث كيمت')} chip="حدث مميز">
        <i className="trio-ev">{ev?.e || '🎉'}</i>
      </TrioCard>
      <TrioCard to="/arena?view=rank" rank={1} title="توب ١ الدعم" icon="🎁" name={top?.name} chip="الأكثر دعماً">
        {top ? <Face uid={top.uid} name={top.name} size={64} /> : <i className="trio-empty">🎁</i>}
      </TrioCard>
      <TrioCard to="/arena?view=couples" rank={2} title="توب ١ الكابل" icon="💞" name={cp ? `${cp.aName} و${cp.bName}` : ''} chip="كابل الأسبوع 👑">
        {cp ? <span className="trio-pair"><Face uid={cp.a} name={cp.aName} size={40} /><Face uid={cp.b} name={cp.bName} size={40} /></span> : <i className="trio-empty">💞</i>}
      </TrioCard>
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
