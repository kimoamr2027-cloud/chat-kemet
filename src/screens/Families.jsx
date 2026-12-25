// 👨‍👩‍👧 الأسر: أسرتي، ترتيب الأسبوع، كل الأسر والبحث، وفتح أسرة جديدة (ببلاش)
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Back } from '../components/Icons.jsx'
import { useAuth } from '../auth.jsx'
import { useToast } from '../components/ui.jsx'
import { familiesList, familyCreate, refreshFamilyOf, EMOJIS } from '../families.jsx'
import { ar } from '../utils.js'
import './families.css'

const err = (e) => e?.response?.message || 'حصلت مشكلة، جرّب تاني'

export function FamRow({ f, rank }) {
  return (
    <Link to={`/family/${f.id}`} className={`card fam-row ${f.top ? 'fam-row-top' : ''}`}>
      {rank ? <span className="fam-rank">{rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : ar(rank)}</span> : null}
      <span className="fam-emoji" aria-hidden="true">{f.emoji}</span>
      <span className="fam-body">
        <b>{f.name}{f.top && <small className="fam-top-tag">🏆 أسرة الأسبوع</small>}</b>
        <small>مستوى {ar(f.lv)} · 👥 {ar(f.members)}/{ar(f.max)}{rank ? ` · ${ar(f.week)} نقطة الأسبوع ده` : ''}</small>
      </span>
      <span className="tribe-go" aria-hidden="true">‹</span>
    </Link>
  )
}

function CreateForm({ onDone, showToast }) {
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState(EMOJIS[0])
  const [bio, setBio] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { const r = await familyCreate({ name, emoji, bio }); onDone(r.id) } catch (x) { showToast(err(x)) } finally { setBusy(false) }
  }
  return (
    <form className="card fam-create" onSubmit={submit}>
      <b>➕ افتح أسرة جديدة (ببلاش)</b>
      <label>اسم الأسرة (من ٢ لـ ١٦ حرف)<input className="input" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} required /></label>
      <span className="fam-pick-label">الشعار</span>
      <div className="fam-pick" role="radiogroup" aria-label="شعار الأسرة">
        {EMOJIS.map((x) => <button key={x} type="button" role="radio" aria-checked={emoji === x} className={emoji === x ? 'on' : ''} onClick={() => setEmoji(x)}>{x}</button>)}
      </div>
      <label>نبذة (اختياري)<input className="input" value={bio} maxLength={120} onChange={(e) => setBio(e.target.value)} /></label>
      <button type="submit" className="btn-primary" disabled={busy || name.trim().length < 2}>افتح الأسرة</button>
    </form>
  )
}

export default function Families() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [toast, showToast] = useToast()
  const [d, setD] = useState(null)
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('week')
  const [creating, setCreating] = useState(false)
  const load = (qq) => familiesList(qq).then(setD).catch((x) => showToast(err(x)))
  useEffect(() => { load('') }, [])
  const search = (e) => { e.preventDefault(); setTab('all'); load(q.trim()) }
  const created = (id) => { refreshFamilyOf(user.uid); navigate(`/family/${id}`) }
  return (
    <main className="screen">
      <header className="head head-row">
        <Link to="/me" aria-label="رجوع" className="icon-btn"><Back /></Link>
        <h1 className="h-mid">👨‍👩‍👧 الأسر</h1>
      </header>
      <div className="kemet-bg list list-tight fam-page">
        {!d && <p className="empty">بيحمّل...</p>}
        {d && !d.on && <p className="empty">الأسر متوقفة دلوقتي، ارجع بعدين 🙏</p>}
        {d?.on && (
          <>
            <p className="fam-how">الأسرة مجموعة أصحاب ليهم اسم وشعار. شعار أسرتك بيظهر جنب اسمك، وكل نشاطك في الغرف (المايك والرسايل والهدايا) بيكبّر الأسرة. وكل أسبوع الأسرة الأولى بتاخد شارة «🏆 أسرة الأسبوع».</p>
            {d.mine && <Link to={`/family/${d.mine.id}`} className="btn-primary fam-mine-btn">🏠 أسرتي</Link>}
            {!d.mine && d.pending && <Link to={`/family/${d.pending}`} className="card fam-note">⏳ طلبك مستني موافقة الأسرة. دوس هنا تشوفها</Link>}
            {!d.mine && !d.pending && d.cooldown > 0 && <p className="card fam-note">لسه خارج من أسرة. تقدر تدخل أسرة تانية بعد {ar(Math.ceil(d.cooldown / 3600000))} ساعة.</p>}
            {!d.mine && !d.pending && !d.guest && (
              d.myLv >= d.minLv
                ? (creating ? <CreateForm onDone={created} showToast={showToast} /> : <button type="button" className="btn-outline fam-new" onClick={() => setCreating(true)}>➕ افتح أسرة جديدة</button>)
                : <p className="card fam-note">علشان تفتح أسرة لازم توصل لمستوى {ar(d.minLv)} (انت دلوقتي {ar(d.myLv)}). وتقدر تنضم لأي أسرة دلوقتي.</p>
            )}
            {d.guest && <p className="card fam-note">سجّل حسابك علشان تدخل أسرة أو تفتح واحدة.</p>}
            <form className="fam-search" onSubmit={search}>
              <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 اسم الأسرة أو رقمها" aria-label="دوّر على أسرة" />
            </form>
            <div className="fam-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'week'} className={`pill-btn ${tab === 'week' ? 'pill-gold' : ''}`} onClick={() => setTab('week')}>🏆 ترتيب الأسبوع</button>
              <button type="button" role="tab" aria-selected={tab === 'all'} className={`pill-btn ${tab === 'all' ? 'pill-gold' : ''}`} onClick={() => setTab('all')}>كل الأسر</button>
            </div>
            {tab === 'week' && (d.week.length ? d.week.map((f, i) => <FamRow key={f.id} f={f} rank={i + 1} />) : <p className="empty">لسه مفيش نقط الأسبوع ده. ادخل الغرف واتكلم وكسّب لأسرتك 💪</p>)}
            {tab === 'all' && (d.list.length ? d.list.map((f) => <FamRow key={f.id} f={f} />) : <p className="empty">مفيش أسر{q ? ' بالاسم ده' : ' لسه. افتح أول أسرة!'}</p>)}
          </>
        )}
      </div>
      {toast}
    </main>
  )
}
