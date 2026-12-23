// 🍲 فود رويال جوه لوحة مركز الألعاب: الإعدادات (بتتطبق من الجولة الجاية) والاحتمالات المنشورة والإحصائيات والسجل
// مفيش أي أداة لتحديد نتيجة جولة أو لاعب
import { useEffect, useState } from 'react'
import { pb } from '../../../pb/client.js'

const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const pct = (p) => (p * 100).toFixed(2) + '٪'
const N = { lobster: 'لوبستر', fish: 'سمك', shrimp: 'جمبري', steak: 'ستيك', onion: 'بصل', tomato: 'طماطم', mushroom: 'مشروم', lettuce: 'خس', salad: 'سلطة', pizza: 'بيتزا' }
const PH = { select: 'اختيار', lock: 'قفل', spin: 'العجلة', show: 'النتيجة' }
export default function FoodAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const fill = (r) => { setD(r); const s = r.next || r.cur; setF({ ...s, salad: { ...s.salad }, pizza: { ...s.pizza } }) }
  const load = () => pb.send('/api/kemet/food/admin', { requestKey: null }).then(fill).catch((e) => showToast?.(e?.response?.message || 'حصلت مشكلة'))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => pb.send('/api/kemet/food/admin', { method: 'POST', body: { set: f }, requestKey: null }).then((r) => { fill(r); showToast?.('اتحفظ ✓ — هيبدأ من الجولة #' + r.next?.k0) }).catch((e) => showToast?.(e?.response?.message || 'حصلت مشكلة'))
  if (!d || !f) return <p className="muted">بنحمّل…</p>
  const field = (k, label, min, max) => <label key={k}>{label} <input type="number" min={min} max={max} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  const ev = (k, label) => (
    <label key={k}><span><input type="checkbox" checked={f[k].on} onChange={(e) => setF({ ...f, [k]: { ...f[k], on: e.target.checked } })} /> {label}</span>
      احتمالها ٪ <input type="number" min="0" max="5" step="0.1" value={f[k].p} onChange={(e) => setF({ ...f, [k]: { ...f[k], p: e.target.value } })} /></label>
  )
  return (
    <div className="gca-arch">
      <p className="muted">لعبة توقع ترفيهية بنقاط مجانية بس — مفيش كوينز ولا شحن ولا أرباح ولا سحب. النتيجة بتتسحب على السيرفر بعشوائية آمنة لحظة قفل الاختيارات، واحتمال كل أكلة = ١ ÷ مضاعفها (موزعة على ١٠٠٪)، ومفيش هنا أي أداة لتغيير النتايج. التفعيل والصيانة والإيقاف الطارئ من زرار التشغيل فوق.</p>
      <p className="muted">الجولة الحالية #{d.round.k} · {PH[d.round.phase]} · {fmt(d.round.players)} مشارك{d.next ? ` · في إعدادات جديدة هتبدأ من الجولة #${d.next.k0}` : ''}</p>
      <h4>الإعدادات (بتبدأ من الجولة اللي بعد الحالية)</h4>
      <div className="gca-fields">
        {field('sel', 'وقت الاختيار (ثانية)', 15, 60)}
        {field('lock', 'وقت القفل (ثانية)', 2, 5)}
        {field('spin', 'وقت العجلة (ثانية)', 4, 10)}
        {field('show', 'وقت النتيجة (ثانية)', 3, 10)}
        {field('stake', 'نقاط المشاركة (المكسب = دي × المضاعف)', 1, 100)}
        {field('cap', 'أقصى نقاط في اليوم للعضو', 100, 1000000)}
        {ev('salad', 'فعالية السلطة: كل الخضار (خس، مشروم، طماطم، بصل) تكسب ×5')}
        {ev('pizza', 'فعالية البيتزا: كل البروتين (ستيك، جمبري، سمك، لوبستر) يكسب بمضاعفه')}
        <button type="button" onClick={save}>حفظ</button>
      </div>
      <h4>الاحتمالات المنشورة للاعبين (الجولة الحالية)</h4>
      <ul className="gca-log">
        {d.foods.map((k) => <li key={k}>{N[k]} ×{d.x[k]}: {pct(d.probs.foods[k])} · العائد المتوقع {d.expected[k].toFixed(3)} من نقاط المشاركة</li>)}
        {d.probs.salad > 0 && <li>فعالية السلطة: {pct(d.probs.salad)}</li>}
        {d.probs.pizza > 0 && <li>فعالية البيتزا: {pct(d.probs.pizza)}</li>}
      </ul>
      <h4>آخر ٧ أيام</h4>
      {d.stats.length ? <ul className="gca-log">{d.stats.map((s) => <li key={s.day}>{s.day}: {fmt(s.rounds)} جولة · {fmt(s.plays)} توقع · {fmt(s.wins)} توقع صح · {fmt(s.pts)} نقطة (أعلى ٥ في كل جولة)</li>)}</ul> : <p className="muted">لسه مفيش جولات</p>}
      <h4>آخر الجولات</h4>
      {d.last.length ? <ul className="gca-log">{d.last.map((r) => <li key={r.k}>#{r.k}: {N[r.f]} · {fmt(r.n || 0)} مشارك · {fmt(r.won || 0)} كسبوا</li>)}</ul> : <p className="muted">مفيش</p>}
      <h4>سجل الأخطاء</h4>
      {d.err.length ? <ul className="gca-log">{d.err.map((e, i) => <li key={i}>{new Date(e.at).toLocaleString('ar-EG')}: {e.msg}</li>)}</ul> : <p className="muted">مفيش أخطاء</p>}
      <button type="button" onClick={load}>تحديث</button>
    </div>
  )
}
