// عرض الهدايا زي التطبيقات: انفجار نور وكونفيتي ودهب، الهدية بتلف وتظهر، وشريط على الجنب فيه مين بعت لمين وعدّاد
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Avatar } from './ui.jsx'
import { useUser } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { ar } from '../utils.js'
import { giftOf } from '../gifts.js'
// ✦ أسرار كيميت: بيتحمّل بس أول ما حد يبعت واحدة منهم
const KemetFX = lazy(() => import('./KemetFX.jsx'))

function Face({ uid, name, size }) {
  const u = useUser(uid)
  return <Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid)} size={size} round src={u?.avatar} uid={uid} />
}

// جزيئات: عملات دهب، كونفيتي، ونجوم — بترسم على canvas
function Burst({ seed, big }) {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const W = cv.clientWidth, H = cv.clientHeight
    cv.width = W * dpr; cv.height = H * dpr
    const ctx = cv.getContext('2d')
    ctx.scale(dpr, dpr)
    const cx = W / 2, cy = H * (big ? 0.4 : 0.48)
    const colors = ['#F7DC8C', '#FFD54A', '#FF5A76', '#7FD3FF', '#B794F4', '#FFFFFF', '#4FD1C5']
    const N = big ? 150 : 70
    const ps = Array.from({ length: N }, (_, i) => {
      const a = Math.random() * Math.PI * 2
      const sp = (big ? 6 : 4) + Math.random() * (big ? 9 : 6)
      const kind = i % 5 === 0 ? 'coin' : i % 5 === 1 ? 'star' : 'conf'
      return { x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (big ? 4 : 3), r: kind === 'coin' ? 6 + Math.random() * 5 : 3 + Math.random() * 4,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: colors[i % colors.length], kind, life: 1 }
    })
    let raf = 0
    const t0 = performance.now()
    const draw = (t) => {
      const el = (t - t0) / 1000
      ctx.clearRect(0, 0, W, H)
      for (const p of ps) {
        p.vy += 0.22; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr
        p.life = Math.max(0, 1 - el / (big ? 3.4 : 2.4))
        ctx.globalAlpha = p.life
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot)
        if (p.kind === 'coin') {
          const g = ctx.createRadialGradient(-p.r / 3, -p.r / 3, 1, 0, 0, p.r)
          g.addColorStop(0, '#FFF6C8'); g.addColorStop(0.5, '#F2C14E'); g.addColorStop(1, '#A66E12')
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * Math.abs(Math.cos(p.rot * 2)) + 1, 0, 0, Math.PI * 2); ctx.fill()
        } else if (p.kind === 'star') {
          ctx.fillStyle = p.c; ctx.beginPath()
          for (let k = 0; k < 8; k++) { const rr = k % 2 ? p.r * 0.4 : p.r * 1.4; ctx.lineTo(Math.cos(k * Math.PI / 4) * rr, Math.sin(k * Math.PI / 4) * rr) }
          ctx.fill()
        } else { ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r) }
        ctx.restore()
      }
      if (el < (big ? 3.5 : 2.5)) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [seed, big])
  return <canvas ref={ref} className="gx-canvas" />
}

// هدايا الفيديو: الخلفية السودا بتختفي (screen). الاسم والوقت بيبدأوا لما الفيديو يشتغل فعلًا
function VideoGift({ g, cur, onStart }) {
  const ref = useRef(null)
  const [on, setOn] = useState(false)
  const [out, setOut] = useState(false)
  useEffect(() => {
    const v = ref.current
    if (!v) return
    let done = false
    const go = () => { if (done) return; done = true; setOn(true); onStart?.(cur.id) }
    const tick = () => { if (v.duration && v.currentTime > v.duration - 0.7) setOut(true) }
    v.addEventListener('playing', go)
    v.addEventListener('timeupdate', tick)
    // بنحاول بالصوت، ولو المتصفح منعه نشغّله من غير صوت
    v.muted = false
    v.play().catch(() => { v.muted = true; v.play().catch(() => go()) })
    return () => { v.removeEventListener('playing', go); v.removeEventListener('timeupdate', tick) }
  }, [cur.id])
  return (
    <div className={`gv ${g.tall ? 'gv-tall' : ''} ${on ? 'on' : ''} ${out ? 'out' : ''}`}>
      <div className="gv-dim" />
      {!on && <div className="gv-wait" />}
      <video ref={ref} className="gv-video" src={g.video} playsInline preload="auto" />
      {on && <div className="gv-name">{g.name}<small>من {cur.fromName} لـ {cur.toName} 👑</small></div>}
    </div>
  )
}

