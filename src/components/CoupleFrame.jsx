// 🌹 إطار الكابل: دايرة دهب + ورد + أوراق دهبي ملفوفة حوالين الصورة (رسم SVG أصلي، مفيش صور من برّه)
// اللون بيتغير حسب الخاتم: فضة = وردي، دهب = دهبي/وردي، ألماظ = بنفسجي/أزرق
import { useId } from 'react'

const TONES = {
  1: { petal: ['#FFE3EC', '#F7A1BC', '#D9577F'], leaf: ['#FFF6D8', '#E9B23A', '#9A6512'], ring: ['#FFF1C2', '#D4A23C'], soft: '#FFD1E0' },
  2: { petal: ['#FFE8EF', '#FF8FB1', '#C9385F'], leaf: ['#FFF3C4', '#F2C14E', '#A66A08'], ring: ['#FFF4C9', '#E9B23A'], soft: '#FFC6D8' },
  3: { petal: ['#F1E6FF', '#B98CFF', '#6B3FD1'], leaf: ['#E8F7FF', '#8FD3FF', '#3A6FB8'], ring: ['#F3F9FF', '#9FC9FF'], soft: '#D9C8FF' },
}

// وردة: طبقات بتلات حوالين قلب ملفوف
function Rose({ x, y, r, id, rot = 0 }) {
  const petals = (n, rr, d, sc) => Array.from({ length: n }, (_, i) => (
    <ellipse key={`${rr}-${i}`} cx="0" cy={-d} rx={rr * sc} ry={rr} transform={`rotate(${(360 / n) * i + rr * 7})`} fill={`url(#${id}p)`} stroke={`url(#${id}e)`} strokeWidth=".6" />
  ))
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${r / 20})`}>
      {petals(6, 11, 9, .95)}
      {petals(5, 8.5, 5.5, .9)}
      {petals(4, 6.5, 2.8, .85)}
      <circle r="5" fill={`url(#${id}c)`} />
      <path d="M-3 0 a3 3 0 1 1 3 3 a2 2 0 1 1 -2 -2" fill="none" stroke={`url(#${id}e)`} strokeWidth=".9" strokeLinecap="round" />
    </g>
  )
}

// ورقة دهب
const Leaf = ({ x, y, a, s = 1, id, soft }) => (
  <path d="M0 0 C6 -7 18 -8 26 0 C18 8 6 7 0 0Z M2 0 L23 0" transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}
    fill={soft ? `url(#${id}s)` : `url(#${id}l)`} stroke={soft ? 'rgba(255,255,255,.7)' : `url(#${id}d)`} strokeWidth=".7" />
)

export default function CoupleFrame({ ring = 1, children }) {
  const id = 'cf' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const t = TONES[ring] || TONES[1]
  // أوراق دهب على النص اللي تحت (من الشمال لليمين حوالين الدايرة)
  const low = [150, 135, 120, 105, 75, 60, 45, 30].map((deg, i) => {
    const rad = (deg * Math.PI) / 180
    return { x: 100 + 78 * Math.cos(rad), y: 100 + 78 * Math.sin(rad), a: deg + (deg > 90 ? 70 : -70) + 180 * (deg > 90 ? 1 : 0), s: i % 2 ? 0.9 : 1.15 }
  })
  // أوراق فاتحة صغيرة فوق
  const high = [-150, -128, -52, -30].map((deg) => {
    const rad = (deg * Math.PI) / 180
    return { x: 100 + 80 * Math.cos(rad), y: 100 + 80 * Math.sin(rad), a: deg + (deg < -90 ? -60 : 60) + (deg < -90 ? 180 : 0) }
  })
  return (
    <span className={`cpf cpf-${ring}`}>
      <span className="cpf-photo">{children}</span>
      <svg className="cpf-svg" viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <radialGradient id={`${id}p`} cx=".5" cy=".3" r=".8"><stop offset="0" stopColor={t.petal[0]} /><stop offset=".55" stopColor={t.petal[1]} /><stop offset="1" stopColor={t.petal[2]} /></radialGradient>
          <radialGradient id={`${id}c`}><stop offset="0" stopColor={t.petal[1]} /><stop offset="1" stopColor={t.petal[2]} /></radialGradient>
          <linearGradient id={`${id}e`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".9" /><stop offset="1" stopColor={t.petal[2]} /></linearGradient>
          <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={t.leaf[0]} /><stop offset=".5" stopColor={t.leaf[1]} /><stop offset="1" stopColor={t.leaf[2]} /></linearGradient>
          <linearGradient id={`${id}d`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={t.leaf[2]} /><stop offset="1" stopColor={t.leaf[0]} /></linearGradient>
          <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor={t.soft} /></linearGradient>
          <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.ring[0]} /><stop offset=".5" stopColor={t.ring[1]} /><stop offset="1" stopColor={t.ring[0]} /></linearGradient>
        </defs>
        <circle cx="100" cy="100" r="71" fill="none" stroke={`url(#${id}r)`} strokeWidth="5" />
        <circle cx="100" cy="100" r="75.5" fill="none" stroke={t.soft} strokeOpacity=".75" strokeWidth="1.6" />
        {high.map((l, i) => <Leaf key={'h' + i} {...l} id={id} soft />)}
        {low.map((l, i) => <Leaf key={'l' + i} {...l} id={id} />)}
        <Rose x={100} y={24} r={20} id={id} />
        <Rose x={72} y={33} r={11} id={id} rot={20} />
        <Rose x={128} y={33} r={11} id={id} rot={-20} />
        <Rose x={100} y={178} r={17} id={id} rot={10} />
        <Rose x={34} y={134} r={9} id={id} />
        <Rose x={166} y={134} r={9} id={id} />
        <g className="cpf-spark"><circle cx="48" cy="58" r="1.6" fill="#fff" /><circle cx="156" cy="66" r="1.3" fill="#fff" /><circle cx="150" cy="160" r="1.5" fill="#fff" /><circle cx="44" cy="162" r="1.2" fill="#fff" /></g>
      </svg>
    </span>
  )
}
