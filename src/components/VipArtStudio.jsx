// 👑 قطع VIP (لوحة الأدمن): إطار / موجة مايك / فقاعة رسالة / شارة لكل مستوى من ١ لـ ٦
// ارفع فيديو بخلفية خضرا (أو صورة PNG/WebP/GIF) → اللوحة بتشيل الخلفية وبتحوّله لصورة متحركة خفيفة
// المنشورة بتحل مكان القطعة الأصلية لنفس المستوى، و«رجّع الأصلية» بيخفيها
import BubbleSkin from './BubbleSkin.jsx'
import { bubbleSpec, BUBBLE_TESTS } from '../assetRegistry.js'
import PublicEntryStudio from './PublicEntryStudio.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { Sheet } from './ui.jsx'
import AnimArt from './AnimArt.jsx'
import { buildSvgAnimation } from '../vipSvgAnimation.js'
import { buildSvgaAnimation } from '../vipSvgaAnimation.js'
import { DEF_CFG, detectCrop, detectKey, seek, trimOf } from '../chroma.js'
import { buildApng, buildFrameSet, buildSprite, findOpening, loadVipArt, KEY_BLACK, KEY_NONE, HIGH_MAX, LITE_MAX } from '../vipArt.js'
import { useAuth } from '../auth.jsx'
import { royalArt } from '../vipRoyalKits.js'
import { VIP_LEVELS } from '../vip.js'
import { ar } from '../utils.js'
import './vip-royal.css'
import { cvS, inC } from '../cu.js'

const PIECES = [['frame', '🖼️ الإطارات', 'إطار'], ['wave', '🌊 الموجات', 'موجة مايك'], ['bubble', '💬 الفقاعات', 'فقاعة رسالة'], ['badge', '🏅 الشارات', 'شارة']]
const ORIG = { frame: 'round_avatar', wave: 'mic_wave', bubble: 'message_bubble', badge: 'badge' }
const ST = { published: ['منشورة', '#2ECC71'], hidden: ['مخفية', '#8A8F98'], draft: ['مسودة', '#E9B23A'] }
const KEYS = [['🟩 أخضر', [0, 255, 0]], ['🟦 أزرق', [0, 71, 187]], ['⬛ أسود', KEY_BLACK], ['✨ شفاف (WebM)', KEY_NONE]]
const LOOPS = [['cut', '✂️ زي ما هي'], ['fade', '🔁 دمج ناعم'], ['pingpong', '↔️ رايح جاي']]
const SHINES = [['', 'من غير'], ['gold', '✨ دهب'], ['silver', '🤍 فضة']]
const PARTS = [['', 'من غير'], ['stars', '✦ نجوم'], ['sparks', '🔥 شرار'], ['hearts', '♥ قلوب']]
const TIERS = [['high', 'عالية'], ['mid', 'متوسطة'], ['still', 'ثابتة']]
const sameKey = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const MAX_MB = 30
const ART_ACCEPT = 'video/mp4,video/webm,video/quicktime,image/png,image/webp,image/gif,image/svg+xml,.svg,.svga'
const isSvg = (file) => file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)
const isSvga = (file) => /\.svga$/i.test(file.name)
const acceptsArt = (file) => isSvg(file) || isSvga(file) || /^(video\/(mp4|webm|quicktime)|image\/(png|webp|gif))$/.test(file.type)

// Decode SVG in image mode and upload only the resulting PNG.
function svgToPng(file) {
  const src = URL.createObjectURL(new Blob([file], { type: 'image/svg+xml' }))
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      try {
        const longestSide = Math.max(img.naturalWidth, img.naturalHeight)
        if (!longestSide) throw new Error('SVG has no drawable dimensions')
        const scale = 1024 / longestSide
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        canvas.toBlob((png) => png ? resolve(png) : reject(new Error('PNG encoding failed')), 'image/png')
      } catch (error) {
        reject(error)
      }
    }
    img.onerror = () => reject(new Error('SVG decoding failed'))
    img.src = src
  }).finally(() => URL.revokeObjectURL(src))
}
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'
const fileUrl = (r, f) => (f ? pb.files.getURL({ id: r.id, collectionId: r.collectionId, collectionName: 'vip_art' }, f) : '')
const kb = (b) => (b ? `${ar(Math.round(b.size / 1024))} ك.ب` : '')
const pct = (x) => `${Math.round(x * 100)}%`

function Slider({ label, hint, v, min, max, step, onChange, fmt = (x) => x }) {
  return (
    <label className="vgs-sl">
      <span>{label} <b>{fmt(v)}</b>{hint && <small>{hint}</small>}</span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

// صورة العضو التجريبية جوه الإطار (نفس حسبة RoyalFrame). onDrag = تحريك الإطار بالسحب
function FramePreview({ art, size, photo, tier, onDrag, onZoom }) {
  const [ox, oy, ow, oh] = art.cfg.o || [0.25, 0.25, 0.5, 0.5]
  const w = (1 / ow) * 100, h = w * ((art.cfg.fh || 1) / (art.cfg.fw || 1))
  const style = { position: 'absolute', width: `${w}%`, height: `${h}%`, left: `${50 - (ox + ow / 2) * w}%`, top: `${50 - (oy + oh / 2) * h}%`, maxWidth: 'none' }
  const drag = useRef(null)
  const down = (e) => { if (!onDrag) return; e.currentTarget.setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, o: [ox, oy], W: size / ow, H: (size / ow) * ((art.cfg.fh || 1) / (art.cfg.fw || 1)) } }
  const move = (e) => { const d = drag.current; if (!d) return; onDrag([d.o[0] - (e.clientX - d.x) / d.W, d.o[1] - (e.clientY - d.y) / d.H]) }
  const up = () => { drag.current = null }
  return (
    <span className={`vas-av ${onDrag ? 'vas-drag' : ''}`} style={{ width: size, height: size }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onWheel={onZoom ? (e) => { e.preventDefault(); onZoom(e.deltaY < 0 ? 0.01 : -0.01) } : undefined}>
      {photo ? <img className="vas-photo" src={photo} alt="" draggable={false} /> : <i>👤</i>}
      <AnimArt art={art} style={style} tier={tier} />
    </span>
  )
}

// 🖼 معاينة الإطار في كل الأماكن: الكرسي، والشات، والبروفايل، وقايمة الأعضاء — على خلفية فاتحة وغامقة وبالـ ٣ جودات
function FrameStage({ art, onDrag, onZoom }) {
  const { profile } = useAuth()
  const mine = typeof profile?.avatar === 'string' && /^(https?:|\/)/.test(profile.avatar) ? profile.avatar : ''
  const [photo, setPhoto] = useState('')
  const [dark, setDark] = useState(true)
  const [tier, setTier] = useState('high')
  const [talk, setTalk] = useState(false)
  useEffect(() => () => { if (photo.startsWith('blob:')) URL.revokeObjectURL(photo) }, [photo])
  const pic = photo || mine
  const P = (size, extra) => <FramePreview art={art} size={size} photo={pic} tier={tier} {...extra} />
  return (
    <div className="vas-fs">
      <div className="vgs-row vas-fs-bar">
        {TIERS.map(([k, l]) => <button key={k} type="button" className={`es-chip ${tier === k ? 'on' : ''}`} onClick={() => setTier(k)} disabled={k === 'mid' && !art.lite}>{l}</button>)}
        <button type="button" className="es-chip" onClick={() => setDark((d) => !d)}>{dark ? '🌙 غامق' : '☀️ فاتح'}</button>
        <button type="button" className={`es-chip ${talk ? 'on' : ''}`} onClick={() => setTalk((t) => !t)}>🗣 بيتكلم</button>
        <label className="es-chip vas-pick">📷 صورة تجربة<input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setPhoto(URL.createObjectURL(f)); e.target.value = '' }} /></label>
      </div>
      <div className={`vas-fs-grid ${dark ? 'vas-fs-dark' : 'vas-fs-light'} ${talk ? 'va-talk' : ''}`}>
        <figure className="vas-fs-big">{P(120, { onDrag, onZoom })}<figcaption>البروفايل{onDrag ? ' — اسحب الإطار علشان تظبطه' : ''}</figcaption></figure>
        <figure><span className={`vas-fs-seat ${talk ? 'vs-talk' : ''}`}>{P(64)}</span><b className="vas-fs-nm">أحمد</b><figcaption>كرسي المايك</figcaption></figure>
        <figure className="vas-fs-chat"><span className="vas-fs-line">{P(38)}<span className="vas-fs-msg"><b>أحمد</b><span>منورين يا جماعة 👋</span></span></span><figcaption>الشات</figcaption></figure>
        <figure className="vas-fs-list"><span className="vas-fs-row">{P(44)}<span><b>أحمد</b><small>متصل الآن</small></span></span><figcaption>قايمة الأعضاء</figcaption></figure>
      </div>
    </div>
  )
}

