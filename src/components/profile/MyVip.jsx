import { useState } from 'react'
import { Sheet } from '../ui.jsx'
import { hasVipKit, SwanArt } from '../SwanVip.jsx'
import { useVips, vipInfo, vipLevelOf, vipVars, vipPieceOn, setVipPiece } from '../../vip.js'
import { royalKit, royalOn, royalArt, RoyalFrame, RoyalBanner, RoyalBubble, RoyalEntrance, VipDecor, vipFx } from '../VipRoyal.jsx'
import './my-vip.css'
import VipItemsPanel from './VipItemsPanel.jsx'
import { VipWear } from '../Vip.jsx'

const expiryDate = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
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

// 👑 خزانة VIP الملكية: البس واخلع كل قطعة، ومعاينة حية، وجرّب دخلتك
const WARDROBE = [
  ['round', 'إطار الصورة والمايك', 'round_avatar', true],
  ['theme', 'بانر الاسم والغلاف', 'name_banner', true],
  ['badge', 'الشارة', 'badge', true],
  ['message', 'شريط الرسائل', 'message_bubble', false],
  ['seat', 'موجة المايك', 'mic_wave', true],
  ['entry', 'الدخلة', 'entrance', false],
  ['square', 'إطار صورة الغرفة', 'square_avatar', true],
  ['emblem', 'شكل خانة الكتابة', 'emblem', true],
]
const DAY = 86400000

// 🔊 كل عضو يختار: يشوف دخلات VIP ولا لأ، وبصوت ولا من غير (اتنقلت هنا من تبويب VIP في المحفظة)
function FxToggles() {
  const [sound, setSound] = useState(vipFx.sound())
  const [show, setShow] = useState(vipFx.show())
  return <div className="vip-wardrobe-fx">
    <label>صوت الدخلات<input type="checkbox" checked={sound} onChange={(e) => { vipFx.setSound(e.target.checked); setSound(e.target.checked) }} /></label>
    <label>إظهار دخلات VIP في الغرف<input type="checkbox" checked={show} onChange={(e) => { vipFx.setShow(e.target.checked); setShow(e.target.checked) }} /></label>
  </div>
}

function RoyalWardrobe({ uid, person, memberships, level, expiry, onRenew }) {
  const kit = royalKit(level)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [tryEntry, setTryEntry] = useState(0)
  const on = (piece) => vipPieceOn(memberships, uid, piece)
  const name = person?.name || 'اسمك'
  const days = Math.max(0, Math.ceil((expiry - Date.now()) / DAY))
  async function apply(list, enabled) {
    setError('')
    for (const piece of list) {
      if (on(piece) === enabled) continue
      setBusy(piece)
      try { await setVipPiece(uid, level, piece, enabled) } catch { setError('الحفظ ما تمّش. جرّب تاني.'); break }
    }
    setBusy('')
  }
  const all = WARDROBE.map(([piece]) => piece)
  const wornCount = all.filter(on).length
  return <div className="vip-wardrobe" style={{ '--royal-accent': kit.accent }}>
    <div className="vip-wardrobe-stage" aria-label="معاينة شكلك">
      <span className="vip-wardrobe-face">
        <span className="vip-wardrobe-photo">{person?.avatar ? <img src={person.avatar} alt="" /> : <i>{name.charAt(0)}</i>}</span>
        {on('round') && <RoyalFrame level={level} uid={uid} photo={0.77} />}
        <VipDecor level={level} uid={uid} place="profile" />
      </span>
      <div className="vip-wardrobe-name">
        {on('theme') ? <RoyalBanner level={level} uid={uid}>{name}</RoyalBanner> : <b>{name}</b>}
        {on('badge') && <img className="vip-wardrobe-badge" src={royalArt(level, 'badge', true)} alt="" />}
      </div>
      <div className="vip-wardrobe-msg">{on('message') ? <RoyalBubble level={level} uid={uid}>أهلاً بيكم 🌹</RoyalBubble> : <span className="vip-wardrobe-plain">أهلاً بيكم 🌹</span>}</div>
    </div>
    <div className="vip-wardrobe-all">
      <button type="button" className="s-btn" disabled={!!busy || wornCount === all.length} onClick={() => apply(all, true)}>👑 البس الطقم كله</button>
      <button type="button" className="s-btn ghost" disabled={!!busy || wornCount === 0} onClick={() => apply(all, false)}>اخلع الكل</button>
    </div>
    <ul className="vip-wardrobe-list">
      {WARDROBE.map(([piece, label, art, motion]) => {
        const worn = on(piece)
        return <li key={piece} className={worn ? 'worn' : ''}>
          {royalArt(level, art, motion) ? <img src={royalArt(level, art, motion)} alt="" loading="lazy" /> : <i className="vip-wardrobe-none" aria-hidden="true">—</i>}
          <span>{label}</span>
          <button type="button" aria-pressed={worn} disabled={!!busy} onClick={() => apply([piece], !worn)}>
            {busy === piece ? '...' : worn ? '✓ لابس' : 'مخلوع'}
          </button>
        </li>
      })}
    </ul>
    {error && <p role="alert" className="vip-wardrobe-error">{error}</p>}
    <button type="button" className="s-btn vip-wardrobe-try" onClick={() => setTryEntry(Date.now())}>▶ جرّب دخلتك</button>
    <FxToggles />
    <div className="vip-wardrobe-renew">
      <span>فاضل <b>{days}</b> {days === 1 ? 'يوم' : 'يوم'} على الاشتراك</span>
      {onRenew && <button type="button" className="s-btn" onClick={onRenew}>جدّد</button>}
    </div>
    <VipItemsPanel uid={uid} level={level} name={name} />
    {tryEntry > 0 && <RoyalEntrance key={tryEntry} level={level} name={name} uid={uid} onDone={() => setTryEntry(0)} />}
  </div>
}

export default function MyVip({ uid, person, onClose, onRenew }) {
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
              <h3><bdi>VIP {level}</bdi> · {vip.name}</h3>
              <span>الباقة مفعّلة</span>
              <small>تنتهي يوم {expiryDate.format(expiry)}</small>
            </div>
          </header>
          {royalKit(level) ? <RoyalWardrobe uid={uid} person={person} memberships={memberships} level={level} expiry={expiry} onRenew={onRenew} /> : hasVipKit(level) ? <KitPreviews uid={uid} memberships={memberships} level={level} vip={vip} /> : <div className="my-vip-benefit">
            {vip.badge && <img src={vip.badge} alt={`شارة VIP ${level}`} />}
            <p>{vip.perk}</p>
          </div>}
          <div className="my-vip-wear"><VipWear uid={uid} /></div>
        </article>
      ) : <div className="my-vip-empty-box">
        <p className="my-vip-empty">مفيش باقة VIP مفعّلة على حسابك دلوقتي.</p>
        {onRenew && <button type="button" className="s-btn my-vip-join" onClick={onRenew}>👑 اشترك في VIP</button>}
      </div>}
      {!royalKit(level) && royalOn() && <div className="my-vip-fx"><b>إعدادات دخلات VIP</b><FxToggles /></div>}
    </section>
  </Sheet>
}
