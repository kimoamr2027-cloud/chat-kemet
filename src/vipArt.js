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

// 🐢 «وضع السرعة» في الغرفة: الإطارات المتحركة بتبان ثابتة
let calm = false
const calmSubs = new Set()
export const setArtCalm = (on) => { if (calm === !!on) return; calm = !!on; calmSubs.forEach((f) => f()) }
export const useArtCalm = () => useSyncExternalStore((f) => { calmSubs.add(f); return () => calmSubs.delete(f) }, () => calm, () => false)

export function loadVipArt() {
  if (!IS_PB) return Promise.resolve()
  return pb.collection('vip_art').getFullList({ filter: "status = 'published'", requestKey: null }).then((rows) => {
    const m = {}, b = {}
    for (const r of rows) {
      const a = { id: r.id, level: r.level, piece: r.piece, name: r.name, url: urlOf(r, r.art), poster: urlOf(r, r.poster), lite: urlOf(r, r.lite), cfg: r.cfg || {} }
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

// ⬛ خلفية سودا: الشفافية من نور البكسل (زي «screen»)، واللون بيترجع لأصله بالقسمة على الشفافية
// 🌑 أغلب فيديوهات الإطارات خلفيتها «غامقة» مش سودا خالص (رمادي/كحلي ~ ١٠٪ نور) + تراب صغير.
// لو الحد ثابت (٣٪) الخلفية دي بتفضل نص شفافة وبتتفتّح، فتبان مربع رمادي ورا الإطار.
// فبنقيس نور الخلفية من أطراف الفريم (مرة واحدة لكل فيديو) ونشيل اللي قدّه أو أقل منه.
export function bgFloorOf(px, w, h) {
  const bw = Math.max(2, Math.round(Math.min(w, h) * 0.04)), v = []
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    if (x >= bw && x < w - bw && y >= bw && y < h - bw) continue
    const i = (y * w + x) * 4
    v.push(Math.max(px[i], px[i + 1], px[i + 2]) / 255)
  }
  if (!v.length) return 0
  v.sort((a, b) => a - b)
  // ٩٠٪ من الأطراف (علشان لو حتة من الإطار لامسة الطرف ماتبوظش القياس)، ومن غير مبالغة
  return Math.min(0.3, v[Math.floor(v.length * 0.9)])
}
function lumaKeyer(cv, max = 480) {
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  let floor = null
  return {
    draw(video, cfg) {
      const vw0 = video.videoWidth, vh0 = video.videoHeight
      if (!vw0) return false
      const [l, t, r, b] = cropOf(cfg), sx = vw0 * l, sy = vh0 * t, vw = vw0 * (1 - l - r), vh = vh0 * (1 - t - b)
      const s = Math.min(1, max / vw), w = Math.max(1, Math.round(vw * s)), h = Math.max(1, Math.round(vh * s))
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(video, sx, sy, vw, vh, 0, 0, w, h)
      const im = ctx.getImageData(0, 0, w, h), px = im.data
      if (floor == null) floor = bgFloorOf(px, w, h)
      const cut = Math.max(0.03, floor > 0.02 ? floor + 0.04 : 0) + Math.min(0.6, cfg.edge || 0) * 0.3, soft = Math.max(0.05, 0.3 * (cfg.soft || 1))
      for (let i = 0; i < px.length; i += 4) {
        const mx = Math.max(px[i], px[i + 1], px[i + 2]) / 255
        const a = Math.min(1, Math.max(0, (mx - cut) / soft))
        const k = a > 0.004 ? 1 / Math.max(a, mx) : 0
        px[i] = Math.min(255, px[i] * k); px[i + 1] = Math.min(255, px[i + 1] * k); px[i + 2] = Math.min(255, px[i + 2] * k); px[i + 3] = a * 255
      }
      ctx.putImageData(im, 0, 0)
      return true
    },
  }
}
// ✨ من غير شيل خلفية: WebM شفاف (أو فيديو الإطار فيه شفافية أصلاً)
function rawKeyer(cv, max = 480) {
  const ctx = cv.getContext('2d')
  return {
    draw(video, cfg) {
      const vw0 = video.videoWidth, vh0 = video.videoHeight
      if (!vw0) return false
      const [l, t, r, b] = cropOf(cfg), sx = vw0 * l, sy = vh0 * t, vw = vw0 * (1 - l - r), vh = vh0 * (1 - t - b)
      const s = Math.min(1, max / vw), w = Math.max(1, Math.round(vw * s)), h = Math.max(1, Math.round(vh * s))
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(video, sx, sy, vw, vh, 0, 0, w, h)
      return true
    },
  }
}
export const KEY_BLACK = 'black', KEY_NONE = 'none'
const keyerFor = (cv, key) => (key.key === KEY_BLACK ? lumaKeyer(cv) : key.key === KEY_NONE ? rawKeyer(cv) : cpuKeyer(cv, { max: 480, fade: false }))

// خلط فريمين (للّف الناعم)
const mix = (a, b, t) => { const c = canvas(a.width, a.height), x = c.getContext('2d'); x.globalAlpha = 1 - t; x.drawImage(a, 0, 0); x.globalAlpha = t; x.drawImage(b, 0, 0); return c }
// 🔁 طريقة اللف: cut = زي ما هي، fade = آخر الحركة بتدوب في أولها، pingpong = رايح جاي
export function loopFrames(frames, loop) {
  const n = frames.length
  if (n < 4 || loop === 'cut' || !loop) return frames
  if (loop === 'pingpong') return [...frames, ...frames.slice(1, -1).reverse()]
  const k = Math.max(1, Math.round(n * 0.2))
  const head = []
  for (let j = 0; j < k; j++) head.push(mix(frames[n - k + j], frames[j], (j + 1) / (k + 1)))
  return [...head, ...frames.slice(k, n - k)]
}
// 🔍 الحركة بتقطع عند اللف؟ (فرق آخر فريم عن أول فريم، من ٠ لـ ١)
export function seamOf(frames) {
  if (frames.length < 2) return 0
  const g = (c) => { const s = canvas(32, 32), x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, 32, 32); return x.getImageData(0, 0, 32, 32).data }
  const a = g(frames[frames.length - 1]), b = g(frames[0])
  let d = 0
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i])
  return Math.round((d / a.length / 255) * 1000) / 1000
}

