// 👑 عرض قطعة VIP من اللوحة: صورة عادية، أو sprite (كل الفريمات في صورة واحدة) بتتحرك بـ CSS من غير فيديو
// خفيفة على الموبايل: صورة واحدة بتتحمّل مرة، ومفيش JS في كل فريم
// 🎞 الجودة حسب الجهاز: عالية / متوسطة (lite) / ثابتة، والحركة بتقف لما القطعة تختفي من الشاشة
// والإطارات (capped) ليها حد أقصى بيتحرك في نفس الوقت، والباقي بيبان ثابت
import { useEffect, useMemo, useState } from 'react'
import { motionTier } from '../legends.js'
import { useArtCalm } from '../vipArt.js'
import './anim-art.css'

const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }
const DEVICE = motionTier === 'off' ? 'still' : motionTier === 'low' ? 'mid' : 'high'

// 🎟 أقصى عدد إطارات بتتحرك مع بعض في الشاشة
export const MAX_MOVING = motionTier === 'high' ? 10 : 5
let moving = 0
const waiting = new Set()
const take = () => (moving < MAX_MOVING ? (moving++, true) : false)
const give = () => { moving = Math.max(0, moving - 1); waiting.forEach((f) => f()) }

// el = العنصر الحالي (بيتغيّر لما نقلب من صورة ثابتة لمتحركة، فبنراقب الجديد)
function useVisible(el, on) {
  const [vis, setVis] = useState(true)
  useEffect(() => {
    if (!on || !el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((es) => setVis(es[es.length - 1].isIntersecting), { rootMargin: '40px' })
    io.observe(el)
    return () => io.disconnect()
  }, [on, el])
  return vis
}
function useSlot(want) {
  const [ok, setOk] = useState(false)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!want) return
    if (take()) { setOk(true); return () => { setOk(false); give() } }
    const f = () => setTick((t) => t + 1)
    waiting.add(f)
    return () => waiting.delete(f)
  }, [want, tick])
  return ok
}

// tier: «high» / «mid» / «still» (للمعاينة في اللوحة). من غيره بيتحدد حسب الجهاز
export default function AnimArt({ art, className = '', style, motion = true, capped = false, tier, fx = true }) {
  const c = art?.cfg || {}
  const calm = useArtCalm()
  const [el, ref] = useState(null)
  const isSprite = c.kind === 'sprite'
  const want0 = tier || (!motion || reduced() || calm ? 'still' : DEVICE)
  const animated = !!art && want0 !== 'still' && (isSprite || !!art.poster)
  const vis = useVisible(el, animated)
  const slot = useSlot(animated && vis && capped && !tier)
  const go = animated && vis && (!capped || !!tier || slot)
  const useLite = want0 === 'mid' && art?.lite && c.lite
  const sc = useLite ? c.lite : c
  const src = useLite ? art.lite : art?.url
  const st = useMemo(() => {
    if (!isSprite) return null
    const cols = sc.cols || 1, rows = sc.rows || 1, T = (cols * rows) / (sc.fps || 10)
    const anim = [cols > 1 && `va-x ${T / rows}s steps(${cols}, jump-none) infinite`, rows > 1 && `va-y ${T}s steps(${rows}, jump-none) infinite`].filter(Boolean).join(', ')
    return { backgroundImage: `url("${src}")`, backgroundSize: `${cols * 100}% ${rows * 100}%`, aspectRatio: `${c.fw || 1} / ${c.fh || 1}`, animation: anim || 'none' }
  }, [src, isSprite, sc.cols, sc.rows, sc.fps, c.fw, c.fh]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!art) return null
  const f = fx ? c.fx || {} : {}
  const pulse = f.pulse ? ' va-pulse' : ''
  // 🗣 النبض: بيشتغل بس لما الأب عليه vs-talk (العضو بيتكلم) عن طريق --va-pp
  const PULSE = 'va-pulse .55s ease-in-out infinite alternate var(--va-pp, paused)'
  const imgStyle = f.pulse ? { ...style, animation: PULSE } : style
  const extra = (f.shine || f.parts) && <ArtFx key="fx" art={art} f={f} className={className} style={style} on={go || !!tier} />
  // ثابتة: الصورة المصغّرة (أو أول فريم من الـ sprite لو مفيش صورة مصغّرة)
  if (!go && (art.poster || !isSprite)) {
    return <>{<img ref={ref} className={`${className}${pulse}`} src={art.poster || art.url} style={imgStyle} alt="" aria-hidden="true" draggable={false} />}{extra}</>
  }
  if (!st) return <>{<img ref={ref} className={`${className}${pulse}`} src={art.url} style={imgStyle} alt="" aria-hidden="true" draggable={false} />}{extra}</>
  return <>{<span ref={ref} className={`va-sprite ${className}${pulse}`} style={{ ...st, ...style, ...(go ? null : { animationPlayState: 'paused' }), ...(f.pulse ? { animation: [go && st.animation !== 'none' ? st.animation : '', PULSE].filter(Boolean).join(', ') } : null) }} aria-hidden="true" />}{extra}</>
}

// ✨ تأثيرات بالكود فوق أي إطار: لمعة ماشية على شكل الإطار نفسه، وجزيئات حواليه
const PARTS = { stars: '✦', sparks: '•', hearts: '♥' }
function ArtFx({ art, f, className, style, on }) {
  const mask = art.poster || art.url
  const [ox, oy, ow, oh] = art.cfg.o || [0.25, 0.25, 0.5, 0.5]
  const cx = (ox + ow / 2) * 100, cy = (oy + oh / 2) * 100, rx = (ow / 2) * 112, ry = (oh / 2) * 112
  return <>
    {f.shine && <span className={`${className} va-fx va-shine va-shine-${f.shine} ${on ? '' : 'va-off'}`} style={{ ...style, WebkitMaskImage: `url("${mask}")`, maskImage: `url("${mask}")` }} aria-hidden="true" />}
    {f.parts && <span className={`${className} va-fx va-parts va-parts-${f.parts} ${on ? '' : 'va-off'}`} style={style} aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => {
        const t = (i / 8) * Math.PI * 2
        return <i key={i} style={{ left: `${cx + Math.cos(t) * rx}%`, top: `${cy + Math.sin(t) * ry}%`, animationDelay: `${(i * 0.37) % 2.2}s` }}>{PARTS[f.parts]}</i>
      })}
    </span>}
  </>
}