// قلب الورد: وردات حقيقية بتطير وتتجمع قلب بيدق، وبتلات بتنزل، وكارت مين لمين
const HEART = (() => {
  const pts = []
  for (let k = 0; k < 28; k++) { const t = (k / 28) * Math.PI * 2; pts.push([16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)), 52]) }
  for (const [x, y] of [[-6, -4], [0, -2], [6, -4], [-9, -1], [9, -1], [-3, 2], [3, 2], [0, 6], [-6, 3], [6, 3], [0, -6.5], [-11, -5.5], [11, -5.5]]) pts.push([x, y, 56])
  return pts.map(([x, y, f], i) => {
    const ang = Math.atan2(y, x) + (i % 2 ? 0.4 : -0.4)
    return { x: x * 9.4 - f / 2, y: y * 9.4 - f * 0.44, f, z: (y * 10 + 200) | 0, fx: (Math.cos(ang) * 520) | 0, fy: (Math.sin(ang) * 620) | 0, fr: (i * 97) % 360, rr: (x * 5 + ((i % 3) - 1) * 12) | 0, d: (0.15 + (i % 14) * 0.07).toFixed(2) }
  })
})()

function Petals({ seed }) {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const W = cv.clientWidth, H = cv.clientHeight
    cv.width = W * dpr; cv.height = H * dpr
    const ctx = cv.getContext('2d')
    ctx.scale(dpr, dpr)
    const cx = W / 2, cy = H * 0.34
    const ps = []
    let raf = 0
    const t0 = performance.now()
    const frame = (t) => {
      const el = (t - t0) / 1000
      if (el > 1.3 && el < 4.4) {
        if (Math.random() < 0.5) ps.push({ k: 'p', x: Math.random() * W, y: -20, vx: (Math.random() - 0.5) * 0.8, vy: 1.2 + Math.random() * 1.4, r: 5 + Math.random() * 5, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.12, life: 1 })
        for (let i = 0; i < 2; i++) { const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 60; ps.push({ k: 'g', x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.9, vx: 0, vy: -0.3, r: 1 + Math.random() * 2.2, life: 1 }) }
        if (Math.random() < 0.25) ps.push({ k: 's', x: W * 0.1 + Math.random() * W * 0.8, y: H * 0.14 + Math.random() * H * 0.45, vx: 0, vy: 0, r: 2 + Math.random() * 3, life: 1 })
      }
      ctx.clearRect(0, 0, W, H)
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]
        p.x += p.vx + (p.k === 'p' ? Math.sin(el * 3 + p.a) * 0.6 : 0); p.y += p.vy; p.life -= p.k === 'p' ? 0.004 : 0.016
        if (p.life <= 0 || p.y > H + 20) { ps.splice(i, 1); continue }
        ctx.globalAlpha = Math.min(1, p.life * 1.4)
        if (p.k === 'p') {
          p.a += p.va
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.a * 2)))
          const g = ctx.createRadialGradient(-p.r * 0.3, -p.r * 0.3, 0, 0, 0, p.r * 1.2)
          g.addColorStop(0, '#FF5A7A'); g.addColorStop(0.6, '#D0103A'); g.addColorStop(1, '#6E0018')
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.7, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()
        } else if (p.k === 's') {
          ctx.fillStyle = '#FFE08A'; ctx.beginPath()
          for (let k = 0; k < 8; k++) { const rr = k % 2 ? p.r * 0.35 : p.r * 1.6; ctx.lineTo(p.x + Math.cos(k * Math.PI / 4) * rr, p.y + Math.sin(k * Math.PI / 4) * rr) }
          ctx.fill()
        } else {
          const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.2)
          gr.addColorStop(0, 'rgba(255,225,140,1)'); gr.addColorStop(1, 'rgba(255,190,70,0)')
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.2, 0, Math.PI * 2); ctx.fill()
        }
      }
      if (el < 5.6) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [seed])
  return <canvas ref={ref} className="gx-canvas" />
}

