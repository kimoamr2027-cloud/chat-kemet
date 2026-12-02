// ⚠️ متولّد من src/carromSim.js بـ tools/gen-carromlib.mjs — ماتعدّلش هنا
// 🎯 فيزيا الكيرم (ملف واحد للسيرفر والتطبيق — السيرفر بيحسب النتيجة الحقيقية، والتطبيق بيعيد نفس الحساب علشان يحرّك الضربة)
// مفيش sin/cos جوه المحاكاة (جمع وطرح وضرب وقسمة وجذر بس) علشان النتيجة تبقى هي هي على أي جهاز
// اللوح ١٠٠×١٠٠، الجيوب في الأركان
const BOARD = 100
const R_COIN = 2.3
const R_STRIKER = 3.1
const M_COIN = 1
const M_STRIKER = 1.8
const POCKET_R = 4.6
const POCKETS = [[4.2, 4.2], [95.8, 4.2], [4.2, 95.8], [95.8, 95.8]]
const BASE_Y = [83, 17] // خط ضرب اللاعب الأول (تحت) والتاني (فوق)
const BASE_X = [24, 76]
const VMAX = 4.2 // أقصى سرعة لكل خطوة
const SUB = 6 // خطوات صغيرة جوه كل خطوة (علشان مفيش حاجة تعدّي من جوه حاجة)
const FRICTION = 0.0055 // تباطؤ لكل خطوة صغيرة
const WALL = 0.72 // ارتداد الحيطة
const REST = 0.92 // ارتداد الخبطة بين حجرين
const MAX_STEPS = 2400

// الترصيصة الأولى: الملكة في النص، ٦ حواليها، و١٢ في الدايرة اللي بعدها (أبيض وأسود بالتبادل)
function initialCoins() {
  const out = [{ c: 'q', x: 50, y: 50 }]
  const d1 = R_COIN * 2.02, d2 = R_COIN * 4.04
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k
    out.push({ c: k % 2 ? 'b' : 'w', x: +(50 + d1 * Math.cos(a)).toFixed(3), y: +(50 + d1 * Math.sin(a)).toFixed(3) })
  }
  for (let k = 0; k < 12; k++) {
    const a = (Math.PI / 6) * k + Math.PI / 12
    out.push({ c: k % 2 ? 'w' : 'b', x: +(50 + d2 * Math.cos(a)).toFixed(3), y: +(50 + d2 * Math.sin(a)).toFixed(3) })
  }
  return out
}

// الضربة: coins = [{c,x,y,in}], shot = { x, y, dx, dy, p } → { coins, striker, potted:[index], strikerIn, frames? }
function simulate(coins, shot, onFrame) {
  const len = Math.sqrt(shot.dx * shot.dx + shot.dy * shot.dy) || 1
  const v = Math.max(0.05, Math.min(1, shot.p)) * VMAX
  const B = coins.map((c) => ({ c: c.c, x: c.x, y: c.y, vx: 0, vy: 0, r: R_COIN, m: M_COIN, in: !!c.in }))
  const S = { c: 's', x: shot.x, y: shot.y, vx: (shot.dx / len) * v, vy: (shot.dy / len) * v, r: R_STRIKER, m: M_STRIKER, in: false }
  const all = B.concat([S])
  const potted = []
  let steps = 0
  for (; steps < MAX_STEPS; steps++) {
    let moving = false
    for (let s = 0; s < SUB; s++) {
      for (const b of all) {
        if (b.in) continue
        b.x += b.vx / SUB; b.y += b.vy / SUB
        // احتكاك
        const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy)
        if (sp > 0) {
          const ns = Math.max(0, sp - FRICTION)
          b.vx = (b.vx / sp) * ns; b.vy = (b.vy / sp) * ns
        }
        // الجيوب
        for (const [px, py] of POCKETS) {
          const ddx = b.x - px, ddy = b.y - py
          if (ddx * ddx + ddy * ddy < POCKET_R * POCKET_R) { b.in = true; b.vx = 0; b.vy = 0; if (b !== S) potted.push(B.indexOf(b)); break }
        }
        if (b.in) continue
        // الحيطان
        if (b.x < b.r) { b.x = b.r; b.vx = -b.vx * WALL }
        if (b.x > BOARD - b.r) { b.x = BOARD - b.r; b.vx = -b.vx * WALL }
        if (b.y < b.r) { b.y = b.r; b.vy = -b.vy * WALL }
        if (b.y > BOARD - b.r) { b.y = BOARD - b.r; b.vy = -b.vy * WALL }
      }
      // الخبطات
      for (let i = 0; i < all.length; i++) {
        const a = all[i]
        if (a.in) continue
        for (let j = i + 1; j < all.length; j++) {
          const c = all[j]
          if (c.in) continue
          const dx = c.x - a.x, dy = c.y - a.y
          const rr = a.r + c.r
          const d2 = dx * dx + dy * dy
          if (d2 >= rr * rr || d2 === 0) continue
          const d = Math.sqrt(d2)
          const nx = dx / d, ny = dy / d
          // نفصلهم
          const over = (rr - d) / 2
          a.x -= nx * over; a.y -= ny * over; c.x += nx * over; c.y += ny * over
          const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny
          if (rv >= 0) continue
          const jimp = (-(1 + REST) * rv) / (1 / a.m + 1 / c.m)
          a.vx -= (jimp / a.m) * nx; a.vy -= (jimp / a.m) * ny
          c.vx += (jimp / c.m) * nx; c.vy += (jimp / c.m) * ny
        }
      }
    }
    for (const b of all) if (!b.in && (b.vx * b.vx + b.vy * b.vy) > 1e-5) { moving = true; break }
    if (onFrame) onFrame(all, steps)
    if (!moving) break
  }
  const r3 = (n) => Math.round(n * 1000) / 1000
  return {
    coins: B.map((b) => ({ c: b.c, x: r3(b.x), y: r3(b.y), in: b.in })),
    striker: { x: r3(S.x), y: r3(S.y), in: S.in },
    strikerIn: S.in, potted, steps,
  }
}

// مكان الحجر على خط الضرب فاضي؟
function strikerFree(coins, x, y) {
  for (const c of coins) {
    if (c.in) continue
    const dx = c.x - x, dy = c.y - y
    if (dx * dx + dy * dy < (R_COIN + R_STRIKER) * (R_COIN + R_STRIKER)) return false
  }
  return true
}

// مكان فاضي قريب من النص (لما حجر يرجع بغرامة أو الملكة ترجع)
function freeSpot(coins) {
  const pts = [[50, 50]]
  for (let ring = 1; ring < 8; ring++) for (let k = 0; k < 8 * ring; k++) pts.push([50 + ring * 2.4 * ((k % 3) - 1), 50 + ring * 2.4 * (((k / 3) | 0) % 3 - 1)])
  for (const [x, y] of pts) {
    if (coins.every((c) => c.in || (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y) >= 4 * R_COIN * R_COIN)) return [x, y]
  }
  return [50, 50]
}

module.exports = { BOARD, R_COIN, R_STRIKER, M_COIN, M_STRIKER, POCKET_R, POCKETS, BASE_Y, BASE_X, VMAX, initialCoins, simulate, strikerFree, freeSpot }