// ١) الفريمات من الفيديو بعد شيل الخلفية. opts: { fps, still, loop, onProgress }
export async function grabFrames(video, key, opts = {}) {
  const fps = opts.fps || 10
  const dur = video.duration || 1
  const [a, b] = trimOf(key, dur)
  const times = []
  if (opts.still != null) times.push(Math.min(b - 0.05, Math.max(a, opts.still)))
  // عدد الفريمات مضاعف ٨ (الصفوف كاملة، علشان الحركة ماتعديش على خانات فاضية)
  else { let n = Math.max(2, Math.min(96, Math.round((b - a) * fps))); if (n > 8) n = Math.round(n / 8) * 8; for (let i = 0; i < n; i++) times.push(a + (i / n) * (b - a)) }
  // من غير تنعيم أطراف علشان الأجنحة والتاج مايتقطعوش
  const work = canvas(1, 1), keyer = keyerFor(work, key)
  let frames = []
  const t0 = video.currentTime
  for (let i = 0; i < times.length; i++) {
    await seek(video, times[i])
    keyer.draw(video, key)
    const c = canvas(work.width, work.height); c.getContext('2d').drawImage(work, 0, 0)
    frames.push(c)
    opts.onProgress?.((i + 1) / times.length)
  }
  await seek(video, t0)
  const seam = seamOf(frames)
  if (opts.still == null) frames = loopFrames(frames, opts.loop)
  // ٢) المستطيل اللي فيه حاجة في أي فريم (بنقص الفاضي حواليه)
  const W = work.width, H = work.height
  let x0 = W, y0 = H, x1 = -1, y1 = -1
  for (const c of frames) {
    const px = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (px[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  if (x1 < x0) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1 }
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02)
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad + 1); y1 = Math.min(H - 1, y1 + pad + 1)
  return { frames, box: [x0, y0, x1 - x0 + 1, y1 - y0 + 1], fps, seam }
}
// ٢) نرصّ الفريمات في صورة واحدة (٨ في الصف). step = ناخد فريم كل كام (للنسخة الأخف)
export async function packFrames(g, { size = 256, q = 0.82, step = 1 } = {}) {
  const [x0, y0, bw, bh] = g.box, sc = size / Math.max(bw, bh)
  const frames = step > 1 ? g.frames.filter((_, i) => i % step === 0) : g.frames
  const fw = Math.max(16, Math.round(bw * sc)), fh = Math.max(16, Math.round(bh * sc))
  const n = frames.length, cols = Math.min(8, n), rows = Math.ceil(n / cols)
  const sheet = canvas(fw * cols, fh * rows), sx = sheet.getContext('2d')
  sx.imageSmoothingQuality = 'high'
  frames.forEach((c, i) => sx.drawImage(c, x0, y0, bw, bh, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh))
  const blob = await toBlob(sheet, q)
  return { blob, cfg: { kind: n > 1 ? 'sprite' : 'img', cols, rows, n, fps: Math.max(1, Math.round((g.fps / step) * 10) / 10), fw, fh } }
}
// بنصغّر الجودة ثم المقاس لحد ما الملف يدخل في الحجم المطلوب
export async function packWithin(g, { size, q = 0.82, step = 1, max }) {
  let s = size, qq = q, out = null
  for (let i = 0; i < 6; i++) {
    out = await packFrames(g, { size: s, q: qq, step })
    if (!max || out.blob.size <= max) break
    if (qq > 0.62) qq = Math.round((qq - 0.1) * 100) / 100
    else s = Math.max(96, Math.round(s * 0.85))
  }
  return out
}
// الفريم اللي في النص (للصورة الثابتة ولفتحة الإطار)
export function midFrame(g, size) {
  const [x0, y0, bw, bh] = g.box, sc = size / Math.max(bw, bh)
  const fw = Math.max(16, Math.round(bw * sc)), fh = Math.max(16, Math.round(bh * sc))
  const mid = canvas(fw, fh); mid.getContext('2d').drawImage(g.frames[g.frames.length >> 1], x0, y0, bw, bh, 0, 0, fw, fh)
  return mid
}

