import { useEffect, useId, useRef, useState } from 'react'
import { isLegend, legendOf, useLegends, motionTier, takeSlot, freeSlot } from '../legends.js'
import RoyalFX from './RoyalFX.jsx'
import { MemberFrame } from './MemberArt.jsx'
import { isMemberArt } from '../vipArt.js'
// 🖼 إطارات الصور الفرعونية (بتتشترى بالكوينز من المتجر وبتظهر حوالين صورة العضو في كل حتة)
// كل إطار صورة شفافة (public/frames/*.webp) فيها فتحة مدوّرة في النص، والصورة بتظهر من تحتها
// والزخرفة اللي فوق (أنوبيس، الصقر، الكوبرا...) بتطلع فوق الصورة شوية زي التصميم
const BASE = import.meta.env.BASE_URL
export const FRAMES = [
  { id: 'boat', name: 'المركب المقدس', price: 6500 },
  { id: 'bastet', name: 'باستت المقدسة', price: 8000 },
  { id: 'maat', name: 'ميزان ماعت', price: 8500 },
  { id: 'obelisk', name: 'المسلة العظمى', price: 9000 },
  { id: 'cobra', name: 'الكوبرا الملكية', price: 9500 },
  { id: 'throne', name: 'العرش الملكي', price: 10000 },
  { id: 'isis', name: 'أجنحة إيزيس', price: 11000 },
  { id: 'sphinx', name: 'حارس الأهرام', price: 12000 },
  { id: 'anubis', name: 'تميمة أنوبيس', price: 13500 },
  { id: 'horus', name: 'حورس الصقر', price: 14000 },
  { id: 'mask', name: 'قناع الفرعون', price: 15000 },
  { id: 'karnak', name: 'بوابة الكرنك', price: 16000 },
].map((f) => ({ ...f, img: `${BASE}frames/${f.id}.webp?v=3` })).concat([
  // ✨ الإطارات المتحركة (مستوحاة من فيديوهات البروفايل الفرعوني)
  { id: 'a-orbit', name: 'مدار الطاقة', price: 20000, anim: true },
  { id: 'a-hiero', name: 'حلقة الهيروغليف', price: 22000, anim: true },
  { id: 'a-crystal', name: 'كرة الكريستال', price: 25000, anim: true },
  { id: 'a-sun', name: 'بوابة رع', price: 30000, anim: true },
])
export const FRAME_DAYS = 30
export const frameInfo = (id) => FRAMES.find((f) => f.id === id) || (isLegend(id) && legendOf(id)) || null

