// 👑 مركز القيادة — للمالك بس
// أي حد غير المالك بيتحوّل للرئيسية كأن الصفحة مش موجودة (والسيرفر بيرد 404 على كل طلباتها)
// الدخول: رقم سري ٦ أرقام → توكن ١٥ دقيقة (في الذاكرة بس، مابيتحفظش)
import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, Link } from 'react-router-dom'
import { pb } from '../pb/client.js'
import { useAuth } from '../auth.jsx'
import { ar } from '../utils.js'
import '../owner.css'
import OwnerEarn from './OwnerEarn.jsx'
import { cv } from '../cu.js'

const NAV = [
  ['home', '📊', 'النظرة العامة'],
  ['team', '👥', 'الفريق والرتب'],
  ['perms', '🧩', 'مصفوفة الصلاحيات'],
  ['members', '👤', 'الأعضاء'],
  ['rooms', '🗺️', 'الغرف الحية'],
  ['ledger', '💰', 'دفتر الكوينز'],
  ['earn', '💎', 'سياسة الأرباح'],
  ['audit', '📜', 'سجل التدقيق'],
  ['security', '🛡️', 'الدرع والطوارئ'],
]
const KINDS = [['', 'الكل'], ['money', 'الفلوس'], ['ban', 'العقوبات'], ['team', 'الفريق'], ['security', 'الحماية']]
const n = (x) => (x == null ? '—' : ar(x))
const when = (s) => {
  if (!s) return '—'
  const d = new Date(String(s).replace(' ', 'T'))
  const m = Math.round((Date.now() - d.getTime()) / 60000)
  if (m < 1) return 'دلوقتي'
  if (m < 60) return `من ${ar(m)} د`
  if (m < 1440) return `من ${ar(Math.round(m / 60))} س`
  return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })
}
const clock = (s) => new Date(String(s).replace(' ', 'T')).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })

let TOKEN = '' // في الذاكرة بس

export default function Owner() {
  const { user } = useAuth()
  const [phase, setPhase] = useState('load') // load | gone | pin | app
  const [gate, setGate] = useState(null)
  const [page, setPage] = useState('home')
  const [toast, setToast] = useState('')
  const [left, setLeft] = useState(0)
  const exp = useRef(0)
  const say = (t) => { setToast(t); setTimeout(() => setToast(''), 2600) }

  const lock = useCallback(() => { TOKEN = ''; exp.current = 0; setPhase('pin') }, [])
  const call = useCallback(async (path, opts = {}) => {
    try {
      return await pb.send('/api/kemet/oc/' + path, { method: opts.body ? 'POST' : 'GET', body: opts.body, headers: { 'X-OC': TOKEN } })
    } catch (err) {
      if (err?.status === 401) lock()
      throw err
    }
  }, [lock])

  useEffect(() => {
    pb.send('/api/kemet/oc/gate', { method: 'GET' })
      .then((g) => { setGate(g); setPhase(TOKEN && Date.now() < exp.current ? 'app' : 'pin') })
      .catch(() => setPhase('gone'))
  }, [user?.uid])

  // عدّاد الجلسة + قفل تلقائي
  useEffect(() => {
    if (phase !== 'app') return
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((exp.current - Date.now()) / 1000))
      setLeft(s)
      if (!s) lock()
    }, 1000)
    return () => clearInterval(t)
  }, [phase, lock])

  if (phase === 'load') return <main className="oc oc-center"><div className="oc-spin" /></main>
  if (phase === 'gone') return <Navigate to="/" replace />
  if (phase === 'pin') return <PinScreen gate={gate} onToken={(t, sec) => { TOKEN = t; exp.current = Date.now() + (sec || 900) * 1000; setPhase('app'); setGate({ ...gate, claim: false, hasPin: true }) }} />

  const title = NAV.find((x) => x[0] === page)?.[2]
  return (
    <main className="oc">
      <aside className="oc-side">
        <div className="oc-brand"><div className="oc-ic">👑</div><div><b>مركز القيادة</b><small>شات كيمت · المالك</small></div></div>
        {NAV.map(([k, ic, t]) => (
          <button type="button" key={k} className={`oc-it ${page === k ? 'on' : ''}`} onClick={() => setPage(k)}><span>{ic}</span>{t}</button>
        ))}
        <Link to="/admin" className="oc-it oc-out"><span>⚙️</span>لوحة الأدمن العادية</Link>
      </aside>
      <section className="oc-main">
        <header className="oc-bar">
          <h2>{title}</h2>
          <span className="oc-pill oc-hide-s">🔒 الجلسة {ar(Math.floor(left / 60))}:{String(left % 60).padStart(2, '0')}</span>
          <button type="button" className="oc-btn gh" onClick={lock}>🔐 اقفل</button>
        </header>
        <nav className="oc-tabs">
          {NAV.map(([k, ic, t]) => <button type="button" key={k} className={page === k ? 'on' : ''} onClick={() => setPage(k)}>{ic} {t}</button>)}
        </nav>
        <div className="oc-body">
          {page === 'home' && <Home call={call} go={setPage} />}
          {page === 'team' && <Team call={call} say={say} />}
          {page === 'perms' && <Perms call={call} />}
          {page === 'members' && <Members call={call} say={say} />}
          {page === 'rooms' && <Rooms call={call} />}
          {page === 'ledger' && <Ledger call={call} />}
          {page === 'earn' && <OwnerEarn call={call} say={say} />}
          {page === 'audit' && <Audit call={call} />}
          {page === 'security' && <Security call={call} say={say} onPin={(t) => { TOKEN = t; exp.current = Date.now() + 900000 }} />}
        </div>
      </section>
      {toast && <div className="oc-toast">{toast}</div>}
    </main>
  )
}

