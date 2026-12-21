import './room-parties.css'
import { Suspense, lazy, useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import { Link, useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav.jsx'
import { Bell, Search, User } from '../components/Icons.jsx'
import { Avatar, Sheet, useToast } from '../components/ui.jsx'
import { roomInitial } from '../data.js'
import { isGuest } from '../auth.jsx'
import { isAdminUid } from '../roles.js'
import { useAuth } from '../auth.jsx'
import { useUnreadNotifs } from '../notifs.js'
import { PushPrompt } from '../components/PushPrompt.jsx'
import { IosInstallCard } from '../components/InstallPrompt.jsx'
import AppUpdate from '../components/AppUpdate.jsx'
import { useVoiceRoom, VOICE_ROOM } from '../voice.js'
import { Faces, PartyCard, OpenPartySheet, TopTrio } from '../components/Party.jsx'
import EventBanners from '../components/EventBanners.jsx'
import { useParties, useHonor, useBanners } from '../party.js'
import { useFollowedParties } from '../follow.js'
import { GoldIcon } from '../components/SkinArt.jsx'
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
      pb.send('/api/kemet/rooms/find', { method: 'GET', query: { q: t }, requestKey: null }).then((r) => setRes(Array.isArray(r) ? r.filter((x) => x.kind === 'voice') : [])).catch(() => setRes([]))
    }, 300)
    return () => clearTimeout(h)
  }, [q])
  const pic = (r) => (r.pic ? pb.files.getURL({ collectionName: 'voice', id: r.id }, r.pic, { thumb: '160x160' }) : '')
  return (
    <Sheet onClose={onClose} className="room-find">
      <h3>🔍 دوّر على غرفة</h3>
      <input autoFocus inputMode="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="اكتب رقم الغرفة (ID) أو اسمها" maxLength={30} />
      <div className="room-find-list">
        {res === null && <p className="room-find-tip">كل غرفة ليها رقم ID تلاقيه جنب اسمها — اكتبه هنا وتدخلها على طول</p>}
        {res && !res.length && <p className="room-find-tip">مفيش غرفة بالرقم أو الاسم ده</p>}
        {res && res.map((r) => (
          <button key={r.kind + r.id} type="button" className="room-find-row" onClick={() => { onClose(); navigate(`/voice/${r.id}`) }}>
            <Avatar text={roomInitial(r.name)} c={0} size={46} src={pic(r) || undefined} />
            <span><b>{r.name}</b><small>{r.party ? '🎉 حفلة' : '🎙 غرفة صوتية'}{r.here > 0 ? ` · ${ar(r.here)} جوه` : ''}</small></span>
            <i className="room-idt">ID {r.num}</i>
          </button>
        ))}
      </div>
    </Sheet>
  )
}

