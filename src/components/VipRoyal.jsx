// 👑 أطقم VIP الملكية: إطارات وشارات متحركة، ودخلة وترقية بفيديو شفاف فوق الغرفة
// المفتاح: ROYAL_VIP. علشان نرجع للأطقم القديمة من غير نشر: localStorage['kemet-vip-legacy'] = '1'
import BubbleSkin from './BubbleSkin.jsx'
import { bubbleSpec, PACK_BUBBLE } from '../assetRegistry.js'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { royalKit, royalArt, royalVer } from '../vipRoyalKits.js'
import { isIOS } from '../browser.js'
import './vip-royal.css'
import AnimArt from './AnimArt.jsx'
import { useVipArt } from '../vipArt.js'
import AlphaVideo, { canAnimate } from './AlphaVideo.jsx'
import { usePrefs, useVipItem, useVipItems, isManaged, pickItem, prefsReady, prefsOf, mediaUrl, itemArt, speedOf, volumeOf, showsIn, DECOR_CATS, itemsOf } from '../vipItems.js'

export { royalOn, royalKit, royalArt } from '../vipRoyalKits.js'
const read = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, v) } catch { /* مش مهم */ } }

const file = (level, name) => `${import.meta.env.BASE_URL}vip/royal/${level}/${name}${royalVer(level)}`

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
export function RoyalFrame({ level, uid, item, square = false, photo = 1, motion = true, className = '' }) {
  const kit = royalKit(level)
  // 👑 مركز إدارة VIP: الإطار من القاعدة (اختيار العضو أو الافتراضي). لو المستوى متدار ومفيش إطار منشور = من غير إطار
  const it0 = useVipItem(level, 'frame', uid), it = item || it0
  // 👑 إطار منشور من الاستوديو القديم للمستوى ده (بيحل مكان الأصلي، دايري ومربع)
  const ovr0 = useVipArt(level, 'frame')
  if (!kit) return null
  const managed = isManaged(level) || !!item
  if (managed && !it) return null
  if (it) {
    const g = it.cfg.geo || kit.round, sc = (it.cfg.size || 100) / 100
    const [ox, oy, ow, oh] = g.o || [0.25, 0.25, 0.5, 0.5]
    const w = (photo / ow) * 100 * sc, h = w * (g.h / g.w)
    const style = { width: `${w}%`, height: `${h}%`, left: `${50 - (ox + ow / 2) * w + (it.cfg.x || 0)}%`, top: `${50 - (oy + oh / 2) * h + (it.cfg.y || 0)}%` }
    return <img className={`royal-frame ${className}`} src={itemArt(it, motion)} style={style} alt="" aria-hidden="true" draggable={false} />
  }
  const ovr = ovr0
  const f = ovr ? { w: ovr.cfg.fw || 1, h: ovr.cfg.fh || 1, o: ovr.cfg.o || [0.25, 0.25, 0.5, 0.5] } : square ? kit.square : kit.round
  const [ox, oy, ow, oh] = f.o
  const w = (photo / ow) * 100
  const h = w * (f.h / f.w)
  const style = { width: `${w}%`, height: `${h}%`, left: `${50 - (ox + ow / 2) * w}%`, top: `${50 - (oy + oh / 2) * h}%` }
  if (ovr) return <AnimArt art={ovr} className={`royal-frame ${className}`} style={style} motion={motion} capped />
  return <img className={`royal-frame ${className}`} src={royalArt(level, square ? 'square_avatar' : 'round_avatar', motion)} style={style} alt="" aria-hidden="true" draggable={false} />
}

// الاسم جوه شريط الطقم
export function RoyalBanner({ level, uid, item, children, motion = true, className = '' }) {
  const kit = royalKit(level)
  const it0 = useVipItem(level, 'banner', uid), it = item || it0
  if (!kit) return children
  if ((isManaged(level) || item) && !it) return children
  const g = it?.cfg?.geo || kit.banner
  const [x, y, w, h] = g.t || kit.banner.t
  return <span className={`royal-banner ${className}`} style={{ aspectRatio: `${g.w || kit.banner.w} / ${g.h || kit.banner.h}` }}>
    <img src={it ? itemArt(it, motion) : royalArt(level, 'name_banner', motion)} alt="" aria-hidden="true" draggable={false} />
    <FitName text={children} style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, '--len': Math.max(6, String(children ?? '').length) }} />
  </span>
}