function Preview({ piece, art, level, onDrag, onZoom }) {
  if (!art) return null
  if (piece === 'frame') return <FrameStage art={art} onDrag={onDrag} onZoom={onZoom} />
  if (piece === 'wave') {
    const c = art.cfg
    return <div className="vas-pv"><span className="vas-seat"><AnimArt art={art} className="vas-wave" style={{ width: `${c.scale || 235}%`, transform: `translate(calc(-50% + ${c.dx || 0}%), calc(-50% + ${c.dy || 0}%))` }} /><i>👤</i></span><small>كرسي المايك والعضو بيتكلم</small></div>
  }
  if (piece === 'bubble') {
    const src = art.cfg.kind === 'sprite' ? art.poster : art.url
    const spec = bubbleSpec({ w: art.cfg.fw || 3, h: art.cfg.fh || 1, t: art.cfg.t })
    return <div className="vas-pv vas-pv-col">{BUBBLE_TESTS.map(([k, t]) => (
      <BubbleSkin key={k} src={src} spec={spec}>{t}</BubbleSkin>
    ))}<small>فقاعة الرسالة في الشات</small></div>
  }
  return <div className="vas-pv vas-pv-col"><span className="vas-name"><b>أحمد</b><img src={art.cfg.kind === 'sprite' ? art.poster : art.url} alt="" /></span><span className="vas-name vas-big"><img src={art.cfg.kind === 'sprite' ? art.poster : art.url} alt="" /></span><small>الشارة جنب الاسم وفي البروفايل (المستوى {ar(level)})</small></div>
}

// ⬛ أطراف الفيديو: «alpha» شفافة، «dark» خلفية سودا، null حاجة تانية
async function edgeDark(v) {
  try {
    const t0 = v.currentTime
    await seek(v, (v.duration || 1) * 0.3)
    const cv = document.createElement('canvas'); cv.width = 48; cv.height = 48
    const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(v, 0, 0, 48, 48)
    const px = x.getImageData(0, 0, 48, 48).data
    let sum = 0, al = 0, n = 0
    for (let y = 0; y < 48; y++) for (let i = 0; i < 48; i++) { if (i > 3 && i < 44 && y > 3 && y < 44) continue; const k = (y * 48 + i) * 4; sum += Math.max(px[k], px[k + 1], px[k + 2]); al += px[k + 3]; n++ }
    await seek(v, t0)
    // الأطراف شفافة = WebM فيه شفافية أصلاً
    return al / n < 40 ? 'alpha' : sum / n < 28 ? 'dark' : null
  } catch { return null }
}

// ✅ فحص جودة الإطار
function FrameQc({ qc }) {
  const L = []
  L.push([true, `المقاس ${ar(qc.w)}×${ar(qc.h)}${qc.n > 1 ? ` · ${ar(qc.n)} فريم` : ''}`])
  if (qc.w < 160 || qc.h < 160) L[0][0] = false
  if (qc.hi) L.push([qc.hi <= HIGH_MAX, `${qc.n > 1 ? 'الجودة العالية' : 'الحجم'} ${ar(Math.round(qc.hi / 1024))} ك.ب${qc.hi > HIGH_MAX ? ' — أكبر من ٤٠٠، قلّل المقاس أو الفريمات' : ''}`])
  if (qc.lite) L.push([qc.lite <= LITE_MAX, `المتوسطة ${ar(Math.round(qc.lite / 1024))} ك.ب`])
  if (qc.still) L.push([true, `الثابتة ${ar(Math.round(qc.still / 1024))} ك.ب`])
  if (qc.seam != null && qc.n > 1) L.push(qc.loop !== 'cut' ? [true, 'اللف اتظبط ومش هيقطع'] : qc.seam <= 0.06 ? [true, 'الحركة بتلف من غير ما تقطع'] : [false, 'الحركة ممكن تقطع عند اللف — جرّب «🔁 دمج ناعم»'])
  L.push([qc.o, qc.o ? 'فتحة صورة العضو اتعرفت' : 'مالقيناش الفتحة — ظبطها بالسحب'])
  return <ul className="vas-qc">{L.map(([ok, t]) => <li key={t} className={ok ? 'ok' : 'warn'}>{ok ? '✅' : '⚠️'} {t}</li>)}</ul>
}

