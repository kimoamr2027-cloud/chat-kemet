// 🦁 Chroma Key لهدايا الفيديو (خلفية خضرا → شفافة) على جهاز العضو
// المعادلة (Color-Difference Matte زي برامج المونتاج):
//   t = (الأخضر − أكبر قيمة من الأحمر/الأزرق) ÷ نفس الفرق في لون الخلفية  → 1 = خلفية، ≤ 0 = شخصية
//   الشفافية = (cut − t) ÷ soft  (فالنار والنور والذرات بتطلع نص شفافة بدل ما تتمسح)
//   Unmix: بنشيل لون الخلفية من البكسلات النص شفافة (الشعر/النور بيرجع لونه الحقيقي) + Despill للأخضر الزيادة
// - WebGL، ولو مش موجود Canvas 2D (أبطأ، فبنصغّر)، ولو مفيش خالص بنعرض الصورة المصغّرة
// - لون الخلفية بيتعرف أوتوماتيك من أطراف الفيديو (أخضر أو أزرق، مش لون ثابت)

export const DEF_CFG = { key: [0, 255, 0], auto: true, cut: 0.85, soft: 0.95, spill: 1, size: 80, x: 0, y: 0, sound: true,
  // العرض: دخول (fade/zoom/up/none)، سرعة، عدد مرات، تغميق ورا الهدية %، عكس يمين/شمال، شفافية الهدية %
  inA: 'fade', rate: 1, loops: 1, dim: 0, flip: false, op: 100,
  // ✂️ قص الوقت (من ثانية لثانية، t1 = 0 يعني لآخر الفيديو) + 🧽 تنضيف الحواف (بيشيل الخط المنوّر اللي حوالين الشخصية)
  t0: 0, t1: 0, edge: 0 }
// بداية ونهاية الجزء اللي بيتعرض من الفيديو
export const trimOf = (c, dur) => { const d = dur || c.dur || 6, a = Math.min(Math.max(0, c.t0 || 0), d - 0.3), b = c.t1 > a + 0.3 ? Math.min(c.t1, d) : d; return [a, b] }
// 🗓️ الهدية متاحة دلوقتي؟ (from/to بالمللي ثانية، 0 = من غير حد)
export const inWindow = (c, now = Date.now()) => !((c?.from && now < c.from) || (c?.to && now > c.to))
// مدة عرض الهدية كلها (ثانية) بعد السرعة والتكرار
// ✂️ القص: [شمال، فوق، يمين، تحت] كنسبة من الفيديو (بيشيل الأجناب البيضا/السودا اللي برا الشاشة الخضرا)
const C0 = [0, 0, 0, 0]
export const cropOf = (c) => (Array.isArray(c?.crop) && c.crop.length === 4 ? c.crop.map((x) => Math.min(0.45, Math.max(0, Number(x) || 0))) : C0)
// مقاس الفيديو بعد القص (علشان نسبة العرض للطول)
export const cropWH = (c) => { const [l, t, r, b] = cropOf(c); return [(c.w || 9) * (1 - l - r), (c.h || 16) * (1 - t - b)] }
export const showSec = (c) => { const [a, b] = trimOf(c); return ((b - a) / (c.rate || 1)) * (c.loops || 1) }

// القناة الغالبة في لون الخلفية: 1 = أخضر، 2 = أزرق
const chOf = (k) => (k[2] > k[1] ? 2 : 1)
// شيل الأخضر شغال بس لو الخلفية فعلاً خضرا/زرقا (لو خلفية سودا أو بيضا مثلاً بنقفله علشان مانشيلش ألوان صح)
const spillOf = (cfg) => { const k = cfg.key || [0, 255, 0], c = chOf(k), o = c === 1 ? Math.max(k[0], k[2]) : Math.max(k[0], k[1]); return k[c] - o >= 60 ? Math.min(1, Math.max(0, cfg.spill ?? 1)) : 0 }
const kdOf = (k) => { const c = chOf(k), o = c === 1 ? Math.max(k[0], k[2]) : Math.max(k[0], k[1]); return Math.max(20, k[c] - o) / 255 }

