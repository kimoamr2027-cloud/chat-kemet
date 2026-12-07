// 𓂀 «أسرار كيميت»: ١٥ هدية متحركة متعملة بالكود بس (SVG + CSS + Canvas) — من غير فيديوهات ولا صور
// كل هدية طبقة شفافة فوق الغرفة، بتشتغل مرة واحدة وتختفي، وبتتشال كلها (والـ requestAnimationFrame بيقف) أول ما الهدية تخلص أو الغرفة تتقفل
// الحركة بتحترم «تقليل الحركة» وقوة الجهاز (motionTier)، والصوت بيحترم زرار صوت الهدايا 🔊
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motionTier } from '../legends.js'

const LITE = motionTier === 'off'
const LOW = motionTier === 'low'
const soundOn = () => { try { return (localStorage.getItem('kemet.giftSound') ?? '1') === '1' } catch { return true } }

// ألوان واحدة لكل الهدايا: أسود داكن، دهب، نحاسي، فيروزي، لازوردي
function Defs() {
  return (
    <defs>
      <linearGradient id="kxGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF1B0" /><stop offset=".5" stopColor="#E9B23A" /><stop offset="1" stopColor="#8A5A0B" /></linearGradient>
      <linearGradient id="kxGoldH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8A5A0B" /><stop offset=".5" stopColor="#FFF1B0" /><stop offset="1" stopColor="#8A5A0B" /></linearGradient>
      <linearGradient id="kxCopper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F4B183" /><stop offset=".55" stopColor="#B8642A" /><stop offset="1" stopColor="#5E2C0E" /></linearGradient>
      <linearGradient id="kxTurq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8FFFEA" /><stop offset="1" stopColor="#0E7F78" /></linearGradient>
      <linearGradient id="kxLapis" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7FA6FF" /><stop offset="1" stopColor="#1B2C86" /></linearGradient>
      <radialGradient id="kxOrb"><stop offset="0" stopColor="#FFF8DC" /><stop offset=".4" stopColor="#F7C948" stopOpacity=".85" /><stop offset="1" stopColor="#F7C948" stopOpacity="0" /></radialGradient>
      <radialGradient id="kxTOrb"><stop offset="0" stopColor="#E8FFFB" /><stop offset=".45" stopColor="#3FE0D0" stopOpacity=".7" /><stop offset="1" stopColor="#3FE0D0" stopOpacity="0" /></radialGradient>
      <filter id="kxGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
    </defs>
  )
}
const Stage = ({ children, cls = '' }) => <svg className={`kx-svg ${cls}`} viewBox="0 0 300 400" aria-hidden="true"><Defs />{children}</svg>

// 🎨 canvas صغير: بيرسم لحد ما الوقت يخلص، وبيقف لوحده لو الهدية اتشالت
function useCanvas(ref, ms, draw, deps = []) {
  useEffect(() => {
    const cv = ref.current
    if (!cv) return undefined
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const W = cv.clientWidth, H = cv.clientHeight
    cv.width = W * dpr; cv.height = H * dpr
    const ctx = cv.getContext('2d')
    ctx.scale(dpr, dpr)
    const st = {}
    let raf = 0
    const t0 = performance.now()
    const loop = (t) => {
      const el = t - t0
      ctx.clearRect(0, 0, W, H)
      draw(ctx, el, W, H, st)
      if (el < ms) raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
}
const star4 = (ctx, x, y, r) => { ctx.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? r * 0.32 : r; ctx.lineTo(x + Math.cos(k * Math.PI / 4) * rr, y + Math.sin(k * Math.PI / 4) * rr) } ctx.fill() }

// ===== ١) نبضة حورس: العين بتفتح عند المرسل وموجة نور بتجري للمستقبِل =====
// المرسل والمستقبِل: لو قاعدين على كراسي بنجيب مكانهم، ولو لأ المرسل من شريط الهدية فوق والمستقبِل في نص الشاشة
const seatOf = (uid) => { try { const el = uid && document.querySelector(`.vs[data-uid="${CSS.escape(uid)}"] .vs-av`); if (!el) return null; const r = el.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null } catch { return null } }
function Horus({ cur, Face }) {
  const [p, setP] = useState(null)
  useLayoutEffect(() => {
    const W = window.innerWidth, H = window.innerHeight
    const a = seatOf(cur.from) || { x: W - 70, y: 150 }
    const bs = seatOf(cur.to)
    const b = bs || { x: W / 2, y: H * 0.5 }
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1
    const nx = -dy / L, ny = dx / L
    const wave = (amp, ph) => { let d = ''; for (let i = 0; i <= 40; i++) { const k = i / 40, s = Math.sin(k * Math.PI * 5 + ph) * amp * Math.sin(k * Math.PI); d += `${i ? 'L' : 'M'}${(a.x + dx * k + nx * s).toFixed(1)} ${(a.y + dy * k + ny * s).toFixed(1)}` } return d }
    setP({ W, H, a, b, seat: !!bs, w1: wave(16, 0), w2: wave(16, Math.PI), L })
  }, [cur.id])
  const orb = useRef(null)
  useEffect(() => {
    if (!p) return undefined
    let raf = 0
    const t0 = performance.now()
    const tick = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0 - 1000) / 1100))
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
      if (orb.current) { orb.current.setAttribute('cx', p.a.x + (p.b.x - p.a.x) * e); orb.current.setAttribute('cy', p.a.y + (p.b.y - p.a.y) * e); orb.current.style.opacity = k > 0 && k < 1 ? 1 : 0 }
      if (t - t0 < 2300) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [p])
  if (!p) return null
  return (
    <>
      <svg className="kx-full" viewBox={`0 0 ${p.W} ${p.H}`} aria-hidden="true">
        <Defs />
        <path className="kxh-beam" d={`M${p.a.x} ${p.a.y} L${p.b.x} ${p.b.y}`} stroke="url(#kxGold)" style={{ '--L': p.L }} filter="url(#kxGlow)" />
        <path className="kxh-wave" d={p.w1} stroke="#3FE0D0" style={{ '--L': p.L * 1.3 }} />
        <path className="kxh-wave kxh-wave2" d={p.w2} stroke="#7FA6FF" style={{ '--L': p.L * 1.3 }} />
        <circle ref={orb} r="16" fill="url(#kxOrb)" style={{ opacity: 0 }} />
        <g transform={`translate(${p.a.x} ${p.a.y})`}>
          <g className="kxh-eye">
            <circle r="46" fill="url(#kxOrb)" className="kxh-halo" />
            <path d="M-40 0 Q0 -30 40 0 Q0 24 -40 0Z" fill="#0B0F1E" stroke="url(#kxGold)" strokeWidth="5" />
            <circle cy="-1" r="12" fill="url(#kxLapis)" stroke="url(#kxGold)" strokeWidth="3" />
            <circle cy="-1" r="4.5" fill="#05070F" />
            <path d="M-12 14 L-15 34 M-2 16 Q8 36 22 30 Q28 24 20 21" fill="none" stroke="url(#kxGold)" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M-40 -11 Q0 -44 42 -14" fill="none" stroke="url(#kxGold)" strokeWidth="4" strokeLinecap="round" />
          </g>
        </g>
        <g transform={`translate(${p.b.x} ${p.b.y})`}>
          {[0, 1, 2].map((i) => <circle key={i} className="kxh-ring" r="34" style={{ animationDelay: `${2.05 + i * 0.28}s` }} />)}
        </g>
      </svg>
      {!p.seat && <div className="kx-face kxh-face"><Face uid={cur.to} name={cur.toName} size={92} /></div>}
    </>
  )
}

// ===== ٢) مفتاح الحياة: مفتاح دهب بينزل ويلف كأنه بيفتح، فيتفتح إطار منوّر حوالين المستقبِل =====
function Ankh({ cur, Face }) {
  return (
    <div className="kx-stage">
      <Stage>
        <g className="kxa-rays">{Array.from({ length: 16 }, (_, i) => <path key={i} d="M150 200 L146 40 L154 40Z" fill="url(#kxGold)" opacity=".35" transform={`rotate(${i * 22.5} 150 200)`} />)}</g>
        <circle className="kxa-ring" cx="150" cy="200" r="78" fill="none" stroke="url(#kxGold)" strokeWidth="7" filter="url(#kxGlow)" />
        <circle className="kxa-ring kxa-ring2" cx="150" cy="200" r="90" fill="none" stroke="#3FE0D0" strokeWidth="2" strokeDasharray="4 8" />
        <g className="kxa-glyphs">{Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2, x = 150 + Math.cos(a) * 104, y = 200 + Math.sin(a) * 104
          return <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}><g className="kxa-g" style={{ animationDelay: `${2.1 + i * 0.07}s` }}>{i % 3 === 0 ? <path d="M0 -8 a4 5 0 1 1 .1 0 M-6 -1 h12 M0 -2 v12" fill="none" stroke="#FFE08A" strokeWidth="2.4" /> : i % 3 === 1 ? <circle r="4.5" fill="url(#kxTurq)" /> : <path d="M-5 0 L0 -6 L5 0 L0 6Z" fill="url(#kxLapis)" stroke="#FFE08A" strokeWidth="1" />}</g></g>
        })}</g>
        <g className="kxa-key" filter="url(#kxGlow)">
          <ellipse cx="150" cy="66" rx="17" ry="23" fill="none" stroke="url(#kxGold)" strokeWidth="11" />
          <rect x="114" y="86" width="72" height="13" rx="6" fill="url(#kxGold)" />
          <rect x="143" y="92" width="14" height="62" rx="6" fill="url(#kxGold)" />
          <circle cx="150" cy="66" r="5" fill="url(#kxTurq)" />
        </g>
      </Stage>
      <div className="kx-face kxa-face"><Face uid={cur.to} name={cur.toName} size={110} /></div>
    </div>
  )
}