function PinScreen({ gate, onToken }) {
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState(null) // تأكيد أول مرة
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const first = !gate?.hasPin
  const locked = gate?.lockedUntil > Date.now()
  const submit = (p) => {
    setBusy(true); setErr('')
    pb.send('/api/kemet/oc/pin', { method: 'POST', body: { pin: p } })
      .then((r) => onToken(r.token, gate?.sessionSec))
      .catch((e) => { setErr(e?.response?.message || e?.message || 'حصلت مشكلة'); setPin(''); setPin2(null) })
      .finally(() => setBusy(false))
  }
  const press = (d) => {
    if (busy || locked) return
    if (d === '⌫') { setPin(pin.slice(0, -1)); return }
    const p = (pin + d).slice(0, 6)
    setPin(p)
    if (p.length < 6) return
    if (!first) { submit(p); return }
    if (pin2 === null) { setPin2(p); setTimeout(() => setPin(''), 250); return }
    if (pin2 !== p) { setErr('الرقمين مش زي بعض — ابدأ تاني'); setPin2(null); setTimeout(() => setPin(''), 250); return }
    submit(p)
  }
  return (
    <main className="oc oc-center oc-lockbg">
      <div className="oc-lk">
        <div className="oc-ic big">👑</div>
        <h1>مركز القيادة</h1>
        <p>{locked ? 'اللوحة مقفولة مؤقتاً بسبب محاولات غلط' : first ? (pin2 === null ? 'أول مرة: اختار رقم سري ٦ أرقام' : 'اكتب الرقم السري تاني للتأكيد') : 'اكتب الرقم السري'}</p>
        <div className="oc-dots">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} className={i < pin.length ? 'f' : ''} />)}</div>
        {err && <div className="oc-err">{err}</div>}
        <div className="oc-pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((d, i) => d ? <button type="button" key={i} onClick={() => press(d)} disabled={busy}>{d}</button> : <span key={i} />)}
        </div>
        <div className="oc-hint">🔒 الجلسة بتقفل لوحدها بعد ١٥ دقيقة · أي محاولة غلط بتتسجل</div>
        <Link to="/settings" className="oc-hint">رجوع</Link>
      </div>
    </main>
  )
}

function useLoad(call, path, deps = []) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState(false)
  const load = useCallback(() => { call(path).then((x) => { setD(x); setErr(false) }).catch(() => setErr(true)) }, [call, path])
  useEffect(load, [load, ...deps]) // eslint-disable-line react-hooks/exhaustive-deps
  return [d, load, err]
}
const Wait = ({ err }) => <p className="oc-empty">{err ? 'مقدرناش نحمّل — جرّب تاني' : 'بيحمّل...'}</p>

