// ⚔️ إعدادات التحدي (PK) من لوحة الأدمن، محفوظة في config/pkcfg (من غير جداول جديدة)
// القيم الأصلية هي نفس اللي كانت ثابتة في الكود، فلو محدش عدّل حاجة كل حاجة بتفضل زي ما هي
// جوايز أبطال الأسبوع (كوينز) مش هنا: بتتعرض بس، وتغييرها محتاج موافقة لأنه نظام مالي
const CONFIG = "pkcfg"
const MINS = [1, 2, 3, 5, 10, 15, 20, 30] // المدد اللي ينفع تتختار (بالدقيقة)
const DEF = () => ({
  rev: 0,
  roomOn: true, teamsOn: true, liveOn: true,
  roomMins: [3, 5, 10], teamMins: [5, 15, 30], liveMins: [3, 5, 10],
  doubleSec: 60, roseMax: 20, roseGap: 2, inviteSec: 30,
  seasonOn: true, winPts: 10, losePts: 5,
  cardOn: true, cardSec: 30,
})
const HARD = { doubleSec: [0, 300], roseMax: [0, 200], roseGap: [1, 30], inviteSec: [10, 120], winPts: [0, 100], losePts: [0, 100], cardSec: [10, 120] }
const FLAGS = ["roomOn", "teamsOn", "liveOn", "seasonOn", "cardOn"]
// 🏅 رتب الموسم (الموسم = شهر بتوقيت مصر). الجايزة لقب ورتبة بس، من غير كوينز
const TIERS = [[0, "برونز", "🥉"], [50, "فضة", "🥈"], [150, "دهب", "🥇"], [300, "بلاتين", "💠"], [500, "ماس", "💎"], [800, "ملك التحدي", "👑"]]
function tierOf(sp) { let t = 0; TIERS.forEach((x, i) => { if (sp >= x[0]) t = i }); return { i: t, name: TIERS[t][1], e: TIERS[t][2], next: TIERS[t + 1] ? TIERS[t + 1][0] : null } }
function seasonKey(ms) { return require(`${__hooks}/cairo.js`).local(ms).toISOString().slice(0, 7) }
const LISTS = ["roomMins", "teamMins", "liveMins"]
const NAMES = {
  roomOn: "تحدي اتنين في الغرفة", teamsOn: "تحدي الفرق", liveOn: "تحدي اللايف",
  roomMins: "مدد تحدي الغرفة", teamMins: "مدد تحدي الفرق", liveMins: "مدد تحدي اللايف",
  seasonOn: "مواسم ورتب التحدي", winPts: "نقط الموسم للفوز", losePts: "نقط الموسم اللي بتتخصم للخسارة",
  cardOn: "كارت الضعف (ببلاش)", cardSec: "مدة كارت الضعف (ثانية)",
  doubleSec: "وقت الضعف في الآخر (ثانية)", roseMax: "عدد الورد ببلاش لكل داعم", roseGap: "الوقت بين كل وردة (ثانية)", inviteSec: "مدة الدعوة (ثانية)",
}
const HISTORY = 30

function raw(app) {
  try { return require(`${__hooks}/lib.js`).readJSON(app.findRecordById("config", CONFIG), "data") || null } catch (_) { return null }
}
function cfg(app) {
  const d = raw(app)
  return d && d.cfg ? Object.assign(DEF(), d.cfg) : DEF()
}
// المدة المطلوبة لو مسموحة، وإلا ٥ دقايق لو مسموحة، وإلا أول مدة في القايمة
function pickMins(list, asked) {
  const n = parseInt(asked, 10)
  if (list.indexOf(n) >= 0) return n
  return list.indexOf(5) >= 0 ? 5 : list[0]
}
// اللي الأعضاء محتاجين يعرفوه (من غير السجل)
function pub(app) {
  const c = cfg(app)
  const out = {}
  for (const k in c) if (k !== "rev") out[k] = c[k]
  return out
}

