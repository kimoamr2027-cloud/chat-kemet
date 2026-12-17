// 👑 أطقم VIP الملكية: إطارات وشارات متحركة، ودخلة وترقية بفيديو شفاف فوق الغرفة
// المفتاح: ROYAL_VIP. علشان نرجع للأطقم القديمة من غير نشر: localStorage['kemet-vip-legacy'] = '1'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { royalKit, royalArt } from '../vipRoyalKits.js'
import { isIOS } from '../browser.js'
import './vip-royal.css'

export { royalOn, royalKit, royalArt } from '../vipRoyalKits.js'
const read = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, v) } catch { /* مش مهم */ } }

const file = (level, name) => `${import.meta.env.BASE_URL}vip/royal/${level}/${name}`

// إعدادات العضو: صوت الدخلات وإظهارها
export const vipFx = {
  sound: () => read('kemet-vip-sound') !== '0',
  show: () => read('kemet-vip-entrance') !== '0',
  setSound: (on) => write('kemet-vip-sound', on ? '1' : '0'),
  setShow: (on) => write('kemet-vip-entrance', on ? '1' : '0'),
}

const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }
// الفيديو الشفاف (VP9 alpha): كروم وأندرويد آه، سفاري/آيفون لأ (بيطلع خلفية سودا) فبنستخدم البديل
export function alphaVideoOk() {
  if (typeof document === 'undefined' || isIOS()) return false
  const ua = navigator.userAgent || ''
  if (/Safari/i.test(ua) && !/Chrome|Chromium|CriOS|Android|Edg/i.test(ua)) return false
  try { return !!document.createElement('video').canPlayType('video/webm; codecs="vp09.00.10.08"') } catch { return false }
}

// إطار فوق صورة: الصورة متوسطة في الأب وبتاخد نسبة `photo` من عرضه، والإطار بيتظبط على فتحته (من غير قص الأجنحة أو التاج)
export function RoyalFrame({ level, square = false, photo = 1, motion = true, className = '' }) {
  const kit = royalKit(level)
  if (!kit) return null
  const f = square ? kit.square : kit.round
  const [ox, oy, ow, oh] = f.o
  const w = (photo / ow) * 100
  const h = w * (f.h / f.w)
  const style = { width: `${w}%`, height: `${h}%`, left: `${50 - (ox + ow / 2) * w}%`, top: `${50 - (oy + oh / 2) * h}%` }
  return <img className={`royal-frame ${className}`} src={royalArt(level, square ? 'square_avatar' : 'round_avatar', motion)} style={style} alt="" aria-hidden="true" draggable={false} />
}

// الاسم جوه شريط الطقم
export function RoyalBanner({ level, children, motion = true, className = '' }) {
  const kit = royalKit(level)
  if (!kit) return children
  const [x, y, w, h] = kit.banner.t
  return <span className={`royal-banner ${className}`} style={{ aspectRatio: `${kit.banner.w} / ${kit.banner.h}` }}>
    <img src={royalArt(level, 'name_banner', motion)} alt="" aria-hidden="true" draggable={false} />
    <b style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, '--len': Math.max(6, String(children ?? '').length) }}><bdi>{children}</bdi></b>
  </span>
}

// موجة المايك: بتظهر بس والعضو بيتكلم فعلاً (حالة الكلام جاية من LiveKit)
export function RoyalMicWave({ level }) {
  if (!royalKit(level)) return null
  return <img className="royal-mic-wave" src={royalArt(level, 'mic_wave', !reduced())} alt="" aria-hidden="true" draggable={false} />
}