// يستنى الفيديو يوصل لثانية معينة
export const seek = (v, t) => new Promise((res) => {
  const done = () => { v.removeEventListener('seeked', done); res() }
  v.addEventListener('seeked', done)
  try { v.currentTime = t } catch { done() }
  setTimeout(done, 1500)
})

// ✂️ قص أوتوماتيك: مكان الشاشة الخضرا/الزرقا جوه الفيديو (لو الفيديو عريض وحواليه أجناب بيضا مثلاً)
// بنجمع كل البكسلات اللي بلون الخلفية من كذا لقطة، والمستطيل اللي حواليها هو الهدية
export async function detectCrop(video, key) {
  const W = 160, H = Math.max(1, Math.round(160 * (video.videoHeight || 16) / (video.videoWidth || 9)))
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  const d = video.duration || 1, t0 = video.currentTime
  const bl = chOf(key) === 2, kd = kdOf(key) * 255 * 0.45
  const col = new Uint16Array(W), row = new Uint16Array(H)
  for (const f of [0.1, 0.35, 0.6, 0.85]) {
    await seek(video, d * f)
    ctx.drawImage(video, 0, 0, W, H)
    const px = ctx.getImageData(0, 0, W, H).data
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, r = px[i], g = px[i + 1], b = px[i + 2]
      if ((bl ? b - Math.max(r, g) : g - Math.max(r, b)) > kd) { col[x]++; row[y]++ }
    }
  }
  await seek(video, t0)
  // العمود/الصف اللي فيه خلفية في أقل من ٣٪ من طوله = برا الشاشة الخضرا
  const edge = (a, n, len) => { let s = 0, e = n - 1; const m = len * 4 * 0.03; while (s < n && a[s] <= m) s++; while (e > s && a[e] <= m) e--; return [s, e] }
  const [x0, x1] = edge(col, W, H), [y0, y1] = edge(row, H, W)
  if (x1 - x0 < W * 0.15 || y1 - y0 < H * 0.15) return null
  // هامش صغير لجوه علشان خط الحافة مايبانش
  const pad = 0.006, f2 = (v) => Math.round(Math.min(0.45, Math.max(0, v)) * 1000) / 1000
  const c = [f2(x0 / W + pad), f2(y0 / H + pad), f2(1 - (x1 + 1) / W + pad), f2(1 - (y1 + 1) / H + pad)]
  return c.map((v) => (v <= pad + 0.004 ? 0 : v))
}

// 🎯 اكتشاف لون الخلفية الفعلي: بكسلات الإطار الخارجي من كذا لقطة، اللي الأخضر فيها غالب، وبناخد الوسيط
export async function detectKey(video) {
  const W = 96, H = Math.max(1, Math.round(96 * (video.videoHeight || 16) / (video.videoWidth || 9)))
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  const d = video.duration || 1
  const rs = [], gs = [], bs = []
  const t0 = video.currentTime
  for (const f of [0.08, 0.3, 0.55, 0.8]) {
    await seek(video, d * f)
    ctx.drawImage(video, 0, 0, W, H)
    const px = ctx.getImageData(0, 0, W, H).data
    const ring = Math.max(2, Math.round(W * 0.07))
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x >= ring && x < W - ring && y >= ring && y < H - ring) continue
      const i = (y * W + x) * 4, r = px[i], g = px[i + 1], b = px[i + 2]
      if ((g > 60 && g > r * 1.25 && g > b * 1.25) || (b > 60 && b > r * 1.25 && b > g * 1.25)) { rs.push(r); gs.push(g); bs.push(b) }
    }
  }
  await seek(video, t0)
  if (rs.length < 30) return null
  const med = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1] }
  return [med(rs), med(gs), med(bs)]
}

