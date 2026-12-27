import { APNG_MAX, encodeApng } from './vipArt.js'

const SVG_NS = 'http://www.w3.org/2000/svg'
const MAX_BYTES = 2 * 1024 * 1024
const TRANSFORMS = { rotate: [1, 3], scale: [1, 2], translate: [1, 2] }
const OPACITIES = new Set(['opacity', 'fill-opacity', 'stroke-opacity'])
const unsupported = () => new Error('الحركة دي غير مدعومة في SVG. جرّب WebM شفاف.')

function durationOf(value) {
  const match = /^(\d+(?:\.\d+)?)(ms|s)$/.exec(value || '')
  const seconds = match && Number(match[1]) / (match[2] === 'ms' ? 1000 : 1)
  if (!(seconds >= 0.25 && seconds <= 4)) throw unsupported()
  return seconds
}

function parseValues(node) {
  const raw = node.getAttribute('values') || [node.getAttribute('from'), node.getAttribute('to')].join(';')
  const values = raw.split(';').map((value) => {
    const tokens = value.trim().split(/[\s,]+/)
    if (!tokens.every((token) => /^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(token))) throw unsupported()
    const numbers = tokens.map(Number)
    if (!numbers.every(Number.isFinite)) throw unsupported()
    return numbers
  })
  if (values.length < 2 || !values.every((v) => v.length === values[0].length)) throw unsupported()
  return values
}

export function sampleValues(values, progress) {
  const index = progress * (values.length - 1)
  const part = Math.min(values.length - 2, Math.floor(index))
  const fraction = index - part
  return values[part].map((value, i) => value + (values[part + 1][i] - value) * fraction)
}

function readAnimation(node, root) {
  const allowed = new Set(['attributeName', 'attributeType', 'type', 'values', 'from', 'to', 'dur', 'repeatCount', 'begin', 'calcMode', 'id'])
  if ([...node.attributes].some((attr) => !allowed.has(attr.name))) throw unsupported()
  if (![null, '0s', '0ms', '0'].includes(node.getAttribute('begin')) ||
      ![null, 'linear'].includes(node.getAttribute('calcMode')) ||
      node.getAttribute('repeatCount') !== 'indefinite') throw unsupported()
  if (![null, 'XML', 'auto'].includes(node.getAttribute('attributeType'))) throw unsupported()
  const target = node.parentElement
  if (target === root || target.namespaceURI !== SVG_NS || target.hasAttribute('style')) throw unsupported()
  const name = node.getAttribute('attributeName')
  const transform = node.localName === 'animateTransform' ? node.getAttribute('type') : null
  const values = parseValues(node)
  const width = values[0].length
  if (node.localName === 'animateTransform') {
    if (name !== 'transform' || !Object.hasOwn(TRANSFORMS, transform) ||
        !TRANSFORMS[transform].includes(width) || target.hasAttribute('transform')) throw unsupported()
  } else if (!OPACITIES.has(name) || width !== 1 || values.some(([value]) => value < 0 || value > 1)) {
    throw unsupported()
  }
  return { target, name, transform, values, duration: durationOf(node.getAttribute('dur')) }
}

function pngOf(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('تعذّر تجهيز PNG')), 'image/png')
  })
}

async function drawFrame(source, size) {
  const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = () => reject(new Error('تعذّر قراءة SVG'))
      image.src = url
    })
    const canvas = document.createElement('canvas')
    const scale = size / Math.max(image.naturalWidth, image.naturalHeight)
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function buildSvgAnimation(file, active) {
  if (file.size > MAX_BYTES) throw new Error('الحد الأقصى لملف SVG هو ٢ ميجا')
  const xml = new DOMParser().parseFromString(await file.text(), 'image/svg+xml')
  const root = xml.documentElement
  if (xml.doctype || root.namespaceURI !== SVG_NS || root.localName !== 'svg' || xml.querySelector('parsererror')) {
    throw new Error('ملف SVG غير صالح')
  }
  const nodes = [...root.querySelectorAll('*')]
  const animations = nodes.filter((node) => ['animate', 'animateTransform'].includes(node.localName))
  const hasUnsupportedMotion = nodes.some((node) => {
    if (['animateMotion', 'set', 'discard', 'script', 'foreignObject'].includes(node.localName)) return true
    const css = node.localName === 'style' ? node.textContent : node.getAttribute('style') || ''
    return /animation|transition|@keyframes|\\/i.test(css) || (node.localName === 'style' && animations.length > 0)
  })
  if (hasUnsupportedMotion) throw unsupported()
  if (!animations.length) return null
  if (animations.length > 24) throw unsupported()
  const tracks = animations.map((node) => readAnimation(node, root))
  const duration = tracks[0].duration
  if (tracks.some((track, i) => track.duration !== duration ||
    tracks.slice(0, i).some((previous) => previous.target === track.target && previous.name === track.name))) throw unsupported()
  animations.forEach((node) => node.remove())
  const serializer = new XMLSerializer()
  const count = Math.max(3, Math.round(duration * 10))
  const frames = []
  for (let i = 0; i < count; i += 1) {
    if (!active()) return null
    for (const track of tracks) {
      const value = sampleValues(track.values, i / count).join(' ')
      track.target.setAttribute(track.name, track.transform ? track.transform + '(' + value + ')' : value)
    }
    frames.push(await drawFrame(serializer.serializeToString(root), 256))
  }
  if (!active()) return null
  const blob = await encodeApng(frames, count / duration)
  if (blob.size > APNG_MAX) throw new Error('الحركة حجمها كبير بعد التحويل. جرّب WebM شفاف.')
  const mid = frames[Math.floor(count / 2)]
  return { blob, poster: await pngOf(mid), mid, n: count, fps: count / duration }
}
