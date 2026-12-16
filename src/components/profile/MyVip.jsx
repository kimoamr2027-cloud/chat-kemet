import { Sheet } from '../ui.jsx'
import { hasVipKit, SwanArt, VIP_KITS } from '../SwanVip.jsx'
import { useVips, vipInfo, vipLevelOf, vipVars } from '../../vip.js'
import './my-vip.css'

const expiryDate = new Intl.DateTimeFormat('ar-EG', {
  dateStyle: 'long',
  timeStyle: 'short',
})

function KitPreviews({ level }) {
  return <ul className="my-vip-previews">
    <li><SwanArt level={level} name="badge" /><span>الشارة جنب الـID</span></li>
    <li><SwanArt level={level} name="seat" /><span>كرسي الطقم في الغرف الصوتية</span></li>
    <li><SwanArt level={level} name="round" /><span>إطار البروفايل والمايك</span></li>
    <li><SwanArt level={level} name="square" /><span>إطار صورة صاحب الروم</span></li>
    <li><SwanArt level={level} name="message" /><span>إطار الرسالة بعد الإرسال</span></li>
    <li><SwanArt level={level} name="entry" /><span>شريط دخول الروم</span></li>
    <li>
      <span className="my-vip-composer"><SwanArt level={level} name="emblem" /><span>قول مرحبًا…</span></span>
      <span>شكل خانة الكتابة</span>
    </li>
  </ul>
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
