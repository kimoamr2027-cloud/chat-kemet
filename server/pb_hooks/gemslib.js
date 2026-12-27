// 💎 لاكي جيمز: إعدادات اللعبة من لوحة الإدارة (المصدر الوحيد للإعدادات)
// - الاحتمالات (مجموعها لازم ١٠٠٪) والمضاعفات والحدود في config/gemscfg
// - كل حفظ = نسخة جديدة (rev) + سجل تدقيق بالقديم والجديد، وآخر ٣٠ نسخة محفوظة علشان الاسترجاع
// - كل لفة بتتسجل معاها رقم النسخة اللي اتلعبت بيها، والتعديل بيتطبق على اللفات الجديدة بس
// - الاحتمالات واحدة للكل: مفيش أي إعداد لعضو معين
// بيتحمّل بـ require جوه كل handler
const CONFIG = "gemscfg"
const N = 8 // كريز، بطيخ، عنب، جرس، نجمة، ياقوت، تاج، ألماسة (نفس ترتيب المشهد)
const NAMES = ["🍒 كريز", "🍉 بطيخ", "🍇 عنب", "🔔 جرس", "⭐ نجمة", "♦️ ياقوت", "👑 تاج", "💎 ألماسة"]
const LINES = 5
// حدود ثابتة في الكود (اللوحة بتتحرك جواها بس): نفس حدود ألعاب الحظ الحالية
const HARD = { minBet: 10, maxBet: 500, dayPlays: 300, maxX: 1000, rtpMax: 98, rtpMin: 50, dayWinMax: 1000000, freeSpins: 5, daily: 1000, taskPlays: 100, taskReward: 2000 }
const HISTORY = 30

// الإعدادات الأصلية = نفس اللي كان مكتوب في lucklib.js (علشان مفيش حاجة تتغير لحد ما الإدارة تعدّل)
function DEF() {
  const L = require(`${__hooks}/lucklib.js`)
  return {
    rev: 0,
    minBet: 10, maxBet: 500, chips: [10, 50, 100, 200, 500],
    dayPlays: 300, // لفات لاكي جيمز في اليوم لكل عضو (جوه حد ألعاب الحظ كلها ٣٠٠)
    dayWin: 0, // أقصى مكسب من لاكي جيمز في اليوم لكل عضو (٠ = من غير حد)
    showOdds: true, // عرض الاحتمالات للاعبين جوه اللعبة
    weights: L.GEMS_W.map((w) => Math.round(w * 100 / L.GEMS_W.reduce((a, b) => a + b, 0) * 100) / 100),
    pay3: L.GEMS_3.slice(), pay4: L.GEMS_4.slice(), pay5: L.GEMS_5.slice(),
    maxX: 1000,
    // 🎁 مكافآت مجانية (كوينز حظ): مقفولة لحد ما المدير العام يشغّلها ويحدد الأرقام
    freeOn: false,
    freeSpins: 1, freeBet: 10, // لفات مجانية في اليوم وقيمة الرهان بتاعها
    daily: 50, // هدية دخول يومية
    taskPlays: 5, taskReward: 100, // مهمة: العب كذا لفة النهارده وخد كذا
  }
}
function lib() { return require(`${__hooks}/lib.js`) }
function O() { return require(`${__hooks}/ownerlib.js`) }

function readRaw(app) {
  try { return lib().readJSON(app.findRecordById("config", CONFIG), "data") || null } catch (_) { return null }
}
function cur(app) {
  const d = readRaw(app)
  return d && d.cfg ? Object.assign(DEF(), d.cfg) : DEF()
}
function hist(app) {
  const d = readRaw(app)
  return d && Array.isArray(d.history) ? d.history : []
}
// نسخة معينة (للفات القديمة)
function atRev(app, rev) {
  const c = cur(app)
  if (rev === c.rev) return c
  return hist(app).find((h) => h.cfg && h.cfg.rev === rev)?.cfg || null
}

