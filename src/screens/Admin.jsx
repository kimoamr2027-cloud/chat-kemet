import GameEconomyAdmin from '../components/GameEconomyAdmin.jsx'
import LuckEconomyAdmin from '../components/LuckEconomyAdmin.jsx'
import { Suspense, lazy, useEffect, useState } from 'react'
import { TopupAdmin, Earnings } from '../components/Topup.jsx'
import BannersAdmin from '../components/BannersAdmin.jsx'
import { JackpotAdmin } from '../components/Jackpot.jsx'
import BroadcastAdmin from '../components/BroadcastAdmin.jsx'
import ShopCatAdmin from '../components/ShopCatAdmin.jsx'
import { GameCenterAdmin } from '../gamecenter/GameCenterAdmin.jsx'
import GemsAdmin from '../components/GemsAdmin.jsx'
import LevelsAdmin from '../components/LevelsAdmin.jsx'
import PkAdmin from '../components/PkAdmin.jsx'
import MembersAdmin from '../components/MembersAdmin.jsx'
import RoomsAdmin from '../components/RoomsAdmin.jsx'
import DiceAdmin from '../components/DiceAdmin.jsx'
import FamiliesAdmin from '../components/FamiliesAdmin.jsx'
import ServerAdmin from '../components/ServerAdmin.jsx'
import { Link, Navigate } from 'react-router-dom'
import { Back } from '../components/Icons.jsx'
import { Avatar, Crown, useToast } from '../components/ui.jsx'
import { useAuth } from '../auth.jsx'
import { useUser } from '../dm.js'
import { colorIndex, useRooms } from '../rooms.js'
import { ago } from '../notifs.js'
import { isAdminUid, useAdminList, appBan, appUnban, deleteReport, setMod, reloadReports } from '../roles.js'
import { useMyStaff } from '../staff.js'
import { loadStats } from '../stats.js'
import { ar } from '../utils.js'
import { pb } from '../pb/client.js'
import { LIVE_PRO } from '../livePro.js'
import { useLives, liveBanned, endLive, setLiveBan } from '../live.js'
import { useStars, setStar } from '../stars.js'
const EmojiStudio = lazy(() => import('../components/EmojiStudio.jsx'))
const VGiftStudio = lazy(() => import('../components/VGiftStudio.jsx'))
const VipCenter = lazy(() => import('../components/VipCenter.jsx'))
const WelcomeAdmin = lazy(() => import('../components/welcome/WelcomeAdmin.jsx'))
const WithdrawAdmin = lazy(() => import('../components/WithdrawAdmin.jsx'))
const GuardAdmin = lazy(() => import('../components/GuardAdmin.jsx'))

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

