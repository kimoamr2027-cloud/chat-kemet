// 👨‍👩‍👧 صفحة الأسرة: البيانات والمستوى، الأعضاء، الطلبات (للكبير والنواب)، والحركات
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Back } from '../components/Icons.jsx'
import { Avatar, useToast } from '../components/ui.jsx'
import { useAuth } from '../auth.jsx'
import { useAvatar } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { familyOne, familyAct, refreshFamilyOf, ROLE_AR, EMOJIS } from '../families.jsx'
import { ar } from '../utils.js'
import './families.css'

const err = (e) => e?.response?.message || 'حصلت مشكلة، جرّب تاني'

function Person({ p, children }) {
  const src = useAvatar(p.uid)
  return (
    <div className="card fam-person">
      <Link to={`/u/${p.uid}`} className="fam-person-main">
        <Avatar text={(p.name || '؟').charAt(0)} c={colorIndex(p.uid)} size={42} round src={src || undefined} uid={p.uid} />
        <span className="fam-body"><b>{p.name}</b><small>{p.role ? ROLE_AR[p.role] : 'طلب انضمام'}{p.num ? <> · ID <bdi dir="ltr">{p.num}</bdi></> : ''}</small></span>
      </Link>
      {children && <span className="fam-person-act">{children}</span>}
    </div>
  )
}

