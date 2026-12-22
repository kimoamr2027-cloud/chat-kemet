// 📊 مكسب وخسارة ألعاب الحظ والزهر: تشغيل/إيقاف + نسبة المكسب لكل لعبة + إحصائيات ٧ أيام + سجل التغييرات
// نسبة المكسب ١٠٠٪ = اللعبة زي ما هي. أي تغيير بيتعرض للمراجعة الأول قبل الحفظ
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import './game-economy-admin.css'

const endpoint = '/api/kemet/admin/luck-economy'
const num = (v) => Number(v || 0).toLocaleString('ar-EG', { maximumFractionDigits: 1 })
const pct = (v) => num(v) + '٪'

export default function LuckEconomyAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [edit, setEdit] = useState(null)
  const [review, setReview] = useState(false)
  const [busy, setBusy] = useState(false)
  async function load() {
    try { const r = await pb.send(endpoint, { requestKey: null }); setD(r); setEdit(r.settings.games); setError('') }
    catch (e) { setError(e?.response?.message || 'تعذّر تحميل الإعدادات') }
  }
  useEffect(() => { load() }, [])
  if (error) return <p role="alert">{error} <button type="button" className="pill-btn" onClick={load}>جرّب تاني</button></p>
  if (!d || !edit) return <p role="status">بيحمّل…</p>
  const saved = d.settings.games
  const keys = Object.keys(d.meta)
  const changed = keys.filter((k) => JSON.stringify(saved[k]) !== JSON.stringify(edit[k]))
  const stat = (k) => d.report.find((r) => r.game === k)
  const set = (k, patch) => { setReview(false); setEdit((x) => ({ ...x, [k]: { ...x[k], ...patch } })) }
  async function save() {
    if (!changed.length || busy) return
    if (!review) { setReview(true); return }
    setBusy(true)
    try {
      await pb.send(endpoint, { method: 'POST', body: { revision: d.settings.revision, games: edit }, requestKey: null })
      showToast?.('اتحفظ ✅ وهيشتغل من اللفة الجاية')
      setReview(false)
      await load()
    } catch (e) { showToast?.(e?.response?.message || 'تعذّر الحفظ') }
    finally { setBusy(false) }
  }
  return (
    <section className="card admin-card game-economy-admin">
      <h2>ألعاب الحظ والزهر</h2>
      <p>«نسبة المكسب» بتتطبّق على أي مكسب في اللعبة. ١٠٠٪ = اللعبة زي ما هي. فرص الكسب نفسها مابتتغيرش، اللي بيتغير قيمة المكسب بس.</p>
      <p>الإحصائيات الفعلية لآخر ٧ أيام</p>
      <div className="game-economy-list">
        {keys.map((k) => {
          const m = d.meta[k], g = edit[k], s = stat(k)
          const est = (m.base * g.pay) / 100
          return (
            <article className="game-economy-game" key={k}>
              <div><h3>{m.name}</h3><small>{saved[k].enabled ? 'مفعّلة' : 'متوقفة'}{saved[k].pay !== 100 ? ` · نسبة المكسب ${pct(saved[k].pay)}` : ''}</small></div>
              <dl>
                <div><dt>اللفات</dt><dd>{num(s?.rounds)}</dd></div>
                <div><dt>اللاعبين</dt><dd>{num(s?.players)}</dd></div>
                <div><dt>اتراهن</dt><dd>{num(s?.entries)}</dd></div>
                <div><dt>اتكسب</dt><dd>{num(s?.paid)}</dd></div>
                <div><dt>رجع فعلاً</dt><dd>{s?.entries ? pct((s.paid / s.entries) * 100) : '—'}</dd></div>
              </dl>
              <label><input type="checkbox" checked={g.enabled} disabled={busy} onChange={(e) => set(k, { enabled: e.target.checked })} /> اللعبة شغالة</label>
              <label>نسبة المكسب: <b>{pct(g.pay)}</b>
                <input type="range" min={m.min} max={m.max} step="1" value={g.pay} disabled={busy} onChange={(e) => set(k, { pay: Number(e.target.value) })} />
              </label>
              <small>المتوقع يرجع للاعب: <b>{pct(est)}</b> (الأساسي {pct(m.base)}) · المسموح من {pct(m.min)} لـ {pct(m.max)}</small>
              {g.pay !== 100 && <button type="button" className="pill-btn" disabled={busy} onClick={() => set(k, { pay: 100 })}>رجّعها ١٠٠٪</button>}
            </article>
          )
        })}
      </div>
      {review && changed.length > 0 && (
        <div className="card" role="region" aria-label="مراجعة التغييرات">
          <h3>راجع قبل الحفظ</h3>
          <ul>
            {changed.map((k) => (
              <li key={k}>{d.meta[k].name}: {saved[k].enabled === edit[k].enabled ? '' : (edit[k].enabled ? 'هتتشغّل · ' : 'هتتوقف · ')}{saved[k].pay === edit[k].pay ? '' : `نسبة المكسب ${pct(saved[k].pay)} ← ${pct(edit[k].pay)}`}</li>
            ))}
          </ul>
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn-primary" disabled={!changed.length || busy} onClick={save}>{review ? 'تأكيد الحفظ' : `حفظ${changed.length ? ` (${num(changed.length)})` : ''}`}</button>
        {changed.length > 0 && <button type="button" className="pill-btn" disabled={busy} onClick={() => { setEdit(saved); setReview(false) }}>إلغاء التغييرات</button>}
      </div>
      <h3>سجل التغييرات</h3>
      {d.history.length ? (
        <ul>
          {d.history.map((h) => {
            const ks = keys.filter((k) => h.previous && JSON.stringify(h.previous.games?.[k]) !== JSON.stringify(h.current?.games?.[k]))
            return <li key={h.id}><small dir="ltr">{h.at?.slice(0, 16)}</small> {h.actor}: {ks.map((k) => `${d.meta[k].name} ${h.previous.games[k].enabled !== h.current.games[k].enabled ? (h.current.games[k].enabled ? 'اتشغّلت' : 'اتوقفت') : ''} ${h.previous.games[k].pay !== h.current.games[k].pay ? `${pct(h.previous.games[k].pay)}←${pct(h.current.games[k].pay)}` : ''}`).join(' · ') || 'أول حفظ'}</li>
          })}
        </ul>
      ) : <p>مفيش تغييرات لسه</p>}
    </section>
  )
}
