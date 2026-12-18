// ✨ محرك التجميل والفلاتر (WebGL): كل الشغل على كارت الشاشة في الموبايل نفسه، والمتفرجين بيشوفوا النتيجة زي المضيف
// - تنعيم للبشرة بس (فلتر بيحافظ على الحواف + كشف لون البشرة)، فالعينين والشعر والخلفية بيفضلوا واضحين
// - تفتيح وتوريد وتوحيد لون وشيل لمعة ووضوح تفاصيل
// - فلاتر ألوان وستايلات (كرتون، رصاص، ألوان مائية، كوميكس، أنمي)
// - إضاءة ذكية: لو المكان ضلمة بيرفع الإضاءة على الوش لوحده
// - حماية الموبايل: لو الفريمات قلّت بينزل للجودة الأخف لوحده
// بيتعامل مع LiveKit كـ processor (setProcessor) — ولو الموبايل مافيهوش WebGL بيرجع null والكود القديم بيكمّل
import { GRADES, BEAUTY_OFF } from './looks.js'

const VS = `attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`

const fs = (taps) => `precision mediump float;
varying vec2 v;
uniform sampler2D t; uniform vec2 px; uniform float tm;
uniform float uSm, uWh, uEv, uRo, uSh, uSp, uLift;
uniform float ex, co, sa, te, ti, fa, vi, gr, gy, se, spl, mixv; uniform vec3 shc, hic; uniform float sty;
float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
float skin(vec3 c){
  float y = lum(c); float cb = (c.b - y) * .564 + .5; float cr = (c.r - y) * .713 + .5;
  return smoothstep(.27, .32, cb) * (1. - smoothstep(.49, .54, cb)) * smoothstep(.51, .55, cr) * (1. - smoothstep(.68, .73, cr)) * smoothstep(.1, .22, y);
}
float rnd(vec2 s){ return fract(sin(dot(s, vec2(12.9898, 78.233))) * 43758.5453); }
float edge(vec2 o){
  float a = lum(texture2D(t, v + vec2(-o.x, -o.y)).rgb), b = lum(texture2D(t, v + vec2(0., -o.y)).rgb), c = lum(texture2D(t, v + vec2(o.x, -o.y)).rgb);
  float d = lum(texture2D(t, v + vec2(-o.x, 0.)).rgb), f = lum(texture2D(t, v + vec2(o.x, 0.)).rgb);
  float g = lum(texture2D(t, v + vec2(-o.x, o.y)).rgb), h = lum(texture2D(t, v + vec2(0., o.y)).rgb), i = lum(texture2D(t, v + vec2(o.x, o.y)).rgb);
  float gx = -a - 2. * d - g + c + 2. * f + i, gy2 = -a - 2. * b - c + g + 2. * h + i;
  return sqrt(gx * gx + gy2 * gy2);
}
void main(){
  vec3 c = texture2D(t, v).rgb;
  float sk = skin(c);
  // فلتر بيحافظ على الحواف: بيجمع النقط اللي لونها قريب من النقطة بس
  vec3 acc = c; float ws = 1.; vec3 mean = vec3(0.);
  float R = 1.2 + 3.2 * uSm;
  float kr = mix(55., 14., uSm * sk); // على البشرة بنوسّع مدى الألوان اللي بتتنعّم
  for (int i = 0; i < ${taps}; i++) {
    float a = float(i) * ${(6.2832 / taps).toFixed(5)};
    vec2 d = vec2(cos(a), sin(a));
    vec3 s1 = texture2D(t, v + d * px * R).rgb;
    vec3 s2 = texture2D(t, v + d * px * R * 2.1).rgb;
    mean += s1 + s2;
    float d1 = distance(s1, c), d2 = distance(s2, c);
    float w1 = exp(-d1 * d1 * kr), w2 = exp(-d2 * d2 * kr) * .8;
    acc += s1 * w1 + s2 * w2; ws += w1 + w2;
  }
  vec3 b = acc / ws; mean /= float(${taps * 2});
  vec3 o = mix(c, b, clamp(uSm * sk * 1.15, 0., .92));
  // شيل الحبوب والبقع: النقطة اللي أغمق من اللي حواليها على البشرة بتاخد لون اللي حواليها
  float spot = clamp((lum(mean) - lum(c)) * 7. - .05, 0., 1.) * skin(mean) * clamp(uSm * 2.2, 0., 1.);
  o = mix(o, mean, spot);
  float lo = lum(o);
  o = lo + mix(o - lo, b - lum(b), uEv * sk * .8);
  o = mix(o, 1. - (1. - o) * (1. - o), uWh * sk * .55);
  o = mix(o, o * vec3(1.05, .96, .98) + vec3(.035, 0., .02), uRo * sk);
  o = mix(o, o * .9, uSh * sk * smoothstep(.72, .95, lum(o)));
  o += (c - mean) * uSp * (1. - skin(mean)) * 1.6;
  o += uLift * (1. - o) * (.45 + .55 * sk) * (1. - lum(o));
  o = clamp(o, 0., 1.);
  // الستايلات
  vec3 g = o;
  if (sty > .5) {
    // الحواف من غير النمش والحبوب اللي جوه البشرة (علشان الستايل مايطلعش منقّط)
    float e = edge(px * 2.) * (1. - .8 * skin(mean));
    if (sty < 1.5 || sty > 4.5) {
      float lv = sty > 4.5 ? 7. : 5.;
      vec3 q = floor(o * lv + .5) / lv;
      g = mix(q, vec3(0.), smoothstep(sty > 4.5 ? .35 : .25, sty > 4.5 ? .6 : .5, e));
    } else if (sty < 2.5) {
      float s = 1. - smoothstep(.06, .4, e);
      g = vec3(.97, .96, .93) * (s * .9 + .1 * lum(o)) - (rnd(v * 400.) - .5) * .04;
    } else if (sty < 3.5) {
      vec3 q = floor(mix(o, b, .5) * 6. + .5) / 6.;
      g = mix(q, q * .82, smoothstep(.2, .6, e)) * (.94 + .06 * rnd(floor(v * 180.)));
    } else {
      float lq = max(lum(o), .02); vec3 q = clamp(o * ((floor(lq * 4. + .5) / 4.) + .12) / lq, 0., 1.); // بيقسّم الإضاءة بس فاللون مايتغيرش
      vec2 cell = fract(v / (px * 6.)) - .5;
      float dot2 = step(length(cell), .5 * (1. - lum(q)));
      g = mix(q, q * .7, dot2 * .5);
      g = mix(g, vec3(0.), smoothstep(.3, .55, e));
    }
  }
  g *= exp2(ex);
  g.r += te * .07; g.b -= te * .07; g.g += ti * .05;
  g = (g - .5) * co + .5;
  float l = lum(g);
  g = mix(vec3(l), g, sa);
  g += (shc - .5) * spl * (1. - l) + (hic - .5) * spl * l;
  vec3 sp = vec3(dot(g, vec3(.393, .769, .189)), dot(g, vec3(.349, .686, .168)), dot(g, vec3(.272, .534, .131)));
  g = mix(g, sp, se);
  g = mix(g, vec3(lum(g)), gy);
  g = mix(g, g * .85 + .08, fa);
  g *= 1. - vi * smoothstep(.35, .85, distance(v, vec2(.5)));
  g += (rnd(v * (tm + 1.)) - .5) * gr;
  gl_FragColor = vec4(mix(o, clamp(g, 0., 1.), mixv), 1.);
}`

