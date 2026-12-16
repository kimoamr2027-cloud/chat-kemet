import messageFrame from './swan-message-frame.js'
import peacockMessageFrame from './peacock-message-frame.js'
import './swan-vip.css'

export const hasVipKit = (level) => level === 1 || level === 2
export const vipKitArt = (name, level = 1) => level === 2
  ? (name === 'message' ? peacockMessageFrame : `${import.meta.env.BASE_URL}vip/peacock/${name}.webp`)
  : swanArt(name)

export const swanArt = (name) => name === 'message' ? messageFrame : `${import.meta.env.BASE_URL}vip/swan/${name}.webp`

export function SwanArt({ name, level = 1, className, alt = '' }) {
  return <img src={vipKitArt(name, level)} className={className} alt={alt} draggable={false} />
}

export function SwanFrame({ square = false, level = 1 }) {
  return <SwanArt level={level} name={square ? 'square' : 'round'} className="swan-vip-frame" />
}
