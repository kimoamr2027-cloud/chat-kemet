// 🎭 طبقة المؤثرات فوق الفيديو (Canvas 2D): حاجات بتتلبس على الوش، جزيئات (قلوب/نجوم/ورد/تلج/مطر…)، إطارات، ولعبة الوش
// كل الرسومات هنا مرسومة بالكود (مفيش صور أو أصول من برّه)

const TAU = Math.PI * 2

// ===== أشكال أساسية =====
function heart(c, x, y, s, color) {
  c.save(); c.translate(x, y); c.scale(s / 32, s / 32); c.beginPath()
  c.moveTo(0, 10); c.bezierCurveTo(-18, -4, -14, -20, 0, -10); c.bezierCurveTo(14, -20, 18, -4, 0, 10); c.closePath()
  c.fillStyle = color; c.fill(); c.restore()
}
function star(c, x, y, s, color, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot); c.beginPath()
  for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.42 : s; const a = i * TAU / 10 - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
  c.closePath(); c.fillStyle = color; c.fill(); c.restore()
}
function flower(c, x, y, s, color, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = color
  for (let i = 0; i < 5; i++) { c.rotate(TAU / 5); c.beginPath(); c.ellipse(0, -s * 0.5, s * 0.32, s * 0.52, 0, 0, TAU); c.fill() }
  c.fillStyle = '#FFE070'; c.beginPath(); c.arc(0, 0, s * 0.28, 0, TAU); c.fill(); c.restore()
}