// 📐 نسبة اللي بيرجع للاعب (RTP) محسوبة بالظبط من الاحتمالات والمضاعفات:
// كل خط: احتمال إن أول ٣ بالظبط زي بعض = p³(1−p)، ٤ = p⁴(1−p)، ٥ = p⁵ — والرهان متقسم على ٥ خطوط
function rtp(c) {
  const tot = c.weights.reduce((a, b) => a + b, 0)
  let x = 0
  for (let s = 0; s < N; s++) {
    const p = c.weights[s] / tot
    x += Math.pow(p, 3) * (1 - p) * c.pay3[s] + Math.pow(p, 4) * (1 - p) * c.pay4[s] + Math.pow(p, 5) * c.pay5[s]
  }
  return Math.round(x * 10000) / 100 // ٪
}
// احتمال إن اللفة تكسب أي حاجة (تقريبي بالمحاكاة، للعرض بس)
function hitRate(c, n) {
  const SR = require(`${__hooks}/securerand.js`)
  const tot = c.weights.reduce((a, b) => a + b, 0)
  const pick = () => { let r = SR.random() * tot, i = 0; while (i < N - 1 && r >= c.weights[i]) { r -= c.weights[i]; i++ } return i }
  const L = require(`${__hooks}/lucklib.js`)
  let hit = 0
  for (let k = 0; k < n; k++) {
    const g = []
    for (let col = 0; col < 5; col++) g.push([pick(), pick(), pick()])
    const ok = L.GEMS_LINES.some((l) => g[0][l[0]] === g[1][l[1]] && g[1][l[1]] === g[2][l[2]])
    if (ok) hit++
  }
  return Math.round(hit / n * 1000) / 10
}