// opts: { fps, size (أطول ضلع للفريم), still (فريم واحد في ثانية معينة), loop, onProgress }
// بيرجع { blob, poster, cfg: { kind, cols, rows, n, fps, fw, fh, o } }
export async function buildSprite(video, key, opts = {}) {
  const g = await grabFrames(video, key, opts)
  const { blob, cfg } = await packFrames(g, { size: opts.size || 256, q: 0.82 })
  const mid = midFrame(g, opts.size || 256)
  const poster = await toBlob(mid, 0.9)
  // لو المتصفح مابيعملش webp (بيرجع png) بنكمّل عادي
  return { blob, poster, mid, seam: g.seam, cfg: { ...cfg, o: findOpening(mid) || [0.25, 0.25, 0.5, 0.5] } }
}

// 🎞 الإطار من فيديو بـ ٣ جودات: عالية (أقل من ٤٠٠ ك.ب) + متوسطة (أقل من ١٥٠ ك.ب) + ثابتة (فريم واحد)
export const HIGH_MAX = 400 * 1024, LITE_MAX = 150 * 1024
export async function buildFrameSet(video, key, opts = {}) {
  const size = opts.size || 256
  const g = await grabFrames(video, key, opts)
  const hi = await packWithin(g, { size, q: 0.82, max: HIGH_MAX })
  const lite = g.frames.length > 1 ? await packWithin(g, { size: Math.round(size * 0.62), q: 0.72, step: g.frames.length >= 16 ? 2 : 1, max: LITE_MAX }) : null
  const mid = midFrame(g, size)
  const poster = await toBlob(mid, 0.9)
  return { blob: hi.blob, lite: lite?.blob || null, poster, mid, seam: g.seam, cfg: { ...hi.cfg, ...(lite ? { lite: lite.cfg } : {}), o: findOpening(mid) || [0.25, 0.25, 0.5, 0.5] } }
}
export { cropOf }

