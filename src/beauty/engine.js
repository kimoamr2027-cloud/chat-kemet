// ✨ محرك التجميل والفلاتر والمؤثرات (WebGL + Canvas): كل الشغل على الموبايل نفسه، والمتفرجين بيشوفوا النتيجة زي المضيف
// - تنعيم للبشرة بس (فلتر بيحافظ على الحواف + كشف لون البشرة)، فالعينين والشعر والخلفية بيفضلوا واضحين
// - تفتيح وتوريد وتوحيد لون وشيل لمعة ووضوح تفاصيل
// - فلاتر ألوان وستايلات (كرتون، رصاص، ألوان مائية، كوميكس، أنمي)
// - إضاءة ذكية: لو المكان ضلمة بيرفع الإضاءة على الوش لوحده
// - حماية الموبايل: لو الفريمات قلّت بينزل للجودة الأخف لوحده
// - (لما المضيف يشغّلها) التعرف على الوش: تعديل الملامح، الميكب، الأسنان، الهالات، حاجات على الوش، مؤثرات بحركة الوش
// - فصل الشخص عن الخلفية: تغبيش أو صورة أو خلفية متحركة — وحركات الإيد
// بيتعامل مع LiveKit كـ processor (setProcessor) — ولو الموبايل مافيهوش WebGL بيرجع null والكود القديم بيكمّل
import { GRADES, BEAUTY_OFF, FX_DEFAULT, LIP_COLORS, SHADOW_COLORS } from './looks.js'
import { getFace, getSegmenter, getHands, P, LIPS_OUT, LIPS_IN, EYE_L_UP, EYE_R_UP, EYE_L_LOW, EYE_R_LOW, BROW_L, BROW_R } from './vision.js'
import { drawExtraMakeup } from './makeup.js'
import { makeOverlay } from './overlay.js'

const VS = `attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`
const NW = 12 // أقصى عدد نقط تشويه (أقل = أضمن على الموبايلات القديمة)

