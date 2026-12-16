import { useState } from 'react'
import { Sheet } from '../ui.jsx'
import { hasVipKit, SwanArt, VIP_KITS } from '../SwanVip.jsx'
import { useVips, vipInfo, vipLevelOf, vipVars, vipPieceOn, setVipPiece } from '../../vip.js'
import './my-vip.css'

const expiryDate = new Intl.DateTimeFormat('ar-EG', {
  dateStyle: 'long',
  timeStyle: 'short',
})

const KIT_LABELS = {
  badge: 'الشارة',
  seat: 'كرسي المايك',
  round: 'إطار البروفايل والمايك',
  square: 'إطار صورة صاحب الروم',
  message: 'إطار رسالة الروم',
  entry: 'دخلة الروم',
  emblem: 'شكل خانة الكتابة',
  theme: 'ثيم البروفايل',
}

function KitPreviews({ uid, memberships, level, vip }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const kit = hasVipKit(level)
  const pieces = kit ? Object.keys(KIT_LABELS).filter((piece) => piece !== 'theme' || level <= 4) : ['badge', 'entry']
  async function toggle(piece, enabled) {
    setBusy(true)
    setError('')
    try {
      await setVipPiece(uid, level, piece, enabled)
    } catch {
      setError('الحفظ ما تمّش. جرّب تاني.')
    } finally {
      setBusy(false)
    }
  }
  return <>
    <ul className="my-vip-previews">
      {pieces.map((piece) => {
        const enabled = vipPieceOn(memberships, uid, piece)
        return <li key={piece}>
          {kit ? <SwanArt level={level} name={piece === 'theme' ? 'emblem' : piece} /> : piece === 'badge' && <img src={vip.badge} alt="" />}
          <label><input type="checkbox" checked={enabled} disabled={busy} onChange={(event) => toggle(piece, event.target.checked)} /> {KIT_LABELS[piece]}</label>
        </li>
      })}
    </ul>
    {error && <p role="alert">{error}</p>}
  </>
}

export default function MyVip({ uid, onClose }) {
  const memberships = useVips()
  const level = vipLevelOf(memberships, uid)
  const vip = vipInfo(level)
  const expiry = memberships[uid]?.until
  return <Sheet onClose={onClose} className="my-vip-sheet">
    <section dir="rtl" role="dialog" aria-modal="true" aria-labelledby="my-vip-title">
      <header className="my-vip-header">
        <h2 id="my-vip-title" className="sheet-title">VIP بتاعي</h2>
        <button type="button" className="s-btn" aria-label="رجوع للبروفايل" onClick={onClose}>×</button>
      </header>
      {vip ? (
        <article className="my-vip-card" style={vipVars(level)}>
          <header className="my-vip-summary">
            {hasVipKit(level)
              ? <SwanArt level={level} name="emblem" alt="" />
              : vip.badgeL && <img src={vip.badgeL} alt="" />}
            <div>
              <h3><bdi>VIP {level}</bdi> · {VIP_KITS[level]?.name ?? vip.name}</h3>
              <span>الباقة مفعّلة</span>
              <small>تنتهي يوم {expiryDate.format(expiry)}</small>
            </div>
          </header>
          {hasVipKit(level) ? <KitPreviews level={level} /> : <div className="my-vip-benefit">
            {vip.badge && <img src={vip.badge} alt={`شارة VIP ${level}`} />}
            <p>{vip.perk}</p>
          </div>}
        </article>
      ) : <p className="my-vip-empty">مفيش باقة VIP مفعّلة على حسابك دلوقتي.</p>}
    </section>
  </Sheet>
}
