// 💸 مراجعة طلبات سحب الأرباح — للمالك أو اللي معاه صلاحية «السحب»
// التحويل نفسه بيتعمل يدوي برة الموقع (المحافظ / إنستاباي / البنك)، وبعدها تكتب رقم العملية هنا، وترفع صورة التحويل لو حابب
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import { ar } from '../utils.js'
import { compressImage } from '../media.js'
import '../earnings.css'

const when = (s) => new Date(String(s).replace(' ', 'T')).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const ST = { paid: ['✅ اتحوّل', 'ok'], rejected: ['❌ اترفض', 'no'], cancelled: ['↩️ لغاه المضيف', 'mu'] }

export default function WithdrawAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')
  const [refs, setRefs] = useState({})
  const [proofs, setProofs] = useState({})
  const pick = async (id, f) => {
    if (!f) return
    try { const p = (await compressImage(f, 1100, 440000)).dataUrl; setProofs((x) => ({ ...x, [id]: p })) } catch { showToast('الصورة دي مش نافعة، جرّب صورة تانية') }
  }
  const load = () => pb.send('/api/kemet/payouts', { method: 'GET' }).then((x) => { setD(x); setErr('') }).catch((e) => setErr(e?.status === 404 ? 'السحب للمالك أو اللي معاه صلاحية «السحب» بس' : 'مش قادر أحمّل الطلبات'))
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t) }, [])
  const copy = (txt) => { try { navigator.clipboard.writeText(txt); showToast('اتنسخ 📋') } catch { /* */ } }

  async function decide(r, ok) {
    const body = { id: r.id, ok }
    if (ok) {
      body.ref = (refs[r.id] || '').trim()
      if (proofs[r.id]) body.proof = proofs[r.id]
      if (body.ref.length < 3) { showToast('اكتب رقم عملية التحويل الأول'); return }
      if (!window.confirm(`اتأكدت إنك حوّلت ${ar(r.egp)} جنيه على ${d.methods[r.method]}\n${r.account}${r.holder ? ' — ' + r.holder : ''}؟`)) return
    } else {
      const note = window.prompt('سبب الرفض (هيوصل للمضيف، وأرباحه هترجعله):', '')
      if (note === null) return
      body.note = note
    }
    setBusy(r.id)
    try { await pb.send('/api/kemet/payouts/decide', { method: 'POST', body }); showToast(ok ? `✅ اتعلّم «اتحوّل» — ${r.name} هيوصله إشعار` : 'اترفض والأرباح رجعت'); await load() } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة') }
    setBusy('')
  }

  if (err) return <p className="game-hint">{err}</p>
  if (!d) return <p className="game-hint">بيحمّل...</p>
  return (
    <div className="wda">
      <div className="wda-tot">
        <div><small>مستني تحويل</small><b>{ar(d.totals.pendingEgp)} ج</b></div>
        <div><small>اتحوّل الشهر ده</small><b>{ar(d.totals.paidMonthEgp)} ج</b></div>
      </div>
      <h3 className="tpa-h">طلبات مستنية {d.pending.length ? <span className="tpa-badge">{ar(d.pending.length)}</span> : ''}</h3>
      {d.pending.length === 0 ? <p className="game-hint">مفيش طلبات سحب مستنية 👌</p> : d.pending.map((r) => {
        const warn = []
        if (r.topPct >= 80) warn.push(`${ar(r.topPct)}% من أرباحه من عضو واحد${r.topName ? ` (${r.topName})` : ''}`)
        if (r.ageDays < 60) warn.push(`حسابه عمره ${ar(r.ageDays)} يوم بس`)
        if (!r.paidBefore) warn.push('أول سحب ليه')
        return (
          <div key={r.id} className="wda-req">
            <div className="wda-top">
              <b>{r.name}{r.num ? <small> · ID {r.num}</small> : null} <small dir="ltr">{r.no}</small></b>
              <span className="wda-amt">{ar(r.egp)} ج</span>
            </div>
            <div className="wda-acc">
              <span>{d.methods[r.method]}</span>
              <button type="button" dir="ltr" onClick={() => copy(r.account)} title="نسخ">{r.account} 📋</button>
              {r.holder && <span>الاسم: <b>{r.holder}</b></span>}
              {r.bank && <span>البنك: <b>{r.bank}</b></span>}
            </div>
            <small className="wda-meta">{when(r.created)} · كسب لحد دلوقتي {ar(Math.round(r.earned))} أرباح · سحب قبل كده {ar(r.paidBefore)} مرة</small>
            {warn.length > 0 && <div className="wda-warn">⚠️ {warn.join(' · ')}</div>}
            <div className="wda-acts">
              <input placeholder="رقم عملية التحويل" dir="ltr" value={refs[r.id] || ''} onChange={(e) => setRefs((x) => ({ ...x, [r.id]: e.target.value }))} />
              <label className="wda-proof">{proofs[r.id] ? '🧾 الصورة جاهزة ✓' : '🧾 صورة التحويل (اختياري)'}<input type="file" accept="image/*" hidden onChange={(e) => pick(r.id, e.target.files?.[0])} /></label>
              <button type="button" className="tpa-ok" disabled={busy === r.id} onClick={() => decide(r, true)}>✅ اتحوّل</button>
              <button type="button" className="tpa-no" disabled={busy === r.id} onClick={() => decide(r, false)}>✖ رفض</button>
            </div>
          </div>
        )
      })}
      <p className="tp-sub">حوّل الأول من المحفظة أو إنستاباي أو البنك، وبعدين اكتب رقم العملية (وارفع صورة التحويل لو حابب) ودوس «اتحوّل». الرفض بيرجّع الأرباح للمضيف.</p>
      {d.done.length > 0 && <>
        <h3 className="tpa-h">آخر الطلبات</h3>
        {d.done.map((r) => (
          <div key={r.id} className="wda-done">
            <em className={`ern-st ${ST[r.status]?.[1]}`}>{ST[r.status]?.[0]}</em>
            <span><b>{r.name}: {ar(r.egp)} ج · {d.methods[r.method]} <small dir="ltr">{r.no}</small>{r.hasProof ? ' 🧾' : ''}</b><small>{r.ref ? `رقم العملية ${r.ref}` : r.note}{r.byName ? ` · ${r.byName}` : ''} · {r.decided ? new Date(r.decided).toLocaleDateString('ar-EG') : ''}</small></span>
          </div>
        ))}
      </>}
    </div>
  )
}
