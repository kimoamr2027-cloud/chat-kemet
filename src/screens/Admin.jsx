import { Suspense, lazy, useEffect, useState } from 'react'
import { TopupAdmin, Earnings } from '../components/Topup.jsx'
import BannersAdmin from '../components/BannersAdmin.jsx'
import { JackpotAdmin } from '../components/Jackpot.jsx'
import ServerAdmin from '../components/ServerAdmin.jsx'
import { Link, Navigate } from 'react-router-dom'
import { Back } from '../components/Icons.jsx'
import { Avatar, Crown, Tabs, useToast } from '../components/ui.jsx'
import { useAuth } from '../auth.jsx'
import { useUser } from '../dm.js'
import { colorIndex, useRooms, renameRoom, removeRoom, restoreRoom } from '../rooms.js'
import { ago } from '../notifs.js'
import FrameCatAdmin from '../components/FrameCatAdmin.jsx'
import { isAdminUid, useAdminList, appBan, appUnban, deleteReport, setMod } from '../roles.js'
import { useFilter, saveFilter, hasBadWord } from '../filter.js'
import { useMyStaff } from '../staff.js'
import { loadStats } from '../stats.js'
import RoomPhotoButton from '../components/RoomPhotoButton.jsx'
import { ar } from '../utils.js'
import { pb } from '../pb/client.js'
import { LIVE_PRO } from '../livePro.js'
import { useLives, liveBanned, endLive, setLiveBan } from '../live.js'
import { useStars, setStar } from '../stars.js'
const EmojiStudio = lazy(() => import('../components/EmojiStudio.jsx'))
const VGiftStudio = lazy(() => import('../components/VGiftStudio.jsx'))
const CustomEntryAdmin = lazy(() => import('../components/CustomEntryAdmin.jsx'))
const VipArtStudio = lazy(() => import('../components/VipArtStudio.jsx'))
const WelcomeAdmin = lazy(() => import('../components/welcome/WelcomeAdmin.jsx'))

function Name({ uid, fallback }) {
  const u = useUser(uid)
  return <>{u?.name || fallback || '...'}</>
}


const n = (x) => (x == null ? '—' : ar(x))

