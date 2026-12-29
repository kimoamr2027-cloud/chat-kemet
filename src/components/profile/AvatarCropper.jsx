import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../../auth.jsx'
import { Avatar } from '../ui.jsx'
import { Framed, innerSize } from '../Frames.jsx'
import { useFrame } from '../../perks.js'
import { useVips, vipLevelOf, vipPieceOn } from '../../vip.js'
import { royalKit, RoyalFrame } from '../VipRoyal.jsx'
import { hasVipKit, SwanArt } from '../SwanVip.jsx'
import { colorIndex } from '../../rooms.js'

// 📷 قايمة «كاميرا ولا ألبوم» قبل ما العضو يختار صورته
export function AvatarSourceSheet({ onFile, onClose }) {
  const pick = (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }
  return createPortal(
    <div className="avc-scrim" onClick={onClose}>
      <div className="avc-sheet" role="dialog" aria-label="اختار صورة البروفايل" onClick={(e) => e.stopPropagation()}>
        <b className="avc-sheet-t">صورة البروفايل</b>
        <label className="avc-opt">📷 صوّر دلوقتي<input type="file" accept="image/*" capture="user" hidden onChange={pick} /></label>
        <label className="avc-opt">🖼 من الألبوم<input type="file" accept="image/*" hidden onChange={pick} /></label>
        <button type="button" className="avc-opt avc-cancel" onClick={onClose}>إلغاء</button>
      </div>
    </div>, document.body)
}

// صورتي جوه الإطار اللي لابسه فعلاً (إطار المتجر الأول، وبعده إطار VIP لو ظاهر)
export function MyFramedFace({ src, size }) {
  const { user, profile } = useAuth()
  const uid = user?.uid
  const worn = useFrame(uid)
  const vips = useVips()
  const vip = vipLevelOf(vips, uid)
  const vipOn = !worn && vip > 0 && hasVipKit(vip) && vipPieceOn(vips, uid, 'round')
  const face = (s) => <Avatar text={(profile?.name || '؟').charAt(0)} c={colorIndex(uid || '')} size={s} round src={src || undefined} />
  if (worn) return <Framed id={worn} size={size}>{face(innerSize(size, worn))}</Framed>
  if (!vipOn) return face(size)
  const ph = Math.round(size * 0.77)
  return <span className="avc-vipface" style={{ width: size, height: size }}>
    <span className="avc-vipface-photo" style={{ width: ph, height: ph }}>{face(ph)}</span>
    {royalKit(vip) ? <RoyalFrame level={vip} uid={uid} photo={0.77} /> : <SwanArt level={vip} name="round" className="avc-vipface-swan" />}
  </span>
}

const VP = 260 // مقاس مربع الظبط على الشاشة
const OUT = 320 // مقاس الصورة اللي بتتحفظ (زي الأول)
const MAX_CHARS = 78000

function loadImg(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file)
    const im = new Image()
    im.onload = () => res({ im, url })
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad')) }
    im.src = url
  })
}

// بيرسم الصورة بنفس الظبط على كانفاس مربع
function render(st, out, q) {
  const { im, zoom, x, y, rot } = st
  const k = out / VP
  const s = baseScale(im, rot) * zoom * k
  const c = document.createElement('canvas')
  c.width = out; c.height = out
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, out, out)
  ctx.translate(out / 2 + x * k, out / 2 + y * k)
  ctx.rotate((rot * Math.PI) / 180)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(im, (-im.width * s) / 2, (-im.height * s) / 2, im.width * s, im.height * s)
  return c.toDataURL('image/jpeg', q)
}
const turned = (rot) => rot % 180 !== 0
const baseScale = (im, rot) => VP / Math.min(turned(rot) ? im.height : im.width, turned(rot) ? im.width : im.height)
function clamp(st) {
  const s = baseScale(st.im, st.rot) * st.zoom
  const w = (turned(st.rot) ? st.im.height : st.im.width) * s, h = (turned(st.rot) ? st.im.width : st.im.height) * s
  const mx = Math.max(0, (w - VP) / 2), my = Math.max(0, (h - VP) / 2)
  return { ...st, x: Math.max(-mx, Math.min(mx, st.x)), y: Math.max(-my, Math.min(my, st.y)) }
}

