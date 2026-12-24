import { useEffect, useRef, useState } from 'react'
import { useStaffBadge, STAFF_ROLE_NAME } from '../staff.js'
import { useWeekTop, WeekChip } from '../weektop.jsx'
import { LvChip } from '../levels.jsx'
import { useVips, vipLevelOf, vipPieceOn, vipVars, vipInfo } from '../vip.js'
import { useFrame } from '../perks.js'
import { Framed, innerSize } from './Frames.jsx'
import { Search as SearchIcon } from './Icons.jsx'
import { tint, ar } from '../utils.js'
import { useQuizTitles, titleOf } from '../titles.js'
import { useStar } from '../star.js'
import { useTribeOf } from '../tribes.js'
import { isBot } from '../bots.js'
import { useSupportTier, SUPPORT_TIERS, useStreak } from '../pk.js'
import { useCouple, ringInfo, useNameColor } from '../perks.js'
import { TrackChips } from '../trackLevels.jsx'

export function Avatar({ text, c = 0, size = 52, round = false, src, uid, fillFrame = false }) {
  const frame = useFrame(uid)
  // 🖼 لابس إطار: الإطار بيبقى حوالين الصورة (مدوّرة)
  if (frame && uid) return <Framed id={frame} size={size} aperture={fillFrame ? size : undefined}><Avatar text={text} c={c} size={fillFrame ? size : innerSize(size, frame)} round src={src} /></Framed>
  const [bg, fg] = tint(c)
  if (src) {
    return <img src={src} alt="" aria-hidden="true" className="avatar avatar-img-sm"
      style={{ width: size, height: size, borderRadius: round ? '50%' : size > 46 ? 16 : 14 }} />
  }
  return (
    <div aria-hidden="true" className="avatar"
      style={{ width: size, height: size, background: bg, color: fg, borderRadius: round ? '50%' : size > 46 ? 16 : 14, fontSize: Math.round(size * 0.42) }}>
      {text}
    </div>
  )
}

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className="search">
      <SearchIcon />
      <span className="sr-only">بحث</span>
      <input type="search" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div role="tablist" className="tabs">
      {tabs.map(([id, label]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id}
          className={`tab ${value === id ? 'tab-on' : ''}`} onClick={() => onChange(id)}>{label}</button>
      ))}
    </div>
  )
}

export function Switch({ on, onToggle, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label}
      className={`switch ${on ? 'switch-on' : ''}`} onClick={onToggle}><span /></button>
  )
}

export function Radio({ on }) {
  return <span aria-hidden="true" className={`radio ${on ? 'radio-on' : ''}`} />
}

// رسالة صغيرة بتظهر وتختفي
export function useToast() {
  const [toast, setToast] = useState('')
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  const show = (t) => {
    setToast(t)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(''), 2600)
  }
  const node = toast ? <div role="status" className="toast"><span>{typeof toast === 'string' ? ar(toast) : toast}</span></div> : null
  return [node, show]
}

export function Sheet({ onClose, children, className = '' }) {
  return (
    <>
      <button type="button" aria-label="إغلاق" className="scrim" onClick={onClose} />
      <div className={`sheet ${className}`}>{children}</div>
    </>
  )
}

// تاج الأدمن
export function Crown({ size = 16 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className="crown">
      <defs>
        <linearGradient id="crownGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F7DC8C" /><stop offset=".5" stopColor="#D4A23C" /><stop offset="1" stopColor="#8A5A1C" />
        </linearGradient>
      </defs>
      <path d="M3 18l1.6-10 5 4.5L12 5l2.4 7.5 5-4.5L21 18z" fill="url(#crownGold)" stroke="#7A4E14" strokeWidth="1" strokeLinejoin="round" />
      <rect x="3" y="18.5" width="18" height="2.5" rx="1" fill="url(#crownGold)" stroke="#7A4E14" strokeWidth="1" />
      <circle cx="12" cy="4.2" r="1.3" fill="#F7DC8C" />
    </svg>
  )
}