export default function Family() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [toast, showToast] = useToast()
  const [d, setD] = useState(null)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const load = () => familyOne(id).then(setD).catch((x) => { showToast(err(x)); setD({ gone: true }) })
  useEffect(() => { setD(null); load() }, [id])
  async function act(body, msg, ok) {
    if (msg && !window.confirm(msg)) return
    setBusy(true)
    try {
      await familyAct(body)
      if (ok) showToast(ok)
      refreshFamilyOf(user.uid); if (body.uid) refreshFamilyOf(body.uid)
      if (body.action === 'disband') { navigate('/families'); return }
      await load()
    } catch (x) { showToast(err(x)) } finally { setBusy(false) }
  }
  const f = d?.family
  const me = d?.myRole || ''
  const boss = me === 'owner' || me === 'vice'
  const pct = f ? Math.min(100, Math.round(((f.pts - f.from) / Math.max(1, f.next - f.from)) * 100)) : 0
  return (
    <main className="screen">
      <header className="head head-row">
        <Link to="/families" aria-label="رجوع" className="icon-btn"><Back /></Link>
        <h1 className="h-mid">{f ? `${f.emoji} ${f.name}` : 'الأسرة'}</h1>
      </header>
      <div className="kemet-bg list list-tight fam-page">
        {!d && <p className="empty">بيحمّل...</p>}
        {d?.gone && <p className="empty">الأسرة دي مش موجودة</p>}
        {f && (
          <>
            <section className={`card fam-hero ${f.top ? 'fam-row-top' : ''}`}>
              <span className="fam-hero-emoji" aria-hidden="true">{f.emoji}</span>
              <b className="fam-hero-name">{f.name}</b>
              {f.top && <span className="fam-top-tag">🏆 أسرة الأسبوع</span>}
              <small>رقم الأسرة <bdi dir="ltr">{f.num}</bdi> · 👥 {ar(f.members)}/{ar(f.max)}</small>
              {f.bio && <p className="fam-bio">{f.bio}</p>}
              <div className="fam-lv">
                <span>مستوى {ar(f.lv)}</span>
                <span className="lv-track"><i style={{ width: `${pct}%` }} /></span>
                <small>{f.lv >= 50 ? 'أعلى مستوى 👑' : `فاضل ${ar(f.next - f.pts)} نقطة`}</small>
              </div>
              <small>نقط الأسبوع ده: {ar(f.week)}</small>
            </section>

            {!me && <button type="button" className="btn-primary" disabled={busy} onClick={() => act({ action: 'request', id: f.id }, null, 'اتبعت طلبك ✓')}>🙋 اطلب تنضم</button>}
            {me === 'pending' && <button type="button" className="btn-outline" disabled={busy} onClick={() => act({ action: 'cancel' }, null, 'اتلغى الطلب')}>⏳ طلبك مستني… إلغاء الطلب</button>}

            {boss && d.pending.length > 0 && (
              <>
                <h2 className="fam-h">🙋 طلبات الانضمام ({ar(d.pending.length)})</h2>
                {d.pending.map((p) => (
                  <Person key={p.uid} p={p}>
                    <button type="button" className="pill-btn pill-gold" disabled={busy} onClick={() => act({ action: 'accept', uid: p.uid }, null, 'اتقبل ✓')}>قبول</button>
                    <button type="button" className="pill-btn" disabled={busy} onClick={() => act({ action: 'reject', uid: p.uid }, null, 'اترفض')}>رفض</button>
                  </Person>
                ))}
              </>
            )}

            <h2 className="fam-h">👥 الأعضاء</h2>
            {d.members.map((p) => {
              const canKick = p.uid !== user.uid && p.role !== 'owner' && (me === 'owner' || (me === 'vice' && p.role === 'member'))
              return (
                <Person key={p.uid} p={p}>
                  {me === 'owner' && p.role === 'member' && <button type="button" className="pill-btn" disabled={busy} onClick={() => act({ action: 'vice', uid: p.uid }, null, 'بقى نايب ⭐')}>خليه نايب</button>}
                  {me === 'owner' && p.role === 'vice' && <button type="button" className="pill-btn" disabled={busy} onClick={() => act({ action: 'unvice', uid: p.uid })}>شيل النيابة</button>}
                  {me === 'owner' && p.uid !== user.uid && <button type="button" className="pill-btn" disabled={busy} onClick={() => act({ action: 'transfer', uid: p.uid }, `تسلّم كبارة الأسرة لـ ${p.name}؟ هتبقى انت نايب.`, 'اتسلمت الكبارة 👑')}>👑 سلّمه</button>}
                  {canKick && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => act({ action: 'kick', uid: p.uid }, `تطلّع ${p.name} من الأسرة؟`, 'خرج من الأسرة')}>طلّعه</button>}
                </Person>
              )
            })}

            {me === 'owner' && (editing
              ? <EditForm f={f} busy={busy} onCancel={() => setEditing(false)} onSave={(v) => act({ action: 'edit', ...v }, null, 'اتحفظ ✓').then(() => setEditing(false))} />
              : <button type="button" className="btn-outline" onClick={() => setEditing(true)}>✏️ عدّل الاسم أو الشعار أو النبذة</button>)}
            {(me === 'vice' || me === 'member') && <button type="button" className="btn-outline" disabled={busy} onClick={() => act({ action: 'leave' }, 'تخرج من الأسرة؟ مش هتقدر تدخل أسرة تانية قبل يوم.', 'خرجت من الأسرة')}>🚪 اخرج من الأسرة</button>}
            {me === 'owner' && <button type="button" className="btn-danger" disabled={busy} onClick={() => act({ action: 'disband' }, `تقفل «${f.name}» خالص؟ كل الأعضاء هيخرجوا ومفيش رجوع.`, 'الأسرة اتقفلت')}>اقفل الأسرة</button>}
          </>
        )}
      </div>
      {toast}
    </main>
  )
}

function EditForm({ f, busy, onSave, onCancel }) {
  const [name, setName] = useState(f.name)
  const [emoji, setEmoji] = useState(f.emoji)
  const [bio, setBio] = useState(f.bio || '')
  return (
    <form className="card fam-create" onSubmit={(e) => { e.preventDefault(); onSave({ name, emoji, bio }) }}>
      <label>اسم الأسرة<input className="input" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} /></label>
      <span className="fam-pick-label">الشعار</span>
      <div className="fam-pick" role="radiogroup" aria-label="شعار الأسرة">
        {[...new Set([f.emoji, ...EMOJIS])].map((x) => <button key={x} type="button" role="radio" aria-checked={emoji === x} className={emoji === x ? 'on' : ''} onClick={() => setEmoji(x)}>{x}</button>)}
      </div>
      <label>نبذة<input className="input" value={bio} maxLength={120} onChange={(e) => setBio(e.target.value)} /></label>
      <div className="mod-tools">
        <button type="submit" className="pill-btn pill-gold" disabled={busy}>💾 احفظ</button>
        <button type="button" className="pill-btn" onClick={onCancel}>إلغاء</button>
      </div>
    </form>
  )
}