const fs = (taps) => `precision mediump float;
varying vec2 v;
uniform sampler2D t; uniform sampler2D mk; uniform sampler2D sg; uniform sampler2D bg;
uniform vec2 px; uniform float tm, asp;
uniform float uSm, uWh, uEv, uRo, uSh, uSp, uLift;
uniform float ex, co, sa, te, ti, fa, vi, gr, gy, se, spl, mixv; uniform vec3 shc, hic; uniform float sty;
uniform vec4 wp[${NW}]; uniform vec2 wd[${NW}]; uniform float uMirror;
uniform float uMk, uLip, uBlush, uLiner, uShadow, uBrow, uDark, uTeeth, uEyeW; uniform vec3 lipC, shadowC;
uniform float uBg;
vec2 U;
float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
float skin(vec3 c){
  float y = lum(c); float cb = (c.b - y) * .564 + .5; float cr = (c.r - y) * .713 + .5;
  return smoothstep(.27, .32, cb) * (1. - smoothstep(.49, .54, cb)) * smoothstep(.51, .55, cr) * (1. - smoothstep(.68, .73, cr)) * smoothstep(.1, .22, y);
}
float rnd(vec2 s){ return fract(sin(dot(s, vec2(12.9898, 78.233))) * 43758.5453); }
float edge(vec2 o){
  float a = lum(texture2D(t, U + vec2(-o.x, -o.y)).rgb), b = lum(texture2D(t, U + vec2(0., -o.y)).rgb), c = lum(texture2D(t, U + vec2(o.x, -o.y)).rgb);
  float d = lum(texture2D(t, U + vec2(-o.x, 0.)).rgb), f = lum(texture2D(t, U + vec2(o.x, 0.)).rgb);
  float g = lum(texture2D(t, U + vec2(-o.x, o.y)).rgb), h = lum(texture2D(t, U + vec2(0., o.y)).rgb), i = lum(texture2D(t, U + vec2(o.x, o.y)).rgb);
  float gx = -a - 2. * d - g + c + 2. * f + i, gy2 = -a - 2. * b - c + g + 2. * h + i;
  return sqrt(gx * gx + gy2 * gy2);
}
// تعديل الملامح: كل نقطة يا بتزق اللي حواليها (wd) يا بتكبّر/تصغّر (wp.w)
vec2 warp(vec2 uv){
  if (uMirror > .5 && uv.x > .5) uv.x = 1. - uv.x;
  vec2 o = uv;
  for (int i = 0; i < ${NW}; i++) {
    vec4 w = wp[i];
    if (w.z > 0.) {
      float d = length((uv - w.xy) * vec2(asp, 1.)) / w.z;
      if (d < 1.) {
        float f = 1. - d * d; f *= f;
        if (abs(wd[i].x) + abs(wd[i].y) > 0.) o -= wd[i] * f;
        else o = w.xy + (o - w.xy) * (1. - w.w * f);
      }
    }
  }
  return o;
}
void main(){
  U = warp(v);
  vec3 c = texture2D(t, U).rgb;
  float sk = skin(c);
  // فلتر بيحافظ على الحواف: بيجمع النقط اللي لونها قريب من النقطة بس
  vec3 acc = c; float ws = 1.; vec3 mean = vec3(0.);
  float R = 1.2 + 3.2 * uSm;
  float kr = mix(55., 14., uSm * sk); // على البشرة بنوسّع مدى الألوان اللي بتتنعّم
  for (int i = 0; i < ${taps}; i++) {
    float a = float(i) * ${(6.2832 / taps).toFixed(5)};
    vec2 d = vec2(cos(a), sin(a));
    vec3 s1 = texture2D(t, U + d * px * R).rgb;
    vec3 s2 = texture2D(t, U + d * px * R * 2.1).rgb;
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
  // الميكب والأسنان والعينين (ماسكات مرسومة من نقط الوش: ٣ مربعات جنب بعض)
  if (uMk > .5) {
    vec3 m0 = texture2D(mk, vec2(U.x / 3., U.y)).rgb;          // روج، بلاشر، كحل
    vec3 m1 = texture2D(mk, vec2(U.x / 3. + .33334, U.y)).rgb; // حواجب، ظل، تحت العين
    vec3 m2 = texture2D(mk, vec2(U.x / 3. + .66667, U.y)).rgb; // أسنان، بياض العين
    o += (1. - o) * .32 * m1.b * uDark;
    float lt = lum(o); float st = max(o.r, max(o.g, o.b)) - min(o.r, min(o.g, o.b));
    o = mix(o, vec3(min(1., lt * 1.15 + .08)), m2.r * uTeeth * smoothstep(.22, .5, lt) * (1. - smoothstep(.22, .5, st)) * .85);
    o = mix(o, vec3(min(1., lt * 1.12 + .06)), m2.g * uEyeW * smoothstep(.35, .6, lt) * (1. - smoothstep(.2, .45, st)) * .7);
    o = mix(o, clamp(o * lipC * 1.7 + lipC * .12, 0., 1.), m0.r * uLip * .85);
    o = mix(o, o * vec3(1.06, .9, .93) + vec3(.06, 0., .02), m0.g * uBlush * .8);
    o = mix(o, clamp(o * shadowC * 1.6, 0., 1.), m1.g * uShadow * .6);
    o = mix(o, o * .68, m1.r * uBrow * .75);
    o = mix(o, o * .18, m0.b * uLiner);
  }
  // الخلفية: الشخص فوق، والخلفية الجديدة ورا
  if (uBg > .5) {
    float m = smoothstep(.3, .75, texture2D(sg, U).r);
    o = mix(texture2D(bg, v).rgb, o, m);
  }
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

const UNI = ['t', 'mk', 'sg', 'bg', 'px', 'tm', 'asp', 'uSm', 'uWh', 'uEv', 'uRo', 'uSh', 'uSp', 'uLift', 'ex', 'co', 'sa', 'te', 'ti', 'fa', 'vi', 'gr', 'gy', 'se', 'spl', 'mixv', 'shc', 'hic', 'sty',
  'wp', 'wd', 'uMirror', 'uMk', 'uLip', 'uBlush', 'uLiner', 'uShadow', 'uBrow', 'uDark', 'uTeeth', 'uEyeW', 'lipC', 'shadowC', 'uBg']
function compile(gl, taps) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s }
  const pr = gl.createProgram()
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs(taps)))
  gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr)
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || 'link')
  const u = {}
  for (const n of UNI) u[n] = gl.getUniformLocation(pr, n === 'wp' || n === 'wd' ? n + '[0]' : n)
  return { pr, u }
}

// المستويات: 0 كامل (12 اتجاه، لحد 960)، 1 متوسط (8، 720)، 2 خفيف (6، 540)
const LEVELS = [{ taps: 12, max: 960 }, { taps: 8, max: 720 }, { taps: 6, max: 540 }]

export function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')) } catch { return false }
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
const colorOf = (list, id) => hex((list.find((x) => x[0] === id) || list[0])[1])

export function makeBeautyProcessor(initialMode = 'none', initialStrength = 100, initialBeauty = BEAUTY_OFF, onPower, initialFx = FX_DEFAULT) {
  if (!webglOk()) return null
  let mode = initialMode
  let strength = initialStrength
  let beauty = { ...initialBeauty }
  let fx = { ...FX_DEFAULT, ...initialFx }
  let bgImage = null
  let level = 0
  let video = null, canvas = null, gl = null, progs = [], out = null, timer = null
  let texV = null, texM = null, texS = null, texB = null
  let o2 = null, octx = null
  let gen = 0, last = 0, lift = 0, lightAt = 0, frameN = 0, lastTs = 0
  const probe = document.createElement('canvas'); probe.width = probe.height = 16
  const pctx = probe.getContext('2d', { willReadFrequently: true })
  // ماسكات الميكب (٣ مربعات جنب بعض) + الخلفية
  const mkC = document.createElement('canvas'); const mctx = mkC.getContext('2d')
  const bgC = document.createElement('canvas'); const bctx = bgC.getContext('2d')
  let segBuf = null, segW = 0, segH = 0, segReady = false
  // الموديلات (بتتحمّل أول مرة تتطلب بس)
  let face = null, seg = null, hands = null, loading = {}
  let lm = null, lmAt = 0, shapes = null, handList = []
  const cool = {}
  let flashSt = null // حاجة على الوش مؤقتة (مع الهدايا)
  const ov = makeOverlay()
  // قياس الفريمات: لو المتوسط قل عن ~14 فريم 3 ثواني ورا بعض بننزل مستوى
  let fpsWin = [], slowSince = 0, fastSince = 0

  const mkTex = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]))
    return t
  }
  const setup = () => {
    canvas = document.createElement('canvas'); canvas.width = 540; canvas.height = 960
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power' })
    if (!gl) throw new Error('no webgl')
    progs = LEVELS.map((l) => compile(gl, l.taps))
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    texV = mkTex(); texM = mkTex(); texS = mkTex(); texB = mkTex()
    o2 = document.createElement('canvas'); o2.width = 540; o2.height = 960
    octx = o2.getContext('2d', { alpha: false })
  }

  // بنجرّب نجهّز المحرك من الأول: لو الموبايل مش قادر (الشيدر مااتبناش) بنرجع null والفلتر القديم بيشتغل
  try { setup() } catch { return null }

  const needFace = () => fx.slim || fx.jaw || fx.chin || fx.nose || fx.cheek || fx.fore || fx.eyes || fx.dark || fx.eyeW || fx.teeth ||
    fx.lip || fx.blush || fx.liner || fx.shadow || fx.brow || fx.iris || fx.highlight || fx.sticker || fx.triggers || ['bigface', 'bigeyes', 'small'].includes(fx.funny) || fx.game || flashSt
  const ensure = (k, get, set) => { if (loading[k]) return; loading[k] = true; get().then(set).catch(() => { loading[k] = false; onPower?.(level, 'nofx') }) }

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

  // ===== الوش =====
  const runFace = (ts) => {
    if (!face) return
    const every = [1, 2, 3][level]
    if (frameN % every) return
    try {
      const r = face.detectForVideo(video, ts)
      const pts = r.faceLandmarks?.[0]
      if (!pts) { if (performance.now() - lmAt > 600) lm = null; return }
      if (!lm || lm.length !== pts.length) lm = pts.map((p) => ({ x: p.x, y: p.y }))
      else for (let i = 0; i < pts.length; i++) { lm[i].x += (pts[i].x - lm[i].x) * 0.55; lm[i].y += (pts[i].y - lm[i].y) * 0.55 }
      lmAt = performance.now()
      const cats = r.faceBlendshapes?.[0]?.categories
      shapes = cats ? Object.fromEntries(cats.map((c) => [c.categoryName, c.score])) : null
    } catch { /* فريم بايظ */ }
  }
  const pt = (i) => lm[i]
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const toward = (a, b, k) => [(b.x - a.x) * k, (b.y - a.y) * k]

  // نقط التشويه (تعديل الملامح + المضحك)
  const wpArr = new Float32Array(NW * 4), wdArr = new Float32Array(NW * 2)
  const buildWarps = (asp) => {
    wpArr.fill(0); wdArr.fill(0)
    if (!lm) return
    let n = 0
    const fw = Math.hypot((pt(P.cheekR).x - pt(P.cheekL).x) * asp, pt(P.cheekR).y - pt(P.cheekL).y)
    const ew = Math.hypot((pt(P.eyeLi).x - pt(P.eyeLo).x) * asp, pt(P.eyeLi).y - pt(P.eyeLo).y)
    const nose = pt(P.noseTip)
    const push = (p, r, s, d) => { if (n >= NW) return; wpArr.set([p.x, p.y, r, s || 0], n * 4); if (d) wdArr.set(d, n * 2); n++ }
    const a = (k) => (fx[k] || 0) / 100
    if (a('slim')) for (const i of [P.cheekL, P.cheekR, 132, 361]) push(pt(i), fw * 0.32, 0, toward(pt(i), nose, 0.07 * a('slim')))
    if (a('jaw')) { const c = mid(pt(P.chin), nose); for (const i of [P.jawL, P.jawR]) push(pt(i), fw * 0.28, 0, toward(pt(i), c, 0.1 * a('jaw'))) }
    if (a('chin')) push(pt(P.chin), fw * 0.3, 0, toward(pt(P.chin), nose, 0.09 * a('chin')))
    if (a('nose')) push(nose, fw * 0.14, 0.32 * a('nose'))
    if (a('cheek')) for (const [i, e] of [[P.cheekUpL, P.eyeL], [P.cheekUpR, P.eyeR]]) push(pt(i), fw * 0.2, 0, toward(pt(i), pt(e), 0.07 * a('cheek')))
    if (a('fore')) push(pt(P.top), fw * 0.36, 0, toward(pt(P.top), nose, 0.06 * a('fore')))
    if (a('eyes')) for (const i of [P.eyeL, P.eyeR]) push(pt(i), ew * 1.15, -0.28 * a('eyes'))
    if (fx.funny === 'bigface') push(nose, fw * 0.85, -0.45)
    if (fx.funny === 'small') push(nose, fw * 0.85, 0.4)
    if (fx.funny === 'bigeyes') for (const i of [P.eyeL, P.eyeR]) push(pt(i), ew * 1.7, -0.6)
  }

  // ماسكات الميكب/الأسنان/العينين
  const makeupOn = () => fx.lip || fx.blush || fx.liner || fx.shadow || fx.brow || fx.dark || fx.teeth || fx.eyeW
  const drawMasks = (w, h) => {
    const tw = 160, th = Math.max(1, Math.round(160 * h / w))
    if (mkC.width !== tw * 3 || mkC.height !== th) { mkC.width = tw * 3; mkC.height = th }
    const c = mctx
    c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.fillStyle = '#000'; c.fillRect(0, 0, tw * 3, th)
    c.globalCompositeOperation = 'lighter'
    try { c.filter = 'blur(1.5px)' } catch { /* مش مدعوم */ }
    const X = (p, k) => p.x * tw + k * tw, Y = (p) => p.y * th
    const poly = (ids, k) => { ids.forEach((i, j) => { const p = pt(i); if (j) c.lineTo(X(p, k), Y(p)); else c.moveTo(X(p, k), Y(p)) }); c.closePath() }
    const ew = Math.hypot(X(pt(P.eyeLi), 0) - X(pt(P.eyeLo), 0), Y(pt(P.eyeLi)) - Y(pt(P.eyeLo)))
    const fw = Math.hypot(X(pt(P.cheekR), 0) - X(pt(P.cheekL), 0), Y(pt(P.cheekR)) - Y(pt(P.cheekL)))
    // المربع ٠: روج (أحمر)، بلاشر (أخضر)، كحل (أزرق)
    c.fillStyle = '#f00'; c.beginPath(); poly(LIPS_OUT, 0); poly(LIPS_IN, 0); c.fill('evenodd')
    for (const [u, s] of [[P.cheekUpL, P.cheekL], [P.cheekUpR, P.cheekR]]) {
      const m = mid(pt(u), pt(s)); const g = c.createRadialGradient(X(m, 0), Y(m), 0, X(m, 0), Y(m), fw * 0.17)
      g.addColorStop(0, 'rgba(0,255,0,1)'); g.addColorStop(1, 'rgba(0,255,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(X(m, 0), Y(m), fw * 0.17, 0, 6.3); c.fill()
    }
    c.strokeStyle = '#00f'; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = Math.max(1, ew * 0.13)
    for (const [ids, outer] of [[EYE_L_UP, P.eyeLo], [EYE_R_UP, P.eyeRo]]) {
      c.beginPath(); ids.forEach((i, j) => { const p = pt(i); if (j) c.lineTo(X(p, 0), Y(p)); else c.moveTo(X(p, 0), Y(p)) }); c.stroke()
      const o = pt(outer), inner = pt(ids[ids.length - 1]); const dx = o.x - inner.x, dy = o.y - inner.y
      c.beginPath(); c.moveTo(X(o, 0), Y(o)); c.lineTo(X({ x: o.x + dx * 0.28, y: o.y + dy * 0.28 - 0.012 }, 0), Y({ y: o.y + dy * 0.28 - 0.012 })); c.stroke()
    }
    // المربع ١: حواجب (أحمر)، ظل العين (أخضر)، تحت العين (أزرق)
    c.fillStyle = '#f00'; for (const ids of [BROW_L, BROW_R]) { c.beginPath(); poly(ids, 1); c.fill() }
    c.fillStyle = '#0f0'; for (const [up, br] of [[EYE_L_UP, BROW_L], [EYE_R_UP, BROW_R]]) {
      c.beginPath(); up.forEach((i, j) => { const p = pt(i); if (j) c.lineTo(X(p, 1), Y(p)); else c.moveTo(X(p, 1), Y(p)) })
      for (let j = up.length - 1; j >= 0; j--) { const p = pt(up[j]); const b = pt(br[Math.min(br.length - 1, Math.round(j / (up.length - 1) * 4))]); c.lineTo(X({ x: p.x * 0.55 + b.x * 0.45 }, 1), Y({ y: p.y * 0.55 + b.y * 0.45 })) }
      c.closePath(); c.fill()
    }
    for (const ids of [EYE_L_LOW, EYE_R_LOW]) {
      const a = pt(ids[0]), b = pt(ids[ids.length - 1]), lo = pt(ids[4]); const cx = (a.x + b.x) / 2, cy = lo.y + Math.abs(b.x - a.x) * 0.22
      const g = c.createRadialGradient(X({ x: cx }, 1), Y({ y: cy }), 0, X({ x: cx }, 1), Y({ y: cy }), ew * 0.7)
      g.addColorStop(0, 'rgba(0,0,255,1)'); g.addColorStop(1, 'rgba(0,0,255,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(X({ x: cx }, 1), Y({ y: cy }), ew * 0.75, ew * 0.4, 0, 0, 6.3); c.fill()
    }
    // المربع ٢: أسنان (أحمر)، بياض العين (أخضر)
    c.fillStyle = '#f00'; c.beginPath(); poly(LIPS_IN, 2); c.fill()
    c.fillStyle = '#0f0'; for (const [up, low] of [[EYE_L_UP, EYE_L_LOW], [EYE_R_UP, EYE_R_LOW]]) {
      c.beginPath(); up.forEach((i, j) => { const p = pt(i); if (j) c.lineTo(X(p, 2), Y(p)); else c.moveTo(X(p, 2), Y(p)) })
      for (let j = low.length - 1; j >= 0; j--) { const p = pt(low[j]); c.lineTo(X(p, 2), Y(p)) } c.closePath(); c.fill()
    }
    c.filter = 'none'
  }

  // ===== الخلفية =====
  const runSeg = (ts) => {
    if (!seg || frameN % [2, 2, 3][level]) return
    try {
      const r = seg.segmentForVideo(video, ts)
      const m = r.confidenceMasks?.[0]
      if (m) {
        const f = m.getAsFloat32Array(); segW = m.width; segH = m.height
        if (!segBuf || segBuf.length !== f.length) segBuf = new Uint8Array(f.length)
        for (let i = 0; i < f.length; i++) segBuf[i] = segBuf[i] * 0.4 + f[i] * 255 * 0.6
        segReady = true
      }
      r.close?.()
    } catch { /* فريم بايظ */ }
  }
  const drawBg = (w, h, t) => {
    const mode = fx.bg
    const bw = mode === 'blur' ? 48 : 180, bh = Math.max(1, Math.round(bw * h / w))
    if (bgC.width !== bw || bgC.height !== bh) { bgC.width = bw; bgC.height = bh }
    const c = bctx
    if (mode === 'blur') { c.drawImage(video, 0, 0, bw, bh); return }
    if (mode === 'image') {
      if (!bgImage) { c.fillStyle = '#222'; c.fillRect(0, 0, bw, bh); return }
      const k = Math.max(bw / bgImage.width, bh / bgImage.height); c.drawImage(bgImage, (bw - bgImage.width * k) / 2, (bh - bgImage.height * k) / 2, bgImage.width * k, bgImage.height * k); return
    }
    if (mode === 'gradient') { const g = c.createLinearGradient(0, 0, bw, bh); const hh = (t * 20) % 360; g.addColorStop(0, `hsl(${hh},80%,60%)`); g.addColorStop(1, `hsl(${(hh + 120) % 360},80%,55%)`); c.fillStyle = g; c.fillRect(0, 0, bw, bh); return }
    if (mode === 'sea') { const g = c.createLinearGradient(0, 0, 0, bh); g.addColorStop(0, '#8fd3ff'); g.addColorStop(0.45, '#e9f7ff'); g.addColorStop(0.46, '#1d7fb8'); g.addColorStop(1, '#0a3d62'); c.fillStyle = g; c.fillRect(0, 0, bw, bh)
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; for (let i = 0; i < 9; i++) { const y = bh * 0.5 + i * bh * 0.055; c.beginPath(); for (let x = 0; x <= bw; x += 6) c.lineTo(x, y + Math.sin(x / 14 + t * 2 + i) * 2.2); c.stroke() }
      c.fillStyle = '#fff6c9'; c.beginPath(); c.arc(bw * 0.75, bh * 0.2, bw * 0.08, 0, 6.3); c.fill(); return }
    if (mode === 'rain') { c.fillStyle = '#2b3442'; c.fillRect(0, 0, bw, bh); c.strokeStyle = 'rgba(180,200,230,.5)'; c.lineWidth = 1
      for (let i = 0; i < 70; i++) { const x = (i * 37.7 + t * 30) % bw, y = (i * 91.3 + t * 260) % bh; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2, y + 9); c.stroke() } return }
    if (mode === 'city') { const g = c.createLinearGradient(0, 0, 0, bh); g.addColorStop(0, '#0b1030'); g.addColorStop(1, '#3a2a5e'); c.fillStyle = g; c.fillRect(0, 0, bw, bh)
      for (let i = 0; i < 14; i++) { const x = i * bw / 14, hgt = bh * (0.25 + ((i * 53) % 37) / 80); c.fillStyle = '#111428'; c.fillRect(x, bh - hgt, bw / 14 - 1, hgt)
        for (let wy = bh - hgt + 4; wy < bh - 3; wy += 6) for (let wx = x + 2; wx < x + bw / 14 - 3; wx += 4) if (((wx * 7 + wy * 13 + ((t * 0.5) | 0)) % 9) < 3) { c.fillStyle = 'rgba(255,214,120,.85)'; c.fillRect(wx, wy, 1.6, 2.4) } } return }
    if (mode === 'space') { c.fillStyle = '#05030f'; c.fillRect(0, 0, bw, bh); const g = c.createRadialGradient(bw * 0.3, bh * 0.35, 0, bw * 0.3, bh * 0.35, bw * 0.7); g.addColorStop(0, 'rgba(140,60,200,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, bw, bh)
      for (let i = 0; i < 90; i++) { const x = (i * 61.7) % bw, y = ((i * 97.3) + t * (4 + (i % 5) * 3)) % bh; c.fillStyle = `rgba(255,255,255,${0.4 + ((i * 13) % 6) / 10})`; c.fillRect(x, y, i % 7 ? 1 : 1.8, i % 7 ? 1 : 1.8) }
      c.fillStyle = '#e8a25c'; c.beginPath(); c.arc(bw * 0.78, bh * 0.75, bw * 0.12, 0, 6.3); c.fill(); return }
  }

  // ===== حركات الإيد =====
  const runHands = (ts, w, h, now) => {
    if (!hands || frameN % 3) return
    try {
      const r = hands.recognizeForVideo(video, ts)
      handList = (r.gestures || []).map((g, i) => ({ g: g[0]?.categoryName, s: g[0]?.score || 0, p: r.landmarks?.[i]?.[9] })).filter((x) => x.p && x.s > 0.6)
      for (const hd of handList) {
        const x = hd.p.x * w, y = hd.p.y * h
        if (hd.g === 'ILoveYou' && now - (cool.ily || 0) > 1200) { cool.ily = now; ov.burst('hearts', x, y, 18) }
        if (hd.g === 'Victory' && now - (cool.vic || 0) > 1200) { cool.vic = now; ov.burst('stars', x, y, 16) }
        if (hd.g === 'Thumb_Up' && now - (cool.thu || 0) > 1200) { cool.thu = now; ov.burst('coins', x, y, 14) }
      }
    } catch { handList = [] }
  }
  const drawFlag = (c, x, y, u, t) => {
    c.save(); c.translate(x, y - u * 0.4); c.strokeStyle = '#ddd'; c.lineWidth = u * 0.06; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -u * 1.6); c.stroke()
    c.fillStyle = '#e8283b'; c.beginPath(); c.moveTo(0, -u * 1.6); for (let i = 0; i <= 10; i++) c.lineTo(u * i * 0.1, -u * 1.6 + Math.sin(t * 6 + i * 0.7) * u * 0.06); for (let i = 10; i >= 0; i--) c.lineTo(u * i * 0.1, -u * 1.05 + Math.sin(t * 6 + i * 0.7) * u * 0.06); c.closePath(); c.fill(); c.restore()
  }

  // ===== مؤثرات بحركة الوش =====
  const triggers = (w, h, now) => {
    if (!shapes || !lm) return
    const mouth = mid(pt(P.lipTop), pt(P.lipBot)); const mx = mouth.x * w, my = mouth.y * h
    if (shapes.jawOpen > 0.45 && frameN % 3 === 0) ov.burst('hearts', mx, my, 2, 0.8)
    if ((shapes.eyeBlinkLeft || 0) > 0.55 && (shapes.eyeBlinkRight || 0) > 0.55 && now - (cool.blink || 0) > 900) { cool.blink = now; ov.burst('stars', w / 2, h * 0.2, 16) }
    if ((shapes.mouthSmileLeft || 0) > 0.6 && (shapes.mouthSmileRight || 0) > 0.6 && now - (cool.smile || 0) > 1400) { cool.smile = now; ov.burst('flowers', mx, my, 14) }
    if ((shapes.mouthPucker || 0) > 0.65 && now - (cool.kiss || 0) > 1600) { cool.kiss = now; ov.bigHeart(mx, my) }
  }
  const anchor = (w, h) => {
    if (!lm) return null
    let a = pt(P.eyeL), b = pt(P.eyeR); if (b.x < a.x) [a, b] = [b, a]
    const ax = a.x * w, ay = a.y * h, bx = b.x * w, by = b.y * h
    return { x: (ax + bx) / 2, y: (ay + by) / 2, ang: Math.atan2(by - ay, bx - ax), u: Math.hypot(bx - ax, by - ay) }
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
    frameN++
    adapt(now)
    measureLight(now)
    const ts = Math.max(lastTs + 1, Math.round(now)); lastTs = ts
    const k = Math.min(1, LEVELS[level].max / Math.max(video.videoWidth, video.videoHeight))
    const w = Math.round(video.videoWidth * k), h = Math.round(video.videoHeight * k)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; o2.width = w; o2.height = h }
    const t = now / 1000
    // الموديلات
    if (needFace()) { if (!face) ensure('face', getFace, (m) => { face = m }); runFace(ts) } else lm = null
    if (fx.bg) { if (!seg) ensure('seg', getSegmenter, (m) => { seg = m }); runSeg(ts) }
    if (fx.hands) { if (!hands) ensure('hands', getHands, (m) => { hands = m }); runHands(ts, w, h, now) } else handList = []
    const asp = w / h
    buildWarps(asp)
    const mk = !!(lm && makeupOn())
    if (mk) drawMasks(w, h)
    const bgOn = !!(fx.bg && segReady)
    if (bgOn) drawBg(w, h, t)

    gl.viewport(0, 0, w, h)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texV)
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video) } catch { return }
    if (mk) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texM); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, mkC) }
    if (bgOn) {
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, segW, segH, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, segBuf)
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texB); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bgC)
    }
    gl.activeTexture(gl.TEXTURE0)
    const { pr, u } = progs[level]
    gl.useProgram(pr)
    const gr = GRADES[mode] || GRADES.none
    const s = Math.max(0, Math.min(100, strength)) / 100
    const B = (key) => (beauty[key] || 0) / 100
    const F = (key) => (fx[key] || 0) / 100
    gl.uniform1i(u.t, 0); gl.uniform1i(u.mk, 1); gl.uniform1i(u.sg, 2); gl.uniform1i(u.bg, 3)
    gl.uniform2f(u.px, 1 / w, 1 / h); gl.uniform1f(u.tm, (now % 10000) / 1000); gl.uniform1f(u.asp, asp)
    // فلتر «تنعيم» القديم: لو التنعيم مقفول بنحط تنعيم خفيف علشان الفلتر يفضل زي ما الناس متعودة
    gl.uniform1f(u.uSm, Math.max(B('smooth'), mode === 'smooth' ? 0.45 * s : 0))
    gl.uniform1f(u.uWh, B('whiten')); gl.uniform1f(u.uEv, B('even')); gl.uniform1f(u.uRo, B('rosy'))
    gl.uniform1f(u.uSh, B('shine')); gl.uniform1f(u.uSp, level === 2 ? 0 : B('sharpen')); gl.uniform1f(u.uLift, lift)
    gl.uniform1f(u.ex, gr.ex); gl.uniform1f(u.co, gr.co); gl.uniform1f(u.sa, gr.sa); gl.uniform1f(u.te, gr.te); gl.uniform1f(u.ti, gr.ti)
    gl.uniform1f(u.fa, gr.fa); gl.uniform1f(u.vi, gr.vi); gl.uniform1f(u.gr, gr.gr); gl.uniform1f(u.gy, gr.gy); gl.uniform1f(u.se, gr.se)
    gl.uniform1f(u.spl, gr.spl); gl.uniform3fv(u.shc, gr.shc); gl.uniform3fv(u.hic, gr.hic)
    gl.uniform1f(u.sty, gr.st); gl.uniform1f(u.mixv, mode === 'none' ? 0 : s)
    gl.uniform4fv(u.wp, wpArr); gl.uniform2fv(u.wd, wdArr); gl.uniform1f(u.uMirror, fx.funny === 'mirror' ? 1 : 0)
    gl.uniform1f(u.uMk, mk ? 1 : 0)
    gl.uniform1f(u.uLip, F('lip')); gl.uniform1f(u.uBlush, F('blush')); gl.uniform1f(u.uLiner, F('liner')); gl.uniform1f(u.uShadow, F('shadow')); gl.uniform1f(u.uBrow, F('brow'))
    gl.uniform1f(u.uDark, F('dark')); gl.uniform1f(u.uTeeth, F('teeth')); gl.uniform1f(u.uEyeW, F('eyeW'))
    gl.uniform3fv(u.lipC, colorOf(LIP_COLORS, fx.lipC)); gl.uniform3fv(u.shadowC, colorOf(SHADOW_COLORS, fx.shadowC))
    gl.uniform1f(u.uBg, bgOn ? 1 : 0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    // الطبقة اللي فوق (بتتبث برضه)
    octx.drawImage(canvas, 0, 0)
    if (lm) {
      if (fx.funny !== 'mirror' && (fx.iris || fx.highlight)) drawExtraMakeup(octx, lm, w, h, fx)
      if (fx.triggers) triggers(w, h, now)
      const a = anchor(w, h)
      if (flashSt && now > flashSt.until) flashSt = null
      const st = flashSt?.id || fx.sticker
      if (st) ov.sticker(octx, st, a, t)
    }
    for (const hd of handList) if (hd.g === 'Open_Palm') drawFlag(octx, hd.p.x * w, hd.p.y * h, w * 0.12, t)
    ov.draw(octx, w, h, { weather: fx.weather, frame: fx.frame, nose: lm && fx.game ? { x: pt(P.noseTip).x * w, y: pt(P.noseTip).y * h } : null }, t)
  }

  const start = (opts) => {
    video = opts.element
    if (!gl) setup()
    out = o2.captureStream(24).getVideoTracks()[0]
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
    setFx: (f) => { const was = fx.game; fx = { ...FX_DEFAULT, ...f }; if (fx.game !== was) ov.setGame(fx.game); if (!fx.bg) segReady = false },
    setBgImage: (img) => { bgImage = img },
    // 🎁 مؤثر مؤقت (مع الهدايا والهدف): حاجة على الوش لكام ثانية + جزيئات
    flash: (sticker, ms = 5000, burstKind) => {
      if (sticker) flashSt = { id: sticker, until: performance.now() + ms }
      if (burstKind && o2) ov.burst(burstKind, o2.width / 2, o2.height * 0.35, 30, 1.3)
    },
    score: () => ov.score(),
    faceSeen: () => !!lm,
    level: () => level,
  }
  return proc
}