// 🚩 البلاغات متجمعة لكل عضو: كل البلاغات عليه في كارت واحد، ومنه تفتح ملفه أو تحظره أو تقفل البلاغات بملاحظة
function Reports({ me, showToast, onOpenMember }) {
  const reports = useAdminList('reports')
  const bans = useAdminList('bans')
  const [open, setOpen] = useState({})
  const banned = new Set((bans || []).map((b) => b.id))
  if (reports === null) return <p className="empty">بيحمّل...</p>
  if (!reports.length) return <p className="empty">مفيش بلاغات 🎉</p>
  const groups = []
  const by = new Map()
  for (const r of reports) {
    let g = by.get(r.reported)
    if (!g) { g = { uid: r.reported, name: r.reportedName || 'عضو', list: [], reporters: new Set() }; by.set(r.reported, g); groups.push(g) }
    g.list.push(r); g.reporters.add(r.reporter)
  }
  groups.sort((a, b) => b.reporters.size - a.reporters.size || b.list.length - a.list.length)
  const close = (g) => {
    const note = window.prompt(`قفل ${g.list.length} بلاغ على ${g.name}\nاكتب عملت إيه (مثلاً: اتكلمت معاه / اتحظر / البلاغ مش صح):`) || ''
    if (!note.trim()) return
    pb.send('/api/kemet/admin/reports/close', { method: 'POST', body: { uid: g.uid, note } })
      .then((r) => { showToast(`اتقفل ${r.n} بلاغ ✓`); reloadReports() }).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
  }
  return (
    <>
      <p className="admin-hint">البلاغات متجمعة لكل عضو، والأول اللي بلّغ عنه ناس أكتر. «اتعامل معاه» بيقفل كل البلاغات عليه، وبيتسجل اللي كتبته في ملفه.</p>
      {groups.map((g) => {
        const shown = open[g.uid] ? g.list : g.list.slice(0, 3)
        return (
          <div key={g.uid} className="card admin-card">
            <div className="admin-row">
              <Avatar text={g.name.charAt(0)} c={colorIndex(g.uid)} size={44} round />
              <div className="row-body">
                <span className="row-title">{g.name} {banned.has(g.uid) && <span className="status-muted">· محظور</span>}</span>
                <span className="row-time">🚩 {g.list.length} بلاغ من {g.reporters.size} {g.reporters.size === 1 ? 'شخص' : 'أشخاص'} · آخر بلاغ {ago(g.list[0].when)}</span>
              </div>
            </div>
            {shown.map((r) => (
              <div key={r.id} className="admin-reason">
                «{r.reason}» · <Name uid={r.reporter} /> · {ago(r.when)}
                {r.chatId?.startsWith('live:') && <> · <Link to={`/live/${r.chatId.slice(5)}`}>🔴 اللايف</Link></>}
                {r.chatId?.startsWith('post:') && <> · <Link to={`/p/${r.chatId.slice(5)}`}>🏛 البوست</Link></>}
              </div>
            ))}
            {g.list.length > 3 && <button type="button" className="pill-btn" onClick={() => setOpen((o) => ({ ...o, [g.uid]: !o[g.uid] }))}>{open[g.uid] ? 'أقل' : `كل البلاغات (${g.list.length})`}</button>}
            <div className="mod-tools">
              {onOpenMember && <button type="button" className="pill-btn pill-gold" onClick={() => onOpenMember(g.uid)}>📂 ملف العضو</button>}
              {!banned.has(g.uid) && <button type="button" className="pill-btn pill-danger" onClick={() => appBan(g.uid, g.name, g.list[0].reason, me)
                .then(() => showToast(`اتحظر ${g.name} من التطبيق`)).catch(() => showToast('حصلت مشكلة'))}>حظر من التطبيق</button>}
              <Link to={`/dm/${g.uid}`} className="pill-btn pill-link">كلّمه خاص</Link>
              <button type="button" className="pill-btn" onClick={() => close(g)}>✅ اتعامل معاه</button>
            </div>
          </div>
        )
      })}
    </>
  )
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
const ALL_TABS = [['stats', 'الإحصائيات'], ['gameeconomy', 'مكسب وخسارة الألعاب'], ['topups', '💳 الشحن'], ['payouts', '💸 السحب'], ['reports', 'البلاغات'], ['members', '👥 الأعضاء'], ['vrooms', '🎙 الغرف'], ['families', '👨‍👩‍👧 العائلات'], ['live', '🔴 اللايف'], ['stars', '⭐ المشاهير'], ['banners', '🎉 البانرات'], ['bcast', '📣 إشعار للكل'], ['jackpot', '⚡ الجاكبوت'], ['gamecenter', '🎮 مركز الألعاب'], ['gems', '💎 لاكي جيمز'], ['dice', '🎲 ملك النرد'], ['emoji', '🗿 الإيموشنات'], ['vgift', '🦁 إدارة الهدايا'], ['vipart', '👑 مركز VIP'], ['levels', '⭐ المستويات'], ['pk', '⚔️ التحدي PK'], ['shopcat', '🎙 الموجات والخلفيات'], ['welcome', '🎁 الترحيب والمكافآت'], ['mods', 'المشرفين'], ['words', '🛡 كيمت جارد'], ['bans', 'المحظورين'], ['diag', '🐞 سجل الأخطاء']]
// 🗂 الصفحة الرئيسية للوحة: كل قسم في مربع، متقسمين على مجموعات واضحة
const TAB_GROUPS = [
  ['main', '📌 أهم حاجة', ['stats', 'topups', 'payouts', 'reports']],
  ['people', '👥 الأعضاء', ['members', 'bans', 'mods', 'families', 'stars']],
  ['rooms', '🎙 الغرف واللايف', ['vrooms', 'live', 'pk']],
  ['money', '💰 الفلوس والمكافآت', ['gameeconomy', 'jackpot', 'welcome', 'levels']],
  ['games', '🎮 الألعاب', ['gamecenter', 'gems', 'dice']],
  ['content', '🎨 المحتوى والمتجر', ['vgift', 'emoji', 'vipart', 'shopcat', 'banners', 'bcast']],
  ['safety', '🛡 الأمان', ['words', 'diag']],
]
const TAB_HINT = { stats: 'أرقام التطبيق النهارده', topups: 'طلبات الشحن المستنية', payouts: 'طلبات سحب الأرباح', reports: 'بلاغات الأعضاء', members: 'دوّر على عضو وعدّل حسابه', bans: 'اللي محظورين من التطبيق', mods: 'المشرفين وصلاحياتهم', families: 'كل العائلات', stars: 'المشاهير والمضيفين', vrooms: 'الغرف الصوتية', live: 'البث المباشر', pk: 'إعدادات التحدي', gameeconomy: 'المكسب والخسارة ونسبة التطبيق', jackpot: 'الجاكبوت ونسبته', welcome: 'هدايا الأعضاء الجداد', levels: 'مستويات الأعضاء', gamecenter: 'افتح واقفل الألعاب', gems: 'إعدادات لاكي جيمز', dice: 'إعدادات ملك النرد', vgift: 'الهدايا وأسعارها', emoji: 'الإيموشنات والملصقات', vipart: 'مستويات VIP', shopcat: 'الموجات والخلفيات في المتجر', banners: 'البانرات اللي فوق', bcast: 'ابعت إشعار لكل الأعضاء', words: 'الكلام الممنوع', diag: 'الأخطاء اللي بتحصل عند الأعضاء' }
const TAB_PERM = { stats: 'stats', topups: 'topup', payouts: 'payouts', reports: 'reports', bans: 'ban', emoji: 'content', vgift: 'content', centry: 'content', vipart: 'content', shopcat: 'content', diag: 'diag', live: 'live', stars: 'stars', banners: 'banners', words: 'words', gems: 'gamesView', levels: 'stats', pk: 'stats', members: 'ban', vrooms: 'ban', dice: 'gamesView', families: 'ban' }

export default function Admin() {
  const { user, profile, roles } = useAuth()
  const staff = useMyStaff(user?.uid)
  const [memberUid, setMemberUid] = useState('')
  const [find, setFind] = useState('')
  const [tab, setTab] = useState(() => { const q = new URLSearchParams(window.location.hash.split('?')[1] || '').get('tab'); return q === 'banners' || q === 'payouts' ? q : '' })
  const [toast, showToast] = useToast()
  // على الكمبيوتر: اللوحة بتتفرد على عرض الشاشة (الكلاس بيتشال لما تخرج منها)
  useEffect(() => { document.body.classList.add('admin-wide'); return () => document.body.classList.remove('admin-wide') }, [])
  const full = roles.loaded && isAdminUid(roles, user.uid)
  if (!roles.loaded || !staff.loaded) return <main className="screen" />
  // تاب السحب: بالصلاحية بس حتى للأدمن الكامل (السيرفر بيقرر)
  const tabs = (full ? ALL_TABS : ALL_TABS.filter(([k]) => staff.perms.includes(TAB_PERM[k]))).filter(([k]) => k !== 'payouts' || staff.perms.includes('payouts'))
  if (!tabs.length) return <Navigate to="/settings" replace />
  if (tab && !tabs.some(([k]) => k === tab)) { setTimeout(() => setTab('')); return <main className="screen" /> }
  // لو الشخص عنده قسم واحد بس، يفتح عليه على طول
  const cur = tab || (tabs.length === 1 ? tabs[0][0] : '')
  const label = (k) => (tabs.find(([x]) => x === k) || [, ''])[1]
  const q = find.trim()

  return (
    <main className="screen admin-screen">
      <header className="head head-col head-tight">
        <div className="head-row">
          {cur && tabs.length > 1
            ? <button type="button" aria-label="رجوع للرئيسية" className="icon-btn" onClick={() => setTab('')}><Back /></button>
            : <Link to="/settings" aria-label="رجوع" className="icon-btn"><Back /></Link>}
          <h1 className="h-mid admin-title"><Crown size={22} />{cur && tabs.length > 1 ? label(cur) : 'لوحة الأدمن'}</h1>
        </div>
      </header>
      {!cur && (
        <div className="kemet-bg list list-tight admin-main adm-home">
          <input className="input admin-find" type="search" aria-label="دوّر على قسم" placeholder="🔎 دوّر على قسم…" value={find} onChange={(e) => setFind(e.target.value)} />
          {TAB_GROUPS.map(([g, title, keys]) => {
            const items = tabs.filter(([k, l]) => keys.includes(k) && (!q || l.includes(q) || (TAB_HINT[k] || '').includes(q)))
            if (!items.length) return null
            return (
              <section key={g} className="adm-sec">
                <h2 className="adm-sec-h">{title}</h2>
                <div className="adm-grid">
                  {items.map(([k, l]) => (
                    <button key={k} type="button" className="adm-tile" onClick={() => { setTab(k); setFind('') }}>
                      <b>{l}</b>
                      {TAB_HINT[k] && <small>{TAB_HINT[k]}</small>}
                    </button>
                  ))}
                </div>
              </section>
            )
          })}
          {q && !tabs.some(([k, l]) => l.includes(q) || (TAB_HINT[k] || '').includes(q)) && <p className="empty">مفيش قسم بالاسم ده</p>}
        </div>
      )}
      {cur && <div className="kemet-bg list list-tight admin-main">
        {cur === 'stats' && <Stats roles={roles} full={full} perms={staff.perms} />}
        {cur === 'topups' && <TopupAdmin showToast={showToast} />}
        {cur === 'payouts' && <Suspense fallback={<p className="empty">بيحمّل...</p>}><WithdrawAdmin showToast={showToast} /></Suspense>}
        {cur === 'reports' && <Reports me={user.uid} showToast={showToast} onOpenMember={tabs.some(([k]) => k === 'members') ? (uid) => { setMemberUid(uid); setTab('members') } : undefined} />}
        {cur === 'emoji' && <Suspense fallback={<p className="empty">بيحمّل...</p>}><EmojiStudio showToast={showToast} /></Suspense>}
        {cur === 'vgift' && <Suspense fallback={<p className="empty">بيحمّل...</p>}><VGiftStudio showToast={showToast} /></Suspense>}
        {cur === 'vipart' && <Suspense fallback={<p className="empty">بيحمّل...</p>}><VipCenter showToast={showToast} full={full} /></Suspense>}
        {cur === 'welcome' && <Suspense fallback={<p className="empty">بيحمّل...</p>}><WelcomeAdmin showToast={showToast} /></Suspense>}
        {cur === 'mods' && <Mods roles={roles} me={user.uid} myName={profile.name} showToast={showToast} />}
        {cur === 'live' && <LiveAdmin showToast={showToast} />}
        {cur === 'stars' && <StarsAdmin showToast={showToast} />}
        {cur === 'gameeconomy' && <><GameEconomyAdmin showToast={showToast} /><LuckEconomyAdmin showToast={showToast} /></>}
        {cur === 'banners' && <BannersAdmin showToast={showToast} />}
        {cur === 'shopcat' && <ShopCatAdmin showToast={showToast} />}
        {cur === 'bcast' && <BroadcastAdmin showToast={showToast} />}
        {cur === 'jackpot' && <JackpotAdmin showToast={showToast} />}
        {cur === 'gamecenter' && <GameCenterAdmin showToast={showToast} />}
        {cur === 'gems' && <GemsAdmin showToast={showToast} />}
        {cur === 'levels' && <LevelsAdmin showToast={showToast} />}
        {cur === 'pk' && <PkAdmin showToast={showToast} />}
        {cur === 'dice' && <DiceAdmin showToast={showToast} />}
        {cur === 'families' && <FamiliesAdmin showToast={showToast} onOpenMember={(uid) => { setMemberUid(uid); setTab('members') }} />}
        {cur === 'vrooms' && <RoomsAdmin showToast={showToast} onOpenMember={(uid) => { setMemberUid(uid); setTab('members') }} />}
        {cur === 'members' && <MembersAdmin showToast={showToast} initialUid={memberUid} />}
        {cur === 'words' && <Suspense fallback={<p className="empty">بيحمّل...</p>}><GuardAdmin showToast={showToast} /></Suspense>}
        {cur === 'bans' && <Bans showToast={showToast} />}
        {cur === 'diag' && <DiagLog showToast={showToast} />}
      </div>}
      {toast}
    </main>
  )
}