export default function Rooms() {
  const { user, profile, myBan, roles } = useAuth()
  const iAdmin = isAdminUid(roles, user.uid)
  const [toast, showToast] = useToast()
  const guest = isGuest(user, profile)
  const unreadNotifs = useUnreadNotifs(user.uid)
  const parties = useParties()
  const [sec, setSecRaw] = useState(currentSection)
  const [partyOpen, setPartyOpen] = useState(false)
  const [filter, setFilter] = useState('all') // all | active | fav | mine
  const myParty = (parties || []).find((p) => p.owner === user.uid)
  // ❤️ الحفلات اللي بتابعها فوق
  const favs = useFollowedParties()
  // 👑 الغرفة الرسمية (الملوك القدماء) بتظهر كارت زي باقي الغرف وبتترتب معاهم
  const kings = useVoiceRoom(VOICE_ROOM)
  const official = kings ? [{ ...kings, seated: [...(kings.seats?.center || []), ...(kings.seats?.ring || [])].filter(Boolean) }] : []
  const partyList = [...official, ...(parties || []).filter((p) => p.id !== kings?.id)]
    .map((p) => ({ ...p, fav: favs.includes(p.id) }))
    .sort((a, b) => (b.fav - a.fav) || (Math.max(b.here, b.seated.length) - Math.max(a.here, a.seated.length)))
  const partyBusy = partyList.filter(busyParty)
  const allParties = [...partyBusy, ...partyList.filter((p) => !busyParty(p))]
  // 🥇 إطارات أعلى ٣ غرف في هدايا الأسبوع
  const honor = useHonor('week')
  const { list: events } = useBanners(false)
  const rankOf = {}
  ;(honor?.voice || []).filter((v) => v.n > 0 && partyList.some((p) => p.id === v.id)).slice(0, 4).forEach((v, i) => { rankOf[v.id] = i + 1 })
  const shownParties = filter === 'active' ? partyBusy : filter === 'fav' ? allParties.filter((p) => p.fav) : filter === 'mine' ? allParties.filter((p) => p.owner === user.uid) : [...allParties.filter((p) => rankOf[p.id]).sort((a, b) => rankOf[a.id] - rankOf[b.id]), ...allParties.filter((p) => !rankOf[p.id])]
  const lives = useLives()
  const setSec = (section) => { currentSection = section; setSecRaw(section) }
  const nLive = (lives || []).length
  const [findOpen, setFindOpen] = useState(false)

  return (
    <main className="screen rooms-screen">
      <header className="head head-col rooms-header">
        <div className="head-row rooms-head-one">
          <h1 className="sr-only">{sec === 'live' ? 'لايف' : 'الحفلات'}</h1>
          <Link to="/honor" aria-label="لوحة الشرف" className="rooms-cup"><span className="circle-btn circle-trophy"><GoldIcon name="trophy" size={26} /></span><small>الترتيب</small></Link>
          <div className="sec-bar rooms-sec" role="tablist">
            {[['party', '🎙 الحفلات', partyBusy.length], ['live', '🔴 لايف', nLive]].map(([k, l, n]) => (
              <button key={k} type="button" role="tab" aria-selected={sec === k} className={`sec-btn ${sec === k ? 'on' : ''}`} onClick={() => setSec(k)}>
                {l}{n > 0 && <i className={`sec-n ${k === 'live' ? 'sec-n-live' : ''}`}>{ar(n)}</i>}
              </button>
            ))}
          </div>
          <button type="button" className="circle-btn" aria-label="البحث عن غرفة" aria-haspopup="dialog" onClick={() => setFindOpen(true)}><Search size={22} /></button>
          <Link to="/notifications" aria-label={unreadNotifs ? 'الإشعارات، فيه جديد' : 'الإشعارات'} className="circle-btn">
            <Bell size={22} />{unreadNotifs > 0 && <span className="red-dot" aria-hidden="true" />}
          </Link>
          <Link to="/me" aria-label="صفحتي" className="circle-btn circle-gold"><User size={22} /></Link>
        </div>
      </header>

      {myBan && <p className="ban-banner">حسابك اتحظر من الأدمن — تقدر تقرا بس</p>}
      {sec === 'party' && (
        <div className="kemet-bg list">
          <EventBanners parties={parties} showToast={showToast} admin={iAdmin} />
          <nav className="vgs-row" aria-label="الميدان"><Link className="pill-btn" to="/arena">الميدان</Link><Link className="pill-btn" to="/arena?view=rank">الترتيب</Link><Link className="pill-btn" to="/arena?view=couples">الكابل</Link><Link className="pill-btn" to="/arena?view=events">الأحداث</Link></nav>
          <IosInstallCard />
          <PushPrompt showToast={showToast} />
          <TopTrio honor={honor} events={events} />
          <section className="party-sec">
            <div className="party-head"><h3>🎉 حفلات الأعضاء</h3>
              {!guest && (myParty ? <Link to={`/voice/${myParty.id}`} className="pill-btn pill-gold">🎙 ادخل حفلتك</Link> : <button type="button" className="pill-btn pill-gold" onClick={() => setPartyOpen(true)}>＋ افتح حفلتك</button>)}
            </div>
            <div className="party-filters" role="group" aria-label="فلترة حفلات الأعضاء">
              <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>كل الحفلات</button>
              <button type="button" aria-pressed={filter === 'fav'} onClick={() => setFilter('fav')}>❤️ بتابعها</button>
              <button type="button" aria-pressed={filter === 'mine'} onClick={() => setFilter('mine')}>🏠 غرفي</button>
              <button type="button" aria-pressed={filter === 'active'} onClick={() => setFilter('active')}><i aria-hidden="true" /> نشطة الآن</button>
            </div>
            {shownParties.length > 0 ? (
              <div className="party-tile-grid">
                {shownParties.map((p, i) => <PartyCard key={p.id} p={p} rank={rankOf[p.id] || 0} />)}
              </div>
            ) : parties === null ? (
              <p className="party-none" role="status">بيحمّل الحفلات…</p>
            ) : (
              <p className="party-none">{filter === 'active' ? 'مفيش حفلات نشطة دلوقتي' : filter === 'fav' ? '❤️ لسه مابتتابعش أي غرفة — ادخل غرفة ودوس «تابع»' : filter === 'mine' ? '🏠 لسه ماعندكش غرفة — افتح حفلتك من الزرار اللي فوق' : 'لسه مفيش حفلات مفتوحة. افتح حفلتك وادعي صحابك 🎉'}</p>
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
      <BottomNav />
      {findOpen && <RoomFind onClose={() => setFindOpen(false)} />}

      {partyOpen && <OpenPartySheet onClose={() => setPartyOpen(false)} showToast={showToast} />}
      {toast}
    </main>
  )
}
