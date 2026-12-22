// 💣 CRAZY BOMB — حسبة اللعبة: الحركة، والقنبلة، والرمي، والانفجار، والبوتات، والقدرات
// ⚠️ نفس الكود بالظبط في server/pb_hooks/bombsim.js (السيرفر هو الحكم: بيشغّل الماتش أونلاين، وبيعيد حساب الفردي)
//    الاختبار server/test/bomb.test.mjs بيتأكد إن الاتنين متطابقين
// الحسبة كلها جمع وطرح وضرب وقسمة وجذر بس (من غير sin/cos) علشان تطلع نفس الأرقام على أي جهاز وعلى السيرفر
// القوانين: القنبلة مع لاعب وعليها عداد. بتتنقل باللمس أو بالرمي. لما العداد يخلص، اللي ماسكها بيخرج.
// جولة ورا جولة بعداد أقصر، وآخر واحد فاضل هو اللي بيكسب.

// === shared:start ===
var STEP = 50, HZ = 20, DT = 0.05 // ٢٠ خطوة في الثانية
var K = 0.68 // نسبة ارتفاع أرضية الحلبة لعرضها في الرسم
var R0 = 300, PR = 28, CR = 32, PUR = 24, BR = 14
var PHYS = { acc: 950, maxv: 225, fric: 0.82, rest: 0.5, wall: 0.5, holdMul: 1.08, passCd: 14, throwSpd: 560, throwT: 13, spdMul: 1.4, spdT: 100, shT: 80, puLife: 160, puMax: 2, blast: 140, blastK: 430, gap: 40, gap0: 10, fallT: 30, vmax: 700 }
var DEFAULTS = {
  fuse: 15, fuseMin: 8, fuseStep: 2, throwCd: 2, maxPlayers: 4, ai: "normal",
  power: { speed: true, shield: true, every: 7 },
  modes: { solo: true, online: true },
}
var AI = { easy: { think: 6, noise: 0.6, thr: 0.2, flee: 0.8 }, normal: { think: 3, noise: 0.3, thr: 0.5, flee: 1 }, hard: { think: 2, noise: 0.12, thr: 0.85, flee: 1.2 } }
var SPAWN = [[-140, -140], [140, -140], [140, 140], [-140, 140]]
var PU = ["speed", "shield"]

