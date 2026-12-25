// 🚀 صاروخ المجرة (GAME 007) — لعبة ترفيهية بنقاط مجانية بس (Galaxy Points)
// - مفيش أي كوينز ولا رهان ولا خصم: المشاركة مجانية، والنقاط مالهاش أي قيمة ومش بتتشحن ولا بتتحول ولا بتتسحب
// - الجولة: انتظار ← عد تنازلي ١٠ ثواني (المشاركة مفتوحة) ← إطلاق (المشاركة تقفل) ← رحلة المؤشر بيطلع من 1.00x
//   ← اللاعب يدوس «عودة آمنة» قبل ما الرحلة تخلص ← الرحلة تخلص ← النتايج ← انتظار
// - نقطة نهاية الرحلة بتتحدد بعشوائية آمنة لحظة بداية العد (قبل الإطلاق)، ومتخزنة سرية في owner_kv لحد ما الرحلة تخلص
// - السيرفر هو اللي بيحسب المؤشر من وقته هو (مش من الموبايل)، وبيرفض العودة بعد نهاية الرحلة
// - كل غرفة ليها جولة مشتركة. اللعب لوحدك (من غير غرفة) ليه جولة خاصة بيك
// - الحالة العامة: config/rkt_<key> — السر: owner_kv/rks_<key> — الإعدادات: config/rocket — السجل: owner_kv/rocket_log
// - النقاط: scores (rgp = الرصيد الكلي، rgd يومي، rgw أسبوعي، rgm شهري، rgx أحسن مؤشر ×100)
const GAME_ID = "rocket-galaxy"
const R = 0.00006 // سرعة الطلوع: المؤشر = e^(R × ملي ثانية) → ×2 بعد ١١٫٦ ثانية، ×10 بعد ٣٨ ثانية
const COUNT_MS = 10000, MAX_X = 100, EDGE = 0.97, HIST = 20, ACT_GAP = 150
const ROOM_RE = /^[a-z0-9]{5,20}$/
const DEFAULTS = { wait: 6, max: 50, per: 10, cap: 5000 }

function lib() { return require(`${__hooks}/lib.js`) }
function O() { return require(`${__hooks}/ownerlib.js`) }
function C() { return require(`${__hooks}/cairo.js`) }
function SR() { return require(`${__hooks}/securerand.js`) }
function readCfg(app, id) { try { return lib().readJSON(app.findRecordById("config", id), "data") || {} } catch (_) { return {} } }
function writeCfg(app, id, data) {
  let rec = null
  try { rec = app.findRecordById("config", id) } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", id) }
  rec.set("data", data)
  app.save(rec)
}
const num = (v, lo, hi, d) => { const n = Math.round(Number(v)); return n >= lo && n <= hi ? n : d }
function settings(app) {
  const s = readCfg(app, "rocket")
  return { wait: num(s.wait, 3, 30, DEFAULTS.wait), max: num(s.max, 2, 200, DEFAULTS.max), per: num(s.per, 1, 100, DEFAULTS.per), cap: num(s.cap, 100, 100000, DEFAULTS.cap) }
}
function isAdmin(app, uid) { return O().can(app, uid, "games") }
function gate(app, uid) {
  const admin = isAdmin(app, uid)
  const G = require(`${__hooks}/gamecenterlib.js`)
  const g = G.gameCfg(G.cfg(app), GAME_ID)
  if (!admin) {
    if (g.maint) lib().fail("اللعبة في صيانة دلوقتي، جرب كمان شوية 🛠")
    if (!g.on) lib().fail("اللعبة مش متاحة دلوقتي")
  }
  return admin
}
// المؤشر بعد ms من الإطلاق (مقرّب لتحت لرقمين عشريين)
function mult(ms) { return ms <= 0 ? 1 : Math.floor(100 * Math.exp(R * ms) + 1e-9) / 100 }
function flightMs(x) { return x <= 1 ? 0 : Math.ceil(Math.log(x) / R) }
// نقطة النهاية: فرصة الوصول لـ x = 97% ÷ x (أقصى حاجة 100x). مفيش أي حاجة بتأثر عليها غير العشوائية
function drawCrash() {
  const u = SR().random()
  const x = Math.floor((EDGE / (1 - u)) * 100) / 100
  return Math.max(1, Math.min(MAX_X, x))
}
function keyFor(uid, room) {
  if (room) { if (!ROOM_RE.test(room)) lib().fail("الغرفة مش صح"); return room }
  return "s" + $security.md5(uid).slice(0, 18)
}
const pubId = (k) => "rkt_" + k, secId = (k) => "rks_" + k
const points = (x, per) => Math.round(x * per)

