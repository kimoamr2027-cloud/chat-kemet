// 👨‍👩‍👧 صفحة العائلة: البيانات والمستوى، الأعضاء، الطلبات (للكبير والنواب)، والحركات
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

// وش فرد في صف الأفراد: الصورة والاسم ودوره (القائد/نائب)
function Face({ p }) {
  const src = useAvatar(p.uid)
  return (
    <Link to={`/u/${p.uid}`} className="famx-face">
      <span className="famx-face-av">
        <Avatar text={(p.name || '؟').charAt(0)} c={colorIndex(p.uid)} size={54} round src={src || undefined} uid={p.uid} />
        {p.role !== 'member' && <em className={`famx-role famx-role-${p.role}`}>{p.role === 'owner' ? 'القائد' : 'نائب'}</em>}
      </span>
      <small>{p.name}</small>
    </Link>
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
        <h1 className="h-mid">{f ? `${f.emoji} ${f.name}` : 'العائلة'}</h1>
      </header>
      <div className="kemet-bg list list-tight fam-page">
        {!d && <p className="empty">بيحمّل...</p>}
        {d?.gone && <p className="empty">العائلة دي مش موجودة</p>}
        {f && (
          <>
            {/* 🏛 راس الصفحة: شعار العائلة واسمها وعدد الأفراد ورقمها */}
            <section className={`famx-hero ${f.top ? 'fam-row-top' : ''}`}>
              <span className="famx-logo" aria-hidden="true">{f.emoji}</span>
              <div className="famx-id">
                <b>{f.name}</b>
                <div className="famx-chips">
                  <span>👥 {ar(f.members)} فرد</span>
                  <span>مستوى {ar(f.lv)}</span>
                  {f.top && <span className="fam-top-tag">🏆 عائلة الأسبوع</span>}
                </div>
                <small>ID: <bdi dir="ltr">{f.num}</bdi></small>
              </div>
              {f.bio && <p className="famx-bio">{f.bio}</p>}
            </section>

            {/* 🏅 شرف العائلة: المستوى ونقط النشاط */}
            <section className="card famx-card">
              <h2 className="famx-h">شرف العائلة</h2>
              <div className="famx-lv">
                <span className="famx-lvbadge">{ar(f.lv)}</span>
                <div className="famx-lvbar">
                  <b>Lv.{f.lv}</b>
                  <span className="lv-track"><i style={{ width: `${pct}%` }} /></span>
                  <small>{f.lv >= 50 ? 'أعلى مستوى 👑' : <>نقط النشاط: <bdi dir="ltr">{ar(f.pts)}/{ar(f.next)}</bdi></>}</small>
                </div>
              </div>
              <div className="famx-tiles">
                <div><b>{ar(f.week)}</b><small>نقط الأسبوع ده</small></div>
                <div><b>{f.lv >= 50 ? '👑' : ar(Math.max(0, f.next - f.pts))}</b><small>{f.lv >= 50 ? 'أعلى مستوى' : 'فاضل للمستوى الجاي'}</small></div>
              </div>
            </section>

            {/* 👥 أفراد العائلة: صف بيتحرك بالعرض */}
            <section className="card famx-card">
              <h2 className="famx-h">أفراد العائلة ({ar(f.members)}/{ar(f.max)})</h2>
              <div className="famx-strip">
                {d.members.map((p) => <Face key={p.uid} p={p} />)}
              </div>
            </section>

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

            {boss && <h2 className="fam-h">⚙️ إدارة الأفراد</h2>}
            {boss && d.members.map((p) => {
              const canKick = p.uid !== user.uid && p.role !== 'owner' && (me === 'owner' || (me === 'vice' && p.role === 'member'))
              return (
                <Person key={p.uid} p={p}>
                  {me === 'owner' && p.role === 'member' && <button type="button" className="pill-btn" disabled={busy} onClick={() => act({ action: 'vice', uid: p.uid }, null, 'بقى نايب ⭐')}>خليه نايب</button>}
                  {me === 'owner' && p.role === 'vice' && <button type="button" className="pill-btn" disabled={busy} onClick={() => act({ action: 'unvice', uid: p.uid })}>شيل النيابة</button>}
                  {me === 'owner' && p.uid !== user.uid && <button type="button" className="pill-btn" disabled={busy} onClick={() => act({ action: 'transfer', uid: p.uid }, `تسلّم قيادة العائلة لـ ${p.name}؟ هتبقى انت نايب.`, 'اتسلمت الكبارة 👑')}>👑 سلّمه</button>}
                  {canKick && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => act({ action: 'kick', uid: p.uid }, `تطلّع ${p.name} من العائلة؟`, 'خرج من العائلة')}>طلّعه</button>}
                </Person>
              )
            })}

            {me === 'owner' && (editing
              ? <EditForm f={f} busy={busy} onCancel={() => setEditing(false)} onSave={(v) => act({ action: 'edit', ...v }, null, 'اتحفظ ✓').then(() => setEditing(false))} />
              : <button type="button" className="btn-outline" onClick={() => setEditing(true)}>✏️ عدّل الاسم أو الشعار أو النبذة</button>)}
            {(me === 'vice' || me === 'member') && <button type="button" className="btn-outline" disabled={busy} onClick={() => act({ action: 'leave' }, 'تخرج من العائلة؟ مش هتقدر تدخل عائلة تانية قبل يوم.', 'خرجت من العائلة')}>🚪 اخرج من العائلة</button>}
            {me === 'owner' && <button type="button" className="btn-danger" disabled={busy} onClick={() => act({ action: 'disband' }, `تقفل «${f.name}» خالص؟ كل الأعضاء هيخرجوا ومفيش رجوع.`, 'العائلة اتقفلت')}>اقفل العائلة</button>}
            {(!me || me === 'pending') && <div className="famx-joinpad" />}
          </>
        )}
      </div>
      {f && !me && <div className="famx-join"><button type="button" className="btn-primary" disabled={busy} onClick={() => act({ action: 'request', id: f.id }, null, 'اتبعت طلبك ✓')}>🙋 انضم للعائلة</button></div>}
      {f && me === 'pending' && <div className="famx-join"><button type="button" className="btn-outline" disabled={busy} onClick={() => act({ action: 'cancel' }, null, 'اتلغى الطلب')}>⏳ طلبك مستني… إلغاء الطلب</button></div>}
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
      <label>اسم العائلة<input className="input" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} /></label>
      <span className="fam-pick-label">الشعار</span>
      <div className="fam-pick" role="radiogroup" aria-label="شعار العائلة">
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