function RoseHeart({ g, cur }) {
  return (
    <>
      <div className="gh-dim" />
      <div className="gh-glow" />
      <div className="gh-heart">
        {HEART.map((p, i) => (
          <img key={i} className="gh-r" src={g.img} alt="" style={{ left: `calc(50% + ${p.x}px)`, top: `calc(34% + ${p.y}px)`, width: p.f, zIndex: p.z, '--fx': `${p.fx}px`, '--fy': `${p.fy}px`, '--fr': `${p.fr}deg`, '--rr': `${p.rr}deg`, animationDelay: `${p.d}s` }} />
        ))}
      </div>
      <Petals seed={cur.id} />
      <div className="gh-tag">💝 {g.name}</div>
      <div className="gh-card">
        <Face uid={cur.from} name={cur.fromName} size={46} />
        <div className="gh-mid"><b>{cur.fromName} 💝 {cur.toName}</b><small>أهدى {g.name} 🌹</small></div>
        <Face uid={cur.to} name={cur.toName} size={46} />
        {cur.combo > 1 && <span className="gx-combo gh-combo" key={cur.bump}>x{ar(cur.combo)}</span>}
      </div>
    </>
  )
}

// 🍀 هدية الحظ 3D: بتطلع كبيرة في نص الشاشة وتتهز، وبعدين تنزل على مايك اللي استلمها (وكل دوسة كومبو = واحدة جديدة)
const seatOf = (uid) => { try { const el = uid && document.querySelector(`.vs[data-uid="${CSS.escape(uid)}"] .vs-av`); if (!el) return null; const r = el.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null } catch { return null } }
function LuckyDrop({ g, cur }) {
  const [waves, setWaves] = useState([])
  const seen = useRef([])
  useEffect(() => {
    const W = window.innerWidth, H = window.innerHeight
    const cx = W / 2, cy = H * 0.42
    // الهدية وصلت لحد جديد (الكل/الكراسي): النسخ تروح له هو بس. نفس الناس تاني (كومبو): تروح للكل
    const all = cur.tos || [cur.to]
    const fresh = all.filter((u) => !seen.current.includes(u))
    seen.current = all
    const spots = (fresh.length ? fresh : all).map(seatOf).filter(Boolean)
    // عدد النسخ = العدد اللي اتبعت (×١٠ = ١٠ نسخ)، وعلى الأقل نسخة لكل مايك، و٢٤ بالكتير
    const n = Math.min(24, Math.max(cur.last || 1, spots.length || 1))
    const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), gap = Math.min(54, (W - 40) / cols)
    const copies = Array.from({ length: n }, (_, i) => {
      const gx = (i % cols - (cols - 1) / 2) * gap, gy = (Math.floor(i / cols) - (rows - 1) / 2) * gap
      const t = spots.length ? spots[i % spots.length] : { x: cx + gx * 0.3, y: H + 80 }
      return { gx, gy, dx: t.x - cx, dy: t.y - cy, d: i * 22 }
    })
    setWaves((x) => [...x.slice(-3), { k: cur.bump, copies, spots, big: n === 1 ? 96 : 60 }])
  }, [cur.bump]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="lk3" aria-hidden="true">
      <div className="lk3-glow" key={`g${cur.id}`} />
      <div className="lk3-glass" key={`q${cur.id}`} />
      {waves.map((w) => (
        <span key={w.k}>
          <img className="lk3-hero" src={g.img} alt="" />
          {w.copies.map((c, i) => <img key={i} className="lk3-copy" src={g.img} alt="" style={{ width: w.big, height: w.big, margin: `${-w.big / 2}px 0 0 ${-w.big / 2}px`, '--gx': `${c.gx}px`, '--gy': `${c.gy}px`, '--dx': `${c.dx}px`, '--dy': `${c.dy}px`, animationDelay: `${c.d}ms` }} />)}
          {w.spots.map((p, i) => <i key={`l${i}`} className="lk3-land" style={{ left: p.x, top: p.y }}><b>🪙</b><b>✨</b><b>🪙</b></i>)}
        </span>
      ))}
      <b className="lk3-name" key={`n${cur.id}`}>{g.name}</b>
      {cur.combo > 1 && <b className="lk3-x" key={`x${cur.bump}`}>x{ar(cur.combo)}</b>}
    </div>
  )
}