// ===== حاجات على الوش =====
// الإحداثيات بوحدة «المسافة بين العينين» والأصل في نص المسافة بين العينين، ومتلفّة مع ميل الوش
export const STICKERS = [
  ['glasses', '👓', 'نضارة'], ['sun', '🕶', 'نضارة شمس'], ['hearts', '😍', 'نضارة قلوب'], ['cap', '🧢', 'كاب'],
  ['party', '🥳', 'طرطور'], ['cat', '🐱', 'ودان قطة'], ['bunny', '🐰', 'ودان أرنب'], ['horns', '😈', 'قرون'],
  ['stache', '🥸', 'شنب'], ['crown', '👑', 'تاج'], ['halo', '😇', 'هالة'], ['wings', '🪽', 'جناحات'],
]
function lens(c, x, color, frame, tint) {
  c.beginPath(); c.ellipse(x, 0, 0.42, 0.32, 0, 0, TAU)
  if (tint) { c.fillStyle = tint; c.fill() }
  c.lineWidth = 0.07; c.strokeStyle = frame; c.stroke()
}
const DRAW = {
  glasses: (c) => { lens(c, -0.5, 0, '#1b1b1b'); lens(c, 0.5, 0, '#1b1b1b'); c.beginPath(); c.moveTo(-0.08, -0.05); c.quadraticCurveTo(0, -0.14, 0.08, -0.05); c.stroke() },
  sun: (c) => { lens(c, -0.5, 0, '#111', 'rgba(15,15,25,.86)'); lens(c, 0.5, 0, '#111', 'rgba(15,15,25,.86)'); c.beginPath(); c.moveTo(-0.08, -0.06); c.lineTo(0.08, -0.06); c.stroke()
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-0.62, -0.1, 0.1, 0.05, -0.5, 0, TAU); c.fill(); c.beginPath(); c.ellipse(0.38, -0.1, 0.1, 0.05, -0.5, 0, TAU); c.fill() },
  hearts: (c) => { heart(c, -0.5, 0.05, 0.75, 'rgba(240,40,90,.9)'); heart(c, 0.5, 0.05, 0.75, 'rgba(240,40,90,.9)'); c.strokeStyle = '#b0103e'; c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.12, -0.05); c.lineTo(0.12, -0.05); c.stroke() },
  cap: (c) => { c.fillStyle = '#d33'; c.beginPath(); c.ellipse(0, -1.25, 1.25, 0.85, 0, Math.PI, TAU); c.fill(); c.fillStyle = '#a11'; c.beginPath(); c.ellipse(-0.2, -1.22, 1.5, 0.22, 0.05, 0, TAU); c.fill()
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -2.05, 0.1, 0, TAU); c.fill() },
  party: (c) => { c.save(); c.translate(0.25, -1.4); c.rotate(0.18); c.beginPath(); c.moveTo(-0.55, 0.2); c.lineTo(0, -1.6); c.lineTo(0.55, 0.2); c.closePath()
    const g = c.createLinearGradient(-0.5, 0, 0.5, 0); g.addColorStop(0, '#7b3fe4'); g.addColorStop(1, '#ff4fa3'); c.fillStyle = g; c.fill()
    for (let i = 0; i < 4; i++) { c.fillStyle = ['#ffd84a', '#5be3ff', '#fff', '#ffd84a'][i]; c.beginPath(); c.arc(-0.25 + i * 0.15, -0.2 - i * 0.35, 0.07, 0, TAU); c.fill() }
    c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(0, -1.65, 0.16, 0, TAU); c.fill(); c.restore() },
  cat: (c) => { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.45, -1.35); c.lineTo(s * 1.05, -2.35); c.lineTo(s * 1.25, -1.05); c.closePath(); c.fillStyle = '#3a2c2a'; c.fill()
    c.beginPath(); c.moveTo(s * 0.65, -1.35); c.lineTo(s * 1.03, -2.0); c.lineTo(s * 1.12, -1.25); c.closePath(); c.fillStyle = '#f4a3b8'; c.fill() }
    c.strokeStyle = 'rgba(30,20,20,.8)'; c.lineWidth = 0.035; for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(s * 0.35, 0.95 + i * 0.08); c.lineTo(s * 1.15, 0.85 + i * 0.18); c.stroke() }
    c.fillStyle = '#f07a9a'; c.beginPath(); c.ellipse(0, 0.78, 0.12, 0.08, 0, 0, TAU); c.fill() },
  bunny: (c) => { for (const s of [-1, 1]) { c.save(); c.translate(s * 0.55, -2.1); c.rotate(s * 0.15); c.fillStyle = '#f5f1ee'; c.beginPath(); c.ellipse(0, 0, 0.33, 1.05, 0, 0, TAU); c.fill()
    c.fillStyle = '#f6b3c6'; c.beginPath(); c.ellipse(0, 0.05, 0.17, 0.8, 0, 0, TAU); c.fill(); c.restore() } },
  horns: (c) => { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.35, -1.25); c.quadraticCurveTo(s * 0.55, -2.2, s * 1.05, -2.35); c.quadraticCurveTo(s * 0.8, -1.9, s * 0.85, -1.2); c.closePath()
    const g = c.createLinearGradient(0, -2.3, 0, -1.2); g.addColorStop(0, '#ff3b2f'); g.addColorStop(1, '#8a0f12'); c.fillStyle = g; c.fill() } },
  stache: (c) => { c.fillStyle = '#2a1a12'; c.beginPath(); c.moveTo(0, 0.98); c.bezierCurveTo(-0.25, 0.82, -0.55, 0.85, -0.78, 1.08); c.bezierCurveTo(-0.6, 1.02, -0.4, 1.12, 0, 1.08)
    c.bezierCurveTo(0.4, 1.12, 0.6, 1.02, 0.78, 1.08); c.bezierCurveTo(0.55, 0.85, 0.25, 0.82, 0, 0.98); c.fill() },
  crown: (c) => { c.beginPath(); c.moveTo(-0.95, -1.25); c.lineTo(-1.05, -2.15); c.lineTo(-0.5, -1.65); c.lineTo(0, -2.35); c.lineTo(0.5, -1.65); c.lineTo(1.05, -2.15); c.lineTo(0.95, -1.25); c.closePath()
    const g = c.createLinearGradient(0, -2.3, 0, -1.25); g.addColorStop(0, '#fff3a8'); g.addColorStop(0.5, '#f2c14e'); g.addColorStop(1, '#a8741a'); c.fillStyle = g; c.fill()
    c.strokeStyle = '#7a520f'; c.lineWidth = 0.04; c.stroke(); for (const [x, col] of [[-0.55, '#e0245e'], [0, '#1da1f2'], [0.55, '#17bf63']]) { c.fillStyle = col; c.beginPath(); c.arc(x, -1.45, 0.11, 0, TAU); c.fill() } },
  halo: (c, t) => { c.save(); c.shadowColor = '#fff4b0'; c.shadowBlur = 0.4; c.strokeStyle = `rgba(255,236,140,${0.75 + 0.2 * Math.sin(t * 3)})`; c.lineWidth = 0.13
    c.beginPath(); c.ellipse(0, -2.25, 0.95, 0.28, 0, 0, TAU); c.stroke(); c.restore() },
  wings: (c, t) => { const f = Math.sin(t * 4) * 0.08; for (const s of [-1, 1]) { c.save(); c.translate(s * 1.5, 1.6); c.rotate(s * (0.25 + f)); c.fillStyle = 'rgba(255,255,255,.88)'
    for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(s * (0.35 + i * 0.32), -0.4 - i * 0.18, 0.55 - i * 0.07, 0.24, s * (0.6 + i * 0.12), 0, TAU); c.fill() } c.restore() } },
}

