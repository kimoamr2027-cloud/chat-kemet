import { APNG_MAX, encodeApng } from './vipArt.js'

const MAX_FILE = 8 * 1024 * 1024
const MAX_INFLATED = 24 * 1024 * 1024
const MAX_EDGE = 2048
const MAX_SAMPLES = 48
const MAX_SECONDS = 12

function invalid() {
  return new Error('تعذّر قراءة الملف. ارفع ملف SVGA 2.x صالح.')
}

async function checkPayload(file, active) {
  if (!file.size || file.size > MAX_FILE) throw new Error('الحد الأقصى لملف SVGA هو ٨ ميجا')
  if (typeof DecompressionStream !== 'function') throw new Error('المتصفح ده مش بيدعم استيراد SVGA. جرّب إصدار أحدث.')
  const reader = file.stream().pipeThrough(new DecompressionStream('deflate')).getReader()
  try {
    let bytes = 0
    while (active()) {
      const { done, value } = await reader.read()
      if (done) return true
      bytes += value.byteLength
      if (bytes > MAX_INFLATED) throw new Error('محتوى SVGA كبير بعد فك الضغط.')
    }
    return false
  } catch (error) {
    if (error instanceof TypeError) throw invalid()
    throw error
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

async function withTimeout(task) {
  let timer
  try {
    return await Promise.race([
      task,
      new Promise((_, reject) => { timer = setTimeout(() => reject(invalid()), 12000) }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

const canvasAt = (width, height) => Object.assign(document.createElement('canvas'), { width, height })

function snapshot(source, size) {
  const ratio = Math.min(1, size / Math.max(source.width, source.height))
  const canvas = canvasAt(Math.max(1, Math.round(source.width * ratio)), Math.max(1, Math.round(source.height * ratio)))
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

function asPng(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(invalid()), 'image/png')
  })
}

export async function buildSvgaAnimation(file, active) {
  if (!await checkPayload(file, active)) return null
  const { Parser, Player } = await import('svga')
  if (!active()) return null
  const source = canvasAt(1, 1)
  const parser = new Parser()
  const url = URL.createObjectURL(file)
  let player
  try {
    const entity = await withTimeout(parser.load(url))
    if (!active()) return null
    const { frames, fps, size, sprites } = entity
    if (![size?.width, size?.height].every((v) => Number.isFinite(v) && v >= 1 && v <= MAX_EDGE) ||
        !Number.isInteger(frames) || frames < 2 || !Number.isFinite(fps) || fps < 1 || fps > 60 ||
        frames / fps > MAX_SECONDS || !sprites?.length || sprites.length > 120) {
      throw new Error('ملف SVGA خارج الحدود المدعومة. جرّب مدة حتى ١٢ ثانية ومقاس حتى ٢٠٤٨ بكسل.')
    }
    player = new Player(source)
    await withTimeout(player.mount(entity))
    const duration = frames / fps
    // SVGA 2.1.1 draws frames synchronously. Sample by index so slow tabs never skip motion.
    // لو الحجم كبير: بنصغّر المقاس وبعدين بنقلل عدد اللقطات لحد ما يبقى خفيف على الموبايل
    for (const [edge, perSec] of [[320, 12], [256, 12], [256, 9], [220, 8], [200, 6]]) {
      const count = Math.min(frames, MAX_SAMPLES, Math.max(2, Math.round(duration * perSec)))
      const rate = count / duration
      const samples = []
      for (let i = 0; i < count; i += 1) {
        if (!active()) return null
        player.currentFrame = Math.floor(i * frames / count)
        player.drawFrame(player.currentFrame)
        samples.push(snapshot(source, edge))
      }
      const blob = await encodeApng(samples, rate)
      if (!active()) return null
      if (blob.size <= APNG_MAX) {
        const mid = samples[Math.floor(samples.length / 2)]
        return { blob, poster: await asPng(mid), mid, n: count, fps: rate }
      }
    }
    throw new Error('الحركة حجمها كبير بعد التحويل. جرّب WebM شفاف.')
  } finally {
    player?.destroy()
    parser.destroy()
    URL.revokeObjectURL(url)
  }
}