// الاسم حسب الدور: الأدمن مزخرف ودهبي، والمشرف بشارة
// لقب المسابقة (📜 كاتب / 🪶 حكيم / 🦅 كاهن / ☥ فرعون المسابقة)
export function TitleChip({ title }) {
  if (!title) return null
  return <span className={`title-chip title-c${title.level}`}>{title.level === 4 ? title.name : `${title.icon} ${title.name}`}</span>
}
export const ChampChip = () => <span className="champ-chip">🥇 بطل الأسبوع</span>
export const StarChip = () => <span className="champ-chip star-chip">🔥 نجم الأسبوع</span>

// الاسم: الأدمن دهبي، والمشرف شارة خضرا، واللي بيشارك في المسابقة اسمه بلون لقبه
// شارة الـ VIP جنب الاسم (بلون المستوى) + تاج للفرعون
// صورة شارة VIP ولمعة بتعدّي عليها (زي لمعة الأسامي المميزة)
export function VipBadge({ src, className, alt = '' }) {
  return <span className={`vip-shine ${className}`} style={{ '--m': `url("${src}")` }}><img src={src} alt={alt} draggable="false" /></span>
}

export function VipChip({ level }) {
  if (!level) return null
  const v = vipInfo(level)
  if (v?.badge) return <VipBadge src={v.badge} className="vip-badge" alt={`VIP ${level}`} />
  return <span className="vip-chip" style={vipVars(level)}>VIP {'123456'[level - 1]}</span>
}

// الخاتم جنب اسم المرتبطين
function RingChip({ couple }) {
  const r = ringInfo(couple.ring)
  return r ? <span className={`ring-chip ring-${couple.ring}`} title={`مرتبط بـ ${couple.partnerName}`} aria-label={`مرتبط بـ ${couple.partnerName}`}>{r.icon}</span> : null
}

export function UserName({ name, role, color, badge = true, uid }) {
  const { t, champ } = useQuizTitles()
  const memberships = useVips()
  const vip = vipLevelOf(memberships, uid)
  const vipBadge = badge && vipPieceOn(memberships, uid, 'badge')
  const title = uid ? titleOf(t[uid] || 0) : null
  const isChamp = !!uid && champ === uid
  const star = useStar()
  const isStar = !!uid && star?.uid === uid
  const tribe = useTribeOf(uid)
  const sup = useSupportTier(uid)
  const streak = useStreak(uid)
  const wtop = useWeekTop()
  const weekChip = badge && uid && wtop?.uid === uid ? <WeekChip /> : null
  const lvChip = badge && uid ? <><LvChip uid={uid} /><TrackChips uid={uid} /></> : null
  const streakChip = streak >= 2 && badge ? <span className="streak-chip" title={`كسب ${streak} تحديات ورا بعض`}>🔥{streak}</span> : null
  const supChip = sup && badge ? <span className={`sup-chip sup-${sup}`} title={SUPPORT_TIERS[sup].name}>{SUPPORT_TIERS[sup].icon}</span> : null
  const tribeChip = tribe && badge ? <span className="tribe-chip" title={`قبيلة ${tribe.name}`}>{tribe.icon}</span> : null
  const couple = useCouple(uid)
  const paidColor = useNameColor(uid)
  const ring = couple && badge ? <RingChip couple={couple} /> : null
  const staffRole = useStaffBadge(uid)
  const staffChip = badge && staffRole && role !== 'mod' ? <span className={`staff-chip sc-${staffRole}`}>{STAFF_ROLE_NAME[staffRole] || 'الإدارة'}</span> : null
  if (role === 'admin') {
    return (
      <span className="name-admin-wrap">
        <Crown />
        <span className="name-admin">{name}</span>
        {badge && <span className="badge-admin">الأدمن</span>}
        {ring}
        {lvChip}
        {weekChip}
        {tribeChip}
        {supChip}
        {streakChip}
        {vipBadge && <VipChip level={vip} />}
        {badge && isChamp && <ChampChip />}
        {badge && isStar && <StarChip />}
      </span>
    )
  }
  // البوت: شارة «بوت» واضحة علشان محدش يفتكره إنسان
  if (uid && isBot(uid)) return <span className="name-wrap"><span>{name}</span>{badge && <span className="bot-chip">بوت</span>}</span>
  const vipColor = paidColor
  return (
    <span className="name-wrap">
      {title?.level === 4 && <span className="ankh" aria-hidden="true">☥</span>}
      <span className={title ? `name-t${title.level}` : vipColor ? 'name-vip' : undefined} style={vipColor ? { color: vipColor } : !title && color ? { color } : undefined}>{name}</span>
      {ring}
      {lvChip}
      {weekChip}
      {tribeChip}
      {supChip}
      {streakChip}
      {role === 'mod' && badge && <span className="mod-chip">مشرف</span>}
      {staffChip}
      {vipBadge && <VipChip level={vip} />}
      {badge && <TitleChip title={title} />}
      {badge && isChamp && <ChampChip />}
      {badge && isStar && <StarChip />}
    </span>
  )
}

