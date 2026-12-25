// 👑 لوحة الأدمن: أسعار الندرة وتفعيل إطارات أساطير كيمت (من غير ما الأسعار القديمة تتغير)
import { useEffect, useState } from 'react'
import { useLegends, useFrameCat, saveFrameCat, RARITIES } from '../legends.js'
import { cvS, inC, fmtC } from '../cu.js'
import { VIP_LEVELS } from '../vip.js'
import { SEAT_SIZES, useSeatSize, saveSeatSize } from '../seatSize.js'

// 💡 أسعار مقترحة (بالداخلي، ٣٠ يوم): الإطار أرخص من الـ VIP زي البرامج المشهورة — أغلى إطار ≈ نص VIP6
// الأدمن بيدوس «حط المقترح» والأرقام بتتكتب في الخانات بس، ومش بتتحفظ غير لما يدوس «حفظ»
const SUGGEST = { rare: 500, epic: 1000, legendary: 2000, mythic: 3500, imperial: 6000 }

export default function FrameCatAdmin({ showToast }) {
  const legends = useLegends() || {}
  const [cat, setCat] = useFrameCat()
  const [rp, setRp] = useState({})
  const [fr, setFr] = useState({})
  // الأسعار بتظهر للأدمن بوحدة العرض وبتتحفظ داخلي (cu.js)
  useEffect(() => { if (cat) { setRp(Object.fromEntries(Object.entries(cat.rarity || {}).map(([k, v]) => [k, cvS(v)]))); setFr(Object.fromEntries(Object.entries(cat.frames || {}).map(([k, v]) => [k, { ...v, ownPrice: v.ownPrice ? cvS(v.ownPrice) : v.ownPrice }]))) } }, [cat])
  if (!cat) return <p className="empty">بيحمّل...</p>
  const ids = [...new Set([...Object.keys(legends), ...Object.keys(fr)])]
  const setF = (id, k, v) => setFr((x) => ({ ...x, [id]: { ...(x[id] || {}), [k]: v } }))
  const save = () => saveFrameCat({ rarity: Object.fromEntries(Object.entries(rp).map(([k, v]) => [k, inC(v)])), frames: Object.fromEntries(ids.map((id) => [id, { rarity: fr[id]?.rarity || legends[id]?.rarity || 'rare', price: inC(fr[id]?.ownPrice || 0), days: fr[id]?.days || 30, enabled: !!fr[id]?.enabled }])) })
    .then((c) => { setCat(c); showToast('✅ اتحفظت الأسعار') }).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
  return (
    <div className="fca">
      <SeatSizePick showToast={showToast} />
      <p className="admin-hint">أسعار الندرة بتتطبق على كل إطار من الأساطير مالوش سعر خاص. الإطارات الفرعونية القديمة أسعارها زي ما هي.</p>
      <div className="fca-cmp">
        <b>💡 مقارنة بالـ VIP (٣٠ يوم)</b>
        <table>
          <thead><tr><th>الندرة</th><th>دلوقتي</th><th>المقترح</th></tr></thead>
          <tbody>{Object.entries(RARITIES).map(([k, r]) => <tr key={k}><td style={{ color: r.c }}>{r.name}</td><td>{fmtC(cat.rarity?.[k] || 0)}</td><td>{fmtC(SUGGEST[k])}</td></tr>)}</tbody>
        </table>
        <small>الـ VIP: {VIP_LEVELS.map((v) => `VIP${v.level} ${fmtC(v.price)}`).join(' · ')}</small>
        <small>في البرامج المشهورة الإطار بيبقى أرخص من الـ VIP علشان ناس أكتر تشتريه. المقترح: أرخص إطار بنص سعر VIP1، وأغلى إطار بنص سعر VIP6.</small>
        <button type="button" className="pill-btn pill-gold" onClick={() => { setRp(Object.fromEntries(Object.entries(SUGGEST).map(([k, v]) => [k, cvS(v)]))); showToast('اتكتب المقترح في الخانات — راجعه ودوس «حفظ» تحت') }}>حط المقترح في الخانات</button>
      </div>
      <div className="fca-rar">
        {Object.entries(RARITIES).map(([k, r]) => (
          <label key={k}><span style={{ background: r.c }}>{r.name}</span>
            <input className="input" type="number" min="1" value={rp[k] ?? ''} onChange={(e) => setRp({ ...rp, [k]: e.target.value })} /></label>
        ))}
      </div>
      {ids.map((id) => (
        <div key={id} className="fca-row">
          <b>{legends[id]?.name || id}{legends[id]?.status === 'prototype' ? ' 🧪' : ''}</b>
          <select className="input" value={fr[id]?.rarity || legends[id]?.rarity || 'rare'} onChange={(e) => setF(id, 'rarity', e.target.value)}>
            {Object.entries(RARITIES).map(([k, r]) => <option key={k} value={k}>{r.name}</option>)}
          </select>
          <input className="input" type="number" placeholder="سعر خاص (اختياري)" value={fr[id]?.ownPrice ?? ''} onChange={(e) => setF(id, 'ownPrice', e.target.value)} />
          <input className="input" type="number" placeholder="أيام" value={fr[id]?.days ?? 30} onChange={(e) => setF(id, 'days', e.target.value)} />
          <label className="fca-on"><input type="checkbox" checked={!!fr[id]?.enabled} onChange={(e) => setF(id, 'enabled', e.target.checked)} /> متاح للبيع</label>
        </div>
      ))}
      <button type="button" className="btn-primary" onClick={save}>حفظ</button>
    </div>
  )
}

// 🎙️ مقاس صورة العضو على المايك في كل الغرف (الإطار دايماً بيتحسب من الصورة ومابيصغّرهاش)
function SeatSizePick({ showToast }) {
  const cur = useSeatSize()
  const [busy, setBusy] = useState(false)
  const pick = (v) => {
    if (v === cur || busy) return
    setBusy(true)
    saveSeatSize(v).then(() => showToast('✅ اتغيّر مقاس المقاعد في كل الغرف')).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة')).finally(() => setBusy(false))
  }
  return (
    <div className="fca-seat">
      <b>🎙️ مقاس صورة العضو على المايك</b>
      <div className="fca-seat-opts" role="radiogroup" aria-label="مقاس صورة العضو على المايك">
        {SEAT_SIZES.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={cur === o.id} className={`fca-seat-opt ${cur === o.id ? 'on' : ''}`} disabled={busy} onClick={() => pick(o.id)}>
            <span>{o.name}</span><small>{o.note}</small>
          </button>
        ))}
      </div>
    </div>
  )
}