// Sample all four edges across the clip, and only accept a consistent backdrop.
export async function detectSolidKey(video) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const originalTime = video.currentTime
  const samples = []
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  try {
    for (const position of [0.12, 0.4, 0.7, 0.9]) {
      await seek(video, video.duration * position)
      ctx.drawImage(video, 0, 0, 64, 64)
      const pixels = ctx.getImageData(0, 0, 64, 64).data
      for (let n = 4; n < 64; n += 5) {
        for (const [x, y] of [[n, 2], [n, 61], [2, n], [61, n]]) {
          const i = (y * 64 + x) * 4
          samples.push([pixels[i], pixels[i + 1], pixels[i + 2]])
        }
      }
    }
  } finally {
    await seek(video, originalTime)
  }
  const median = (values) => values.sort((a, b) => a - b)[values.length >> 1]
  const key = [0, 1, 2].map((channel) => median(samples.map((pixel) => pixel[channel])))
  const matches = samples.filter((pixel) => distance(pixel, key) <= 35)
  return matches.length >= samples.length * 0.65 ? key : null
}

const VS = `attribute vec2 p; varying vec2 uv; void main(){ uv = vec2((p.x+1.)*.5, (1.-p.y)*.5); gl_Position = vec4(p,0.,1.); }`
const FS = `precision mediump float;
varying vec2 uv; uniform sampler2D tex; uniform vec4 crop; uniform vec3 key; uniform float kd; uniform float blue; uniform float cut; uniform float soft; uniform float spill; uniform float edge; uniform bool distanceKey;
void main(){
  vec3 c = texture2D(tex, crop.xy + uv * crop.zw).rgb;
  float dG = c.g - max(c.r, c.b), dB = c.b - max(c.r, c.g);
  float t = mix(dG, dB, blue) / kd;
  float a = clamp((clamp((cut - t) / soft, 0., 1.) - edge) / (1. - edge), 0., 1.);
  // حواف الفريم بتختفي بنعومة (النور اللي واصل لآخر الفيديو مايتقطعش بخط مستقيم)
  vec2 e = smoothstep(0., .06, uv) * smoothstep(0., .06, 1. - uv);
  a *= e.x * e.y;
  if (distanceKey) {
    // الدخلات: بُعد اللون عن الخلفية + الأخضر الزيادة (الطرحة الشفافة والحواف اللي واخدة لون الخلفية بتبقى نص شفافة)
    // spill = قوة شيل الأخضر (0 = زي الأول بالظبط)
    float aC = clamp((.9 - t) / .5, 0., 1.);
    a = min(clamp((distance(c, key) - cut) / soft, 0., 1.), mix(1., aC, spill));
    a = clamp((a - edge) / (1. - edge), 0., 1.);
    vec3 um = clamp(c - (1. - a) * key, 0., 1.);
    float ov = mix(max(0., um.g - max(um.r, um.b)), max(0., um.b - max(um.r, um.g)), blue);
    um -= vec3(0., ov * spill * (1. - blue), ov * spill * blue);
    um.g = mix(max(um.g, min(um.r, um.b)), um.g, blue);
    um.b = mix(um.b, max(um.b, min(um.r, um.g)), blue);
    gl_FragColor = vec4(min(um, vec3(a)), a);
    return;
  }
  vec3 pm = clamp(c - (1. - a) * key, 0., 1.);
  float over = mix(max(0., pm.g - max(pm.r, pm.b)), max(0., pm.b - max(pm.r, pm.g)), blue);
  pm -= vec3(0., over * spill * (1. - blue), over * spill * blue);
  // من غير هالة بنفسجي على الحواف: القناة اللي اتشالت ماتقلش عن أقل قناة تانية
  pm.g = mix(max(pm.g, min(pm.r, pm.b)), pm.g, blue);
  pm.b = mix(pm.b, max(pm.b, min(pm.r, pm.g)), blue);
  gl_FragColor = vec4(min(pm, vec3(a)), a);
}`

