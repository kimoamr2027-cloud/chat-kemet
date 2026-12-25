// 🔍 حدود الرسمة الظاهرة في صورة الإطار (من غير الحواف الشفافة)
// بنرسم الصورة صغيرة مرة واحدة ونشوف أول/آخر بكسل مش شفاف — النتيجة بتتحفظ لكل رابط
// لو الصورة من سيرفر تاني ومش مسموح نقرأها، بنرجّع null والحساب بيعتبر الصورة كلها (أأمن: الإطار مايخبطش في اللي جنبه)
import { useEffect, useState } from 'react'

const cache = new Map()
const SIDE = 96

export function alphaBounds(data, w, h, cut = 24) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (data[(y * w + x) * 4 + 3] > cut) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  if (x1 < 0) return null
  return [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h]
}

export function scanBounds(url) {
  if (!url) return Promise.resolve(null)
  if (cache.has(url)) return cache.get(url)
  const p = new Promise((resolve) => {
    if (typeof Image === 'undefined' || typeof document === 'undefined') return resolve(null)
    const img = new Image()
    img.decoding = 'async'
    try { if (new URL(url, location.href).origin !== location.origin) img.crossOrigin = 'anonymous' } catch { /* رابط نسبي */ }
    img.onload = () => {
      try {
        const k = SIDE / Math.max(img.naturalWidth, img.naturalHeight)
        const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k))
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h
        const ctx = cv.getContext('2d', { willReadFrequently: true })
        ctx.drawImage(img, 0, 0, w, h)
        resolve(alphaBounds(ctx.getImageData(0, 0, w, h).data, w, h))
      } catch { resolve(null) }
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
  cache.set(url, p)
  return p
}

// بيرجّع [bounds, جاهز؟] — الإطار بيستنى القياس (مرة واحدة لكل صورة) علشان مايكبرش ويصغر قدام العضو
const done = new Map()
export function useFrameBounds(url) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (!url || done.has(url)) return
    let live = true
    scanBounds(url).then((r) => { done.set(url, r); if (live) tick((n) => n + 1) })
    return () => { live = false }
  }, [url])
  if (!url) return [null, true]
  return done.has(url) ? [done.get(url), true] : [null, false]
}