// ✅ التحقق من كل الإعدادات على السيرفر
function validate(app, b, c) {
  const fail = (m) => lib().fail(m)
  const int = (v) => Number.isInteger(v)
  const num = (v) => typeof v === "number" && isFinite(v)
  const out = Object.assign({}, c)
  if (b.minBet != null || b.maxBet != null) {
    if (!int(b.minBet) || !int(b.maxBet) || b.minBet < HARD.minBet || b.maxBet > HARD.maxBet || b.minBet > b.maxBet) fail(`الرهان من ${HARD.minBet} لـ ${HARD.maxBet}، والأقل مايبقاش أكبر من الأكتر`)
    out.minBet = b.minBet; out.maxBet = b.maxBet
  }
  if (b.chips != null) {
    if (!Array.isArray(b.chips) || b.chips.length < 1 || b.chips.length > 8 || b.chips.some((x) => !int(x))) fail("فئات الرهان: من ١ لـ ٨ أرقام صحيحة")
    const chips = b.chips.filter((x, i, a) => a.indexOf(x) === i).sort((a, z) => a - z)
    out.chips = chips
  }
  if (out.chips.some((x) => x < out.minBet || x > out.maxBet)) fail("كل فئات الرهان لازم تبقى بين الحد الأدنى والأقصى")
  if (b.dayPlays != null) {
    if (!int(b.dayPlays) || b.dayPlays < 1 || b.dayPlays > HARD.dayPlays) fail(`اللفات في اليوم من ١ لـ ${HARD.dayPlays}`)
    out.dayPlays = b.dayPlays
  }
  if (b.dayWin != null) {
    if (!int(b.dayWin) || b.dayWin < 0 || b.dayWin > HARD.dayWinMax || (b.dayWin > 0 && b.dayWin < 1000)) fail("حد المكسب اليومي: ٠ (من غير حد) أو من ١٬٠٠٠ لـ مليون")
    out.dayWin = b.dayWin
  }
  if (b.showOdds != null) {
    if (typeof b.showOdds !== "boolean") fail("عرض الاحتمالات: أيوه أو لأ")
    out.showOdds = b.showOdds
  }
  if (b.weights != null) {
    if (!Array.isArray(b.weights) || b.weights.length !== N || b.weights.some((w) => !num(w) || w <= 0 || w > 100)) fail("احتمال كل جوهرة لازم يبقى أكبر من صفر")
    const sum = b.weights.reduce((a, z) => a + z, 0)
    if (Math.abs(sum - 100) > 0.001) fail(`مجموع الاحتمالات لازم يبقى ١٠٠٪ (دلوقتي ${Math.round(sum * 100) / 100}٪)`)
    out.weights = b.weights.map((w) => Math.round(w * 100) / 100)
  }
  for (const k of ["pay3", "pay4", "pay5"]) {
    if (b[k] == null) continue
    if (!Array.isArray(b[k]) || b[k].length !== N || b[k].some((m) => !num(m) || m < 0 || m > 100000)) fail("المضاعفات أرقام من ٠ لـ ١٠٠٬٠٠٠")
    out[k] = b[k].map((m) => Math.round(m * 100) / 100)
  }
  for (let s = 0; s < N; s++) if (out.pay3[s] > out.pay4[s] || out.pay4[s] > out.pay5[s]) fail(`${NAMES[s]}: مضاعف ٣ ≤ ٤ ≤ ٥`)
  if (b.maxX != null) {
    if (!int(b.maxX) || b.maxX < 10 || b.maxX > HARD.maxX) fail(`أقصى مضاعف في اللفة من ١٠ لـ ${HARD.maxX}`)
    out.maxX = b.maxX
  }
  // 🎁 المكافآت المجانية
  if (b.freeOn != null) { if (typeof b.freeOn !== "boolean") fail("تشغيل المكافآت: أيوه أو لأ"); out.freeOn = b.freeOn }
  const lim = (k, lo, hi, msg) => { if (b[k] == null) return; if (!int(b[k]) || b[k] < lo || b[k] > hi) fail(msg); out[k] = b[k] }
  lim("freeSpins", 0, HARD.freeSpins, `اللفات المجانية من ٠ لـ ${HARD.freeSpins} في اليوم`)
  lim("freeBet", HARD.minBet, HARD.maxBet, `رهان اللفة المجانية من ${HARD.minBet} لـ ${HARD.maxBet}`)
  lim("daily", 0, HARD.daily, `هدية الدخول من ٠ لـ ${HARD.daily}`)
  lim("taskPlays", 1, HARD.taskPlays, `لفات المهمة من ١ لـ ${HARD.taskPlays}`)
  lim("taskReward", 0, HARD.taskReward, `جايزة المهمة من ٠ لـ ${HARD.taskReward}`)
  // 🛡 علشان اللعبة ماتخسّرش التطبيق ولا تبقى ظالمة: اللي بيرجع للاعب (بعد «نسبة المكسب» في اللوحة) من ٥٠٪ لـ ٩٨٪
  const r = rtp(out)
  const pay = require(`${__hooks}/luckeconomylib.js`).read(app).data.games.gems.pay || 100
  const eff = Math.round(r * pay) / 100
  if (eff > HARD.rtpMax) fail(`الإعدادات دي هترجّع للاعبين ${eff}٪ — أقصى حاجة ${HARD.rtpMax}٪. قلّل المضاعفات أو احتمال الجواهر الغالية`)
  if (r < HARD.rtpMin) fail(`الإعدادات دي هترجّع للاعبين ${r}٪ بس — أقل حاجة ${HARD.rtpMin}٪`)
  return out
}

// 🔐 الصلاحيات: مشاهدة (فريق بصلاحية gamesView) / مدير (أدمن كامل) / مدير عام (المالك)
function role(app, uid) {
  const owner = O().isOwner(app, uid) || (!O().owners(app).length && lib().isAdmin(app, uid))
  if (owner) return "owner"
  if (lib().isAdmin(app, uid)) return "admin"
  if (O().can(app, uid, "gamesView")) return "view"
  return ""
}
// أي حد ليه دور (مشاهدة أو أكتر)، وإلا مش مسموح
function need(e) {
  const r = role(e.app, e.auth.id)
  if (!r) lib().forbid()
  return r
}
// الاحتمالات والمضاعفات والمكافآت المجانية (كوينز داخلة المحافظ): للمدير العام بس
const ODDS_KEYS = ["weights", "pay3", "pay4", "pay5", "maxX", "freeOn", "freeSpins", "freeBet", "daily", "taskPlays", "taskReward"]

