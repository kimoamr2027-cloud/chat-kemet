// عرض الهدايا زي التطبيقات: انفجار نور وكونفيتي ودهب، الهدية بتلف وتظهر، وشريط على الجنب فيه مين بعت لمين وعدّاد
import { useEffect, useRef, useState } from 'react'
import { Avatar } from './ui.jsx'
import { useUser } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { ar } from '../utils.js'
import { giftOf, useVGifts } from '../gifts.js'
import { soundMuted } from '../emojis.jsx'
import { ChromaScene } from './ChromaVideo.jsx'
// ✦ أسرار كيميت: بيتحمّل بس أول ما حد يبعت واحدة منهم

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

// 🦁 هدية فيديو شفافة (Chroma Key): فوق الغرفة من غير أي خلفية، والمايكات والشات والزراير شغالين (pointer-events: none)
// الحجم والمكان والدخول والسرعة والتغميق من إعدادات الأدمن. الاسم بيظهر في الشريط اللي فوق بس (مش جوه الفيديو)
// لو الجهاز مش قادر يشغّلها: الصورة المصغّرة بحركة الهدايا الكبيرة
// 🎵 صوت الهدية من اللوحة (زي الدخلات الخاصة): بيبدأ مع الهدية وبيقف لما تخلص
function useGiftSong(g, id) {
  const ref = useRef(null)
  useEffect(() => {
    if (!g?.song || soundMuted()) return
    const a = new Audio(g.song)
    a.preload = 'auto'
    a.volume = Math.max(0, Math.min(1, (g.cfg?.vol ?? 100) / 100))
    ref.current = a
    // هدايا الفيديو بتشغّل الصوت لما الفيديو يبدأ فعلاً، والباقي على طول
    if (g.fx !== 'chroma') a.play().catch(() => {})
    return () => { a.pause(); a.src = ''; ref.current = null }
  }, [g?.song, id]) // eslint-disable-line react-hooks/exhaustive-deps
  return () => { const a = ref.current; if (a && a.paused) a.play().catch(() => {}) }
}

function ChromaGift({ g, cur, onStart }) {
  const [state, setState] = useState('wait') // wait | on | out | poster
  const started = useRef(false)
  const go = () => { if (started.current) return; started.current = true; onStart?.(cur.id) }
  if (state === 'poster') {
    return (<>
      <Burst seed={cur.bump} big />
      <div className="gx-center"><span className="gx-emoji" key={cur.bump}>{g.img ? <img className="gx-pic" src={g.img} alt="" /> : g.e}</span><b className="gx-name">{g.name}</b></div>
    </>)
  }
  return (
    <div className={`gc ${state}`}>
      <ChromaScene src={g.video} cfg={g.cfg} sound={g.cfg?.sound !== false && !soundMuted()}
        onStart={() => { setState('on'); go() }}
        onEnd={() => setState('out')}
        onFail={() => { setState('poster'); go() }} />
    </div>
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
      {/* كارت قزاز شفاف (من غير تغبيش) ورا الهدية وهي في النص */}
      <div className="lk3-glass" key={`q${cur.bump}`} />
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

// 🔥 درجات الكومبو (عرض بس): ١٠ ← ٥٠ ← ٩٩ ← ٣٠٠ كل درجة لونها ونبضها أقوى
export const comboTier = (n = 1) => (n >= 300 ? 'gx-ct4' : n >= 99 ? 'gx-ct3' : n >= 50 ? 'gx-ct2' : n >= 10 ? 'gx-ct1' : '')

export default function GiftFX({ cur, onStart, backdrop, showRibbon = true }) {
  useVGifts()
  const g = cur ? giftOf(cur.gift) : null
  const playSong = useGiftSong(g, cur?.id)
  if (!cur || !g) return null
  if (g.song && g.fx === 'chroma') { const o = onStart; onStart = (id) => { playSong(); o?.(id) } }
  return (
    <div className={`gx ${g.fx ? `gx-${g.fx}` : g.big ? 'gx-big' : 'gx-small'} ${g.vip ? 'gx-celeb' : ''} ${g.anim ? `gx-${g.anim}` : ''}`} key={cur.id}>
      {backdrop && g.big && g.fx !== 'lucky3d' && g.fx !== 'chroma' && <div className="gx-dim" aria-hidden="true" style={{ backgroundImage: `url("${backdrop}")`, backgroundSize: 'cover', backgroundPosition: 'center', opacity: .35 }} />}
      {g.fx === 'lucky3d' ? <LuckyDrop g={g} cur={cur} /> : g.fx === 'chroma' ? <ChromaGift g={g} cur={cur} onStart={onStart} /> : g.fx === 'video' ? <VideoGift g={g} cur={cur} onStart={onStart} /> : <>
      {g.vip && <><div className="gx-spot gx-spot-l" /><div className="gx-spot gx-spot-r" /><div className="gx-stars" /></>}
      <Burst seed={cur.bump} big={g.big} />
      <div className="gx-glass" aria-hidden="true" />
      {/* 🏎️ العربية: خطوط سرعة + دخان · 🛥️ اليخت: موج */}
      {g.anim === 'drive' && <div className="gx-speed" aria-hidden="true" />}
      {g.anim === 'sail' && <div className="gx-waves" aria-hidden="true"><i /><i /></div>}
      {g.anim === 'rise' && <div className="gx-beam" aria-hidden="true" />}
      <div className="gx-center">
        <span className="gx-emoji" key={cur.bump}>{g.anim === 'drive' && <><i className="gx-lamp" /><i className="gx-puff" /><i className="gx-puff" /><i className="gx-puff" /></>}{g.img ? <img className="gx-pic" src={g.img} alt="" /> : g.e}</span>
        {g.big && <b className="gx-name">{g.name}</b>}
      </div>
      </>}
      {/* الشريط اللي على الجنب: مين بعت لمين + العدّاد (قلب الورد ليه كارت لوحده) */}
      {showRibbon && (<div className="gx-banner">
        <Face uid={cur.from} name={cur.fromName} size={38} />
        <span className="gx-who"><b>{cur.fromName}</b><small>أهدى {g.name} لـ {cur.tos?.length > 1 ? `${ar(cur.tos.length)} أعضاء` : cur.toName}</small></span>
        <span className="gx-mini">{g.img ? <img src={g.img} alt="" /> : g.e}</span>
        <span className={`gx-combo ${comboTier(cur.combo)}`} key={cur.bump}>x{ar(cur.combo)}</span>
      </div>)}
    </div>
  )
}
