// 🍇 فروت رويال جوه لوحة مركز الألعاب: إحصائيات النهارده وآخر النتايج. نسبة المكسب والإيقاف من «مكسب وخسارة الألعاب»
import { useEffect, useState } from 'react'
import { pb } from '../../../pb/client.js'
import { cv } from '../../../cu.js'

const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const fmtK = (n) => fmt(cv(n)) // كوينز بوحدة العرض (cu.js)
const AR = { cherries: 'كريز', strawberry: 'فراولة', apple: 'تفاح', grapes: 'عنب', orange: 'برتقان', pineapple: 'أناناس', banana: 'موز', watermelon: 'بطيخ' }

export default function FruitAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const load = () => pb.send('/api/kemet/fruit/admin', { requestKey: null }).then(setD).catch((e) => showToast?.(e?.response?.message || 'حصلت مشكلة'))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return <p className="muted">بنحمّل…</p>
  const rtp = d.today.bet ? Math.round((d.today.win / d.today.bet) * 1000) / 10 : 0
  return (
    <div className="gca-arch">
      <p className="muted">جولة مشتركة لكل الأعضاء كل ٣٠ ثانية. الرهان بالكوينز العادية بس، والمكسب حسب «المكسب بيرجع إيه» في مكسب وخسارة الألعاب. الفيش: {d.limits.chips.join(' / ')} · أقصى رهان في الجولة {fmt(d.limits.max)} · {fmt(d.limits.day)} جولة في اليوم · أقصى خسارة في اليوم ١٠٠ ألف.</p>
      <p className="muted">نسبة المكسب والإيقاف وأقصى مكسب من «مكسب وخسارة الألعاب» (اسمها 🍇 فروت رويال). دلوقتي: {d.eco.enabled ? 'شغالة' : 'متوقفة'} · النسبة {d.eco.pay}٪{d.eco.happy ? ' (ساعة الحظ)' : ''} · المتوقع يرجع للاعب {d.base}٪ × النسبة.</p>
      <h4>النهارده</h4>
      <ul className="gca-log">
        <li>الرهانات: {fmtK(d.today.bet)} · المكاسب: {fmtK(d.today.win)} · رجع للاعبين {rtp}٪</li>
        <li>{fmt(d.today.n)} رهان من {fmt(d.today.u)} لاعب</li>
      </ul>
      <h4>المضاعفات</h4>
      <ul className="gca-log">{d.fruits.map((f) => <li key={f}>{AR[f]} ×{d.x[f]} — طلعت {d.counts[f]} مرة في آخر النتايج</li>)}</ul>
      <h4>آخر ٢٠ جولة</h4>
      {d.last.length ? <ul className="gca-log">{d.last.map((r) => <li key={r.k}><span dir="ltr">#{r.k}</span> {AR[r.f]} · {r.n} لاعب{r.w?.length ? ' · أعلى مكسب ' + fmtK(r.w[0].n) : ''}</li>)}</ul> : <p className="muted">لسه مفيش جولات</p>}
      <button type="button" onClick={load}>تحديث</button>
    </div>
  )
}