function save(app, actor, b, restoreRev) {
  const who = role(app, actor.id)
  if (who !== "owner" && who !== "admin") lib().forbid("مش من صلاحيتك تعدّل")
  let next
  app.runInTransaction((tx) => {
    const raw = readRaw(tx) || {}
    const c = raw.cfg ? Object.assign(DEF(), raw.cfg) : DEF()
    if (b.rev !== c.rev) lib().fail("الإعدادات اتغيّرت من حد تاني. حمّلها تاني")
    let input = b
    if (restoreRev != null) {
      if (who !== "owner") lib().forbid("الاسترجاع للمدير العام بس")
      const h = (raw.history || []).find((x) => x.cfg && x.cfg.rev === restoreRev)
      if (!h) lib().fail("النسخة دي مش موجودة")
      input = Object.assign({}, h.cfg)
    } else if (who !== "owner" && ODDS_KEYS.some((k) => b[k] != null && JSON.stringify(b[k]) !== JSON.stringify(c[k]))) {
      lib().forbid("تعديل الاحتمالات والمضاعفات والمكافآت المجانية للمدير العام بس")
    }
    const v = validate(tx, input, c)
    const strip = (x) => { const y = Object.assign({}, x); delete y.rev; return JSON.stringify(y) }
    if (strip(v) === strip(c)) { next = c; return }
    next = Object.assign({}, v, { rev: c.rev + 1 })
    const history = [{ cfg: c, at: new Date().toISOString(), by: actor.getString("name").slice(0, 40) }].concat(raw.history || []).slice(0, HISTORY)
    let rec = null
    try { rec = tx.findRecordById("config", CONFIG) } catch (_) {}
    if (!rec) { rec = new Record(tx.findCollectionByNameOrId("config")); rec.set("id", CONFIG) }
    rec.set("data", { cfg: next, history })
    tx.save(rec)
    const a = new Record(tx.findCollectionByNameOrId("audit"))
    a.set("actor", actor.id)
    a.set("actorName", actor.getString("name").slice(0, 40))
    a.set("kind", "gems")
    a.set("action", restoreRev != null ? "استرجاع إعدادات لاكي جيمز (نسخة " + restoreRev + ")" : "تعديل إعدادات لاكي جيمز")
    a.set("target", String(next.rev))
    a.set("detail", { previous: c, current: next, changed: Object.keys(next).filter((k) => k !== "rev" && JSON.stringify(next[k]) !== JSON.stringify(c[k])) })
    tx.save(a)
  })
  return next
}

// 🎰 اللفة: نتيجة عشوائية من السيرفر بالإعدادات الحالية
function spin(c) {
  const SR = require(`${__hooks}/securerand.js`)
  const L = require(`${__hooks}/lucklib.js`)
  const tot = c.weights.reduce((a, b) => a + b, 0)
  const pick = () => { let r = SR.random() * tot, i = 0; while (i < N - 1 && r >= c.weights[i]) { r -= c.weights[i]; i++ } return i }
  const g = []
  for (let col = 0; col < 5; col++) g.push([pick(), pick(), pick()])
  const lines = []
  let x = 0
  L.GEMS_LINES.forEach((l, i) => {
    const s = g[0][l[0]]
    let k = 1
    while (k < 5 && g[k][l[k]] === s) k++
    if (k < 3) return
    const m = (k === 5 ? c.pay5 : k === 4 ? c.pay4 : c.pay3)[s] / LINES
    lines.push({ i, n: k, s, x: m })
    x += m
  })
  return { r: { g, lines }, x: Math.min(c.maxX, Math.round(x * 100) / 100) }
}

