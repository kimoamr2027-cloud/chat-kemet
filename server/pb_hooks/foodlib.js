// 🍲 فود رويال — لعبة توقع ترفيهية بنقاط مجانية بس (مفيش كوينز ولا ألماس ولا أرباح ولا سحب)
// - جولة واحدة مشتركة لكل الأعضاء: اختيار (٢٥ث) ← قفل (٢ث) ← العجلة (٦ث) ← النتيجة (٤ث) ← الجولة الجاية
// - كل عضو يختار أكلة واحدة (يقدر يغيرها لحد القفل). المشاركة مجانية بنقاط ثابتة (stake) من غير أي خصم
// - التوقع الصح = stake × المضاعف، والغلط = صفر. النتيجة بتتسحب على السيرفر بعشوائية آمنة لحظة القفل
// - فعاليات اختيارية (مقفولة افتراضياً): سلطة (كل الخضار تكسب ×5) وبيتزا (كل البروتين يكسب بمضاعفه)
// - إعدادات المدد بتتطبق من الجولة اللي بعد الحالية بس (جدول مواعيد start/k0)
// - التخزين: config/foodcfg (الإعدادات والاحتمالات المنشورة) — config/food (آخر النتايج) — owner_kv/food (الاختيارات الحالية)
//   owner_kv/frh_<hash> (سجل العضو) — scores: frp إجمالي، frd يومي، frw أسبوعي
const GAME_ID = "food-royale"
const FOODS = ["lobster", "fish", "shrimp", "steak", "onion", "tomato", "mushroom", "lettuce"] // مع عقارب الساعة من فوق
const X = { lobster: 45, fish: 25, shrimp: 15, steak: 10, onion: 5, tomato: 5, mushroom: 5, lettuce: 5 }
const SALAD = ["lettuce", "mushroom", "tomato", "onion"], PIZZA = ["steak", "shrimp", "fish", "lobster"]
const EPOCH = 1767225600000, KEEP = 30, MAX_PLAYERS = 200, ACT_GAP = 150, HIST_USER = 20
const DEF = { sel: 25, lock: 2, spin: 6, show: 4, stake: 10, cap: 20000, salad: { on: false, p: 2 }, pizza: { on: false, p: 1 } }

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
const numf = (v, lo, hi, d) => { const n = Math.round(Number(v) * 10) / 10; return n >= lo && n <= hi ? n : d }
function cleanSet(s) {
  s = s || {}
  const ev = (e, d) => ({ on: !!(e && e.on), p: numf(e && e.p, 0, 5, d.p) })
  return {
    sel: num(s.sel, 15, 60, DEF.sel), lock: num(s.lock, 2, 5, DEF.lock), spin: num(s.spin, 4, 10, DEF.spin), show: num(s.show, 3, 10, DEF.show),
    stake: num(s.stake, 1, 100, DEF.stake), cap: num(s.cap, 100, 1000000, DEF.cap), salad: ev(s.salad, DEF.salad), pizza: ev(s.pizza, DEF.pizza),
  }
}
// الإعدادات: «cur» شغالة دلوقتي، و«next» (لو موجودة) بتبدأ من أول الجولة الجاية
function conf(app) {
  const d = readCfg(app, "foodcfg")
  const cur = d.cur && d.cur.start ? { ...cleanSet(d.cur), start: d.cur.start, k0: d.cur.k0 } : { ...cleanSet({}), start: EPOCH, k0: 0 }
  const next = d.next && d.next.start ? { ...cleanSet(d.next), start: d.next.start, k0: d.next.k0 } : null
  return { cur, next }
}
function active(c, now) { return c.next && now >= c.next.start ? c.next : c.cur }
const cycleOf = (s) => (s.sel + s.lock + s.spin + s.show) * 1000
function roundAt(c, now) {
  const s = active(c, now), cy = cycleOf(s)
  const i = Math.floor((now - s.start) / cy), start = s.start + i * cy, t = now - start
  const selEnd = start + s.sel * 1000, lockEnd = selEnd + s.lock * 1000, spinEnd = lockEnd + s.spin * 1000, end = start + cy
  const phase = now < selEnd ? "select" : now < lockEnd ? "lock" : now < spinEnd ? "spin" : "show"
  return { k: s.k0 + i, phase, start, selEnd, lockEnd, spinEnd, end, t, set: s }
}
// الاحتمالات المنشورة: الفعاليات (لو شغالة) ليها نسبتها، والباقي بيتوزع على الأكلات بنسبة ١ ÷ المضاعف
function probs(s) {
  const ps = s.salad.on ? s.salad.p / 100 : 0, pp = s.pizza.on ? s.pizza.p / 100 : 0, rest = 1 - ps - pp
  const sum = FOODS.reduce((a, f) => a + 1 / X[f], 0)
  const foods = {}; FOODS.forEach((f) => { foods[f] = (rest * (1 / X[f])) / sum })
  return { foods, salad: ps, pizza: pp }
}
// العائد المتوقع لكل اختيار (للنشر)
function expected(s) {
  const p = probs(s), out = {}
  FOODS.forEach((f) => { out[f] = p.foods[f] * X[f] + (SALAD.indexOf(f) >= 0 ? p.salad * 5 : 0) + (PIZZA.indexOf(f) >= 0 ? p.pizza * X[f] : 0) })
  return out
}
function draw(s) {
  const p = probs(s)
  let u = SR().random()
  if (u < p.salad) return { f: "salad", ev: "salad" }
  u -= p.salad
  if (u < p.pizza) return { f: "pizza", ev: "pizza" }
  u -= p.pizza
  for (const f of FOODS) { if (u < p.foods[f]) return { f, ev: "" }; u -= p.foods[f] }
  return { f: FOODS[FOODS.length - 1], ev: "" }
}
// مكسب اختيار معين في نتيجة معينة (مضاعف)
function mulFor(pick, res) {
  if (res.ev === "salad") return SALAD.indexOf(pick) >= 0 ? 5 : 0
  if (res.ev === "pizza") return PIZZA.indexOf(pick) >= 0 ? X[pick] : 0
  return pick === res.f ? X[pick] : 0
}
function gate(app, uid) {
  const admin = O().can(app, uid, "games")
  const G = require(`${__hooks}/gamecenterlib.js`)
  const g = G.gameCfg(G.cfg(app), GAME_ID)
  if (!admin) {
    if (g.maint) lib().fail("اللعبة في صيانة دلوقتي، جرب كمان شوية 🛠")
    if (!g.on) lib().fail("اللعبة مش متاحة دلوقتي")
  }
  return admin
}
function logErr(app, msg) {
  try { const d = O().kv(app, "food_log"); d.err = (d.err || []).slice(-29); d.err.push({ at: Date.now(), msg: String(msg).slice(0, 200) }); O().setKv(app, "food_log", d) } catch (_) {}
}
const hkey = (uid) => "frh_" + $security.md5(uid).slice(0, 20)

