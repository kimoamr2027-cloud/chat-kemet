// 🎖 إدّي/شيل إطار فريق لعضو (الأدمن الكامل أو المالك بس — السيرفر بيتأكد). مفيش كوينز.
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'

const API = '/api/kemet/admin/staffframe'
const err = (e) => e?.response?.message || 'حصل خطأ، جرّب تاني'
const DAYS = [[7, 'أسبوع'], [30, 'شهر'], [90, '٣ شهور'], [365, 'سنة'], [3650, 'دايم']]
const till = (t) => (t - Date.now() > 3000 * 864e5 ? 'دايم' : 'لحد ' + new Date(t).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo' }))

export default function StaffFrameGive({ uid, showToast }) {
  const [d, setD] = useState(null)
  const [pick, setPick] = useState('')
  const [days, setDays] = useState(30)
  const [busy, setBusy] = useState(false)
  const load = () => pb.send(API + '?uid=' + encodeURIComponent(uid), { requestKey: null }).then(setD).catch(() => setD(false))
  useEffect(() => { load() }, [uid]) // eslint-disable-line react-hooks/exhaustive-deps
  if (d === false || d === null) return null
  const src = (f) => pb.files.getURL({ id: f.rid, collectionId: f.collectionId, collectionName: 'vip_art' }, f.poster)
  const send = async (action, id) => {
    setBusy(true)
    try { await pb.send(API, { method: 'POST', body: { uid, action, id, days } }); showToast?.(action === 'give' ? 'اتدّى الإطار ✓' : 'اتشال الإطار ✓'); await load() } catch (e) { showToast?.(err(e)) } finally { setBusy(false) }
  }
  return (
    <fieldset disabled={busy} className="sfg">
      <legend>🎖 إطار الفريق</legend>
      {!d.list.length ? <p className="muted">لسه مفيش إطارات فريق منشورة. ارفعها من «👑 مركز VIP» ← «الأقسام» ← «🎖 الفريق».</p> : (
        <>
          <div className="sfg-grid">
            {d.list.map((f) => (
              <button key={f.id} type="button" className={`sfg-item ${pick === f.id ? 'on' : ''}`} aria-pressed={pick === f.id} onClick={() => setPick(f.id)}>
                {f.poster && <img src={src(f)} alt="" loading="lazy" />}
                <small>{f.name || 'إطار'}{d.has[f.id] ? ' ✓' : ''}</small>
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span>المدة:</span>
            {DAYS.map(([n, l]) => <button key={n} type="button" className={`pill-btn ${days === n ? 'pill-gold' : ''}`} aria-pressed={days === n} onClick={() => setDays(n)}>{days === n ? '✓ ' : ''}{l}</button>)}
          </div>
          <button type="button" className="btn-primary" disabled={!pick} onClick={() => send('give', pick)}>🎖 إدّي الإطار</button>
          {Object.keys(d.has).length > 0 && (
            <div>
              <b>معاه دلوقتي:</b>
              {d.list.filter((f) => d.has[f.id]).map((f) => (
                <p key={f.id} className="row" style={{ gap: 8, alignItems: 'center', margin: '4px 0' }}>
                  <span>{f.name || 'إطار'} · {till(d.has[f.id])}{d.worn === f.id ? ' · لابسه' : ''}</span>
                  <button type="button" className="pill-btn danger" onClick={() => window.confirm(`تشيل إطار «${f.name}»؟`) && send('take', f.id)}>شيله</button>
                </p>
              ))}
            </div>
          )}
          <small className="muted">الإطار شكل بس، مابيدّيش أي صلاحية. وكل حركة بتتسجل باسمك.</small>
        </>
      )}
    </fieldset>
  )
}
