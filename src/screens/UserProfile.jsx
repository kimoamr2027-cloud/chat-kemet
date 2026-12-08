import { useEffect, useState } from 'react'
import { recordVisit, useFriends, friendState, friendAct } from '../social.js'
import { isBot } from '../bots.js'
import { CoupleDuo } from '../components/ProfileHero.jsx'
import { ProfileV3Head, ProfileTabs, MoreSheet, GiftWall } from '../components/ProfileV3.jsx'
import { SupPodium } from '../components/Supporters.jsx'
import { pb } from '../pb/client.js'
import { setLiveBan } from '../live.js'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Back, Chat, User } from '../components/Icons.jsx'
import { useToast } from '../components/ui.jsx'
import { useFollowStats, followUser } from '../follow.js'
import { FollowListSheet } from '../components/Follow.jsx'
import { useAuth } from '../auth.jsx'
import { useUser } from '../dm.js'
import { usePhotos } from '../media.js'
import { useUserPresence } from '../presence.js'
import { ago } from '../notifs.js'
import { useRooms } from '../rooms.js'
import { isAdminUid, appBan, appUnban, useAdminList } from '../roles.js'
import { useVip, grantVip, VIP_LEVELS, vipVars } from '../vip.js'
import { ar } from '../utils.js'
import { GiftButton } from '../components/Coins.jsx'
import { RingButton } from '../components/Perks.jsx'
import { CoupleGiftWall } from '../components/CoupleGifts.jsx'
import { useQuizTitles, nextTitle } from '../titles.js'

