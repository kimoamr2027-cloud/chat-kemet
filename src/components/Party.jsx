// 🎉 البانرات المتحركة + صور الموجودين + كارت الحفلة
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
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
import { pb } from '../pb/client.js'
import { useAuth } from '../auth.jsx'
import { fmtC } from '../cu.js'
import { useNow } from '../events.js'

const PodiumRankDetails = lazy(() => import('../screens/Arena.jsx').then((module) => ({ default: module.PodiumRankDetails })))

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
        <small className="party-tile-host">{p.ownerName}{p.num ? <span dir="ltr">ID {p.num}</span> : null}</small>
        {microphones.length > 0 && <small className="party-tile-mics">🎤 {microphones.slice(0, 3).join('، ')}{microphones.length > 3 ? ` +${ar(microphones.length - 3)}` : ''}</small>}
      </span>
    </Link>
    {rank > 0 && rank < 4 && <img className="party-rank-frame" src={FRAMES[rank - 1]} alt="" aria-hidden="true" draggable="false" />}
    </div>
  )
}

const FRAMES = [frame1, frame2, frame3]

// كروت للأوائل في فئات مختلفة. نفس مصدر النقاط المستخدم في صفحة الترتيب.
function useTopTrioRanks() {
  const [leaders, setLeaders] = useState({})
  useEffect(() => {
    if (!pb.authStore.isValid) return
    let active = true
    let loading = false
    async function refresh() {
      if (loading || document.visibilityState === 'hidden') return
      loading = true
      try {
        const results = await Promise.allSettled(['givers', 'couples'].map((kind) =>
          pb.send('/api/kemet/arena/rank', { query: { kind, period: 'week' }, requestKey: null })))
        if (active) setLeaders((previous) => {
          const next = { ...previous }
          results.forEach((result, i) => {
            if (result.status !== 'fulfilled') return
            const kind = i === 0 ? 'givers' : 'couples'
            next[kind] = result.value.rows?.[0] || null
          })
          return next
        })
      } finally { loading = false }
    }
    refresh()
    const interval = setInterval(refresh, 60000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return leaders
}

function TrioCard({ onOpen, kind, title, icon, points, caption, children }) {
  return (
    <button type="button" onClick={onOpen} className={`trio-card trio-${kind}`}>
      <span className="trio-symbol" aria-hidden="true">{icon}</span>
      <b className="trio-heading">{title}</b>
      <span className="trio-people">{children}</span>
      {points != null && <small className="trio-score">{fmtC(points)} كوين</small>}
      {caption && <small className="trio-score">{caption}</small>}
    </button>
  )
}

function TrioPerson({ uid, name, icon }) {
  return <span className="trio-person">
    <span className="trio-photo">{uid ? <Face uid={uid} name={name} size={56} /> : <span aria-hidden="true">{icon}</span>}</span>
    <bdi title={name}>{name}</bdi>
  </span>
}

export function TopTrio({ events, showToast }) {
  const { givers, couples } = useTopTrioRanks()
  const [tab, setTab] = useState(null)
  const trigger = useRef(null)
  const tick = useNow(15000)
  const now = Math.max(tick, Date.now())
  const scheduled = (events || []).filter((event) => event.at && !event.crown)
  const current = scheduled.find((event) => event.at <= now && event.end > now)
  const featured = current || scheduled.filter((event) => event.end <= now && (event.winner || event.until > now)).sort((a, b) => b.end - a.end)[0]
    || scheduled.find((event) => event.at > now)
  const winner = featured?.end <= now ? featured.winner : null
  const status = winner ? 'الفائز' : current ? 'جاري' : featured?.at > now ? 'قريبًا' : featured ? 'بانتظار النتيجة' : ''
  const eventPerson = <TrioPerson key={featured?.id + ':' + (featured?.winnerUid || winner || '')}
    uid={winner ? featured.winnerUid : null} icon="🎉" name={winner || (status === 'جاري' ? featured.title : status) || 'مفيش حدث'} />
  const supportPerson = <TrioPerson key={givers?.id} uid={givers?.id} name={givers?.name || '—'} icon="🎁" />
  const couplePeople = couples?.partner ? <>
    <TrioPerson key={couples.id + ':' + couples.partner} uid={couples.id} name={couples.name} />
    <TrioPerson key={couples.partner + ':' + couples.id} uid={couples.partner} name={couples.partnerName} />
  </> : <TrioPerson icon="💞" name="—" />
  const tabs = [
    ['support', 'الدعم', supportPerson],
    ['couples', 'الكابلز', couplePeople],
    ['event', 'الحدث', eventPerson],
  ]
  const close = () => setTab(null)
  const opened = tab !== null
  useEffect(() => {
    if (!opened) return
    const escape = (event) => { if (event.key === 'Escape') setTab(null) }
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('keydown', escape)
      trigger.current?.focus({ preventScroll: true })
    }
  }, [opened])
  return <>
    <nav className="trio-compact" aria-label="متصدّرو الترتيب" dir="rtl">
      {tabs.map(([id, label, people]) => <button type="button" key={id} onClick={(event) => { trigger.current = event.currentTarget; setTab(id) }}
        className={`trio-compact-item trio-${id}`} aria-haspopup="dialog" aria-expanded={tab === id}>
        <b>{label}</b><span className="trio-people">{people}</span>
      </button>)}
    </nav>
    {tab && <Sheet onClose={close} className="ranking-sheet">
      <section className="ranking-sheet-panel arena-screen" role="dialog" aria-modal="true" aria-labelledby="ranking-sheet-title" dir="rtl">
        <header className="ranking-sheet-header"><h2 id="ranking-sheet-title">الترتيب</h2><button autoFocus type="button" aria-label="إغلاق الترتيب" onClick={close}>×</button></header>
        <div className="trio" aria-label="منصّة المتصدرين">
          <TrioCard onOpen={() => setTab('event')} kind="event" title="توب الحدث" icon="✦" caption={status}>{eventPerson}</TrioCard>
          <TrioCard onOpen={() => setTab('support')} kind="support" title="توب الدعم" icon="👑" points={givers?.points}>{supportPerson}</TrioCard>
          <TrioCard onOpen={() => setTab('couples')} kind="couples" title="توب دعم الكابلز" icon="♥" points={couples?.points}>{couplePeople}</TrioCard>
        </div>
        <div className="arena-filters" role="group" aria-label="فئة الترتيب">
          {tabs.map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
        </div>
        <Suspense fallback={<p role="status">بيحمّل الترتيب…</p>}>
          <PodiumRankDetails tab={tab} events={events} featuredId={featured?.id} showToast={showToast} />
        </Suspense>
      </section>
    </Sheet>}
  </>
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