// الاسم بيصغر لحد ما يدخل كله في مساحة البانر (من غير «...»)، ومايقلش عن 8px
function FitName({ text, style, className }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const b = ref.current
    if (!b) return
    let raf = 0
    const fit = () => {
      const t = b.firstChild
      b.style.fontSize = ''
      if (!t || !b.clientWidth) return
      let fs = parseFloat(getComputedStyle(b).fontSize) || 14
      for (let i = 0; i < 30 && Math.max(t.scrollWidth, b.scrollWidth) > b.clientWidth && fs > 8; i++) { fs -= 0.5; b.style.fontSize = `${fs}px` }
    }
    const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit) }
    fit(); later()
    window.addEventListener('resize', later)
    document.fonts?.ready?.then(later).catch(() => {})
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', later) }
  }, [text])
  return <b ref={ref} className={className} style={style}><bdi>{text}</bdi></b>
}

// موجة المايك: بتظهر بس والعضو بيتكلم فعلاً (حالة الكلام جاية من LiveKit)
export function RoyalMicWave({ level, uid, item }) {
  const ovr = useVipArt(level, 'wave')
  const kit = royalKit(level)
  const it0 = useVipItem(level, 'wave', uid), it = item || it0
  if (!kit) return null
  if (isManaged(level) || item) {
    if (!it || !showsIn(it, 'seat')) return null
    return <img className="royal-mic-wave" src={itemArt(it, !reduced())} style={{ width: `${it.cfg.size || 255}%`, transform: `translate(calc(-50% + ${it.cfg.x || 0}%), calc(-50% + ${it.cfg.y || 0}%))` }} alt="" aria-hidden="true" draggable={false} />
  }
  if (ovr) return <AnimArt art={ovr} className="royal-mic-wave" motion={!reduced()} style={{ width: `${ovr.cfg.scale || 235}%`, transform: `translate(calc(-50% + ${ovr.cfg.dx || 0}%), calc(-50% + ${ovr.cfg.dy || 0}%))` }} />
  return <img className="royal-mic-wave" src={royalArt(level, 'mic_wave', !reduced())} style={kit.wave ? { width: `${kit.wave}%` } : undefined} alt="" aria-hidden="true" draggable={false} />
}

// فقاعة الرسالة: 9-slice (BubbleSkin) — الألماس والزوايا ثابتين والنص بس هو اللي بيكبر ويلف
export function RoyalBubble({ level, uid, item, children }) {
  const kit = royalKit(level)
  // 👑 فقاعة منشورة من اللوحة: صورتها ومكان الكلام فيها
  const ovr = useVipArt(level, 'bubble')
  const it0 = useVipItem(level, 'bubble', uid), it = item || it0
  if (!kit) return <span dir="auto">{children}</span>
  if (isManaged(level) || item) {
    if (!it || !showsIn(it, 'chat')) return <span dir="auto">{children}</span>
    return <BubbleSkin src={itemArt(it, true)} spec={bubbleSpec(it.cfg.bubble || PACK_BUBBLE)} className="royal-msg-kb">{children}</BubbleSkin>
  }
  const spec = ovr ? bubbleSpec({ w: ovr.cfg.fw || 3, h: ovr.cfg.fh || 1, t: ovr.cfg.t }) : bubbleSpec(kit.bubbleSpec || PACK_BUBBLE)
  return <BubbleSkin src={royalArt(level, 'message_bubble')} spec={spec} className="royal-msg-kb">{children}</BubbleSkin>
}

