// 🏹 GOLDEN ARCHER — حسبة اللعبة (الأهداف ومكانها والنقاط)
// ⚠️ نفس الكود بالظبط في server/pb_hooks/archerlib.js (السيرفر بيعيد حساب الجولة كلها من الأسهم علشان يمنع الغش)
//    الاختبار server/test/archer.test.mjs بيتأكد إن الاتنين بيطلعوا نفس النتيجة
// الحسبة كلها جمع وضرب وقسمة بس (من غير sin/cos) علشان تطلع نفس الأرقام بالظبط على أي جهاز وعلى السيرفر
// الساحة: 720 × 1280 (طولي). الأهداف بتتحرك جوه FIELD، والقوس تحت

// === shared:start ===
var FIELD = { x0: 70, x1: 650, y0: 170, y1: 760 }
var W = 720, H = 1280
var FLIGHT = 300 // السهم بياخد ٣٠٠ مللي ثانية لحد ما يوصل (الإصابة بتتحسب لما يوصل)
var MIN_GAP = 320 // أقل وقت بين سهمين (شد القوس)
var RINGS = [0.2, 0.5, 0.93] // المركز، الوسط، الخارجي (نسبة من نص قطر الهدف)
var DEFAULTS = {
  duration: 60,
  difficulty: "normal",
  points: { normal: [10, 20, 50], gold: [25, 50, 100], special: [50, 100, 200] },
  speed: { normal: 1, gold: 1, special: 1 },
  size: { normal: 1, gold: 1, special: 1 },
  modes: { solo: true, duel: true, room: true },
}
var DIFF = { easy: 0.8, normal: 1, hard: 1.25 }

function rng(seed) {
  var x = (seed >>> 0) || 0x9e3779b9
  return function () {
    x ^= x << 13; x >>>= 0
    x ^= x >>> 17
    x ^= x << 5; x >>>= 0
    return x / 4294967296
  }
}
function pingpong(v, lo, hi) {
  var r = hi - lo
  if (r <= 0) return lo
  var m = (v - lo) % (2 * r)
  if (m < 0) m += 2 * r
  return m <= r ? lo + m : hi - (m - r)
}
function num(v, lo, hi, d) { v = Number(v); return v >= lo && v <= hi ? v : d }
// الإعدادات بعد التنضيف (من لوحة الأدمن)
function settings(s) {
  s = s || {}
  var out = { duration: Math.round(num(s.duration, 30, 120, DEFAULTS.duration)), difficulty: DIFF[s.difficulty] ? s.difficulty : "normal", points: {}, speed: {}, size: {}, modes: {} }
  var types = ["normal", "gold", "special"]
  for (var i = 0; i < types.length; i++) {
    var k = types[i], p = (s.points && s.points[k]) || DEFAULTS.points[k]
    out.points[k] = [0, 1, 2].map(function (j) { return Math.round(num(p[j], 1, 1000, DEFAULTS.points[k][j])) })
    out.speed[k] = Math.round(num(s.speed && s.speed[k], 0.5, 2, 1) * 100) / 100
    out.size[k] = Math.round(num(s.size && s.size[k], 0.6, 1.6, 1) * 100) / 100
  }
  var m = s.modes || {}
  out.modes = { solo: m.solo !== false, duel: m.duel !== false, room: m.room !== false }
  return out
}

