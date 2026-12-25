// ⚔️ إعدادات التحدي (PK): تشغيل كل نوع، المدد، وقت الضعف، الورد ببلاش، مدة الدعوة + إحصائيات + سجل واسترجاع
// كل التحقق على السيرفر (pkcfg.js). جوايز أبطال الأسبوع بتتعرض بس (كوينز = نظام مالي، تغييرها محتاج موافقة)
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import './game-economy-admin.css'
import { fmtC } from '../cu.js'

const API = '/api/kemet/admin/pk'
const num = (v) => Number(v || 0).toLocaleString('ar-EG')
const err = (e) => e?.response?.message || 'حصل خطأ، جرّب تاني'
const when = (s) => s ? new Date(String(s).replace(' ', 'T')).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' }) : ''
const FLAGS = ['roomOn', 'teamsOn', 'liveOn']
const EXTRA = ['seasonOn', 'cardOn']
const LISTS = ['roomMins', 'teamMins', 'liveMins']
const NUMS = ['doubleSec', 'roseMax', 'roseGap', 'inviteSec']
const XNUMS = ['winPts', 'losePts', 'cardSec']
const KEYS = [...FLAGS, ...EXTRA, ...LISTS, ...NUMS, ...XNUMS]
const BOOL = [...FLAGS, ...EXTRA]
const NAMES = {
  roomOn: 'تحدي اتنين في الغرفة', teamsOn: 'تحدي الفرق', liveOn: 'تحدي اللايف',
  roomMins: 'مدد تحدي الغرفة', teamMins: 'مدد تحدي الفرق', liveMins: 'مدد تحدي اللايف',
  seasonOn: 'مواسم ورتب التحدي', winPts: 'نقط الموسم للفوز', losePts: 'نقط الموسم اللي بتتخصم للخسارة',
  cardOn: 'كارت الضعف (ببلاش)', cardSec: 'مدة كارت الضعف (ثانية)',
  doubleSec: 'وقت الضعف في الآخر (ثانية)', roseMax: 'عدد الورد ببلاش لكل داعم', roseGap: 'الوقت بين كل وردة (ثانية)', inviteSec: 'مدة الدعوة (ثانية)',
}
const pick = (c) => Object.fromEntries(KEYS.map((k) => [k, Array.isArray(c[k]) ? [...c[k]] : c[k]]))
const body = (f) => Object.fromEntries(KEYS.map((k) => [k, BOOL.includes(k) ? !!f[k] : LISTS.includes(k) ? [...f[k]].sort((a, b) => a - b) : +f[k]]))
const show = (v) => Array.isArray(v) ? v.join('، ') + ' د' : typeof v === 'boolean' ? (v ? 'شغال' : 'مقفول') : String(v)