function Stats({ roles, full, perms = [] }) {
  const { rooms } = useRooms()
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [pick, setPick] = useState(null)
  const [growth, setGrowth] = useState(null)
  const refresh = () => {
    if (!rooms) return
    setBusy(true)
    loadStats(rooms).then(setData).catch(() => setData(null)).finally(() => setBusy(false))
    pb.send('/api/kemet/admin/growth', { method: 'GET' }).then(setGrowth).catch(() => setGrowth(null))
  }
  useEffect(refresh, [rooms?.length]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return <p className="empty">{busy || !rooms ? 'بيحسب الإحصائيات...' : 'مقدرناش نجيب الإحصائيات'}</p>

  const mods = new Set(Object.values(roles.mods || {}).flat()).size
  const max = Math.max(1, ...data.daily.map((d) => d.count))
  const roomMax = Math.max(1, ...data.rooms.map((r) => r.today))
  const shown = pick ?? 6
  const dayName = (d, i) => (i === 6 ? 'النهارده' : i === 5 ? 'أمس' : d.toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'short' }))

  return (
    <>
      {(full || perms.includes('finance')) && <Earnings />}
      {full && <ServerAdmin />}
      <div className="stat-grid">
        <div className="card stat"><span className="stat-label">الكل (أعضاء وزوار)</span><b className="stat-num">{n(data.members)}</b>
          <span className="stat-sub">{n(data.newToday)} جديد النهارده · {n(data.newWeek)} الأسبوع ده</span></div>
        {growth && <>
          <div className="card stat"><span className="stat-label">مسجّلين</span><b className="stat-num">{n(growth.members)}</b>
            <span className="stat-sub">{n(growth.membersToday)} جديد النهارده</span></div>
          <div className="card stat"><span className="stat-label">زوار</span><b className="stat-num">{n(growth.guests)}</b>
            <span className="stat-sub">{n(growth.guestsToday)} جديد النهارده</span></div>
          <div className="card stat"><span className="stat-label">🤝 سجّلوا بلينك دعوة</span><b className="stat-num">{n(growth.invites)}</b>
            <span className="stat-sub">{n(growth.invitesToday)} النهارده</span></div>
        </>}
        <div className="card stat"><span className="stat-label">متصلين دلوقتي</span><b className="stat-num stat-on">{n(data.online)}</b>
          <span className="stat-sub">في آخر 5 دقايق</span></div>
        <div className="card stat"><span className="stat-label">رسايل الغرف النهارده</span><b className="stat-num">{n(data.today)}</b>
          <span className="stat-sub">{n(data.daily.reduce((a, d) => a + d.count, 0))} في آخر 7 أيام</span></div>
        <div className="card stat"><span className="stat-label">بلاغات مفتوحة</span><b className={`stat-num ${data.reports ? 'stat-warn' : ''}`}>{n(data.reports)}</b>
          <span className="stat-sub">{n(data.bans)} محظور من التطبيق</span></div>
        <div className="card stat"><span className="stat-label">الغرف</span><b className="stat-num">{n(rooms.length)}</b>
          <span className="stat-sub">{n(mods)} مشرف</span></div>
      </div>

      <div className="card admin-card">
        <span className="row-title">رسايل الغرف — آخر 7 أيام</span>
        <span className="chart-readout">{dayName(data.daily[shown].day, shown)}: <b>{n(data.daily[shown].count)}</b> رسالة</span>
        <div className="bars" role="img" aria-label={`رسايل آخر 7 أيام: ${data.daily.map((d) => d.count).join('، ')}`}>
          {data.daily.map((d, i) => (
            <button key={i} type="button" className={`bar-col ${shown === i ? 'bar-on' : ''}`}
              onClick={() => setPick(i)} onMouseEnter={() => setPick(i)} aria-label={`${dayName(d.day, i)}: ${d.count} رسالة`}>
              <span className="bar-track"><span className="bar" style={{ height: `${Math.max(d.count ? 4 : 0, (d.count / max) * 100)}%` }} /></span>
              <span className="bar-day">{dayName(d.day, i)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="card admin-card">
        <span className="row-title">أنشط الغرف النهارده</span>
        {data.rooms.map((r) => (
          <div key={r.id} className="hbar">
            <span className="hbar-name">{r.name}</span>
            <span className="hbar-track"><span className="hbar-fill" style={{ width: `${(r.today / roomMax) * 100}%` }} /></span>
            <span className="hbar-val">{n(r.today)}</span>
          </div>
        ))}
      </div>

      <div className="card admin-card">
        <span className="row-title">أنشط الأعضاء النهارده</span>
        {data.topMembers.length === 0 && <span className="row-time">محدش كتب في الغرف النهارده لسه</span>}
        {data.topMembers.map((m, i) => (
          <Link key={m.uid} to={`/u/${m.uid}`} className="top-member">
            <span className="top-rank">{ar(i + 1)}</span>
            <span className="top-name">{m.name}</span>
            <span className="hbar-val">{n(m.count)} رسالة</span>
          </Link>
        ))}
      </div>

      <p className="admin-hint stat-foot">
        الرسايل الخاصة مش محسوبة، لأنها سرية بين الأعضاء وحتى الأدمن مايقدرش يشوفها.
        <br />آخر تحديث: {data.at.toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' })}
        <button type="button" className="pill-btn stat-refresh" onClick={refresh} disabled={busy}>{busy ? 'بيحسب...' : '↻ تحديث'}</button>
      </p>
    </>
  )
}

function Reports({ me, showToast }) {
  const reports = useAdminList('reports')
  const bans = useAdminList('bans')
  const banned = new Set((bans || []).map((b) => b.id))
  if (reports === null) return <p className="empty">بيحمّل...</p>
  if (!reports.length) return <p className="empty">مفيش بلاغات 🎉</p>
  return reports.map((r) => (
    <div key={r.id} className="card admin-card">
      <div className="admin-row">
        <Avatar text={(r.reportedName || '؟').charAt(0)} c={colorIndex(r.reported)} size={44} round />
        <div className="row-body">
          <span className="row-title">{r.reportedName || 'عضو'}</span>
          <span className="admin-reason">{r.reason}</span>
          <span className="row-time">بلّغ عنه <Name uid={r.reporter} /> · {ago(r.when)}</span>
        </div>
      </div>
      <div className="mod-tools">
        {banned.has(r.reported)
          ? <span className="status-muted">محظور من التطبيق</span>
          : <button type="button" className="pill-btn pill-danger" onClick={() => appBan(r.reported, r.reportedName, r.reason, me)
              .then(() => showToast(`اتحظر ${r.reportedName} من التطبيق`)).catch(() => showToast('حصلت مشكلة'))}>حظر من التطبيق</button>}
        {r.chatId?.startsWith('live:') && <Link to={`/live/${r.chatId.slice(5)}`} className="pill-btn pill-gold">🔴 بلاغ عن لايف</Link>}
        {r.chatId?.startsWith('post:') && <Link to={`/p/${r.chatId.slice(5)}`} className="pill-btn pill-gold">🏛 شوف البوست</Link>}
        <Link to={`/dm/${r.reported}`} className="pill-btn pill-link">كلّمه خاص</Link>
        <button type="button" className="pill-btn" onClick={() => deleteReport(r.id).then(() => showToast('اتشال البلاغ')).catch(() => showToast('حصلت مشكلة'))}>تجاهل</button>
      </div>
    </div>
  ))
}

function Mods({ roles, me, myName, showToast }) {
  const { rooms } = useRooms()
  return (
    <>
      <p className="admin-hint">علشان تعيّن مشرف: ادخل الغرفة ← دوس 👥 فوق ← «خليه مشرف» جنب اسمه.</p>
      {(rooms || []).map((room) => {
        const roomId = room.id
        const mods = roles.mods?.[roomId] || []
        return (
          <div key={roomId} className="card admin-card">
            <div className="row-line">
              <Link to={`/rooms/${roomId}`} className="row-title admin-room">{room.name}</Link>
              <span className="row-time">{mods.length ? `${mods.length} مشرف` : 'مفيش مشرفين'}</span>
            </div>
            {mods.map((uid) => (
              <div key={uid} className="admin-mod">
                <span><Name uid={uid} /></span>
                <button type="button" className="pill-btn" onClick={() => setMod(roomId, uid, false, me, myName, room.name)
                  .then(() => showToast('اتشال الإشراف')).catch(() => showToast('حصلت مشكلة'))}>شيل</button>
              </div>
            ))}
          </div>
        )
      })}
    </>
  )
}

function Rooms({ showToast }) {
  const { rooms, hidden } = useRooms()
  const [editing, setEditing] = useState(null)
  const [val, setVal] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [sureClear, setSureClear] = useState(null)
  const [clearing, setClearing] = useState(null)
  // امسح كل رسايل الغرفة (من غير ما تدخلها)
  const clear = (r) => {
    if (sureClear !== r.id) { setSureClear(r.id); return }
    setSureClear(null); setClearing(r.id)
    pb.send('/api/kemet/room/clear', { method: 'POST', body: { room: r.id } })
      .then((x) => showToast(`🗑 اتمسحت ${ar(x.deleted)} رسالة من «${r.name}»`)).catch(() => showToast('حصلت مشكلة، جرب تاني'))
      .finally(() => setClearing(null))
  }
  if (rooms === null) return <p className="empty">بيحمّل...</p>
  return (
    <>
      <p className="admin-hint">علشان تعمل غرفة جديدة: صفحة الغرف ← «+ غرفة جديدة».</p>
      {rooms.map((r) => (
        <div key={r.id} className="card admin-card">
          {editing === r.id ? (
            <form className="admin-rename" onSubmit={(e) => {
              e.preventDefault()
              if (!val.trim()) return
              setEditing(null)
              renameRoom(r.id, val).then(() => showToast('اتغيّر الاسم')).catch(() => showToast('حصلت مشكلة'))
            }}>
              <input className="input" value={val} maxLength={30} onChange={(e) => setVal(e.target.value)} autoFocus />
              <button type="submit" className="pill-btn pill-gold">حفظ</button>
              <button type="button" className="pill-btn" onClick={() => setEditing(null)}>إلغاء</button>
            </form>
          ) : (
            <div className="row-line">
              <Link to={`/rooms/${r.id}`} className="row-title admin-room admin-room-name">
                <Avatar text={r.name.replace(/^غرفة /, '').replace(/^ال/, '').charAt(0)} c={(r.order || 1) - 1} size={36} src={r.photo || undefined} />
                {r.name}
              </Link>
              <div className="mod-tools admin-room-tools">
                <button type="button" className="pill-btn" onClick={() => { setEditing(r.id); setVal(r.name) }}>تغيير الاسم</button>
                <button type="button" className="pill-btn pill-danger" onClick={() => {
                  if (confirm !== r.id) { setConfirm(r.id); return }
                  setConfirm(null)
                  removeRoom(r.id).then(() => showToast(`اتمسحت «${r.name}» — تقدر ترجّعها من «الغرف الممسوحة» تحت`)).catch(() => showToast('حصلت مشكلة'))
                }}>{confirm === r.id ? 'متأكد؟' : 'مسح'}</button>
              </div>
            </div>
          )}
          {editing !== r.id && (
            <div className="mod-tools">
              <RoomPhotoButton room={r} showToast={showToast} />
              <button type="button" className="pill-btn pill-danger" disabled={clearing === r.id} onClick={() => clear(r)}>
                {clearing === r.id ? 'بيمسح...' : sureClear === r.id ? 'متأكد؟ دوس تاني' : '🗑 امسح الرسايل'}
              </button>
            </div>
          )}
        </div>
      ))}
      {hidden?.length > 0 && (
        <>
          <h3 className="admin-sub">🗑 الغرف الممسوحة</h3>
          <p className="admin-hint">الغرف دي مش ظاهرة لحد، ورسايلها لسه محفوظة. «رجّعها» بترجّعها زي ما كانت.</p>
          {hidden.map((r) => (
            <div key={r.id} className="card admin-card">
              <div className="row-line">
                <span className="row-title admin-room admin-room-name">
                  <Avatar text={r.name.replace(/^غرفة /, '').replace(/^ال/, '').charAt(0)} c={(r.order || 1) - 1} size={36} src={r.photo || undefined} />
                  {r.name}
                </span>
                <button type="button" className="pill-btn pill-gold" onClick={() => restoreRoom(r.id)
                  .then(() => showToast(`رجعت «${r.name}» 🎉`)).catch(() => showToast('حصلت مشكلة'))}>رجّعها</button>
              </div>
            </div>
          ))}
        </>
      )}
    </>
  )
}

// 🔴 اللايفات الشغالة (تقفل أي واحد) + المضيفين المعتمدين
function LiveOpsHistory() {
  const [recent, setRecent] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    const refresh = () => pb.send('/api/kemet/live/operations', { requestKey: null })
      .then(({ recent }) => { if (active) { setRecent(recent); setFailed(false) } })
      .catch(() => { if (active) setFailed(true) })
    refresh()
    const timer = setInterval(() => { if (!document.hidden) refresh() }, 30000)
    return () => { active = false; clearInterval(timer) }
  }, [])
  return <section>
    <h3 className="admin-sub">آخر البثوث المنتهية</h3>
    {failed && <p role="alert">تعذّر تحميل سجل البثوث</p>}
    {!failed && recent?.length === 0 && <p className="empty">مفيش بثوث منتهية</p>}
    {recent?.map((session) => <article className="card admin-card" key={session.id}>
      <b><bdi>{session.title}</bdi> · <bdi>{session.hostName}</bdi></b>
      <p>{new Date(session.endAt).toLocaleString('ar-EG')} · {Math.floor(session.duration / 60000)} دقيقة</p>
      <small>{session.reason === 'reports' ? 'انتهى بعد بلاغات' : session.reason === 'auto' ? 'انتهى بعد انقطاع المضيف' : session.reason === 'host' ? 'أنهاه المضيف' : 'انتهى'} · {session.reports} بلاغ{session.peak !== null && ` · أعلى عدد مرصود ${session.peak}`}</small>
    </article>)}
  </section>
}

function LiveAdmin({ showToast }) {
  const lives = useLives()
  const [hosts, setHosts] = useState(null)
  const load = () => liveBanned().then(setHosts).catch(() => setHosts([]))
  useEffect(() => { load() }, [])
  return (
    <>
      <p className="admin-hint">أي عضو مسجّل يقدر يفتح لايف (18 سنة وفوق، وحسابه عدّى 3 أيام، ووافق على القواعد). 3 بلاغات من أعضاء مختلفين بتقفل اللايف وتمنع صاحبه يوم. علشان تمنع حد على طول: افتح بروفايله ← «⛔ امنعه من اللايف».</p>
      <h3 className="admin-sub">🔴 شغال دلوقتي</h3>
      {lives?.length === 0 && <p className="empty">مفيش لايف دلوقتي</p>}
      {lives?.map((l) => (
        <div key={l.id} className="card admin-card">
          <div className="row-line">
            <Link to={`/live/${l.id}`} className="row-title">{l.title} · {l.hostName}</Link>
            <span className="row-time">👁 {ar(l.viewers || 0)}</span>
          </div>
          <div className="mod-tools">
            <button type="button" className="pill-btn pill-danger" onClick={() => endLive(l.id).then(() => showToast('اتقفل اللايف')).catch(() => showToast('حصلت مشكلة'))}>⛔ اقفل اللايف</button>
          </div>
        </div>
      ))}
      {LIVE_PRO && <LiveOpsHistory />}
      <h3 className="admin-sub">⛔ الممنوعين من اللايف</h3>
      {hosts?.length === 0 && <p className="empty">مفيش حد ممنوع</p>}
      {hosts?.map((h) => (
        <div key={h.uid} className="card admin-card">
          <div className="row-line">
            <Link to={`/u/${h.uid}`} className="row-title">{h.name}</Link>
            <span className="row-time">{h.until > Date.now() + 365 * 86400000 ? 'على طول' : `لحد ${new Date(h.until).toLocaleString('ar-EG-u-nu-latn', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}`}</span>
          </div>
          <div className="mod-tools">
            <button type="button" className="pill-btn" onClick={() => setLiveBan(h.uid, false).then(() => { showToast('✅ رجعله اللايف'); load() }).catch(() => showToast('حصلت مشكلة'))}>رجّعله اللايف</button>
          </div>
        </div>
      ))}
    </>
  )
}

// ⭐ المشاهير: ضيف برقم العضو (ID) — بيقدروا يستقبلوا هدايا المشاهير وياخدوا ٤٠٪ من تمنها
function StarsAdmin({ showToast }) {
  const { list } = useStars()
  const [num, setNum] = useState('')
  const [busy, setBusy] = useState(false)
  const add = (e) => {
    e.preventDefault()
    const n = parseInt(num.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10)
    if (!(n > 0)) return showToast('اكتب رقم العضو (ID)')
    setBusy(true)
    setStar({ num: n, on: true }).then((r) => { showToast(`⭐ ${r.name} بقى مشهور`); setNum('') }).catch((er) => showToast(er?.response?.message || 'حصلت مشكلة')).finally(() => setBusy(false))
  }
  return (
    <>
      <p className="admin-hint">المشاهير بيستقبلوا «هدايا المشاهير» (تاب ⭐ في لوحة الهدايا) وبياخدوا 40٪ من تمنها، وبيظهر جنب اسمهم ⭐ مشهور. أي حد فاتح لايف بيبقى مشهور تلقائي طول ما اللايف شغال.</p>
      <form className="admin-row" onSubmit={add}>
        <input inputMode="numeric" value={num} onChange={(e) => setNum(e.target.value)} placeholder="رقم العضو (ID)" maxLength={9} />
        <button type="submit" className="pill-btn pill-gold" disabled={busy}>⭐ ضيف</button>
      </form>
      {list.length === 0 && <p className="empty">لسه مفيش مشاهير</p>}
      {list.map((x) => (
        <div key={x.uid} className="card admin-card">
          <div className="row-line">
            <Link to={`/u/${x.uid}`} className="row-title">⭐ {x.name}</Link>
            <span className="row-time" dir="ltr">ID {x.num}</span>
          </div>
          <div className="mod-tools">
            <button type="button" className="pill-btn pill-danger" onClick={() => setStar({ uid: x.uid, on: false }).then(() => showToast('اتشال من المشاهير')).catch(() => showToast('حصلت مشكلة'))}>شيله</button>
          </div>
        </div>
      ))}
    </>
  )
}

function Words({ showToast }) {
  const words = useFilter()
  const [val, setVal] = useState('')
  const [test, setTest] = useState('')
  function save(list, msg) {
    saveFilter(list).then(() => showToast(msg)).catch(() => showToast('حصلت مشكلة'))
  }
  function add(e) {
    e.preventDefault()
    const parts = val.split(/[،,\n]/).map((w) => w.trim()).filter(Boolean)
    if (!parts.length) return
    setVal('')
    save([...words, ...parts], parts.length > 1 ? `اتضافت ${parts.length} كلمات` : 'الكلمة اتضافت')
  }
  return (
    <>
      <p className="admin-hint">
        أي رسالة فيها كلمة من دول مش هتتبعت (في الغرف والخاص). الفلتر بيمسك المطّ (كـــلمة)، والمسافات بين الحروف،
        واختلاف ا/أ/إ و ه/ة و ي/ى، والبدايات زي «يا» و«ال». تقدر تكتب كذا كلمة مفصولين بفاصلة.
      </p>
      <form className="card admin-card words-add" onSubmit={add}>
        <input className="input" placeholder="كلمة ممنوعة..." value={val} onChange={(e) => setVal(e.target.value)} />
        <button type="submit" className="pill-btn pill-gold">إضافة</button>
      </form>
      <div className="card admin-card">
        <span className="row-time">{words.length ? `${words.length} كلمة ممنوعة` : 'مفيش كلمات ممنوعة لسه'}</span>
        <div className="words">
          {words.map((w) => (
            <span key={w} className="word-chip">
              {w}
              <button type="button" aria-label={`شيل ${w}`} onClick={() => save(words.filter((x) => x !== w), 'الكلمة اتشالت')}>✕</button>
            </span>
          ))}
        </div>
      </div>
      <div className="card admin-card">
        <span className="row-title">جرّب الفلتر</span>
        <input className="input" placeholder="اكتب رسالة تجريبية..." value={test} onChange={(e) => setTest(e.target.value)} />
        {test.trim() && (hasBadWord(test, words)
          ? <span className="status-muted">🚫 الرسالة دي هتتمنع</span>
          : <span className="status-on">✓ الرسالة دي هتتبعت عادي</span>)}
      </div>
    </>
  )
}

function Bans({ showToast }) {
  const bans = useAdminList('bans')
  if (bans === null) return <p className="empty">بيحمّل...</p>
  if (!bans.length) return <p className="empty">مفيش حد محظور من التطبيق</p>
  return bans.map((b) => (
    <div key={b.id} className="card admin-card">
      <div className="admin-row">
        <Avatar text={(b.name || '؟').charAt(0)} c={colorIndex(b.id)} size={44} round />
        <div className="row-body">
          <span className="row-title">{b.name || 'عضو'}</span>
          {b.reason && <span className="admin-reason">{b.reason}</span>}
          <span className="row-time">{ago(b.when)}</span>
        </div>
        <button type="button" className="pill-btn" onClick={() => appUnban(b.id).then(() => showToast(`اتلغى حظر ${b.name}`)).catch(() => showToast('حصلت مشكلة'))}>إلغاء الحظر</button>
      </div>
    </div>
  ))
}

// سجل الأخطاء: أي غلط حصل عند الأعضاء (آخر ١٠٠)
function DiagLog({ showToast }) {
  const [list, setList] = useState(null)
  const load = () => pb.send('/api/kemet/diag', { method: 'GET' }).then((r) => setList(r.list)).catch(() => setList([]))
  useEffect(() => { load() }, [])
  if (list === null) return <p className="empty">بيحمّل...</p>
  const phone = (ua) => (/iPhone|iPad/.test(ua) ? '🍎 آيفون' : /Android/.test(ua) ? '🤖 أندرويد' : '💻 كمبيوتر') + (/CriOS|Chrome/.test(ua) && !/Edg/.test(ua) ? ' · Chrome' : /Safari/.test(ua) ? ' · Safari' : '')
  return (
    <>
      <p className="admin-hint">أي غلط بيحصل عند الأعضاء بيتسجّل هنا (من غير رسايلهم). لو لقيت حاجة بتتكرر ابعتها للمطوّر. الأقدم من 14 يوم بيتمسح لوحده.</p>
      {list.length === 0 ? <p className="empty">مفيش أخطاء 🎉</p> : (
        <>
          {list.map((d) => (
            <div key={d.id} className="card admin-card diag-row">
              <span className="row-title">{d.where}</span>
              <span className="diag-msg" dir="ltr">{d.msg}{d.info ? ` · ${d.info}` : ''}</span>
              <span className="row-time">{d.name || 'عضو'} · {phone(d.ua)} · {ago(new Date(String(d.created).replace(' ', 'T')))}</span>
            </div>
          ))}
          <button type="button" className="btn-outline" onClick={() => pb.send('/api/kemet/diag', { method: 'DELETE' }).then(() => { setList([]); showToast('اتمسح السجل') }).catch(() => showToast('حصلت مشكلة'))}>🗑 امسح السجل</button>
        </>
      )}
    </>
  )
}

// التابات اللي ينفع تتدي لفريق الإدارة من مركز القيادة (الباقي للأدمن الكامل بس)
const ALL_TABS = [['stats', 'الإحصائيات'], ['topups', '💳 الشحن'], ['reports', 'البلاغات'], ['rooms', 'الغرف'], ['live', '🔴 اللايف'], ['stars', '⭐ المشاهير'], ['banners', '🎉 البانرات'], ['jackpot', '⚡ الجاكبوت'], ['framecat', '👑 الإطارات'], ['emoji', '🗿 الإيموشنات'], ['vgift', '🦁 هدايا الفيديو'], ['centry', '🎬 دخلة خاصة'], ['vipart', '👑 قطع VIP'], ['welcome', '🎁 الترحيب والمكافآت'], ['mods', 'المشرفين'], ['words', 'الكلمات الممنوعة'], ['bans', 'المحظورين'], ['diag', '🐞 سجل الأخطاء']]
const TAB_PERM = { stats: 'stats', topups: 'topup', reports: 'reports', bans: 'ban', emoji: 'content', vgift: 'content', centry: 'content', vipart: 'content', diag: 'diag', live: 'live', stars: 'stars', banners: 'banners', words: 'words' }

export default function Admin() {
  const { user, profile, roles } = useAuth()
  const staff = useMyStaff(user?.uid)
  const [tab, setTab] = useState(() => (new URLSearchParams(window.location.hash.split('?')[1] || '').get('tab') === 'banners' ? 'banners' : 'stats'))
  const [toast, showToast] = useToast()
  // على الكمبيوتر: اللوحة بتتفرد على عرض الشاشة (الكلاس بيتشال لما تخرج منها)
  useEffect(() => { document.body.classList.add('admin-wide'); return () => document.body.classList.remove('admin-wide') }, [])
  const full = roles.loaded && isAdminUid(roles, user.uid)
  if (!roles.loaded || (!full && !staff.loaded)) return <main className="screen" />
  const tabs = full ? ALL_TABS : ALL_TABS.filter(([k]) => staff.perms.includes(TAB_PERM[k]))
  if (!tabs.length) return <Navigate to="/settings" replace />
  if (!tabs.some(([k]) => k === tab)) { setTimeout(() => setTab(tabs[0][0])); return <main className="screen" /> }

  return (
    <main className="screen admin-screen">
      <header className="head head-col head-tight">
        <div className="head-row">
          <Link to="/settings" aria-label="رجوع" className="icon-btn"><Back /></Link>
          <h1 className="h-mid admin-title"><Crown size={22} />لوحة الأدمن</h1>
        </div>
        <div className="tabs-pad">
          <Tabs tabs={tabs} value={tab} onChange={setTab} />
        </div>
      </header>
      <div className="kemet-bg list list-tight admin-main">
        {tab === 'stats' && <Stats roles={roles} full={full} perms={staff.perms} />}
        {tab === 'topups' && <TopupAdmin showToast={showToast} />}
        {tab === 'reports' && <Reports me={user.uid} showToast={showToast} />}
        {tab === 'framecat' && <FrameCatAdmin showToast={showToast} />}
        {tab === 'emoji' && <Suspense fallback={<p className="empty">بيحمّل...</p>}><EmojiStudio showToast={showToast} /></Suspense>}
        {tab === 'vgift' && <Suspense fallback={<p className="empty">بيحمّل...</p>}><VGiftStudio showToast={showToast} /></Suspense>}
        {tab === 'centry' && <Suspense fallback={<p className="empty">بيحمّل...</p>}><CustomEntryAdmin showToast={showToast} /></Suspense>}
        {tab === 'vipart' && <Suspense fallback={<p className="empty">بيحمّل...</p>}><VipArtStudio showToast={showToast} /></Suspense>}
        {tab === 'welcome' && <Suspense fallback={<p className="empty">بيحمّل...</p>}><WelcomeAdmin showToast={showToast} /></Suspense>}
        {tab === 'mods' && <Mods roles={roles} me={user.uid} myName={profile.name} showToast={showToast} />}
        {tab === 'rooms' && <Rooms showToast={showToast} />}
        {tab === 'live' && <LiveAdmin showToast={showToast} />}
        {tab === 'stars' && <StarsAdmin showToast={showToast} />}
        {tab === 'banners' && <BannersAdmin showToast={showToast} />}
        {tab === 'jackpot' && <JackpotAdmin showToast={showToast} />}
        {tab === 'words' && <Words showToast={showToast} />}
        {tab === 'bans' && <Bans showToast={showToast} />}
        {tab === 'diag' && <DiagLog showToast={showToast} />}
      </div>
      {toast}
    </main>
  )
}
