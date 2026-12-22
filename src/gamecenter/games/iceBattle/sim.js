// 🐧 ICE BATTLE — حسبة اللعبة: الفيزيا، والبوتات، والقدرات، وانكماش الجزيرة
// ⚠️ نفس الكود بالظبط في server/pb_hooks/icesim.js (السيرفر هو الحكم: بيشغّل الماتش أونلاين، وبيعيد حساب الفردي)
//    الاختبار server/test/ice.test.mjs بيتأكد إن الاتنين متطابقين
// الحسبة كلها جمع وطرح وضرب وقسمة وجذر بس (من غير sin/cos) علشان تطلع نفس الأرقام على أي جهاز وعلى السيرفر
// الإحداثيات منطقية: نص الجزيرة (0,0) ونص قطرها R. الرسم بيضغط المحور الرأسي (K) علشان شكل 2.5D

// === shared:start ===
var STEP = 50, HZ = 20, DT = 0.05 // ٢٠ خطوة في الثانية
var K = 0.75 // نسبة ارتفاع سطح الجليد لعرضه في الرسم
var R0 = 300, RMIN = 95, PR = 30, OBR = 34, PUR = 24
var PHYS = { acc: 760, maxv: 235, fric: 0.92, dash: 400, dashT: 6, rest: 0.6, spdMul: 1.45, spdT: 100, shT: 80, shK: 0.25, pdMul: 2.2, dashK: 1.5, vmax: 900, puLife: 160, puMax: 2, elimWin: 60, fallT: 14, ot: 10 }
var DEFAULTS = {
  duration: 60, maxPlayers: 4, ai: "normal", shrink: 1, dashCd: 2.5,
  power: { speed: true, shield: true, power: true, every: 7 },
  modes: { solo: true, online: true },
}
var AI = { easy: { think: 6, noise: 0.5, dash: 0.25, edge: 95 }, normal: { think: 3, noise: 0.25, dash: 0.6, edge: 78 }, hard: { think: 2, noise: 0.1, dash: 0.9, edge: 66 } }
var SPAWN = [[-150, -150], [150, -150], [150, 150], [-150, 150]]
var PU = ["speed", "shield", "power"]
// جدول الانكماش: [جزء من مدة الماتش، نص القطر]
var SHRINK = [[0, 300], [0.33, 300], [0.38, 250], [0.58, 250], [0.63, 205], [0.77, 205], [0.82, 165], [0.92, 165], [0.97, 135], [1, 135]]

function clampN(v, lo, hi, d) { v = Number(v); if (!(v === v) || v === Infinity || v === -Infinity) return d; return v < lo ? lo : v > hi ? hi : v }
function settings(s) {
  s = s || {}
  var p = s.power || {}, m = s.modes || {}
  return {
    duration: Math.round(clampN(s.duration, 30, 120, 60)),
    maxPlayers: Math.round(clampN(s.maxPlayers, 2, 4, 4)),
    ai: AI[s.ai] ? s.ai : "normal",
    shrink: Math.round(clampN(s.shrink, 0.5, 1.5, 1) * 100) / 100,
    dashCd: Math.round(clampN(s.dashCd, 1, 5, 2.5) * 10) / 10,
    power: { speed: p.speed !== false, shield: p.shield !== false, power: p.power !== false, every: Math.round(clampN(p.every, 3, 20, 7)) },
    modes: { solo: m.solo !== false, online: m.online !== false },
  }
}
function rnd(st) {
  var x = st.rs
  x ^= x << 13; x >>>= 0
  x ^= x >>> 17
  x ^= x << 5; x >>>= 0
  st.rs = x
  return x / 4294967296
}
function len(x, y) { return Math.sqrt(x * x + y * y) }
function maxTicks(set) { return (set.duration + PHYS.ot) * HZ }