// ===== السجل (أخطاء + إحصائيات يومية) =====
function logErr(app, msg) {
  try {
    const d = O().kv(app, "rocket_log"); d.err = (d.err || []).slice(-29)
    d.err.push({ at: Date.now(), msg: String(msg).slice(0, 200) }); O().setKv(app, "rocket_log", d)
  } catch (_) {}
}
function dayLog(tx, st) {
  const d = O().kv(tx, "rocket_log"), day = C().dateStr(), days = d.days || {}
  const x = days[day] || { rounds: 0, plays: 0, back: 0, pts: 0, sumX: 0 }
  const ps = Object.values(st.players || {})
  x.rounds++; x.plays += ps.length; x.back += ps.filter((p) => p.out).length
  x.pts += ps.reduce((a, p) => a + (p.pts || 0), 0); x.sumX += Math.round(st.crash * 100)
  days[day] = x
  Object.keys(days).sort().slice(0, -14).forEach((k) => delete days[k])
  d.days = days
  O().setKv(tx, "rocket_log", d)
}
// قياس سرعة الطلبات (في الذاكرة بس، من آخر تشغيل للسيرفر)
function perf(ms) {
  try {
    const s = $app.store(), n = Number(s.get("rkperf:n") || 0) + 1
    s.set("rkperf:n", String(n)); s.set("rkperf:sum", String(Number(s.get("rkperf:sum") || 0) + ms))
    if (ms > Number(s.get("rkperf:max") || 0)) s.set("rkperf:max", String(ms))
  } catch (_) {}
}