// 👑 زخارف VIP من مركز الإدارة (التاج، المايك الملكي، السماعات، وأي زخرفة جديدة): مكانها ومقاسها من اللوحة لكل مكان
// place: seat | profile | card | chat. speaking: العضو بيتكلم دلوقتي (المايك بيظهر وهو بيتكلم، والسماعات وهو ساكت)
export function VipDecor({ level, uid, place, speaking = false, items }) {
  useVipItems()
  const sel = usePrefs(uid)
  if (!level || (!isManaged(level) && !items)) return null
  const out = []
  for (const cat of DECOR_CATS) {
    const it = items && cat in items ? items[cat] : pickItem(level, cat, sel)
    if (!it || !showsIn(it, place)) continue
    const p = it.cfg.pos?.[place] || {}
    if ((p.show === 'speaking' && !speaking) || (p.show === 'silent' && speaking)) continue
    if (place === 'chat') out.push(<img key={cat} className="vip-decor-chat" data-decor={cat} style={{ height: `${p.size || 1.5}em` }} src={itemArt(it, true)} alt="" aria-hidden="true" draggable={false} />)
    else out.push(<img key={cat} className={`vip-decor vip-decor-${cat}`} data-decor={cat} src={itemArt(it, !reduced())} style={{ left: `${50 + (p.x || 0)}%`, top: `${50 + (p.y || 0)}%`, width: `${p.size || 40}%` }} alt="" aria-hidden="true" draggable={false} />)
  }
  return out.length ? <>{out}</> : null
}

// 🎬 الدخلة: فيديو شفاف ٦ ثواني فوق الغرفة، الاسم بيتكتب برمجياً من ٢٫٥٥ لـ ٥ ثواني، ومن غير ما يقفل أي زرار
const NO_POSTER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

// 🎬 الدخلة الجديدة (حزمة VIP الكاملة): مؤثر شفاف ٥ ثواني + شريط الاسم بيدخل من الجنب + صوت الدخلة
// لو الفيديو الشفاف مش مدعوم أو اتأخر → الدخلة القديمة الخفيفة زي ما هي. والقديمة كلها بترجع بـ localStorage['kemet-entry-classic']='1'
export const ENTRY_V2 = [1, 2, 3, 4, 5, 6, 7, 8]
const entryV2On = (level) => ENTRY_V2.includes(level) && (() => { try { return localStorage.getItem('kemet-entry-classic') !== '1' } catch { return true } })()
function EntryV2({ level, name, kit, onFail, onDone }) {
  const [on, setOn] = useState(false)
  const done = useRef(onDone); done.current = onDone
  const base = `${import.meta.env.BASE_URL}vip/royal/${level}/`, v = royalVer(level)
  useEffect(() => {
    const t = setTimeout(() => done.current?.(), kit.entryMs || 6000)
    let a = null
    if (vipFx.sound()) { try { a = new Audio(base + (new Audio().canPlayType('audio/ogg') ? 'entry_fx.ogg' : 'entry_fx.mp3') + v); a.volume = 0.6; a.play().catch(() => {}) } catch { /* مفيش صوت */ } }
    return () => { clearTimeout(t); try { a?.pause() } catch { /* ignore */ } }
  }, [])
  useEffect(() => { if (on) return; const t = setTimeout(onFail, 1500); return () => clearTimeout(t) }, [on])
  return <div className="royal-entrance royal-entry2" role="status" aria-label={`دخول ${name}`} dir="rtl" style={{ '--royal-accent': kit.accent }}>
    <div className="royal-entry2-col"><div className={`royal-entry2-stage${on ? ' on' : ''}`} style={kit.fxAspect ? { aspectRatio: kit.fxAspect } : undefined}>
      <video src={base + 'entry_fx.webm' + v} poster={NO_POSTER} preload="auto" autoPlay muted playsInline disablePictureInPicture onPlaying={() => setOn(true)} onError={onFail} />
    </div>
    <div className={`royal-entry2-bar${on ? ' on' : ''}`} style={{ backgroundImage: `url("${base}entry_bar.webp${v}")`, ...(kit.entryBar ? { aspectRatio: kit.entryBar.ar, padding: kit.entryBar.pad, '--bar-s': `${(kit.entryMs || 6000) / 1000 - 0.4}s` } : {}) }}>
      <FitName text={name} className="royal-entry2-name on" />
      <small>دخل الغرفة</small>
    </div></div>
  </div>
}