// 🎞 صورة متحركة (APNG) من الفيديو للشارة والفقاعة: بتشتغل في أي <img> وفي إطار الفقاعة من غير تغيير طريقة العرض
// بنصغّر المقاس ونقلل الفريمات لحد ما الملف يدخل في الحجم المطلوب
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
function chunk(type, data) {
  const out = new Uint8Array(12 + data.length), v = new DataView(out.buffer)
  v.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8); v.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)))
  return out
}
function pngParts(buf) {
  const b = new Uint8Array(buf), v = new DataView(buf), idat = []
  let ihdr = null
  for (let p = 8; p < b.length;) {
    const len = v.getUint32(p), type = String.fromCharCode(...b.subarray(p + 4, p + 8))
    if (type === 'IHDR') ihdr = b.slice(p + 8, p + 8 + len)
    if (type === 'IDAT') idat.push(b.slice(p + 8, p + 8 + len))
    p += 12 + len
  }
  return { ihdr, idat }
}
export async function encodeApng(canvases, fps) {
  const parts = []
  for (const c of canvases) parts.push(pngParts(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer()))
  const { ihdr } = parts[0], w = new DataView(ihdr.buffer).getUint32(0), h = new DataView(ihdr.buffer).getUint32(4)
  const out = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr)]
  const ac = new Uint8Array(8); new DataView(ac.buffer).setUint32(0, parts.length); out.push(chunk('acTL', ac))
  const delay = Math.max(1, Math.round(100 / fps))
  let seq = 0
  parts.forEach((p, i) => {
    const fc = new Uint8Array(26), d = new DataView(fc.buffer)
    d.setUint32(0, seq++); d.setUint32(4, w); d.setUint32(8, h); d.setUint16(20, delay); d.setUint16(22, 100); fc[24] = 1 // dispose: امسح قبل الفريم اللي بعده
    out.push(chunk('fcTL', fc))
    for (const data of p.idat) {
      if (i === 0) out.push(chunk('IDAT', data))
      else { const f = new Uint8Array(4 + data.length); new DataView(f.buffer).setUint32(0, seq++); f.set(data, 4); out.push(chunk('fdAT', f)) }
    }
  })
  out.push(chunk('IEND', new Uint8Array(0)))
  return new Blob(out, { type: 'image/png' })
}
export const APNG_MAX = 1200 * 1024
export async function buildApng(video, key, opts = {}) {
  const g = await grabFrames(video, key, opts)
  const [x0, y0, bw, bh] = g.box
  let size = opts.size || 160, step = 1, blob = null, fw = 0, fh = 0
  for (let i = 0; i < 7; i++) {
    const sc = size / Math.max(bw, bh)
    fw = Math.max(16, Math.round(bw * sc)); fh = Math.max(16, Math.round(bh * sc))
    const frames = g.frames.filter((_, k) => k % step === 0).map((f) => { const c = canvas(fw, fh), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(f, x0, y0, bw, bh, 0, 0, fw, fh); return c })
    blob = await encodeApng(frames, g.fps / step)
    if (blob.size <= (opts.max || APNG_MAX)) break
    if (step === 1 && g.frames.length >= 16) step = 2
    else size = Math.max(80, Math.round(size * 0.85))
  }
  const mid = midFrame(g, size)
  const poster = await toBlob(mid, 0.9)
  return { blob, poster, mid, cfg: { kind: 'img', n: Math.ceil(g.frames.length / step), fps: Math.round((g.fps / step) * 10) / 10, fw, fh, o: [0.25, 0.25, 0.5, 0.5] } }
}
