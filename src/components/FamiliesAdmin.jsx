// 👨‍👩‍👧 إدارة العائلات: البحث، تغيير اسم أو شعار مش مناسب، مسح النبذة، قفل عائلة بسبب، والإعدادات
// كل التحقق والصلاحيات على السيرفر (families.pb.js) وكل حركة بتتسجل
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { pb } from '../pb/client.js'
import './game-economy-admin.css'

const num = (v) => Number(v || 0).toLocaleString('ar-EG')
const err = (e) => e?.response?.message || 'حصل خطأ، جرّب تاني'
const when = (s) => { try { return new Date(String(s).replace(' ', 'T')).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }) } catch { return '' } }

export default function FamiliesAdmin({ showToast, onOpenMember }) {
  const [d, setD] = useState(null)
  const [q, setQ] = useState('')
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = (qq = q) => pb.send('/api/kemet/admin/families' + (qq.trim() ? `?q=${encodeURIComponent(qq.trim())}` : ''), { requestKey: null })
    .then((x) => { setD(x); setF({ ...x.cfg }) }).catch((e) => showToast?.(err(e)))
  useEffect(() => { load('') }, [])
  async function act(fam, action, msg, needReason) {
    let reason = ''
    if (needReason) { reason = window.prompt(msg) || ''; if (!reason.trim()) return } else if (msg && !window.confirm(msg)) return
    setBusy(true)
    try { await pb.send('/api/kemet/admin/families/act', { method: 'POST', body: { id: fam.id, action, reason } }); showToast?.('اتعمل ✓'); await load() } catch (e) { showToast?.(err(e)) } finally { setBusy(false) }
  }
  async function saveCfg(restore) {
    if (restore && !window.confirm('ترجّع إعدادات العائلات الأصلية؟')) return
    setBusy(true)
    try {
      await pb.send('/api/kemet/admin/familycfg', { method: 'POST', body: restore ? { rev: d.cfg.rev, restore: true } : { rev: d.cfg.rev, on: !!f.on, minLv: Number(f.minLv), maxMembers: Number(f.maxMembers), perLevel: Number(f.perLevel), cap: Number(f.cap) } })
      showToast?.('اتحفظ ✓'); await load()
    } catch (e) { showToast?.(err(e)) } finally { setBusy(false) }
  }
  if (!d || !f) return <p role="status">بيحمّل…</p>
  const H = d.hard
  const field = (k, label) => (
    <label key={k}><span>{label} (من <bdi>{num(H[k][0])}</bdi> لـ <bdi>{num(H[k][1])}</bdi>)</span>
      <input className="input" type="number" inputMode="numeric" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  )
  return (
    <section className="card game-economy-form gems-admin dice-admin" aria-label="العائلات">
      <h2>👨‍👩‍👧 العائلات</h2>
      <dl className="gems-kpi">
        <div><dt>كل العائلات</dt><dd>{num(d.total)}</dd></div>
        <div><dt>العائلات شغالة</dt><dd>{d.cfg.on ? 'أيوه' : 'لأ'}</dd></div>
      </dl>
      <form onSubmit={(e) => { e.preventDefault(); load(q) }}>
        <input className="input" style={{ width: '100%', boxSizing: 'border-box' }} placeholder="🔎 اسم العائلة أو رقمها" aria-label="دوّر على عائلة" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      {!d.list.length && <p className="muted">مفيش عائلات</p>}
      {d.list.map((x) => (
        <div key={x.id} className="card admin-card" style={{ marginTop: 8 }}>
          <div className="row-line">
            <Link to={`/family/${x.id}`} className="row-title">{x.emoji} {x.name}{x.top ? ' 🏆' : ''}</Link>
            <span className="row-time">👥 {num(x.members)}/{num(x.max)}</span>
          </div>
          <p className="muted" style={{ margin: '2px 0' }}>
            رقم <bdi dir="ltr">{x.num}</bdi> · مستوى {num(x.lv)} · الكبير: {onOpenMember ? <button type="button" className="pill-btn" style={{ padding: '0 8px' }} onClick={() => onOpenMember(x.owner)}>{x.ownerName || 'عضو'}</button> : x.ownerName}
          </p>
          {x.bio && <p style={{ margin: '2px 0', fontSize: 13 }}>«{x.bio}»</p>}
          {d.edit && (
            <div className="mod-tools">
              <button type="button" className="pill-btn" disabled={busy} onClick={() => act(x, 'name', `تغيّر اسم «${x.name}» لـ «عائلة ${x.num}»؟`)}>✏️ اسم مش مناسب</button>
              <button type="button" className="pill-btn" disabled={busy} onClick={() => act(x, 'emoji', 'ترجّع الشعار للشعار العادي 👪؟')}>شعار مش مناسب</button>
              {x.bio && <button type="button" className="pill-btn" disabled={busy} onClick={() => act(x, 'bio', 'تمسح النبذة؟')}>امسح النبذة</button>}
              <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => act(x, 'close', `قفل «${x.name}»؟ كل الأعضاء هيخرجوا والكبير هيوصله إشعار. اكتب السبب:`, true)}>⛔ اقفل العائلة</button>
            </div>
          )}
        </div>
      ))}
      <h3>⚙️ الإعدادات</h3>
      {!d.full && <p className="muted">التعديل للأدمن أو المالك.</p>}
      <fieldset disabled={!d.full || busy}>
        <label className="check"><input type="checkbox" checked={!!f.on} onChange={(e) => setF({ ...f, on: e.target.checked })} /> العائلات شغالة للأعضاء</label>
        {field('minLv', 'المستوى المطلوب لفتح عائلة')}
        {field('maxMembers', 'أقصى عدد أعضاء في البداية')}
        {field('perLevel', 'زيادة الأعضاء مع كل مستوى للعائلة')}
        {field('cap', 'أقصى عدد أعضاء خالص')}
        <div className="mod-tools">
          <button type="button" className="pill-btn pill-gold" onClick={() => saveCfg(false)}>💾 احفظ</button>
          <button type="button" className="pill-btn" onClick={() => saveCfg(true)}>الإعدادات الأصلية</button>
        </div>
      </fieldset>
      <h3>سجل الحركات</h3>
      {!d.changes.length && <p className="muted">مفيش حركات لسه</p>}
      <ul className="gems-log">{d.changes.map((c) => <li key={c.id}>{c.action} · {c.by} · {when(c.at)}</li>)}</ul>
    </section>
  )
}