// ===== النقاط =====
function scoreRec(tx, id, board, uid) {
  try { return tx.findRecordById("scores", id) } catch (_) {}
  const r = new Record(tx.findCollectionByNameOrId("scores"))
  r.set("id", id); r.set("board", board); r.set("uid", uid); r.set("n", 0)
  return r
}
const periods = () => ({ d: C().dateStr(), w: C().dateStr(C().weekStart()), m: C().dateStr().slice(0, 7) })
// بيرجع النقاط اللي اتضافت فعلاً (بعد الحد اليومي)
function addPoints(tx, uid, name, pts, x, cap) {
  const P = periods()
  const d = scoreRec(tx, "rgd_" + uid, "rgd", uid)
  if (d.getString("week") !== P.d) { d.set("week", P.d); d.set("n", 0) }
  const got = Math.max(0, Math.min(pts, cap - d.getInt("n")))
  const save = (r) => { r.set("name", name); tx.save(r) }
  if (got > 0) {
    d.set("n", d.getInt("n") + got); save(d)
    const a = scoreRec(tx, "rgp_" + uid, "rgp", uid); a.set("n", a.getInt("n") + got); save(a)
    const w = scoreRec(tx, "rgw_" + uid, "rgw", uid)
    if (w.getString("week") !== P.w) { w.set("week", P.w); w.set("n", 0) }
    w.set("n", w.getInt("n") + got); save(w)
    const m = scoreRec(tx, "rgm_" + uid, "rgm", uid)
    if (m.getString("week") !== P.m) { m.set("week", P.m); m.set("n", 0) }
    m.set("n", m.getInt("n") + got); save(m)
  }
  const b = scoreRec(tx, "rgx_" + uid, "rgx", uid)
  if (Math.round(x * 100) > b.getInt("n")) { b.set("n", Math.round(x * 100)); save(b) }
  return got
}
function profile(app, uid) {
  const get = (id) => { try { return app.findRecordById("scores", id) } catch (_) { return null } }
  const P = periods(), a = get("rgp_" + uid), d = get("rgd_" + uid), x = get("rgx_" + uid)
  return { total: a ? a.getInt("n") : 0, today: d && d.getString("week") === P.d ? d.getInt("n") : 0, best: x ? x.getInt("n") / 100 : 0 }
}
function top(app, uid, p) {
  const P = periods()
  const map = { day: ["rgd", P.d], week: ["rgw", P.w], month: ["rgm", P.m], all: ["rgp", ""] }
  const [board, wk] = map[p] || map.day
  const filter = wk ? "board = {:b} && week = {:w} && n > 0" : "board = {:b} && n > 0"
  const rows = app.findRecordsByFilter("scores", filter, "-n,updated", 20, 0, { b: board, w: wk })
  const list = rows.map((r) => ({ uid: r.getString("uid"), name: r.getString("name"), n: r.getInt("n") }))
  let me = null
  try {
    const m = app.findRecordById("scores", board + "_" + uid)
    if (m.getInt("n") > 0 && (!wk || m.getString("week") === wk)) {
      const better = app.countRecords("scores", wk ? $dbx.exp("board = {:b} AND week = {:w} AND n > {:n}", { b: board, w: wk, n: m.getInt("n") }) : $dbx.exp("board = {:b} AND n > {:n}", { b: board, n: m.getInt("n") }))
      me = { rank: better + 1, n: m.getInt("n") }
    }
  } catch (_) {}
  return { list, me }
}

// ===== الجولة =====
// st = { k, phase: wait|count|fly|done, countAt, launchAt, endAt, crash (بعد النهاية بس), players: { uid: { name, auto, out, pts } }, hist: [{k,x}] }
// بيقدّم الجولة لو وقتها عدّى. بيرجع true لو اتغيرت
function tick(tx, key, st, now, set) {
  let changed = false
  if (st.phase === "count" && now >= st.launchAt) { st.phase = "fly"; changed = true }
  if (st.phase === "fly") {
    const sec = O().kv(tx, secId(key))
    if (sec.k !== st.k || !(sec.crash >= 1)) { // مفروض مايحصلش — نقفل الجولة من غير نقاط
      logErr(tx, "missing secret for round " + st.k + " in " + key)
      st.phase = "done"; st.crash = 1; st.endAt = st.launchAt; changed = true
    } else if (now >= st.launchAt + flightMs(sec.crash)) {
      st.phase = "done"; st.crash = sec.crash; st.endAt = st.launchAt + flightMs(sec.crash)
      // العودة التلقائية: اللي اختار رقم أقل من نقطة النهاية رجع عنده
      for (const uid in st.players) {
        const p = st.players[uid]
        if (!p.out && p.auto && p.auto < st.crash) { p.out = p.auto; p.pts = addPoints(tx, uid, p.name, points(p.auto, set.per), p.auto, set.cap) }
      }
      st.hist = (st.hist || []).concat([{ k: st.k, x: st.crash }]).slice(-HIST)
      dayLog(tx, st)
      O().setKv(tx, secId(key), { k: st.k, done: 1 })
      changed = true
    }
  }
  if (st.phase === "done" && now >= st.endAt + set.wait * 1000) {
    st.phase = "wait"; st.players = {}; delete st.crash; delete st.countAt; delete st.launchAt; delete st.endAt
    changed = true
  }
  return changed
}
function load(tx, key) { const st = readCfg(tx, pubId(key)); if (!st.phase) { st.phase = "wait"; st.k = st.k || 0; st.players = {}; st.hist = st.hist || [] } return st }
// العودة التلقائية بتبان للكل أول ما المؤشر يعدّيها (هي كده كده مضمونة لأن الرحلة لسه شغالة)
function view(st, now, uid) {
  const out = { k: st.k, phase: st.phase, now, countAt: st.countAt || 0, launchAt: st.launchAt || 0, endAt: st.endAt || 0, hist: (st.hist || []).slice().reverse(), r: R }
  if (st.phase === "done") out.crash = st.crash
  const m = st.phase === "fly" ? mult(now - st.launchAt) : 0
  out.players = Object.keys(st.players || {}).map((u) => {
    const p = st.players[u]
    let o = p.out || 0
    if (!o && st.phase === "fly" && p.auto && m >= p.auto) o = p.auto
    return { u, name: p.name, out: o, pts: p.pts || 0, me: u === uid ? 1 : 0, ...(u === uid ? { auto: p.auto || 0 } : {}) }
  }).sort((a, b) => b.out - a.out)
  out.mine = st.players && st.players[uid] ? out.players.find((p) => p.u === uid) : null
  return out
}
function state(app, uid, room) {
  const t0 = Date.now(), key = keyFor(uid, room), set = settings(app)
  let st = load(app, key)
  if (st.phase !== "wait" && (st.phase === "count" ? t0 >= st.launchAt : true)) {
    app.runInTransaction((tx) => { const s = load(tx, key); if (tick(tx, key, s, Date.now(), set)) writeCfg(tx, pubId(key), s); st = s })
  }
  perf(Date.now() - t0)
  return { ...view(st, Date.now(), uid), solo: !room, max: set.max, per: set.per, cap: set.cap, wait: set.wait }
}

