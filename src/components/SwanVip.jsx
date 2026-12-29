import messageFrame from './swan-message-frame.js'
import peacockMessageFrame from './peacock-message-frame.js'
import wolfMessageFrame from './wolf-message-frame.js'
import dragonMessageFrame from './dragon-message-frame.js'
import phoenixMessageFrame from './phoenix-message-frame.js'
import { vipInfo } from '../vip.js'
import './swan-vip.css'
import { royalKit, royalArt, RoyalFrame } from './VipRoyal.jsx'

const MESSAGE_FRAMES = [messageFrame, peacockMessageFrame, wolfMessageFrame, dragonMessageFrame, phoenixMessageFrame]

export const hasVipKit = (level) => Boolean(vipInfo(level))
const ROYAL_NAMES = { round: 'round_avatar', square: 'square_avatar', seat: 'mic_seat', message: 'message_bubble', entry: 'entrance', theme: 'emblem' }
export const vipKitArt = (name, level = 1, motion = false) => {
  if (royalKit(level)) return royalArt(level, ROYAL_NAMES[name] || name, motion && name !== 'message' && name !== 'entry')
  const kit = vipInfo(level) ?? vipInfo(1)
  if (name === 'message' && MESSAGE_FRAMES[kit.level - 1]) return MESSAGE_FRAMES[kit.level - 1]
  const asset = kit.level === 6 && (name === 'seat' || name === 'entry') ? `${name}-clear` : name
  return `${import.meta.env.BASE_URL}vip/${kit.folder}/${asset}.webp`
}

export const swanArt = (name) => vipKitArt(name)

export function SwanArt({ name, level = 1, className, alt = '', motion = false }) {
  // 👑 مركز إدارة VIP: لو القطعة دي مالهاش نسخة منشورة للمستوى = مفيش صورة (الشكل العادي)
  if (!vipKitArt(name, level, motion)) return null
  return <img src={vipKitArt(name, level, motion)} className={className} alt={alt} draggable={false} />
}

export function SwanFrame({ square = false, level = 1, photo = 1 }) {
  if (royalKit(level)) return <RoyalFrame level={level} square={square} photo={photo} />
  return <SwanArt level={level} name={square ? 'square' : 'round'} className="swan-vip-frame" />
}