// التواصل على واتساب
export const WHATSAPP_NUMBER = '01112920556'
export const WHATSAPP_URL = 'https://wa.me/201112920556'
export function WhatsAppIcon({ size = 22 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32">
      <path fill="#25D366" d="M16 2.9C8.8 2.9 2.9 8.7 2.9 15.9c0 2.3.6 4.6 1.8 6.6L2.8 29.1l6.8-1.8c1.9 1 4.1 1.6 6.3 1.6 7.2 0 13.1-5.9 13.1-13.1S23.2 2.9 16 2.9z" />
      <path fill="#fff" d="M23.3 19.4c-.4-.2-2.4-1.2-2.7-1.3-.4-.1-.6-.2-.9.2-.3.4-1 1.3-1.3 1.6-.2.3-.5.3-.9.1-.4-.2-1.7-.6-3.2-2-1.2-1.1-2-2.4-2.2-2.8-.2-.4 0-.6.2-.8l.6-.7c.2-.2.3-.4.4-.7.1-.3.1-.5 0-.7-.1-.2-.9-2.2-1.2-3-.3-.8-.6-.7-.9-.7h-.8c-.3 0-.7.1-1 .5-.4.4-1.4 1.3-1.4 3.2s1.4 3.8 1.6 4c.2.3 2.8 4.2 6.7 5.9 2.3 1 3.2 1.1 4.4.9.7-.1 2.4-1 2.7-1.9.3-.9.3-1.7.2-1.9 0-.2-.3-.3-.7-.5z" />
    </svg>
  )
}
export function WhatsAppLink({ className = '' }) {
  return (
    <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={`wa-link ${className}`}>
      <WhatsAppIcon />
      <span>تواصل معانا واتساب</span>
      <b dir="ltr">{WHATSAPP_NUMBER}</b>
    </a>
  )
}

// 🆔 رقم العضو: عادي رمادي، والمميز دهبي بتاج. بتدوس عليه يتنسخ
export function IdChip({ num, vip, onCopied }) {
  if (!num) return null
  const copy = () => { try { navigator.clipboard?.writeText(String(num)); onCopied?.() } catch { /* مش مهم */ } }
  return (
    <button type="button" className={`id-chip ${vip ? 'id-vip' : ''}`} onClick={copy} aria-label={`رقم العضو ${num}، دوس علشان تنسخه`}>
      {vip ? '👑' : 'ID'} <b dir="ltr">{num}</b> <span aria-hidden="true">⧉</span>
    </button>
  )
}

// ⏳ «بيحمّل...» — ولو السيرفر مارَدّش في ١٠ ثواني بنقول كده بدل ما تفضل تلف على الفاضي، ومعاها «جرّب تاني»
export function Loading({ ms = 10000 }) {
  const [late, setLate] = useState(false)
  useEffect(() => { const t = setTimeout(() => setLate(true), ms); return () => clearTimeout(t) }, [ms])
  if (!late) return <p className="empty">بيحمّل...</p>
  return (
    <p className="empty">
      السيرفر مش بيرد دلوقتي 😕<br />
      ممكن يكون النت ضعيف أو السيرفر مشغول، استنى شوية وجرّب تاني.<br />
      <button type="button" className="pill-btn pill-gold load-retry" onClick={() => location.reload()}>🔄 جرّب تاني</button>
    </p>
  )
}