function rate(uid, now) {
  const rk = "rktrl:" + uid, last = Number($app.store().get(rk) || 0)
  if (now - last < ACT_GAP) lib().fail("بالراحة شوية 🙂")
  $app.store().set(rk, String(now))
}
function readAuto(v) {
  if (v == null || v === "" || v === 0) return 0
  const x = Math.floor(Number(v) * 100) / 100
  if (!(x >= 1.01 && x <= MAX_X)) lib().fail("العودة التلقائية لازم تبقى بين 1.01 و 100")
  return x
}
// action: join (مشاركة / تعديل العودة التلقائية / بدء جولة جديدة) — cashout (عودة آمنة) — leave (انسحاب قبل الإطلاق)
function act(app, me, body) {
  const t0 = Date.now(), b = body || {}, uid = me.id, room = String(b.room || "")
  const key = keyFor(uid, room), set = settings(app)
  rate(uid, t0)
  let out
  app.runInTransaction((tx) => {
    const now = Date.now()
    const st = load(tx, key)
    let changed = tick(tx, key, st, now, set)
    const p = st.players[uid]
    if (b.action === "join") {
      const auto = readAuto(b.auto)
      if (st.phase === "fly" || st.phase === "done") lib().fail("الصاروخ طار — استنى الجولة الجاية 👀")
      if (st.phase === "wait") {
        st.k = (st.k || 0) + 1; st.phase = "count"; st.countAt = now; st.launchAt = now + COUNT_MS; st.players = {}
        O().setKv(tx, secId(key), { k: st.k, crash: drawCrash() }) // نقطة النهاية بتتحدد هنا، قبل الإطلاق
      }
      if (!st.players[uid] && Object.keys(st.players).length >= set.max) lib().fail("الجولة كاملة، استنى الجولة الجاية")
      st.players[uid] = { name: me.getString("name").slice(0, 30), auto, out: 0, pts: 0 }
      changed = true
    } else if (b.action === "leave") {
      if (st.phase !== "count" || !p) lib().fail("مش هينفع دلوقتي")
      delete st.players[uid]; changed = true
    } else if (b.action === "cashout") {
      if (!p) lib().fail("إنت مش مشارك في الجولة دي")
      if (p.out) lib().fail("رجعت خلاص في الجولة دي ✅")
      if (st.phase !== "fly") lib().fail(st.phase === "done" ? "الرحلة خلصت قبل العودة 💥" : "الصاروخ لسه ماطارش")
      const x = mult(now - st.launchAt)
      if (p.auto && x >= p.auto) { p.out = p.auto } else p.out = x // لو العودة التلقائية سبقت، بتتحسب هي
      p.pts = addPoints(tx, uid, p.name, points(p.out, set.per), p.out, set.cap)
      changed = true
    } else lib().fail("طلب مش معروف")
    if (changed) writeCfg(tx, pubId(key), st)
    out = view(st, now, uid)
  })
  perf(Date.now() - t0)
  return { ...out, solo: !room, me: profile(app, uid) }
}