// players: [{ id: 0..3 (المكان)، c: 0..3 (اللون)، bot: true/false }]
function init(seed, set, players) {
  var st = { t: 0, rs: (seed >>> 0) || 1, R: R0, warn: 0, ot: 0, end: 0, win: -1, p: [], o: [], u: [], nu: 100, ev: [] }
  for (var i = 0; i < players.length; i++) {
    var pl = players[i], sp = SPAWN[pl.id]
    var d = len(sp[0], sp[1])
    st.p.push({ id: pl.id, c: pl.c, bot: pl.bot ? 1 : 0, x: sp[0], y: sp[1], vx: 0, vy: 0, fx: -sp[0] / d, fy: -sp[1] / d, a: 1, f: 0, out: 0, dc: 0, da: 0, pd: 0, pw: 0, sp: 0, sh: 0, lh: -1, lt: 0, el: 0, by: -1, ax: 0, ay: 0 })
  }
  // ٣ بلورات جليد في أماكن عشوائية (بعيد عن أماكن البداية وعن بعض)
  var tries = 0
  while (st.o.length < 3 && tries < 300) {
    tries++
    var x = (rnd(st) - 0.5) * 420, y = (rnd(st) - 0.5) * 420, dc = len(x, y)
    if (dc < 70 || dc > 210) continue
    var ok = true
    for (var s = 0; s < 4; s++) if (len(x - SPAWN[s][0], y - SPAWN[s][1]) < 115) ok = false
    for (var k = 0; k < st.o.length; k++) if (len(x - st.o[k].x, y - st.o[k].y) < 130) ok = false
    if (ok) st.o.push({ x: x, y: y, r: OBR, a: 1 })
  }
  return st
}
// نص قطر الجزيرة في خطوة معينة
function radiusAt(t, set) {
  var D = set.duration * HZ, f = t / D, r = R0
  if (f >= 1) {
    var g = (t - D) / (PHYS.ot * HZ); if (g > 1) g = 1
    r = 135 + (RMIN - 135) * g
  } else {
    for (var i = 1; i < SHRINK.length; i++) {
      var a = SHRINK[i - 1], b = SHRINK[i]
      if (f <= b[0]) { r = b[0] === a[0] ? b[1] : a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]); break }
    }
  }
  r = R0 - (R0 - r) * set.shrink
  return r < RMIN ? RMIN : r
}
function alive(st) { var n = 0; for (var i = 0; i < st.p.length; i++) if (st.p[i].a) n++; return n }

// ===== البوت =====
function think(st, set, p) {
  var ai = AI[set.ai] || AI.normal
  if ((st.t + p.id) % ai.think !== 0) return { x: p.ax, y: p.ay, d: 0 }
  var d0 = len(p.x, p.y) || 1, R = st.R
  var opp = null, od = 1e9
  for (var i = 0; i < st.p.length; i++) {
    var q = st.p[i]
    if (q === p || !q.a) continue
    var dq = len(q.x - p.x, q.y - p.y)
    if (dq < od) { od = dq; opp = q }
  }
  var tx = p.x, ty = p.y
  if (opp) {
    // يروح ناحية الخصم من الجهة اللي جوه، علشان يزقه لبرّه
    var qd = len(opp.x, opp.y) || 1
    tx = opp.x - opp.x / qd * 24; ty = opp.y - opp.y / qd * 24
  }
  for (var u = 0; u < st.u.length; u++) {
    var pu = st.u[u], pd = len(pu.x - p.x, pu.y - p.y)
    if (pd < 170 && pd < od * 0.8) { tx = pu.x; ty = pu.y; od = pd }
  }
  var dx = tx - p.x, dy = ty - p.y, dl = len(dx, dy)
  if (dl > 0) { dx /= dl; dy /= dl }
  // يبعد عن الحرف
  var cw = (d0 / R) * (d0 / R) * 1.6
  if (d0 > R - ai.edge) cw = 3
  dx -= p.x / d0 * cw; dy -= p.y / d0 * cw
  var outV = (p.vx * p.x + p.vy * p.y) / d0
  if (outV > 120 && d0 > R * 0.6) { dx -= p.x / d0 * 1.5; dy -= p.y / d0 * 1.5 }
  // يبعد عن البلورات
  for (var k = 0; k < st.o.length; k++) {
    var ob = st.o[k]
    if (!ob.a) continue
    var ox = p.x - ob.x, oy = p.y - ob.y, odd = len(ox, oy)
    if (odd < 95 && odd > 0) { var w = (95 - odd) / 95 * 1.5; dx += ox / odd * w; dy += oy / odd * w }
  }
  dx += (rnd(st) - 0.5) * ai.noise * 2; dy += (rnd(st) - 0.5) * ai.noise * 2
  dl = len(dx, dy)
  if (dl > 0) { dx /= dl; dy /= dl }
  var dash = 0
  if (opp && p.dc === 0 && od < 130 && d0 < R - 60) {
    var ux = (opp.x - p.x) / (od || 1), uy = (opp.y - p.y) / (od || 1)
    if (ux * dx + uy * dy > 0.6 && rnd(st) < ai.dash) { dash = 1; dx = ux; dy = uy }
  }
  p.ax = Math.round(dx * 100); p.ay = Math.round(dy * 100)
  return { x: p.ax, y: p.ay, d: dash }
}

