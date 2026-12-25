// 🌳 مهرجان الغابة جوه لوحة مركز الألعاب: إيقاف/تشغيل الجولات (مع رد القيم)، المدد والأوزان (من الجولة الجاية بنسخة جديدة)،
// الاحتمالات المعلنة، إحصائيات مجمعة، الأخطاء، وسجل التغييرات. مفيش أي أداة لتحديد نتيجة جولة أو تعديل رصيد عضو
import { useEffect, useState } from 'react'
import { pb } from '../../../pb/client.js'

const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const pct = (p) => (Math.round(p * 1000) / 10) + '٪'
const N = { fox: 'الثعلب', wolf: 'الذئب', tiger: 'النمر', lion: 'الأسد', squirrel: 'السنجاب', deer: 'الأيل', sheep: 'الخروف', rabbit: 'الأرنب', wild: 'البرية', leaf: 'الأعشاب' }
const ST = { OPEN: 'اختيار', LOCKED: 'مقفولة', SETTLED: 'اتسوّت', VOID: 'اتلغت' }
export default function ForestAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const fail = (e) => showToast?.(e?.response?.message || 'حصلت مشكلة')
  const fill = (r) => { setD(r); const s = r.next || r.cur; setF({ sel: s.sel, reveal: s.reveal, show: s.show, refillDay: s.refillDay, weights: { ...s.weights } }) }
  const load = () => pb.send('/api/kemet/forest/admin', { requestKey: null }).then(fill).catch(fail)
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const post = (body, ok) => pb.send('/api/kemet/forest/admin', { method: 'POST', body, requestKey: null }).then((r) => { fill(r); showToast?.(ok(r)) }).catch(fail)
  if (!d || !f) return <p className="muted">بنحمّل…</p>
  const wsum = d.outcomes.reduce((a, o) => a + (Number(f.weights[o]) || 0), 0)
  const field = (k, label, min, max) => <label key={k}>{label} <input type="number" min={min} max={max} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  const save = () => {
    const w = {}; d.outcomes.forEach((o) => { w[o] = Number(f.weights[o]) })
    post({ set: { sel: Number(f.sel), reveal: Number(f.reveal), show: Number(f.show), refillDay: Number(f.refillDay), weights: w } }, (r) => 'اتحفظ ✓ نسخة ' + r.next?.v + ' من الجولة #' + r.next?.k0)
  }
  const pause = () => {
    if (!d.paused && !window.confirm('توقف الجولات؟ أي جولة لسه ما اتسوتش هتتلغي وكل القيم هترجع لأصحابها.')) return
    post({ paused: !d.paused }, (r) => (r.paused ? 'الجولات وقفت والقيم رجعت' : 'الجولات اشتغلت'))
  }
  return (
    <div className="gca-arch">
      <p className="muted">لعبة توقعات ترفيهية بنقاط مجانية معزولة (جداول خاصة بيها) — مالهاش أي علاقة بالكوينز أو الهدايا أو الأرباح، ومفيش شحن ولا تحويل ولا سحب. النتيجة بتتسحب على السيرفر بعشوائية آمنة بالأوزان المثبتة في كل جولة، ومفيش هنا أي أداة لتغيير نتيجة أو رصيد حد. إظهار اللعبة للأعضاء من زرار التشغيل فوق (مقفولة افتراضياً).</p>
      <p className="muted">الجولة الحالية #{d.round.k} · {ST[d.round.status] || d.round.status} · {fmt(d.round.players)} تخصيص · {fmt(d.wallets)} محفظة{d.next ? ` · نسخة ${d.next.v} هتبدأ من الجولة #${d.next.k0}` : ''}</p>
      <button type="button" className={`btn ${d.paused ? 'btn-primary' : ''}`} onClick={pause}>{d.paused ? '▶️ تشغيل الجولات' : '⏸️ إيقاف الجولات (مع رد القيم)'}</button>
      <h4>الإعدادات (بتبدأ من الجولة اللي بعد الحالية برقم نسخة جديد، والأعضاء بيشوفوا إعلان)</h4>
      <div className="gca-fields">
        {field('sel', 'وقت الاختيار (ثانية)', 10, 60)}
        {field('reveal', 'وقت الكشف (ثانية)', 2, 10)}
        {field('show', 'وقت عرض النتيجة (ثانية)', 3, 15)}
        {field('refillDay', 'مرات التجديد المجاني في اليوم', 0, 200)}
      </div>
      <h4>الأوزان (أرقام صحيحة مجموعها ١٠٠) — المجموع دلوقتي: {wsum}</h4>
      <div className="gca-fields">
        {d.outcomes.map((o) => <label key={o}>{N[o]}{d.mult[o] ? ` ×${d.mult[o]}` : ''} <input type="number" min="0" max="100" value={f.weights[o]} onChange={(e) => setF({ ...f, weights: { ...f.weights, [o]: e.target.value } })} /></label>)}
      </div>
      <button type="button" className="btn btn-primary" disabled={wsum !== 100} onClick={save}>حفظ (من الجولة الجاية)</button>
      <h4>الاحتمالات المعلنة دلوقتي والعائد المتوقع لكل نقطة</h4>
      <p className="muted">{d.outcomes.map((o) => `${N[o]} ${pct(d.probs[o])}`).join(' · ')}</p>
      <p className="muted">{Object.keys(d.expected).map((a) => `${N[a]} ${d.expected[a]}`).join(' · ')} (أكبر من ١ يعني الرصيد بيزيد في المتوسط)</p>
      <h4>آخر ١٤ يوم</h4>
      <table className="gca-tbl"><thead><tr><th>اليوم</th><th>جولات</th><th>فيها مشاركة</th><th>مشاركات</th><th>مخصص</th><th>مكافآت</th><th>اتلغت</th></tr></thead>
        <tbody>{d.stats.map((x) => <tr key={x.day}><td>{x.day}</td><td>{fmt(x.rounds)}</td><td>{fmt(x.played)}</td><td>{fmt(x.players)}</td><td>{fmt(x.staked)}</td><td>{fmt(x.paid)}</td><td>{fmt(x.void)}</td></tr>)}</tbody></table>
      <h4>سجل التغييرات</h4>
      {d.log.length ? <ul className="muted">{d.log.map((x, i) => <li key={i}>{new Date(x.at).toLocaleString('ar-EG')} — {x.what}</li>)}</ul> : <p className="muted">لسه مفيش</p>}
      <h4>الأخطاء</h4>
      {d.err.length ? <ul className="muted">{d.err.map((x, i) => <li key={i}>{new Date(x.at).toLocaleString('ar-EG')} — {x.msg}</li>)}</ul> : <p className="muted">مفيش أخطاء</p>}
    </div>
  )
}