// ===== جزيئات =====
const COLORS = ['#ff4f81', '#ffd84a', '#5be3ff', '#8dff6a', '#c07bff', '#ff9248']
export const WEATHER = [['', '⭕', 'من غير'], ['snow', '❄️', 'تلج'], ['rain', '🌧', 'مطر'], ['confetti', '🎊', 'كونفيتي'], ['bubbles', '🫧', 'فقاعات'], ['smoke', '🌫', 'دخان'], ['storm', '⚡', 'برق'], ['fire', '🔥', 'نار'], ['gold', '🪙', 'دهب بيقع'], ['hearts', '💕', 'قلوب']]
export const FRAMES = [['', '⭕', 'من غير'], ['neon', '🟪', 'نيون'], ['flowers', '🌸', 'ورد'], ['gold', '🟨', 'دهب']]

export function makeOverlay() {
  let parts = []
  let flash = 0
  let score = 0, items = [], gameOn = false
  const add = (p) => { if (parts.length < 260) parts.push(p) }
  const R = Math.random
  const spawnWeather = (kind, w, h) => {
    const n = { snow: 2, rain: 6, confetti: 2, bubbles: 0.5, smoke: 0.4, storm: 4, fire: 3, gold: 1.2, hearts: 0.6 }[kind] || 0
    for (let i = 0; i < n; i++) if (R() < n / Math.ceil(n)) {
      if (kind === 'snow') add({ k: 'snow', x: R() * w, y: -10, vx: (R() - 0.5) * 0.6, vy: 0.8 + R() * 1.2, s: 2 + R() * 3, life: 400 })
      if (kind === 'rain' || kind === 'storm') add({ k: 'rain', x: R() * w * 1.1, y: -20, vx: -1.5, vy: 11 + R() * 5, s: 10 + R() * 10, life: 120 })
      if (kind === 'confetti') add({ k: 'conf', x: R() * w, y: -10, vx: (R() - 0.5) * 1.5, vy: 1.5 + R() * 2, s: 4 + R() * 4, r: R() * TAU, vr: (R() - 0.5) * 0.3, c: COLORS[(R() * 6) | 0], life: 400 })
      if (kind === 'bubbles') add({ k: 'bub', x: R() * w, y: h + 20, vx: 0, vy: -(0.8 + R()), s: 8 + R() * 16, ph: R() * TAU, life: 600 })
      if (kind === 'smoke') add({ k: 'smoke', x: R() * w, y: h + 30, vx: (R() - 0.5) * 0.4, vy: -(0.4 + R() * 0.5), s: 40 + R() * 50, life: 500, a: 0 })
      if (kind === 'fire') add({ k: 'fire', x: R() * w, y: h + 5, vx: (R() - 0.5) * 0.6, vy: -(2 + R() * 3), s: 10 + R() * 14, life: 40 + R() * 30, max: 70 })
      if (kind === 'gold') add({ k: 'coin', x: R() * w, y: -12, vx: (R() - 0.5) * 0.5, vy: 2 + R() * 2.5, s: 6 + R() * 5, r: R() * TAU, life: 400 })
      if (kind === 'hearts') add({ k: 'heart', x: R() * w, y: h + 10, vx: (R() - 0.5) * 0.6, vy: -(1 + R()), s: 12 + R() * 14, c: COLORS[(R() * 2) | 0], life: 500 })
    }
    if (kind === 'storm' && R() < 0.006) flash = 1
  }
  const burst = (kind, x, y, n = 14, scale = 1) => {
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, sp = (1.5 + R() * 3.5) * scale
      const base = { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2 * scale, life: 70 + R() * 40, g: 0.06 }
      if (kind === 'hearts') add({ ...base, k: 'heart', s: (10 + R() * 14) * scale, c: R() < 0.5 ? '#ff3d71' : '#ff8fb1' })
      else if (kind === 'stars') add({ ...base, k: 'star', s: (6 + R() * 8) * scale, c: R() < 0.5 ? '#ffe066' : '#fff' , r: R() * TAU })
      else if (kind === 'flowers') add({ ...base, k: 'flower', s: (8 + R() * 10) * scale, c: ['#ff7eb3', '#ffb3d1', '#c792ff'][(R() * 3) | 0], r: R() * TAU })
      else if (kind === 'confetti') add({ ...base, k: 'conf', s: (4 + R() * 4) * scale, r: R() * TAU, vr: (R() - 0.5) * 0.3, c: COLORS[(R() * 6) | 0] })
      else if (kind === 'coins') add({ ...base, k: 'coin', s: (6 + R() * 5) * scale, r: R() * TAU })
    }
  }
  const bigHeart = (x, y) => add({ k: 'big', x, y, vx: 0, vy: -0.6, s: 20, life: 70 })

  const drawParts = (c, w, h) => {
    const next = []
    for (const p of parts) {
      p.life--; if (p.life <= 0 || p.y > h + 60 || p.y < -80 || p.x < -60 || p.x > w + 60) continue
      p.vy += p.g || 0; p.x += p.vx; p.y += p.vy; if (p.vr) p.r += p.vr
      c.globalAlpha = Math.min(1, p.life / 25)
      if (p.k === 'snow') { c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(p.x + Math.sin(p.y / 30) * 6, p.y, p.s, 0, TAU); c.fill() }
      else if (p.k === 'rain') { c.strokeStyle = 'rgba(190,215,255,.6)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + p.vx * 1.5, p.y + p.s); c.stroke() }
      else if (p.k === 'conf') { c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore() }
      else if (p.k === 'bub') { p.x += Math.sin((p.ph += 0.05)) * 0.6; c.strokeStyle = 'rgba(200,240,255,.75)'; c.lineWidth = 1.5; c.beginPath(); c.arc(p.x, p.y, p.s, 0, TAU); c.stroke()
        c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(p.x - p.s * 0.35, p.y - p.s * 0.35, p.s * 0.22, 0, TAU); c.fill() }
      else if (p.k === 'smoke') { p.s += 0.3; const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s); g.addColorStop(0, 'rgba(220,220,230,.22)'); g.addColorStop(1, 'rgba(220,220,230,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.s, 0, TAU); c.fill() }
      else if (p.k === 'fire') { const f = p.life / p.max; const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s); g.addColorStop(0, `rgba(255,${(200 * f) | 0},60,.9)`); g.addColorStop(1, 'rgba(255,60,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.s, 0, TAU); c.fill() }
      else if (p.k === 'coin') { c.save(); c.translate(p.x, p.y); c.scale(Math.abs(Math.cos(p.r += 0.12)) + 0.15, 1); c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(0, 0, p.s, 0, TAU); c.fill(); c.strokeStyle = '#a8741a'; c.lineWidth = 1.5; c.stroke(); c.restore() }
      else if (p.k === 'heart') heart(c, p.x, p.y, p.s, p.c)
      else if (p.k === 'star') star(c, p.x, p.y, p.s, p.c, p.r)
      else if (p.k === 'flower') flower(c, p.x, p.y, p.s, p.c, p.r)
      else if (p.k === 'big') { p.s += 4; c.globalAlpha = Math.min(1, p.life / 30); heart(c, p.x, p.y, p.s, '#ff2e63') }
      next.push(p)
    }
    c.globalAlpha = 1
    parts = next
    if (flash > 0) { c.fillStyle = `rgba(235,240,255,${flash * 0.7})`; c.fillRect(0, 0, w, h)
      if (flash > 0.8) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); let x = w * (0.2 + R() * 0.6), y = 0; c.moveTo(x, y); while (y < h * 0.6) { x += (R() - 0.5) * 60; y += 30 + R() * 30; c.lineTo(x, y) } c.stroke() }
      flash -= 0.08 }
  }

  const drawFrame = (c, w, h, kind, t) => {
    if (!kind) return
    const m = Math.min(w, h) * 0.035
    c.save()
    if (kind === 'neon') { const hue = (t * 60) % 360; c.shadowBlur = m * 1.5; c.shadowColor = `hsl(${hue},100%,60%)`; c.strokeStyle = `hsl(${hue},100%,70%)`; c.lineWidth = m * 0.5
      c.beginPath(); if (c.roundRect) c.roundRect(m, m, w - 2 * m, h - 2 * m, m * 1.5); else c.rect(m, m, w - 2 * m, h - 2 * m); c.stroke() }
    if (kind === 'gold') { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#fff3a8'); g.addColorStop(0.5, '#c8922a'); g.addColorStop(1, '#fff3a8'); c.strokeStyle = g; c.lineWidth = m * 0.7
      c.strokeRect(m * 0.6, m * 0.6, w - m * 1.2, h - m * 1.2); c.lineWidth = m * 0.18; c.strokeRect(m * 1.5, m * 1.5, w - m * 3, h - m * 3)
      for (const [x, y] of [[m * 1.5, m * 1.5], [w - m * 1.5, m * 1.5], [m * 1.5, h - m * 1.5], [w - m * 1.5, h - m * 1.5]]) star(c, x, y, m * 0.9, '#f2c14e', t) }
    if (kind === 'flowers') { const n = 9; for (let i = 0; i < n; i++) { const f = i / (n - 1); for (const [x, y] of [[f * w, m], [f * w, h - m], [m, f * h], [w - m, f * h]]) flower(c, x, y, m * 1.1, ['#ff7eb3', '#ffb3d1', '#c792ff'][i % 3], t * 0.5 + i) } }
    c.restore()
  }

  // 🎮 لعبة الوش: حاجات بتنزل، والمضيف يمسكها بمناخيره (بيحرّك راسه)
  const drawGame = (c, w, h, nose) => {
    if (!gameOn) return
    if (R() < 0.035) items.push({ x: w * (0.1 + R() * 0.8), y: -20, vy: 2.5 + R() * 2.5, good: R() > 0.2 })
    const keep = []
    for (const it of items) {
      it.y += it.vy
      if (nose && Math.hypot(it.x - nose.x, it.y - nose.y) < w * 0.07) { if (it.good) { score++; burst('stars', it.x, it.y, 8) } else { score = Math.max(0, score - 2); flash = 0.5 } continue }
      if (it.y > h + 30) continue
      if (it.good) star(c, it.x, it.y, w * 0.035, '#ffe066', it.y / 40); else { c.fillStyle = '#333'; c.beginPath(); c.arc(it.x, it.y, w * 0.03, 0, TAU); c.fill(); c.fillStyle = '#f44'; c.fillRect(it.x - 2, it.y - w * 0.045, 4, w * 0.02) }
      keep.push(it)
    }
    items = keep
    c.font = `900 ${Math.round(w * 0.06)}px system-ui, sans-serif`; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 4
    c.strokeText(`⭐ ${score}`, w / 2, h * 0.16); c.fillText(`⭐ ${score}`, w / 2, h * 0.16)
  }

  return {
    burst, bigHeart,
    setGame: (on) => { gameOn = on; if (on) { score = 0; items = [] } },
    score: () => score,
    sticker: (c, id, a, t) => {
      const f = DRAW[id]; if (!f || !a) return
      c.save(); c.translate(a.x, a.y); c.rotate(a.ang); c.scale(a.u, a.u); f(c, t); c.restore()
    },
    draw: (c, w, h, st, t) => {
      if (st.weather) spawnWeather(st.weather, w, h)
      drawParts(c, w, h)
      drawFrame(c, w, h, st.frame, t)
      drawGame(c, w, h, st.nose)
    },
    busy: () => parts.length > 0 || flash > 0 || gameOn,
  }
}
