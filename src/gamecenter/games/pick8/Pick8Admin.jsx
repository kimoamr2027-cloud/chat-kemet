// لوحة إدارة كنز الساحر / كنوز التنين جوه مركز الألعاب: الإعدادات (بتتطبق من الجولة الجاية) والإحصائيات والسجل
// مفيش أي أداة لتحديد نتيجة جولة أو لاعب. النقاط مجانية بس
import { useEffect, useState } from 'react'
import { pb } from '../../../pb/client.js'

const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const PH = { select: 'اختيار', lock: 'قفل', anim: 'الحركة', show: 'النتيجة' }
export default function Pick8Admin({ showToast, route, names, label }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const fill = (r) => { setD(r); const s = r.next || r.cur; setF({ ...s, score: { ...s.score }, rooms: (s.rooms || []).join(', ') }) }
  const err = (e) => showToast?.(e?.response?.message || 'حصلت مشكلة')
  const load = () => pb.send(`/api/kemet/${route}/admin`, { requestKey: null }).then(fill).catch(err)
  useEffect(() => { load() }, [route]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => pb.send(`/api/kemet/${route}/admin`, { method: 'POST', body: { set: f }, requestKey: null }).then((r) => { fill(r); showToast?.('اتحفظ ✓ — هيبدأ من الجولة #' + r.next?.k0) }).catch(err)
  if (!d || !f) return <p className="muted">بنحمّل…</p>
  const field = (k, text, min, max) => <label key={k}>{text} <input type="number" min={min} max={max} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  return (
    <div className="gca-arch">
      <p className="muted">{label}: لعبة توقع ترفيهية بنقاط مجانية بس — مفيش كوينز ولا شحن ولا أرباح ولا سحب، ومش مربوطة بالمحفظة. كل رمز فرصته متساوية ({(d.prob * 100).toFixed(1)}٪)، والنتيجة بتتسحب على السيرفر بعشوائية آمنة لحظة القفل، ومفيش هنا أي أداة لتغيير النتايج. التفعيل والصيانة والإيقاف الطارئ من زرار التشغيل فوق.</p>
      <p className="muted">الجولة الحالية #{d.round.k} · {PH[d.round.phase]} · {fmt(d.round.players)} مشارك{d.next ? ` · في إعدادات جديدة هتبدأ من الجولة #${d.next.k0}` : ''} · السيرفر: متوسط {d.perf.avg}ms، أقصى {d.perf.max}ms</p>
      <h4>الإعدادات (بتبدأ من الجولة اللي بعد الحالية)</h4>
      <div className="gca-fields">
        {field('sel', 'وقت الاختيار (ثانية)', 15, 60)}
        {field('lock', 'وقت القفل (ثانية)', 2, 5)}
        {field('anim', 'وقت الحركة (ثانية)', 4, 10)}
        {field('show', 'وقت النتيجة (ثانية)', 3, 10)}
        {field('cap', 'أقصى نقاط في اليوم للعضو', 50, 100000)}
        <label><span><input type="checkbox" checked={!!f.solo} onChange={(e) => setF({ ...f, solo: e.target.checked })} /> متاحة من مركز الألعاب برا الغرف</span></label>
        <label>الغرف المسموحة (أرقام الغرف مفصولة بفاصلة — فاضي = كل الغرف) <input type="text" value={f.rooms} onChange={(e) => setF({ ...f, rooms: e.target.value })} /></label>
        <h4>درجة كل رمز (الفرصة متساوية دايماً)</h4>
        {d.syms.map((k) => <label key={k}>{names[k] || k} <input type="number" min="1" max="100" value={f.score[k]} onChange={(e) => setF({ ...f, score: { ...f.score, [k]: e.target.value } })} /></label>)}
        <button type="button" onClick={save}>حفظ</button>
      </div>
      <h4>آخر ٧ أيام</h4>
      {d.stats.length ? <ul className="gca-log">{d.stats.map((s) => <li key={s.day}>{s.day}: {fmt(s.rounds)} جولة · {fmt(s.plays)} توقع · {fmt(s.wins)} توقع صح · {fmt(s.pts)} نقطة (أعلى ٥ في كل جولة)</li>)}</ul> : <p className="muted">لسه مفيش جولات</p>}
      <h4>آخر الجولات</h4>
      {d.last.length ? <ul className="gca-log">{d.last.map((r) => <li key={r.k}>#{r.k}: {names[r.f] || r.f} · {fmt(r.n)} مشارك · {fmt(r.won)} كسبوا</li>)}</ul> : <p className="muted">مفيش</p>}
      <h4>سجل الأخطاء</h4>
      {d.err.length ? <ul className="gca-log">{d.err.map((e, i) => <li key={i}>{new Date(e.at).toLocaleString('ar-EG')}: {e.msg}</li>)}</ul> : <p className="muted">مفيش أخطاء</p>}
      <button type="button" onClick={load}>تحديث</button>
    </div>
  )
}
