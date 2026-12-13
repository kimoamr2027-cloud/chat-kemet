import { ar } from '../utils.js'
// 🖼 بيبدّل الإيموجي في كلام الألعاب بصور 3D (والإيموجي اللي مالوش صورة بيتشال)
const B = import.meta.env.BASE_URL
const A = (n) => `games/art/${n}.webp`
const IMG = {
  '🪙': 'coin-sm.webp', '🍀': 'coin-sm.webp',
  '🎰': 'games/slots.webp', '🎯': 'games/roulette.webp', '🎡': 'games/wheel.webp',
  '🏁': 'games/chariot.webp', '🏇': 'games/chariot.webp', '🎁': 'games/chest.webp', '🎲': 'games/dice.webp',
  '🦅': 'games/horus.webp', '🦁': 'games/lion.webp', '🐟': 'games/fish.webp', '🔢': 'games/number.webp',
  '✊': A('h-rock'), '✋': A('h-paper'), '✌️': A('h-scissors'), '✌': A('h-scissors'),
  '🕹': 'icons/games.webp', '🏆': 'icons/trophy.webp', '🎉': 'icons/trophy.webp',
  '🌽': A('f-corn'), '🍅': A('f-tomato'), '🥕': A('f-carrot'), '🍆': A('f-eggplant'),
  '🥩': A('f-steak'), '🍗': A('f-drumstick'), '🍯': A('f-honey'),
  '🔴': 'chip:r', '⚫': 'chip:b',
}
const DROP = ['🛡️', '🛡', '😅', '⏳', '🌙', '💨', '🕸️', '⬇️', '⬆️', '🤝']
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const RE = new RegExp(`(${Object.keys(IMG).concat(DROP).sort((a, b) => b.length - a.length).map(esc).join('|')})`, 'u')

export function E3({ t, size }) {
  const s = t == null ? '' : ar(t)
  return s.split(RE).map((p, i) => {
    if (!p) return null
    if (DROP.includes(p)) return null
    const src = IMG[p]
    if (!src) return p
    if (src.startsWith('chip:')) return <i key={i} className={`e3-chip ${src.slice(5)}`} aria-hidden="true" />
    return <img key={i} className={`e3 ${p === '🍀' ? 'e3-lucky' : ''}`} style={size ? { width: size, height: size } : undefined} src={B + src} alt="" aria-hidden="true" draggable="false" />
  })
}
