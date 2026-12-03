// ⚠️ متولّد من src/poolSim.js بـ tools/gen-sharedlib.mjs — ماتعدّلش هنا
// 🎱 فيزيا البلياردو (٨ كور) — ملف واحد للسيرفر والتطبيق، من غير sin/cos جوه المحاكاة
// الترابيزة ٢٠٠×١٠٠، ٦ جيوب (٤ أركان + ٢ في نص الجنب الطويل)
const W = 200
const H = 100
const R = 2.9
const POCKETS = [[3, 3, 6.2], [100, 1.6, 5.4], [197, 3, 6.2], [3, 97, 6.2], [100, 98.4, 5.4], [197, 97, 6.2]]
const HEAD_X = 50 // خط الضربة الأولى (الكورة البيضا قبله)
const VMAX = 8
const SUB = 8
const FRICTION = 0.0034
const WALL = 0.78
const REST = 0.94
const MAX_STEPS = 3000
const SQ3 = 1.7320508075688772

// مثلث الكور: رأسه عند ١٥٠، والـ٨ في نص الصف التالت، والركنين اللي ورا واحدة سادة وواحدة مقلّمة
// order = ترتيب الكور في الخانات الـ١٥ (السيرفر بيخلطها)
function rack(order) {
  const out = [{ n: 0, x: 50, y: 50, in: false }]
  let k = 0
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i <= row; i++) {
      const x = 150 + row * R * SQ3 * 1.005
      const y = 50 + (i - row / 2) * R * 2.01
      out.push({ n: order[k++], x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, in: false })
    }
  }
  return out.sort((a, b) => a.n - b.n)
}
// ترتيب الخانات: الخانة ٤ = نص الصف التالت (الـ٨)، والخانات ١٠ و١٤ = ركنين الصف الأخير
function rackOrder(rand) {
  const solids = [1, 2, 3, 4, 5, 6, 7], stripes = [9, 10, 11, 12, 13, 14, 15]
  const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); const x = a[i]; a[i] = a[j]; a[j] = x } return a }
  mix(solids); mix(stripes)
  const flip = rand(2) === 1
  const c1 = flip ? stripes.pop() : solids.pop(), c2 = flip ? solids.pop() : stripes.pop()
  const rest = mix(solids.concat(stripes))
  const order = []
  for (let s = 0; s < 15; s++) order.push(s === 4 ? 8 : s === 10 ? c1 : s === 14 ? c2 : rest.pop())
  return order
}
const groupOf = (n) => (n === 8 ? 'e' : n >= 1 && n <= 7 ? 's' : n >= 9 ? 't' : '')

// الضربة: balls = [{n,x,y,in}] (الـ٠ البيضا)، shot = { x, y, dx, dy, p } (مكان البيضا + الاتجاه + القوة)
function simulate(balls, shot, onFrame) {
  const len = Math.sqrt(shot.dx * shot.dx + shot.dy * shot.dy) || 1
  const v = Math.max(0.05, Math.min(1, shot.p)) * VMAX
  const B = balls.map((b) => ({ n: b.n, x: b.x, y: b.y, vx: 0, vy: 0, in: !!b.in }))
  const cue = B.find((b) => b.n === 0)
  cue.x = shot.x; cue.y = shot.y; cue.in = false
  cue.vx = (shot.dx / len) * v; cue.vy = (shot.dy / len) * v
  const potted = []
  let first = -1, rails = 0, steps = 0
  for (; steps < MAX_STEPS; steps++) {
    for (let s = 0; s < SUB; s++) {
      for (const b of B) {
        if (b.in) continue
        b.x += b.vx / SUB; b.y += b.vy / SUB
        const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy)
        if (sp > 0) { const ns = Math.max(0, sp - FRICTION); b.vx = (b.vx / sp) * ns; b.vy = (b.vy / sp) * ns }
        for (const [px, py, pr] of POCKETS) {
          const ddx = b.x - px, ddy = b.y - py
          if (ddx * ddx + ddy * ddy < pr * pr) { b.in = true; b.vx = 0; b.vy = 0; potted.push(b.n); break }
        }
        if (b.in) continue
        if (b.x < R) { b.x = R; b.vx = -b.vx * WALL; rails++ }
        if (b.x > W - R) { b.x = W - R; b.vx = -b.vx * WALL; rails++ }
        if (b.y < R) { b.y = R; b.vy = -b.vy * WALL; rails++ }
        if (b.y > H - R) { b.y = H - R; b.vy = -b.vy * WALL; rails++ }
      }
      for (let i = 0; i < B.length; i++) {
        const a = B[i]
        if (a.in) continue
        for (let j = i + 1; j < B.length; j++) {
          const c = B[j]
          if (c.in) continue
          const dx = c.x - a.x, dy = c.y - a.y
          const d2 = dx * dx + dy * dy
          if (d2 >= 4 * R * R || d2 === 0) continue
          if (first < 0 && (a.n === 0 || c.n === 0)) first = a.n === 0 ? c.n : a.n
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d
          const over = (2 * R - d) / 2
          a.x -= nx * over; a.y -= ny * over; c.x += nx * over; c.y += ny * over
          const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny
          if (rv >= 0) continue
          const jimp = (-(1 + REST) * rv) / 2
          a.vx -= jimp * nx; a.vy -= jimp * ny; c.vx += jimp * nx; c.vy += jimp * ny
        }
      }
    }
    let moving = false
    for (const b of B) if (!b.in && (b.vx * b.vx + b.vy * b.vy) > 1e-5) { moving = true; break }
    if (onFrame) onFrame(B, steps)
    if (!moving) break
  }
  const r3 = (x) => Math.round(x * 1000) / 1000
  return { balls: B.map((b) => ({ n: b.n, x: r3(b.x), y: r3(b.y), in: b.in })), potted, first, cueIn: cue.in, rails, steps }
}

// مكان البيضا فاضي وجوه الترابيزة؟
function spotFree(balls, x, y) {
  if (x < R || x > W - R || y < R || y > H - R) return false
  for (const b of balls) {
    if (b.in || b.n === 0) continue
    const dx = b.x - x, dy = b.y - y
    if (dx * dx + dy * dy < 4 * R * R * 1.02) return false
  }
  return true
}

module.exports = { W, H, R, POCKETS, HEAD_X, VMAX, rack, rackOrder, groupOf, simulate, spotFree }