// كرون كل دقيقة: يقفل الجولات اللي فاتت (علشان العودة التلقائية والسجل يتحسبوا حتى لو محدش فاتح)
function cleanup(app) {
  const set = settings(app), now = Date.now()
  const rows = app.findRecordsByFilter("config", "id ~ 'rkt_'", "-updated", 200, 0)
  rows.forEach((r) => {
    const key = r.id.slice(4)
    try {
      app.runInTransaction((tx) => { const st = load(tx, key); if (st.phase !== "wait" && tick(tx, key, st, now, set)) writeCfg(tx, pubId(key), st) })
    } catch (err) { logErr(app, "cleanup " + key + ": " + err) }
  })
}

// ===== الإدارة (مفيش أي أداة لتحديد النتايج) =====
function admin(app) {
  const d = O().kv(app, "rocket_log"), days = d.days || {}
  const stats = Object.keys(days).sort().reverse().slice(0, 7).map((k) => ({ day: k, ...days[k], avgX: days[k].rounds ? Math.round(days[k].sumX / days[k].rounds) / 100 : 0 }))
  const rows = app.findRecordsByFilter("config", "id ~ 'rkt_'", "-updated", 30, 0)
  const live = rows.map((r) => { const s = lib().readJSON(r, "data") || {}; return { key: r.id.slice(4), k: s.k, phase: s.phase, players: Object.keys(s.players || {}).length, last: (s.hist || []).slice(-5).reverse() } })
  const s = $app.store(), n = Number(s.get("rkperf:n") || 0)
  return { set: settings(app), stats, live, err: (d.err || []).slice().reverse(), perf: { n, avg: n ? Math.round(Number(s.get("rkperf:sum") || 0) / n) : 0, max: Number(s.get("rkperf:max") || 0) }, rules: { edge: EDGE, max: MAX_X, count: COUNT_MS / 1000 } }
}
function adminSave(app, uid, b) {
  const cur = settings(app)
  if (b.set) {
    const n = { wait: num(b.set.wait, 3, 30, cur.wait), max: num(b.set.max, 2, 200, cur.max), per: num(b.set.per, 1, 100, cur.per), cap: num(b.set.cap, 100, 100000, cur.cap) }
    writeCfg(app, "rocket", n)
    O().audit(app, uid, "games", "صاروخ المجرة: الإعدادات", GAME_ID, { previous: cur, current: n })
  }
  if (b.reset) { // تصفير نقاط عضو (النقاط مجانية ومالهاش قيمة)
    const u = String(b.reset).slice(0, 64)
    ;["rgp_", "rgd_", "rgw_", "rgm_", "rgx_"].forEach((p) => { try { const r = app.findRecordById("scores", p + u); r.set("n", 0); app.save(r) } catch (_) {} })
    O().audit(app, uid, "games", "صاروخ المجرة: تصفير نقاط عضو", u, {})
  }
  return admin(app)
}

module.exports = { GAME_ID, R, COUNT_MS, MAX_X, EDGE, mult, flightMs, drawCrash, gate, state, act, profile, top, cleanup, admin, adminSave, logErr }
