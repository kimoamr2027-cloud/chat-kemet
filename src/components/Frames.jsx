// 🖼 إطارات الصور الفرعونية (بتتشترى بالكوينز من المتجر وبتظهر حوالين صورة العضو في كل حتة)
// كل إطار رسمة SVG (من غير صور) — حلقة ملوّنة حوالين الصورة وزخرفة فوق
export const FRAMES = [
  { id: 'lotus', name: 'لوتس النيل', price: 1500 },
  { id: 'ankh', name: 'مفتاح الحياة', price: 2500 },
  { id: 'horus', name: 'عين حورس', price: 3500 },
  { id: 'scarab', name: 'الجعران المقدّس', price: 5000 },
  { id: 'ra', name: 'قرص رع', price: 7000 },
  { id: 'pharaoh', name: 'تاج الفرعون', price: 10000 },
]
export const FRAME_DAYS = 30
export const frameInfo = (id) => FRAMES.find((f) => f.id === id) || null

const G = {
  gold: [['0', '#FFF3B0'], ['.45', '#E9B23A'], ['1', '#8A5A12']],
  lotus: [['0', '#C8F7E1'], ['.5', '#2BB58A'], ['1', '#0E5A48']],
  lapis: [['0', '#9CC2FF'], ['.5', '#2D5BD6'], ['1', '#0E1E5C']],
  turq: [['0', '#B8FFF4'], ['.5', '#1FC4B4'], ['1', '#0B5E63']],
  fire: [['0', '#FFE38A'], ['.5', '#FF7A1A'], ['1', '#B0180A']],
}
function Grad({ id, stops }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      {stops.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
    </linearGradient>
  )
}
// الزخرفة اللي فوق (مركزها 50,8)
function Top({ kind, g }) {
  switch (kind) {
    case 'lotus': return (
      <g transform="translate(50 9)" stroke="#0E5A48" strokeWidth=".8">
        <path d="M0 4 C-3 -2 -2 -7 0 -10 C2 -7 3 -2 0 4Z" fill={`url(#${g}2)`} />
        <path d="M0 4 C-6 1 -9 -4 -9 -7 C-5 -6 -2 -3 0 4Z" fill={`url(#${g}2)`} />
        <path d="M0 4 C6 1 9 -4 9 -7 C5 -6 2 -3 0 4Z" fill={`url(#${g}2)`} />
        <circle cx="0" cy="5" r="2" fill="#FFE27A" />
      </g>)
    case 'ankh': return (
      <g transform="translate(50 9)" fill={`url(#${g})`} stroke="#6B4300" strokeWidth=".9">
        <ellipse cx="0" cy="-6" rx="3.6" ry="4.6" fill="none" stroke={`url(#${g})`} strokeWidth="2.6" />
        <rect x="-8" y="-1.4" width="16" height="3" rx="1.2" />
        <rect x="-1.5" y="-1.4" width="3" height="10" rx="1.2" />
      </g>)
    case 'horus': return (
      <g transform="translate(50 9)" stroke="#0E1E5C" strokeWidth=".8">
        <path d="M-10 0 C-5 -6 5 -6 10 0 C5 5 -5 5 -10 0Z" fill="#FFF8E1" />
        <circle cx="0" cy="0" r="3.2" fill="#0E1E5C" />
        <path d="M-11 -4 C-5 -9 5 -9 11 -4" fill="none" stroke="#E9B23A" strokeWidth="1.8" />
        <path d="M-3 3.5 L-4 9 M2 3.5 C3 7 6 8 8 6" fill="none" stroke="#E9B23A" strokeWidth="1.6" strokeLinecap="round" />
      </g>)
    case 'scarab': return (
      <g transform="translate(50 9)" stroke="#0B5E63" strokeWidth=".7">
        <path d="M-3 -2 C-12 -8 -16 -2 -16 2 C-11 0 -6 1 -3 3Z" fill={`url(#${g}2)`} />
        <path d="M3 -2 C12 -8 16 -2 16 2 C11 0 6 1 3 3Z" fill={`url(#${g}2)`} />
        <ellipse cx="0" cy="1.5" rx="4.2" ry="5.6" fill="#1F6E3A" />
        <circle cx="0" cy="-5.8" r="3.6" fill="#FF8A1A" stroke="#B0180A" />
      </g>)
    case 'ra': return (
      <g transform="translate(50 8)">
        <circle r="6.5" fill={`url(#${g})`} stroke="#B0180A" strokeWidth=".8" />
        <path d="M-6 3 C-10 2 -12 6 -9 8 M6 3 C10 2 12 6 9 8" fill="none" stroke="#E9B23A" strokeWidth="1.8" strokeLinecap="round" />
      </g>)
    case 'pharaoh': return (
      <g transform="translate(50 10)" stroke="#5A3A00" strokeWidth=".8">
        <path d="M-11 4 L-8 -8 L-3 -2 L0 -11 L3 -2 L8 -8 L11 4Z" fill={`url(#${g})`} />
        <rect x="-11" y="3" width="22" height="3.6" rx="1" fill="#2D5BD6" />
        <circle cx="0" cy="-3" r="1.8" fill="#D81B60" /><circle cx="-6" cy="-1" r="1.2" fill="#1FC4B4" /><circle cx="6" cy="-1" r="1.2" fill="#1FC4B4" />
      </g>)
    default: return null
  }
}
const LOOK = {
  lotus: { ring: 'lotus', dots: '#FFE27A', top: 'lotus', g2: 'lotus' },
  ankh: { ring: 'gold', dots: '#FFF3B0', top: 'ankh' },
  horus: { ring: 'lapis', dots: '#E9B23A', top: 'horus' },
  scarab: { ring: 'turq', dots: '#E9B23A', top: 'scarab', g2: 'turq', bands: true },
  ra: { ring: 'fire', dots: '#FFE38A', top: 'ra', rays: true },
  pharaoh: { ring: 'gold', dots: '#2D5BD6', top: 'pharaoh', nemes: true },
}
let seq = 0
export function FrameSvg({ id }) {
  const L = LOOK[id]
  if (!L) return null
  const g = `fr${id}${++seq}`
  return (
    <svg className="frame-svg" viewBox="0 0 100 100" aria-hidden="true">
      <defs><Grad id={g} stops={G[L.ring]} /><Grad id={`${g}2`} stops={G[L.g2 || L.ring]} /></defs>
      {L.rays && Array.from({ length: 24 }, (_, k) => <path key={k} transform={`rotate(${k * 15} 50 50)`} d="M50 1.5 L52.4 7 L47.6 7Z" fill={`url(#${g})`} />)}
      <circle cx="50" cy="50" r="43.5" fill="none" stroke={`url(#${g})`} strokeWidth="6" />
      {L.nemes && <circle cx="50" cy="50" r="43.5" fill="none" stroke="#2D5BD6" strokeWidth="6" strokeDasharray="4 4" opacity=".85" />}
      {L.bands && <circle cx="50" cy="50" r="43.5" fill="none" stroke="#E9B23A" strokeWidth="6" strokeDasharray="1.5 9" />}
      <circle cx="50" cy="50" r="46.6" fill="none" stroke="rgba(0,0,0,.25)" strokeWidth=".6" />
      <circle cx="50" cy="50" r="40.4" fill="none" stroke="rgba(0,0,0,.25)" strokeWidth=".6" />
      {Array.from({ length: 12 }, (_, k) => k === 0 ? null : <circle key={k} cx={50 + 43.5 * Math.sin((k * Math.PI) / 6)} cy={50 - 43.5 * Math.cos((k * Math.PI) / 6)} r="1.3" fill={L.dots} />)}
      <g transform="translate(50 9) scale(1.45) translate(-50 -9)"><Top kind={L.top} g={g} /></g>
    </svg>
  )
}
// الصورة جوه الإطار: الإطار أكبر من الصورة بحوالي الربع
export function Framed({ id, size, children }) {
  if (!frameInfo(id)) return children
  return (
    <span className="framed" style={{ width: size, height: size }}>
      {children}
      <FrameSvg id={id} />
    </span>
  )
}
