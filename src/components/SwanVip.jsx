import messageFrame from './swan-message-frame.js'
import peacockMessageFrame from './peacock-message-frame.js'
import wolfMessageFrame from './wolf-message-frame.js'
import dragonMessageFrame from './dragon-message-frame.js'
import phoenixMessageFrame from './phoenix-message-frame.js'
import './swan-vip.css'

export const VIP_KITS = {
  1: { name: 'البجعة الملكية', folder: 'swan', messageFrame },
  2: { name: 'الطاووس اللؤلؤي', folder: 'peacock', messageFrame: peacockMessageFrame },
  3: { name: 'الذئب البنفسجي', folder: 'wolf', messageFrame: wolfMessageFrame },
  4: { name: 'التنين المائي', folder: 'dragon', messageFrame: dragonMessageFrame },
  5: { name: 'العنقاء الذهبية', folder: 'phoenix', messageFrame: phoenixMessageFrame },
}

export const hasVipKit = (level) => Object.hasOwn(VIP_KITS, level)
export const vipKitArt = (name, level = 1) => {
  const kit = VIP_KITS[level] ?? VIP_KITS[1]
  return name === 'message' ? kit.messageFrame : `${import.meta.env.BASE_URL}vip/${kit.folder}/${name}.webp`
}

export const swanArt = (name) => vipKitArt(name)

export function SwanArt({ name, level = 1, className, alt = '' }) {
  return <img src={vipKitArt(name, level)} className={className} alt={alt} draggable={false} />
}

export function SwanFrame({ square = false, level = 1 }) {
  return <SwanArt level={level} name={square ? 'square' : 'round'} className="swan-vip-frame" />
}