function Editor({ piece, level, item, file, onClose, onSaved, showToast }) {
  const [replacement, setReplacement] = useState(null)
  file = replacement || file
  const isNew = !item
  const svga = !!file && isSvga(file)
  const vector = svga || (!!file && isSvg(file))
  const isVideo = !!file && !vector && /^video\//.test(file.type)
  const src = useMemo(() => (file && !vector ? URL.createObjectURL(file) : ''), [file, vector])
  useEffect(() => () => { if (src) URL.revokeObjectURL(src) }, [src])
  const aRef = useRef(null)
  const [key, setKey] = useState({ ...DEF_CFG, edge: 0.1 })
  const [fps, setFps] = useState(10)
  const [size, setSize] = useState(piece === 'badge' ? 160 : piece === 'bubble' ? 360 : 256)
  const [still, setStill] = useState(0)
  // 🎞 الإطار: متحرك أو ثابت، وطريقة اللف، ونسخة ثابتة كمان من نفس الفيديو
  const isFrame = piece === 'frame'
  const [fmode, setFmode] = useState(item?.cfg?.mode === 'still' ? 'still' : 'anim')
  const [loop, setLoop] = useState(item?.cfg?.loop || 'cut')
  const [twin, setTwin] = useState(false)
  const [twinSec, setTwinSec] = useState(0)
  const [twinShop, setTwinShop] = useState({ price: '', days: 30 })
  const [qc, setQc] = useState(null)
  // ⭐ مميز = قطعة أعضاء (مستوى 0) ليها سعر بالكوينز في المتجر
  // القسم: -1 = ⭐ مميز، 0 = 🎁 للأعضاء، ١–٦ = VIP — وتقدر تنقل القطعة من قسم لقسم من هنا
  const [sec, setSec] = useState(item ? (item.level === 0 && item.cfg?.staff ? -2 : item.level === 0 && item.cfg?.shop?.price > 0 ? -1 : item.level) : level)
  const shopMode = sec === -1
  const staffMode = sec === -2 // 🎖 إطار فريق: الأدمن بيدّيه بإيده بس
  const lv = sec < 0 ? 0 : sec
  const moved = !!item && sec !== (item.level === 0 && item.cfg?.staff ? -2 : item.level === 0 && item.cfg?.shop?.price > 0 ? -1 : item.level)
  const [shop, setShop] = useState({ price: item?.cfg?.shop?.price ? cvS(item.cfg.shop.price) : '', days: item?.cfg?.shop?.days || 30 }) // السعر بوحدة العرض (cu.js)
  const [name, setName] = useState(item?.name || '')
  const [out, setOut] = useState(() => (item ? { url: fileUrl(item, item.art), poster: fileUrl(item, item.poster), lite: fileUrl(item, item.lite), cfg: item.cfg } : null))
  const [blobs, setBlobs] = useState(null) // { blob, poster } لما يتجهّز جديد
  const [busy, setBusy] = useState(false)
  const [prog, setProg] = useState(0)
  const [info, setInfo] = useState(isVideo ? 'بيحلّل الفيديو...' : '')
  const setK = (k, v) => setKey((c) => ({ ...c, [k]: v }))
  const setC = (k, v) => setOut((o) => ({ ...o, cfg: { ...o.cfg, [k]: v } }))
  const setRect = (k, i, v) => setOut((o) => { const r = [...(o.cfg[k] || [0.25, 0.25, 0.5, 0.5])]; r[i] = v; return { ...o, cfg: { ...o.cfg, [k]: r } } })
  const urls = useRef([])
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])
  const obj = (b) => { const u = URL.createObjectURL(b); urls.current.push(u); return u }
  // 🎞 الشارة والفقاعة: متحركة (صورة متحركة من الفيديو) أو ثابتة (لقطة واحدة)
  const isPlain = piece === 'badge' || piece === 'bubble'
  const [pmode, setPmode] = useState(isVideo || (item?.cfg?.kind === 'img' && item?.cfg?.n > 1) ? 'anim' : 'still')
  const staticOnly = (isPlain && pmode === 'still') || (isFrame && fmode === 'still')
  const setFx = (k, v) => setOut((o) => ({ ...o, cfg: { ...o.cfg, fx: { ...(o.cfg.fx || {}), [k]: v } } }))
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
  const resizeO = (x) => setOut((o) => { const r = [...(o.cfg.o || [0.25, 0.25, 0.5, 0.5])]; const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2, k = clamp(x, 0.15, 0.95) / r[2]; r[2] *= k; r[3] *= k; r[0] = cx - r[2] / 2; r[1] = cy - r[3] / 2; return { ...o, cfg: { ...o.cfg, o: r } } })
  const dragO = ([x, y]) => setOut((o) => { const r = [...(o.cfg.o || [0.25, 0.25, 0.5, 0.5])]; r[0] = Math.round(clamp(x, -0.2, 0.9) * 10000) / 10000; r[1] = Math.round(clamp(y, -0.2, 0.9) * 10000) / 10000; return { ...o, cfg: { ...o.cfg, o: r } } })
  const zoomO = (d) => resizeO((out?.cfg?.o?.[2] || 0.5) + d)

  useEffect(() => {
    if (!vector) return
    let active = true
    const format = svga ? 'SVGA' : 'SVG'
    const build = svga ? buildSvgaAnimation : buildSvgAnimation
    setOut(null)
    setBlobs(null)
    setInfo(`بيجهّز معاينة ${format}…`)
    build(file, () => active).then(async (result) => {
      if (!active) return
      if (!result && svga) throw new Error('تعذّر تجهيز SVGA')
      if (!result) {
        const png = await svgToPng(file)
        if (active) setReplacement(new File([png], 'art.png', { type: 'image/png' }))
        return
      }
      const { blob, poster, mid, n, fps } = result
      const o = piece === 'frame' ? findOpening(mid) : null
      setFmode('anim')
      setBlobs({ blob, poster })
      setOut({
        url: obj(blob), poster: obj(poster),
        cfg: {
          kind: 'img', n, fps, fw: mid.width, fh: mid.height,
          o: o || [0.25, 0.25, 0.5, 0.5], t: [0.3, 0.3, 0.57, 0.4],
          mode: 'anim', scale: 235, dx: 0, dy: 0, loop: 'cut', fx: {},
        },
      })
      setInfo(`✅ ${format} متحرك جاهز: ${ar(n)} لقطة ومعاها نسخة ثابتة`)
    }).catch((error) => {
      if (active) setInfo(error?.message || `تعذّر تجهيز ${format}`)
    })
    return () => { active = false }
  }, [file, vector, svga, piece]) // eslint-disable-line react-hooks/exhaustive-deps

  // صورة جاهزة (PNG/WebP/GIF): مقاسها، ولو إطار نلاقي الفتحة
  useEffect(() => {
    if (!src || isVideo) return
    const img = new Image()
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight
      cv.getContext('2d').drawImage(img, 0, 0)
      const o = piece === 'frame' ? findOpening(cv) : null
      // GIF/WebP ممكن تكون متحركة: بنعمل لها صورة ثابتة (أول فريم) للموبايلات الضعيفة ولما الإطارات تكتر
      const moving = file.type !== 'image/png'
      const mode = isFrame && moving ? 'anim' : 'still'
      setFmode(mode)
      setBlobs({ blob: file, poster: null })
      if (isFrame && moving) cv.toBlob((pb0) => { if (pb0) { setBlobs({ blob: file, poster: pb0 }); setOut((x) => (x ? { ...x, poster: obj(pb0) } : x)) } }, 'image/webp', 0.9)
      setQc(isFrame ? { w: img.naturalWidth, h: img.naturalHeight, hi: file.size, o: !!o } : null)
      setOut({ url: src, poster: src, cfg: { kind: 'img', fw: img.naturalWidth, fh: img.naturalHeight, o: o || [0.25, 0.25, 0.5, 0.5], t: [0.3, 0.3, 0.57, 0.4], scale: 235, dx: 0, dy: 0, mode, loop: 'cut', fx: {} } })
      setInfo(piece === 'frame' ? (o ? '✅ فتحة الإطار اتعرفت' : '⚠️ مالقيناش فتحة الإطار، ظبطها من تحت') : '✅ الصورة جاهزة')
    }
    img.src = src
  }, [file]) // eslint-disable-line react-hooks/exhaustive-deps

  const onMeta = async () => {
    const v = aRef.current
    setKey((c) => ({ ...c, w: v.videoWidth, h: v.videoHeight, dur: Math.round(v.duration * 10) / 10 }))
    setStill(Math.round(v.duration * 5) / 10)
    const k = await detectKey(v)
    if (!k) {
      // ⬛ خلفية سودا؟ ولا WebM شفاف؟
      const edge = await edgeDark(v)
      if (edge === 'alpha') { setKey((c) => ({ ...c, key: KEY_NONE })); return setInfo('✅ WebM شفاف — من غير شيل خلفية. دوس «جهّز القطعة»') }
      if (edge === 'dark') { setKey((c) => ({ ...c, key: KEY_BLACK })); return setInfo('✅ الخلفية سودا — اتشالت بالنور. دوس «جهّز القطعة»') }
      if (file.type === 'video/webm') { setKey((c) => ({ ...c, key: KEY_NONE })); return setInfo('✅ WebM شفاف — من غير شيل خلفية. دوس «جهّز القطعة»') }
      return setInfo('⚠️ مالقيناش خلفية خضرا/زرقا/سودا واضحة. اختار اللون من الأزرار')
    }
    const cr = await detectCrop(v, k).catch(() => null)
    setKey((c) => ({ ...c, key: k, ...(cr ? { crop: cr } : {}) }))
    setInfo('✅ لون الخلفية اتعرف — دوس «جهّز القطعة»')
  }
  const make = async () => {
    const v = aRef.current
    if (!v?.videoWidth) return
    setBusy(true); setProg(0); setInfo('بيجهّز القطعة...')
    try {
      if (isPlain && !staticOnly) {
        const r = await buildApng(v, key, { fps, size, onProgress: setProg })
        setBlobs({ blob: r.blob, poster: r.poster })
        setOut((o) => ({ url: obj(r.blob), poster: obj(r.poster), cfg: { ...(o?.cfg || {}), t: o?.cfg?.t || [0.3, 0.3, 0.57, 0.4], ...r.cfg } }))
        setInfo(`✅ جاهزة متحركة: ${ar(r.cfg.n)} فريم — الحجم ${kb(r.blob)}${r.blob.size > 900 * 1024 ? ' ⚠️ كبيرة شوية، قلّل الفريمات أو المقاس' : ''}`)
      } else if (isFrame && !staticOnly) {
        // 🎞 ٣ جودات: عالية + متوسطة + ثابتة
        const r = await buildFrameSet(v, key, { fps, size, loop, onProgress: setProg })
        setBlobs({ blob: r.blob, poster: r.poster, lite: r.lite })
        const { lite: _l, ...prev } = out?.cfg || {}
        setOut({ url: obj(r.blob), poster: obj(r.poster), lite: r.lite ? obj(r.lite) : '', cfg: { ...prev, fx: prev.fx || {}, ...r.cfg, mode: 'anim', loop } })
        setQc({ w: r.cfg.fw, h: r.cfg.fh, n: r.cfg.n, hi: r.blob.size, lite: r.lite?.size || 0, still: r.poster?.size || 0, seam: r.seam, loop, o: !!findOpening(r.mid) })
        setInfo(`✅ جاهز: ${ar(r.cfg.n)} فريم — عالية ${kb(r.blob)}${r.lite ? ` · متوسطة ${kb(r.lite)}` : ''} · ثابتة ${kb(r.poster)}`)
      } else {
        const r = await buildSprite(v, key, { fps, size, still: staticOnly ? still : null, onProgress: setProg })
        setBlobs({ blob: r.blob, poster: r.poster })
        setOut((o) => ({ url: obj(r.blob), poster: obj(r.poster), cfg: { ...(o?.cfg || {}), scale: o?.cfg?.scale ?? 235, dx: o?.cfg?.dx ?? 0, dy: o?.cfg?.dy ?? 0, t: o?.cfg?.t || [0.3, 0.3, 0.57, 0.4], ...r.cfg, ...(isFrame ? { mode: 'still', fx: o?.cfg?.fx || {} } : {}) } }))
        if (isFrame) setQc({ w: r.cfg.fw, h: r.cfg.fh, n: 1, hi: r.blob.size, o: !!findOpening(r.mid) })
        setInfo(`✅ جاهزة: ${ar(r.cfg.n)} فريم — الحجم ${kb(r.blob)}${r.blob.size > 3 * 1024 * 1024 ? ' ⚠️ كبيرة، قلّل الفريمات أو المقاس' : ''}`)
      }
    } catch (e) { setInfo(`⚠️ ${err(e)}`) }
    setBusy(false)
  }
  const autoOpen = () => {
    const img = new Image(); img.crossOrigin = 'anonymous'
    img.onload = () => { const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight; cv.getContext('2d').drawImage(img, 0, 0); const o = findOpening(cv); if (o) { setC('o', o); setInfo('✅ الفتحة اتعرفت') } else setInfo('⚠️ مالقيناش الفتحة') }
    img.src = out.poster || out.url
  }
  const save = async (status) => {
    if (!out || (file && !blobs)) return showToast('جهّز القطعة الأول')
    if (shopMode && !(inC(shop.price) > 0)) return showToast('اكتب السعر بالكوينز')
    setBusy(true)
    try {
      let r
      const fd = new FormData()
      if (blobs?.blob) {
        const ext = blobs.blob.type === 'image/png' ? 'png' : blobs.blob.type === 'image/gif' ? 'gif' : 'webp'
        fd.append('art', blobs.blob, `art.${ext}`)
        if (blobs.poster) fd.append('poster', blobs.poster, blobs.poster.type === 'image/png' ? 'poster.png' : 'poster.webp')
        if (blobs.lite) fd.append('lite', blobs.lite, blobs.lite.type === 'image/png' ? 'lite.png' : 'lite.webp')
      }
      const wantTwin = isNew && isFrame && twin && fmode === 'anim' && !!blobs?.poster
      if (wantTwin && twinSec > 0 && twinSec === sec) { setBusy(false); return showToast('النسخة الثابتة لازم تبقى في قسم غير القسم المتحرك') }
      if (wantTwin && twinSec === -1 && !(inC(twinShop.price) > 0)) { setBusy(false); return showToast('اكتب سعر النسخة الثابتة') }
      fd.append('name', name.trim()); const { shop: _old, staff: _st, ...base } = out.cfg || {}
      fd.append('cfg', JSON.stringify(staffMode ? { ...base, staff: true } : shopMode ? { ...base, shop: { price: inC(shop.price), days: Number(shop.days) || 30 } } : base)); fd.append('level', String(lv))
      if (isNew) {
        fd.append('piece', piece)
        r = await pb.send('/api/kemet/vipart/upload', { method: 'POST', body: fd })
        // ⭐ لو السيرفر ماحفظش السعر: بنمسح القطعة اللي اترفعت علشان ماتروحش «للأعضاء» من غير سعر
        if (shopMode && !(r?.cfg?.shop?.price > 0)) {
          await pb.send('/api/kemet/vipart/delete', { method: 'POST', body: { id: r.id } }).catch(() => {})
          setBusy(false); return showToast('⚠️ السعر ماتحفظش، والقطعة ماتنشرتش. جرّب تاني بعد دقيقتين')
        }
        if (status) r = await pb.send('/api/kemet/vipart/update', { method: 'POST', body: { id: r.id, status } })
        // 🖼 نسخة ثابتة من نفس الفيديو (فريم واحد) لقسم تاني
        if (wantTwin) {
          const t = new FormData()
          t.append('art', blobs.poster, 'art.webp'); t.append('poster', blobs.poster, 'poster.webp'); t.append('piece', 'frame')
          t.append('name', `${(name.trim() || 'إطار').slice(0, 30)} (ثابت)`); t.append('level', String(twinSec === -1 ? 0 : twinSec))
          const tc = { kind: 'img', fw: out.cfg.fw, fh: out.cfg.fh, o: out.cfg.o, mode: 'still', fx: out.cfg.fx || {} }
          if (twinSec === -1) tc.shop = { price: inC(twinShop.price), days: Number(twinShop.days) || 30 }
          t.append('cfg', JSON.stringify(tc))
          try {
            const tr = await pb.send('/api/kemet/vipart/upload', { method: 'POST', body: t })
            if (status) await pb.send('/api/kemet/vipart/update', { method: 'POST', body: { id: tr.id, status } })
          } catch (e) { showToast(`⚠️ النسخة الثابتة ماتحفظتش: ${err(e)}`) }
        }
      } else if (blobs?.blob && item.level >= 1 && lv >= 1) {
        // 📜 صورة جديدة لقطعة VIP = نسخة جديدة، والقديمة بتفضل في «سجل النسخ» علشان ترجعلها بضغطة
        fd.append('piece', item.piece)
        r = await pb.send('/api/kemet/vipart/upload', { method: 'POST', body: fd })
        const st = status || (item.status === 'published' ? 'published' : '')
        if (st) r = await pb.send('/api/kemet/vipart/update', { method: 'POST', body: { id: r.id, status: st } })
      } else {
        fd.append('id', item.id); if (status) fd.append('status', status)
        r = await pb.send('/api/kemet/vipart/update', { method: 'POST', body: fd })
        if (shopMode && !(r?.cfg?.shop?.price > 0)) { await loadVipArt(); onSaved(r); setBusy(false); return showToast('⚠️ السعر ماتحفظش — جرّب تاني') }
      }
      await loadVipArt()
      showToast(staffMode && status === 'published' ? '✅ اتنشر في «🎖 الفريق» — إدّيه لأي حد من ملفه في «👥 الأعضاء»' : moved && !status ? `↔️ اتنقلت لـ ${staffMode ? '«🎖 الفريق»' : shopMode ? '«⭐ مميز»' : lv === 0 ? '«🎁 للأعضاء»' : `VIP ${ar(lv)}`}` : status === 'published' ? (shopMode ? '✅ اتنشرت في «⭐ مميز» في المتجر' : lv === 0 ? '✅ اتنشرت للأعضاء — اختارها من «الترحيب والمكافآت»' : `✅ اتنشرت لـ VIP ${ar(lv)} وحلّت مكان الأصلية`) : status === 'hidden' ? (lv === 0 ? '🙈 اتخفت' : '🙈 اتخفت ورجعت الأصلية') : '💾 اتحفظت مسودة')
      onSaved(r)
    } catch (e) { showToast(err(e)) }
    setBusy(false)
  }
  const del = async () => {
    if (!window.confirm('تحذف القطعة دي نهائي؟ (لو كانت منشورة الأصلية هترجع)')) return
    setBusy(true)
    try { await pb.send('/api/kemet/vipart/delete', { method: 'POST', body: { id: item.id } }); await loadVipArt(); showToast('🗑️ اتحذفت'); onSaved(null) } catch (e) { showToast(err(e)) }
    setBusy(false)
  }
  const pLabel = PIECES.find((x) => x[0] === piece)[2]
  const c = out?.cfg || {}
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">{isNew ? `👑 ${pLabel} جديدة` : (item.name || pLabel)} {item && <small className="es-st" style={{ background: ST[item.status][1] }}>{ST[item.status][0]}</small>}</h2>
      <div className="vgs-ed">
        <div className="vgs-col">
          {isVideo && <figure className="vgs-orig"><video ref={aRef} src={src} muted playsInline preload="auto" onLoadedMetadata={onMeta} /><figcaption>الأصل</figcaption></figure>}
          <div className={`vas-stage ${piece === 'bubble' || piece === 'badge' ? 'vas-light' : ''}`}>{out ? <Preview piece={piece} art={out} level={lv} onDrag={isFrame ? dragO : undefined} onZoom={isFrame ? zoomO : undefined} /> : <p className="empty">المعاينة هتظهر هنا بعد «جهّز القطعة»</p>}</div>
          {busy && prog > 0 && prog < 1 && <span className="uc-dl"><i className="uc-bar" style={{ width: pct(prog) }} /></span>}
          <p className="vgs-info">{info}</p>
        </div>
        <div className="vgs-col">
          {isVideo && <>
            {isPlain && <>
              <span className="vgs-lbl">نوع {piece === 'badge' ? 'الشارة' : 'الفقاعة'}</span>
              <div className="vgs-row">{[['anim', '🎞 متحركة'], ['still', '🖼 ثابتة (لقطة من الفيديو)']].map(([k, l]) => <button key={k} type="button" className={`es-chip ${pmode === k ? 'on' : ''}`} onClick={() => setPmode(k)}>{l}</button>)}</div>
            </>}
            {isFrame && <>
              <span className="vgs-lbl">نوع الإطار</span>
              <div className="vgs-row">{[['anim', '🎞 متحرك'], ['still', '🖼 ثابت (فريم من الفيديو)']].map(([k, l]) => <button key={k} type="button" className={`es-chip ${fmode === k ? 'on' : ''}`} onClick={() => setFmode(k)}>{l}</button>)}</div>
            </>}
            <div className="vgs-row">{KEYS.map(([l, k]) => <button key={l} type="button" className={`es-chip ${sameKey(key.key, k) ? 'on' : ''}`} onClick={() => setK('key', k)}>{l}</button>)}</div>
            <Slider label="حساسية إزالة الخلفية" hint="أقل = بيشيل أكتر" v={key.cut} min={0.4} max={1.1} step={0.01} onChange={(x) => setK('cut', x)} />
            <Slider label="نعومة الحواف والنور" v={key.soft} min={0.1} max={1.6} step={0.01} onChange={(x) => setK('soft', x)} />
            <Slider label="🧽 تنضيف الحواف" v={key.edge || 0} min={0} max={0.6} step={0.02} onChange={(x) => setK('edge', x)} fmt={pct} />
            {key.dur > 0 && (staticOnly
              ? <Slider label="اللقطة (ثانية)" hint="الصورة الثابتة" v={still} min={0} max={Math.max(0, key.dur - 0.1)} step={0.1} onChange={setStill} fmt={(x) => `${ar(x)} ث`} />
              : <>
                <Slider label="✂️ البداية" v={trimOf(key)[0]} min={0} max={Math.max(0, key.dur - 0.5)} step={0.1} onChange={(x) => setK('t0', x)} fmt={(x) => `${ar(Math.round(x * 10) / 10)} ث`} />
                <Slider label="✂️ النهاية" v={trimOf(key)[1]} min={0.5} max={key.dur} step={0.1} onChange={(x) => setK('t1', x >= key.dur - 0.05 ? 0 : x)} fmt={(x) => `${ar(Math.round(x * 10) / 10)} ث`} />
                {isFrame && <>
                  <span className="vgs-lbl">🔁 نقطة اللف (علشان الحركة ماتقطعش لما تبتدي من الأول)</span>
                  <div className="vgs-row">{LOOPS.map(([k, l]) => <button key={k} type="button" className={`es-chip ${loop === k ? 'on' : ''}`} onClick={() => setLoop(k)}>{l}</button>)}</div>
                </>}
                <span className="vgs-lbl">نعومة الحركة (فريم في الثانية) — أكتر = أنعم بس أتقل</span>
                <div className="vgs-row">{[8, 10, 12, 15].map((n) => <button key={n} type="button" className={`es-chip ${fps === n ? 'on' : ''}`} onClick={() => setFps(n)}>{ar(n)}</button>)}</div>
              </>)}
            <span className="vgs-lbl">المقاس</span>
            <div className="vgs-row">{(isPlain ? [120, 160, 240, 360] : [192, 256, 320]).map((n) => <button key={n} type="button" className={`es-chip ${size === n ? 'on' : ''}`} onClick={() => setSize(n)}>{ar(n)}</button>)}</div>
            <button type="button" className="btn-primary" disabled={busy || !key.dur} onClick={make}>⚙️ جهّز القطعة</button>
          </>}
          {out && piece === 'frame' && <>
            <span className="vgs-lbl">⭕ مكان صورة العضو جوه الإطار</span>
            <div className="vgs-row"><button type="button" className="es-chip" onClick={autoOpen}>🎯 اكتشاف الفتحة</button></div>
            <small className="vas-hint">✋ اسحب الإطار في معاينة البروفايل، ولفّ عجلة الماوس للتكبير</small>
            <Slider label="الحجم" v={c.o?.[2] || 0.5} min={0.15} max={0.95} step={0.005} onChange={resizeO} fmt={pct} />
            <Slider label="يمين / شمال" v={c.o?.[0] || 0.25} min={0} max={0.8} step={0.005} onChange={(x) => setRect('o', 0, x)} fmt={pct} />
            <Slider label="فوق / تحت" v={c.o?.[1] || 0.25} min={0} max={0.8} step={0.005} onChange={(x) => setRect('o', 1, x)} fmt={pct} />
            <span className="vgs-lbl">✨ تأثيرات فوق الإطار (بالكود، من غير فيديو)</span>
            <div className="vgs-row vas-fx-row"><b>لمعة</b>{SHINES.map(([k, l]) => <button key={l} type="button" className={`es-chip ${(c.fx?.shine || '') === k ? 'on' : ''}`} onClick={() => setFx('shine', k)}>{l}</button>)}</div>
            <div className="vgs-row vas-fx-row"><b>جزيئات</b>{PARTS.map(([k, l]) => <button key={l} type="button" className={`es-chip ${(c.fx?.parts || '') === k ? 'on' : ''}`} onClick={() => setFx('parts', k)}>{l}</button>)}</div>
            <label className="vas-check"><input type="checkbox" checked={!!c.fx?.pulse} onChange={(e) => setFx('pulse', e.target.checked)} /> 🗣 الإطار ينبض لما العضو يتكلم</label>
            {qc && <FrameQc qc={qc} />}
          </>}
          {out && piece === 'wave' && <>
            <Slider label="حجم الموجة" v={c.scale || 235} min={80} max={400} step={5} onChange={(x) => setC('scale', x)} fmt={(x) => `${x}%`} />
            <Slider label="يمين / شمال" v={c.dx || 0} min={-40} max={40} step={1} onChange={(x) => setC('dx', x)} />
            <Slider label="فوق / تحت" v={c.dy || 0} min={-40} max={40} step={1} onChange={(x) => setC('dy', x)} />
          </>}
          {out && piece === 'bubble' && <>
            <span className="vgs-lbl">💬 مكان الكلام جوه الفقاعة</span>
            {[['من الشمال', 0], ['من فوق', 1], ['العرض', 2], ['الطول', 3]].map(([l, i]) => <Slider key={l} label={l} v={c.t?.[i] ?? 0.3} min={0} max={1} step={0.005} onChange={(x) => setRect('t', i, x)} fmt={pct} />)}
          </>}
          <div className="vgs-fields">
            <label>{lv === 0 ? 'الاسم (الأعضاء بيشوفوه)' : 'الاسم (للوحة بس)'}<input value={name} maxLength={40} placeholder="مثلاً: تنين النار" onChange={(e) => setName(e.target.value)} /></label>
            <label>القسم (تقدر تنقلها من هنا)<select value={sec} onChange={(e) => setSec(Number(e.target.value))}>{piece === 'frame' && <option value={-2}>🎖 الفريق (الأدمن بيدّيه بإيده)</option>}{piece !== 'badge' && <><option value={-1}>⭐ مميز (بالكوينز)</option><option value={0}>🎁 للأعضاء (هدايا)</option></>}{VIP_LEVELS.map((v) => <option key={v.level} value={v.level}>VIP {v.level} — {v.name}</option>)}</select></label>
            {shopMode && <>
              <label>السعر (كوينز)<input type="number" inputMode="numeric" min={1} max={300000000} value={shop.price} placeholder="مثلاً: 150000" onChange={(e) => setShop((x) => ({ ...x, price: e.target.value }))} /></label>
              <label>المدة (أيام)<input type="number" inputMode="numeric" min={1} max={365} value={shop.days} onChange={(e) => setShop((x) => ({ ...x, days: e.target.value }))} /></label>
            </>}
          </div>
          {isNew && isFrame && isVideo && fmode === 'anim' && <div className="vas-twin">
            <label className="vas-check"><input type="checkbox" checked={twin} onChange={(e) => setTwin(e.target.checked)} /> 🖼 اعمل كمان نسخة ثابتة من نفس الفيديو</label>
            {twin && <div className="vgs-fields">
              <label>قسم النسخة الثابتة<select value={twinSec} onChange={(e) => setTwinSec(Number(e.target.value))}><option value={-1}>⭐ مميز (بالكوينز)</option><option value={0}>🎁 للأعضاء (هدايا)</option>{VIP_LEVELS.map((v) => <option key={v.level} value={v.level}>VIP {v.level} — {v.name}</option>)}</select></label>
              {twinSec === -1 && <>
                <label>سعرها (كوينز)<input type="number" inputMode="numeric" min={1} max={300000000} value={twinShop.price} placeholder="انت اللي بتحدده" onChange={(e) => setTwinShop((x) => ({ ...x, price: e.target.value }))} /></label>
                <label>المدة (أيام)<input type="number" inputMode="numeric" min={1} max={365} value={twinShop.days} onChange={(e) => setTwinShop((x) => ({ ...x, days: e.target.value }))} /></label>
              </>}
            </div>}
          </div>}
          <div className="vgs-row vgs-actions">
            <button type="button" className="pill-btn pill-gold" disabled={busy || !out} onClick={() => save()}>💾 حفظ</button>
            {(isNew || item.status !== 'published') && <button type="button" className="btn-primary" disabled={busy || !out} onClick={() => save('published')}>✅ نشر</button>}
            {item?.status === 'published' && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => save('hidden')}>{lv === 0 ? '🙈 إخفاء' : '🙈 إخفاء (رجّع الأصلية)'}</button>}
            {item && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={del}>🗑️ حذف</button>}
          </div>
          {item && <label>استبدال ملف القطعة<input type="file" accept={ART_ACCEPT} disabled={busy} onChange={(event) => {
            const next = event.target.files[0]
            event.target.value = ''
            if (!next) return
            if (!acceptsArt(next) || next.size > MAX_MB * 1024 * 1024) return showToast('راجع نوع الملف وحجمه')
            setBlobs(null)
            setReplacement(next)
          }} /></label>}
        </div>
      </div>
    </Sheet>
  )
}