// ===== خطوة واحدة (٥٠ مللي ثانية) =====
// inputs[id] = { x: -100..100, y: -100..100, d: 0/1 } أو null (البوت هو اللي بيلعب)
function step(st, set, inputs) {
  if (st.end) return st
  var t = st.t, i, j, p, q
  st.ev = []
  var D = set.duration * HZ
  // الجزيرة بتصغر + تحذير قبلها بثانيتين
  var R = radiusAt(t, set), Rn = radiusAt(t + 40, set)
  st.R = R
  var w = Rn < R - 0.5 && radiusAt(t + 1, set) >= R - 0.001 ? 1 : 0
  if (w && !st.warn) st.ev.push({ k: "crack" })
  st.warn = w
  if (t === D && alive(st) > 1) { st.ot = 1; st.ev.push({ k: "ot" }) }
  for (i = 0; i < st.o.length; i++) {
    var ob = st.o[i]
    if (ob.a && len(ob.x, ob.y) > R - OBR * 0.4) { ob.a = 0; st.ev.push({ k: "obfall", x: ob.x, y: ob.y }) }
  }
  // الحركة
  for (i = 0; i < st.p.length; i++) {
    p = st.p[i]
    if (!p.a) {
      if (p.f > 0) { p.f--; p.x += p.vx * DT * 0.5; p.y += p.vy * DT * 0.5 }
      continue
    }
    var inp = (!p.bot && inputs && inputs[p.id]) ? inputs[p.id] : think(st, set, p)
    var ax = clampN(inp.x, -100, 100, 0) / 100, ay = clampN(inp.y, -100, 100, 0) / 100, al = len(ax, ay)
    if (al > 1) { ax /= al; ay /= al; al = 1 }
    if (al > 0.15) { p.fx = ax / al; p.fy = ay / al }
    var mul = p.sp > 0 ? PHYS.spdMul : 1, v0 = len(p.vx, p.vy)
    p.vx += ax * PHYS.acc * mul * DT; p.vy += ay * PHYS.acc * mul * DT
    if (inp.d && p.dc === 0) {
      var dx = al > 0.15 ? ax / al : p.fx, dy = al > 0.15 ? ay / al : p.fy
      p.vx += dx * PHYS.dash; p.vy += dy * PHYS.dash
      p.da = PHYS.dashT; p.dc = Math.round(set.dashCd * HZ)
      if (p.pw) { p.pd = PHYS.dashT; p.pw = 0 }
      st.ev.push({ k: "dash", id: p.id, pd: p.pd > 0 ? 1 : 0 })
    }
    p.vx *= PHYS.fric; p.vy *= PHYS.fric
    // التحكم مايزودش السرعة فوق الحد، بس الزقة من الخصم ممكن تعدّيه (وبتهدى بالاحتكاك)
    var cap = PHYS.maxv * mul * (p.da > 0 ? 2.6 : 1), v = len(p.vx, p.vy)
    if (v0 * PHYS.fric > cap) cap = v0 * PHYS.fric
    if (cap > PHYS.vmax) cap = PHYS.vmax
    if (v > cap) { p.vx = p.vx / v * cap; p.vy = p.vy / v * cap }
    p.x += p.vx * DT; p.y += p.vy * DT
    if (p.dc > 0) p.dc--
    if (p.da > 0) p.da--
    if (p.pd > 0) p.pd--
    if (p.sp > 0) p.sp--
    if (p.sh > 0) p.sh--
  }
  // التصادمات بين البطاريق
  for (i = 0; i < st.p.length; i++) {
    p = st.p[i]
    if (!p.a) continue
    for (j = i + 1; j < st.p.length; j++) {
      q = st.p[j]
      if (!q.a) continue
      var nx = q.x - p.x, ny = q.y - p.y, d = len(nx, ny)
      if (d >= PR * 2) continue
      if (d < 0.001) { nx = 1; ny = 0; d = 0.001 } else { nx /= d; ny /= d }
      var ov = (PR * 2 - d) / 2
      p.x -= nx * ov; p.y -= ny * ov; q.x += nx * ov; q.y += ny * ov
      var vr = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny
      if (vr <= 0) continue
      var J = vr * (1 + PHYS.rest) / 2
      var kp = 1 + (p.da > 0 ? PHYS.dashK - 1 : 0) + (p.pd > 0 ? PHYS.pdMul - 1 : 0)
      var kq = 1 + (q.da > 0 ? PHYS.dashK - 1 : 0) + (q.pd > 0 ? PHYS.pdMul - 1 : 0)
      var toQ = J * kp * (q.sh > 0 ? PHYS.shK : 1), toP = J * kq * (p.sh > 0 ? PHYS.shK : 1)
      // اللي بيخبط بيرتد شوية، واللي اتخبط بياخد الزقة
      q.vx += nx * toQ; q.vy += ny * toQ
      p.vx -= nx * toP * 0.6 + nx * J * 0.4; p.vy -= ny * toP * 0.6 + ny * J * 0.4
      if (toQ > 40) { q.lh = p.id; q.lt = t }
      if (toP > 40) { p.lh = q.id; p.lt = t }
      st.ev.push({ k: "hit", x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, s: Math.round(toQ > toP ? toQ : toP), sh: (q.sh > 0 || p.sh > 0) ? 1 : 0 })
    }
    // البلورات
    for (j = 0; j < st.o.length; j++) {
      var o = st.o[j]
      if (!o.a) continue
      var ex = p.x - o.x, ey = p.y - o.y, ed = len(ex, ey)
      if (ed >= PR + o.r) continue
      if (ed < 0.001) { ex = 1; ey = 0; ed = 0.001 } else { ex /= ed; ey /= ed }
      p.x = o.x + ex * (PR + o.r); p.y = o.y + ey * (PR + o.r)
      var vn = p.vx * ex + p.vy * ey
      if (vn < 0) { p.vx -= ex * vn * 1.7; p.vy -= ey * vn * 1.7; if (vn < -60) st.ev.push({ k: "bump", x: p.x - ex * PR, y: p.y - ey * PR }) }
    }
  }
  // القدرات: بتظهر وتختفي، واللي يعدّي عليها ياخدها
  var kinds = []
  for (i = 0; i < PU.length; i++) if (set.power[PU[i]]) kinds.push(i)
  if (kinds.length && t >= st.nu) {
    st.nu = t + set.power.every * HZ + Math.floor(rnd(st) * 3 * HZ)
    if (st.u.length < PHYS.puMax) {
      for (var tr = 0; tr < 12; tr++) {
        var px = (rnd(st) - 0.5) * 2 * R * 0.6, py = (rnd(st) - 0.5) * 2 * R * 0.6, ok = len(px, py) < R * 0.6
        for (j = 0; j < st.o.length && ok; j++) if (st.o[j].a && len(px - st.o[j].x, py - st.o[j].y) < OBR + PUR + 10) ok = false
        if (ok) { var kk = kinds[Math.floor(rnd(st) * kinds.length)]; st.u.push({ x: px, y: py, k: kk, t0: t }); st.ev.push({ k: "puspawn", x: px, y: py, p: kk }); break }
      }
    }
  }
  for (i = st.u.length - 1; i >= 0; i--) {
    var u = st.u[i], got = null
    if (t - u.t0 > PHYS.puLife || len(u.x, u.y) > R - 10) { st.u.splice(i, 1); continue }
    for (j = 0; j < st.p.length; j++) { q = st.p[j]; if (q.a && len(q.x - u.x, q.y - u.y) < PR + PUR) { got = q; break } }
    if (got) {
      if (u.k === 0) got.sp = PHYS.spdT
      else if (u.k === 1) got.sh = PHYS.shT
      else got.pw = 1
      st.ev.push({ k: "pu", id: got.id, p: u.k })
      st.u.splice(i, 1)
    }
  }
  // الوقوع في المية
  for (i = 0; i < st.p.length; i++) {
    p = st.p[i]
    if (!p.a || len(p.x, p.y) <= R) continue
    p.a = 0; p.f = PHYS.fallT; p.out = t + 1
    if (p.lh >= 0 && t - p.lt <= PHYS.elimWin) {
      for (j = 0; j < st.p.length; j++) if (st.p[j].id === p.lh && st.p[j].id !== p.id) { st.p[j].el++; p.by = p.lh }
    }
    st.ev.push({ k: "fall", id: p.id, x: p.x, y: p.y, by: p.by })
  }
  st.t = t + 1
  // النهاية: فاضل واحد بس، أو الوقت الإضافي خلص (تعادل بين اللي فضلوا)
  var n = alive(st)
  if (n <= 1 && st.p.length > 1) {
    st.end = st.t
    st.win = -1
    for (i = 0; i < st.p.length; i++) if (st.p[i].a) st.win = st.p[i].id
    st.ev.push({ k: "end", win: st.win })
  } else if (st.t >= maxTicks(set)) {
    st.end = st.t; st.win = -1
    st.ev.push({ k: "end", win: -1 })
  }
  return st
}