function glKeyer(cv) {
  const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: false, powerPreference: 'low-power' })
  if (!gl) return null
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o }
  const pr = gl.createProgram()
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr)
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null
  gl.useProgram(pr)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const lp = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0)
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  const U = (n) => gl.getUniformLocation(pr, n)
  const uCrop = U('crop'), uKey = U('key'), uKd = U('kd'), uBl = U('blue'), uCut = U('cut'), uSoft = U('soft'), uSp = U('spill'), uEd = U('edge'), uDistance = U('distanceKey')
  gl.clearColor(0, 0, 0, 0)
  return {
    kind: 'webgl',
    draw(video, cfg) {
      const vw = video.videoWidth, vh = video.videoHeight
      if (!vw || gl.isContextLost()) return false
      const [l, t, r, b] = cropOf(cfg), w = Math.max(1, Math.round(vw * (1 - l - r))), h = Math.max(1, Math.round(vh * (1 - t - b)))
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
      gl.viewport(0, 0, w, h)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video)
      gl.uniform4f(uCrop, l, t, 1 - l - r, 1 - t - b)
      const k = cfg.key
      gl.uniform3f(uKey, k[0] / 255, k[1] / 255, k[2] / 255); gl.uniform1f(uKd, kdOf(k)); gl.uniform1f(uBl, chOf(k) === 2 ? 1 : 0)
      gl.uniform1f(uCut, cfg.cut); gl.uniform1f(uSoft, Math.max(0.02, cfg.soft)); gl.uniform1f(uSp, spillOf(cfg)); gl.uniform1f(uEd, Math.min(0.9, Math.max(0, cfg.edge || 0)))
      gl.uniform1i(uDistance, cfg.keyMode === 'distance' ? 1 : 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      return true
    },
    lost: () => gl.isContextLost(),
    dispose() {
      try { gl.deleteTexture(tex); gl.deleteBuffer(buf); gl.deleteProgram(pr); gl.getExtension('WEBGL_lose_context')?.loseContext() } catch { /* */ }
    },
  }
}

const ss = (x) => { const k = Math.min(1, Math.max(0, x / 0.06)); return k * k * (3 - 2 * k) }

