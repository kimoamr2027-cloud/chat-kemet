// 🚀 صاروخ المجرة جوه لوحة مركز الألعاب: الإعدادات والإحصائيات والسجل. مفيش أي أداة لتحديد نتايج الجولات
import { useEffect, useState } from 'react'
import { pb } from '../../../pb/client.js'

const fmt = (n) => Number(n || 0).toLocaleString('en-US')
export default function RocketAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [reset, setReset] = useState('')
  const load = () => pb.send('/api/kemet/rocket/admin', { requestKey: null }).then((r) => { setD(r); setF(r.set) }).catch((e) => showToast?.(e?.response?.message || 'حصلت مشكلة'))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const save = (body) => pb.send('/api/kemet/rocket/admin', { method: 'POST', body, requestKey: null }).then((r) => { setD(r); setF(r.set); showToast?.('اتحفظ ✓') }).catch((e) => showToast?.(e?.response?.message || 'حصلت مشكلة'))
  if (!d || !f) return <p className="muted">بنحمّل…</p>
  const field = (k, label, min, max) => <label key={k}>{label} <input type="number" min={min} max={max} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  return (
    <div className="gca-arch">
      <p className="muted">لعبة ترفيهية بنقاط مجانية بس (نقاط المجرة) — مفيش كوينز ولا شحن ولا أرباح. نهاية كل رحلة بتتحدد على السيرفر بعشوائية آمنة قبل الإطلاق (فرصة الوصول لـ x = {d.rules.edge * 100}٪ ÷ x، أقصى حاجة {d.rules.max}x)، ومفيش هنا أي أداة لتغيير النتايج. التفعيل والصيانة والإصدار من فوق.</p>
      <h4>الإعدادات (بتتطبق على الجولات الجاية)</h4>
      <div className="gca-fields">
        {field('wait', 'الانتظار بعد النتيجة (ثانية)', 3, 30)}
        {field('max', 'أقصى عدد مشاركين في الجولة', 2, 200)}
        {field('per', 'النقاط لكل 1x', 1, 100)}
        {field('cap', 'أقصى نقاط في اليوم للعضو', 100, 100000)}
        <button type="button" onClick={() => save({ set: f })}>حفظ</button>
      </div>
      <h4>تصفير نقاط عضو</h4>
      <div className="gca-fields">
        <input placeholder="ID العضو" value={reset} onChange={(e) => setReset(e.target.value)} />
        <button type="button" disabled={!reset} onClick={() => { if (window.confirm('تصفير نقاط المجرة للعضو ده؟')) save({ reset }) }}>تصفير</button>
      </div>
      <h4>آخر ٧ أيام</h4>
      {d.stats.length ? <ul className="gca-log">{d.stats.map((s) => <li key={s.day}>{s.day}: {fmt(s.rounds)} جولة · {fmt(s.plays)} مشاركة · {fmt(s.back)} عودة آمنة · {fmt(s.pts)} نقطة · متوسط النهاية {s.avgX}x</li>)}</ul> : <p className="muted">لسه مفيش جولات</p>}
      <h4>الجولات الحالية</h4>
      {d.live.length ? <ul className="gca-log">{d.live.map((r) => <li key={r.key}><span dir="ltr">{r.key}</span> · جولة {r.k} · {r.phase} · {r.players} مشارك · آخر النتايج: {r.last.map((h) => h.x + 'x').join('، ') || '—'}</li>)}</ul> : <p className="muted">مفيش</p>}
      <h4>الأداء (من آخر تشغيل للسيرفر)</h4>
      <p className="muted">{fmt(d.perf.n)} طلب · المتوسط {d.perf.avg}ms · الأبطأ {d.perf.max}ms</p>
      <h4>سجل الأخطاء</h4>
      {d.err.length ? <ul className="gca-log">{d.err.map((e, i) => <li key={i}>{new Date(e.at).toLocaleString('ar-EG')}: {e.msg}</li>)}</ul> : <p className="muted">مفيش أخطاء</p>}
      <button type="button" onClick={load}>تحديث</button>
    </div>
  )
}