function dayIso() { return new Date(require(`${__hooks}/partylib.js`).dayStart()).toISOString().replace("T", " ") }
function today(app, uid) {
  const m = new DynamicModel({ n: 0, won: 0 })
  app.db().newQuery("SELECT COUNT(*) AS n, COALESCE(SUM(win),0) AS won FROM miniplays WHERE uid = {:u} AND game = 'gems' AND created >= {:t}").bind({ u: uid, t: dayIso() }).one(m)
  return { plays: m.n, won: m.won }
}
// قبل اللفة: الحدود من اللوحة
function check(app, uid, bet, c) {
  if (!(bet >= c.minBet && bet <= c.maxBet)) lib().fail(`الرهان من ${c.minBet} لـ ${c.maxBet}`)
  const t = today(app, uid)
  if (t.plays >= c.dayPlays) lib().fail("خلّصت لفات لاكي جيمز النهارده 😅 تعالى بكرة")
  if (c.dayWin > 0 && t.won >= c.dayWin) lib().fail("وصلت لأقصى مكسب في لاكي جيمز النهارده 🎉 تعالى بكرة")
  return t
}

// 🎁 المكافآت المجانية النهارده: k = spin / daily / task
function freeToday(app, uid) {
  const rows = arrayOf(new DynamicModel({ k: "", n: 0, won: 0 }))
  app.db().newQuery("SELECT COALESCE(json_extract(detail,'$.k'),'') AS k, COUNT(*) AS n, COALESCE(SUM(win),0) AS won FROM miniplays WHERE uid = {:u} AND game = 'gemsfree' AND created >= {:t} GROUP BY k").bind({ u: uid, t: dayIso() }).all(rows)
  const out = { spin: 0, daily: 0, task: 0 }
  rows.forEach((r) => { if (out[r.k] != null) out[r.k] = r.n })
  return out
}
function freeInfo(app, uid, c) {
  if (!c.freeOn) return { on: false }
  const f = uid ? freeToday(app, uid) : { spin: 0, daily: 0, task: 0 }
  const plays = uid ? today(app, uid).plays : 0
  return {
    on: true, spinsLeft: Math.max(0, c.freeSpins - f.spin), freeSpins: c.freeSpins, freeBet: c.freeBet,
    daily: c.daily, dailyDone: f.daily > 0,
    taskPlays: c.taskPlays, taskReward: c.taskReward, taskNow: Math.min(plays, c.taskPlays), taskDone: f.task > 0,
  }
}
// استلام هدية الدخول أو جايزة المهمة (جوه transaction: الكتابة بالدور فمفيش استلام مرتين)
function claim(app, me, kind) {
  if (kind !== "daily" && kind !== "task") lib().fail("مكافأة مش موجودة")
  let out
  app.runInTransaction((tx) => {
    const c = cur(tx)
    if (!c.freeOn) lib().fail("المكافآت مش متاحة دلوقتي")
    const f = freeToday(tx, me.id)
    const amount = kind === "daily" ? c.daily : c.taskReward
    if (!(amount > 0)) lib().fail("المكافأة دي مش متاحة دلوقتي")
    if (f[kind] > 0) lib().fail("استلمتها النهارده خلاص ✓ تعالى بكرة")
    if (kind === "task" && today(tx, me.id).plays < c.taskPlays) lib().fail(`العب ${c.taskPlays} لفات الأول`)
    require(`${__hooks}/lucklib.js`).winGame(tx, me.id, amount, "مكسب لاكي جيمز")
    require(`${__hooks}/minilib.js`).log(tx, me.id, me.getString("name"), "", "gemsfree", 0, amount, { k: kind, cfg: c.rev })
    const w = require(`${__hooks}/gamelib.js`).wallet(tx, me.id)
    out = { amount, coins: w.getInt("coins"), lucky: w.getInt("lucky") }
  })
  return out
}
// اللفة المجانية: جوه نفس الـ transaction بتاعة اللفة (بيرجّع false لو مفيش لفات مجانية فاضلة)
function freeSpinAllowed(tx, uid, c) {
  return !!c.freeOn && c.freeSpins > 0 && freeToday(tx, uid).spin < c.freeSpins
}
// للاعبين: الاحتمالات والمضاعفات والحدود (من غير أي حاجة إدارية)
function info(app, uid) {
  const c = cur(app)
  const t = uid ? today(app, uid) : { plays: 0, won: 0 }
  const out = { free: freeInfo(app, uid, c), rev: c.rev, minBet: c.minBet, maxBet: c.maxBet, chips: c.chips, dayPlays: c.dayPlays, left: Math.max(0, c.dayPlays - t.plays), dayWin: c.dayWin, pay3: c.pay3, pay4: c.pay4, pay5: c.pay5, maxX: c.maxX, lines: LINES, showOdds: c.showOdds }
  if (c.showOdds) {
    const pay = require(`${__hooks}/luckeconomylib.js`).read(app).data.games.gems.pay || 100
    out.weights = c.weights
    out.rtp = Math.round(rtp(c) * pay) / 100
  }
  return out
}