// البديل: Canvas 2D (نفس المعادلة) على نسخة أصغر علشان الأجهزة الضعيفة
// opts.max = أقصى عرض (الأجهزة الضعيفة 300)، opts.fade = تنعيم أطراف الفريم (لقطع VIP بنقفله علشان الأجنحة ماتتقطعش)
export function cpuKeyer(cv, opts = {}) {
  const MAX = opts.max || 300, FADE = opts.fade !== false
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  return {
    kind: 'canvas',
    draw(video, cfg) {
      const vw0 = video.videoWidth, vh0 = video.videoHeight
      if (!vw0) return false
      const [l, t, r, b] = cropOf(cfg), sx = vw0 * l, sy = vh0 * t, vw = vw0 * (1 - l - r), vh = vh0 * (1 - t - b)
      const s = Math.min(1, MAX / vw), w = Math.max(1, Math.round(vw * s)), h = Math.max(1, Math.round(vh * s))
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(video, sx, sy, vw, vh, 0, 0, w, h)
      const im = ctx.getImageData(0, 0, w, h), px = im.data
      const k = cfg.key.map((x) => x / 255), kd = kdOf(cfg.key), bl = chOf(cfg.key) === 2, { cut } = cfg, spill = spillOf(cfg), soft = Math.max(0.02, cfg.soft), ed = Math.min(0.9, Math.max(0, cfg.edge || 0))
      const distanceKey = cfg.keyMode === 'distance'
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255
        if (distanceKey) {
          // نفس معادلة WebGL: بُعد اللون + الأخضر الزيادة (spill = قوة شيل الأخضر)
          const tC = (bl ? b - Math.max(r, g) : g - Math.max(r, b)) / kd
          const aC = Math.min(1, Math.max(0, (0.9 - tC) / 0.5))
          let a = Math.min(Math.min(1, Math.max(0, (Math.hypot(r - k[0], g - k[1], b - k[2]) - cut) / soft)), 1 + (aC - 1) * spill)
          a = Math.min(1, Math.max(0, (a - ed) / (1 - ed)))
          const ur = Math.max(0, r - (1 - a) * k[0])
          let ug = Math.max(0, g - (1 - a) * k[1]), ub = Math.max(0, b - (1 - a) * k[2])
          if (bl) { ub -= Math.max(0, ub - Math.max(ur, ug)) * spill; ub = Math.max(ub, Math.min(ur, ug)) } else { ug -= Math.max(0, ug - Math.max(ur, ub)) * spill; ug = Math.max(ug, Math.min(ur, ub)) }
          const inv = a > 0.004 ? 255 / a : 0
          px[i] = Math.min(a, ur) * inv
          px[i + 1] = Math.min(a, ug) * inv
          px[i + 2] = Math.min(a, ub) * inv
          px[i + 3] = a * 255
          continue
        }
        const t = (bl ? b - Math.max(r, g) : g - Math.max(r, b)) / kd
        const q = i >> 2, ux = (q % w) / w, uy = Math.floor(q / w) / h
        const a = Math.min(1, Math.max(0, (Math.min(1, Math.max(0, (cut - t) / soft)) - ed) / (1 - ed))) * (FADE ? ss(ux) * ss(1 - ux) * ss(uy) * ss(1 - uy) : 1), m = 1 - a
        const pr = Math.min(1, Math.max(0, r - m * k[0]))
        let pg = Math.min(1, Math.max(0, g - m * k[1])), pb = Math.min(1, Math.max(0, b - m * k[2]))
        if (bl) { pb -= Math.max(0, pb - Math.max(pr, pg)) * spill; pb = Math.max(pb, Math.min(pr, pg)) } else { pg -= Math.max(0, pg - Math.max(pr, pb)) * spill; pg = Math.max(pg, Math.min(pr, pb)) }
        // canvas 2D مش premultiplied: بنقسم على الشفافية
        const ia = a > 0.004 ? 255 / a : 0
        px[i] = Math.min(a, pr) * ia; px[i + 1] = Math.min(a, pg) * ia; px[i + 2] = Math.min(a, pb) * ia; px[i + 3] = a * 255
      }
      ctx.putImageData(im, 0, 0)
      return true
    },
    lost: () => false,
    dispose() { cv.width = cv.height = 1 },
  }
}

// force: 'canvas' للاختبار. بيرجع null لو الجهاز مش قادر خالص (وساعتها بنعرض الصورة المصغّرة)
export function makeKeyer(cv, force) {
  if (force !== 'canvas') { try { const k = glKeyer(cv); if (k) return k } catch { /* */ } }
  try { return cpuKeyer(cv) } catch { return null }
}

// صورة مصغّرة شفافة (webp) من لقطة في الفيديو — بتتعمل أوتوماتيك وقت الرفع
export async function posterOf(video, cfg, at = 0.5) {
  const t0 = video.currentTime
  await seek(video, (video.duration || 1) * at)
  const cv = document.createElement('canvas')
  const k = cpuKeyer(cv)
  k.draw(video, cfg)
  await seek(video, t0)
  // قص المساحة الشفافة
  const ctx = cv.getContext('2d'), { width: w, height: h } = cv, px = ctx.getImageData(0, 0, w, h).data
  let x0 = w, y0 = h, x1 = 0, y1 = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (x1 <= x0 || y1 <= y0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1 }
  const s = Math.max(x1 - x0, y1 - y0) + 1, out = document.createElement('canvas')
  out.width = out.height = 256
  out.getContext('2d').drawImage(cv, x0, y0, x1 - x0 + 1, y1 - y0 + 1, (256 - (x1 - x0 + 1) * 256 / s) / 2, (256 - (y1 - y0 + 1) * 256 / s) / 2, (x1 - x0 + 1) * 256 / s, (y1 - y0 + 1) * 256 / s)
  return new Promise((res) => out.toBlob((b) => res(b), 'image/webp', 0.9))
}
