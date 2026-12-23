// 🎁 قطع الأعضاء من استوديو «قطع VIP» (مستوى «للأعضاء»): إطار حوالين الصورة، موجة وهو بيتكلم، فقاعة للرسايل
// بتتدي هدايا بس (صندوق الترحيب، العجلة، أيام الدخول، المستوى) — ولو القطعة اتشالت من اللوحة العضو بيرجع للشكل العادي
import { useLayoutEffect, useRef } from 'react'
import AnimArt from './AnimArt.jsx'
import { useMemberArt } from '../vipArt.js'
import './vip-royal.css'

const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }

// الإطار: فتحة الإطار (o) بتتظبط على الصورة اللي جواه (photo = قطر الصورة بالبكسل)
export function MemberFrame({ id, size, photo, children }) {
  const art = useMemberArt(id)
  if (!art) return children
  const c = art.cfg, [ox, oy, ow, oh] = c.o || [0.25, 0.25, 0.5, 0.5]
  const W = photo / ow, H = W * ((c.fh || 1) / (c.fw || 1))
  const style = { position: 'absolute', width: W, height: H, left: size / 2 - (ox + ow / 2) * W, top: size / 2 - (oy + oh / 2) * H, pointerEvents: 'none' }
  return (
    <span className="framed caf" style={{ width: size, height: size }}>
      {children}
      <AnimArt art={art} className="frame-img caf-img" style={{ ...style, maxWidth: 'none' }} motion={!reduced()} capped />
    </span>
  )
}

// الموجة: بتظهر بس والعضو بيتكلم
export function MemberWave({ id }) {
  const art = useMemberArt(id)
  if (!art) return null
  return <AnimArt art={art} className="royal-mic-wave" motion={!reduced()} style={{ width: `${art.cfg.scale || 235}%`, transform: `translate(calc(-50% + ${art.cfg.dx || 0}%), calc(-50% + ${art.cfg.dy || 0}%))` }} />
}

// الفقاعة: نفس طريقة فقاعة VIP (الأطراف ثابتة والنص بيتمد مع الكلام)
// المقاسات بتتحسب من طول الكلام نفسه (مش من طول الفقاعة) علشان الفقاعة ماتكبرش لوحدها وتعصر الكلام حرف حرف
export function MemberBubble({ id, children }) {
  const art = useMemberArt(id)
  const ref = useRef(null)
  const c = art?.cfg || {}, r = Math.min(4, Math.max(0.5, (c.fw || 3) / (c.fh || 1)))
  const [x, y, w, h] = c.t || [0.3, 0.3, 0.57, 0.4]
  useLayoutEffect(() => {
    const el = ref.current, txt = el?.firstChild
    if (!el || !txt) return
    const hf = Math.max(0.4, h), top = Math.max(0, y), bot = Math.max(0, 1 - y - h), side = top + bot || 1
    for (let i = 0, last = -1; i < 4; i++) {
      const t = txt.offsetHeight
      if (Math.abs(t - last) < 1) break
      last = t
      const H = Math.min(Math.max(t / hf, 40), t + 90)
      const extra = H - t
      el.style.paddingTop = `${(extra * top / side).toFixed(1)}px`
      el.style.paddingBottom = `${(extra * bot / side).toFixed(1)}px`
      const sideH = Math.min(H, 70)
      el.style.borderLeftWidth = `${Math.min(56, sideH * x * r).toFixed(1)}px`
      el.style.borderRightWidth = `${Math.min(56, sideH * (1 - x - w) * r).toFixed(1)}px`
    }
  }, [children, art, x, y, w, h, r])
  if (!art) return children
  return <span ref={ref} className="royal-msg member-msg" dir="rtl" style={{
    borderImageSource: `url(${art.poster || art.url})`,
    borderImageSlice: `0 ${((1 - x - w) * 100).toFixed(1)}% 0 ${(x * 100).toFixed(1)}% fill`,
  }}><span dir="auto">{children}</span></span>
}