export default function PkAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = () => pb.send(API, { requestKey: null }).then((r) => { setD(r); setF(pick(r.cfg)); setError('') }).catch((e) => setError(err(e)))
  useEffect(() => { load() }, [])
  if (error) return <p role="alert">{error} <button type="button" className="pill-btn" onClick={load}>جرّب تاني</button></p>
  if (!d || !f) return <p role="status">بيحمّل…</p>
  const changed = JSON.stringify(body(f)) !== JSON.stringify(body(pick(d.cfg)))
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const toggleMin = (k, m) => setF((x) => ({ ...x, [k]: x[k].includes(m) ? x[k].filter((y) => y !== m) : [...x[k], m] }))
  const empty = LISTS.find((k) => !f[k].length)
  async function send(extra, msg) {
    if (!window.confirm(msg)) return
    setBusy(true)
    try { await pb.send(API, { method: 'POST', body: { rev: d.cfg.rev, ...extra } }); showToast?.('اتحفظ ✓'); await load() } catch (e) { showToast?.(err(e)) } finally { setBusy(false) }
  }
  const field = (k) => (
    <label key={k}>{NAMES[k]} <input className="input" type="number" value={f[k]} min={d.hard[k][0]} max={d.hard[k][1]} onChange={(e) => set(k, e.target.value)} /></label>
  )
  const mins = (k) => (
    <div key={k}>
      <p className="muted" style={{ margin: '8px 0 4px' }}>{NAMES[k]}</p>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
        {d.mins.map((m) => (
          <button key={m} type="button" aria-pressed={f[k].includes(m)} className={`pill-btn ${f[k].includes(m) ? 'pill-gold' : ''}`} onClick={() => toggleMin(k, m)}>{num(m)} د</button>
        ))}
      </div>
    </div>
  )
  const s = d.stats
  return (
    <section className="card game-economy-form gems-admin" aria-label="التحدي">
      <h2>⚔️ التحدي (PK)</h2>
      <p className="muted">النسخة الحالية: <b>{num(d.cfg.rev)}</b>{d.edit ? '' : ' · مشاهدة بس'}. التعديل بيتطبق على التحديات الجديدة. التحدي اللي شغال دلوقتي بيكمل بمدته.</p>

      <fieldset>
        <legend>📊 الإحصائيات</legend>
        <dl className="gems-kpi">
          <div><dt>شغالين دلوقتي</dt><dd>{num(s.now)}</dd></div>
          <div><dt>خلصوا النهارده</dt><dd>{num(s.today)}</dd></div>
          <div><dt>خلصوا آخر ٧ أيام</dt><dd>{num(s.week)}</dd></div>
        </dl>
        <table className="game-economy-table">
          <thead><tr><th>النوع (آخر ٧ أيام)</th><th>العدد</th></tr></thead>
          <tbody>
            <tr><th>اتنين في الغرفة</th><td>{num(s.weekRoom)}</td></tr>
            <tr><th>فرق</th><td>{num(s.weekTeams)}</td></tr>
            <tr><th>لايف</th><td>{num(s.weekLive)}</td></tr>
          </tbody>
        </table>
      </fieldset>

      <fieldset disabled={!d.edit || busy}>
        <legend>🔘 تشغيل</legend>
        {FLAGS.map((k) => <label key={k}>{NAMES[k]} <input type="checkbox" checked={!!f[k]} onChange={(e) => set(k, e.target.checked)} /></label>)}
        <small className="muted">لو قفلت نوع، زرار التحدي بتاعه بيختفي عند الكل. التحديات الشغالة بتكمل عادي.</small>
      </fieldset>

      <fieldset disabled={!d.edit || busy}>
        <legend>⏱ المدد اللي تظهر للمشرف أو المضيف</legend>
        {LISTS.map(mins)}
        {empty && <p role="alert">{NAMES[empty]}: لازم تختار مدة واحدة على الأقل</p>}
      </fieldset>

      <fieldset disabled={!d.edit || busy}>
        <legend>🔥 النقط والورد</legend>
        {NUMS.map(field)}
        <small className="muted">وقت الضعف: آخر كام ثانية النقط فيهم بتتحسب ×٢ (صفر = من غير ضعف). الورد ببلاش مابيكلفش كوينز، وكل وردة = نقطة.</small>
      </fieldset>

      <fieldset disabled={!d.edit || busy}>
        <legend>🏅 الموسم وكارت الضعف</legend>
        {EXTRA.map((k) => <label key={k}>{NAMES[k]} <input type="checkbox" checked={!!f[k]} onChange={(e) => set(k, e.target.checked)} /></label>)}
        {XNUMS.map(field)}
        <small className="muted">الموسم شهر بتوقيت مصر. الرتب: {d.tiers.map((t) => `${t.e} ${t.name} (${num(t.min)})`).join(' · ')}. الجايزة رتبة ولقب بس، من غير كوينز. كارت الضعف مرة واحدة لكل ناحية في التحدي، وبيضاعف نقط الناحية دي للمدة دي.</small>
      </fieldset>

      <fieldset>
        <legend>🏆 جوايز أبطال الأسبوع</legend>
        <p>{d.prizes.map((p, i) => `المركز ${num(i + 1)}: ${fmtC(p)} كوين`).join(' · ')}</p>
        <small className="muted">دي بتتعرض بس. تغييرها بيمس الكوينز، فمحتاج موافقة الأول.</small>
      </fieldset>

      {d.edit && (
        <div className="row">
          <button type="button" className="pill-btn pill-gold" disabled={!changed || busy || !!empty} onClick={() => send(body(f), 'حفظ إعدادات التحدي؟')}>حفظ</button>
          <button type="button" className="pill-btn" disabled={!changed || busy} onClick={() => setF(pick(d.cfg))}>تراجع</button>
          <button type="button" className="pill-btn" disabled={busy} onClick={() => setF(pick(d.def))}>الإعدادات الأصلية</button>
        </div>
      )}

      <fieldset>
        <legend>🕘 النسخ القديمة</legend>
        {!d.history.length && <p className="muted">لسه مفيش تعديلات</p>}
        {d.history.map((h) => (
          <div key={h.rev} className="row" style={{ justifyContent: 'space-between' }}>
            <span>نسخة {num(h.rev)} · {when(h.at)} · {h.by}</span>
            {d.edit && <button type="button" className="pill-btn" disabled={busy} onClick={() => send({ restore: h.rev }, `ترجع لإعدادات النسخة ${h.rev}؟`)}>استرجاع</button>}
          </div>
        ))}
      </fieldset>

      <fieldset>
        <legend>📝 سجل التعديلات</legend>
        {!d.changes.length && <p className="muted">مفيش</p>}
        {d.changes.map((c) => (
          <details key={c.id}>
            <summary>{when(c.at)} · {c.by} · {c.action} → نسخة {num(c.rev)}</summary>
            <ul>{c.changed.map((k) => <li key={k}>{NAMES[k] || k}: كان {show(c.previous?.[k])} · بقى {show(c.current?.[k])}</li>)}</ul>
          </details>
        ))}
      </fieldset>
    </section>
  )
}