// الإطار بياخد نفس مساحة الصورة تقريبًا: الصورة بتصغر جوه (INNER من المقاس)، والإطار حواليها
// الفتحة في صورة الإطار: نص قطرها = ١٩٠÷٦٨٠ من عرض الصورة، ومركزها عند ٣٧٠÷٦٨٠ من فوق
const HOLE = 190 / 680
export const INNER = 0.72
// الأساطير أكبر وفيها زخرفة طالعة برّه، فالصورة جواها أصغر شوية
export const LEGEND_INNER = 0.6
export const innerSize = (size, id) => Math.round(size * (isLegend(id) || isMemberArt(id) ? LEGEND_INNER : INNER))
const GLYPHS = '☥✦'.repeat(15)
// ✨ إطار متحرك: طبقات بتلف وتلمع حوالين الصورة (من غير صور، كله CSS)
function AnimFrame({ id, size, children }) {
  const uid = useId().replace(/:/g, '')
  return (
    <span className={`framed afr ${id}`} style={{ width: size, height: size, '--s': `${size}px` }}>
      <i className="afr-back" aria-hidden="true" />
      {children}
      <i className="afr-ring" aria-hidden="true" />
      {id === 'a-orbit' && <><i className="afr-orb o1" aria-hidden="true" /><i className="afr-orb o2" aria-hidden="true" /></>}
      {id === 'a-hiero' && (
        <svg className="afr-glyphs" viewBox="0 0 100 100" aria-hidden="true">
          <defs><path id={`gp${uid}`} d="M50,50 m-42,0 a42,42 0 1,1 84,0 a42,42 0 1,1 -84,0" /></defs>
          <text dy="3.5" direction="ltr" style={{ direction: 'ltr', unicodeBidi: 'bidi-override' }}><textPath href={`#gp${uid}`} textLength="262" lengthAdjust="spacing">{GLYPHS}</textPath></text>
        </svg>
      )}
      {id === 'a-crystal' && <><i className="afr-shine" aria-hidden="true" /><i className="afr-spark k1" /><i className="afr-spark k2" /><i className="afr-spark k3" /></>}
      {id === 'a-sun' && <><i className="afr-rays" aria-hidden="true" /><svg className="afr-wings" viewBox="0 0 120 40" aria-hidden="true">
        <defs><linearGradient id={`wg${size}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF1B8" /><stop offset=".5" stopColor="#E9B23A" /><stop offset="1" stopColor="#8A5A12" /></linearGradient></defs>
        <path d="M60 22 C46 8 24 4 2 10 C16 12 22 16 26 20 C16 20 10 24 6 28 C22 26 40 28 52 30Z" fill={`url(#wg${size})`} stroke="#6B4300" strokeWidth=".8" />
        <path d="M60 22 C74 8 96 4 118 10 C104 12 98 16 94 20 C104 20 110 24 114 28 C98 26 80 28 68 30Z" fill={`url(#wg${size})`} stroke="#6B4300" strokeWidth=".8" />
        <circle cx="60" cy="20" r="9" fill="#D7261E" stroke={`url(#wg${size})`} strokeWidth="3" />
      </svg></>}
    </span>
  )
}

// 👑 إطار أسطوري: WebP متحرك شفاف — بيتحرك بس وهو ظاهر على الشاشة، وفي حدود عدد معيّن، وحسب قدرة الجهاز
function LegendFrame({ id, size, aperture, children }) {
  useLegends()
  const f = legendOf(id)
  const ref = useRef(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    // إطارات Royal FX خفيفة (CSS)، فبتتحرك في الأجهزة المتوسطة كمان بس من غير هالة وتراب
    if (!f || motionTier === 'off' || (motionTier === 'low' && size > 96 && f.engine !== 'royal')) return
    const el = ref.current
    let has = false
    const io = new IntersectionObserver(([en]) => {
      if (en.isIntersecting && !has && takeSlot()) { has = true; setOn(true) }
      else if (!en.isIntersecting && has) { has = false; freeSlot(); setOn(false) }
    }, { rootMargin: '40px' })
    io.observe(el)
    return () => { io.disconnect(); if (has) freeSlot() }
  }, [f, size])
  if (!f) return children
  const W = Math.round((aperture ?? size * LEGEND_INNER) / (2 * f.hole))
  const k = W > 160 ? 'lg' : 'sm'
  return (
    <span ref={ref} className="framed lgf" style={{ width: size, height: size }}>
      {children}
      <img className="frame-img lgf-img" src={on ? f.anim[k] : f.still[k]} alt="" aria-hidden="true" decoding="async"
        style={{ width: W, height: W, left: size / 2 - W / 2, top: size / 2 - W * (f.cy || 0.5) }} />
      {f.engine === 'royal' && (
        <span className="rfx-box" style={{ width: W, height: W, left: size / 2 - W / 2, top: size / 2 - W / 2 }}>
          <RoyalFX f={f} W={W} on={on} lite={motionTier === 'low'} />
        </span>
      )}
    </span>
  )
}

export function Framed({ id, size, aperture, children }) {
  // 🎁 إطار عضو من استوديو القطع (هدية)
  if (isMemberArt(id)) return <MemberFrame id={id} size={size} photo={aperture ?? innerSize(size, id)}>{children}</MemberFrame>
  if (isLegend(id)) return <LegendFrame id={id} size={size} aperture={aperture}>{children}</LegendFrame>
  const f = frameInfo(id)
  if (!f) return children
  if (f.anim) return <AnimFrame id={id} size={size}>{children}</AnimFrame>
  const s = aperture ?? innerSize(size)
  const W = s / (2 * HOLE)
  return (
    <span className="framed" style={{ width: size, height: size }}>
      {children}
      <img className="frame-img" src={f.img} alt="" aria-hidden="true" loading="lazy" decoding="async"
        style={{ width: W, height: W, left: size / 2 - W / 2, top: size / 2 - W * 370 / 680 }} />
    </span>
  )
}