// 📊 الإحصائيات من سجل اللعب الموجود (miniplays)
const PERIODS = { day: 1, week: 7, month: 30, quarter: 90 }
function since(period) { return new Date(Date.now() - (PERIODS[period] || 1) * 86400000).toISOString().replace("T", " ") }
function stats(app, period) {
  const s = since(period)
  const m = new DynamicModel({ n: 0, u: 0, bet: 0, won: 0, wins: 0 })
  app.db().newQuery("SELECT COUNT(*) AS n, COUNT(DISTINCT uid) AS u, COALESCE(SUM(bet),0) AS bet, COALESCE(SUM(win),0) AS won, COALESCE(SUM(CASE WHEN win > 0 THEN 1 ELSE 0 END),0) AS wins FROM miniplays WHERE game = 'gems' AND created >= {:s}").bind({ s }).one(m)
  // اليوم بيوم
  const days = arrayOf(new DynamicModel({ d: "", n: 0, u: 0, bet: 0, won: 0 }))
  app.db().newQuery("SELECT substr(created,1,10) AS d, COUNT(*) AS n, COUNT(DISTINCT uid) AS u, COALESCE(SUM(bet),0) AS bet, COALESCE(SUM(win),0) AS won FROM miniplays WHERE game = 'gems' AND created >= {:s} GROUP BY d ORDER BY d").bind({ s }).all(days)
  // توزيع الجواهر: كل الخانات اللي ظهرت + الخطوط الكسبانة (آخر ٢٠٬٠٠٠ لفة في الفترة)
  const rows = arrayOf(new DynamicModel({ detail: "" }))
  app.db().newQuery("SELECT detail FROM miniplays WHERE game = 'gems' AND created >= {:s} ORDER BY created DESC LIMIT 20000").bind({ s }).all(rows)
  const seen = new Array(N).fill(0), hits = new Array(N).fill(0), byRev = {}
  let cells = 0
  rows.forEach((r) => {
    let d = r.detail
    if (typeof d === "string") { try { d = JSON.parse(d) } catch (_) { d = null } }
    if (!d || !d.r || !Array.isArray(d.r.g)) return
    d.r.g.forEach((col) => col.forEach((s) => { if (s >= 0 && s < N) { seen[s]++; cells++ } }))
    ;(d.r.lines || []).forEach((l) => { if (l.s >= 0 && l.s < N) hits[l.s]++ })
    const k = d.cfg == null ? "old" : String(d.cfg)
    byRev[k] = (byRev[k] || 0) + 1
  })
  const c = cur(app)
  const pay = require(`${__hooks}/luckeconomylib.js`).read(app).data.games.gems.pay || 100
  const fr = arrayOf(new DynamicModel({ k: "", n: 0, u: 0, won: 0 }))
  app.db().newQuery("SELECT COALESCE(json_extract(detail,'$.k'),'') AS k, COUNT(*) AS n, COUNT(DISTINCT uid) AS u, COALESCE(SUM(win),0) AS won FROM miniplays WHERE game = 'gemsfree' AND created >= {:s} GROUP BY k").bind({ s }).all(fr)
  const free = { spin: { n: 0, u: 0, won: 0 }, daily: { n: 0, u: 0, won: 0 }, task: { n: 0, u: 0, won: 0 } }
  fr.forEach((x) => { if (free[x.k]) free[x.k] = { n: x.n, u: x.u, won: x.won } })
  return {
    free,
    period, players: m.u, rounds: m.n, bet: m.bet, won: m.won, wins: m.wins, losses: m.n - m.wins,
    rtpActual: m.bet ? Math.round(m.won / m.bet * 1000) / 10 : 0,
    rtpExpected: Math.round(rtp(c) * pay) / 100,
    // الجولات ذرّية (الخصم والمكسب والتسجيل في خطوة واحدة): يا تكمل يا تترجع كلها، فمفيش «معلّقة»
    completed: m.n, pending: 0, failed: failedCount(app, period),
    days: days.map((x) => ({ d: x.d, rounds: x.n, players: x.u, bet: x.bet, won: x.won })),
    gems: NAMES.map((name, i) => ({ name, seen: seen[i], seenPct: cells ? Math.round(seen[i] / cells * 1000) / 10 : 0, expectedPct: c.weights[i], lineWins: hits[i] })),
    sample: rows.length, byRev,
  }
}
// اللفات المرفوضة (رصيد مش كفاية، حد يومي، إلخ): بتتعد في الذاكرة من آخر تشغيل للسيرفر
function failKey(period) { return "gems-fail:" + period }
function noteFail(app) {
  const now = Date.now()
  const list = (app.store().get("gems-fails") || []).filter((t) => now - t < 90 * 86400000)
  list.push(now)
  app.store().set("gems-fails", list.slice(-50000))
}
function failedCount(app, period) {
  const from = Date.now() - (PERIODS[period] || 1) * 86400000
  return (app.store().get("gems-fails") || []).filter((t) => t >= from).length
}
// سجل عضو معين
function userLog(app, uid, limit) {
  const rows = app.findRecordsByFilter("miniplays", "game = 'gems' && uid = {:u}", "-created", Math.min(limit || 200, 5000), 0, { u: uid })
  return rows.map((r) => {
    const d = lib().readJSON(r, "detail") || {}
    return { id: r.id, at: r.getString("created"), bet: r.getInt("bet"), win: r.getInt("win"), x: d.x || 0, cfg: d.cfg == null ? null : d.cfg, lines: (d.r && d.r.lines || []).length }
  })
}
// تقرير CSV (يوم بيوم في الفترة، أو لفات عضو)
function csv(rows, cols) {
  const esc = (v) => { const s = String(v == null ? "" : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
  return "\ufeff" + [cols.map((c) => c[1]).join(",")].concat(rows.map((r) => cols.map((c) => esc(r[c[0]])).join(","))).join("\n")
}
function changes(app) {
  return app.findRecordsByFilter("audit", "kind = 'gems'", "-created,-id", 50, 0).map((r) => {
    const d = lib().readJSON(r, "detail") || {}
    return { id: r.id, by: r.getString("actorName"), at: r.getString("created"), action: r.getString("action"), rev: r.getString("target"), changed: d.changed || [], previous: d.previous || null, current: d.current || null }
  })
}

module.exports = { CONFIG, N, NAMES, HARD, DEF, cur, atRev, hist, rtp, hitRate, validate, role, need, save, spin, check, today, info, claim, freeSpinAllowed, freeToday, stats, noteFail, userLog, csv, changes, PERIODS }