function compile(gl, taps) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s }
  const pr = gl.createProgram()
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs(taps)))
  gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr)
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || 'link')
  const u = {}
  for (const n of ['t', 'px', 'tm', 'uSm', 'uWh', 'uEv', 'uRo', 'uSh', 'uSp', 'uLift', 'ex', 'co', 'sa', 'te', 'ti', 'fa', 'vi', 'gr', 'gy', 'se', 'spl', 'mixv', 'shc', 'hic', 'sty']) u[n] = gl.getUniformLocation(pr, n)
  return { pr, u }
}

// المستويات: 0 كامل (12 اتجاه، لحد 960)، 1 متوسط (8، 720)، 2 خفيف (6، 540)
const LEVELS = [{ taps: 12, max: 960 }, { taps: 8, max: 720 }, { taps: 6, max: 540 }]

export function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')) } catch { return false }
}

export function makeBeautyProcessor(initialMode = 'none', initialStrength = 100, initialBeauty = BEAUTY_OFF, onPower) {
  if (!webglOk()) return null
  let mode = initialMode
  let strength = initialStrength
  let beauty = { ...initialBeauty }
  let level = 0
  let video = null, canvas = null, gl = null, progs = [], tex = null, out = null, timer = null
  let gen = 0, last = 0, lift = 0, lightAt = 0
  const probe = document.createElement('canvas'); probe.width = probe.height = 16
  const pctx = probe.getContext('2d', { willReadFrequently: true })
  // قياس الفريمات: لو المتوسط قل عن ~14 فريم 3 ثواني ورا بعض بننزل مستوى
  let fpsWin = [], slowSince = 0, fastSince = 0

  const setup = () => {
    canvas = document.createElement('canvas'); canvas.width = 540; canvas.height = 960
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power' })
    if (!gl) throw new Error('no webgl')
    progs = LEVELS.map((l) => compile(gl, l.taps))
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }

  // الإضاءة الذكية: مرة كل ثانية بنقيس متوسط الإضاءة على صورة صغيرة ١٦×١٦
  const measureLight = (now) => {
    if (now - lightAt < 1000) return
    lightAt = now
    if (!beauty.light) { lift = 0; return }
    try {
      pctx.drawImage(video, 0, 0, 16, 16)
      const d = pctx.getImageData(0, 0, 16, 16).data
      let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114
      const avg = s / (d.length / 4) / 255
      const want = Math.max(0, Math.min(0.45, (0.42 - avg) * 1.5))
      lift = lift * 0.7 + want * 0.3
    } catch { lift = 0 }
  }

  const adapt = (now) => {
    fpsWin.push(now); while (fpsWin.length && now - fpsWin[0] > 2000) fpsWin.shift()
    if (fpsWin.length < 6) return
    const fps = (fpsWin.length - 1) / ((now - fpsWin[0]) / 1000)
    if (fps < 14) { fastSince = 0; slowSince ||= now; if (now - slowSince > 3000 && level < 2) { level++; slowSince = 0; fpsWin = []; onPower?.(level) } }
    else if (fps > 21) { slowSince = 0; fastSince ||= now; if (now - fastSince > 20000 && level > 0) { level--; fastSince = 0; fpsWin = []; onPower?.(level) } }
    else { slowSince = 0; fastSince = 0 }
  }

  const schedule = (g) => {
    if (video?.requestVideoFrameCallback) video.requestVideoFrameCallback(() => draw(g))
    else timer = setTimeout(() => draw(g), 1000 / 24)
  }
  const draw = (g) => {
    if (!video || g !== gen) return
    schedule(g)
    const now = performance.now()
    if (now - last < 1000 / 25) return
    last = now
    if (video.readyState < 2 || !video.videoWidth) return
    adapt(now)
    measureLight(now)
    const k = Math.min(1, LEVELS[level].max / Math.max(video.videoWidth, video.videoHeight))
    const w = Math.round(video.videoWidth * k), h = Math.round(video.videoHeight * k)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    gl.viewport(0, 0, w, h)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video) } catch { return }
    const { pr, u } = progs[level]
    gl.useProgram(pr)
    const gr = GRADES[mode] || GRADES.none
    const s = Math.max(0, Math.min(100, strength)) / 100
    const B = (key) => (beauty[key] || 0) / 100
    gl.uniform1i(u.t, 0); gl.uniform2f(u.px, 1 / w, 1 / h); gl.uniform1f(u.tm, (now % 10000) / 1000)
    // فلتر «تنعيم» القديم: لو التنعيم مقفول بنحط تنعيم خفيف علشان الفلتر يفضل زي ما الناس متعودة
    gl.uniform1f(u.uSm, Math.max(B('smooth'), mode === 'smooth' ? 0.45 * s : 0))
    gl.uniform1f(u.uWh, B('whiten')); gl.uniform1f(u.uEv, B('even')); gl.uniform1f(u.uRo, B('rosy'))
    gl.uniform1f(u.uSh, B('shine')); gl.uniform1f(u.uSp, level === 2 ? 0 : B('sharpen')); gl.uniform1f(u.uLift, lift)
    gl.uniform1f(u.ex, gr.ex); gl.uniform1f(u.co, gr.co); gl.uniform1f(u.sa, gr.sa); gl.uniform1f(u.te, gr.te); gl.uniform1f(u.ti, gr.ti)
    gl.uniform1f(u.fa, gr.fa); gl.uniform1f(u.vi, gr.vi); gl.uniform1f(u.gr, gr.gr); gl.uniform1f(u.gy, gr.gy); gl.uniform1f(u.se, gr.se)
    gl.uniform1f(u.spl, gr.spl); gl.uniform3fv(u.shc, gr.shc); gl.uniform3fv(u.hic, gr.hic)
    gl.uniform1f(u.sty, gr.st); gl.uniform1f(u.mixv, mode === 'none' ? 0 : s)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  const start = (opts) => {
    video = opts.element
    if (!gl) setup()
    out = canvas.captureStream(24).getVideoTracks()[0]
    proc.processedTrack = out
    const g = ++gen
    const kick = () => { if (!video || g !== gen) return; if (video.readyState >= 2) draw(g); else timer = setTimeout(kick, 100) }
    kick()
  }
  const stop = () => { gen++; clearTimeout(timer); timer = null; video = null; try { out?.stop() } catch { /* خلاص */ } }
  const proc = {
    name: 'kemet-beauty',
    processedTrack: undefined,
    init: async (opts) => start(opts),
    restart: async (opts) => { stop(); start(opts) },
    destroy: async () => { stop(); try { gl?.getExtension('WEBGL_lose_context')?.loseContext() } catch { /* خلاص */ } gl = null },
    setMode: (m) => { mode = m },
    setStrength: (v) => { strength = v },
    setBeauty: (b) => { beauty = { ...b } },
    level: () => level,
  }
  return proc
}
