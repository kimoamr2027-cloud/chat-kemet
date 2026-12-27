// 📊 مكسب وخسارة ألعاب الحظ والزهر: تشغيل/إيقاف + نسبة المكسب لكل لعبة + إحصائيات ٧ أيام + سجل التغييرات
// نسبة المكسب ١٠٠٪ = اللعبة زي ما هي. أي تغيير بيتعرض للمراجعة الأول قبل الحفظ
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import './game-economy-admin.css'
import { fmtC } from '../cu.js'

const endpoint = '/api/kemet/admin/luck-economy'
const num = (v) => Number(v || 0).toLocaleString('ar-EG', { maximumFractionDigits: 1 })
const pct = (v) => num(v) + '٪'
const DAYS = ['الحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت']
const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')
const toMin = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0) }
const when = (ms) => ms ? new Date(ms).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', weekday: 'long', hour: 'numeric', minute: '2-digit' }) : '—'
const left = (ms) => { const m = Math.max(0, Math.round((ms - Date.now()) / 60000)); return m >= 60 ? `${num(Math.floor(m / 60))} ساعة و${num(m % 60)} دقيقة` : `${num(m)} دقيقة` }
const pick = (s) => ({ games: s.games, happy: s.happy, maxWin: s.maxWin, winTo: s.winTo || 'coins', rake: s.rake ?? 10 })