function Home({ call, go }) {
  const [d, , err] = useLoad(call, 'overview')
  if (!d) return <Wait err={err} />
  const max = Math.max(1, ...d.days.map((x) => x.egp))
  const sw = Object.entries(d.switches || {}).filter(([, v]) => v)
  return (
    <>
      {sw.length > 0 && <div className="oc-alert red">🚨 شغال دلوقتي: {sw.map(([k]) => SW_NAMES[k]).join(' · ')} <button type="button" className="oc-btn gh sm" onClick={() => go('security')}>إدارة</button></div>}
      <div className="oc-kpis">
        <div className="oc-card kpi"><small>أونلاين دلوقتي</small><b>{n(d.online)}</b><span>{n(d.activeRooms)} غرفة فيها ناس</span></div>
        <div className="oc-card kpi"><small>مكسب النهارده</small><b>{n(d.revenueToday)} ج</b><span>من الشحن المقبول</span></div>
        <div className="oc-card kpi"><small>بلاغات آخر ٢٤ ساعة</small><b className={d.reports24 ? 'warn' : ''}>{n(d.reports24)}</b><span>{n(d.bans)} محظور</span></div>
        <div className="oc-card kpi"><small>شحن مستني</small><b className={d.pendingTopups ? 'gold' : ''}>{n(d.pendingTopups)}</b><span>{n(d.members)} عضو · {n(d.membersToday)} جديد النهارده</span></div>
      </div>
      <div className="oc-grid2">
        <div className="oc-card">
          <h3>📈 المكسب آخر ١٤ يوم <i>بالجنيه</i></h3>
          <div className="oc-bars">{d.days.map((x, i) => <i key={i} style={{ height: `${Math.max(3, (x.egp / max) * 100)}%` }} title={`${x.egp} ج`} />)}</div>
          <h3 style={{ marginTop: 16 }}>⚠️ محتاج انتباهك</h3>
          {d.alerts.length === 0 ? <p className="oc-mu">مفيش حاجة مستعجلة 👌</p> : d.alerts.map((a, i) => (
            <div key={i} className="oc-row"><span>{a.text}</span>
              <button type="button" className="oc-btn gh sm" onClick={() => go(a.kind === 'staff' ? 'team' : a.kind === 'reports' ? 'members' : 'ledger')}>افتح</button></div>
          ))}
        </div>
        <div className="oc-card">
          <h3>⚡ آخر الحركات <i>{n(d.staff)} في الفريق</i></h3>
          {d.feed.length === 0 ? <p className="oc-mu">لسه مفيش حركات</p> : d.feed.map((f, i) => (
            <div key={i} className="oc-row col"><span><b className="gold">{f.actorName || '—'}</b> {f.action}</span><small>{when(f.created)}</small></div>
          ))}
          <button type="button" className="oc-btn gh full" onClick={() => go('audit')}>كل السجل</button>
        </div>
      </div>
    </>
  )
}

