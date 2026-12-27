// 🐉 ملفات SVGA (صيغة الحركات بتاعة تطبيقات الشات): بنفكها في المتصفح ونحوّلها لصورة متحركة (APNG)
// بنفس طريقة SVG المتحرك. بندعم الصور والشفافية والحركة والقص؛ الأشكال المرسومة (shapes) مش مدعومة.
import { APNG_MAX, encodeApng } from './vipArt.js'

const MAX_BYTES = 8 * 1024 * 1024
const bad = (m) => new Error(m || 'ملف SVGA مش مدعوم. جرّب WebM شفاف.')

// قراءة protobuf بسيطة (من غير مكتبات)
function fields(buf) {
  const out = []
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  let i = 0
  const varint = () => { let r = 0, s = 0, x; do { x = buf[i++]; r += (x & 127) * 2 ** s; s += 7 } while (x >= 128 && i < buf.length); return r }
  while (i < buf.length) {
    const key = varint(), f = Math.floor(key / 8), t = key & 7
    let v
    if (t === 0) v = varint()
    else if (t === 1) { v = dv.getFloat64(i, true); i += 8 }
    else if (t === 5) { v = dv.getFloat32(i, true); i += 4 }
    else if (t === 2) { const n = varint(); v = buf.subarray(i, i + n); i += n }
    else throw bad()
    if (i > buf.length) throw bad()
    out.push([f, t, v])
  }
  return out
}
const txt = (b) => new TextDecoder().decode(b)
const msg = (list, f) => list.filter(([k]) => k === f).map(([, , v]) => v)
const num = (list, f, d = 0) => { const v = list.find(([k]) => k === f); return v ? v[2] : d }

async function inflate(buf) {
  if (buf[0] === 0x50 && buf[1] === 0x4b) throw bad('ده SVGA قديم (1.x). صدّره من جديد بصيغة SVGA 2.0 أو WebM شفاف.')
  if (typeof DecompressionStream === 'undefined') throw bad('المتصفح ده مش بيقدر يفك SVGA. جرّب من Chrome.')
  const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate'))
  return new Uint8Array(await new Response(s).arrayBuffer())
}

export async function parseSvga(file) {
  if (file.size > MAX_BYTES) throw bad('الحد الأقصى لملف SVGA هو ٨ ميجا')
  const top = fields(await inflate(new Uint8Array(await file.arrayBuffer())))
  const p = fields(msg(top, 2)[0] || new Uint8Array())
  const W = num(p, 1), H = num(p, 2), fps = num(p, 3, 20), frames = num(p, 4)
  if (!(W > 0 && H > 0 && frames > 0)) throw bad()
  const images = {}
  for (const e of msg(top, 3)) { const kv = fields(e); images[txt(msg(kv, 1)[0] || new Uint8Array())] = msg(kv, 2)[0] }
  const sprites = msg(top, 4).map((s) => {
    const f = fields(s)
    return {
      key: txt(msg(f, 1)[0] || new Uint8Array()),
      frames: msg(f, 2).map((fr) => {
        const x = fields(fr), lay = fields(msg(x, 2)[0] || new Uint8Array()), tr = msg(x, 3)[0]
        const t = tr ? fields(tr) : null
        return {
          alpha: num(x, 1), w: num(lay, 3), h: num(lay, 4), x: num(lay, 1), y: num(lay, 2),
          t: t ? [num(t, 1, 1), num(t, 2), num(t, 3), num(t, 4, 1), num(t, 5), num(t, 6)] : [1, 0, 0, 1, 0, 0],
          clip: txt(msg(x, 4)[0] || new Uint8Array()),
        }
      }),
    }
  })
  const bitmaps = {}
  for (const [k, b] of Object.entries(images)) {
    if (!b || b[0] !== 0x89) continue // صور PNG بس (الصوت وغيره بيتساب)
    try { bitmaps[k] = await createImageBitmap(new Blob([b], { type: 'image/png' })) } catch { /* صورة بايظة */ }
  }
  if (!sprites.some((s) => bitmaps[s.key])) throw bad('ملف SVGA ده مفيهوش صور نقدر نرسمها (ممكن يكون أشكال مرسومة). جرّب WebM شفاف.')
  return { W, H, fps, frames, sprites, bitmaps }
}

function drawAt(m, i, size) {
  const cv = document.createElement('canvas')
  const k = size / Math.max(m.W, m.H)
  cv.width = Math.round(m.W * k); cv.height = Math.round(m.H * k)
  const ctx = cv.getContext('2d')
  for (const s of m.sprites) {
    const img = m.bitmaps[s.key], f = s.frames[i]
    if (!img || !f || !(f.alpha > 0) || !(f.w > 0)) continue
    ctx.save()
    ctx.setTransform(k * f.t[0], k * f.t[1], k * f.t[2], k * f.t[3], k * f.t[4], k * f.t[5])
    ctx.globalAlpha = Math.min(1, f.alpha)
    if (f.clip) { try { ctx.clip(new Path2D(f.clip)) } catch { /* مسار غلط */ } }
    ctx.drawImage(img, f.x, f.y, f.w, f.h)
    ctx.restore()
  }
  return cv
}

const pngOf = (c) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(bad('تعذّر تجهيز الصورة'))), 'image/png'))

// بنجرب جودات لحد ما الحجم يبقى مناسب للموبايل
export async function buildSvgaAnimation(file, active) {
  const m = await parseSvga(file)
  const dur = m.frames / (m.fps || 20)
  for (const [size, rate] of [[256, 15], [256, 10], [220, 10], [200, 8]]) {
    const count = Math.max(3, Math.min(m.frames, Math.round(dur * rate)))
    const frames = []
    for (let j = 0; j < count; j += 1) {
      if (!active()) return null
      frames.push(drawAt(m, Math.floor((j * m.frames) / count), size))
    }
    const blob = await encodeApng(frames, count / dur)
    if (!active()) return null
    if (blob.size <= APNG_MAX) {
      const mid = frames[Math.floor(count / 2)]
      return { blob, poster: await pngOf(mid), mid, n: count, fps: count / dur }
    }
  }
  throw bad('الحركة حجمها كبير بعد التحويل. جرّب WebM شفاف.')
}