// ===== ٣) موكب الكباش: تماثيل كباش دهب ماشية في موكب بين الأعمدة =====
function Ram() {
  return (
    <g>
      <rect x="-48" y="18" width="96" height="10" rx="2" fill="url(#kxCopper)" />
      <path d="M-40 18 L-36 -6 Q-24 -16 6 -12 Q22 -10 26 0 L30 18Z" fill="url(#kxGold)" />
      <path d="M-36 18 v-6 h10 v6 M10 18 v-8 h12 v8" fill="#B8860B" />
      <path d="M-40 4 Q-52 0 -50 14" fill="none" stroke="url(#kxGold)" strokeWidth="4" strokeLinecap="round" />
      <g className="kxr-head"><ellipse cx="32" cy="-18" rx="14" ry="12" fill="url(#kxGold)" /><path d="M40 -14 L52 -6 L42 -4Z" fill="url(#kxGold)" /><path d="M26 -22 a9 9 0 1 1 -4 12 a5 5 0 1 0 4 -6" fill="none" stroke="#7A4E08" strokeWidth="3.4" strokeLinecap="round" /><circle cx="38" cy="-22" r="1.8" fill="#0B0F1E" /><path d="M20 -30 Q32 -40 44 -30" fill="none" stroke="url(#kxTurq)" strokeWidth="2.4" /></g>
    </g>
  )
}
function Rams() {
  return (
    <div className="kx-stage kx-wide">
      <Stage>
        <circle cx="150" cy="120" r="60" fill="url(#kxOrb)" className="kxr-sun" />
        {[20, 80, 220, 280].map((x, i) => <g key={i} className="kxr-col" style={{ animationDelay: `${i * 0.08}s` }}><rect x={x - 11} y="90" width="22" height="170" fill="url(#kxCopper)" opacity=".55" /><path d={`M${x - 18} 90 Q${x} 70 ${x + 18} 90Z`} fill="url(#kxGold)" opacity=".7" /></g>)}
        <rect x="0" y="292" width="300" height="4" fill="url(#kxGoldH)" className="kxr-floor" />
        {[0, 1, 2, 3, 4].map((i) => <g key={i} className="kxr-walk" style={{ animationDelay: `${0.3 + i * 0.42}s` }}><g transform={`translate(0 ${262 - (i % 2) * 4})`}><Ram /></g></g>)}
      </Stage>
    </div>
  )
}