// 🎬 دخلة من مركز إدارة VIP (العربية، العرش، أو أي دخلة الإدارة رفعتها): فيديو شفاف على كل الأجهزة + الاسم + الصوت
// لو الجهاز مش قادر يشغّل الفيديو الشفاف خالص: صورة الدخلة الثابتة + شريط الاسم (احتياطي بس)
function ItemEntry({ it, level, name, onDone }) {
  const kit = royalKit(level) || { accent: '#4FB8FF' }
  const [on, setOn] = useState(false)
  const [still, setStill] = useState(() => reduced() || !canAnimate(it.media))
  const done = useRef(onDone); done.current = onDone
  const c = it.cfg || {}, ms = Math.max(1500, Math.min(15000, c.ms || 3600)), sp = speedOf(it)
  useEffect(() => {
    const t = setTimeout(() => done.current?.(), ms / sp + 200)
    let a = null
    const snd = new Audio().canPlayType('audio/ogg') ? it.media.sound || it.media.sound2 : it.media.sound2 || it.media.sound
    if (snd && vipFx.sound() && c.mute !== true) { try { a = new Audio(mediaUrl(snd)); a.volume = volumeOf(it); a.playbackRate = sp; a.play().catch(() => {}) } catch { /* مفيش صوت */ } }
    return () => { clearTimeout(t); try { a?.pause() } catch { /* ignore */ } }
  }, [])
  // الفيديو ماشتغلش في ثانية ونص → الصورة الثابتة
  useEffect(() => { if (on || still) return; const t = setTimeout(() => setStill(true), 1500); return () => clearTimeout(t) }, [on, still])
  const media = { video: mediaUrl(it.media.video), packed: mediaUrl(it.media.packed), green: mediaUrl(it.media.green) }
  const ar = Array.isArray(c.aspect) ? `${c.aspect[0]} / ${c.aspect[1]}` : '540 / 474'
  const bar = it.media.bar ? mediaUrl(it.media.bar) : ''
  const barAr = Array.isArray(c.bar?.ar) ? `${c.bar.ar[0]} / ${c.bar.ar[1]}` : '480 / 192'
  return <div className="royal-entrance royal-entry2" role="status" aria-label={`دخول ${name}`} dir="rtl" data-entry={it.id} style={{ '--royal-accent': kit.accent }}>
    <div className="royal-entry2-col" style={{ top: c.y ? `calc(${9 + c.y}% + var(--safe-top, 0px))` : undefined }}>
      <div className={`royal-entry2-stage${on || still ? ' on' : ''}`} style={{ aspectRatio: ar, width: `${Math.min(100, Math.max(30, (c.size || 100) * 0.78))}%`, ...fadeMask(c.fade) }}>
        {still ? <img className="royal-entry2-still" src={mediaUrl(it.media.still)} alt="" />
          : <AlphaVideo media={media} chroma={c.chroma} speed={sp} onPlaying={() => setOn(true)} onError={() => setStill(true)} />}
      </div>
      <div className={`royal-entry2-bar${on || still ? ' on' : ''}`} style={{ backgroundImage: bar ? `url("${bar}")` : undefined, aspectRatio: barAr, padding: c.bar?.pad || '8% 12.5% 0 41.7%', '--bar-s': `${ms / sp / 1000 - 0.4}s` }}>
        <FitName text={name} className="royal-entry2-name on" />
        <small>دخل الغرفة</small>
      </div>
    </div>
  </div>
}

// تنعيم أطراف الفيديو (لو الإضاءة واصلة لحافة الفيديو الأصلي، علشان مايبانش خط مقطوع)
const fadeMask = (f) => {
  const p = Math.min(30, Math.max(0, Number(f) || 0))
  if (!p) return {}
  const m = `linear-gradient(to right, transparent, #000 ${p}%, #000 ${100 - p}%, transparent), linear-gradient(to bottom, transparent, #000 ${p / 2}%, #000 ${100 - p}%, transparent)`
  return { WebkitMaskImage: m, maskImage: m, WebkitMaskComposite: 'source-in', maskComposite: 'intersect' }
}