export default function VipArtStudio({ showToast, initialPiece, initialLevel }) {
  const [storeEntries, setStoreEntries] = useState(false)
  const [piece, setPiece] = useState(initialPiece || 'frame')
  const [level, setLevel] = useState(initialLevel || 6)
  const [list, setList] = useState(null)
  const [open, setOpen] = useState(null) // { item } | { file }
  const inp = useRef(null)
  const reload = () => pb.send('/api/kemet/vipart/all', { method: 'GET', requestKey: null }).then(setList).catch((e) => { setList([]); showToast(err(e)) })
  useEffect(() => { reload() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const isShop = (x) => x.level === 0 && x.cfg?.shop?.price > 0
  const isStaff = (x) => x.level === 0 && !!x.cfg?.staff
  const inLevel = (x, l) => (l === -2 ? isStaff(x) : l === -1 ? isShop(x) : l === 0 ? x.level === 0 && !isShop(x) && !isStaff(x) : x.level === l)
  const mine = (list || []).filter((x) => x.piece === piece && inLevel(x, level))
  const pub = mine.find((x) => x.status === 'published')
  const choose = (f) => {
    if (!f) return
    if (!acceptsArt(f)) return showToast('ارفع فيديو أو صورة PNG أو WebP أو GIF أو SVG أو ملف SVGA')
    if (f.size > MAX_MB * 1024 * 1024) return showToast(`الملف أكبر من ${MAX_MB} ميجا`)
    setOpen({ file: f })
  }
  const restore = async () => {
    if (!pub || !window.confirm('ترجّع القطعة الأصلية؟ (اللي منشورة هتتخفي ومش هتتمسح)')) return
    try { await pb.send('/api/kemet/vipart/update', { method: 'POST', body: { id: pub.id, status: 'hidden' } }); await loadVipArt(); showToast('↩️ الأصلية رجعت'); reload() } catch (e) { showToast(err(e)) }
  }
  const origSrc = `${import.meta.env.BASE_URL}vip/royal/${level}/${ORIG[piece]}.webp`
  const count = (p, l) => (list || []).some((x) => x.piece === p && inLevel(x, l) && x.status === 'published')
  return (
    <section className="vgs vas">
      <p className="sheet-sub">ارفع فيديو بخلفية خضرا أو صورة شفافة، واللوحة بتحوّلها لقطعة خفيفة بتشتغل على كل الموبايلات (من غير فيديو). القطعة المنشورة بتحل مكان الأصلية للمستوى ده بس، ومفيش أي تغيير في أسعار VIP.</p>
      <div className="vgs-row">{PIECES.filter(([k]) => !(level <= 0 && k === 'badge') && !(level === -2 && k !== 'frame')).map(([k, l]) => <button key={k} type="button" className={`es-chip ${!storeEntries && piece === k ? 'on' : ''}`} onClick={() => { setStoreEntries(false); setPiece(k) }}>{l}</button>)}<button type="button" className={`es-chip ${storeEntries ? 'on' : ''}`} onClick={() => setStoreEntries(true)}>🎬 الدخلات</button></div>
      {storeEntries ? <PublicEntryStudio showToast={showToast} /> : <>
      {/* 🔍 مقارنة: نفس القطعة في المستويات الستة جنب بعض (علشان الشكل يتدرّج مع المستوى) */}
      {(
        <div className="vas-cmp" aria-label="مقارنة المستويات">
          {VIP_LEVELS.map((v) => {
            const p = (list || []).find((x) => x.piece === piece && x.level === v.level && x.status === 'published')
            const src = p ? fileUrl(p, p.poster || p.art) : piece === 'badge' ? royalArt(v.level, 'badge') : `${import.meta.env.BASE_URL}vip/royal/${v.level}/${ORIG[piece]}.webp`
            return (
              <button key={v.level} type="button" className={`vas-cmp-i ${level === v.level ? 'on' : ''}`} onClick={() => setLevel(v.level)} style={{ '--vc': v.c }}>
                <img src={src} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
                <small>VIP {ar(v.level)}{p ? ' ✨' : ''}</small>
              </button>
            )
          })}
        </div>
      )}
      <div className="vgs-row vas-lv"><button type="button" className={`es-chip vas-members ${level === 0 ? 'on' : ''}`} onClick={() => { setLevel(0); if (piece === 'badge') setPiece('frame') }}>🎁 للأعضاء{count(piece, 0) ? ' ✨' : ''}</button><button type="button" className={`es-chip vas-members ${level === -1 ? 'on' : ''}`} onClick={() => { setLevel(-1); if (piece === 'badge') setPiece('frame') }}>⭐ مميز{count(piece, -1) ? ' ✨' : ''}</button><button type="button" className={`es-chip vas-members ${level === -2 ? 'on' : ''}`} onClick={() => { setLevel(-2); setPiece('frame') }}>🎖 الفريق{count('frame', -2) ? ' ✨' : ''}</button>{VIP_LEVELS.map((v) => <button key={v.level} type="button" className={`es-chip ${level === v.level ? 'on' : ''}`} onClick={() => setLevel(v.level)}>VIP {ar(v.level)}{count(piece, v.level) ? ' ✨' : ''}</button>)}</div>
      {level === -2 ? (
        <div className="vas-cur vas-cur-members">
          <span className="vas-thumb">🎖</span>
          <div>
            <b>إطارات الفريق — الأدمن بيدّيها بإيده بس</b>
            <small>ارفع هنا إطارات زي «أدمن» و«مشرف» و«وكالة». مش بتتباع، ومش بتظهر في صناديق الهدايا ولا لفّة اليوم المجانية. علشان تدّي إطار لحد: افتح ملفه من «👥 الأعضاء» واختار الإطار والمدة.</small>
            <small>الإطار شكل بس، مابيدّيش أي صلاحية.</small>
            <small>منشور دلوقتي: {ar(mine.filter((x) => x.status === 'published').length)} إطار</small>
          </div>
        </div>
      ) : level === -1 ? (
        <div className="vas-cur vas-cur-members">
          <span className="vas-thumb">⭐</span>
          <div>
            <b>مميز — قطع بتتباع بالكوينز</b>
            <small>كل قطعة تنشرها هنا بتظهر للأعضاء في المتجر في تبويب «⭐ مميز» بالسعر والمدة اللي تحددهم، والعضو بيشتريها وتتلبس على طول وتروح الحقيبة. السعر بيحدده اللي معاه صلاحية المحتوى (زي أسعار الدخلات).</small>
            <small>الدخلات المميزة: من «🎬 الدخلات» فوق، حط سعرها واعمل لها قسم اسمه «مميز».</small>
            <small>منشور دلوقتي: {ar(mine.filter((x) => x.status === 'published').length)} قطعة</small>
          </div>
        </div>
      ) : level === 0 ? (
        <div className="vas-cur vas-cur-members">
          <span className="vas-thumb">🎁</span>
          <div>
            <b>قطع للأعضاء العاديين (هدايا بس)</b>
            <small>كل قطعة تنشرها هنا بتظهر في خانة «🎁 الترحيب والمكافآت» وتقدر تحطها في صندوق الترحيب، أو لفّة اليوم المجانية، أو أيام الدخول، أو مكافآت المستوى. مش بتتباع ومفيش كوينز.</small>
            <small>منشور دلوقتي: {ar(mine.filter((x) => x.status === 'published').length)} قطعة</small>
          </div>
        </div>
      ) : (
      <div className="vas-cur">
        <span className="vas-thumb">{pub ? <img src={fileUrl(pub, pub.poster || pub.art)} alt="" /> : <img src={piece === 'badge' ? royalArt(level, 'badge') : origSrc} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />}</span>
        <div>
          <b>VIP {ar(level)} — {VIP_LEVELS[level - 1]?.name}</b>
          <small>{pub ? `✨ شغالة دلوقتي: ${pub.name || 'قطعة من اللوحة'}` : 'شغالة دلوقتي: القطعة الأصلية'}</small>
          {pub && <button type="button" className="es-chip" onClick={restore}>↩️ رجّع الأصلية</button>}
        </div>
      </div>
      )}
      {level >= 1 && mine.length > 0 && <Versions items={mine} pub={pub} origSrc={piece === 'badge' ? royalArt(level, 'badge') : origSrc} onRestoreOrig={restore} showToast={showToast} reload={reload} />}
      <input ref={inp} type="file" accept={ART_ACCEPT} hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
      <button type="button" className="btn-primary" onClick={() => inp.current?.click()}>⬆️ رفع {PIECES.find((x) => x[0] === piece)[2]} {level === -2 ? 'لـ 🎖 الفريق' : level === -1 ? 'لـ ⭐ مميز' : level === 0 ? 'للأعضاء' : `لـ VIP ${ar(level)}`}</button>
      {list === null ? <p className="empty">بيحمّل...</p> : !mine.length ? <p className="empty">{level === -2 ? 'لسه مفيش إطارات فريق — ارفع أول واحد' : level === -1 ? 'لسه مفيش قطع مميزة — ارفع أول واحدة وحط سعرها' : level === 0 ? 'لسه مفيش قطع للأعضاء — ارفع أول واحدة' : 'لسه مفيش قطع مرفوعة للمستوى ده'}</p> : (
        <div className="vgs-list">
          {mine.map((x) => (
            <button key={x.id} type="button" className="vgs-item" onClick={() => setOpen({ item: x })}>
              <span className="vgs-thumb">{x.poster || x.art ? <img src={fileUrl(x, x.poster || x.art)} alt="" /> : '🖼️'}</span>
              <b>{x.name || 'من غير اسم'}</b>
              {x.piece === 'frame' && <small className="vas-kind">{x.cfg?.kind === 'sprite' || x.cfg?.mode === 'anim' ? '🎞 متحرك' : '🖼 ثابت'}{x.cfg?.fx?.shine || x.cfg?.fx?.parts || x.cfg?.fx?.pulse ? ' ✨' : ''}</small>}
              <i className="es-st" style={{ background: ST[x.status][1] }}>{ST[x.status][0]}</i>
            </button>
          ))}
        </div>
      )}
      {open && <Editor key={open.item?.id || 'new'} piece={piece} level={level} item={open.item} file={open.file} showToast={showToast} onClose={() => setOpen(null)} onSaved={() => { reload(); setOpen(null) }} />}
      </>}
    </section>
  )
}

// 📜 سجل النسخ: كل نسخة اترفعت لنفس المستوى والقطعة (آخر تغيير فوق). رجوع لأي نسخة = نشرها، والمنشورة بتتخفي (مش بتتمسح)
const when = (d) => { try { return new Date(String(d).replace(' ', 'T')).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) } catch { return '' } }
function Versions({ items, pub, origSrc, onRestoreOrig, showToast, reload }) {
  const [busy, setBusy] = useState('')
  const list = [...items].sort((a, b) => String(b.updated).localeCompare(String(a.updated)))
  const back = async (x) => {
    if (!window.confirm(`ترجع للنسخة «${x.name || 'من غير اسم'}»؟ (اللي منشورة دلوقتي هتتخفي ومش هتتمسح)`)) return
    setBusy(x.id)
    try { await pb.send('/api/kemet/vipart/update', { method: 'POST', body: { id: x.id, status: 'published' } }); await loadVipArt(); showToast('↩️ رجعت للنسخة دي'); reload() } catch (e) { showToast(err(e)) }
    setBusy('')
  }
  return (
    <details className="vas-ver" open>
      <summary>📜 سجل النسخ ({ar(list.length + 1)})</summary>
      <ol>
        {list.map((x) => (
          <li key={x.id} className={x.status === 'published' ? 'on' : ''}>
            <span className="vas-ver-th">{x.poster || x.art ? <img src={fileUrl(x, x.poster || x.art)} alt="" /> : '🖼️'}</span>
            <span className="vas-ver-tx"><b>{x.name || 'من غير اسم'}</b><small>آخر تغيير {when(x.updated)} · {ST[x.status][0]}</small></span>
            {x.status === 'published' ? <i className="vas-ver-now">شغالة دلوقتي</i>
              : <button type="button" className="es-chip" disabled={!!busy} onClick={() => back(x)}>{busy === x.id ? '…' : '↩️ رجّعها'}</button>}
          </li>
        ))}
        <li className={!pub ? 'on' : ''}>
          <span className="vas-ver-th"><img src={origSrc} alt="" /></span>
          <span className="vas-ver-tx"><b>الأصلية</b><small>من حزمة VIP</small></span>
          {!pub ? <i className="vas-ver-now">شغالة دلوقتي</i> : <button type="button" className="es-chip" onClick={onRestoreOrig}>↩️ رجّعها</button>}
        </li>
      </ol>
    </details>
  )
}