// فقاعة الرسالة: صورة واحدة متصلة زي التصميم. الحيوان (الطرف الشمال) والسهم (الطرف اليمين) بيكبروا مع طول الفقاعة
// بنفس النسبة، والجزء اللي في النص بس هو اللي بيتمد مع الكلام
export function RoyalBubble({ level, children }) {
  const kit = royalKit(level)
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // الطول بيحدد عرض الأطراف والمسافة فوق وتحت الكلام (٣٠٪ زي التصميم)، فبنكرر لحد ما يثبت
    for (let i = 0, h = 0; i < 8; i++) {
      const now = el.offsetHeight
      if (Math.abs(now - h) < 1) break
      h = now; el.style.setProperty('--bh', `${h}px`)
    }
  }, [children])
  if (!kit) return <span dir="auto">{children}</span>
  const r = kit.bubble.w / kit.bubble.h
  const [x, y, w, h] = kit.bubble.t
  return <span ref={ref} className="royal-msg" dir="rtl" style={{
    borderImageSource: `url(${royalArt(level, 'message_bubble')})`,
    borderImageSlice: `0 ${((1 - x - w) * 100).toFixed(1)}% 0 ${(x * 100).toFixed(1)}% fill`,
    '--bl': (x * r).toFixed(3), '--br': ((1 - x - w) * r).toFixed(3), '--bt': y, '--bb': (1 - y - h).toFixed(3),
  }}><span dir="auto">{children}</span></span>
}

// 🎬 الدخلة: فيديو شفاف ٦ ثواني فوق الغرفة، الاسم بيتكتب برمجياً من ٢٫٥٥ لـ ٥ ثواني، ومن غير ما يقفل أي زرار
export function RoyalEntrance({ level, name, onDone }) {
  const kit = royalKit(level)
  const video = alphaVideoOk() && !reduced()
  const [t, setT] = useState(0)
  const audio = useRef(null)
  useEffect(() => {
    if (!kit) { onDone?.(); return }
    const end = setTimeout(() => onDone?.(), 6500)
    if (vipFx.sound()) {
      try { const a = new Audio(file(level, 'entrance.ogg')); a.volume = 0.6; audio.current = a; a.play().catch(() => {}) } catch { /* مفيش صوت */ }
    }
    return () => { clearTimeout(end); try { audio.current?.pause() } catch { /* ignore */ } audio.current = null }
  }, [])
  if (!kit) return null
  const e = kit.entrance
  const showName = video ? t >= e.start && t < e.end : true
  const [x, y, w, h] = e.rect
  return <div className={`royal-entrance${video ? '' : ' royal-entrance-lite'}`} role="status" aria-label={`دخول ${name}`} dir="rtl" style={{ '--royal-accent': kit.accent }}>
    {video ? <div className="royal-entrance-stage">
      <video src={file(level, 'entrance.webm')} autoPlay muted playsInline onTimeUpdate={(ev) => setT(ev.currentTarget.currentTime)} onEnded={() => onDone?.()} onError={() => onDone?.()} />
      <b className={`royal-entrance-name${showName ? ' on' : ''}`} style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}><bdi>{name}</bdi></b>
    </div> : <div className="royal-entrance-fallback">
      <span className="royal-entrance-ring" />
      <img className="royal-entrance-emblem" src={royalArt(level, 'entrance')} alt="" />
      <RoyalBanner level={level} motion={false} className="royal-entrance-banner">{name}</RoyalBanner>
    </div>}
  </div>
}

// ✨ الترقية: مرة واحدة لما السيرفر يأكد الاشتراك أو المستوى الأعلى
export function RoyalUpgrade({ level, onDone }) {
  const kit = royalKit(level)
  const video = alphaVideoOk() && !reduced()
  useEffect(() => { const t = setTimeout(() => onDone?.(), 6500); return () => clearTimeout(t) }, [])
  if (!kit) return null
  return <div className={`royal-entrance royal-upgrade${video ? '' : ' royal-entrance-lite'}`} role="status" aria-label={`مبروك! وصلت VIP ${level} ${kit.name}`} dir="rtl" style={{ '--royal-accent': kit.accent }}>
    {video ? <div className="royal-entrance-stage"><video src={file(level, 'upgrade.webm')} autoPlay muted playsInline onEnded={() => onDone?.()} onError={() => onDone?.()} /></div>
      : <div className="royal-entrance-fallback"><span className="royal-entrance-ring" /><img className="royal-entrance-emblem" src={royalArt(level, 'upgrade')} alt="" /></div>}
    <p className="royal-upgrade-text">مبروك! بقيت VIP{level} — {kit.name}</p>
  </div>
}
