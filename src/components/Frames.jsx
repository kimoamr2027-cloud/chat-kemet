import { useEffect, useId, useRef, useState } from 'react'
import { isLegend, legendOf, useLegends, motionTier, takeSlot, freeSlot } from '../legends.js'
import RoyalFX from './RoyalFX.jsx'
import AnimArt from './AnimArt.jsx'
import { isMemberArt, useMemberArt } from '../vipArt.js'
import { royalArt } from '../vipRoyalKits.js'
import { FRAMES, resolveFrameMeta, layoutFrame, CSS_OPENING } from './frameMeta.js'

const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }
// 🖼 إطارات الصور (بتتشترى من المتجر أو بتتهدى وبتظهر حوالين صورة العضو في كل حتة)
// بيانات كل إطار (فتحة الصورة ومركزها وحدود الرسمة) في frameMeta.js، والحساب واحد لكل الأنواع:
// صورة الإطار بتتحط بحيث فتحتها تيجي على الصورة بالظبط — مقاس الصورة هو الأساس، مش دقة ملف الإطار
export { FRAMES }
export const FRAME_DAYS = 30
export const frameInfo = (id) => FRAMES.find((f) => f.id === id) || (isLegend(id) && legendOf(id)) || null

// في الأماكن الصغيرة (القوايم والشات) الإطار بياخد نفس مساحة الصورة تقريبًا، والصورة بتصغر جوه (INNER من المقاس)
// في مقاعد المايك الصورة ثابتة والإطار برّه (UniversalAvatarFrame)
export const INNER = CSS_OPENING
// الأساطير أكبر وفيها زخرفة طالعة برّه، فالصورة جواها أصغر شوية
export const LEGEND_INNER = 0.6
export const innerSize = (size, id) => Math.round(size * (isLegend(id) || isMemberArt(id) ? LEGEND_INNER : INNER))
const GLYPHS = '☥✦'.repeat(15)
// ✨ إطار متحرك: طبقات بتلف وتلمع حوالين الصورة (من غير صور، كله CSS)
function AnimFrame({ id, size, children }) {
  return (
    <span className={`framed afr ${id}`} style={{ width: size, height: size, '--s': `${size}px` }}>
      <i className="afr-back" aria-hidden="true" />
      {children}
      <Rings id={id} />
    </span>
  )
}
function Rings({ id }) {
  const uid = useId().replace(/:/g, '')
  return <>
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
        <defs><linearGradient id={`wg${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF1B8" /><stop offset=".5" stopColor="#E9B23A" /><stop offset="1" stopColor="#8A5A12" /></linearGradient></defs>
        <path d="M60 22 C46 8 24 4 2 10 C16 12 22 16 26 20 C16 20 10 24 6 28 C22 26 40 28 52 30Z" fill={`url(#wg${uid})`} stroke="#6B4300" strokeWidth=".8" />
        <path d="M60 22 C74 8 96 4 118 10 C104 12 98 16 94 20 C104 20 110 24 114 28 C98 26 80 28 68 30Z" fill={`url(#wg${uid})`} stroke="#6B4300" strokeWidth=".8" />
        <circle cx="60" cy="20" r="9" fill="#D7261E" stroke={`url(#wg${uid})`} strokeWidth="3" />
      </svg></>}
  </>
}

// 👑 رسمة الإطار الأسطوري (WebP متحرك شفاف) — بيتحرك بس وهو ظاهر، وفي حدود عدد معيّن، وحسب قدرة الجهاز
function LegendArt({ f, box }) {
  const ref = useRef(null)
  const [on, setOn] = useState(false)
  const W = box.width
  useEffect(() => {
    // إطارات Royal FX خفيفة (CSS)، فبتتحرك في الأجهزة المتوسطة كمان بس من غير هالة وتراب
    if (!f || motionTier === 'off' || (motionTier === 'low' && W > 160 && f.engine !== 'royal')) return
    const el = ref.current
    let has = false
    const io = new IntersectionObserver(([en]) => {
      if (en.isIntersecting && !has && takeSlot()) { has = true; setOn(true) }
      else if (!en.isIntersecting && has) { has = false; freeSlot(); setOn(false) }
    }, { rootMargin: '40px' })
    io.observe(el)
    return () => { io.disconnect(); if (has) freeSlot() }
  }, [f, W > 160])
  const k = W > 160 ? 'lg' : 'sm'
  return <>
    <img ref={ref} className="frame-img lgf-img" src={on ? f.anim[k] : f.still[k]} alt="" aria-hidden="true" decoding="async" style={box} />
    {f.engine === 'royal' && (
      <span className="rfx-box" style={box}>
        <RoyalFX f={f} W={W} on={on} lite={motionTier === 'low'} />
      </span>
    )}
  </>
}

// 🧩 طبقة الإطار لوحدها (أي نوع) في الصندوق المحسوب — مابتلمسش الصورة
// part: 'over' (الإطار فوق الصورة) أو 'under' (توهج ورا الصورة — الإطارات المتحركة CSS بس)
export function FrameLayer({ meta, lay, part = 'over', motion = true }) {
  const box = { position: 'absolute', width: lay.W, height: lay.H, left: lay.left, top: lay.top, maxWidth: 'none' }
  if (meta.kind === 'css') {
    const id = meta.id
    if (part === 'under') return <span className={`afr afr-u ${id}`} style={{ ...box, '--s': `${lay.W}px` }} aria-hidden="true"><i className="afr-back" /></span>
    return <CssRings id={id} box={box} size={lay.W} />
  }
  if (part === 'under') return null
  if (meta.kind === 'legend') return <LegendArt f={meta.legend} box={box} />
  if (meta.kind === 'member') return <AnimArt art={meta.art} className="frame-img caf-img" style={box} motion={motion && !reduced()} capped />
  if (meta.kind === 'royal') return <img className="frame-img royal-frame" src={motion ? meta.src : meta.boundsSrc || royalArt(meta.level, 'round_avatar', false)} style={box} alt="" aria-hidden="true" draggable={false} />
  return <img className="frame-img" src={meta.src} alt="" aria-hidden="true" loading="lazy" decoding="async" style={box} />
}

// حلقات الإطارات المتحركة CSS (نفس رسمة AnimFrame) من غير الصورة
function CssRings({ id, box, size }) {
  return <span className={`afr afr-o ${id}`} style={{ ...box, '--s': `${size}px` }} aria-hidden="true"><Rings id={id} /></span>
}

// إطار حوالين صورة (القوايم، البروفايل، المتجر، الشات): الصندوق بمقاس size والصورة جواه بقطر aperture
export function Framed({ id, size, aperture, children }) {
  useLegends()
  const memberArt = useMemberArt(isMemberArt(id) ? id : '')
  const meta = resolveFrameMeta(id, { legend: isLegend(id) ? legendOf(id) : null, memberArt })
  if (!meta) return children
  // الإطارات المتحركة CSS: الصندوق نفسه هو الإطار (زي الأول)
  if (meta.kind === 'css') return <AnimFrame id={id} size={size}>{children}</AnimFrame>
  const D = aperture ?? innerSize(size, id)
  const lay = layoutFrame(meta, D)
  const at = { ...lay, left: lay.left + size / 2 - D / 2, top: lay.top + size / 2 - D / 2 }
  return (
    <span className={`framed ${meta.kind === 'legend' ? 'lgf' : meta.kind === 'member' ? 'caf' : ''}`} style={{ width: size, height: size }}>
      {children}
      <FrameLayer meta={meta} lay={at} />
    </span>
  )
}