// uid: علشان نعرض الدخلة اللي العضو مختارها (العربية أو العرش...). item: للتجربة من صفحة VIP أو اللوحة
export function RoyalEntrance({ level, name, uid, item, onDone }) {
  const kit = royalKit(level)
  useVipItems()
  const managed = isManaged(level)
  const [sel, setSel] = useState(() => (uid ? prefsOf(uid) : null))
  const [wait, setWait] = useState(() => !!(managed && uid && !item))
  useEffect(() => { if (!wait) return; let live = true; prefsReady(uid).then((s) => { if (live) { setSel(s); setWait(false) } }); return () => { live = false } }, [])
  const [v2, setV2] = useState(() => !!kit && alphaVideoOk() && !reduced() && entryV2On(level))
  if (managed || item) {
    if (wait) return null
    const it = item || pickItem(level, 'entrance', sel)
    if (!it) return <UpgradeSkip onDone={onDone} />
    return <ItemEntry it={it} level={level} name={name} onDone={onDone} />
  }
  if (v2) return <EntryV2 level={level} name={name} kit={kit} onDone={onDone} onFail={() => setV2(false)} />
  return <RoyalEntranceClassic level={level} name={name} onDone={onDone} />
}

function RoyalEntranceClassic({ level, name, onDone }) {
  const kit = royalKit(level)
  // لو الفيديو ماشتغلش في ثانية ونص (نت بطيء أو الموبايل مش قادر) بنقلب على الأنيميشن الخفيف بدل ما الشاشة تعلق
  const [video, setVideo] = useState(() => alphaVideoOk() && !reduced())
  const [playing, setPlaying] = useState(false)
  const [t, setT] = useState(0)
  const audio = useRef(null)
  const end = useRef(0)
  const done = useRef(onDone)
  done.current = onDone
  const finish = (ms) => { clearTimeout(end.current); end.current = setTimeout(() => done.current?.(), ms) }
  useEffect(() => {
    if (!kit) { onDone?.(); return }
    finish(6500)
    if (vipFx.sound()) {
      try { const a = new Audio(file(level, 'entrance.ogg')); a.volume = 0.6; audio.current = a; a.play().catch(() => {}) } catch { /* مفيش صوت */ }
    }
    return () => { clearTimeout(end.current); try { audio.current?.pause() } catch { /* ignore */ } audio.current = null }
  }, [])
  useEffect(() => {
    if (!video || playing) return
    const slow = setTimeout(() => { setVideo(false); finish(6200) }, 1500)
    return () => clearTimeout(slow)
  }, [video, playing])
  if (!kit) return null
  const e = kit.entrance
  const showName = video ? playing && t >= e.start && t < e.end : true
  const [x, y, w, h] = e.rect
  return <div className={`royal-entrance${video ? '' : ' royal-entrance-lite'}`} role="status" aria-label={`دخول ${name}`} dir="rtl" style={{ '--royal-accent': kit.accent }}>
    {video ? <div className={`royal-entrance-stage${playing ? ' on' : ''}`}>
      <video src={file(level, 'entrance.webm')} poster={NO_POSTER} preload="auto" autoPlay muted playsInline disablePictureInPicture
        onPlaying={() => setPlaying(true)} onTimeUpdate={(ev) => setT(ev.currentTarget.currentTime)}
        onEnded={() => done.current?.()} onError={() => { setVideo(false); finish(6200) }} />
      <FitName text={name} className={`royal-entrance-name${showName ? ' on' : ''}`} style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }} />
    </div> : <div className="royal-entrance-fallback">
      <span className="royal-entrance-ring" />
      <img className="royal-entrance-emblem" src={royalArt(level, 'entrance')} alt="" />
      <RoyalBanner level={level} motion={false} className="royal-entrance-banner">{name}</RoyalBanner>
    </div>}
  </div>
}

