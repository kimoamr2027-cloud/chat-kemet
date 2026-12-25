// 🛠 معالجة الإيموشنات في المتصفح (من غير أي خدمة برّه): شيل الخلفية، تقسيم الشيت، قص ومربع ٢٥٦ WebP
const loadImg = (file) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file) })
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }

// لون الخلفية = الوسيط بتاع حواف الصورة
function bgColor(d, w, h) {
  const px = []
  const at = (x, y) => { const i = (y * w + x) * 4; px.push([d[i], d[i + 1], d[i + 2], d[i + 3]]) }
  for (let x = 0; x < w; x += 2) { at(x, 0); at(x, h - 1) }
  for (let y = 0; y < h; y += 2) { at(0, y); at(w - 1, y) }
  const med = (k) => px.map((p) => p[k]).sort((a, b) => a - b)[px.length >> 1]
  return [med(0), med(1), med(2), med(3)]
}

// شيل الخلفية: فلود فيل من الحواف بالألوان القريبة من لون الخلفية (الجوه مش بيتلمس) + حافة ناعمة
export function removeBg(img, tol = 34) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height
  const c = canvasOf(w, h); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0)
  const id = x.getImageData(0, 0, w, h); const d = id.data
  const bg = bgColor(d, w, h)
  if (bg[3] < 20) return c // شفافة أصلًا
  const near = (i) => Math.max(Math.abs(d[i] - bg[0]), Math.abs(d[i + 1] - bg[1]), Math.abs(d[i + 2] - bg[2])) < tol
  const seen = new Uint8Array(w * h); const q = []
  const push = (p) => { if (!seen[p] && near(p * 4)) { seen[p] = 1; q.push(p) } }
  for (let i = 0; i < w; i++) { push(i); push((h - 1) * w + i) }
  for (let j = 0; j < h; j++) { push(j * w); push(j * w + w - 1) }
  while (q.length) {
    const p = q.pop(); const px = p % w, py = (p / w) | 0
    if (px > 0) push(p - 1); if (px < w - 1) push(p + 1); if (py > 0) push(p - w); if (py < h - 1) push(p + w)
  }
  for (let p = 0; p < w * h; p++) {
    if (seen[p]) { d[p * 4 + 3] = 0; continue }
    // حافة: جار شفاف → نص شفافية (تنعيم بسيط)
    const px = p % w, py = (p / w) | 0
    if ((px > 0 && seen[p - 1]) || (px < w - 1 && seen[p + 1]) || (py > 0 && seen[p - w]) || (py < h - 1 && seen[p + w])) d[p * 4 + 3] = Math.min(d[p * 4 + 3], 150)
  }
  x.putImageData(id, 0, 0)
  return c
}

// قص الشفافية حوالين الشكل وتربيعه بهامش ٥٪ → WebP
export function squareWebp(src, size = 256) {
  const w = src.width, h = src.height; const d = src.getContext('2d').getImageData(0, 0, w, h).data
  let x0 = w, y0 = h, x1 = -1, y1 = -1
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (x1 < 0) return null
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, side = Math.round(Math.max(bw, bh) / 0.9)
  const c = canvasOf(size, size); const k = size / side
  c.getContext('2d').drawImage(src, x0, y0, bw, bh, (side - bw) / 2 * k, (side - bh) / 2 * k, bw * k, bh * k)
  return new Promise((ok) => c.toBlob((b) => ok(b), 'image/webp', 0.86))
}