export default function LuckEconomyAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [edit, setEdit] = useState(null)
  const [review, setReview] = useState(false)
  const [busy, setBusy] = useState(false)
  async function load() {
    try { const r = await pb.send(endpoint, { requestKey: null }); setD(r); setEdit(pick(r.settings)); setError('') }
    catch (e) { setError(e?.response?.message || 'تعذّر تحميل الإعدادات') }
  }
  useEffect(() => { load() }, [])
  if (error) return <p role="alert">{error} <button type="button" className="pill-btn" onClick={load}>جرّب تاني</button></p>
  if (!d || !edit) return <p role="status">بيحمّل…</p>
  const saved = d.settings.games
  const games = edit.games
  const keys = Object.keys(d.meta)
  const changedGames = keys.filter((k) => JSON.stringify(saved[k]) !== JSON.stringify(games[k]))
  const happyChanged = JSON.stringify(d.settings.happy) !== JSON.stringify(edit.happy)
  const capChanged = d.settings.maxWin !== edit.maxWin
  const winChanged = (d.settings.winTo || 'coins') !== edit.winTo
  const rakeChanged = (d.settings.rake ?? 10) !== edit.rake
  const changed = [...changedGames, ...(happyChanged ? ['happy'] : []), ...(capChanged ? ['cap'] : []), ...(winChanged ? ['win'] : []), ...(rakeChanged ? ['rake'] : [])]
  const stat = (k) => d.report.find((r) => r.game === k)
  const set = (k, patch) => { setReview(false); setEdit((x) => ({ ...x, games: { ...x.games, [k]: { ...x.games[k], ...patch } } })) }
  const setH = (patch) => { setReview(false); setEdit((x) => ({ ...x, happy: { ...x.happy, ...patch } })) }
  const h = edit.happy
  const hMax = Math.max(...keys.map((k) => d.meta[k].max))
  const cmp = d.compare || { in: {}, out: {} }
  const ret = (r) => (r?.entries ? pct((r.paid / r.entries) * 100) : '—')
  async function save() {
    if (!changed.length || busy) return
    if (!review) { setReview(true); return }
    setBusy(true)
    try {
      await pb.send(endpoint, { method: 'POST', body: { revision: d.settings.revision, ...edit }, requestKey: null })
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
      {d.alerts?.length > 0 && (
        <div className="card" role="alert" style={{ borderColor: '#ff5470' }}>
          <h3>⚠️ تنبيه: ألعاب صرفت النهارده أكتر من المتوقع</h3>
          <ul>{d.alerts.map((a) => <li key={a.game}>{d.meta[a.game].name}: رجع {pct(a.actual)} والمتوقع {pct(a.expected)} · اتراهن {num(a.entries)} واتكسب {num(a.paid)}{a.loss > 0 ? ` · التطبيق خسر ${num(a.loss)}` : ''}</li>)}</ul>
          <small>ممكن تكون حظ عادي. لو اتكرر، قلّل النسبة أو حط حد أقصى للمكسب.</small>
        </div>
      )}
      <article className="game-economy-game" aria-label="ساعة الحظ">
        <div><h3>⏰ ساعة الحظ</h3><small>{d.happy?.on ? `شغالة دلوقتي · فاضل ${left(d.happy.until)}` : d.settings.happy.enabled ? `الجاية: ${when(d.happy?.next)}` : 'متوقفة'}</small></div>
        <p>في الوقت ده (بتوقيت مصر) نسبة المكسب بتبقى أعلى للألعاب المختارة، وبعدها بترجع لوحدها. الأعضاء بيشوفوا إعلان في الغرف.</p>
        <label><input type="checkbox" checked={h.enabled} disabled={busy} onChange={(e) => setH({ enabled: e.target.checked })} /> ساعة الحظ مفعّلة</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <label>من <input type="time" className="input" value={hm(h.from)} disabled={busy} onChange={(e) => setH({ from: toMin(e.target.value) })} /></label>
          <label>لحد <input type="time" className="input" value={hm(h.to)} disabled={busy} onChange={(e) => setH({ to: toMin(e.target.value) })} /></label>
        </div>
        {h.to < h.from && <small>بتعدّي نص الليل وبتخلص تاني يوم</small>}
        <div role="group" aria-label="الأيام" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {DAYS.map((n, i) => <label key={i}><input type="checkbox" checked={h.days.includes(i)} disabled={busy} onChange={(e) => setH({ days: e.target.checked ? [...h.days, i].sort() : h.days.filter((x) => x !== i) })} /> {n}</label>)}
        </div>
        <small>{h.days.length ? '' : 'مفيش أيام متعلّمة = كل يوم'}</small>
        <label>نسبة المكسب في الساعة: <b>{pct(h.pay)}</b>
          <input type="range" min="50" max={hMax} step="1" value={h.pay} disabled={busy} onChange={(e) => setH({ pay: Number(e.target.value) })} />
        </label>
        <small>كل لعبة مش هتعدّي الحد الأقصى بتاعها.</small>
        <div role="group" aria-label="ألعاب ساعة الحظ" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {keys.map((k) => <label key={k}><input type="checkbox" checked={h.games.includes(k)} disabled={busy} onChange={(e) => setH({ games: e.target.checked ? [...h.games, k] : h.games.filter((x) => x !== k) })} /> {d.meta[k].name}</label>)}
        </div>
        <small>{h.games.length ? '' : 'مفيش ألعاب متعلّمة = كل الألعاب'}</small>
        <dl>
          <div><dt>جوه الساعة: لفات</dt><dd>{num(cmp.in.rounds)}</dd></div>
          <div><dt>رجع</dt><dd>{ret(cmp.in)}</dd></div>
          <div><dt>برّاها: لفات</dt><dd>{num(cmp.out.rounds)}</dd></div>
          <div><dt>رجع</dt><dd>{ret(cmp.out)}</dd></div>
        </dl>
        <small>مقارنة آخر ٧ أيام</small>
      </article>
      <article className="game-economy-game" aria-label="أقصى مكسب في اللفة">
        <div><h3>🛡️ أقصى مكسب في اللفة</h3><small>{d.settings.maxWin ? fmtC(d.settings.maxWin) + ' كوين' : 'من غير حد'}</small></div>
        <p>محدش يكسب أكتر من الرقم ده في لفة واحدة في كل ألعاب الحظ والزهر. ٠ = من غير حد.</p>
        <input type="number" className="input" min="0" max="1000000" step="100" value={edit.maxWin} disabled={busy} onChange={(e) => { setReview(false); setEdit((x) => ({ ...x, maxWin: Math.max(0, Math.floor(Number(e.target.value) || 0)) })) }} aria-label="أقصى مكسب في اللفة" />
        {edit.maxWin > 0 && edit.maxWin < 100 && <small role="alert">أقل رقم ١٠٠</small>}
      </article>
      <article className="game-economy-game" aria-label="المكسب بيرجع إيه">
        <div><h3>🪙 المكسب بيرجع إيه</h3><small>{(d.settings.winTo || 'coins') === 'coins' ? 'كوينز عادية' : 'كوينز حظ'}</small></div>
        <p>الرهان دايماً من الكوينز العادية. المكسب (ألعاب الحظ وهدية الحظ) بيرجع:</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[['coins', 'كوينز عادية (زي باقي التطبيقات)'], ['lucky', 'كوينز حظ (للهدايا بس)']].map(([k, t]) => (
            <button type="button" key={k} className={`pill-btn ${edit.winTo === k ? 'on' : ''}`} aria-pressed={edit.winTo === k} disabled={busy} onClick={() => { setReview(false); setEdit((x) => ({ ...x, winTo: k })) }}>{edit.winTo === k ? '✓ ' : ''}{t}</button>
          ))}
        </div>
        <small>الكوينز اللي بتتكسب بتتحسب «مجانية» زي هدية الترحيب: الهدية اللي بتتبعت بيها مابتدّيش المضيف أرباح غير لو «الكوينز المجانية تعمل أرباح» شغالة في سياسة الأرباح.</small>
      </article>
      <article className="game-economy-game" aria-label="نسبة التطبيق من الترابيزات">
        <div><h3>🎲 نسبة التطبيق من الترابيزات</h3><small>{num(d.settings.rake ?? 10)}٪</small></div>
        <p>لودو ودومينو وأونو وكيرم وبلياردو: كل لاعب بيدفع الدخولية، والفايز بياخد الحصالة ناقص النسبة دي.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[0, 5, 10, 15, 20].map((v) => (
            <button type="button" key={v} className={`pill-btn ${edit.rake === v ? 'on' : ''}`} aria-pressed={edit.rake === v} disabled={busy} onClick={() => { setReview(false); setEdit((x) => ({ ...x, rake: v })) }}>{edit.rake === v ? '✓ ' : ''}{num(v)}٪</button>
          ))}
        </div>
      </article>
      <p>الإحصائيات الفعلية لآخر ٧ أيام</p>
      <div className="game-economy-list">
        {keys.map((k) => {
          const m = d.meta[k], g = games[k], s = stat(k)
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
            {changedGames.map((k) => (
              <li key={k}>{d.meta[k].name}: {saved[k].enabled === games[k].enabled ? '' : (games[k].enabled ? 'هتتشغّل · ' : 'هتتوقف · ')}{saved[k].pay === games[k].pay ? '' : `نسبة المكسب ${pct(saved[k].pay)} ← ${pct(games[k].pay)}`}</li>
            ))}
            {happyChanged && <li>⏰ ساعة الحظ: {h.enabled ? `${DAYS.filter((_, i) => !h.days.length || h.days.includes(i)).join('، ')} من ${hm(h.from)} لـ ${hm(h.to)} بنسبة ${pct(h.pay)} · ${h.games.length ? h.games.map((k) => d.meta[k].name).join('، ') : 'كل الألعاب'}` : 'هتتوقف'}</li>}
            {winChanged && <li>🪙 المكسب: {edit.winTo === 'coins' ? 'كوينز عادية' : 'كوينز حظ'}</li>}
            {rakeChanged && <li>🎲 نسبة التطبيق من الترابيزات: {num(d.settings.rake ?? 10)}٪ ← {num(edit.rake)}٪</li>}
            {capChanged && <li>🛡️ أقصى مكسب في اللفة: {d.settings.maxWin ? num(d.settings.maxWin) : 'من غير حد'} ← {edit.maxWin ? num(edit.maxWin) : 'من غير حد'}</li>}
          </ul>
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn-primary" disabled={!changed.length || busy} onClick={save}>{review ? 'تأكيد الحفظ' : `حفظ${changed.length ? ` (${num(changed.length)})` : ''}`}</button>
        {changed.length > 0 && <button type="button" className="pill-btn" disabled={busy} onClick={() => { setEdit(pick(d.settings)); setReview(false) }}>إلغاء التغييرات</button>}
      </div>
      <h3>سجل التغييرات</h3>
      {d.history.length ? (
        <ul>
          {d.history.map((h) => {
            const ks = keys.filter((k) => h.previous && JSON.stringify(h.previous.games?.[k]) !== JSON.stringify(h.current?.games?.[k]))
            const parts = ks.map((k) => `${d.meta[k].name} ${h.previous.games[k].enabled !== h.current.games[k].enabled ? (h.current.games[k].enabled ? 'اتشغّلت' : 'اتوقفت') : ''} ${h.previous.games[k].pay !== h.current.games[k].pay ? `${pct(h.previous.games[k].pay)}←${pct(h.current.games[k].pay)}` : ''}`)
            if (h.previous && JSON.stringify(h.previous.happy) !== JSON.stringify(h.current?.happy)) parts.push(h.current?.happy?.enabled ? `⏰ ساعة الحظ ${hm(h.current.happy.from)}–${hm(h.current.happy.to)} ${pct(h.current.happy.pay)}` : '⏰ ساعة الحظ اتوقفت')
            if (h.previous && (h.previous.maxWin || 0) !== (h.current?.maxWin || 0)) parts.push(`🛡️ أقصى مكسب ${h.current.maxWin ? num(h.current.maxWin) : 'من غير حد'}`)
            return <li key={h.id}><small dir="ltr">{h.at?.slice(0, 16)}</small> {h.actor}: {parts.join(' · ') || 'أول حفظ'}</li>
          })}
        </ul>
      ) : <p>مفيش تغييرات لسه</p>}
    </section>
  )
}