// الترتيب: الفايز، بعده اللي فضلوا (تعادل)، بعده حسب آخر واحد وقع
function results(st) {
  var list = st.p.map(function (p) { return { id: p.id, c: p.c, bot: p.bot, el: p.el, out: p.out, alive: p.a, win: st.win === p.id ? 1 : 0, draw: st.win < 0 && p.a ? 1 : 0 } })
  list.sort(function (a, b) { return (b.win - a.win) || (b.alive - a.alive) || (b.out - a.out) || (a.id - b.id) })
  for (var i = 0; i < list.length; i++) {
    var x = list[i], prev = list[i - 1]
    if (x.win || x.draw) x.rank = 1
    else if (prev && !prev.alive && prev.out === x.out) x.rank = prev.rank // وقعوا في نفس اللحظة
    else x.rank = i + 1
  }
  return list
}

// ===== الفردي: إعادة الجولة على السيرفر من الأوامر =====
// log = { mv: [[tick, x, y], ...] (تغييرات الاتجاه), ds: [tick, ...] (ضغطات الاندفاع) }
function validLog(log, set) {
  if (!log || typeof log !== "object") return false
  var mv = log.mv, ds = log.ds, mt = maxTicks(set)
  if (!Array.isArray(mv) || !Array.isArray(ds) || mv.length > 4000 || ds.length > mt / 10 + 5) return false
  var last = -1
  for (var i = 0; i < mv.length; i++) {
    var m = mv[i]
    if (!Array.isArray(m) || m.length !== 3) return false
    for (var k = 0; k < 3; k++) if (typeof m[k] !== "number" || Math.floor(m[k]) !== m[k]) return false
    if (m[0] <= last || m[0] < 0 || m[0] > mt || m[1] < -100 || m[1] > 100 || m[2] < -100 || m[2] > 100) return false
    last = m[0]
  }
  last = -1
  for (i = 0; i < ds.length; i++) {
    if (typeof ds[i] !== "number" || Math.floor(ds[i]) !== ds[i] || ds[i] <= last || ds[i] < 0 || ds[i] > mt) return false
    last = ds[i]
  }
  return true
}
function soloPlayers(color) {
  var out = [{ id: 0, c: color, bot: false }], cs = [0, 1, 2, 3].filter(function (c) { return c !== color })
  for (var i = 1; i < 4; i++) out.push({ id: i, c: cs[i - 1], bot: true })
  return out
}
function replay(seed, set, color, log) {
  var st = init(seed, set, soloPlayers(color))
  var mi = 0, di = 0, cur = { x: 0, y: 0, d: 0 }, inputs = [cur, null, null, null], humanOut = 0
  while (!st.end) {
    while (mi < log.mv.length && log.mv[mi][0] <= st.t) { cur.x = log.mv[mi][1]; cur.y = log.mv[mi][2]; mi++ }
    cur.d = 0
    while (di < log.ds.length && log.ds[di] < st.t) di++
    if (di < log.ds.length && log.ds[di] === st.t) { cur.d = 1; di++ }
    step(st, set, inputs)
    if (!humanOut && !st.p[0].a) humanOut = st.t
  }
  return { st: st, res: results(st), humanOut: humanOut || st.end }
}
// === shared:end ===

export { STEP, HZ, DT, K, R0, RMIN, PR, OBR, PUR, PHYS, DEFAULTS, AI, SPAWN, PU, settings, rnd, init, radiusAt, alive, think, step, results, validLog, soloPlayers, replay, maxTicks }
