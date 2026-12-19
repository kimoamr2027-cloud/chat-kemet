// 🎁 زرار «هدية ترحيب» للمشرف (في بروفايل العضو الجديد وفي قايمة الجداد)
// بيظهر بس لو المشرف معاه حصة والعضو جديد ولسه ماخدش الصندوق
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { welcomeCan, giveWelcomeBox } from '../../welcome.js'
import { ar } from '../../utils.js'
import './welcome.css'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'

export default function WelcomeGift({ uid, name, showToast, compact = false }) {
  const [can, setCan] = useState(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!IS_PB || !uid) return
    let on = true
    welcomeCan(uid).then((r) => on && setCan(r)).catch(() => {})
    return () => { on = false }
  }, [uid])
  if (!can?.quota || !can.newbie || (!can.ok && !done)) return null
  const give = async () => {
    setBusy(true)
    try {
      const r = await giveWelcomeBox(uid)
      setDone(true); setOpen(false); setCan((c) => ({ ...c, ok: false, left: r.left }))
      showToast?.(`🎁 صندوق الترحيب وصل لـ ${name}`)
    } catch (e) { showToast?.(err(e)) }
    setBusy(false)
  }
  return (
    <>
      <button type="button" className={`wg-btn ${compact ? 'wg-sm' : 'up-act'}`} disabled={done} onClick={() => setOpen(true)}>
        <span>{done ? '✓ اتبعت' : compact ? '🎁' : '🎁 هدية ترحيب'}</span>
      </button>
      {open && createPortal(
        <div className="wg-back" onClick={() => !busy && setOpen(false)}>
          <div className="wg-card" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="wg-box" aria-hidden="true">🎁</div>
            <h3>صندوق الترحيب لـ {name}</h3>
            <p className="wg-sub">العضو جديد 🌱 — الصندوق فيه:</p>
            <ul className="wg-items">{can.items.map((it) => <li key={it.kind + it.id}>{it.name} <b>{ar(it.days)} يوم</b></li>)}</ul>
            <p className="wg-left">باقي معاك النهارده: <b>{ar(can.left)}</b> {can.quota >= 999 ? '(أدمن)' : `من ${ar(can.quota)}`}</p>
            <div className="wg-acts">
              <button type="button" className="btn-primary" disabled={busy} onClick={give}>{busy ? 'بيتبعت...' : '🎁 ابعت الصندوق'}</button>
              <button type="button" className="pill-btn" disabled={busy} onClick={() => setOpen(false)}>بعدين</button>
            </div>
          </div>
        </div>, document.body)}
    </>
  )
}
