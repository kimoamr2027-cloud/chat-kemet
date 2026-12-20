import { EYE_L_UP, EYE_L_LOW, EYE_R_UP, EYE_R_LOW } from './vision.js'
import { IRIS_COLORS } from './looks.js'

const eyes = [
  { center: 468, rim: [469, 470, 471, 472], lids: [...EYE_L_UP, ...[...EYE_L_LOW].reverse()], corners: [33, 133], aperture: [159, 145] },
  { center: 473, rim: [474, 475, 476, 477], lids: [...EYE_R_UP, ...[...EYE_R_LOW].reverse()], corners: [263, 362], aperture: [386, 374] },
]
const amount = (n) => Math.max(0, Math.min(100, Number(n) || 0)) / 100

export function drawExtraMakeup(ctx, landmarks, width, height, fx) {
  const point = (id) => {
    const p = landmarks[id]
    return Number.isFinite(p?.x) && Number.isFinite(p?.y) ? { x: p.x * width, y: p.y * height } : null
  }
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const lens = amount(fx.iris)
  const highlight = amount(fx.highlight)
  if (lens) {
    const color = (IRIS_COLORS.find(([id]) => id === fx.irisC) || IRIS_COLORS[0])[1]
    for (const eye of eyes) {
      const center = point(eye.center)
      const rim = eye.rim.map(point)
      const lids = eye.lids.map(point)
      const [a, b] = eye.corners.map(point)
      const [upper, lower] = eye.aperture.map(point)
      if (!center || !a || !b || !upper || !lower || rim.some((p) => !p) || lids.some((p) => !p)) continue
      const span = distance(a, b)
      if (span < 4 || distance(upper, lower) < span * 0.1) continue
      const radius = Math.min(span * 0.24, rim.reduce((total, p) => total + distance(center, p), 0) / rim.length)
      if (radius < 1) continue
      ctx.save()
      try {
        ctx.beginPath()
        lids.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))
        ctx.closePath()
        ctx.clip()
        ctx.globalAlpha = lens * 0.45
        const ring = ctx.createRadialGradient(center.x, center.y, radius * 0.35, center.x, center.y, radius)
        ring.addColorStop(0, color + '00')
        ring.addColorStop(0.35, color)
        ring.addColorStop(0.8, color)
        ring.addColorStop(1, color + '00')
        ctx.fillStyle = ring
        ctx.fillRect(center.x - radius, center.y - radius, radius * 2, radius * 2)
      } finally { ctx.restore() }
    }
  }
  if (highlight) {
    const left = point(234)
    const right = point(454)
    if (!left || !right) return
    const widthOfFace = distance(left, right)
    if (widthOfFace < 12) return
    ctx.save()
    try {
      ctx.globalCompositeOperation = 'screen'
      ctx.globalAlpha = highlight * 0.23
      for (const [id, scale] of [[50, 0.11], [280, 0.11], [168, 0.045]]) {
        const p = point(id)
        if (!p) continue
        const r = widthOfFace * scale
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
        glow.addColorStop(0, 'rgba(255,235,218,0.9)')
        glow.addColorStop(1, 'rgba(255,235,218,0)')
        ctx.fillStyle = glow
        ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2)
      }
    } finally { ctx.restore() }
  }
}
