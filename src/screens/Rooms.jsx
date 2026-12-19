import './room-parties.css'
import { Suspense, lazy, useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import { Link, useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav.jsx'
import { Bell, Search, User } from '../components/Icons.jsx'
import { Avatar, Sheet, useToast } from '../components/ui.jsx'
import { roomInitial } from '../data.js'
import { useRooms, useLastMessage, fmtWhen, preview, createRoom, createMyRoom } from '../rooms.js'
import { isGuest } from '../auth.jsx'
import { isAdminUid } from '../roles.js'
import { useAuth } from '../auth.jsx'
import { useUnreadNotifs } from '../notifs.js'
import { PushPrompt } from '../components/PushPrompt.jsx'
import { IosInstallCard } from '../components/InstallPrompt.jsx'
import AppUpdate from '../components/AppUpdate.jsx'
import VoiceCard from '../components/VoiceCard.jsx'
import { Faces, PartyCard, OpenPartySheet } from '../components/Party.jsx'
import KemetStrip from '../components/KemetStrip.jsx'
import RewardsPill from '../components/welcome/RewardsPill.jsx'
import EventBanners from '../components/EventBanners.jsx'
import { useRoomsLive, useParties } from '../party.js'
import { useFollowedParties } from '../follow.js'
import { SkinHero, GoldIcon } from '../components/SkinArt.jsx'
import { ar } from '../utils.js'
import { LIVE_PRO } from '../livePro.js'
import { useLives } from '../live.js'

const LivesPanel = lazy(() => import('./Lives.jsx').then((m) => ({ default: m.LivesPanel })))
// Keep the selected section while navigating in the app. A fresh launch starts in parties.
let currentSection = 'party'
const busyParty = (p) => p.seated.length > 0 || p.here > 0

// 🔍 دوّر على غرفة برقمها (ID) أو باسمها
function RoomFind({ onClose }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState(null)
  const navigate = useNavigate()
  useEffect(() => {
    const t = q.trim()
    if (!t) { setRes(null); return }
    const h = setTimeout(() => {
      pb.send('/api/kemet/rooms/find', { method: 'GET', query: { q: t }, requestKey: null }).then((r) => setRes(Array.isArray(r) ? r : [])).catch(() => setRes([]))
    }, 300)
    return () => clearTimeout(h)
  }, [q])
  const pic = (r) => (r.kind === 'voice' ? (r.pic ? pb.files.getURL({ collectionName: 'voice', id: r.id }, r.pic, { thumb: '160x160' }) : '') : r.pic)
  return (
    <Sheet onClose={onClose} className="room-find">
      <h3>🔍 دوّر على غرفة</h3>
      <input autoFocus inputMode="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="اكتب رقم الغرفة (ID) أو اسمها" maxLength={30} />
      <div className="room-find-list">
        {res === null && <p className="room-find-tip">كل غرفة ليها رقم ID تلاقيه جنب اسمها — اكتبه هنا وتدخلها على طول</p>}
        {res && !res.length && <p className="room-find-tip">مفيش غرفة بالرقم أو الاسم ده</p>}
        {res && res.map((r) => (
          <button key={r.kind + r.id} type="button" className="room-find-row" onClick={() => { onClose(); navigate(r.kind === 'voice' ? `/voice/${r.id}` : `/rooms/${r.id}`) }}>
            <Avatar text={roomInitial(r.name)} c={0} size={46} src={pic(r) || undefined} />
            <span><b>{r.name}</b><small>{r.kind === 'voice' ? (r.party ? '🎉 حفلة' : '🎙 غرفة صوتية') : '💬 غرفة دردشة'}{r.here > 0 ? ` · ${ar(r.here)} جوه` : ''}</small></span>
            <i className="room-idt">ID {r.num}</i>
          </button>
        ))}
      </div>
    </Sheet>
  )
}

function RoomCard({ room, onLast, here }) {
  const last = useLastMessage(room.id)
  useEffect(() => { onLast(room.id, last?.at?.getTime() || 0) }, [last?.at?.getTime()])
  const lastText = last === undefined ? '...'
    : last === null ? 'مفيش رسايل لسه — ابدأ انت'
    : `${last.name}: ${preview(last)}`
  return (
    <Link to={`/rooms/${room.id}`} className="card row-card">
      <Avatar text={roomInitial(room.name)} c={(room.order || 1) - 1} size={52} src={room.photo || undefined} />
      <div className="row-body">
        <div className="row-line">
          <span className="row-title">{room.name}{room.num ? <i className="room-idt">ID {room.num}</i> : null}{room.owner && <small className="room-owner"> · 🏠 {room.ownerName}</small>}</span>
          <span className="row-time">{last ? fmtWhen(last.at) : ''}</span>
        </div>
        <span className="row-sub">{lastText}</span>
        {here?.n > 0 && <span className="room-here"><Faces list={here.faces} n={here.n} size={22} /><small><i className="green-dot" /> {ar(here.n)} جوه دلوقتي</small></span>}
      </div>
    </Link>
  )
}

export default function Rooms() {
  const { rooms, error } = useRooms()
  const { user, profile, myBan, roles } = useAuth()
  const iAdmin = isAdminUid(roles, user.uid)
  const [newOpen, setNewOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [toast, showToast] = useToast()
  const navigate = useNavigate()
  const guest = isGuest(user, profile)
  // غرفتي (غرف الأعضاء)
  const [myOpen, setMyOpen] = useState(false)
  const [myName, setMyName] = useState('')
  const [myBusy, setMyBusy] = useState(false)
  function makeMyRoom() {
    const n = myName.trim()
    if (n.length < 2) return showToast('اكتب اسم الغرفة (حرفين على الأقل)')
    setMyBusy(true)
    createMyRoom(n).then((id) => { setMyOpen(false); setMyName(''); navigate(`/rooms/${id}`) })
      .catch((e) => showToast(e?.response?.message || 'مقدرناش نعمل الغرفة، جرب تاني'))
      .finally(() => setMyBusy(false))
  }
  function addRoom() {
    const n = newName.trim()
    if (!n) return showToast('اكتب اسم الغرفة')
    const order = Math.max(0, ...(rooms || []).map((r) => r.order || 0)) + 1
    setNewOpen(false); setNewName('')
    createRoom(n, order, user.uid).then(() => showToast(`اتعملت غرفة «${n}»`)).catch(() => showToast('مقدرناش نعمل الغرفة'))
  }
  const unreadNotifs = useUnreadNotifs(user.uid)
  const onLast = () => {}
  const here = useRoomsLive()
  const parties = useParties()
  const [sec, setSecRaw] = useState(currentSection)
  const [partyOpen, setPartyOpen] = useState(false)
  const [activeOnly, setActiveOnly] = useState(false)
  const myParty = (parties || []).find((p) => p.owner === user.uid)
  // ❤️ الحفلات اللي بتابعها فوق
  const favs = useFollowedParties()
  const partyList = (parties || [])
    .map((p) => ({ ...p, fav: favs.includes(p.id) }))
    .sort((a, b) => (b.fav - a.fav) || (Math.max(b.here, b.seated.length) - Math.max(a.here, a.seated.length)))
  const partyBusy = partyList.filter(busyParty)
  const shownParties = activeOnly ? partyBusy : [...partyBusy, ...partyList.filter((p) => !busyParty(p))]
  const lives = useLives()
  const setSec = (section) => { currentSection = section; setSecRaw(section) }
  const nLive = (lives || []).length
  const [findOpen, setFindOpen] = useState(false)

  // الغرف الرسمية بس (غرف الأعضاء اتلغت من القايمة): اللي فيها ناس دلوقتي فوق
  const list = (rooms || []).filter((r) => !r.owner).sort((a, b) => (here[b.id]?.n || 0) - (here[a.id]?.n || 0))

  return (
    <main className="screen rooms-screen">
      <header className="head head-col rooms-header">
        <div className="head-row">
          <h1 className="h-big">{sec === 'party' ? 'الحفلات' : sec === 'live' ? 'لايف' : 'غرف الدردشة'}</h1>
          <button type="button" className="circle-btn" aria-label="البحث عن غرفة" aria-haspopup="dialog" onClick={() => setFindOpen(true)}><Search size={22} /></button>
          <Link to="/honor" aria-label="لوحة الشرف" className="circle-btn circle-trophy"><GoldIcon name="trophy" size={26} /></Link>
          <Link to="/notifications" aria-label={unreadNotifs ? 'الإشعارات، فيه جديد' : 'الإشعارات'} className="circle-btn">
            <Bell size={22} />{unreadNotifs > 0 && <span className="red-dot" aria-hidden="true" />}
          </Link>
          <Link to="/me" aria-label="صفحتي" className="circle-btn circle-gold"><User size={22} /></Link>
        </div>
        <div className="sec-bar" role="tablist">
          {[['party', '🎙 الحفلات', partyBusy.length], ['chat', '💬 الدردشة', 0], ['live', '🔴 لايف', nLive]].map(([k, l, n]) => (
            <button key={k} type="button" role="tab" aria-selected={sec === k} className={`sec-btn ${sec === k ? 'on' : ''}`} onClick={() => setSec(k)}>
              {l}{n > 0 && <i className={`sec-n ${k === 'live' ? 'sec-n-live' : ''}`}>{ar(n)}</i>}
            </button>
          ))}
        </div>
        {sec === 'chat' && iAdmin && (
          <div className="room-add-row">
            <button type="button" className="room-add" onClick={() => setNewOpen(true)}>＋ غرفة جديدة</button>
          </div>
        )}
      </header>

      {myBan && <p className="ban-banner">حسابك اتحظر من الأدمن — تقدر تقرا بس</p>}
      {sec === 'party' && (
        <div className="kemet-bg list">
          <EventBanners parties={parties} showToast={showToast} admin={iAdmin} />
          <RewardsPill />
          <VoiceCard />
          <section className="party-sec">
            <div className="party-head"><h3>🎉 حفلات الأعضاء</h3>
              {!guest && (myParty ? <Link to={`/voice/${myParty.id}`} className="pill-btn pill-gold">🎙 ادخل حفلتك</Link> : <button type="button" className="pill-btn pill-gold" onClick={() => setPartyOpen(true)}>＋ افتح حفلتك</button>)}
            </div>
            <div className="party-filters" role="group" aria-label="فلترة حفلات الأعضاء">
              <button type="button" aria-pressed={!activeOnly} onClick={() => setActiveOnly(false)}>كل الحفلات</button>
              <button type="button" aria-pressed={activeOnly} onClick={() => setActiveOnly(true)}><i aria-hidden="true" /> نشطة الآن</button>
            </div>
            {shownParties.length > 0 ? (
              <div className="party-tile-grid">
                {shownParties.map((p) => <PartyCard key={p.id} p={p} />)}
              </div>
            ) : parties === null ? (
              <p className="party-none" role="status">بيحمّل الحفلات…</p>
            ) : (
              <p className="party-none">{activeOnly ? 'مفيش حفلات نشطة دلوقتي' : 'لسه مفيش حفلات مفتوحة. افتح حفلتك وادعي صحابك 🎉'}</p>
            )}
          </section>
        </div>
      )}
      {sec === 'live' && (
        <div className={LIVE_PRO ? 'live-pro-surface list list-tight' : 'kemet-bg list list-tight'}>
          <Suspense fallback={<p className="empty">بيحمّل...</p>}><LivesPanel showToast={showToast} /></Suspense>
        </div>
      )}
      <AppUpdate />
      {sec === 'chat' && <div className="kemet-bg list">
        <SkinHero />
        <IosInstallCard />
        <PushPrompt showToast={showToast} />
        <KemetStrip showToast={showToast} />
        {error && <p className="empty">مقدرناش نجيب الغرف. اتأكد من النت وجرب تاني.</p>}
        {!error && rooms === null && <p className="empty">بيحمّل الغرف...</p>}
        {list.map((r) => <RoomCard key={r.id} room={r} onLast={onLast} here={here[r.id]} />)}
        {rooms && list.length === 0 && (
          <p className="empty">مفيش غرف لسه</p>
        )}
      </div>}

      <BottomNav />
      {findOpen && <RoomFind onClose={() => setFindOpen(false)} />}

      {newOpen && (
        <Sheet onClose={() => setNewOpen(false)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">غرفة جديدة</h2>
          <p className="sheet-sub">الغرفة هتظهر لكل الأعضاء على طول.</p>
          <form className="new-room" onSubmit={(e) => { e.preventDefault(); addRoom() }}>
            <input className="input" placeholder="اسم الغرفة" maxLength={30} value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus />
            <button type="submit" className="btn-primary">اعمل الغرفة</button>
          </form>
        </Sheet>
      )}
      {myOpen && (
        <Sheet onClose={() => setMyOpen(false)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">🏠 اعمل غرفتك</h2>
          <p className="sheet-sub">غرفة واحدة باسمك، وانت مشرفها: تثبّت إعلان، وتكتم أو تطرد اللي يضايق. لو فضيت أسبوع بتتقفل لوحدها.</p>
          <form className="new-room" onSubmit={(e) => { e.preventDefault(); makeMyRoom() }}>
            <input className="input" placeholder="مثلًا: قعدة كريم" maxLength={30} value={myName} onChange={(e) => setMyName(e.target.value)} autoFocus />
            <button type="submit" className="btn-primary" disabled={myBusy}>{myBusy ? 'لحظة...' : 'اعمل الغرفة'}</button>
          </form>
        </Sheet>
      )}
      {partyOpen && <OpenPartySheet onClose={() => setPartyOpen(false)} showToast={showToast} />}
      {toast}
    </main>
  )
}
