// 🎙 إدارة الغرف الصوتية: القايمة وعدد الناس، قفل غرفة مخالفة، تغيير الاسم، شيل الصورة، تثبيت لحد ٣ غرف فوق
// كل التحقق والصلاحيات على السيرفر (roomsadmin.pb.js) وكل حركة بتتسجل
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { pb } from '../pb/client.js'
import './game-economy-admin.css'

const API = '/api/kemet/admin/rooms'
const num = (v) => Number(v || 0).toLocaleString('ar-EG')
const err = (e) => e?.response?.message || 'حصل خطأ، جرّب تاني'
const ago = (ms) => {
  if (!ms) return ''
  const m = Math.round((Date.now() - ms) / 60000)
  if (m < 5) return 'شغالة دلوقتي'
  if (m < 60) return `آخر نشاط من ${num(m)} دقيقة`
  if (m < 1440) return `آخر نشاط من ${num(Math.round(m / 60))} ساعة`
  return `آخر نشاط من ${num(Math.round(m / 1440))} يوم`
}

export default function RoomsAdmin({ showToast, onOpenMember }) {
  const [d, setD] = useState(null)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => pb.send(API, { requestKey: null }).then(setD).catch((e) => showToast?.(err(e)))
  useEffect(() => { load() }, [])
  async function act(room, action, extra, msg) {
    if (msg && !window.confirm(msg)) return
    setBusy(true)
    try { await pb.send(API + '/act', { method: 'POST', body: { id: room.id, action, ...extra } }); showToast?.('اتعمل ✓'); await load() } catch (e) { showToast?.(err(e)) } finally { setBusy(false) }
  }
  const close = (room) => {
    const reason = window.prompt(`قفل غرفة «${room.name}» بتاعة ${room.ownerName}؟\nصاحبها هيوصله إشعار بالسبب. اكتب السبب:`) || ''
    if (reason.trim()) act(room, 'close', { reason })
  }
  const rename = (room) => {
    const name = window.prompt('الاسم الجديد للغرفة (من ٢ لـ ٣٠ حرف):', room.name) || ''
    if (name.trim() && name.trim() !== room.name) act(room, 'rename', { name })
  }
  if (!d) return <p role="status">بيحمّل…</p>
  const t = q.trim()
  const list = t ? d.list.filter((r) => r.name.includes(t) || (r.ownerName || '').includes(t) || String(r.num) === t) : d.list
  const busyN = d.list.filter((r) => Math.max(r.here, r.seated) > 0).length
  return (
    <section className="card game-economy-form gems-admin" aria-label="الغرف">
      <h2>🎙 الغرف الصوتية</h2>
      <dl className="gems-kpi">
        <div><dt>كل الغرف</dt><dd>{num(d.list.length)}</dd></div>
        <div><dt>فيها ناس دلوقتي</dt><dd>{num(busyN)}</dd></div>
        <div><dt>متثبتة فوق</dt><dd>{num(d.pinned.length)} من ٣</dd></div>
      </dl>
      <input className="input" aria-label="ابحث باسم الغرفة أو صاحبها" placeholder="اسم الغرفة أو صاحبها أو رقمها" value={q} onChange={(e) => setQ(e.target.value)} />
      {!list.length && <p className="muted">مفيش غرف</p>}
      {list.map((r) => (
        <div key={r.id} className="card admin-card" style={{ marginTop: 8 }}>
          <div className="row-line">
            <Link to={`/voice/${r.id}`} className="row-title">{r.pinned ? '📌 ' : ''}{r.name}{r.locked ? ' 🔒' : ''}</Link>
            <span className="row-time">👥 {num(Math.max(r.here, r.seated))}</span>
          </div>
          <p className="muted" style={{ margin: '2px 0' }}>
            {r.official ? 'الغرفة الرسمية' : <>صاحبها: {onOpenMember ? <button type="button" className="pill-btn" style={{ padding: '0 8px' }} onClick={() => onOpenMember(r.owner)}>{r.ownerName || 'عضو'}</button> : r.ownerName}</>}
            {r.num ? <> · رقم <bdi dir="ltr">{r.num}</bdi></> : ''} · {ago(r.lastAt)}
          </p>
          {d.edit && (
            <div className="mod-tools">
              <button type="button" className="pill-btn" disabled={busy} onClick={() => act(r, r.pinned ? 'unpin' : 'pin')}>{r.pinned ? 'شيل التثبيت' : '📌 ثبّتها فوق'}</button>
              <button type="button" className="pill-btn" disabled={busy} onClick={() => rename(r)}>✏️ غيّر الاسم</button>
              {r.hasCover && <button type="button" className="pill-btn" disabled={busy} onClick={() => act(r, 'cover', {}, 'شيل صورة الغرفة؟')}>🖼 شيل الصورة</button>}
              {!r.official && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => close(r)}>⛔ اقفل الغرفة</button>}
            </div>
          )}
        </div>
      ))}
    </section>
  )
}
