// 🎉 حفلة المسرح جوه لوحة مركز الألعاب: إيقاف/تشغيل الجولات (مع رد الكوينز)، المدد، الفيش والحدود، المضاعفات والأوزان والأسماء
// (من الجولة الجاية بنسخة جديدة)، العائد المتوقع لكل شخصية (السيرفر بيرفض أي إعداد فوق ٩٩٪)، إحصائيات المكسب والخسارة، والسجل
// مفيش أي أداة لتحديد نتيجة جولة أو تعديل رصيد عضو. أرقام الكوينز بتتكتب وتتعرض بوحدة العرض (×٣٠)
import { useEffect, useState } from 'react'
import { pb } from '../../../pb/client.js'
import { fmtC, cv, inC } from '../../../cu.js'

const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const pct = (p) => (Math.round(p * 1000) / 10) + '٪'
const ST = { OPEN: 'رهان', LOCKED: 'مقفولة', SETTLED: 'اتصرفت', VOID: 'اتلغت' }
export default function StageAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const fail = (e) => showToast?.(e?.response?.message || 'حصلت مشكلة')
  const fill = (r) => {
    setD(r); const s = r.next || r.cur
    setF({ sel: s.sel, reveal: s.reveal, show: s.show, chips: s.chips.map(cv).join(' , '), maxRound: cv(s.maxRound), dayLoss: cv(s.dayLoss), weights: { ...s.weights }, mult: { ...s.mult }, names: { ...s.names } })
  }
  const load = () => pb.send('/api/kemet/stage/admin', { requestKey: null }).then(fill).catch(fail)
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const post = (body, ok) => pb.send('/api/kemet/stage/admin', { method: 'POST', body, requestKey: null }).then((r) => { fill(r); showToast?.(ok(r)) }).catch(fail)
  if (!d || !f) return <p className="muted">بنحمّل…</p>
  const wsum = d.outcomes.reduce((a, o) => a + (Number(f.weights[o]) || 0), 0)
  // العائد المتوقع للإعدادات اللي في الخانات (قبل الحفظ)
  const ex = {}
  d.slots.forEach((a) => { const g = d.groups.big.includes(a) ? 'big' : 'small'; ex[a] = wsum ? ((Number(f.weights[a]) || 0) + (Number(f.weights[g]) || 0)) / wsum * (Number(f.mult[a]) || 0) : 0 })
  const over = d.slots.filter((a) => ex[a] > d.rtpMax)
  const field = (k, label, min, max) => <label key={k}>{label} <input type="number" min={min} max={max} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  const save = () => {
    const w = {}, m = {}
    d.outcomes.forEach((o) => { w[o] = Number(f.weights[o]) })
    d.slots.forEach((a) => { m[a] = Number(f.mult[a]) })
    const chips = String(f.chips).split(/[,،\s]+/).filter(Boolean).map(inC)
    post({ set: { sel: Number(f.sel), reveal: Number(f.reveal), show: Number(f.show), chips, maxRound: inC(f.maxRound), dayLoss: inC(f.dayLoss), weights: w, mult: m, names: f.names } }, (r) => 'اتحفظ ✓ نسخة ' + r.next?.v + ' من الجولة #' + r.next?.k0)
  }
  const pause = () => {
    if (!d.paused && !window.confirm('توقف الجولات؟ أي جولة لسه ما اتصرفتش هتتلغي وكل الكوينز هترجع لأصحابها.')) return
    post({ paused: !d.paused }, (r) => (r.paused ? 'الجولات وقفت والكوينز رجعت' : 'الجولات اشتغلت'))
  }
  const tot = d.stats.reduce((a, x) => ({ staked: a.staked + x.staked, paid: a.paid + x.paid }), { staked: 0, paid: 0 })
  return (
    <div className="gca-arch">
      <p className="muted">لعبة جولات جماعية <b>بالكوينز الحقيقية</b> من محفظة العضو. النتيجة بتتسحب على السيرفر بعشوائية آمنة بالأوزان المثبتة في كل جولة، ومفيش هنا أي أداة لتغيير نتيجة أو رصيد حد. إظهار اللعبة للأعضاء من زرار التشغيل فوق (مقفولة افتراضياً).</p>
      <p className="muted">الجولة الحالية #{d.round.k} · {ST[d.round.status] || d.round.status} · {fmt(d.round.bets)} رهان{d.next ? ` · نسخة ${d.next.v} هتبدأ من الجولة #${d.next.k0}` : ''}</p>
      <button type="button" className={`btn ${d.paused ? 'btn-primary' : ''}`} onClick={pause}>{d.paused ? '▶️ تشغيل الجولات' : '⏸️ إيقاف الجولات (مع رد الكوينز)'}</button>
      <h4>الوقت والحدود (أرقام الكوينز زي ما العضو بيشوفها)</h4>
      <div className="gca-fields">
        {field('sel', 'وقت الرهان (ثانية)', 10, 60)}
        {field('reveal', 'وقت الحفلة/الكشف (ثانية)', 2, 10)}
        {field('show', 'وقت عرض النتيجة (ثانية)', 3, 15)}
        <label>الفيش (مفصولة بفاصلة) <input value={f.chips} onChange={(e) => setF({ ...f, chips: e.target.value })} /></label>
        {field('maxRound', 'أقصى رهان للعضو في الجولة', 1, 1e9)}
        {field('dayLoss', 'أقصى خسارة للعضو في اليوم (٠ = من غير حد)', 0, 1e10)}
      </div>
      <h4>الشخصيات: الاسم والمكسب والوزن (الأوزان مجموعها {d.total}) — المجموع دلوقتي: {wsum}</h4>
      <table className="gca-tbl"><thead><tr><th>الخانة</th><th>الاسم</th><th>المكسب ×</th><th>الوزن</th><th>العائد المتوقع</th></tr></thead>
        <tbody>{d.outcomes.map((o) => {
          const slot = d.slots.includes(o)
          return <tr key={o}>
            <td>{o}</td>
            <td><input value={f.names[o]} maxLength={16} onChange={(e) => setF({ ...f, names: { ...f.names, [o]: e.target.value } })} /></td>
            <td>{slot ? <input type="number" min="2" max="200" value={f.mult[o]} onChange={(e) => setF({ ...f, mult: { ...f.mult, [o]: e.target.value } })} /> : 'الكل بمكسبه'}</td>
            <td><input type="number" min="0" max={d.total} value={f.weights[o]} onChange={(e) => setF({ ...f, weights: { ...f.weights, [o]: e.target.value } })} /></td>
            <td style={slot && ex[o] > d.rtpMax ? { color: '#dc2626', fontWeight: 700 } : undefined}>{slot ? pct(ex[o]) : wsum ? pct((Number(f.weights[o]) || 0) / wsum) + ' احتمال' : ''}</td>
          </tr>
        })}</tbody></table>
      <p className="muted">العائد المتوقع = من كل ١٠٠ كوين اتراهن بيهم على الشخصية دي، كام بيرجعوا للاعبين في المتوسط. الباقي مكسب اللعبة. السيرفر بيرفض أي شخصية فوق {pct(d.rtpMax)}.</p>
      {over.length > 0 && <p style={{ color: '#dc2626' }}>⚠️ العائد فوق الحد — قلّل الوزن أو المضاعف.</p>}
      <button type="button" className="btn btn-primary" disabled={wsum !== d.total || over.length > 0} onClick={save}>حفظ (من الجولة الجاية)</button>
      <h4>آخر ١٤ يوم</h4>
      <p className="muted">إجمالي الرهانات {fmtC(tot.staked)} · إجمالي المكاسب {fmtC(tot.paid)} · مكسب اللعبة {fmtC(tot.staked - tot.paid)}</p>
      <table className="gca-tbl"><thead><tr><th>اليوم</th><th>جولات</th><th>فيها لعب</th><th>لاعبين</th><th>رهانات</th><th>مكاسب</th><th>صافي اللعبة</th><th>اتلغت</th></tr></thead>
        <tbody>{d.stats.map((x) => <tr key={x.day}><td>{x.day}</td><td>{fmt(x.rounds)}</td><td>{fmt(x.played)}</td><td>{fmt(x.players)}</td><td>{fmtC(x.staked)}</td><td>{fmtC(x.paid)}</td><td>{fmtC(x.staked - x.paid)}</td><td>{fmt(x.void)}</td></tr>)}</tbody></table>
      <h4>سجل التغييرات</h4>
      {d.log.length ? <ul className="muted">{d.log.map((x, i) => <li key={i}>{new Date(x.at).toLocaleString('ar-EG')} — {x.what}</li>)}</ul> : <p className="muted">لسه مفيش</p>}
      <h4>الأخطاء</h4>
      {d.err.length ? <ul className="muted">{d.err.map((x, i) => <li key={i}>{new Date(x.at).toLocaleString('ar-EG')} — {x.msg}</li>)}</ul> : <p className="muted">مفيش أخطاء</p>}
    </div>
  )
}
