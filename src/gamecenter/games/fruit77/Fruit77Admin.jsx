// 🍉 فروت 77 جوه لوحة مركز الألعاب: إيقاف/تشغيل الجولات (مع رد القيم)، المدد وأوزان القطاعات (من الجولة الجاية بنسخة جديدة)،
// الاحتمالات المعلنة، إحصائيات مجمعة، الأخطاء، وسجل التغييرات. مفيش أي أداة لتحديد نتيجة جولة أو تعديل رصيد عضو
import { useEffect, useState } from 'react'
import { pb } from '../../../pb/client.js'

const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const pct = (p) => (Math.round(p * 1000) / 10) + '٪'
const N = { lemon: 'ليمون', raspberry: 'توت', kiwi: 'كيوي', plum: 'برقوق', strawberry: 'فراولة', banana: 'موز', melon: 'بطيخ', cherry: 'كريز', seven: '77' }
const ST = { OPEN: 'اختيار', LOCKED: 'بتلف', REVEALED: 'النتيجة', SETTLED: 'اتسوّت', VOID: 'اتلغت' }
export default function Fruit77Admin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const fail = (e) => showToast?.(e?.response?.message || 'حصلت مشكلة')
  const fill = (r) => { setD(r); const s = r.next || r.cur; setF({ sel: s.sel, spin: s.spin, show: s.show, refillDay: s.refillDay, weights: s.weights.slice() }) }
  const load = () => pb.send('/api/kemet/f77/admin', { requestKey: null }).then(fill).catch(fail)
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const post = (body, ok) => pb.send('/api/kemet/f77/admin', { method: 'POST', body, requestKey: null }).then((r) => { fill(r); showToast?.(ok(r)) }).catch(fail)
  if (!d || !f) return <p className="muted">بنحمّل…</p>
  const field = (k, label, min, max) => <label key={k}>{label} <input type="number" min={min} max={max} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  const save = () => post({ set: { sel: Number(f.sel), spin: Number(f.spin), show: Number(f.show), refillDay: Number(f.refillDay), weights: f.weights.map(Number) } }, (r) => 'اتحفظ ✓ نسخة ' + r.next?.v + ' من الجولة #' + r.next?.k0)
  const pause = () => {
    if (!d.paused && !window.confirm('توقف الجولات؟ أي جولة لسه ما اتسوتش هتتلغي وكل القيم هترجع لأصحابها.')) return
    post({ paused: !d.paused }, (r) => (r.paused ? 'الجولات وقفت والقيم رجعت' : 'الجولات اشتغلت'))
  }
  return (
    <div className="gca-arch">
      <p className="muted">عجلة فواكه ترفيهية بكوينز مجانية معزولة (جداول خاصة بيها) — مالهاش أي علاقة بكوينز الشات أو الهدايا أو الأرباح، ومفيش شحن ولا تحويل ولا سحب. القطاع الكسبان بيتسحب على السيرفر بعشوائية آمنة أول ما الجولة تبدأ (قبل أي اختيار) وبيتنشر ختم ليه، ومفيش هنا أي أداة لتغيير نتيجة أو رصيد حد. إظهار اللعبة للأعضاء من زرار التشغيل فوق (مقفولة افتراضياً).</p>
      <p className="muted">الجولة الحالية #{d.round.k} · {ST[d.round.status] || d.round.status} · {fmt(d.round.players)} تخصيص · {fmt(d.wallets)} محفظة{d.next ? ` · نسخة ${d.next.v} هتبدأ من الجولة #${d.next.k0}` : ''}</p>
      <button type="button" className={`btn ${d.paused ? 'btn-primary' : ''}`} onClick={pause}>{d.paused ? '▶️ تشغيل الجولات' : '⏸️ إيقاف الجولات (مع رد القيم)'}</button>
      <h4>الإعدادات (بتبدأ من الجولة اللي بعد الحالية برقم نسخة جديد، والأعضاء بيشوفوا إعلان)</h4>
      <div className="gca-fields">
        {field('sel', 'وقت الاختيار (ثانية)', 8, 60)}
        {field('spin', 'وقت الدوران (ثانية)', 3, 10)}
        {field('show', 'وقت عرض النتيجة (ثانية)', 3, 15)}
        {field('refillDay', 'مرات التجديد المجاني في اليوم', 0, 200)}
      </div>
      <h4>أوزان الخانات التمانية (مع عقارب الساعة من فوق شمال) — الفرصة = وزن الخانة ÷ مجموع الأوزان</h4>
      <div className="gca-fields">
        {d.sectors.map((x, i) => <label key={i}>{i + 1}. {N[x]} ×{d.mult[x]} <input type="number" min="0" max="100" value={f.weights[i]} onChange={(e) => { const w = f.weights.slice(); w[i] = e.target.value; setF({ ...f, weights: w }) }} /></label>)}
      </div>
      <button type="button" className="btn btn-primary" onClick={save}>حفظ (من الجولة الجاية)</button>
      <h4>الاحتمالات المعلنة دلوقتي والعائد المتوقع لكل كوين</h4>
      <p className="muted">{Object.keys(d.probs).map((x) => `${N[x]} ${pct(d.probs[x])}`).join(' · ')}</p>
      <p className="muted">{Object.keys(d.expected).map((x) => `${N[x]} ${d.expected[x]}`).join(' · ')} (أقل من ١ يعني الرصيد بيقل في المتوسط)</p>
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
