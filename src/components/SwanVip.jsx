import messageFrame from './swan-message-frame.js'
import './swan-vip.css'

export const swanArt = (name) => name === 'message' ? messageFrame : `${import.meta.env.BASE_URL}vip/swan/${name}.webp`

export function SwanArt({ name, className, alt = '' }) {
  return <img src={swanArt(name)} className={className} alt={alt} draggable={false} />
}

export function SwanFrame({ square = false }) {
  return <SwanArt name={square ? 'square' : 'round'} className="swan-vip-frame" />
}
