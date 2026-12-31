// 🎁 قطع الأعضاء من استوديو «قطع VIP» (مستوى «للأعضاء»): إطار حوالين الصورة، موجة وهو بيتكلم، فقاعة للرسايل
// بتتدي هدايا بس (صندوق الترحيب، العجلة، أيام الدخول، المستوى) — ولو القطعة اتشالت من اللوحة العضو بيرجع للشكل العادي
import BubbleSkin from './BubbleSkin.jsx'
import { bubbleSpec } from '../assetRegistry.js'
import AnimArt from './AnimArt.jsx'
import { useMemberArt } from '../vipArt.js'
import './vip-royal.css'

const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }

// الإطار نفسه بقى في نظام الإطارات الموحّد (frameMeta.js + Frames.jsx)

// الموجة: بتظهر بس والعضو بيتكلم
// --wave-k (من UniversalAvatarFrame): من غير إطار بتصغر على الصورة، ومع إطار بتكبر على مقاس الإطار
export function MemberWave({ id }) {
  const art = useMemberArt(id)
  if (!art) return null
  return <AnimArt art={art} className="royal-mic-wave" motion={!reduced()} style={{ width: `calc(${art.cfg.scale || 235}% * var(--wave-k, 1))`, transform: `translate(calc(-50% + ${art.cfg.dx || 0}%), calc(-50% + ${art.cfg.dy || 0}%))` }} />
}

// الفقاعة: 9-slice زي فقاعة VIP (BubbleSkin) — أطرافها ثابتة والنص بس هو اللي بيكبر ويلف
export function MemberBubble({ id, children }) {
  const art = useMemberArt(id)
  if (!art) return children
  const c = art.cfg || {}
  return <BubbleSkin src={art.poster || art.url} spec={bubbleSpec({ w: c.fw || 3, h: c.fh || 1, t: c.t })} className="member-msg">{children}</BubbleSkin>
}