// ===== النقاط =====
function scoreRec(tx, id, board, uid) {
  try { return tx.findRecordById("scores", id) } catch (_) {}
  const r = new Record(tx.findCollectionByNameOrId("scores"))
  r.set("id", id); r.set("board", board); r.set("uid", uid); r.set("n", 0)
  return r
}
const periods = () => ({ d: C().dateStr(), w: C().dateStr(C().weekStart()) })
function addPoints(tx, uid, name, pts, cap) {
  const P = periods(), d = scoreRec(tx, "frd_" + uid, "frd", uid)
  if (d.getString("week") !== P.d) { d.set("week", P.d); d.set("n", 0) }
  const got = Math.max(0, Math.min(pts, cap - d.getInt("n")))
  if (got <= 0) return 0
  const save = (r) => { r.set("name", name); tx.save(r) }
  d.set("n", d.getInt("n") + got); save(d)
  const a = scoreRec(tx, "frp_" + uid, "frp", uid); a.set("n", a.getInt("n") + got); save(a)
  const w = scoreRec(tx, "frw_" + uid, "frw", uid)
  if (w.getString("week") !== P.w) { w.set("week", P.w); w.set("n", 0) }
  w.set("n", w.getInt("n") + got); save(w)
  return got
}
function profile(app, uid) {
  const get = (id) => { try { return app.findRecordById("scores", id) } catch (_) { return null } }
  const P = periods(), a = get("frp_" + uid), d = get("frd_" + uid)
  return { total: a ? a.getInt("n") : 0, today: d && d.getString("week") === P.d ? d.getInt("n") : 0, hist: (O().kv(app, hkey(uid)).h || []).slice().reverse() }
}
function top(app, uid, p) {
  const P = periods(), map = { day: ["frd", P.d], week: ["frw", P.w], all: ["frp", ""] }
  const [board, wk] = map[p] || map.day
  const rows = app.findRecordsByFilter("scores", wk ? "board = {:b} && week = {:w} && n > 0" : "board = {:b} && n > 0", "-n,updated", 20, 0, { b: board, w: wk })
  const list = rows.map((r) => ({ uid: r.getString("uid"), name: r.getString("name"), n: r.getInt("n") }))
  let me = null
  try {
    const m = app.findRecordById("scores", board + "_" + uid)
    if (m.getInt("n") > 0 && (!wk || m.getString("week") === wk)) me = { rank: app.countRecords("scores", wk ? $dbx.exp("board = {:b} AND week = {:w} AND n > {:n}", { b: board, w: wk, n: m.getInt("n") }) : $dbx.exp("board = {:b} AND n > {:n}", { b: board, n: m.getInt("n") })) + 1, n: m.getInt("n") }
  } catch (_) {}
  return { list, me }
}

