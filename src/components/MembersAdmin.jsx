// 👥 إدارة الأعضاء: بحث بالـID أو الاسم + ملف العضو كله في مكان واحد + حظر وتنظيف الاسم والصورة والنبذة والغلاف
// مفيش كوينز هنا خالص. كل التحقق والصلاحيات على السيرفر (members.pb.js) وكل حركة بتتسجل
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { pb } from '../pb/client.js'
import StaffFrameGive from './StaffFrameGive.jsx'
import './game-economy-admin.css'

const API = '/api/kemet/admin/members'
const num = (v) => Number(v || 0).toLocaleString('ar-EG')
const err = (e) => e?.response?.message || 'حصل خطأ، جرّب تاني'
const when = (s) => s ? new Date(String(s).replace(' ', 'T')).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' }) : ''
const ago = (s) => {
  if (!s) return 'مش معروف'
  const m = Math.round((Date.now() - new Date(String(s).replace(' ', 'T')).getTime()) / 60000)
  if (m < 5) return 'دلوقتي'
  if (m < 60) return `من ${num(m)} دقيقة`
  if (m < 1440) return `من ${num(Math.round(m / 60))} ساعة`
  return `من ${num(Math.round(m / 1440))} يوم`
}

export default function MembersAdmin({ showToast, initialUid }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState(null)
  const [one, setOne] = useState(null)
  const [busy, setBusy] = useState(false)
  const search = (text) => pb.send(API + '?q=' + encodeURIComponent((text ?? q).trim()), { requestKey: null }).then(setRes).catch((e) => showToast?.(err(e)))
  const open = (uid) => pb.send(API + '/one?uid=' + encodeURIComponent(uid), { requestKey: null }).then(setOne).catch((e) => showToast?.(err(e)))
  useEffect(() => { search(''); if (initialUid) open(initialUid) }, [initialUid])

  async function act(action, msg, needReason) {
    let reason = ''
    if (needReason) {
      reason = window.prompt(msg + '\nاكتب السبب:') || ''
      if (!reason.trim()) return
    } else if (!window.confirm(msg)) return
    setBusy(true)
    try { await pb.send(API + '/act', { method: 'POST', body: { uid: one.uid, action, reason } }); showToast?.('اتعمل ✓'); await open(one.uid) } catch (e) { showToast?.(err(e)) } finally { setBusy(false) }
  }

  if (one) {
    const m = one
    const protectedMember = m.admin || m.owner
    return (
      <section className="card game-economy-form gems-admin" aria-label="ملف العضو">
        <button type="button" className="pill-btn" onClick={() => setOne(null)}>→ رجوع للبحث</button>
        <div className="row" style={{ gap: 12, alignItems: 'center', marginTop: 8 }}>
          {m.avatar ? <img src={m.avatar} alt="" width="64" height="64" style={{ borderRadius: '50%', objectFit: 'cover' }} /> : <span style={{ fontSize: 40 }} aria-hidden="true">👤</span>}
          <div>
            <h2 style={{ margin: 0 }}>{m.name || 'من غير اسم'}</h2>
            <p className="muted" style={{ margin: 0 }}>ID <bdi dir="ltr">{m.num}</bdi>{m.guest ? ' · زائر' : ''}{m.admin ? ' · أدمن' : ''}{m.owner ? ' · المالك' : ''} · اتسجل {when(m.created)}</p>
            {m.ban && <p role="alert" style={{ margin: '4px 0 0' }}>⛔ محظور من {when(m.ban.created)}{m.ban.reason ? ` · السبب: ${m.ban.reason}` : ''}</p>}
          </div>
        </div>
        <p><Link to={`/u/${m.uid}`}>افتح البروفايل</Link></p>

        <dl className="gems-kpi">
          <div><dt>المستوى</dt><dd dir="ltr">Lv {m.lv}</dd></div>
          <div><dt>VIP</dt><dd>{m.vip ? num(m.vip) : 'لأ'}</dd></div>
          <div><dt>رتبة التحدي</dt><dd>{m.pk ? `${m.pk.tier.e} ${m.pk.tier.name}` : '—'}</dd></div>
          <div><dt>آخر ظهور</dt><dd>{ago(m.seen?.at)}</dd></div>
          <div><dt>هدايا بعتها</dt><dd>{num(m.giftsSent)}</dd></div>
          <div><dt>هدايا جاتله</dt><dd>{num(m.giftsGot)}</dd></div>
          <div><dt>بلاغات عليه</dt><dd>{num(m.reportsN)}</dd></div>
        </dl>
        {m.seen?.room && <p className="muted">موجود دلوقتي أو آخر مرة في: {m.seen.roomName || m.seen.room}</p>}
        {(m.city || m.gender || m.bio) && <p className="muted">{[m.gender === 'male' ? 'ولد' : m.gender === 'female' ? 'بنت' : '', m.city].filter(Boolean).join(' · ')}{m.bio ? ` · «${m.bio}»` : ''}</p>}

        {m.rooms.length > 0 && (
          <fieldset>
            <legend>🎙 غرفه</legend>
            {m.rooms.map((r) => <p key={r.id} style={{ margin: '2px 0' }}><Link to={`/voice/${r.id}`}>{r.name || r.id}</Link></p>)}
          </fieldset>
        )}

        <fieldset>
          <legend>🚩 آخر البلاغات عليه</legend>
          {!m.reports.length && <p className="muted">مفيش</p>}
          {m.reports.map((r, i) => <p key={i} style={{ margin: '2px 0' }}>{when(r.created)} · {r.reason}</p>)}
        </fieldset>

        {m.edit && !protectedMember && (
          <fieldset disabled={busy}>
            <legend>🛠 حركات</legend>
            <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
              {m.ban
                ? <button type="button" className="pill-btn pill-gold" onClick={() => act('unban', `فك حظر ${m.name}؟`)}>✅ فك الحظر</button>
                : <button type="button" className="pill-btn danger" onClick={() => act('ban', `حظر ${m.name} من الموقع كله؟`, true)}>⛔ حظر</button>}
              <button type="button" className="pill-btn" onClick={() => act('name', `تغيير اسم «${m.name}» لـ «عضو ${m.num}»؟`)}>✏️ اسم مش مناسب</button>
              {m.hasAvatar && <button type="button" className="pill-btn" onClick={() => act('avatar', 'شيل صورته؟')}>🖼 شيل الصورة</button>}
              {m.bio && <button type="button" className="pill-btn" onClick={() => act('bio', 'مسح النبذة؟')}>📝 مسح النبذة</button>}
              {m.hasCover && <button type="button" className="pill-btn" onClick={() => act('cover', 'شيل الغلاف؟')}>🌄 شيل الغلاف</button>}
            </div>
            <small className="muted">كل حركة بتتسجل باسمك. مفيش أي حاجة هنا بتمس الكوينز أو المشتريات.</small>
          </fieldset>
        )}
        {protectedMember && <p className="muted">ده حساب أدمن أو المالك، مينفعش تعمل عليه حركات من هنا.</p>}

        {!m.guest && <StaffFrameGive uid={m.uid} showToast={showToast} />}

        <fieldset>
          <legend>📝 اللي اتعمل على الحساب ده</legend>
          {!m.audit.length && <p className="muted">مفيش</p>}
          {m.audit.map((a, i) => <p key={i} style={{ margin: '2px 0' }}>{when(a.created)} · {a.by} · {a.action}</p>)}
        </fieldset>
      </section>
    )
  }

  return (
    <section className="card game-economy-form gems-admin" aria-label="الأعضاء">
      <h2>👥 الأعضاء</h2>
      <form className="row" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); search() }}>
        <input className="input" aria-label="ابحث بالـID أو الاسم" placeholder="ID العضو أو اسمه" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" className="pill-btn pill-gold">بحث</button>
      </form>
      {!res && <p role="status">بيحمّل…</p>}
      {res?.reported && <p className="muted">أكتر الأعضاء اللي اتبلغ عنهم آخر ٧ أيام:</p>}
      {res && !res.list.length && <p className="muted">{res.reported ? 'مفيش بلاغات آخر ٧ أيام' : 'مفيش حد بالاسم أو الـID ده'}</p>}
      {res?.list.map((u) => (
        <button key={u.uid} type="button" className="menu-item" onClick={() => open(u.uid)}>
          {u.name || 'من غير اسم'} <span className="muted">· ID <bdi dir="ltr">{u.num}</bdi>{u.guest ? ' · زائر' : ''}{u.reports ? ` · ${num(u.reports)} بلاغ` : ''}</span>
        </button>
      ))}
    </section>
  )
}
