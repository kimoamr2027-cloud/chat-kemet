// 🏹 GOLDEN ARCHER: الجولات والنتايج والتحديات (من غير أي علاقة بالمحفظة أو الكوينز أو الهدايا)
// - الإعدادات والإحصائيات: config/archer
// - الجولة الشغالة لكل عضو: config/archer_rounds (جولة واحدة بس في نفس الوقت)
// - التحدي في كل غرفة: config/archch_<room> (الأعضاء بيتابعوه لحظياً من realtime على نفس الريكورد)
// - أفضل نتيجة/الأسبوع/الإنجازات: scores (board = archer / archerw / archst)
// النتيجة الرسمية بيحسبها السيرفر من الأسهم نفسها (archersim.js)، مش من الرقم اللي الموبايل بيقوله
const GAME_ID = "golden-archer"
const ROOM_RE = /^[a-z0-9]{1,30}$/
const START_GAP = 2500, STARTS_HOUR = 60 // أقل وقت بين جولتين، وأقصى عدد جولات في الساعة
const SOLO_MAX_MS = 30 * 60000 // الجولة الفردية ممكن تتوقف (تصغير) بس لازم تخلص في نص ساعة
const LOBBY_MS = 10 * 60000, COUNTDOWN = 5000, DONE_KEEP = 3 * 60000, CH_MAX = { duel: 2, room: 20 }
// الإنجازات (حروف في scores.name): F أول إصابة، P إصابة في المركز، G ١٥٠٠ نقطة، M دقة ٨٠٪ (٢٠ سهم على الأقل)، L ٢٥٠٠ نقطة
const ACH = ["F", "P", "G", "M", "L"]

