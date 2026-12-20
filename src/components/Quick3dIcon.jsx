import { useId } from 'react'

// أيقونات 3D مرسومة بإيدينا لأزرار الإدارة السريعة: ذهب مجسم بعمق ولمعة.
const SHAPES = {
  mic: (p) => (<>
    <rect x="17" y="5" width="14" height="23" rx="7" {...p.fill} />
    <path d="M11 21a13 13 0 0 0 26 0M24 34v6M16 42h16" fill="none" strokeWidth="4.5" strokeLinecap="round" {...p.stroke} />
  </>),
  down: (p) => (<>
    <path d="M18 5h12v15h8.5L24 36 9.5 20H18z" strokeLinejoin="round" strokeWidth="1.5" {...p.fill} {...p.edge} />
    <rect x="10" y="39" width="28" height="5" rx="2.5" {...p.fill} />
  </>),
  lock: (p) => (<>
    <path d="M15.5 22v-6a8.5 8.5 0 0 1 17 0v6" fill="none" strokeWidth="5" strokeLinecap="round" {...p.stroke} />
    <rect x="9" y="20" width="30" height="23" rx="6" {...p.fill} />
  </>),
  ban: (p) => (<>
    <circle cx="24" cy="24" r="16" fill="none" strokeWidth="6" {...p.stroke} />
    <path d="M13 35 35 13" strokeWidth="6" strokeLinecap="round" {...p.stroke} />
  </>),
}

export default function Quick3dIcon({ name, slash = false }) {
  const id = useId().replace(/:/g, '')
  const shape = SHAPES[name] || SHAPES.mic
  const depth = { fill: { fill: '#5b3a0e' }, stroke: { stroke: '#5b3a0e' }, edge: { stroke: '#5b3a0e' } }
  const gold = { fill: { fill: `url(#g${id})` }, stroke: { stroke: `url(#g${id})` }, edge: { stroke: '#fff2c2' } }
  const shine = { fill: { fill: `url(#s${id})` }, stroke: { stroke: `url(#s${id})` }, edge: { stroke: 'none' } }
  return (
    <svg className="q3d-svg" viewBox="0 0 48 52" width="34" height="37" aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#fff6d2" />
          <stop offset=".35" stopColor="#f4c95d" />
          <stop offset=".7" stopColor="#d29a2c" />
          <stop offset="1" stopColor="#8a5a14" />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".85" />
          <stop offset=".45" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`r${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff8a8a" />
          <stop offset="1" stopColor="#b3121f" />
        </linearGradient>
      </defs>
      {/* طبقات العمق: نفس الشكل نازل لتحت بلون غامق */}
      <g transform="translate(0 5)" opacity=".55">{shape(depth)}</g>
      <g transform="translate(0 3.5)">{shape(depth)}</g>
      <g transform="translate(0 2)">{shape(depth)}</g>
      <g>{shape(gold)}</g>
      <g opacity=".7">{shape(shine)}</g>
      {name === 'lock' && <path d="M24 27.5a3.2 3.2 0 0 1 1.6 6l1 4.5h-5.2l1-4.5a3.2 3.2 0 0 1 1.6-6z" fill="#4a2c08" />}
      {slash && <>
        <path d="M8 44 40 8" stroke="#4a0a10" strokeWidth="6" strokeLinecap="round" transform="translate(0 3)" />
        <path d="M8 44 40 8" stroke={`url(#r${id})`} strokeWidth="5.5" strokeLinecap="round" />
        <path d="M9.5 41.5 38 9.5" stroke="#fff" strokeOpacity=".45" strokeWidth="1.4" strokeLinecap="round" />
      </>}
    </svg>
  )
}