// ===== الجولات =====
// بيسحب نتيجة أي جولة الاختيار فيها قفل ومالهاش نتيجة، وبيوزع النقاط مرة واحدة (جوه transaction)
function settle(tx, c, now) {
  const cur = roundAt(c, now)
  const st = O().kv(tx, "food"), pub = readCfg(tx, "food")
  st.rounds = st.rounds || {}
  pub.res = Array.isArray(pub.res) ? pub.res : []
  let changed = false
  const ks = Object.keys(st.rounds).map(Number)
  if (cur.phase !== "select") ks.push(cur.k)
  ks.filter((k, i, a) => a.indexOf(k) === i).sort((a, b) => a - b).forEach((k) => {
    if (k > cur.k || (k === cur.k && cur.phase === "select")) return
    let res = pub.res.find((r) => r.k === k)
    const set = k === cur.k ? cur.set : active(c, now) // الإعدادات اللي اتلعبت بيها الجولة
    if (!res) { res = { k, ...draw(set), n: 0, w: [] }; pub.res.push(res); changed = true }
    const rd = st.rounds[k]
    if (rd) {
      const winners = []
      for (const uid in rd.p) {
        const pick = rd.p[uid], m = mulFor(pick, res)
        const pts = m ? addPoints(tx, uid, rd.n[uid] || "", set.stake * m, set.cap) : 0
        if (pts) winners.push({ u: uid, name: rd.n[uid] || "", n: pts })
        const h = O().kv(tx, hkey(uid)); h.h = (h.h || []).concat([{ k, p: pick, r: res.f, n: pts }]).slice(-HIST_USER); O().setKv(tx, hkey(uid), h)
      }
      winners.sort((a, b) => b.n - a.n)
      res.w = winners.slice(0, 5); res.n = Object.keys(rd.p).length; res.won = winners.length
      // نحتفظ بصور المشاركين وعدد كل أكلة علشان يفضلوا ظاهرين وقت القفل والعجلة والنتيجة
      res.ppl = Object.keys(rd.p).slice(0, 30).map((u) => ({ u, name: rd.n[u] || "" }))
      res.cnt = {}; for (const u in rd.p) res.cnt[rd.p[u]] = (res.cnt[rd.p[u]] || 0) + 1
      delete st.rounds[k]
      changed = true
    }
  })
  if (changed) {
    pub.res = pub.res.filter((r, i, a) => a.findIndex((x) => x.k === r.k) === i).sort((a, b) => a.k - b.k).slice(-KEEP)
    writeCfg(tx, "food", pub)
    O().setKv(tx, "food", st)
    // إحصائيات اليوم
    const L = O().kv(tx, "food_log"), day = C().dateStr(), days = L.days || {}
    const x = days[day] || { rounds: 0, plays: 0, wins: 0, pts: 0, players: [] }
    pub.res.filter((r) => r.k >= (L.lastK || 0) + 1).forEach((r) => { x.rounds++; x.plays += r.n || 0; x.wins += r.won || 0; x.pts += (r.w || []).reduce((a, w) => a + w.n, 0) })
    L.lastK = Math.max(L.lastK || 0, ...pub.res.map((r) => r.k))
    days[day] = x; Object.keys(days).sort().slice(0, -14).forEach((kk) => delete days[kk]); L.days = days
    O().setKv(tx, "food_log", L)
  }
}
function needSettle(app, c, now) {
  const cur = roundAt(c, now), st = O().kv(app, "food"), pub = readCfg(app, "food")
  if (cur.phase !== "select" && !(pub.res || []).some((r) => r.k === cur.k)) return true
  return Object.keys(st.rounds || {}).some((k) => Number(k) < cur.k || (Number(k) === cur.k && cur.phase !== "select"))
}
function tick(app, now) {
  const c = conf(app)
  if (!needSettle(app, c, now)) return c
  try { app.runInTransaction((tx) => settle(tx, c, now)) } catch (err) { logErr(app, "settle: " + err) }
  return c
}