// ===== ٤) هرم بيتفتح: أجزاء الهرم بتتفصل وتكشف كنز منوّر =====
function Coins({ ms = 3200, delay = 1900 }) {
  const ref = useRef(null)
  useCanvas(ref, ms + delay, (ctx, el, W, H, st) => {
    if (el < delay) return
    if (!st.ps) st.ps = Array.from({ length: LOW ? 26 : 54 }, () => { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = 4 + Math.random() * 6; return { x: W / 2, y: H * 0.58, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 4 + Math.random() * 4, ro: Math.random() * 6 } })
    const life = Math.max(0, 1 - (el - delay) / ms)
    for (const p of st.ps) {
      p.vy += 0.18; p.x += p.vx; p.y += p.vy; p.ro += 0.2
      ctx.globalAlpha = life
      const g = ctx.createRadialGradient(p.x - 1, p.y - 1, 0, p.x, p.y, p.r)
      g.addColorStop(0, '#FFF6C8'); g.addColorStop(0.55, '#F2C14E'); g.addColorStop(1, '#8A5A0B')
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * Math.abs(Math.cos(p.ro)) + 0.8, 0, 0, Math.PI * 2); ctx.fill()
    }
  })
  return <canvas ref={ref} className="kx-canvas" />
}
function Pyramid() {
  return (
    <div className="kx-stage">
      <Stage>
        <g className="kxp-rays">{Array.from({ length: 12 }, (_, i) => <path key={i} d="M150 240 L140 60 L160 60Z" fill="url(#kxGold)" opacity=".4" transform={`rotate(${i * 30} 150 240)`} />)}</g>
        <circle cx="150" cy="240" r="70" fill="url(#kxOrb)" className="kxp-glow" />
        <g className="kxp-treasure">
          <path d="M118 238 Q118 222 150 222 Q182 222 182 238Z" fill="url(#kxCopper)" stroke="url(#kxGold)" strokeWidth="2" />
          <rect x="118" y="238" width="64" height="34" rx="3" fill="url(#kxCopper)" stroke="url(#kxGold)" strokeWidth="2" />
          <rect x="118" y="248" width="64" height="5" fill="url(#kxGold)" />
          <path d="M150 196 a8 10 0 1 1 .1 0 M138 210 h24 M150 208 v20" fill="none" stroke="url(#kxTurq)" strokeWidth="4.5" filter="url(#kxGlow)" />
        </g>
        <g className="kxp-build">
          <path className="kxp-cap" d="M150 80 L124 128 L176 128Z" fill="url(#kxGold)" />
          <path className="kxp-l" d="M124 132 L148 132 L148 300 L38 300Z" fill="url(#kxGold)" />
          <path className="kxp-r" d="M152 132 L176 132 L262 300 L152 300Z" fill="url(#kxCopper)" />
          <path className="kxp-crack" d="M150 82 L150 300 M124 130 L176 130" stroke="#FFF6D0" strokeWidth="3" filter="url(#kxGlow)" />
          <path d="M70 250 H230 M90 212 H210 M108 172 H192" stroke="#7A4E08" strokeWidth="1.4" opacity=".55" className="kxp-lines" />
        </g>
      </Stage>
      <Coins />
    </div>
  )
}

// ===== ٥) خريطة كيميت: النيل بيرسم مصر من الجنوب للشمال والمدن بتنوّر عليه =====
const CITIES = [['أسوان', 186, 318, 2.3], ['الأقصر', 196, 262, 2.6], ['أسيوط', 170, 206, 2.9], ['الجيزة', 156, 128, 3.15], ['القاهرة', 172, 120, 3.3], ['إسكندرية', 112, 72, 3.55], ['بورسعيد', 206, 66, 3.75]]
function KMap() {
  return (
    <div className="kx-stage">
      <Stage>
        <path className="kxm-land" pathLength="1" d="M30 74 L96 66 L150 60 L210 62 L256 64 L262 118 L246 158 L230 122 L216 110 L272 352 L30 352Z" fill="rgba(20,26,46,.85)" stroke="url(#kxGold)" strokeWidth="3" strokeLinejoin="round" />
        <path className="kxm-sea" d="M0 0 H300 V60 Q150 50 0 70Z" fill="url(#kxLapis)" opacity=".5" />
        <path className="kxm-nile" pathLength="1" d="M190 352 Q182 330 186 318 Q200 290 196 262 Q186 236 170 206 Q160 176 168 150 Q172 132 166 116 Q150 96 112 72 M166 116 Q186 92 206 66" fill="none" stroke="url(#kxTurq)" strokeWidth="5" strokeLinecap="round" filter="url(#kxGlow)" />
        <path className="kxm-giza" d="M142 132 L150 118 L158 132Z M150 132 L156 122 L162 132Z" fill="url(#kxGold)" />
        {CITIES.map(([n, x, y, d]) => (
          <g key={n} className="kxm-city" style={{ animationDelay: `${d}s` }}>
            <circle cx={x} cy={y} r="13" fill="url(#kxOrb)" />
            <circle cx={x} cy={y} r="4" fill="#FFE08A" />
            <text x={x + (x > 180 ? 10 : -10)} y={y + 4} textAnchor={x > 180 ? 'start' : 'end'} className="kxm-t">{n}</text>
          </g>
        ))}
      </Stage>
    </div>
  )
}

// ===== ٦) حنطور القاهرة: حنطور ملكي معدّي بين فوانيس وشبابيك قديمة بتنوّر =====
function Wheel({ x, y, r, cls = '' }) {
  return <g transform={`translate(${x} ${y})`}><g className={`kxt-wheel ${cls}`}><circle r={r} fill="none" stroke="url(#kxGold)" strokeWidth="3.5" />{[0, 30, 60, 90, 120, 150].map((a) => <path key={a} d={`M0 ${-r} V${r}`} stroke="url(#kxGold)" strokeWidth="1.6" transform={`rotate(${a})`} />)}<circle r="3.5" fill="url(#kxGold)" /></g></g>
}
function Hantour() {
  return (
    <div className="kx-stage kx-wide">
      <Stage>
        {[30, 120, 210].map((x, i) => (
          <g key={x}>
            <rect x={x} y="70" width="60" height="96" rx="4" fill="#1A1208" stroke="url(#kxCopper)" strokeWidth="3" />
            <rect className="kxh-win" style={{ animationDelay: `${0.4 + i * 0.5}s` }} x={x + 5} y="75" width="50" height="86" fill="#FFB547" />
            <path d={`M${x + 5} 95 H${x + 55} M${x + 5} 118 H${x + 55} M${x + 5} 141 H${x + 55} M${x + 20} 75 V161 M${x + 40} 75 V161`} stroke="#3A2410" strokeWidth="3" />
            <path d={`M${x - 4} 70 Q${x + 30} 46 ${x + 64} 70Z`} fill="url(#kxCopper)" />
          </g>
        ))}
        {[60, 150, 240].map((x, i) => (
          <g key={x} className="kxh-lamp" style={{ transformOrigin: `${x}px 0px`, animationDelay: `${i * 0.2}s` }}>
            <path d={`M${x} 0 V30`} stroke="url(#kxGold)" strokeWidth="1.5" />
            <path d={`M${x - 9} 30 L${x + 9} 30 L${x + 6} 52 L${x - 6} 52Z`} fill="url(#kxCopper)" />
            <circle cx={x} cy="41" r="16" fill="url(#kxOrb)" opacity=".8" />
          </g>
        ))}
        <rect x="0" y="318" width="300" height="3" fill="url(#kxGoldH)" />
        <g className="kxh-cart">
          <g transform="translate(0 0)">
            <g className="kxh-horse">
              <ellipse cx="40" cy="262" rx="34" ry="16" fill="#E8D5B0" />
              <path d="M8 258 Q-2 230 6 214 L-10 206 L-6 196 L14 200 Q24 222 24 250Z" fill="#E8D5B0" />
              <path d="M2 204 Q10 190 22 206" fill="none" stroke="#B3261E" strokeWidth="5" />
              <circle cx="-2" cy="203" r="2" fill="#0B0F1E" />
              <path d="M70 258 Q86 262 84 286" fill="none" stroke="#D9C59A" strokeWidth="5" strokeLinecap="round" />
              <g className="kxh-legA"><path d="M18 272 V316 M58 272 V316" stroke="#E8D5B0" strokeWidth="7" strokeLinecap="round" /></g>
              <g className="kxh-legB"><path d="M30 272 V316 M68 272 V316" stroke="#CDB98F" strokeWidth="7" strokeLinecap="round" /></g>
              <path d="M24 252 H66" stroke="url(#kxGold)" strokeWidth="4" />
            </g>
            <path d="M74 262 L104 270" stroke="url(#kxGold)" strokeWidth="3" />
            <path d="M104 230 Q140 196 196 214 L196 280 L104 280Z" fill="url(#kxLapis)" stroke="url(#kxGold)" strokeWidth="3" />
            <path d="M104 230 Q150 180 210 208" fill="none" stroke="url(#kxGold)" strokeWidth="5" />
            <path d="M112 246 H188" stroke="url(#kxTurq)" strokeWidth="3" />
            <circle cx="150" cy="260" r="5" fill="url(#kxGold)" />
            <Wheel x={174} y={290} r={28} />
            <Wheel x={116} y={302} r={16} />
          </g>
        </g>
      </Stage>
    </div>
  )
}

