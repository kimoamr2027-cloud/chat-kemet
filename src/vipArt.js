// 👑 قطع VIP من لوحة الأدمن (إطار/موجة/فقاعة/شارة لكل مستوى): القايمة المنشورة بتتحمّل مرة واحدة
// ولو فيه قطعة منشورة لمستوى معيّن بتتعرض بدل الأصلية، ولو اتخفت بترجع الأصلية لوحدها
import { useSyncExternalStore } from 'react'
import { pb, live } from './pb/client.js'
import { cpuKeyer, cropOf, seek, trimOf } from './chroma.js'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
let map = {}
let byId = {}   // 🎁 قطع الأعضاء (مستوى 0): كل قطعة برقمها
let started = false
const subs = new Set()
const emit = () => subs.forEach((f) => f())
const urlOf = (r, f) => (f ? pb.files.getURL({ id: r.id, collectionId: r.collectionId, collectionName: 'vip_art' }, f) : '')

export function loadVipArt() {
  if (!IS_PB) return Promise.resolve()
  return pb.collection('vip_art').getFullList({ filter: "status = 'published'", requestKey: null }).then((rows) => {
    const m = {}, b = {}
    for (const r of rows) {
      const a = { id: r.id, level: r.level, piece: r.piece, name: r.name, url: urlOf(r, r.art), poster: urlOf(r, r.poster), cfg: r.cfg || {} }
      if (r.level > 0) m[`${r.level}:${r.piece}`] = a
      else b[r.id] = a
    }
    map = m; byId = b
    emit()
  }).catch(() => { /* القطع الأصلية فاضلة شغالة */ })
}
function start() {
  if (started || !IS_PB) return
  started = true
  let soon = null
  loadVipArt()
  live('vip_art', '*', () => { clearTimeout(soon); soon = setTimeout(loadVipArt, 800) })
}
const subscribe = (f) => { start(); subs.add(f); return () => subs.delete(f) }
// القطعة المنشورة للمستوى ده (أو null = الأصلية)
export const vipArtOf = (level, piece) => (start(), map[`${level}:${piece}`] || null)
export function useVipArt(level, piece) {
  useSyncExternalStore(subscribe, () => map, () => map)
  return map[`${level}:${piece}`] || null
}

// 🎁 قطعة عضو (id = ca-<رقم القطعة>) — null لو مش موجودة أو اتخفت (العضو بيرجع للشكل العادي)
export const isMemberArt = (id) => typeof id === 'string' && id.startsWith('ca-')
export function useMemberArt(id) {
  useSyncExternalStore(subscribe, () => byId, () => byId)
  return isMemberArt(id) ? byId[id.slice(3)] || null : null
}
// اسم قطعة العضو (للحقيبة) — بيحتاج useMemberArts علشان يتحدّث
export function useMemberArts() { return useSyncExternalStore(subscribe, () => byId, () => byId) }
export const memberArtName = (arts, id) => { const a = isMemberArt(id) && arts[id.slice(3)]; return a ? `✨ ${a.name || 'قطعة خاصة'}` : '' }

// ───────── تحويل فيديو بخلفية خضرا لصورة متحركة خفيفة (sprite) — في اللوحة بس ─────────
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const toBlob = (cv, q = 0.85) => new Promise((res) => cv.toBlob((b) => res(b), 'image/webp', q))

// فتحة الإطار: من نص الصورة بنمشي يمين/شمال/فوق/تحت لحد ما نخبط في الإطار
export function findOpening(cv) {
  const { width: w, height: h } = cv, px = cv.getContext('2d').getImageData(0, 0, w, h).data
  const A = (x, y) => px[(y * w + x) * 4 + 3]
  const cx = w >> 1, cy = h >> 1
  if (A(cx, cy) > 60) return null
  let l = cx, r = cx, t = cy, b = cy
  while (l > 0 && A(l - 1, cy) <= 60) l--
  while (r < w - 1 && A(r + 1, cy) <= 60) r++
  while (t > 0 && A(cx, t - 1) <= 60) t--
  while (b < h - 1 && A(cx, b + 1) <= 60) b++
  if (r - l < w * 0.15 || b - t < h * 0.15) return null
  const f = (v) => Math.round(v * 10000) / 10000
  return [f(l / w), f(t / h), f((r - l + 1) / w), f((b - t + 1) / h)]
}

// opts: { fps, size (أطول ضلع للفريم), still (فريم واحد في ثانية معينة), onProgress }
// بيرجع { blob, poster, cfg: { kind, cols, rows, n, fps, fw, fh, o } }
export async function buildSprite(video, key, opts = {}) {
  const fps = opts.fps || 10, size = opts.size || 256
  const dur = video.duration || 1
  const [a, b] = trimOf(key, dur)
  const times = []
  if (opts.still != null) times.push(Math.min(b - 0.05, Math.max(a, opts.still)))
  // عدد الفريمات مضاعف ٨ (الصفوف كاملة، علشان الحركة ماتعديش على خانات فاضية)
  else { let n = Math.max(2, Math.min(96, Math.round((b - a) * fps))); if (n > 8) n = Math.round(n / 8) * 8; for (let i = 0; i < n; i++) times.push(a + (i / n) * (b - a)) }
  // ١) نشيل الخلفية من كل فريم (من غير تنعيم أطراف علشان الأجنحة والتاج مايتقطعوش)
  const work = canvas(1, 1), keyer = cpuKeyer(work, { max: 480, fade: false })
  const frames = []
  const t0 = video.currentTime
  for (let i = 0; i < times.length; i++) {
    await seek(video, times[i])
    keyer.draw(video, key)
    const c = canvas(work.width, work.height); c.getContext('2d').drawImage(work, 0, 0)
    frames.push(c)
    opts.onProgress?.((i + 1) / times.length)
  }
  await seek(video, t0)
  // ٢) المستطيل اللي فيه حاجة في أي فريم (بنقص الفاضي حواليه)
  const W = work.width, H = work.height
  let x0 = W, y0 = H, x1 = -1, y1 = -1
  for (const c of frames) {
    const px = c.getContext('2d').getImageData(0, 0, W, H).data
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (px[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  if (x1 < x0) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1 }
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02)
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad + 1); y1 = Math.min(H - 1, y1 + pad + 1)
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, sc = size / Math.max(bw, bh)
  const fw = Math.max(16, Math.round(bw * sc)), fh = Math.max(16, Math.round(bh * sc))
  // ٣) نرصّ الفريمات في صورة واحدة (٨ في الصف)
  const n = frames.length, cols = Math.min(8, n), rows = Math.ceil(n / cols)
  const sheet = canvas(fw * cols, fh * rows), sx = sheet.getContext('2d')
  sx.imageSmoothingQuality = 'high'
  frames.forEach((c, i) => sx.drawImage(c, x0, y0, bw, bh, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh))
  // الفريم اللي في النص: للصورة المصغّرة ولفتحة الإطار
  const mid = canvas(fw, fh); mid.getContext('2d').drawImage(frames[n >> 1], x0, y0, bw, bh, 0, 0, fw, fh)
  const blob = await toBlob(sheet, 0.82)
  const poster = await toBlob(mid, 0.9)
  // لو المتصفح مابيعملش webp (بيرجع png) بنكمّل عادي
  return { blob, poster, mid, cfg: { kind: n > 1 ? 'sprite' : 'img', cols, rows, n, fps, fw, fh, o: findOpening(mid) || [0.25, 0.25, 0.5, 0.5] } }
}
export { cropOf }