// ✂️ ظبّط صورتك: تحريك بصباع، تكبير بصباعين أو بالشريط، لف، ومعاينة جوه إطارك قبل الحفظ
export function AvatarCropper({ file, onDone, onCancel }) {
  const myUid = useAuth().user?.uid
  const [st, setSt] = useState(null)
  const [bad, setBad] = useState(false)
  const [prev, setPrev] = useState('')
  const pts = useRef(new Map())
  const gest = useRef(null)
  const stRef = useRef(null); stRef.current = st

  useEffect(() => {
    let url = ''
    loadImg(file).then(({ im, url: u }) => { url = u; setSt({ im, zoom: 1, x: 0, y: 0, rot: 0 }) }).catch(() => setBad(true))
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [file])

  // المعاينة الصغيرة جوه الإطارات (بتتحدّث بعد ما تسيب الصورة بشوية)
  useEffect(() => {
    if (!st) return
    const t = setTimeout(() => { try { setPrev(render(st, 160, 0.85)) } catch { /* */ } }, 120)
    return () => clearTimeout(t)
  }, [st])

  const upd = (f) => setSt((s) => (s ? clamp(f(s)) : s))
  const pinch = () => { const [a, b] = [...pts.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  function down(e) {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const s = stRef.current
    gest.current = pts.current.size >= 2 ? { d: pinch(), zoom: s.zoom } : { px: e.clientX, py: e.clientY, x: s.x, y: s.y }
  }
  function move(e) {
    if (!pts.current.has(e.pointerId) || !gest.current) return
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gest.current
    if (pts.current.size >= 2 && g.d) upd((s) => ({ ...s, zoom: Math.max(1, Math.min(5, g.zoom * (pinch() / g.d))) }))
    else if (pts.current.size === 1 && g.px != null) upd((s) => ({ ...s, x: g.x + e.clientX - g.px, y: g.y + e.clientY - g.py }))
  }
  function up(e) {
    pts.current.delete(e.pointerId)
    const s = stRef.current, [p] = [...pts.current.values()]
    gest.current = p && s ? { px: p.x, py: p.y, x: s.x, y: s.y } : null
  }

  function save() {
    if (!st) return
    try {
      for (const q of [0.85, 0.78, 0.7, 0.6, 0.5]) {
        const d = render(st, OUT, q)
        if (d.length <= MAX_CHARS) return onDone(d)
      }
      onDone(render(st, 240, 0.6))
    } catch { setBad(true) }
  }

  let img = null
  if (st) {
    const s = baseScale(st.im, st.rot) * st.zoom
    img = <img className="avc-img" src={st.im.src} alt="" draggable={false}
      style={{ width: st.im.width * s, height: st.im.height * s, transform: `translate(-50%, -50%) translate(${st.x}px, ${st.y}px) rotate(${st.rot}deg)` }} />
  }

  return createPortal(
    <div className="avc-full" role="dialog" aria-label="ظبّط صورتك">
      <header className="avc-head">
        <button type="button" className="avc-hbtn" onClick={onCancel}>إلغاء</button>
        <b>ظبّط صورتك</b>
        <button type="button" className="avc-hbtn avc-ok" onClick={save} disabled={!st}>تمام</button>
      </header>
      {bad ? <p className="avc-bad">الصورة دي مش نافعة، جرب صورة تانية</p> : <>
        <div className="avc-vp" style={{ width: VP, height: VP }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {img}
          <span className="avc-ring" aria-hidden="true" />
        </div>
        <p className="avc-hint">حرّك الصورة بصباعك، وكبّرها بصباعين أو بالشريط</p>
        <div className="avc-tools">
          <span aria-hidden="true">➖</span>
          <input type="range" min="1" max="5" step="0.01" value={st?.zoom || 1} aria-label="تكبير" onChange={(e) => { const z = +e.target.value; upd((s) => ({ ...s, zoom: z })) }} />
          <span aria-hidden="true">➕</span>
          <button type="button" className="avc-rot" aria-label="لف الصورة" onClick={() => upd((s) => ({ ...s, rot: (s.rot + 90) % 360 }))}>⟳</button>
        </div>
        <div className="avc-prev" aria-label="معاينة">
          <figure><MyFramedFace src={prev} size={96} /><figcaption>البروفايل</figcaption></figure>
          <figure><MyFramedFace src={prev} size={64} /><figcaption>على المايك</figcaption></figure>
          <figure><Avatar text="" size={36} round src={prev || undefined} uid={myUid} /><figcaption>في الشات</figcaption></figure>
        </div>
      </>}
    </div>, document.body)
}