// بروفايل أي عضو
export default function UserProfile() {
  const { uid } = useParams()
  const navigate = useNavigate()
  const { user, profile, roles } = useAuth()
  const person = useUser(uid)
  const photos = usePhotos(uid) || []
  const seen = useUserPresence(uid)
  const online = seen.online
  const { rooms } = useRooms()
  const [view, setView] = useState(null)
  const [more, setMore] = useState(false)
  useEffect(() => setMore(false), [uid])
  const [toast, showToast] = useToast()
  const me = uid === user.uid
  // زيارة البروفايل (لصاحبه يشوف مين زاره)
  useEffect(() => { if (uid && !me) recordVisit(uid) }, [uid, me])
  const friends = useFriends(user.uid)
  const fstate = friendState(friends, uid)
  const [fbusy, setFbusy] = useState(false)
  const fact = (action, ok) => { setFbusy(true); friendAct(uid, action).then(() => ok && showToast(ok)).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة، جرب تاني')).finally(() => setFbusy(false)) }
  const iAdmin = isAdminUid(roles, user.uid)
  const admin = isAdminUid(roles, uid)
  // 👥 المتابعة
  const [fs, setFs, reloadFs] = useFollowStats({ u: uid })
  const [folBusy, setFolBusy] = useState(false)
  const [folList, setFolList] = useState(null) // 'followers' | 'following'
  async function toggleFollow() {
    const on = !fs?.me
    setFolBusy(true)
    setFs((s) => s && { ...s, me: on, followers: s.followers + (on ? 1 : -1) })
    try { await followUser(uid, on); showToast(on ? `👥 بقيت متابع ${name} — هيجيلك إشعار لما يفتح حفلة أو لايف` : 'لغيت المتابعة') } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة'); reloadFs() }
    setFolBusy(false)
  }
  const { t: quizPts } = useQuizTitles()
  const [gifts, setGifts] = useState(null)
  useEffect(() => { pb.send(`/api/kemet/giftwall?uid=${encodeURIComponent(uid)}`, { method: 'GET', requestKey: null }).then((l) => setGifts((l || []).reduce((a, x) => a + x.n, 0))).catch(() => setGifts(0)) }, [uid])

  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/rooms'))

  if (person === null) {
    return (
      <main className="screen">
        <header className="head head-row">
          <button type="button" aria-label="رجوع" className="icon-btn" onClick={back}><Back /></button>
          <h1 className="h-small">البروفايل</h1>
        </header>
        <p className="empty">العضو ده مش موجود.</p>
      </main>
    )
  }

  const name = person?.name || '...'
  const pts = quizPts[uid] || 0
  const next = nextTitle(pts)
  // الغرفة اللي هو فيها دلوقتي (لو ظاهرة)
  const seenRoom = seen.room ? (rooms || []).find((r) => r.id === seen.room) : null
  const modRooms = (rooms || []).filter((r) => (roles.mods?.[r.id] || []).includes(uid))

  const friendBtn = !me && !isBot(uid) && (
    fstate === 'ok' ? <button type="button" className="btn-outline profile-btn" disabled={fbusy} onClick={() => { if (window.confirm(`تشيل ${name} من أصحابك؟`)) fact('remove', 'اتشال من أصحابك') }}>✅ صاحبك</button>
    : fstate === 'sent' ? <button type="button" className="btn-outline profile-btn" disabled={fbusy} onClick={() => fact('remove', 'اتلغى الطلب')}>⏳ إلغاء طلب الصداقة</button>
    : fstate === 'got' ? <button type="button" className="btn-primary profile-btn" disabled={fbusy} onClick={() => fact('accept', `🎉 بقيت صاحب ${name}`)}>🤝 قبول الصداقة</button>
    : <button type="button" className="btn-outline profile-btn" disabled={fbusy} onClick={() => fact('add', '🤝 بعتنا طلب الصداقة')}>🤝 أضف صديق</button>
  )
  const status = (
    <span className={`pv3-status ${online ? 'on' : ''}`}>
      {online ? <><span className="green-dot" /> متصل الآن{seenRoom && <> · في <Link to={`/rooms/${seenRoom.id}`}>{seenRoom.name}</Link></>}</>
        : seen.at ? `آخر ظهور ${ago(new Date(seen.at))}` : 'مش متصل دلوقتي'}
    </span>
  )
  // ✨ نبذة: الألقاب والإشراف والصور
  const about = (
    <>
      {pts > 0 && (
        <div className="pv3-card">
          <h4>❓ مسابقة كيمت <small>{ar(pts)} {pts === 1 ? 'نقطة' : pts === 2 ? 'نقطتين' : 'نقطة'}</small></h4>
          {next ? (
            <>
              <div className="title-bar"><i style={{ width: `${Math.round((pts / next.min) * 100)}%` }} /></div>
              <small className="pv3-sub">اللقب الجاي: {next.icon} {next.name} — {me ? 'فاضلّك' : 'فاضله'} {ar(next.min - pts)} {next.min - pts === 1 ? 'نقطة' : 'نقط'}</small>
            </>
          ) : <small className="pv3-sub">☥ وصل لأعلى لقب في المسابقة</small>}
        </div>
      )}
      {modRooms.length > 0 && <div className="pv3-card"><h4>🛡 الإشراف</h4><div className="pv3-pills">{modRooms.map((r) => <Link key={r.id} to={`/rooms/${r.id}`}>🛡 {r.name}</Link>)}</div></div>}
      <div className="pv3-card">
        <h4>📷 الصور {photos.length > 0 && <small>{ar(photos.length)}</small>}</h4>
        {photos.length ? (
          <div className="photo-grid">
            {photos.map((ph) => <button key={ph.id} type="button" className="photo photo-btn" onClick={() => setView(ph.src)}><img src={ph.src} alt="صورة" /></button>)}
          </div>
        ) : <p className="pv3-empty">{me ? 'ضيف صورك من «تعديل البروفايل»' : 'مفيش صور لسه'}</p>}
      </div>
    </>
  )

  return (
    <main className="screen pv3-screen">
      <div className="scroll pv3-page">
        <ProfileV3Head uid={uid} person={person} mine={me} online={online} showToast={showToast} onBack={back}
          onMenu={!me && <button type="button" className="pv3-round" aria-label="أكتر" onClick={() => setMore(true)}>⋯</button>}
          badge={admin ? '👑 ' : ''}
          extra={status}
          stats={[
            [fs ? ar(fs.followers) : '…', 'المتابعين', () => setFolList('followers')],
            [fs ? ar(fs.following) : '…', 'بيتابع', () => setFolList('following')],
            [gifts === null ? '…' : ar(gifts), 'هدايا'],
          ]}
        />
        {folList && <FollowListSheet uid={uid} kind={folList} name={name} onClose={() => setFolList(null)} />}

        <div className={`pv3-acts ${me ? 'pv3-acts2' : ''}`}>
          {me
            ? <><Link to="/profile" className="pv3-btn pv3-gold"><User size={19} />تعديل البروفايل</Link><Link to="/me" className="pv3-btn">👤 صفحتي</Link></>
            : <>
              <Link to={`/dm/${uid}`} className="pv3-btn pv3-gold"><Chat size={19} />رسالة خاصة</Link>
              {fs && !isBot(uid) ? <button type="button" className={`pv3-btn ${fs.me ? 'on' : ''}`} disabled={folBusy} onClick={toggleFollow}>{fs.me ? '✓ بتتابعه' : '➕ متابعة'}</button> : <span />}
              <button type="button" className="pv3-btn pv3-sq" aria-label="أكتر" onClick={() => setMore(true)}>⋯</button>
            </>}
        </div>

        <ProfileTabs start="gifts" tabs={[
          ['about', '✨ نبذة', about],
          ['gifts', '🎁 الهدايا', <GiftWall key="g" uid={uid} name={name} mine={me} />],
          ['couple', '💞 الكابل', <CoupleDuo key="c" uid={uid} person={person} mine={me} noSup showToast={showToast}><CoupleGiftWall inDuo uid={uid} name={name} /></CoupleDuo>],
          ['sups', '👑 الداعمين', <div key="s" className="pv3-card pv3-sups"><SupPodium uid={uid} mine={me} /></div>],
        ]} />

        <MoreSheet open={more} onClose={() => setMore(false)}>
          <h2 className="sheet-title">{name}</h2>
          {friendBtn}
          <RingButton uid={uid} name={name} showToast={showToast} />
          {iAdmin && !me && <GiftButton uid={uid} name={name} showToast={showToast} />}
          {iAdmin && !me && <AdminVip uid={uid} name={name} showToast={showToast} />}
          {iAdmin && !me && !isBot(uid) && (
            <button type="button" className="btn-outline profile-btn" onClick={() => {
              const banned = (person?.liveBan || 0) > Date.now()
              setLiveBan(uid, !banned).then(() => showToast(banned ? `✅ ${name} يقدر يفتح لايف تاني` : `⛔ ${name} اتمنع من اللايف`)).catch(() => showToast('حصلت مشكلة'))
            }}>
              {(person?.liveBan || 0) > Date.now() ? '✅ رجّعله اللايف' : '⛔ امنعه من اللايف'}
            </button>
          )}
          {iAdmin && !me && !admin && <AdminBan uid={uid} name={name} me={user.uid} showToast={showToast} />}
        </MoreSheet>
      </div>

      {view && <div className="viewer" role="dialog" onClick={() => setView(null)}><img src={view} alt="صورة" /></div>}
      {toast}
    </main>
  )
}

// الأدمن يدّي أو يشيل VIP (ببلاش)
function AdminVip({ uid, name, showToast }) {
  const lv = useVip(uid)
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState(lv || 1)
  const [days, setDays] = useState(30)
  const save = (level) => grantVip(uid, level, days).then(() => { showToast(level ? `👑 ${name} بقى VIP ${VIP_LEVELS[level - 1].name}` : `اتشال الـ VIP من ${name}`); setOpen(false) }).catch(() => showToast('حصلت مشكلة'))
  if (!open) return <button type="button" className="btn-outline" onClick={() => setOpen(true)}>👑 {lv ? `VIP ${VIP_LEVELS[lv - 1].name} — غيّر` : 'خليه VIP'}</button>
  return (
    <div className="vip-admin">
      <div className="vip-admin-lv">{VIP_LEVELS.map((l) => <button key={l.level} type="button" className={pick === l.level ? 'on' : ''} style={vipVars(l.level)} onClick={() => setPick(l.level)}>{l.icon} {l.name}</button>)}</div>
      <div className="vip-admin-days">{[[30, 'شهر'], [90, '٣ شهور'], [3650, 'على طول']].map(([d, t]) => <button key={d} type="button" className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{t}</button>)}</div>
      <div className="vip-admin-act">
        <button type="button" className="btn-primary" onClick={() => save(pick)}>حفظ</button>
        {lv > 0 && <button type="button" className="btn-outline" onClick={() => save(0)}>شيل الـ VIP</button>}
        <button type="button" className="btn-outline" onClick={() => setOpen(false)}>إلغاء</button>
      </div>
    </div>
  )
}

function AdminBan({ uid, name, me, showToast }) {
  const bans = useAdminList('bans')
  const banned = (bans || []).some((b) => b.id === uid)
  return banned
    ? <button type="button" className="btn-outline" onClick={() => appUnban(uid).then(() => showToast(`اتلغى حظر ${name}`)).catch(() => showToast('حصلت مشكلة'))}>إلغاء الحظر من التطبيق</button>
    : <button type="button" className="btn-outline danger-text" onClick={() => appBan(uid, name, '', me).then(() => showToast(`اتحظر ${name} من التطبيق`)).catch(() => showToast('حصلت مشكلة'))}>حظر من التطبيق</button>
}