// تقسيم شيت لإيموشنات: مكونات متصلة على نسخة مصغّرة (مع توسيع علشان الزينة القريبة تفضل مع صاحبها)
export function splitSheet(clean, minFrac = 0.004) {
  const W = clean.width, H = clean.height, s = Math.min(1, 360 / Math.max(W, H))
  const w = Math.round(W * s), h = Math.round(H * s)
  const small = canvasOf(w, h); small.getContext('2d').drawImage(clean, 0, 0, w, h)
  const d = small.getContext('2d').getImageData(0, 0, w, h).data
  let m = new Uint8Array(w * h); for (let p = 0; p < w * h; p++) m[p] = d[p * 4 + 3] > 60 ? 1 : 0
  for (let it = 0; it < 2; it++) { const n = new Uint8Array(m); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x; if (m[p] || m[p - 1] || m[p + 1] || m[p - w] || m[p + w]) n[p] = 1 } m = n }
  const lab = new Int32Array(w * h); const boxes = []; let L = 0
  for (let p = 0; p < w * h; p++) {
    if (!m[p] || lab[p]) continue
    L++; const st = [p]; lab[p] = L; let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0
    while (st.length) {
      const q = st.pop(); const qx = q % w, qy = (q / w) | 0; n++
      if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy
      for (const r of [q - 1, q + 1, q - w, q + w]) if (r >= 0 && r < w * h && m[r] && !lab[r] && Math.abs((r % w) - qx) <= 1) { lab[r] = L; st.push(r) }
    }
    if (n > w * h * minFrac) boxes.push([x0 / s, y0 / s, (x1 + 1) / s, (y1 + 1) / s])
  }
  // ترتيب: صفوف من فوق لتحت، وجوه الصف من اليمين للشمال
  boxes.sort((a, b) => (Math.abs(a[1] - b[1]) < (a[3] - a[1]) * 0.5 ? b[0] - a[0] : a[1] - b[1]))
  return boxes.map(([a, b, c2, d2]) => { const cw = Math.round(c2 - a), ch = Math.round(d2 - b); const cc = canvasOf(cw, ch); cc.getContext('2d').drawImage(clean, a, b, cw, ch, 0, 0, cw, ch); return cc })
}

// 🔍 فحص جودة: شفافية، مقاس، أطراف مقصوصة، حجم الملف، ومتوسط الألوان (علشان نقارن بستايل الباقة)
function alphaInfo(cv) {
  const w = cv.width, h = cv.height, d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data
  let clear = 0, edge = 0, n = 0, r = 0, g = 0, b = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, a = d[i + 3]
    if (a < 24) { clear++; continue }
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge++
    if (a > 200 && (x + y) % 3 === 0) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ }
  }
  return { clear: clear / (w * h), edge: edge / (2 * (w + h)), rgb: n ? [r / n, g / n, b / n] : [0, 0, 0] }
}
export async function colorOf(src) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src })
  const c = canvasOf(64, 64); c.getContext('2d').drawImage(img, 0, 0, 64, 64)
  return alphaInfo(c).rgb
}
export const colorDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
function qcOf(part, clean, blob, sheet) {
  const warn = []
  const side = Math.max(part.width, part.height)
  if (side < 160) warn.push(`صغيرة (${side}px) — هتبان مش واضحة`)
  const a = alphaInfo(clean)
  if (a.clear < 0.04) warn.push('الخلفية ماتشالتش — جرّب تغيّر الحساسية')
  if (!sheet && a.edge > 0.04) warn.push('الشكل لازق في حافة الصورة — ممكن يكون مقصوص')
  if (blob.size > 180 * 1024) warn.push(`الملف كبير (${Math.round(blob.size / 1024)}KB)`)
  return { warn, rgb: alphaInfo(part).rgb, side }
}

// ملف → قايمة إيموشنات جاهزة (Blob WebP + رابط معاينة + فحص الجودة)
export async function processFile(file, { sheet = false, tol = 34 } = {}) {
  const img = await loadImg(file)
  const clean = removeBg(img, tol)
  const parts = sheet ? splitSheet(clean) : [clean]
  const out = []
  for (const p of parts) { const b = await squareWebp(p); if (b) out.push({ blob: b, url: URL.createObjectURL(b), orig: sheet ? null : URL.createObjectURL(file), qc: qcOf(p, sheet ? p : clean, b, sheet) }) }
  return out
}

// 🖼 صورة غلاف من فيديو (فريم من النص) → WebP مربع
export async function videoPoster(video, at) {
  await new Promise((ok) => { const f = () => { video.removeEventListener('seeked', f); ok() }; video.addEventListener('seeked', f); video.currentTime = Math.min(at, Math.max(0, (video.duration || 1) - 0.05)) })
  const w = video.videoWidth, h = video.videoHeight
  const c = canvasOf(w, h); c.getContext('2d').drawImage(video, 0, 0, w, h)
  return c
}