function state(app, uid, now) {
  const c = tick(app, now), cur = roundAt(c, now)
  const st = O().kv(app, "food"), pub = readCfg(app, "food"), rd = (st.rounds || {})[cur.k]
  const counts = {}; FOODS.forEach((f) => { counts[f] = 0 })
  const people = []
  if (rd) for (const u in rd.p) { counts[rd.p[u]]++; if (people.length < 30) people.push({ u, name: rd.n[u] || "" }) }
  const done = !rd && cur.phase !== "select" ? (pub.res || []).find((r) => r.k === cur.k) : null
  if (done && done.ppl) { done.ppl.forEach((p) => people.push(p)); FOODS.forEach((f) => { counts[f] = (done.cnt || {})[f] || 0 }) }
  const rr = cur.phase === "spin" || cur.phase === "show" ? (pub.res || []).find((r) => r.k === cur.k) || null : null
  const res = rr ? { k: rr.k, f: rr.f, ev: rr.ev, w: rr.w, n: rr.n, won: rr.won } : null
  const s = cur.set
  let mine = rd && rd.p[uid] ? rd.p[uid] : null, myPts = null
  if (!mine && res) { const h = myLast(app, uid, cur.k); if (h) { mine = h.p; myPts = h.n } } // بعد السحب الاختيار بيتنقل لسجل العضو
  if (res && cur.phase === "spin") myPts = null // النقاط بتبان مع النتيجة بس
  return {
    now, k: cur.k, phase: cur.phase, start: cur.start, selEnd: cur.selEnd, lockEnd: cur.lockEnd, spinEnd: cur.spinEnd, end: cur.end,
    mine, myPts, counts, players: rd ? Object.keys(rd.p).length : done ? done.n || 0 : 0, people,
    res, last: (pub.res || []).filter((r) => r.k < cur.k || (res && r.k === cur.k && cur.phase === "show")).slice(-20).reverse().map((r) => ({ k: r.k, f: r.f, ev: r.ev })),
    winners: res && cur.phase === "show" ? res.w : [],
    cfg: { foods: FOODS, x: X, stake: s.stake, cap: s.cap, sel: s.sel, lock: s.lock, spin: s.spin, show: s.show, salad: s.salad, pizza: s.pizza, probs: probs(s), next: c.next && now < c.next.start ? { k: c.next.k0 } : null },
  }
}
// اختياري أنا في الجولة اللي فاتت (بعد السحب) — بيتشال من owner_kv بعد الصرف فبنرجعه من السجل
function myLast(app, uid, k) { const h = O().kv(app, hkey(uid)).h || []; return h.find((x) => x.k === k) || null }