const ROLE_CLS = { manager: 'r1', admin: 'r2', mod: 'r3', support: 'r4', custom: 'r5' }
// ترتيب الصلاحيات في الفورم والمصفوفة (السيرفر بيرجعها مترتبة أبجدياً)
const PERM_ORDER = ['stats', 'topup', 'finance', 'payouts', 'reports', 'ban', 'live', 'stars', 'banners', 'words', 'content', 'diag']
const permList = (perms) => [...PERM_ORDER.filter((k) => perms[k]), ...Object.keys(perms).filter((k) => !PERM_ORDER.includes(k))].map((k) => [k, perms[k]])
function Team({ call, say }) {
  const [d, load, err] = useLoad(call, 'staff')
  const [edit, setEdit] = useState(null)
  if (!d) return <Wait err={err} />
  const save = (body) => call('staff/save', { body }).then(() => { say('اتحفظ واتسجل في السجل ✅'); setEdit(null); load() }).catch((e) => say(e?.response?.message || 'حصلت مشكلة'))
  const remove = (s) => { if (!confirm(`تشيل ${s.name || 'العضو'} من الفريق خالص؟`)) return; call('staff/remove', { body: { uid: s.uid } }).then(() => { say('اتشال'); load() }) }
  return (
    <>
      {edit && <StaffForm d={d} init={edit} onSave={save} onClose={() => setEdit(null)} />}
      <div className="oc-card">
        <h3>👥 فريق الإدارة <i>{n(d.staff.length)} عضو</i><button type="button" className="oc-btn" onClick={() => setEdit({})}>➕ عيّن بالـ ID</button></h3>
        {d.staff.length === 0 ? <p className="oc-mu">لسه مفيش حد في الفريق. عيّن أول واحد بالـ ID بتاعه.</p> : (
          <div className="oc-table">
            {d.staff.map((s) => {
              const expired = s.until && s.until < Date.now()
              return (
                <div key={s.id} className={`oc-trow ${s.suspended || expired ? 'dim' : ''}`}>
                  <div className="who"><b>{s.name || '—'}</b><small>ID {s.num || '—'}</small></div>
                  <span className={`oc-rb ${ROLE_CLS[s.role]}`}>{d.roles[s.role]?.name} {s.badge ? '👁' : '🙈'}</span>
                  <span className="perms">{permList(d.perms).filter(([k]) => s.perms.includes(k)).map(([, t]) => t).join('، ') || 'ولا صلاحية'}</span>
                  <span className="meta">{s.suspended ? '⏸ متوقف' : expired ? '⌛ خلصت مدته' : s.until ? `لحد ${new Date(s.until).toLocaleDateString('ar-EG')}` : 'دايم'}</span>
                  <span className="meta">{n(s.actions7)} حركة/أسبوع · {s.lastAt ? when(s.lastAt) : 'مالوش نشاط'}</span>
                  <span className="acts">
                    <button type="button" className="oc-btn gh sm" onClick={() => setEdit(s)}>تعديل</button>
                    <button type="button" className="oc-btn gh sm" onClick={() => save({ ...s, badge: !s.badge })}>{s.badge ? '🙈 اخفي الشارة' : '👁 اظهر الشارة'}</button>
                    <button type="button" className="oc-btn gh sm" onClick={() => save({ ...s, suspended: !s.suspended })}>{s.suspended ? 'رجّعه' : 'وقّفه'}</button>
                    <button type="button" className="oc-btn gh sm red" onClick={() => remove(s)}>شيل</button>
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>
      <div className="oc-grid2">
        <div className="oc-card"><h3>👑 أدمن كامل (النظام القديم) <i>كل الصلاحيات</i></h3>
          {d.admins.map((a) => <div key={a.uid} className="oc-row"><span>{a.name || '—'} <small className="oc-mu">ID {a.num || '—'}</small></span>{a.owner ? <span className="oc-rb r0">المالك</span> : <span className="oc-rb r1">أدمن كامل</span>}</div>)}
          <p className="oc-mu sm">دول بيتداروا من «المشرفين» في لوحة الأدمن العادية.</p></div>
        <div className="oc-card"><h3>⭐ مشرفين الغرف <i>{n(d.mods.length)}</i></h3>
          {d.mods.length === 0 ? <p className="oc-mu">مفيش</p> : d.mods.slice(0, 30).map((m, i) => <div key={i} className="oc-row"><span>{m.name || m.uid}</span><small className="oc-mu">{m.room}</small></div>)}</div>
      </div>
    </>
  )
}

function StaffForm({ d, init, onSave, onClose }) {
  const [num, setNum] = useState(init.num ? String(init.num) : '')
  const [role, setRole] = useState(init.role || 'admin')
  const [perms, setPerms] = useState(init.perms || d.roles.admin.perms)
  const [until, setUntil] = useState(init.until ? new Date(init.until).toISOString().slice(0, 10) : '')
  const [note, setNote] = useState(init.note || '')
  const [badge, setBadge] = useState(!!init.badge)
  const pickRole = (r) => { setRole(r); if (r !== 'custom') setPerms(d.roles[r].perms) }
  const tog = (p) => { setRole('custom'); setPerms(perms.includes(p) ? perms.filter((x) => x !== p) : [...perms, p]) }
  const submit = () => onSave({ uid: init.uid, num: init.uid ? undefined : num, role, perms, until: until ? new Date(until + 'T23:59:59').getTime() : 0, note, badge, suspended: !!init.suspended })
  return (
    <div className="oc-modal" onClick={onClose}>
      <div className="oc-card oc-form" onClick={(e) => e.stopPropagation()}>
        <h3>{init.uid ? `✏️ صلاحيات ${init.name}` : '➕ تعيين عضو في الفريق'}</h3>
        {!init.uid && <label>الـ ID بتاع العضو<input inputMode="numeric" value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, ''))} placeholder="مثلاً 1003530" /></label>}
        <label>الرتبة</label>
        <div className="oc-chips">{Object.entries(d.roles).map(([k, r]) => <button type="button" key={k} className={role === k ? 'on' : ''} onClick={() => pickRole(k)}>{r.name}</button>)}</div>
        <label>الصلاحيات</label>
        {permList(d.perms).map(([k, t]) => (
          <div key={k} className="oc-row" onClick={() => tog(k)}><span>{t}</span><span className={`oc-tg ${perms.includes(k) ? 'on' : ''}`} /></div>
        ))}
        <div className="oc-row locked"><span>الغرف، المشرفين، الإطارات، الجاكبوت</span><span className="oc-mu">⚙️ للأدمن الكامل</span></div>
        <div className="oc-row locked"><span>تغيير الأسعار وقوانين الألعاب والطوارئ والفريق</span><span className="oc-mu">🔒 المالك بس</span></div>
        <label>شارة الرتبة للناس</label>
        <div className="oc-row" onClick={() => setBadge(!badge)}><span>{badge ? `👁 ظاهرة: الناس هتشوف «${d.roles[role]?.name || ''}» جنب اسمه` : '🙈 مخفية: محدش هيعرف إنه في الفريق غيرك'}</span><span className={`oc-tg ${badge ? 'on' : ''}`} /></div>
        <label>لحد امتى؟ (فاضي = دايم)<input type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></label>
        <label>ملاحظة سرية (انت بس اللي تشوفها)<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></label>
        <div className="oc-acts"><button type="button" className="oc-btn" onClick={submit} disabled={!init.uid && !num}>💾 حفظ (هيتسجل)</button><button type="button" className="oc-btn gh" onClick={onClose}>إلغاء</button></div>
      </div>
    </div>
  )
}

function Perms({ call }) {
  const [d, , err] = useLoad(call, 'staff')
  if (!d) return <Wait err={err} />
  const roles = Object.entries(d.roles).filter(([k]) => k !== 'custom')
  return (
    <div className="oc-card">
      <h3>🧩 مصفوفة الصلاحيات <i>القوالب الجاهزة · تقدر تعدّل لكل شخص من «الفريق»</i></h3>
      <div className="oc-mx">
        <div className="hd"><span>الصلاحية</span>{roles.map(([k, r]) => <span key={k}><b className={`oc-rb ${ROLE_CLS[k]}`}>{r.name}</b></span>)}</div>
        {permList(d.perms).map(([p, t]) => (
          <div key={p}><span>{t}</span>{roles.map(([k, r]) => <span key={k} className={r.perms.includes(p) ? 'ok' : 'no'}>{r.perms.includes(p) ? '✔' : '—'}</span>)}</div>
        ))}
        {['تغيير الأسعار وقوانين الألعاب', 'تعيين وتعديل الفريق', 'وضع الدرع ومفاتيح الطوارئ', 'سجل التدقيق'].map((t) => (
          <div key={t}><span>{t}</span>{roles.map(([k]) => <span key={k} className="lk">🔒</span>)}</div>
        ))}
      </div>
      <p className="oc-mu sm">🔒 = المالك بس، ومينفعش تتدي لحد.</p>
    </div>
  )
}

function Members({ call, say }) {
  const [q, setQ] = useState('')
  const [list, setList] = useState(null)
  const [m, setM] = useState(null)
  const search = (e) => { e?.preventDefault(); if (!q.trim()) return; setM(null); call('member?q=' + encodeURIComponent(q.trim())).then((r) => { setList(r.list); if (r.list.length === 1) open(r.list[0].uid) }).catch(() => setList([])) }
  const open = (uid) => call('member?uid=' + uid).then(setM).catch(() => say('مقدرناش نجيب الملف'))
  const ban = (on) => {
    const reason = on ? prompt('سبب الحظر؟') : ''
    if (on && reason === null) return
    call('ban', { body: { uid: m.uid, on, reason } }).then(() => { say(on ? 'اتحظر واتسجل' : 'اتفك الحظر'); open(m.uid) }).catch((e) => say(e?.response?.message || 'حصلت مشكلة'))
  }
  return (
    <>
      <form className="oc-search" onSubmit={search}><span>🔎</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ID العضو أو اسمه" /><button type="submit" className="oc-btn sm">دوّر</button></form>
      {list && !m && (list.length === 0 ? <p className="oc-empty">مفيش نتايج</p> : (
        <div className="oc-card">{list.map((u) => <button type="button" key={u.uid} className="oc-row btnrow" onClick={() => open(u.uid)}><span><b>{u.name || '—'}</b> {u.guest && <small className="oc-mu">زائر</small>}</span><small className="oc-mu">ID {u.num}</small></button>)}</div>
      ))}
      {m && (
        <>
          <div className="oc-card oc-m360">
            <div className="hd"><div className="av">{(m.name || '؟')[0]}</div><div><b>{m.name}</b><small>ID {m.num} · {m.guest ? 'زائر' : 'عضو'} · من {when(m.created)}</small></div>
              <span className="tags">{m.owner && <span className="oc-rb r0">المالك</span>}{m.admin && !m.owner && <span className="oc-rb r1">أدمن</span>}{m.staff && <span className="oc-rb r2">فريق</span>}{m.ban && <span className="oc-rb red">محظور</span>}</span></div>
            <div className="oc-kpis s">
              <div className="kpi"><small>الرصيد</small><b>{n(cv(m.coins))}</b></div>
              <div className="kpi"><small>إجمالي الشحن</small><b>{n(m.topupEgp)} ج</b><span>{n(m.topups)} مرة</span></div>
              <div className="kpi"><small>هدايا بعت / جاله</small><b>{n(m.giftsSent)} / {n(m.giftsGot)}</b></div>
              <div className="kpi"><small>بلاغات عليه</small><b className={m.reportsN ? 'warn' : ''}>{n(m.reportsN)}</b></div>
            </div>
            {!m.admin && !m.owner && <div className="oc-acts">{m.ban ? <button type="button" className="oc-btn gh" onClick={() => ban(false)}>✅ فك الحظر</button> : <button type="button" className="oc-btn red" onClick={() => ban(true)}>⛔ حظر من التطبيق</button>}</div>}
            {m.ban && <p className="oc-mu sm">سبب الحظر: {m.ban.reason || '—'} · {when(m.ban.created)}</p>}
          </div>
          <div className="oc-grid2">
            <div className="oc-card"><h3>📒 آخر حركات الكوينز</h3>{m.ledger.length === 0 ? <p className="oc-mu">مفيش</p> : m.ledger.map((l, i) => <div key={i} className="oc-row"><span>{l.note || l.kind}<small className="oc-mu"> · {when(l.created)}</small></span><b className={l.amount > 0 ? 'ok' : 'bad'}>{l.amount > 0 ? '+' : ''}{n(cv(l.amount))}</b></div>)}</div>
            <div className="oc-card"><h3>🚩 البلاغات عليه</h3>{m.reports.length === 0 ? <p className="oc-mu">مفيش بلاغات 👌</p> : m.reports.map((r, i) => <div key={i} className="oc-row"><span>{r.reason}</span><small className="oc-mu">{when(r.created)}</small></div>)}
              <h3 style={{ marginTop: 14 }}>📜 في السجل</h3>{m.audit.length === 0 ? <p className="oc-mu">مفيش</p> : m.audit.map((a, i) => <div key={i} className="oc-row col"><span><b className="gold">{a.actorName}</b> {a.action}</span><small>{when(a.created)}</small></div>)}</div>
          </div>
        </>
      )}
      {!list && <p className="oc-empty">دوّر بالـ ID أو الاسم علشان تفتح ملف العضو كامل: رصيده وشحنه وهداياه وبلاغاته وكل اللي اتعمل معاه.</p>}
    </>
  )
}

function Rooms({ call }) {
  const [d, load, err] = useLoad(call, 'rooms')
  useEffect(() => { const t = setInterval(load, 20000); return () => clearInterval(t) }, [load])
  if (!d) return <Wait err={err} />
  return (
    <div className="oc-card">
      <h3>🗺️ الغرف اللي فيها ناس دلوقتي <i>بتتحدّث كل ٢٠ ثانية</i></h3>
      {d.list.length === 0 ? <p className="oc-mu">مفيش حد في الغرف دلوقتي</p> : (
        <div className="oc-map">{d.list.map((r) => <Link key={r.id} to={`/rooms/${r.id}`} className="cell"><small>{r.name}</small><b>{n(r.n)}</b></Link>)}</div>
      )}
    </div>
  )
}

const KIND_AR = { topup: 'شحن', gift: 'هدية', game: 'لعبة', daily: 'يومي', invite: 'دعوة', shop: 'متجر', admin: 'أدمن', luck: 'حظ', jackpot: 'جاكبوت', envelope: 'عيدية', ring: 'خاتم' }
function Ledger({ call }) {
  const [d, , err] = useLoad(call, 'ledger')
  if (!d) return <Wait err={err} />
  return (
    <>
      <div className="oc-kpis">
        <div className="oc-card kpi"><small>كوينز دخلت النهارده</small><b className="ok">+{n(cv(d.today.inn))}</b></div>
        <div className="oc-card kpi"><small>كوينز اتصرفت النهارده</small><b className="bad">−{n(cv(d.today.out))}</b></div>
        <div className="oc-card kpi"><small>مجموع كل المحافظ</small><b>{n(d.walletsTotal)}</b></div>
        <div className="oc-card kpi"><small>أكتر حاجة النهارده</small><b className="sm">{d.byKind[0] ? (KIND_AR[d.byKind[0].kind] || d.byKind[0].kind) : '—'}</b></div>
      </div>
      <div className="oc-grid2">
        <div className="oc-card"><h3>📒 آخر الحركات <i>قراءة بس · كل كوين ليها أثر</i></h3>
          {d.list.map((l, i) => <div key={i} className="oc-row"><span><b>{l.name || '—'}</b> · {l.note || KIND_AR[l.kind] || l.kind}<small className="oc-mu"> · {when(l.created)}</small></span><b className={l.amount > 0 ? 'ok' : 'bad'}>{l.amount > 0 ? '+' : ''}{n(cv(l.amount))}</b></div>)}</div>
        <div className="oc-card"><h3>📊 النهارده حسب النوع</h3>
          {d.byKind.map((k) => <div key={k.kind} className="oc-row"><span>{KIND_AR[k.kind] || k.kind}</span><b className={k.total > 0 ? 'ok' : 'bad'}>{n(cv(k.total))}</b></div>)}</div>
      </div>
    </>
  )
}

function Audit({ call }) {
  const [kind, setKind] = useState('')
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState(null)
  const [more, setMore] = useState(false)
  useEffect(() => {
    call(`audit?kind=${kind}&page=${page}`).then((r) => { setRows((old) => (page ? [...(old || []), ...r.list] : r.list)); setMore(r.more) }).catch(() => setRows([]))
  }, [call, kind, page])
  return (
    <div className="oc-card">
      <h3>📜 سجل التدقيق <i>مايتمسحش ومايتعدّلش · حتى منك</i></h3>
      <div className="oc-chips">{KINDS.map(([k, t]) => <button type="button" key={k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); setPage(0); setRows(null) }}>{t}</button>)}</div>
      {!rows ? <Wait /> : rows.length === 0 ? <p className="oc-mu">لسه مفيش حاجة هنا</p> : rows.map((r) => (
        <div key={r.id} className="oc-arow"><time>{clock(r.created)}<small>{when(r.created)}</small></time><span className={`oc-rb k-${r.kind}`}>{r.actorName || '—'}</span><span className="act">{r.action}{r.target ? <small className="oc-mu"> · {r.target}</small> : null}</span></div>
      ))}
      {more && <button type="button" className="oc-btn gh full" onClick={() => setPage(page + 1)}>حمّل أقدم</button>}
    </div>
  )
}

const SW_NAMES = { maintenance: 'وضع الصيانة', topupOff: 'إيقاف الشحن', giftsOff: 'إيقاف الهدايا', regOff: 'قفل التسجيل', shield: 'وضع الدرع', forceUpdate: 'إجبار تحديث التطبيق' }
const SW_HINT = { maintenance: 'الموقع يقفل للأعضاء، والأدمن والفريق بس يدخلوا', topupOff: 'طلبات الشحن الجديدة بتترفض لحد ما ترجّعه', giftsOff: 'محدش يقدر يبعت هدايا', regOff: 'مفيش حسابات جديدة (الموجودين بيدخلوا عادي)', forceUpdate: 'اللي عنده تطبيق أندرويد أقدم من آخر إصدار مايقدرش يكمّل غير لما يحدّث' }
function Security({ call, say, onPin }) {
  const [d, load, err] = useLoad(call, 'overview')
  const [busy, setBusy] = useState(false)
  const [p, setP] = useState({ old: '', neu: '' })
  if (!d) return <Wait err={err} />
  const sw = d.switches
  const flip = (key, on) => {
    if (!confirm(`${on ? 'تشغيل' : 'إيقاف'} «${SW_NAMES[key]}»؟`)) return
    setBusy(true)
    call('switch', { body: { key, on } }).then(() => { say('اتنفذ واتسجل'); load() }).catch(() => say('حصلت مشكلة')).finally(() => setBusy(false))
  }
  const revoke = () => { if (!confirm('تسحب صلاحيات الفريق كله دلوقتي؟ (بيتوقفوا ومش بيتمسحوا)')) return; call('revoke-all', { body: {} }).then((r) => say(`اتوقف ${r.n} من الفريق`)) }
  const changePin = () => {
    pb.send('/api/kemet/oc/pin', { method: 'POST', body: { pin: p.old, newPin: p.neu } }).then((r) => { onPin(r.token); setP({ old: '', neu: '' }); say('الرقم السري اتغيّر ✅') }).catch((e) => say(e?.response?.message || 'حصلت مشكلة'))
  }
  return (
    <div className="oc-grid2">
      <div className={`oc-card oc-shield ${sw.shield ? 'on' : ''}`}>
        <h3>🛡️ وضع الدرع <i>زرار واحد وقت الهجوم</i></h3>
        <p className="oc-mu">لو حد عمل هجوم بحسابات كتير أو إزعاج جماعي في الغرف:</p>
        <div className="oc-row">💬 الحسابات الأجدد من ٧ أيام مايكتبوش في الغرف</div>
        <div className="oc-row">🔗 اللينكات والأرقام ممنوعة أصلاً (الحماية التلقائية)</div>
        <button type="button" className="oc-big" disabled={busy} onClick={() => flip('shield', !sw.shield)}>{sw.shield ? '🛡️ الدرع شغال · دوس للإيقاف' : '🛡️ شغّل وضع الدرع'}</button>
      </div>
      <div className="oc-card">
        <h3>🚨 مفاتيح الطوارئ <i>المالك بس · كل واحد بيتسجل</i></h3>
        {['maintenance', 'topupOff', 'giftsOff', 'regOff', 'forceUpdate'].map((k) => (
          <div key={k} className="oc-row" onClick={() => !busy && flip(k, !sw[k])}><span>{SW_NAMES[k]}<small className="oc-mu"> · {SW_HINT[k]}</small></span><span className={`oc-tg red ${sw[k] ? 'on' : ''}`} /></div>
        ))}
        <div className="oc-row"><span>⛔ سحب صلاحيات الفريق كله فوراً</span><button type="button" className="oc-btn red sm" onClick={revoke}>اسحب</button></div>
        <h3 style={{ marginTop: 16 }}>🔑 تغيير الرقم السري</h3>
        <div className="oc-pinrow">
          <input inputMode="numeric" maxLength={6} placeholder="القديم" value={p.old} onChange={(e) => setP({ ...p, old: e.target.value.replace(/\D/g, '') })} />
          <input inputMode="numeric" maxLength={6} placeholder="الجديد" value={p.neu} onChange={(e) => setP({ ...p, neu: e.target.value.replace(/\D/g, '') })} />
          <button type="button" className="oc-btn sm" disabled={p.old.length !== 6 || p.neu.length !== 6} onClick={changePin}>غيّر</button>
        </div>
      </div>
    </div>
  )
}