// جدول الأهداف كله من الـ seed (مابيتأثرش بالأسهم): كل هدف ليه وقت ظهور ومدة ومسار
// المراحل: أول ٣/١ سهل وكبير، التاني أصغر وبيظهر الذهبي، الأخير أسرع وبيظهر البنفسجي
function schedule(seed, set) {
  var r = rng(seed), dur = set.duration * 1000, diff = DIFF[set.difficulty] || 1
  var p1 = dur / 3, p2 = (dur * 2) / 3
  var list = [], id = 0
  function phase(t) { return t < p1 ? 0 : t < p2 ? 1 : 2 }
  function add(type, t0, life, rad, sx, sy) {
    var x = FIELD.x0 + rad + r() * (FIELD.x1 - FIELD.x0 - 2 * rad)
    var y = FIELD.y0 + rad + r() * (FIELD.y1 - FIELD.y0 - 2 * rad)
    var vx = (r() < 0.5 ? -1 : 1) * sx * (0.85 + r() * 0.3)
    var vy = sy ? (r() < 0.5 ? -1 : 1) * sy * (0.85 + r() * 0.3) : 0
    list.push({ id: id++, type: type, t0: Math.round(t0), life: Math.round(life), r: Math.round(rad), x: Math.round(x), y: Math.round(y), vx: Math.round(vx), vy: Math.round(vy) })
  }
  // العادي: دايماً فيه ٢–٣ أهداف
  var NR = [88, 72, 62], NS = [70, 115, 165], NG = [2400, 2100, 1800], NL = [5600, 4600, 3800]
  add("normal", 0, NL[0], NR[0] * set.size.normal, NS[0] * set.speed.normal * diff, 0)
  add("normal", 300, NL[0], NR[0] * set.size.normal, NS[0] * set.speed.normal * diff, 0)
  for (var t = 1600; t < dur - 800; ) {
    var ph = phase(t)
    add("normal", t, NL[ph], NR[ph] * set.size.normal, NS[ph] * set.speed.normal * diff, ph === 2 ? NS[ph] * 0.35 * set.speed.normal * diff : 0)
    t += NG[ph] * (0.8 + r() * 0.4)
  }
  // الذهبي: من المرحلة التانية
  for (var g = p1 + 600; g < dur - 1200; ) {
    var gp = phase(g)
    add("gold", g, gp === 2 ? 3400 : 3900, (gp === 2 ? 52 : 58) * set.size.gold, (gp === 2 ? 250 : 200) * set.speed.gold * diff, (gp === 2 ? 90 : 50) * set.speed.gold * diff)
    g += 5200 * (0.75 + r() * 0.5)
  }
  // البنفسجي المميز: في المرحلة الأخيرة بس، وبيظهر لفترة قصيرة
  for (var s = p2 + 1500; s < dur - 1500; ) {
    add("special", s, 2700, 48 * set.size.special, 240 * set.speed.special * diff, 200 * set.speed.special * diff)
    s += 6200 * (0.8 + r() * 0.4)
  }
  return list
}
// مكان الهدف في لحظة معينة (أو null لو مش ظاهر)
function posAt(tg, t) {
  if (t < tg.t0 || t >= tg.t0 + tg.life) return null
  var dt = (t - tg.t0) / 1000
  return {
    x: pingpong(tg.x + tg.vx * dt, FIELD.x0 + tg.r, FIELD.x1 - tg.r),
    y: tg.vy ? pingpong(tg.y + tg.vy * dt, FIELD.y0 + tg.r, FIELD.y1 - tg.r) : tg.y,
  }
}
// سهم واحد: بيوصل بعد FLIGHT. بيصيب أقرب هدف ظاهر (اللي فوق = الأحدث لو متداخلين)
function resolve(list, dead, shot, set) {
  var t = shot.t + FLIGHT, best = null
  for (var i = list.length - 1; i >= 0; i--) {
    var tg = list[i]
    if (dead[tg.id] || t < tg.t0 || t >= tg.t0 + tg.life) continue
    var p = posAt(tg, t), dx = shot.x - p.x, dy = shot.y - p.y, d2 = dx * dx + dy * dy, rr = tg.r * tg.r
    if (d2 > rr * RINGS[2] * RINGS[2]) continue
    var ring = d2 <= rr * RINGS[0] * RINGS[0] ? 2 : d2 <= rr * RINGS[1] * RINGS[1] ? 1 : 0
    best = { id: tg.id, type: tg.type, ring: ring, pts: set.points[tg.type][ring], x: p.x, y: p.y }
    break
  }
  if (best) dead[best.id] = 1
  return best
}
// التحقق من الأسهم (ترتيب، وقت، مكان، سرعة)
function validShots(shots, set) {
  if (!Array.isArray(shots)) return "shots"
  var dur = set.duration * 1000, max = Math.ceil(dur / MIN_GAP) + 1
  if (shots.length > max) return "too many"
  var last = -MIN_GAP
  for (var i = 0; i < shots.length; i++) {
    var s = shots[i]
    if (!s || typeof s.t !== "number" || typeof s.x !== "number" || typeof s.y !== "number") return "bad shot"
    if (!(s.t >= 0 && s.t <= dur) || s.x < 0 || s.x > W || s.y < 0 || s.y > H) return "out of range"
    if (s.t - last < MIN_GAP - 5) return "too fast"
    last = s.t
  }
  return ""
}
// الجولة كلها من الأول (السيرفر بيستعملها علشان النتيجة الرسمية)
function replay(seed, set, shots) {
  var list = schedule(seed, set), dead = {}, out = { score: 0, shots: shots.length, hits: 0, bulls: 0, combo: 0, maxCombo: 0, byType: { normal: 0, gold: 0, special: 0 } }
  for (var i = 0; i < shots.length; i++) {
    var h = resolve(list, dead, shots[i], set)
    if (h) {
      out.score += h.pts; out.hits++; out.byType[h.type]++
      if (h.ring === 2) out.bulls++
      out.combo++; if (out.combo > out.maxCombo) out.maxCombo = out.combo
    } else out.combo = 0
  }
  out.acc = out.shots ? Math.round((out.hits / out.shots) * 1000) / 10 : 0
  delete out.combo
  return out
}
// === shared:end ===

export { FIELD, W, H, FLIGHT, MIN_GAP, RINGS, DEFAULTS, rng, pingpong, settings, schedule, posAt, resolve, validShots, replay }
