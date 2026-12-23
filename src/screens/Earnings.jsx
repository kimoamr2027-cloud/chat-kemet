// 💎 أرباحي (للمضيف والوكيل) — المرحلة الأولى: عرض بس، السحب لسه
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Back } from '../components/Icons.jsx'
import { pb } from '../pb/client.js'
import { ar } from '../utils.js'
import '../earnings.css'

const n = (x) => ar(Math.round(x || 0))
const money = (d, x) => {
  const egp = (x || 0) / (d.rate || 100)
  const e = `${ar(egp.toFixed(egp < 10 ? 2 : 0))} ج`
  const u = `$${ar((egp / (d.usdRate || 50)).toFixed(2))}`
  return d.currency === 'usd' ? u : d.currency === 'both' ? `${e} · ${u}` : e
}
const day = (ms) => new Date(ms).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })
const when = (s) => new Date(String(s).replace(' ', 'T')).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function useEarnings() {
  const [d, setD] = useState(null)
  useEffect(() => { let on = true; pb.send('/api/kemet/earn/me', { method: 'GET' }).then((x) => on && setD(x)).catch(() => on && setD({ show: false })); return () => { on = false } }, [])
  return d
}

export default function Earnings() {
  const d = useEarnings()
  return (
    <main className="screen">
      <header className="head head-row">
        <Link to="/me" aria-label="رجوع" className="icon-btn"><Back /></Link>
        <h1 className="h-mid">💎 أرباحي</h1>
      </header>
      <div className="kemet-bg list list-tight ern">
        {!d && <p className="empty">بيحمّل...</p>}
        {d && !d.show && <p className="empty">نظام الأرباح لسه مش شغال.</p>}
        {d?.show && <>
          {d.pending && (
            <div className="card ern-note">
              <b>📢 تغيير جاي في سياسة الأرباح — يبدأ {day(d.pending.at)}</b>
              {d.pending.changes.map((c, i) => <div key={i}>{c.q}: {c.from} ← <b>{c.to}</b></div>)}
              <small>السبب: {d.pending.reason}. الأرباح اللي كسبتها قبل كده مابتتغيرش.</small>
            </div>
          )}
          {!d.on && <div className="card ern-note">⏸ حساب الأرباح متوقف مؤقتاً. أرباحك القديمة زي ما هي.</div>}
          {d.on && !d.eligible && <div className="card ern-note">الأرباح لأعضاء الوكالات بس. <Link to="/agencies">شوف الوكالات</Link></div>}
          <div className="card ern-hero">
            <small>رصيد الأرباح</small>
            <b>💎 {n(d.total)}</b>
            <span>≈ {money(d, d.total)}</span>
            <div className="ern-split">
              <div><small>جاهزة</small><b>{n(d.available)}</b></div>
              <div><small>في الانتظار ({ar(d.holdDays)} أيام)</small><b>{n(d.held)}</b></div>
            </div>
            <p className="ern-soon">💳 السحب هيتفتح في المرحلة الجاية — أرباحك محفوظة.</p>
          </div>
          <div className="ern-kpis">
            <div className="card"><small>النهارده</small><b>{n(d.today)}</b></div>
            <div className="card"><small>الأسبوع ده</small><b>{n(d.week)}</b></div>
            <div className="card"><small>الشهر ده</small><b>{n(d.month)}</b></div>
          </div>
          <div className="card ern-rules">
            <b>إزاي بتكسب؟</b>
            <div>🎁 {ar(d.hostPct)}% من قيمة أي هدية بتوصلك بكوينز مدفوعة{d.video ? ` (+${ar(d.video)}% لهدايا الفيديو)` : ''}.</div>
            <div>🆓 الكوينز المجانية {d.free === 'no' ? 'وكوينز الألعاب وهدايا الحظ مابتعملش أرباح' : d.free === 'half' ? 'بتعمل نص النسبة' : 'بتعمل نفس النسبة'}.</div>
            <div>⏳ الأرباح الجديدة بتستنى {ar(d.holdDays)} أيام قبل ما تبقى جاهزة.</div>
            <div>🏢 عمولة الوكيل من نصيب الشات — مابتتخصمش منك.</div>
            <div>🔒 أي تغيير في النسب بيتعلن هنا قبلها بـ٧ أيام.</div>
          </div>
          <div className="card">
            <b>آخر الأرباح</b>
            {d.recent.length === 0 ? <p className="empty">لسه مفيش أرباح</p> : d.recent.map((r, i) => (
              <div key={i} className="ern-row">
                <span>{r.kind === 'agent' ? '🏢 عمولة وكالة' : `🎁 هدية${r.from ? ' من ' + r.from : ''}`}<small>{when(r.created)} · {ar(r.pct)}% من {n(r.base)} كوين{r.avail > Date.now() ? ' · في الانتظار' : ''}</small></span>
                <b>+{n(r.amount)}</b>
              </div>
            ))}
          </div>
        </>}
      </div>
    </main>
  )
}
