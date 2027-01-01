// 🌳 مهرجان الغابة جوه لوحة مركز الألعاب: إيقاف/تشغيل الجولات (مع رد القيم)، المدد والأوزان (من الجولة الجاية بنسخة جديدة)،
// الاحتمالات المعلنة، إحصائيات مجمعة، الأخطاء، وسجل التغييرات. مفيش أي أداة لتحديد نتيجة جولة أو تعديل رصيد عضو
import { useEffect, useState } from 'react'
import { pb } from '../../../pb/client.js'
import { cv } from '../../../cu.js'

const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const pct = (p) => (Math.round(p * 1000) / 10) + '٪'
const N = { fox: 'الثعلب', wolf: 'الذئب', tiger: 'النمر', lion: 'الأسد', squirrel: 'السنجاب', deer: 'الأيل', sheep: 'الخروف', rabbit: 'الأرنب', wild: 'البرية', leaf: 'الأعشاب', storm: 'العاصفة 🌩️' }
const ST = { OPEN: 'اختيار', LOCKED: 'مقفولة', SETTLED: 'اتسوّت', VOID: 'اتلغت' }
export default function ForestAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const fail = (e) => showToast?.(e?.response?.message || 'حصلت مشكلة')
  const fill = (r) => { setD(r); const s = r.next || r.cur; setF({ sel: s.sel, reveal: s.reveal, show: s.show, rtp: s.rtp ?? r.rtp ?? 90 }) }
  const load = () => pb.send('/api/kemet/forest/admin', { requestKey: null }).then(fill).catch(fail)
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const post = (body, ok) => pb.send('/api/kemet/forest/admin', { method: 'POST', body, requestKey: null }).then((r) => { fill(r); showToast?.(ok(r)) }).catch(fail)
  if (!d || !f) return <p className="muted">بنحمّل…</p>
  const rtpOk = Number.isInteger(Number(f.rtp)) && Number(f.rtp) >= d.rtpMin && Number(f.rtp) <= d.rtpMax
  const field = (k, label, min, max) => <label key={k}>{label} <input type="number" min={min} max={max} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  const save = () => {
    post({ set: { sel: Number(f.sel), reveal: Number(f.reveal), show: Number(f.show), rtp: Number(f.rtp) } }, (r) => 'اتحفظ ✓ نسخة ' + r.next?.v + ' من الجولة #' + r.next?.k0)
  }
  const pause = () => {
    if (!d.paused && !window.confirm('توقف الجولات؟ أي جولة لسه ما اتسوتش هتتلغي وكل القيم هترجع لأصحابها.')) return
    post({ paused: !d.paused }, (r) => (r.paused ? 'الجولات وقفت والقيم رجعت' : 'الجولات اشتغلت'))
  }
  return (
    <div className="gca-arch">
      <p className="muted">لعبة توقعات بكوينز الشات: الرهان بيتخصم من محفظة الكوينز، والمكسب بيدخلها كوينز (مابتعملش ماس). النتيجة بتتسحب على السيرفر بعشوائية آمنة، ومفيش أي أداة لتحديد نتيجة أو تعديل رصيد.</p>
      <p className="muted">الجولة الحالية #{d.round.k} · {ST[d.round.status] || d.round.status} · {fmt(d.round.players)} تخصيص{d.next ? ` · نسخة ${d.next.v} هتبدأ من الجولة #${d.next.k0}` : ''}</p>
      <button type="button" className={`btn ${d.paused ? 'btn-primary' : ''}`} onClick={pause}>{d.paused ? '▶️ تشغيل الجولات' : '⏸️ إيقاف الجولات (مع رد القيم)'}</button>
      <h4>الإعدادات (بتبدأ من الجولة اللي بعد الحالية برقم نسخة جديد، والأعضاء بيشوفوا إعلان)</h4>
      <div className="gca-fields">
        {field('sel', 'وقت الاختيار (ثانية)', 10, 60)}
        {field('reveal', 'وقت الكشف (ثانية)', 2, 10)}
        {field('show', 'وقت عرض النتيجة (ثانية)', 3, 15)}
        {field('rtp', `نسبة الرجوع للاعبين ٪ (${d.rtpMin}–${d.rtpMax})`, d.rtpMin, d.rtpMax)}
      </div>
      <p className="muted">نسبة الرجوع = اللاعبين بيرجعلهم كام ٪ من الرهانات في المتوسط، والباقي للتطبيق. مثلاً ٩٠ يعني التطبيق ياخد ١٠٪. الفرص بتتحسب لوحدها، والمضاعفات زي ما هي، والباقي «عاصفة» محدش بيكسب فيها.</p>
      <button type="button" className="btn btn-primary" disabled={!rtpOk} onClick={save}>حفظ (من الجولة الجاية)</button>
      <h4>الفرص دلوقتي (نسبة الرجوع {d.rtp}٪) والرجوع لكل حيوان</h4>
      <p className="muted">{d.outcomes.map((o) => `${N[o]} ${pct(d.probs[o])}`).join(' · ')}</p>
      <p className="muted">{Object.keys(d.expected).map((a) => `${N[a]} ${Math.round(d.expected[a] * 1000) / 10}٪`).join(' · ')}</p>
      <h4>آخر ١٤ يوم</h4>
      <table className="gca-tbl"><thead><tr><th>اليوم</th><th>جولات</th><th>فيها مشاركة</th><th>مشاركات</th><th>رهانات (كوين)</th><th>مكاسب (كوين)</th><th>اتلغت</th></tr></thead>
        <tbody>{d.stats.map((x) => <tr key={x.day}><td>{x.day}</td><td>{fmt(x.rounds)}</td><td>{fmt(x.played)}</td><td>{fmt(x.players)}</td><td>{fmt(cv(x.staked))}</td><td>{fmt(cv(x.paid))}</td><td>{fmt(x.void)}</td></tr>)}</tbody></table>
      <h4>سجل التغييرات</h4>
      {d.log.length ? <ul className="muted">{d.log.map((x, i) => <li key={i}>{new Date(x.at).toLocaleString('ar-EG')} — {x.what}</li>)}</ul> : <p className="muted">لسه مفيش</p>}
      <h4>الأخطاء</h4>
      {d.err.length ? <ul className="muted">{d.err.map((x, i) => <li key={i}>{new Date(x.at).toLocaleString('ar-EG')} — {x.msg}</li>)}</ul> : <p className="muted">مفيش أخطاء</p>}
    </div>
  )
}