function clampN(v, lo, hi, d) { v = Number(v); if (!(v === v) || v === Infinity || v === -Infinity) return d; return v < lo ? lo : v > hi ? hi : v }
function settings(s) {
  s = s || {}
  var p = s.power || {}, m = s.modes || {}
  var fuse = Math.round(clampN(s.fuse, 8, 30, 15))
  var fuseMin = Math.round(clampN(s.fuseMin, 4, 20, 8)); if (fuseMin > fuse) fuseMin = fuse
  return {
    fuse: fuse, fuseMin: fuseMin,
    fuseStep: Math.round(clampN(s.fuseStep, 0, 5, 2)),
    throwCd: Math.round(clampN(s.throwCd, 1, 5, 2) * 10) / 10,
    maxPlayers: Math.round(clampN(s.maxPlayers, 2, 4, 4)),
    ai: AI[s.ai] ? s.ai : "normal",
    power: { speed: p.speed !== false, shield: p.shield !== false, every: Math.round(clampN(p.every, 3, 20, 7)) },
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
// أقصى طول للماتش (أمان): ٣ جولات بأطول عداد + الفواصل
function maxTicks(set) { return (set.fuse * 3 + 20) * HZ }
function fuseAt(set, rd) { var f = set.fuse - set.fuseStep * rd; return (f < set.fuseMin ? set.fuseMin : f) * HZ }

// players: [{ id: 0..3 (المكان)، c: 0..3 (اللون)، bot: true/false }]
function init(seed, set, players) {
  var st = { t: 0, rs: (seed >>> 0) || 1, end: 0, win: -1, rd: 0, gap: PHYS.gap0, p: [], o: [], u: [], nu: 80, ev: [], b: { h: -1, t: 0, t0: 0, cd: 0, lf: -1, f: null } }
  for (var i = 0; i < players.length; i++) {
    var pl = players[i], sp = SPAWN[pl.id]
    var d = len(sp[0], sp[1])
    st.p.push({ id: pl.id, c: pl.c, bot: pl.bot ? 1 : 0, x: sp[0], y: sp[1], vx: 0, vy: 0, fx: -sp[0] / d, fy: -sp[1] / d, a: 1, f: 0, out: 0, tc: 0, sp: 0, sh: 0, el: 0, by: -1, ax: 0, ay: 0 })
  }
  // ٤ صناديق في أماكن عشوائية (بعيد عن أماكن البداية وعن بعض)
  var tries = 0
  while (st.o.length < 4 && tries < 400) {
    tries++
    var x = (rnd(st) - 0.5) * 460, y = (rnd(st) - 0.5) * 460, dc = len(x, y)
    if (dc < 60 || dc > 220) continue
    var ok = true
    for (var s = 0; s < 4; s++) if (len(x - SPAWN[s][0], y - SPAWN[s][1]) < 100) ok = false
    for (var k = 0; k < st.o.length; k++) if (len(x - st.o[k].x, y - st.o[k].y) < 120) ok = false
    if (ok) st.o.push({ x: x, y: y, r: CR })
  }
  return st
}
function alive(st) { var n = 0; for (var i = 0; i < st.p.length; i++) if (st.p[i].a) n++; return n }
function byId(st, id) { for (var i = 0; i < st.p.length; i++) if (st.p[i].id === id) return st.p[i]; return null }

// ===== البوت =====
function think(st, set, p) {
  var ai = AI[set.ai] || AI.normal
  if ((st.t + p.id) % ai.think !== 0) return { x: p.ax, y: p.ay, d: 0 }
  var b = st.b, dx = 0, dy = 0, thr = 0, i, q, d0 = len(p.x, p.y) || 1
  if (b.h === p.id) {
    // معايا القنبلة: أجري ورا أقرب واحد مش لابس درع، وأرميها لو قريب
    var tg = null, td = 1e9
    for (i = 0; i < st.p.length; i++) {
      q = st.p[i]
      if (q === p || !q.a) continue
      var dq = len(q.x - p.x, q.y - p.y) + (q.sh > 0 ? 400 : 0)
      if (dq < td) { td = dq; tg = q }
    }
    if (tg) {
      var lead = 0.25
      dx = tg.x + tg.vx * lead - p.x; dy = tg.y + tg.vy * lead - p.y
      var dl0 = len(dx, dy) || 1
      if (p.tc === 0 && td < 260 && td > PR * 3 && tg.sh === 0 && rnd(st) < ai.thr) thr = 1
      dx /= dl0; dy /= dl0
    }
  } else {
    // مش معايا: أبعد عن اللي ماسكها، وعن القنبلة الطايرة
    var hx = 0, hy = 0, has = false
    if (b.h >= 0) { var hp = byId(st, b.h); if (hp && hp.a) { hx = hp.x; hy = hp.y; has = true } }
    if (b.f) { hx = b.f.x; hy = b.f.y; has = true }
    if (has) {
      var ex = p.x - hx, ey = p.y - hy, ed = len(ex, ey) || 1
      var w = ai.flee * (ed < 220 ? 2.2 * (1 - ed / 260) + 0.4 : 0.3)
      dx += ex / ed * w; dy += ey / ed * w
      // القنبلة الطايرة جاية عليا: أتحرك على الجنب
      if (b.f) {
        var fv = len(b.f.vx, b.f.vy) || 1, ux = b.f.vx / fv, uy = b.f.vy / fv
        var rx = p.x - b.f.x, ry = p.y - b.f.y, along = rx * ux + ry * uy
        if (along > 0 && along < 260) { var side = rx * uy - ry * ux >= 0 ? 1 : -1; dx += uy * side * 1.6; dy += -ux * side * 1.6 }
      }
      // ماتتزنقش في الحيطة: لف حوالين الحلبة
      if (d0 > R0 - 90) { var tx = -p.y / d0, ty = p.x / d0, sgn = (tx * ex + ty * ey) >= 0 ? 1 : -1; dx += tx * sgn * 1.2 - p.x / d0 * 0.8; dy += ty * sgn * 1.2 - p.y / d0 * 0.8 }
    } else { dx = -p.x / d0 * 0.4; dy = -p.y / d0 * 0.4 }
    // القدرات القريبة
    for (var u = 0; u < st.u.length; u++) {
      var pu = st.u[u], pd = len(pu.x - p.x, pu.y - p.y)
      if (pd < 160) { dx += (pu.x - p.x) / (pd || 1) * 0.9; dy += (pu.y - p.y) / (pd || 1) * 0.9 }
    }
  }
  // يبعد عن الصناديق
  for (var k = 0; k < st.o.length; k++) {
    var ob = st.o[k], ox = p.x - ob.x, oy = p.y - ob.y, odd = len(ox, oy)
    if (odd < 85 && odd > 0) { var ww = (85 - odd) / 85 * 1.3; dx += ox / odd * ww; dy += oy / odd * ww }
  }
  dx += (rnd(st) - 0.5) * ai.noise * 2; dy += (rnd(st) - 0.5) * ai.noise * 2
  var dl = len(dx, dy)
  if (dl > 0) { dx /= dl; dy /= dl }
  p.ax = Math.round(dx * 100); p.ay = Math.round(dy * 100)
  return { x: p.ax, y: p.ay, d: thr }
}

function giveBomb(st, q, from, how) {
  var b = st.b
  b.h = q.id; b.f = null; b.cd = PHYS.passCd; b.lf = from
  st.ev.push({ k: "pass", id: q.id, from: from, how: how })
}

// ===== خطوة واحدة (٥٠ مللي ثانية) =====
// inputs[id] = { x: -100..100, y: -100..100, d: 0/1 (رمي) } أو null (البوت هو اللي بيلعب)
function step(st, set, inputs) {
  if (st.end) return st
  var t = st.t, i, j, p, q, b = st.b
  st.ev = []
  // جولة جديدة: القنبلة بتروح للاعب عشوائي
  if (st.gap > 0) {
    st.gap--
    if (st.gap === 0 && b.h < 0 && !b.f) {
      var al = []
      for (i = 0; i < st.p.length; i++) if (st.p[i].a) al.push(st.p[i])
      var pick = al[Math.floor(rnd(st) * al.length)]
      b.h = pick.id; b.t = fuseAt(set, st.rd); b.t0 = b.t; b.cd = PHYS.passCd; b.lf = -1
      st.rd++
      st.ev.push({ k: "round", id: pick.id, rd: st.rd, fuse: b.t })
    }
  }
  // الحركة
  for (i = 0; i < st.p.length; i++) {
    p = st.p[i]
    if (!p.a) { if (p.f > 0) p.f--; continue }
    var inp = (!p.bot && inputs && inputs[p.id]) ? inputs[p.id] : think(st, set, p)
    var ax = clampN(inp.x, -100, 100, 0) / 100, ay = clampN(inp.y, -100, 100, 0) / 100, aln = len(ax, ay)
    if (aln > 1) { ax /= aln; ay /= aln; aln = 1 }
    if (aln > 0.15) { p.fx = ax / aln; p.fy = ay / aln }
    var mul = (p.sp > 0 ? PHYS.spdMul : 1) * (b.h === p.id ? PHYS.holdMul : 1), v0 = len(p.vx, p.vy)
    p.vx += ax * PHYS.acc * mul * DT; p.vy += ay * PHYS.acc * mul * DT
    // الرمي: القنبلة بتطير في اتجاه البص
    if (inp.d && b.h === p.id && p.tc === 0) {
      var sx0 = p.fx, sy0 = p.fy
      b.f = { x: p.x + sx0 * (PR + BR + 2), y: p.y + sy0 * (PR + BR + 2), vx: sx0 * PHYS.throwSpd + p.vx * 0.3, vy: sy0 * PHYS.throwSpd + p.vy * 0.3, ft: PHYS.throwT, from: p.id }
      b.h = -1; b.lf = p.id
      p.tc = Math.round(set.throwCd * HZ)
      st.ev.push({ k: "throw", id: p.id })
    }
    p.vx *= PHYS.fric; p.vy *= PHYS.fric
    var cap = PHYS.maxv * mul, v = len(p.vx, p.vy)
    if (v0 * PHYS.fric > cap) cap = v0 * PHYS.fric // زقة الانفجار ممكن تعدّي الحد وتهدى
    if (cap > PHYS.vmax) cap = PHYS.vmax
    if (v > cap) { p.vx = p.vx / v * cap; p.vy = p.vy / v * cap }
    p.x += p.vx * DT; p.y += p.vy * DT
  }
  // التصادمات + تمرير القنبلة باللمس
  for (i = 0; i < st.p.length; i++) {
    p = st.p[i]
    if (!p.a) continue
    for (j = i + 1; j < st.p.length; j++) {
      q = st.p[j]
      if (!q.a) continue
      var nx = q.x - p.x, ny = q.y - p.y, d = len(nx, ny)
      if (d >= PR * 2 + 2) continue
      if (d < 0.001) { nx = 1; ny = 0; d = 0.001 } else { nx /= d; ny /= d }
      if (d < PR * 2) {
        var ov = (PR * 2 - d) / 2
        p.x -= nx * ov; p.y -= ny * ov; q.x += nx * ov; q.y += ny * ov
        var vr = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny
        if (vr > 0) {
          var J = vr * (1 + PHYS.rest) / 2
          p.vx -= nx * J; p.vy -= ny * J; q.vx += nx * J; q.vy += ny * J
          if (J > 60) st.ev.push({ k: "bump", x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 })
        }
      }
      if (b.cd === 0 && (b.h === p.id || b.h === q.id)) {
        var from = b.h === p.id ? p : q, to = from === p ? q : p
        if (to.sh > 0) { if ((t & 7) === 0) st.ev.push({ k: "block", id: to.id }) } else giveBomb(st, to, from.id, "touch")
      }
    }
    // الصناديق
    for (j = 0; j < st.o.length; j++) {
      var o = st.o[j], ex = p.x - o.x, ey = p.y - o.y, ed = len(ex, ey)
      if (ed >= PR + o.r) continue
      if (ed < 0.001) { ex = 1; ey = 0; ed = 0.001 } else { ex /= ed; ey /= ed }
      p.x = o.x + ex * (PR + o.r); p.y = o.y + ey * (PR + o.r)
      var vn = p.vx * ex + p.vy * ey
      if (vn < 0) { p.vx -= ex * vn * 1.5; p.vy -= ey * vn * 1.5 }
    }
    // سور الحلبة
    var dw = len(p.x, p.y)
    if (dw > R0 - PR) {
      var wx = p.x / dw, wy = p.y / dw
      p.x = wx * (R0 - PR); p.y = wy * (R0 - PR)
      var vw = p.vx * wx + p.vy * wy
      if (vw > 0) { p.vx -= wx * vw * (1 + PHYS.wall); p.vy -= wy * vw * (1 + PHYS.wall) }
    }
  }
  // القنبلة الطايرة
  if (b.f) {
    var f = b.f
    f.x += f.vx * DT; f.y += f.vy * DT; f.ft--
    var fd = len(f.x, f.y)
    if (fd > R0 - BR) { var gx = f.x / fd, gy = f.y / fd, gv = f.vx * gx + f.vy * gy; f.x = gx * (R0 - BR); f.y = gy * (R0 - BR); if (gv > 0) { f.vx -= gx * gv * 1.8; f.vy -= gy * gv * 1.8 } }
    for (j = 0; j < st.o.length; j++) {
      var oo = st.o[j], cx = f.x - oo.x, cy = f.y - oo.y, cd = len(cx, cy)
      if (cd < BR + oo.r && cd > 0) { cx /= cd; cy /= cd; f.x = oo.x + cx * (BR + oo.r); f.y = oo.y + cy * (BR + oo.r); var cv = f.vx * cx + f.vy * cy; if (cv < 0) { f.vx -= cx * cv * 1.8; f.vy -= cy * cv * 1.8 } }
    }
    for (j = 0; j < st.p.length && b.f; j++) {
      q = st.p[j]
      if (!q.a || q.id === f.from) continue
      var hx = q.x - f.x, hy = q.y - f.y, hd = len(hx, hy)
      if (hd >= PR + BR) continue
      if (q.sh > 0) { hd = hd || 1; var hv = (f.vx * hx + f.vy * hy) / hd; if (hv > 0) { f.vx -= hx / hd * hv * 1.8; f.vy -= hy / hd * hv * 1.8 }; st.ev.push({ k: "block", id: q.id }) } else { q.vx += f.vx * 0.25; q.vy += f.vy * 0.25; giveBomb(st, q, f.from, "throw") }
    }
    // مالمستش حد: ترجع للي رماها
    if (b.f && f.ft <= 0) { var back = byId(st, f.from); if (back && back.a) giveBomb(st, back, b.lf === f.from ? -1 : b.lf, "back"); b.cd = 0; b.lf = -1 }
  }
  // العداد والانفجار
  if (b.h >= 0 || b.f) {
    b.t--
    if (b.t <= 0) {
      var vid = b.h >= 0 ? b.h : b.f.from, vic = byId(st, vid)
      var bx = vic.x, by = vic.y
      vic.a = 0; vic.f = PHYS.fallT; vic.out = t + 1; vic.vx = 0; vic.vy = 0
      if (b.lf >= 0 && b.lf !== vid) { var killer = byId(st, b.lf); if (killer) { killer.el++; vic.by = killer.id } }
      // زقة الانفجار للي حواليه
      for (j = 0; j < st.p.length; j++) {
        q = st.p[j]
        if (!q.a) continue
        var kx = q.x - bx, ky = q.y - by, kd = len(kx, ky)
        if (kd < PHYS.blast && kd > 0) { var kk = PHYS.blastK * (1 - kd / PHYS.blast) * (q.sh > 0 ? 0.3 : 1); q.vx += kx / kd * kk; q.vy += ky / kd * kk }
      }
      st.ev.push({ k: "boom", id: vid, x: bx, y: by, by: vic.by })
      b.h = -1; b.f = null; b.t = 0; b.lf = -1; b.cd = 0
      st.gap = PHYS.gap
    }
  }
  // القدرات: بتظهر وتختفي، واللي يعدّي عليها ياخدها
  var kinds = []
  for (i = 0; i < PU.length; i++) if (set.power[PU[i]]) kinds.push(i)
  if (kinds.length && t >= st.nu) {
    st.nu = t + set.power.every * HZ + Math.floor(rnd(st) * 3 * HZ)
    if (st.u.length < PHYS.puMax) {
      for (var tr = 0; tr < 12; tr++) {
        var px = (rnd(st) - 0.5) * 2 * R0 * 0.7, py = (rnd(st) - 0.5) * 2 * R0 * 0.7, ok = len(px, py) < R0 * 0.7
        for (j = 0; j < st.o.length && ok; j++) if (len(px - st.o[j].x, py - st.o[j].y) < CR + PUR + 10) ok = false
        if (ok) { var pk = kinds[Math.floor(rnd(st) * kinds.length)]; st.u.push({ x: px, y: py, k: pk, t0: t }); st.ev.push({ k: "puspawn", x: px, y: py, p: pk }); break }
      }
    }
  }
  for (i = st.u.length - 1; i >= 0; i--) {
    var u = st.u[i], got = null
    if (t - u.t0 > PHYS.puLife) { st.u.splice(i, 1); continue }
    for (j = 0; j < st.p.length; j++) { q = st.p[j]; if (q.a && len(q.x - u.x, q.y - u.y) < PR + PUR) { got = q; break } }
    if (got) {
      if (u.k === 0) got.sp = PHYS.spdT
      else got.sh = PHYS.shT
      st.ev.push({ k: "pu", id: got.id, p: u.k })
      st.u.splice(i, 1)
    }
  }
  // العدادات
  for (i = 0; i < st.p.length; i++) {
    p = st.p[i]
    if (p.tc > 0) p.tc--
    if (p.sp > 0) p.sp--
    if (p.sh > 0) p.sh--
  }
  if (b.cd > 0) b.cd--
  st.t = t + 1
  // النهاية: فاضل واحد بس
  if (alive(st) <= 1 && st.p.length > 1) {
    st.end = st.t; st.win = -1
    for (i = 0; i < st.p.length; i++) if (st.p[i].a) st.win = st.p[i].id
    st.ev.push({ k: "end", win: st.win })
  } else if (st.t >= maxTicks(set)) {
    st.end = st.t; st.win = -1
    st.ev.push({ k: "end", win: -1 })
  }
  return st
}

// الترتيب: الفايز، وبعده حسب آخر واحد خرج
function results(st) {
  var list = st.p.map(function (p) { return { id: p.id, c: p.c, bot: p.bot, el: p.el, out: p.out, alive: p.a, win: st.win === p.id ? 1 : 0, draw: st.win < 0 && p.a ? 1 : 0 } })
  list.sort(function (a, b) { return (b.win - a.win) || (b.alive - a.alive) || (b.out - a.out) || (a.id - b.id) })
  for (var i = 0; i < list.length; i++) {
    var x = list[i], prev = list[i - 1]
    if (x.win || x.draw) x.rank = 1
    else if (prev && !prev.alive && prev.out === x.out) x.rank = prev.rank
    else x.rank = i + 1
  }
  return list
}

// ===== الفردي: إعادة الجولة على السيرفر من الأوامر =====
// log = { mv: [[tick, x, y], ...] (تغييرات الاتجاه), ds: [tick, ...] (ضغطات الرمي) }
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

export { STEP, HZ, DT, K, R0, PR, CR, PUR, BR, PHYS, DEFAULTS, AI, SPAWN, PU, settings, rnd, init, alive, byId, think, step, results, validLog, soloPlayers, replay, maxTicks, fuseAt }
