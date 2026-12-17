import messageFrame from './swan-message-frame.js'
import peacockMessageFrame from './peacock-message-frame.js'
import wolfMessageFrame from './wolf-message-frame.js'
import dragonMessageFrame from './dragon-message-frame.js'
import phoenixMessageFrame from './phoenix-message-frame.js'
import { vipInfo } from '../vip.js'
import './swan-vip.css'

const MESSAGE_FRAMES = [messageFrame, peacockMessageFrame, wolfMessageFrame, dragonMessageFrame, phoenixMessageFrame]

export const hasVipKit = (level) => Boolean(vipInfo(level))
export const vipKitArt = (name, level = 1) => {
  const kit = vipInfo(level) ?? vipInfo(1)
  if (name === 'message' && MESSAGE_FRAMES[kit.level - 1]) return MESSAGE_FRAMES[kit.level - 1]
  const asset = kit.level === 6 && (name === 'seat' || name === 'entry') ? `${name}-clear` : name
  return `${import.meta.env.BASE_URL}vip/${kit.folder}/${asset}.webp`
}

export const swanArt = (name) => vipKitArt(name)

export function SwanArt({ name, level = 1, className, alt = '' }) {
  return <img src={vipKitArt(name, level)} className={className} alt={alt} draggable={false} />
}

export function SwanFrame({ square = false, level = 1 }) {
  return <SwanArt level={level} name={square ? 'square' : 'round'} className="swan-vip-frame" />
}