// ===== ٧) توك توك فرعوني: لازوردي بعين حورس دهب، ماشي بنطّة وسايب وراه أثر نجوم =====
function Tuktuk() {
  const g = useRef(null)
  const cv = useRef(null)
  const pos = useRef({ x: -200, y: 0 })
  useEffect(() => {
    let raf = 0
    const t0 = performance.now()
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / 4600)
      const x = -120 + k * 560
      const y = Math.sin(k * Math.PI * 6) * 6 - Math.sin(k * Math.PI) * 50
      pos.current = { x, y, k }
      if (g.current) g.current.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.cos(k * Math.PI * 6) * 2).toFixed(2)} 60 300)`)
      if (t - t0 < 4700) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  useCanvas(cv, 5600, (ctx, el, W, H, st) => {
    // نفس حسابات الـ SVG (viewBox ٣٠٠×٤٠٠ في النص) علشان النجوم تطلع من ورا التوك توك بالظبط
    const s = Math.min(W / 300, H / 400), ox = (W - 300 * s) / 2, oy = (H - 400 * s) / 2
    st.ps = st.ps || []
    const p = pos.current
    if (el < 4600) for (let i = 0; i < (LOW ? 1 : 2); i++) st.ps.push({ x: ox + (p.x + 10) * s, y: oy + (p.y + 296 + (Math.random() - 0.5) * 18) * s, vx: -1 - Math.random() * 1.5, vy: (Math.random() - 0.5) * 1.2, r: 2 + Math.random() * 4, life: 1, c: Math.random() < 0.6 ? '#FFE08A' : '#3FE0D0' })
    for (let i = st.ps.length - 1; i >= 0; i--) {
      const q = st.ps[i]
      q.x += q.vx; q.y += q.vy; q.life -= 0.012
      if (q.life <= 0) { st.ps.splice(i, 1); continue }
      ctx.globalAlpha = q.life; ctx.fillStyle = q.c; star4(ctx, q.x, q.y, q.r)
    }
  })
  return (
    <div className="kx-stage kx-wide">
      <canvas ref={cv} className="kx-canvas" />
      <Stage>
        <path d="M0 330 Q75 312 150 330 T300 330" fill="none" stroke="url(#kxGoldH)" strokeWidth="3" opacity=".7" />
        <g ref={g} transform="translate(-200 0)">
          <path d="M14 312 L18 262 Q22 236 50 232 L106 232 Q126 236 128 266 L132 312Z" fill="url(#kxLapis)" stroke="url(#kxGold)" strokeWidth="3" />
          <path d="M16 234 Q70 216 128 234" fill="none" stroke="url(#kxGold)" strokeWidth="7" />
          <path d="M22 230 l6 -6 6 6 6 -6 6 6 6 -6 6 6 6 -6 6 6 6 -6 6 6 6 -6 6 6 6 -6 6 6 6 -6" fill="none" stroke="#FFE08A" strokeWidth="1.6" />
          <path d="M96 244 L120 244 Q124 262 122 274 L96 274Z" fill="rgba(143,255,234,.35)" stroke="url(#kxGold)" strokeWidth="2" />
          <path d="M34 262 Q52 250 70 262 Q52 272 34 262Z" fill="#0B0F1E" stroke="url(#kxGold)" strokeWidth="2.4" />
          <circle cx="52" cy="261" r="5" fill="url(#kxTurq)" />
          <path d="M40 268 L38 280 M48 270 Q54 282 62 278" fill="none" stroke="url(#kxGold)" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="130" cy="284" r="5" fill="#FFF6C8" filter="url(#kxGlow)" />
          <Wheel x={36} y={316} r={15} cls="kxt-fast" />
          <Wheel x={112} y={316} r={15} cls="kxt-fast" />
        </g>
      </Stage>
    </div>
  )
}

// ===== ٨) طبلة المولد: طبلة مزخرفة بتدق (بصوتها لو صوت الهدايا شغال) والزينة بتنزل معاها =====
const BEATS = [0.9, 1.35, 1.8, 2.05, 2.3, 2.9, 3.35]
function drum(ac, at, low) {
  const o = ac.createOscillator(), g = ac.createGain()
  o.type = 'sine'; o.frequency.setValueAtTime(low ? 150 : 320, at); o.frequency.exponentialRampToValueAtTime(low ? 55 : 160, at + 0.18)
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(low ? 0.5 : 0.25, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + (low ? 0.35 : 0.14))
  o.connect(g).connect(ac.destination); o.start(at); o.stop(at + 0.4)
}
function Tabla() {
  useEffect(() => {
    if (LITE || !soundOn()) return undefined
    let ac
    try { ac = new (window.AudioContext || window.webkitAudioContext)() } catch { return undefined }
    const t = ac.currentTime + 0.05
    BEATS.forEach((b, i) => drum(ac, t + b, i % 3 === 0))
    return () => { try { ac.close() } catch { /* خلاص */ } }
  }, [])
  const flags = (y, n, off) => Array.from({ length: n }, (_, i) => { const x = off + i * (300 / n); return <path key={i} d={`M${x} ${y} L${x + 300 / n} ${y} L${x + 150 / n} ${y + 22}Z`} fill={['#E9B23A', '#1FB5A8', '#2747B8', '#B8642A', '#B3261E'][i % 5]} /> })
  return (
    <div className="kx-stage">
      <Stage>
        <g className="kxb-zeina"><path d="M0 18 Q150 52 300 18" fill="none" stroke="url(#kxGold)" strokeWidth="1.5" />{flags(20, 9, 0)}</g>
        <g className="kxb-zeina kxb-zeina2"><path d="M0 62 Q150 96 300 62" fill="none" stroke="url(#kxGold)" strokeWidth="1.5" />{flags(64, 8, 10)}</g>
        <g className="kxb-moon"><path d="M262 120 a20 20 0 1 1 -10 -34 a16 16 0 1 0 10 34Z" fill="url(#kxGold)" /><path d="M234 104 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z" fill="#FFE08A" /></g>
        {BEATS.map((b, i) => <circle key={i} className="kxb-ring" cx="150" cy="182" r="70" style={{ animationDelay: `${b}s` }} />)}
        <g className="kxb-drum" style={{ '--b': BEATS.length }}>
          <ellipse cx="150" cy="182" rx="74" ry="18" fill="#F1E3C4" stroke="url(#kxGold)" strokeWidth="5" />
          <path d="M76 182 Q78 250 128 274 L120 340 L180 340 L172 274 Q222 250 224 182 Q150 204 76 182Z" fill="url(#kxCopper)" stroke="url(#kxGold)" strokeWidth="3" />
          <path d="M84 212 Q150 240 216 212" fill="none" stroke="url(#kxTurq)" strokeWidth="7" />
          <path d="M98 236 l8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8" fill="none" stroke="url(#kxGold)" strokeWidth="3" />
          {[110, 130, 150, 170, 190].map((x) => <circle key={x} cx={x} cy={226 - Math.abs(150 - x) * 0.12} r="4" fill="url(#kxLapis)" stroke="#FFE08A" strokeWidth="1" />)}
          <ellipse cx="150" cy="340" rx="34" ry="8" fill="url(#kxGold)" />
        </g>
      </Stage>
    </div>
  )
}

// ===== ٩) فانوس خان الخليلي: فانوس نحاس بيلف وبيرمي نقوش منوّرة على الحيطان =====
function Lantern() {
  const stars = []
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, d = 110 + (i % 2) * 40; stars.push([150 + Math.cos(a) * d, 200 + Math.sin(a) * d * 1.15, 10 + (i % 3) * 5]) }
  return (
    <div className="kx-stage">
      <Stage>
        <g className="kxl-proj">
          {stars.map(([x, y, r], i) => <path key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} d={`M0 ${-r} L${r * 0.3} ${-r * 0.3} L${r} 0 L${r * 0.3} ${r * 0.3} L0 ${r} L${-r * 0.3} ${r * 0.3} L${-r} 0 L${-r * 0.3} ${-r * 0.3}Z M${-r * 0.7} ${-r * 0.7} L${r * 0.7} ${r * 0.7} M${r * 0.7} ${-r * 0.7} L${-r * 0.7} ${r * 0.7}`} fill={i % 3 === 0 ? 'rgba(63,224,208,.55)' : i % 3 === 1 ? 'rgba(127,166,255,.5)' : 'rgba(255,214,110,.6)'} stroke="rgba(255,224,138,.6)" strokeWidth="1" />)}
        </g>
        <circle cx="150" cy="214" r="88" fill="url(#kxOrb)" className="kxl-glow" />
        <g className="kxl-swing">
          <path d="M150 0 V70" stroke="url(#kxGold)" strokeWidth="2.5" />
          <circle cx="150" cy="74" r="8" fill="none" stroke="url(#kxGold)" strokeWidth="3" />
          <path d="M112 118 Q150 64 188 118Z" fill="url(#kxCopper)" stroke="url(#kxGold)" strokeWidth="2" />
          <rect x="106" y="118" width="88" height="12" rx="3" fill="url(#kxGold)" />
          <clipPath id="kxlBody"><path d="M108 130 L100 256 L150 290 L200 256 L192 130Z" /></clipPath>
          <path d="M108 130 L100 256 L150 290 L200 256 L192 130Z" fill="#1A1208" />
          <g clipPath="url(#kxlBody)"><g className="kxl-panels">{Array.from({ length: 8 }, (_, i) => (
            <g key={i} transform={`translate(${70 + i * 40} 0)`}>
              <rect x="0" y="130" width="34" height="160" fill={['url(#kxTurq)', 'url(#kxLapis)', '#E9A23A', '#B3261E'][i % 4]} opacity=".85" />
              <path d="M17 150 l8 10 -8 10 -8 -10z M17 200 l8 10 -8 10 -8 -10z M17 246 l6 8 -6 8 -6 -8z" fill="#1A1208" opacity=".7" />
              <rect x="34" y="130" width="6" height="160" fill="url(#kxCopper)" />
            </g>
          ))}</g></g>
          <path d="M108 130 L100 256 L150 290 L200 256 L192 130Z" fill="none" stroke="url(#kxGold)" strokeWidth="3" />
          <path d="M126 290 L174 290 L150 320Z" fill="url(#kxGold)" />
        </g>
      </Stage>
    </div>
  )
}

// ===== ١٠) ستارة الخيامية: قماش خيامية ملوّن بينزل وبعدين بيتفتح كستارة على المستقبِل =====
function Khayamiya({ cur, Face }) {
  return (
    <div className="kx-stage">
      <div className="kx-face kxk-face"><Face uid={cur.to} name={cur.toName} size={104} /><b>✨ {cur.toName}</b></div>
      <Stage cls="kxk-svg">
        <defs>
          <pattern id="kxkPat" width="50" height="50" patternUnits="userSpaceOnUse">
            <rect width="50" height="50" fill="#14100A" />
            <path d="M25 3 L47 25 L25 47 L3 25Z" fill="#B3261E" />
            <path d="M25 11 L39 25 L25 39 L11 25Z" fill="#1FB5A8" />
            <path d="M25 18 L32 25 L25 32 L18 25Z" fill="#E9B23A" />
            <path d="M0 0 L8 0 L0 8Z M50 0 L42 0 L50 8Z M0 50 L8 50 L0 42Z M50 50 L42 50 L50 42Z" fill="#2747B8" />
            <circle cx="25" cy="25" r="2.5" fill="#14100A" />
          </pattern>
        </defs>
        <g className="kxk-drop">
          <g className="kxk-l"><path d="M0 0 H152 V400 H0Z" fill="url(#kxkPat)" /><path d="M150 0 V400" stroke="url(#kxGold)" strokeWidth="4" /><path d="M0 380 H152" stroke="url(#kxGold)" strokeWidth="6" /></g>
          <g className="kxk-r"><path d="M148 0 H300 V400 H148Z" fill="url(#kxkPat)" /><path d="M150 0 V400" stroke="url(#kxGold)" strokeWidth="4" /><path d="M148 380 H300" stroke="url(#kxGold)" strokeWidth="6" /></g>
        </g>
        <g className="kxk-top"><rect x="0" y="0" width="300" height="34" fill="#B3261E" /><path d={Array.from({ length: 12 }, (_, i) => `M${i * 25} 34 Q${i * 25 + 12.5} 54 ${i * 25 + 25} 34`).join(' ')} fill="#B3261E" stroke="url(#kxGold)" strokeWidth="2.5" /><path d="M0 12 H300" stroke="url(#kxGold)" strokeWidth="3" /><path d="M0 24 H300" stroke="#1FB5A8" strokeWidth="3" strokeDasharray="10 6" /></g>
      </Stage>
    </div>
  )
}

// ===== ١١) قهوة على النيل: بخار الفنجان بيطلع ويتحوّل لمركب صغير بيعدّي على النيل =====
function Coffee() {
  return (
    <div className="kx-stage">
      <Stage>
        <circle cx="230" cy="96" r="30" fill="url(#kxOrb)" className="kxc-sun" />
        <g className="kxc-nile"><path d="M0 186 Q40 176 80 186 T160 186 T240 186 T320 186 V214 H0Z" fill="url(#kxLapis)" opacity=".75" /><path d="M0 192 Q40 182 80 192 T160 192 T240 192 T320 192" fill="none" stroke="#3FE0D0" strokeWidth="2" /></g>
        {[[136, 0], [150, 0.25], [164, 0.5]].map(([x, d], i) => <path key={i} className="kxc-steam" style={{ animationDelay: `${0.5 + d}s` }} d={`M${x} 276 Q${x - 14} 254 ${x} 236 Q${x + 14} 216 ${x} 196 Q${x - 10} 180 ${x + 2} 164`} fill="none" stroke="#F1EADB" strokeWidth="6" strokeLinecap="round" />)}
        <g className="kxc-boat">
          <g className="kxc-bob">
            <path d="M130 186 Q150 198 180 186 L176 178 L134 178Z" fill="url(#kxCopper)" stroke="url(#kxGold)" strokeWidth="1.5" />
            <path d="M156 178 V112" stroke="url(#kxGold)" strokeWidth="2.5" />
            <path d="M156 112 Q186 140 186 174 L140 174Z" fill="#F4EEDD" stroke="url(#kxGold)" strokeWidth="1.5" />
            <path d="M156 116 L132 170" stroke="url(#kxGold)" strokeWidth="1.5" />
          </g>
        </g>
        <path d="M98 290 H202 Q202 346 150 346 Q98 346 98 290Z" fill="#F4EEDD" stroke="url(#kxGold)" strokeWidth="4" />
        <path d="M108 312 Q150 324 192 312" fill="none" stroke="url(#kxTurq)" strokeWidth="5" />
        <path d="M120 326 l5 -5 5 5 5 -5 5 5 5 -5 5 5 5 -5 5 5 5 -5 5 5 5 -5 5 5" fill="none" stroke="url(#kxGold)" strokeWidth="1.8" />
        <path d="M202 300 Q232 300 226 320 Q222 334 196 330" fill="none" stroke="url(#kxGold)" strokeWidth="5" />
        <ellipse cx="150" cy="290" rx="52" ry="9" fill="#3A1F0C" stroke="url(#kxGold)" strokeWidth="2" />
        <ellipse cx="150" cy="356" rx="80" ry="12" fill="url(#kxGold)" />
      </Stage>
    </div>
  )
}

// ===== ١٢) المرآة الزمنية: مرآة دهب بتتفتح على مشهد مصري قديم، وبعدين بتتقفل =====
function Mirror() {
  return (
    <div className="kx-stage">
      <Stage>
        <g className="kxo-mirror">
          <clipPath id="kxoClip"><ellipse cx="150" cy="200" rx="96" ry="132" /></clipPath>
          <ellipse cx="150" cy="200" rx="96" ry="132" fill="#C9D2E0" />
          <g clipPath="url(#kxoClip)">
            <g className="kxo-scene">
              <rect x="40" y="60" width="220" height="280" fill="url(#kxLapis)" />
              <rect x="40" y="170" width="220" height="80" fill="#E99A3A" opacity=".55" />
              <circle cx="190" cy="190" r="26" fill="#FFD36A" className="kxo-sun" />
              <path d="M40 260 L100 176 L160 260Z" fill="#C88A2A" /><path d="M100 176 L160 260 L130 260Z" fill="#8A5A0B" />
              <path d="M140 260 L190 196 L240 260Z" fill="#D9A040" /><path d="M190 196 L240 260 L214 260Z" fill="#9A6A1A" />
              <rect x="40" y="260" width="220" height="80" fill="#0E4D6E" />
              <path d="M40 272 Q80 266 120 272 T200 272 T280 272" fill="none" stroke="#3FE0D0" strokeWidth="2" />
              <g transform="translate(70 222)"><path d="M0 40 V8" stroke="#3A2410" strokeWidth="4" /><path d="M0 8 Q-14 2 -20 10 M0 8 Q14 2 20 10 M0 8 Q-8 -4 -16 -2 M0 8 Q8 -4 16 -2" fill="none" stroke="#2E7D4A" strokeWidth="4" strokeLinecap="round" /></g>
              <g className="kxo-felucca"><path d="M90 300 Q105 308 124 300 L120 294 L94 294Z" fill="#3A2410" /><path d="M108 294 V258 Q124 274 124 292Z" fill="#F4EEDD" /></g>
            </g>
            <ellipse className="kxo-silver" cx="150" cy="200" rx="96" ry="132" fill="url(#kxoSilver)" />
            <path className="kxo-shine" d="M60 60 L110 60 L40 340 L-10 340Z" fill="rgba(255,255,255,.35)" />
          </g>
          <linearGradient id="kxoSilver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F5F7FB" /><stop offset=".5" stopColor="#AEB8C8" /><stop offset="1" stopColor="#E6EAF2" /></linearGradient>
          <ellipse cx="150" cy="200" rx="96" ry="132" fill="none" stroke="url(#kxGold)" strokeWidth="12" filter="url(#kxGlow)" />
          <ellipse cx="150" cy="200" rx="106" ry="142" fill="none" stroke="url(#kxCopper)" strokeWidth="3" strokeDasharray="2 7" />
          <path d="M118 66 Q150 20 182 66 Q150 52 118 66Z" fill="url(#kxGold)" />
          <circle cx="150" cy="44" r="7" fill="url(#kxTurq)" />
          <path d="M132 334 Q150 372 168 334" fill="url(#kxGold)" />
          <ellipse cx="150" cy="350" rx="10" ry="7" fill="url(#kxLapis)" />
        </g>
      </Stage>
    </div>
  )
}

// ===== ١٣) كنز رشيد: صندوق أثري بيتفتح وبتطلع منه رموز منوّرة =====
const GLYPHS = [
  ['M0 -12 a6 8 0 1 1 .1 0 M-10 -2 h20 M0 -3 v18', '#FFE08A'], // عنخ
  ['M-12 0 Q0 -16 12 0 Q0 10 -12 0Z M0 -4 a3 3 0 1 1 .1 0', '#3FE0D0'], // عين
  ['M-8 -10 h16 v4 h-16z M-8 -2 h16 v4 h-16z M-3 2 v14 h6 v-14', '#7FA6FF'], // جد
  ['M0 -12 a8 7 0 1 1 -.1 0Z M-12 -2 L-4 2 M12 -2 L4 2 M-10 10 L-3 5 M10 10 L3 5', '#E9B23A'], // جعران
  ['M-12 10 L0 -12 L12 10Z M-6 10 L0 -1 L6 10', '#FFE08A'], // هرم
  ['M0 -14 L3 -4 L13 -4 L5 2 L8 12 L0 6 L-8 12 L-5 2 L-13 -4 L-3 -4Z', '#3FE0D0'], // نجمة سبا
]
function Rashid() {
  return (
    <div className="kx-stage">
      <Stage>
        <path className="kxs-beam" d="M110 236 L60 0 L240 0 L190 236Z" fill="url(#kxOrb)" />
        {GLYPHS.map(([d, c], i) => {
          const x = 70 + i * 32, y = 90 + (i % 2) * 40
          return <g key={i} style={{ '--tx': `${x - 150}px`, '--ty': `${y - 230}px`, animationDelay: `${1.5 + i * 0.16}s` }} className="kxs-glyph"><g transform="translate(150 230) scale(1.5)"><path d={d} fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round" filter="url(#kxGlow)" /></g></g>
        })}
        <g className="kxs-tablet"><rect x="122" y="196" width="56" height="40" rx="5" fill="#2A2A30" stroke="url(#kxGold)" strokeWidth="1.5" /><path d="M128 205 H172 M128 211 H168 M128 217 H172 M128 223 H164 M128 229 H170" stroke="#FFE08A" strokeWidth="1.2" strokeDasharray="3 2" /></g>
        <rect x="84" y="236" width="132" height="76" rx="6" fill="url(#kxCopper)" stroke="url(#kxGold)" strokeWidth="3" />
        <rect x="84" y="256" width="132" height="9" fill="url(#kxGold)" />
        <path d="M100 236 V312 M200 236 V312" stroke="url(#kxGold)" strokeWidth="4" />
        <rect x="136" y="248" width="28" height="30" rx="4" fill="url(#kxGold)" /><circle cx="150" cy="262" r="4" fill="#0B0F1E" />
        {[96, 204].map((x) => [246, 300].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.5" fill="#FFE08A" />))}
        <g className="kxs-lid">
          <path d="M84 236 Q84 204 150 204 Q216 204 216 236Z" fill="url(#kxCopper)" stroke="url(#kxGold)" strokeWidth="3" />
          <path d="M100 236 Q100 214 104 210 M200 236 Q200 214 196 210" stroke="url(#kxGold)" strokeWidth="4" fill="none" />
          <path d="M118 218 l8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6" fill="none" stroke="url(#kxTurq)" strokeWidth="2.4" />
        </g>
      </Stage>
    </div>
  )
}

// ===== ١٤) نجوم سقارة: نجوم بتتجمّع وترسم هرم سقارة المدرّج، وبعدين تنزل شهب دهب =====
function stepPyramid(n) {
  // حدود هرم زوسر: ٦ درجات
  const pts = [], steps = 6, base = 230, top = 60, y0 = 300, h = 34
  const outline = []
  for (let i = 0; i < steps; i++) { const w = base - (base - top) * (i / (steps - 1)); outline.push([150 - w / 2, y0 - i * h], [150 - w / 2, y0 - (i + 1) * h]) }
  for (let i = steps - 1; i >= 0; i--) { const w = base - (base - top) * (i / (steps - 1)); outline.push([150 + w / 2, y0 - (i + 1) * h], [150 + w / 2, y0 - i * h]) }
  outline.push([150 - base / 2, y0])
  let len = 0
  const segs = outline.slice(1).map((p, i) => { const a = outline[i]; const l = Math.hypot(p[0] - a[0], p[1] - a[1]); len += l; return [a, p, l] })
  for (let k = 0; k < n; k++) {
    let d = (k / n) * len
    for (const [a, b, l] of segs) { if (d <= l) { pts.push([a[0] + (b[0] - a[0]) * (d / l), a[1] + (b[1] - a[1]) * (d / l)]); break } d -= l }
  }
  return pts
}
function Saqqara() {
  const ref = useRef(null)
  useCanvas(ref, 5600, (ctx, el, W, H, st) => {
    const s = Math.min(W / 300, H / 400), ox = (W - 300 * s) / 2, oy = (H - 400 * s) / 2
    if (!st.ps) {
      const tg = stepPyramid(LOW ? 60 : 96)
      st.ps = tg.map(([x, y]) => ({ sx: Math.random() * 300, sy: Math.random() * 280, tx: x, ty: y, tw: Math.random() * 6, d: Math.random() * 0.4, mvx: -(3 + Math.random() * 3), mvy: 4 + Math.random() * 3, trail: [] }))
    }
    const e = el / 1000
    for (const p of st.ps) {
      let x, y, a = 1
      if (e < 1) { x = p.sx; y = p.sy; a = Math.min(1, e * 2) * (0.5 + 0.5 * Math.sin(e * 10 + p.tw)) }
      else if (e < 2.6) { const k = Math.min(1, Math.max(0, (e - 1 - p.d) / 1.2)); const q = 1 - (1 - k) ** 3; x = p.sx + (p.tx - p.sx) * q; y = p.sy + (p.ty - p.sy) * q }
      else if (e < 3.4) { x = p.tx; y = p.ty }
      else { const k = e - 3.4 - p.d * 1.5; if (k < 0) { x = p.tx; y = p.ty } else { x = p.tx + p.mvx * k * 60; y = p.ty + p.mvy * k * 60; a = Math.max(0, 1 - k / 1.6) } }
      const X = ox + x * s, Y = oy + y * s
      if (e >= 3.4) { p.trail.push([X, Y]); if (p.trail.length > 12) p.trail.shift() }
      if (p.trail.length > 1) {
        const g = ctx.createLinearGradient(p.trail[0][0], p.trail[0][1], X, Y)
        g.addColorStop(0, 'rgba(233,178,58,0)'); g.addColorStop(1, `rgba(255,232,150,${a})`)
        ctx.strokeStyle = g; ctx.lineWidth = 2.4 * s; ctx.beginPath(); ctx.moveTo(p.trail[0][0], p.trail[0][1]); ctx.lineTo(X, Y); ctx.stroke()
      }
      ctx.globalAlpha = a
      ctx.fillStyle = e > 2.4 && e < 3.6 ? '#FFF1B0' : '#FFE08A'
      star4(ctx, X, Y, (e > 2.5 && e < 3.4 ? 4.2 : 3) * s)
      ctx.globalAlpha = 1
    }
    if (e > 2.5 && e < 3.6) {
      ctx.globalAlpha = Math.sin(((e - 2.5) / 1.1) * Math.PI) * 0.6
      ctx.strokeStyle = '#E9B23A'; ctx.lineWidth = 1.2 * s; ctx.beginPath()
      st.ps.forEach((p, i) => { const X = ox + p.tx * s, Y = oy + p.ty * s; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y) }); ctx.closePath(); ctx.stroke()
      ctx.globalAlpha = 1
    }
  })
  return <div className="kx-stage"><canvas ref={ref} className="kx-canvas" /></div>
}

// ===== ١٥) عروسة المولد: عروسة بمراوح ورق ملوّنة بتلف، وحواليها حلاوة وزينة المولد =====
function Fan({ r, colors, n = 14 }) {
  return Array.from({ length: n }, (_, i) => {
    const a0 = Math.PI + (i / n) * Math.PI, a1 = Math.PI + ((i + 1) / n) * Math.PI
    return <path key={i} d={`M0 0 L${(Math.cos(a0) * r).toFixed(1)} ${(Math.sin(a0) * r).toFixed(1)} A${r} ${r} 0 0 1 ${(Math.cos(a1) * r).toFixed(1)} ${(Math.sin(a1) * r).toFixed(1)}Z`} fill={colors[i % colors.length]} stroke="#FFE08A" strokeWidth=".8" />
  })
}
function Aroussa() {
  const sweets = ['M-8 -4 h16 v8 h-16z', 'M0 -7 a7 7 0 1 1 -.1 0Z', 'M-6 -8 L6 -8 L0 8Z', 'M-7 0 Q0 -10 7 0 Q0 10 -7 0Z']
  return (
    <div className="kx-stage">
      <Stage>
        <g className="kxd-orbit" style={{ transformOrigin: '150px 200px' }}>{Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2, x = 150 + Math.cos(a) * 126, y = 200 + Math.sin(a) * 126
          return <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}><g className="kxd-sweet" style={{ animationDelay: `${0.6 + i * 0.08}s` }}><path d={sweets[i % 4]} fill={['url(#kxGold)', '#B3261E', 'url(#kxTurq)', 'url(#kxLapis)'][i % 4]} stroke="#FFE08A" strokeWidth="1" /></g></g>
        })}</g>
        <g className="kxd-doll">
          <g transform="translate(150 196)"><g className="kxd-fan1"><Fan r={112} colors={['#B3261E', '#E9B23A', '#1FB5A8', '#2747B8']} n={18} /></g></g>
          <g transform="translate(150 196)"><g className="kxd-fan2"><Fan r={82} colors={['#1FB5A8', '#FFF1B0', '#B8642A']} n={14} /></g></g>
          <g transform="translate(150 196)"><g className="kxd-fan1"><Fan r={54} colors={['#E9B23A', '#B3261E']} n={10} /></g></g>
          <path d="M150 170 L104 330 L196 330Z" fill="url(#kxLapis)" stroke="url(#kxGold)" strokeWidth="3" />
          <path d="M132 232 H168 M124 262 H176 M116 292 H184" stroke="url(#kxGold)" strokeWidth="4" />
          <path d="M120 300 l6 -8 6 8 6 -8 6 8 6 -8 6 8 6 -8 6 8 6 -8 6 8" fill="none" stroke="#3FE0D0" strokeWidth="2" />
          <circle cx="150" cy="150" r="24" fill="#F6D7B8" stroke="url(#kxGold)" strokeWidth="3" />
          <circle cx="142" cy="148" r="2.4" fill="#2A1A0A" /><circle cx="158" cy="148" r="2.4" fill="#2A1A0A" />
          <path d="M143 160 Q150 166 157 160" fill="none" stroke="#B3261E" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="138" cy="156" r="3.5" fill="#F29A8A" opacity=".7" /><circle cx="162" cy="156" r="3.5" fill="#F29A8A" opacity=".7" />
          <path d="M126 136 L132 112 L142 128 L150 106 L158 128 L168 112 L174 136Z" fill="url(#kxGold)" stroke="#8A5A0B" strokeWidth="1.5" />
          <circle cx="150" cy="118" r="4" fill="url(#kxTurq)" />
        </g>
      </Stage>
      <div className="kxd-conf">{Array.from({ length: LOW ? 12 : 24 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: ['#E9B23A', '#1FB5A8', '#B3261E', '#2747B8', '#FFF1B0'][i % 5], animationDelay: `${0.8 + (i % 8) * 0.22}s`, animationDuration: `${2.4 + (i % 4) * 0.4}s` }} />)}</div>
    </div>
  )
}

const ANIMS = { horus: Horus, ankh: Ankh, rams: Rams, pyramid: Pyramid, map: KMap, hantour: Hantour, tuktuk: Tuktuk, tabla: Tabla, lantern: Lantern, khayamiya: Khayamiya, coffee: Coffee, mirror: Mirror, rashid: Rashid, saqqara: Saqqara, aroussa: Aroussa }

// «تقليل الحركة»/جهاز ضعيف: كارت ثابت بالأيقونة والاسم بيظهر ويختفي بهدوء
function Still({ g }) {
  return <div className="kx-still"><img src={g.img} alt="" /></div>
}

export default function KemetFX({ g, cur, Face }) {
  const A = LITE ? null : ANIMS[g.anim]
  return (
    <div className={`kx kx-${g.anim} ${LITE ? 'kx-lite' : ''}`} style={{ '--kx-ms': `${g.ms}ms` }} aria-hidden="true">
      <div className="kx-dim" />
      {A ? <A cur={cur} Face={Face} /> : <Still g={g} />}
      <div className="kx-title"><b>{g.name}</b><small>✦ أسرار كيميت · من {cur.fromName} لـ {cur.toName}</small></div>
    </div>
  )
}