function lib() { return require(`${__hooks}/lib.js`) }
function S() { return require(`${__hooks}/archersim.js`) }
function C() { return require(`${__hooks}/cairo.js`) }
function readCfg(app, id) { try { return lib().readJSON(app.findRecordById("config", id), "data") || {} } catch (_) { return {} } }
function writeCfg(app, id, data) {
  let rec = null
  try { rec = app.findRecordById("config", id) } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", id) }
  rec.set("data", data)
  app.save(rec)
}
function settings(app) { return S().settings(readCfg(app, "archer").set) }
function rid() { const SR = require(`${__hooks}/securerand.js`); let s = ""; for (let i = 0; i < 16; i++) s += "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(SR.random() * 36)]; return s }
function seed() { const SR = require(`${__hooks}/securerand.js`); return (Math.floor(SR.random() * 4294967295) >>> 0) || 1 }

// اللعبة واقفة أو في صيانة؟ (من مركز الألعاب) — الأدمن يقدر يجرب دايماً
function gate(app, uid) {
  const admin = require(`${__hooks}/ownerlib.js`).can(app, uid, "games")
  const g = require(`${__hooks}/gamecenterlib.js`).gameCfg(require(`${__hooks}/gamecenterlib.js`).cfg(app), GAME_ID)
  if (!admin) {
    if (g.maint) lib().fail("اللعبة في صيانة دلوقتي، جرب كمان شوية 🛠")
    if (!g.on) lib().fail("اللعبة مش متاحة دلوقتي")
  }
  return admin
}

// ===== الجولات =====
// بتبدأ جولة (فردي أو جوه تحدي). بترجع seed والإعدادات ووقت البداية
function start(app, me, body) {
  const uid = me.id, now = Date.now(), b = body || {}
  let out
  app.runInTransaction((tx) => {
    const all = readCfg(tx, "archer_rounds")
    // تنضيف الجولات القديمة
    for (const k in all) if (now - (all[k].at || 0) > SOLO_MAX_MS + 60000 && (!all[k].hist || all[k].hist.every((x) => now - x > 3600000))) delete all[k]
    const cur = all[uid] || {}
    const hist = (cur.hist || []).filter((x) => now - x < 3600000)
    if (hist.length && now - hist[hist.length - 1] < START_GAP) lib().fail("استنى ثانية وجرب تاني")
    if (hist.length >= STARTS_HOUR) lib().fail("لعبت كتير الساعة دي 😅 ارتاح شوية")
    let r
    if (b.ch) {
      const room = String(b.room || "")
      if (!ROOM_RE.test(room)) lib().fail("الغرفة مش صح")
      const ch = readCfg(tx, "archch_" + room)
      if (!ch.id || ch.id !== b.ch || ch.status !== "live") lib().fail("التحدي مش شغال")
      const p = (ch.players || []).find((x) => x.u === uid)
      if (!p) lib().fail("إنت مش في التحدي ده")
      if (p.done) lib().fail("خلّصت جولتك في التحدي ده")
      if (now > ch.startAt + ch.set.duration * 1000) lib().fail("وقت التحدي خلص")
      r = { rid: rid(), seed: ch.seed, at: ch.startAt, ch: ch.id, room, set: ch.set }
    } else {
      const set = settings(tx)
      if (!set.modes.solo) lib().fail("اللعب الفردي متوقف دلوقتي")
      r = { rid: rid(), seed: seed(), at: now, ch: "", room: "", set }
    }
    hist.push(now)
    all[uid] = Object.assign({}, r, { hist })
    writeCfg(tx, "archer_rounds", all)
    out = { rid: r.rid, seed: r.seed, startAt: r.at, now, set: r.set, ch: r.ch }
  })
  return out
}

// نهاية الجولة: السيرفر بيعيد حساب كل سهم ويحفظ النتيجة مرة واحدة بس
function finish(app, me, body) {
  const uid = me.id, now = Date.now(), b = body || {}
  let out
  app.runInTransaction((tx) => {
    const all = readCfg(tx, "archer_rounds")
    const r = all[uid]
    if (!r || !r.rid || r.rid !== b.rid) lib().fail("الجولة دي خلصت أو اتسجلت قبل كده")
    const set = r.set, shots = (Array.isArray(b.shots) ? b.shots : []).map((s) => ({ t: Math.round(Number(s && s.t)), x: Math.round(Number(s && s.x)), y: Math.round(Number(s && s.y)) }))
    const bad = S().validShots(shots, set)
    if (bad) lib().fail("الجولة دي مش سليمة")
    const last = shots.length ? shots[shots.length - 1].t : 0
    const elapsed = now - r.at
    // مينفعش تخلص قبل الوقت الحقيقي اللي الأسهم محتاجاه (سماحية ٣ ثواني لفرق الساعة)
    if (elapsed < last - 3000) lib().fail("الجولة دي مش سليمة")
    if (r.ch) { if (elapsed > set.duration * 1000 + 60000) lib().fail("وقت التحدي خلص") }
    else {
      if (elapsed < set.duration * 1000 - 3000) lib().fail("الجولة لسه ماخلصتش")
      if (elapsed > SOLO_MAX_MS) lib().fail("الجولة دي قديمة")
    }
    const res = S().replay(r.seed, set, shots)
    // الجولة اتقفلت (مينفعش تتسجل تاني)
    all[uid] = { hist: r.hist || [] }
    writeCfg(tx, "archer_rounds", all)
    const name = me.getString("name").slice(0, 30)
    const best = saveBest(tx, uid, name, res)
    const ach = saveStats(tx, uid, res)
    dayStats(tx, uid, res)
    let rank = 0
    if (r.ch) rank = chResult(tx, r.room, r.ch, uid, res)
    out = Object.assign({}, res, { best: best.best, newBest: best.newBest, week: best.week, ach: ach.all, newAch: ach.added, rank })
  })
  return out
}

function scoreRec(tx, id, board, uid) {
  try { return tx.findRecordById("scores", id) } catch (_) {
    const r = new Record(tx.findCollectionByNameOrId("scores"))
    r.set("id", id); r.set("board", board); r.set("uid", uid); r.set("n", 0); r.set("week", "")
    return r
  }
}
function weekKey() { return C().dateStr(C().weekStart()) }
function saveBest(tx, uid, name, res) {
  const a = scoreRec(tx, "arch_" + uid, "archer", uid)
  const prev = a.getInt("n"), newBest = res.score > prev
  if (newBest) a.set("n", res.score)
  a.set("name", name); tx.save(a)
  const w = scoreRec(tx, "archw_" + uid, "archerw", uid), wk = weekKey()
  if (w.getString("week") !== wk) { w.set("week", wk); w.set("n", 0) }
  if (res.score > w.getInt("n")) w.set("n", res.score)
  w.set("name", name); tx.save(w)
  return { best: Math.max(prev, res.score), newBest: newBest && res.score > 0, week: w.getInt("n") }
}
function saveStats(tx, uid, res) {
  const s = scoreRec(tx, "archst_" + uid, "archst", uid)
  const had = s.getString("name"), got = []
  const add = (k, ok) => { if (ok && had.indexOf(k) < 0) got.push(k) }
  add("F", res.hits > 0); add("P", res.bulls > 0); add("G", res.score >= 1500)
  add("M", res.shots >= 20 && res.acc >= 80); add("L", res.score >= 2500)
  const all = ACH.filter((k) => had.indexOf(k) >= 0 || got.indexOf(k) >= 0).join("")
  s.set("name", all); s.set("n", s.getInt("n") + 1); tx.save(s)
  return { all, added: got.join("") }
}
// إحصائيات اليوم للوحة (آخر ١٤ يوم)
function dayStats(tx, uid, res) {
  const d = readCfg(tx, "archer"), day = C().dateStr(), days = d.days || {}
  const x = days[day] || { rounds: 0, players: [], shots: 0, hits: 0, bulls: 0, best: 0 }
  x.rounds++; x.shots += res.shots; x.hits += res.hits; x.bulls += res.bulls; x.best = Math.max(x.best, res.score)
  if (x.players.indexOf(uid) < 0 && x.players.length < 5000) x.players.push(uid)
  days[day] = x
  Object.keys(days).sort().slice(0, -14).forEach((k) => delete days[k])
  d.days = days
  writeCfg(tx, "archer", d)
}
function profile(app, uid) {
  const get = (id) => { try { return app.findRecordById("scores", id) } catch (_) { return null } }
  const a = get("arch_" + uid), w = get("archw_" + uid), s = get("archst_" + uid)
  return { best: a ? a.getInt("n") : 0, week: w && w.getString("week") === weekKey() ? w.getInt("n") : 0, rounds: s ? s.getInt("n") : 0, ach: s ? s.getString("name") : "" }
}
function top(app, uid, period) {
  const wk = period === "week"
  const filter = wk ? "board = 'archerw' && week = {:w} && n > 0" : "board = 'archer' && n > 0"
  const rows = app.findRecordsByFilter("scores", filter, "-n,updated", 20, 0, { w: weekKey() })
  const list = rows.map((r) => ({ uid: r.getString("uid"), name: r.getString("name"), n: r.getInt("n") }))
  let me = null
  try {
    const mine = app.findRecordById("scores", (wk ? "archw_" : "arch_") + uid)
    if (mine.getInt("n") > 0 && (!wk || mine.getString("week") === weekKey())) {
      const better = app.countRecords("scores", wk ? $dbx.exp("board = 'archerw' AND week = {:w} AND n > {:n}", { w: weekKey(), n: mine.getInt("n") }) : $dbx.exp("board = 'archer' AND n > {:n}", { n: mine.getInt("n") }))
      me = { rank: better + 1, n: mine.getInt("n") }
    }
  } catch (_) {}
  return { list, me }
}

// ===== التحديات (١ ضد ١ / تحدي الغرفة) =====
function chRead(app, room) { return readCfg(app, "archch_" + room) }
// بيقفل التحدي لو وقته خلص، وبيرجّع null لو مفيش تحدي فعّال
function chFresh(app, room, write) {
  const ch = chRead(app, room), now = Date.now()
  if (!ch.id) return null
  let changed = false
  if (ch.status === "lobby" && now - ch.created > LOBBY_MS) { ch.status = "expired"; changed = true }
  if (ch.status === "live" && now > ch.startAt + ch.set.duration * 1000 + 30000) { chClose(ch); changed = true }
  if (changed && write) writeCfg(app, "archch_" + room, ch)
  if ((ch.status === "done" || ch.status === "expired" || ch.status === "cancelled") && now - (ch.ended || ch.created) > DONE_KEEP) return null
  return ch
}
function chClose(ch) {
  ch.status = "done"; ch.ended = Date.now()
  const ranked = ch.players.filter((p) => p.done).sort((a, b) => b.score - a.score || b.acc - a.acc)
  ch.players.forEach((p) => { const i = ranked.indexOf(p); p.rank = i >= 0 ? i + 1 : 0 })
  ch.winner = ranked.length ? ranked[0].u : ""
}
function chAction(app, me, body) {
  const b = body || {}, room = String(b.room || ""), uid = me.id, now = Date.now()
  if (!ROOM_RE.test(room)) lib().fail("الغرفة مش صح")
  if (me.getBool("guest")) lib().forbid("سجّل حسابك الأول علشان تلعب")
  const name = me.getString("name").slice(0, 30)
  let out
  app.runInTransaction((tx) => {
    let ch = chFresh(tx, room, false)
    const active = ch && (ch.status === "lobby" || ch.status === "live")
    if (b.action === "create") {
      if (active) lib().fail("فيه تحدي شغال في الغرفة دي")
      const set = settings(tx), mode = b.mode === "duel" ? "duel" : "room"
      if (!set.modes[mode]) lib().fail(mode === "duel" ? "تحدي ١ ضد ١ متوقف دلوقتي" : "تحدي الغرفة متوقف دلوقتي")
      ch = { id: rid(), room, mode, host: uid, hostName: name, status: "lobby", created: now, max: CH_MAX[mode], set, players: [{ u: uid, name, done: false }] }
    } else {
      if (!active) lib().fail("مفيش تحدي شغال")
      if (b.id && b.id !== ch.id) lib().fail("التحدي ده خلص")
      const i = ch.players.findIndex((p) => p.u === uid)
      if (b.action === "join") {
        if (ch.status !== "lobby") lib().fail("التحدي بدأ خلاص")
        if (i < 0) { if (ch.players.length >= ch.max) lib().fail("التحدي كامل"); ch.players.push({ u: uid, name, done: false }) }
      } else if (b.action === "leave") {
        if (i >= 0 && ch.status === "lobby") ch.players.splice(i, 1)
        if (uid === ch.host && ch.status === "lobby") ch.status = "cancelled", ch.ended = now
        if (ch.status === "lobby" && !ch.players.length) ch.status = "cancelled", ch.ended = now
      } else if (b.action === "start") {
        if (uid !== ch.host) lib().forbid("صاحب التحدي بس اللي يبدأ")
        if (ch.status !== "lobby") lib().fail("التحدي بدأ خلاص")
        if (ch.players.length < 2) lib().fail("لازم لاعبين على الأقل")
        ch.status = "live"; ch.startAt = now + COUNTDOWN; ch.seed = seed()
      } else if (b.action === "cancel") {
        if (uid !== ch.host && !require(`${__hooks}/ownerlib.js`).can(tx, uid, "games")) lib().forbid()
        ch.status = "cancelled"; ch.ended = now
      } else lib().fail("طلب مش معروف")
    }
    ch.v = (ch.v || 0) + 1
    writeCfg(tx, "archch_" + room, ch)
    out = ch
  })
  return out
}
// نتيجة لاعب في التحدي (من finish)
function chResult(tx, room, chId, uid, res) {
  const ch = chRead(tx, room)
  if (!ch.id || ch.id !== chId) return 0
  const p = ch.players.find((x) => x.u === uid)
  if (!p || p.done) return 0
  p.done = true; p.score = res.score; p.acc = res.acc; p.hits = res.hits; p.bulls = res.bulls
  if (ch.players.every((x) => x.done)) chClose(ch)
  ch.v = (ch.v || 0) + 1
  writeCfg(tx, "archch_" + room, ch)
  const sorted = ch.players.filter((x) => x.done).sort((a, b) => b.score - a.score || b.acc - a.acc)
  return sorted.indexOf(p) + 1
}
// للعرض: من غير seed قبل البداية
function chPublic(ch, now) {
  if (!ch) return null
  const o = Object.assign({}, ch)
  delete o.seed // الـ seed بيوصل للاعب بس من start (علشان محدش يعرف الأهداف قبل ما يبدأ)
  o.now = now
  return o
}

// ===== الإدارة =====
function admin(app) {
  const d = readCfg(app, "archer"), days = d.days || {}
  const stats = Object.keys(days).sort().reverse().slice(0, 7).map((k) => ({ day: k, rounds: days[k].rounds, players: days[k].players.length, shots: days[k].shots, hits: days[k].hits, bulls: days[k].bulls, best: days[k].best }))
  const rows = app.findRecordsByFilter("config", "id ~ 'archch_'", "-updated", 50, 0)
  const now = Date.now()
  const live = rows.map((r) => chFresh(app, r.id.slice(7), false)).filter((c) => c && (c.status === "lobby" || c.status === "live"))
    .map((c) => ({ room: c.room, mode: c.mode, status: c.status, host: c.hostName, players: c.players.length, created: c.created }))
  return { set: settings(app), defaults: S().DEFAULTS, stats, live, now }
}
function saveSettings(app, actor, input) {
  const clean = S().settings(input || {})
  const d = readCfg(app, "archer"), prev = S().settings(d.set)
  d.set = clean
  writeCfg(app, "archer", d)
  require(`${__hooks}/ownerlib.js`).audit(app, actor, "games", "تعديل إعدادات الرامي الذهبي", GAME_ID, { previous: prev, current: clean })
  return clean
}

module.exports = { GAME_ID, ROOM_RE, gate, start, finish, profile, top, chFresh, chAction, chPublic, admin, saveSettings, settings }