// ✅ حفظ من اللوحة (أدمن كامل أو المالك) + سجل تدقيق + نسخ للاسترجاع
function save(app, actor, b, restoreRev) {
  const lib = require(`${__hooks}/lib.js`)
  let next
  app.runInTransaction((tx) => {
    const d = raw(tx) || {}
    const c = d.cfg ? Object.assign(DEF(), d.cfg) : DEF()
    if (b.rev !== c.rev) lib.fail("الإعدادات اتغيّرت من حد تاني. حمّلها تاني")
    let input = b
    if (restoreRev != null) {
      const h = (d.history || []).find((x) => x.cfg && x.cfg.rev === restoreRev)
      if (!h) lib.fail("النسخة دي مش موجودة")
      input = Object.assign({}, h.cfg)
    }
    const v = Object.assign({}, c)
    for (const k of FLAGS) {
      if (input[k] == null) continue
      if (typeof input[k] !== "boolean") lib.fail(NAMES[k] + ": أيوه أو لأ")
      v[k] = input[k]
    }
    for (const k of LISTS) {
      if (input[k] == null) continue
      const x = input[k]
      if (!Array.isArray(x) || !x.length) lib.fail(NAMES[k] + ": اختار مدة واحدة على الأقل")
      const clean = []
      for (const m of x) {
        if (MINS.indexOf(m) < 0) lib.fail(NAMES[k] + ": مدة مش متاحة")
        if (clean.indexOf(m) < 0) clean.push(m)
      }
      clean.sort((p, q) => p - q)
      v[k] = clean
    }
    for (const k in HARD) {
      if (input[k] == null) continue
      const x = input[k]
      if (!Number.isInteger(x) || x < HARD[k][0] || x > HARD[k][1]) lib.fail(`${NAMES[k]}: من ${HARD[k][0]} لـ ${HARD[k][1]}`)
      v[k] = x
    }
    const strip = (x) => { const y = Object.assign({}, x); delete y.rev; return JSON.stringify(y) }
    if (strip(v) === strip(c)) { next = c; return }
    next = Object.assign({}, v, { rev: c.rev + 1 })
    const history = [{ cfg: c, at: new Date().toISOString(), by: actor.getString("name").slice(0, 40) }].concat(d.history || []).slice(0, HISTORY)
    let rec = null
    try { rec = tx.findRecordById("config", CONFIG) } catch (_) {}
    if (!rec) { rec = new Record(tx.findCollectionByNameOrId("config")); rec.set("id", CONFIG) }
    rec.set("data", { cfg: next, history })
    tx.save(rec)
    const a = new Record(tx.findCollectionByNameOrId("audit"))
    a.set("actor", actor.id); a.set("actorName", actor.getString("name").slice(0, 40)); a.set("kind", "pk")
    a.set("action", restoreRev != null ? "استرجاع إعدادات التحدي (نسخة " + restoreRev + ")" : "تعديل إعدادات التحدي")
    a.set("target", String(next.rev))
    a.set("detail", { previous: c, current: next, changed: Object.keys(next).filter((k) => k !== "rev" && JSON.stringify(next[k]) !== JSON.stringify(c[k])) })
    tx.save(a)
  })
  return next
}

// 📊 تحديات النهارده والأسبوع
function stats(app) {
  const iso = (ms) => new Date(ms).toISOString().replace("T", " ")
  const day = require(`${__hooks}/cairo.js`).todayStart()
  const week = Date.now() - 7 * 86400000
  const count = (since, extra) => {
    const t = new DynamicModel({ n: 0 })
    app.db().newQuery("SELECT COUNT(*) AS n FROM pks WHERE status = 'done' AND created >= {:s}" + (extra || "")).bind({ s: iso(since) }).one(t)
    return t.n
  }
  const live = new DynamicModel({ n: 0 })
  app.db().newQuery("SELECT COUNT(*) AS n FROM pks WHERE status = 'live'").one(live)
  return {
    now: live.n,
    today: count(day), week: count(week),
    weekRoom: count(week, " AND room != 'live' AND a != 'teamA'"), weekTeams: count(week, " AND a = 'teamA'"), weekLive: count(week, " AND room = 'live'"),
  }
}
// ترتيب الموسم + رتبة عضو
function season(app, uid) {
  const key = seasonKey()
  const top = app.findRecordsByFilter("pkstats", "season = {:s} && sp > 0", "-sp,-wins", 50, 0, { s: key })
    .map((r) => ({ uid: r.id, name: r.getString("name"), sp: r.getInt("sp"), tier: tierOf(r.getInt("sp")) }))
  return { season: key, tiers: TIERS.map((t) => ({ min: t[0], name: t[1], e: t[2] })), top, me: uid ? rank(app, uid) : null }
}
function rank(app, uid) {
  let sp = 0
  try { const r = app.findRecordById("pkstats", uid); if (r.getString("season") === seasonKey()) sp = r.getInt("sp") } catch (_) {}
  return { uid, sp, tier: tierOf(sp) }
}
function history(app) {
  const d = raw(app)
  return (d && d.history || []).map((h) => ({ rev: h.cfg.rev, at: h.at, by: h.by, cfg: h.cfg }))
}
function changes(app) {
  return app.findRecordsByFilter("audit", "kind = 'pk'", "-created,-id", 50, 0).map((r) => {
    const d = require(`${__hooks}/lib.js`).readJSON(r, "detail") || {}
    return { id: r.id, by: r.getString("actorName"), at: r.getString("created"), action: r.getString("action"), rev: r.getString("target"), changed: d.changed || [], previous: d.previous || null, current: d.current || null }
  })
}

module.exports = { season, rank, CONFIG, MINS, DEF, HARD, NAMES, TIERS, tierOf, seasonKey, cfg, pub, pickMins, save, stats, history, changes }
