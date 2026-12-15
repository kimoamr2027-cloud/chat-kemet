import './swan-vip.css'

export const swanArt = (name) => `${import.meta.env.BASE_URL}vip/swan/${name}.webp`

export function SwanArt({ name, className, alt = '' }) {
  return <img src={swanArt(name)} className={className} alt={alt} draggable={false} />
}

export function SwanFrame({ square = false }) {
  return <SwanArt name={square ? 'square' : 'round'} className="swan-vip-frame" />
}