export default function GiftFX({ cur, onStart, backdrop, showRibbon = true }) {
  if (!cur) return null
  const g = giftOf(cur.gift)
  if (!g) return null
  return (
    <div className={`gx ${g.fx ? `gx-${g.fx}` : g.big ? 'gx-big' : 'gx-small'} ${g.vip ? 'gx-celeb' : ''}`} key={cur.id}>
      {backdrop && g.big && g.fx !== 'lucky3d' && <div className="gx-dim" aria-hidden="true" style={{ backgroundImage: `url("${backdrop}")`, backgroundSize: 'cover', backgroundPosition: 'center', opacity: .35 }} />}
      {g.fx === 'lucky3d' ? <LuckyDrop g={g} cur={cur} /> : g.fx === 'kemet' ? <Suspense fallback={null}><KemetFX g={g} cur={cur} Face={Face} /></Suspense> : g.fx === 'video' ? <VideoGift g={g} cur={cur} onStart={onStart} /> : g.fx === 'heart' ? <RoseHeart g={g} cur={cur} /> : <>
      {g.big && !backdrop && <div className="gx-dim" />}
      {g.big && <div className="gx-rays" />}
      {g.vip && <><div className="gx-spot gx-spot-l" /><div className="gx-spot gx-spot-r" /><div className="gx-stars" /></>}
      <div className="gx-glow" />
      <Burst seed={cur.bump} big={g.big} />
      {/* كارت قزاز ورا الهدية بدل ما الشاشة كلها تغمق، علشان خلفية الروم تفضل باينة */}
      <div className="gx-glass" aria-hidden="true" />
      <div className="gx-center">
        <span className="gx-emoji" key={cur.bump}>{g.e}</span>
        {g.big && <b className="gx-name">{g.name}</b>}
      </div>
      </>}
      {/* الشريط اللي على الجنب: مين بعت لمين + العدّاد (قلب الورد ليه كارت لوحده) */}
      {/* ✦ أسرار كيميت: نفس شريط الإشعار الفرعوني (أزرق للعادية، بنفسجي بجعارين من ٥٠٠ وطالع) */}
      {showRibbon && (g.fx === 'kemet' ? <div className={`biggift gx-rib ${g.price >= 500 ? '' : 'biggift-sm'}`} key={`rib-${cur.id}`}>
        <span className="biggift-ic"><img src={g.img} alt="" /></span>
        <span className="biggift-t"><b>{cur.fromName}</b> أهدى {g.name}{cur.combo > 1 ? <i className="biggift-n"> ×{ar(cur.combo)}</i> : null} لـ <b>{cur.toName}</b></span>
      </div> : g.fx !== 'heart' && <div className="gx-banner">
        <Face uid={cur.from} name={cur.fromName} size={38} />
        <span className="gx-who"><b>{cur.fromName}</b><small>أهدى {g.name} لـ {cur.tos?.length > 1 ? `${ar(cur.tos.length)} أعضاء` : cur.toName}</small></span>
        <span className="gx-mini">{g.img ? <img src={g.img} alt="" /> : g.e}</span>
        <span className="gx-combo" key={cur.bump}>x{ar(cur.combo)}</span>
      </div>)}
    </div>
  )
}