// ✨ الترقية: مرة واحدة لما السيرفر يأكد الاشتراك أو المستوى الأعلى
export function RoyalUpgrade({ level, uid, item, onDone }) {
  const kit = royalKit(level)
  useVipItems()
  const it0 = item || (isManaged(level) ? pickItem(level, 'upgrade', uid ? prefsOf(uid) : null) : null)
  if (isManaged(level) || item) return it0 ? <ItemUpgrade it={it0} kit={kit} level={level} onDone={onDone} /> : <UpgradeSkip onDone={onDone} />
  return <RoyalUpgradeClassic level={level} onDone={onDone} />
}
function UpgradeSkip({ onDone }) { useEffect(() => { onDone?.() }, []); return null }
function ItemUpgrade({ it, kit, level, onDone }) {
  const c = it.cfg || {}, sp = speedOf(it), ms = Math.max(1500, Math.min(15000, c.ms || 3600))
  const [still, setStill] = useState(() => reduced() || !canAnimate(it.media))
  const [on, setOn] = useState(false)
  const done = useRef(onDone); done.current = onDone
  useEffect(() => {
    const t = setTimeout(() => done.current?.(), ms / sp + 2600)
    let a = null
    const snd = new Audio().canPlayType('audio/ogg') ? it.media.sound || it.media.sound2 : it.media.sound2 || it.media.sound
    if (snd && vipFx.sound() && c.mute !== true) { try { a = new Audio(mediaUrl(snd)); a.volume = volumeOf(it); a.play().catch(() => {}) } catch { /* مفيش صوت */ } }
    return () => { clearTimeout(t); try { a?.pause() } catch { /* ignore */ } }
  }, [])
  useEffect(() => { if (on || still) return; const t = setTimeout(() => setStill(true), 1500); return () => clearTimeout(t) }, [on, still])
  const media = { video: mediaUrl(it.media.video), packed: mediaUrl(it.media.packed), green: mediaUrl(it.media.green) }
  const ar = Array.isArray(c.aspect) ? `${c.aspect[0]} / ${c.aspect[1]}` : '432 / 696'
  return <div className="royal-entrance royal-upgrade royal-upgrade2" role="status" aria-label={`مبروك! وصلت VIP ${level}`} dir="rtl" data-upgrade={it.id} style={{ '--royal-accent': kit?.accent || '#4FB8FF' }}>
    <div className={`royal-entrance-stage royal-upgrade2-stage${on || still ? ' on' : ''}`} style={{ aspectRatio: ar, width: `min(${(c.size || 100) * 0.9}vw, ${(c.size || 100) * 4.3}px)` }}>
      {still ? <img className="royal-entry2-still" src={mediaUrl(it.media.still)} alt="" />
        : <AlphaVideo media={media} chroma={c.chroma} speed={sp} onPlaying={() => setOn(true)} onError={() => setStill(true)} />}
    </div>
    <p className="royal-upgrade-text">مبروك! بقيت VIP{level}{kit ? ` — ${kit.name}` : ''}</p>
  </div>
}

// ✨ الترقية القديمة (للمستويات اللي لسه مش في مركز الإدارة)
function RoyalUpgradeClassic({ level, onDone }) {
  const kit = royalKit(level)
  const video = alphaVideoOk() && !reduced()
  useEffect(() => {
    const t = setTimeout(() => onDone?.(), 6500)
    // 🔊 صوت الترقية (للمستويات اللي ليها صوت، زي النسر الياقوتي)، مرة واحدة ولو العضو مش قافل الصوت
    let a = null
    if (kit?.upgradeSound && vipFx.sound()) { try { a = new Audio(file(level, new Audio().canPlayType('audio/ogg') ? 'upgrade.ogg' : 'upgrade.mp3')); a.volume = 0.6; a.play().catch(() => {}) } catch { /* مفيش صوت */ } }
    return () => { clearTimeout(t); try { a?.pause() } catch { /* ignore */ } }
  }, [])
  if (!kit) return null
  return <div className={`royal-entrance royal-upgrade${video ? '' : ' royal-entrance-lite'}`} role="status" aria-label={`مبروك! وصلت VIP ${level} ${kit.name}`} dir="rtl" style={{ '--royal-accent': kit.accent }}>
    {video ? <div className="royal-entrance-stage"><video src={file(level, 'upgrade.webm')} poster={NO_POSTER} preload="auto" autoPlay muted playsInline disablePictureInPicture onPlaying={(ev) => ev.currentTarget.parentElement?.classList.add('on')} onEnded={() => onDone?.()} onError={() => onDone?.()} /></div>
      : <div className="royal-entrance-fallback"><span className="royal-entrance-ring" /><img className="royal-entrance-emblem" src={royalArt(level, 'upgrade')} alt="" /></div>}
    <p className="royal-upgrade-text">مبروك! بقيت VIP{level} — {kit.name}</p>
  </div>
}
