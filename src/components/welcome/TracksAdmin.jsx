// 💰✨ أرقام مستوى الثروة والسحر: كام كوينز لكل مستوى في كل شريحة (١–٩، ١٠–١٩ ...)
// لحد ما تحفظ: الأرقام اللي ظاهرة هي نفس الحسبة الحالية بالظبط
import { useEffect, useState } from 'react'
import { pb } from '../../pb/client.js'
import { cvS, inC } from '../../cu.js'

const fmt = new Intl.NumberFormat('ar-EG')
const bandName = (b) => b === 0 ? '١ ← ٩' : b === 14 ? '١٤٠ ← ١٥٠' : `${fmt.format(b * 10)} ← ${fmt.format(b * 10 + 9)}`
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'
// إجمالي الكوينز علشان يوصل لأول كل شريحة (١٠، ٢٠، ...)
function totals(bands) {
  const out = []; let sum = 0
  for (let b = 0; b < bands.length; b++) { sum += (b === 0 ? 9 : 10) * (parseInt(bands[b], 10) || 0); out.push(sum) }
  return out
}

// 📋 جدول المالك «تقسيم ٨٠٠ مليون من لفل ١ لـ ١٥٠» (الثروة والسحر نفس القيمة، بالأرقام اللي العضو بيشوفها)
const T800 = [50000, 130000, 360000, 740000, 1270000, 1960000, 2800000, 3790000, 4940000, 6240000, 7690000, 9290000, 11050000, 12960000, 15020000]

export default function TracksAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = () => pb.send('/api/kemet/admin/level-tracks', { requestKey: null }).then((r) => { setD(r); setF({ wealthFrom: r.cfg.wealthFrom, wealth: r.cfg.wealth.map(cvS), charm: r.cfg.charm.map(cvS) }) /* بوحدة العرض (cu.js) */ }).catch((e) => showToast?.(err(e)))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!d || !f) return <section className="wa-card"><p className="wa-hint">بيحمّل أرقام المستويات...</p></section>
  const save = async (reset) => {
    if (reset && !window.confirm('ترجّع أرقام الثروة والسحر للحسبة الأصلية؟')) return
    setBusy(true)
    try {
      await pb.send('/api/kemet/admin/level-tracks', { method: 'POST', body: reset ? { rev: d.cfg.rev, reset: true } : { rev: d.cfg.rev, wealthFrom: f.wealthFrom, wealth: f.wealth.map(inC), charm: f.charm.map(inC) } })
      showToast?.('✓ اتحفظت أرقام المستويات'); await load()
    } catch (e) { showToast?.(err(e)) }
    setBusy(false)
  }
  const set = (k, b, v) => setF((x) => ({ ...x, [k]: x[k].map((o, i) => i === b ? v.replace(/[^\d]/g, '').slice(0, 11) : o) }))
  const tw = totals(f.wealth), tc = totals(f.charm)
  return (
    <section className="wa-card tracks-admin">
      <h3>💰✨ كام كوينز لكل مستوى (الثروة والسحر)</h3>
      <p className="wa-hint">اكتب كام كوينز العضو محتاجها علشان يعدّي <b>كل مستوى</b> جوه الشريحة. مثلاً لو كتبت ٣٠٬٠٠٠ قدام «١ ← ٩» يبقى كل مستوى من ١ لـ ٩ محتاج ٣٠٬٠٠٠ كوينز. العمود الصغير بيوريك الإجمالي علشان يوصل لأول الشريحة اللي بعدها.</p>
      {!d.cfg.custom && <p className="wa-hint">✅ الأرقام دي هي الحسبة الحالية. محدش مستواه هيتغير لحد ما تعدّل وتحفظ.</p>}
      {!d.edit && <p className="wa-hint">👀 انت بتشوف بس (التعديل للأدمن).</p>}
      <fieldset className="tracks-from" disabled={!d.edit}>
        <legend>💰 الثروة بتزيد من:</legend>
        <label className="wa-row"><input type="radio" name="wfrom" checked={f.wealthFrom === 'gifts'} onChange={() => setF({ ...f, wealthFrom: 'gifts' })} /><span>الهدايا اللي بيبعتها بس (لما يدعم)</span></label>
        <label className="wa-row"><input type="radio" name="wfrom" checked={f.wealthFrom !== 'gifts'} onChange={() => setF({ ...f, wealthFrom: 'spent' })} /><span>كل الكوينز اللي بيصرفها (هدايا + متجر + ألعاب)</span></label>
        <p className="wa-hint">✨ السحر بيزيد من قيمة الهدايا اللي بتوصله من أعضاء تانيين.</p>
      </fieldset>
      <div className="tracks-table" role="table">
        <div className="tracks-row tracks-head" role="row"><span>المستوى</span><span>💰 ثروة / مستوى</span><span>✨ سحر / مستوى</span></div>
        {f.wealth.map((_, b) => (
          <div className="tracks-row" role="row" key={b}>
            <span dir="rtl">{bandName(b)}</span>
            <label><input inputMode="numeric" disabled={!d.edit} value={f.wealth[b]} onChange={(e) => set('wealth', b, e.target.value)} aria-label={`ثروة ${bandName(b)}`} /><small>لحد {fmt.format(b === 14 ? 150 : (b + 1) * 10)}: {fmt.format(tw[b])}</small></label>
            <label><input inputMode="numeric" disabled={!d.edit} value={f.charm[b]} onChange={(e) => set('charm', b, e.target.value)} aria-label={`سحر ${bandName(b)}`} /><small>لحد {fmt.format(b === 14 ? 150 : (b + 1) * 10)}: {fmt.format(tc[b])}</small></label>
          </div>
        ))}
      </div>
      {d.edit && <div className="wa-row">
        <button type="button" className="btn-primary" disabled={busy} onClick={() => save(false)}>{busy ? 'بيحفظ...' : 'احفظ أرقام المستويات'}</button>
        <button type="button" className="pill-btn" disabled={busy} onClick={() => { setF({ ...f, wealth: T800.map(String), charm: T800.map(String) }); showToast?.('اتكتب جدول الـ ٨٠٠ مليون — دوس «احفظ» علشان يتطبق') }}>📋 جدول ٨٠٠ مليون</button>
        <button type="button" className="pill-btn" disabled={busy} onClick={() => setF({ ...f, wealth: d.cfg.wealth.map(cvS), charm: d.cfg.charm.map(cvS), wealthFrom: d.cfg.wealthFrom })}>تراجع</button>
        {d.cfg.custom && <button type="button" className="pill-btn" disabled={busy} onClick={() => save(true)}>رجّع الأصل</button>}
      </div>}
      <p className="wa-hint">⚠️ لو كبّرت الأرقام، أعضاء مستواهم هينزل. ولو صغّرتها، هيطلعوا. مفيش كوينز بتتخصم أو بتتضاف لحد.</p>
    </section>
  )
}