function pick(app, me, body, now) {
  const uid = me.id, f = String((body || {}).f || "")
  if (FOODS.indexOf(f) < 0) lib().fail("اختار أكلة")
  const rk = "foodrl:" + uid, last = Number($app.store().get(rk) || 0)
  if (now - last < ACT_GAP) lib().fail("بالراحة شوية 🙂")
  $app.store().set(rk, String(now))
  const c = tick(app, now), cur = roundAt(c, now)
  if (cur.phase !== "select" || cur.selEnd - now < 250) lib().fail("الاختيار قفل — استنى الجولة الجاية")
  if (body.k != null && Number(body.k) !== cur.k) lib().fail("الجولة دي خلصت")
  let out
  app.runInTransaction((tx) => {
    const st = O().kv(tx, "food"); st.rounds = st.rounds || {}
    const rd = st.rounds[cur.k] || { p: {}, n: {} }
    if (!rd.p[uid] && Object.keys(rd.p).length >= MAX_PLAYERS) lib().fail("الجولة زحمة، استنى الجولة الجاية")
    rd.p[uid] = f; rd.n[uid] = me.getString("name").slice(0, 30)
    st.rounds[cur.k] = rd
    O().setKv(tx, "food", st)
    out = { k: cur.k, mine: f }
  })
  return out
}

// ===== الإدارة (مفيش أي أداة لتحديد نتيجة جولة أو لاعب) =====
function admin(app) {
  const c = conf(app), now = Date.now(), cur = roundAt(c, now), L = O().kv(app, "food_log"), days = L.days || {}
  const st = O().kv(app, "food"), pub = readCfg(app, "food")
  return {
    cur: c.cur, next: c.next && now < c.next.start ? c.next : null, round: { k: cur.k, phase: cur.phase, players: ((st.rounds || {})[cur.k] ? Object.keys(st.rounds[cur.k].p).length : 0) },
    probs: probs(cur.set), expected: expected(cur.set), x: X, foods: FOODS,
    stats: Object.keys(days).sort().reverse().slice(0, 7).map((k) => ({ day: k, rounds: days[k].rounds, plays: days[k].plays, wins: days[k].wins, pts: days[k].pts })),
    last: (pub.res || []).slice().reverse(), err: (L.err || []).slice().reverse(),
  }
}
// التعديلات بتبدأ من الجولة اللي بعد الحالية
function adminSave(app, uid, b) {
  if (!b || !b.set) return admin(app)
  const c = conf(app), now = Date.now(), cur = roundAt(c, now), base = active(c, now)
  const n = cleanSet({ ...base, ...b.set, salad: { ...base.salad, ...(b.set.salad || {}) }, pizza: { ...base.pizza, ...(b.set.pizza || {}) } })
  const next = { ...n, start: cur.end, k0: cur.k + 1 }
  const strip = (s) => { const o = { ...s }; delete o.start; delete o.k0; return o }
  writeCfg(app, "foodcfg", { cur: base, next })
  O().audit(app, uid, "games", "فود رويال: الإعدادات (من الجولة " + next.k0 + ")", GAME_ID, { previous: strip(base), current: strip(next) })
  return admin(app)
}

module.exports = { GAME_ID, FOODS, X, SALAD, PIZZA, DEF, cleanSet, probs, expected, draw, mulFor, roundAt, conf, gate, state, pick, myLast, profile, top, tick, admin, adminSave, logErr }
