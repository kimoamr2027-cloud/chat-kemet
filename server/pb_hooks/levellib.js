// ⭐ مستوى العضو
// النقط (القيم الأصلية، والإدارة تقدر تغيّرها من لوحة الأدمن ← ⭐ المستويات، في config/levelcfg):
// دقيقة في الغرفة الصوتية = ١، رسالة في غرفة دردشة = ١ (الاتنين بحد أقصى ٣٠٠ في اليوم)
// الهدايا: كل ١٠ كوينز بتبعتها = ١، وكل ٢٠ كوين بتجيلك = ١ (من غير حد)
// منحنى المستويات نفسه ثابت (علشان مستوى أي عضو مايتغيرش فجأة)
const DAY_CAP = 300
const CONFIG = "levelcfg"
const DEF = () => ({ rev: 0, on: true, voice: 1, chat: 1, dayCap: DAY_CAP, giftSent: 10, giftGot: 20 })
// حدود ثابتة (اللوحة بتتحرك جواها بس)
const HARD = { voice: [0, 10], chat: [0, 10], dayCap: [0, 5000], giftSent: [1, 1000], giftGot: [1, 1000] }
const HISTORY = 30
const dayNum = () => require(`${__hooks}/cairo.js`).dayNum(Date.now()) // توقيت مصر بالصيفي
const levelOf = (xp) => Math.min(99, Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1)
const xpFor = (lv) => 100 * (lv - 1) * (lv - 1)

function raw(app) {
  try { return require(`${__hooks}/lib.js`).readJSON(app.findRecordById("config", CONFIG), "data") || null } catch (_) { return null }
}
function cfg(app) {
  const d = raw(app)
  return d && d.cfg ? Object.assign(DEF(), d.cfg) : DEF()
}
// نقط حسب نوع النشاط: voice / chat (بالحد اليومي)، sent / got (الهدايا، بالكوينز)
function grant(app, uid, kind, coins) {
  const c = cfg(app)
  if (!c.on) return 0
  if (kind === "voice") return add(app, uid, c.voice, true, c.dayCap)
  if (kind === "chat") return add(app, uid, c.chat, true, c.dayCap)
  if (kind === "sent") return add(app, uid, coins / c.giftSent, false)
  if (kind === "got") return add(app, uid, coins / c.giftGot, false)
  return 0
}

function add(app, uid, n, capped, cap) {
  if (cap == null) cap = DAY_CAP
  n = Math.floor(n)
  if (!uid || !(n > 0)) return 0
  let r = null
  try { r = app.findRecordById("levels", uid) } catch (_) {
    r = new Record(app.findCollectionByNameOrId("levels"))
    r.set("id", uid)
  }
  if (capped) {
    const d = dayNum()
    if (r.getInt("day") !== d) { r.set("day", d); r.set("dxp", 0) }
    n = Math.min(n, cap - r.getInt("dxp"))
    if (n <= 0) return 0
    r.set("dxp", r.getInt("dxp") + n)
  }
  r.set("xp", r.getInt("xp") + n)
  try { app.save(r) } catch (err) { console.log("level save: " + err); return 0 }
  // 👨‍👩‍👧 نفس النقط بتتحسب لعائلة العضو (لو في عائلة)
  try { require(`${__hooks}/familylib.js`).addPts(app, uid, n) } catch (_) {}
  return n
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
    if (input.on != null) { if (typeof input.on !== "boolean") lib.fail("التشغيل: أيوه أو لأ"); v.on = input.on }
    const NAMES = { voice: "نقط دقيقة الصوت", chat: "نقط رسالة الدردشة", dayCap: "الحد اليومي", giftSent: "كوينز الهدية المبعوتة لكل نقطة", giftGot: "كوينز الهدية المستلمة لكل نقطة" }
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
    a.set("actor", actor.id); a.set("actorName", actor.getString("name").slice(0, 40)); a.set("kind", "levels")
    a.set("action", restoreRev != null ? "استرجاع إعدادات المستويات (نسخة " + restoreRev + ")" : "تعديل إعدادات المستويات")
    a.set("target", String(next.rev))
    a.set("detail", { previous: c, current: next, changed: Object.keys(next).filter((k) => k !== "rev" && JSON.stringify(next[k]) !== JSON.stringify(c[k])) })
    tx.save(a)
  })
  return next
}
// 📊 توزيع الأعضاء على المستويات + الأعلى نقط + نشاط النهارده
function stats(app) {
  const rows = arrayOf(new DynamicModel({ b: 0, n: 0 }))
  // مجموعات: ١، ٢–٤، ٥–٩، ١٠–١٩، ٢٠–٢٩، ٣٠–٤٩، ٥٠+ (حدود النقط من المنحنى)
  app.db().newQuery("SELECT CASE WHEN xp < 100 THEN 0 WHEN xp < 1600 THEN 1 WHEN xp < 6400 THEN 2 WHEN xp < 32400 THEN 3 WHEN xp < 84100 THEN 4 WHEN xp < 230400 THEN 5 ELSE 6 END AS b, COUNT(*) AS n FROM levels GROUP BY b").all(rows)
  const LABELS = ["Lv 1", "Lv 2–4", "Lv 5–9", "Lv 10–19", "Lv 20–29", "Lv 30–49", "Lv 50+"]
  const dist = LABELS.map((label, i) => ({ label, n: (rows.find((r) => r.b === i) || { n: 0 }).n }))
  const top = arrayOf(new DynamicModel({ id: "", xp: 0, name: "" }))
  app.db().newQuery("SELECT l.id AS id, l.xp AS xp, COALESCE(u.name,'') AS name FROM levels l LEFT JOIN users u ON u.id = l.id ORDER BY l.xp DESC LIMIT 20").all(top)
  const t = new DynamicModel({ n: 0, capped: 0, sum: 0 })
  const c = cfg(app)
  app.db().newQuery("SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN dxp >= {:cap} THEN 1 ELSE 0 END),0) AS capped, COALESCE(SUM(dxp),0) AS sum FROM levels WHERE day = {:d}").bind({ d: dayNum(), cap: c.dayCap }).one(t)
  return { dist, top: top.map((x) => ({ id: x.id, name: x.name, xp: x.xp, lv: levelOf(x.xp) })), today: { active: t.n, capped: t.capped, xp: t.sum } }
}
function history(app) {
  const d = raw(app)
  return (d && d.history || []).map((h) => ({ rev: h.cfg.rev, at: h.at, by: h.by, cfg: h.cfg }))
}
function changes(app) {
  return app.findRecordsByFilter("audit", "kind = 'levels'", "-created,-id", 50, 0).map((r) => {
    const d = require(`${__hooks}/lib.js`).readJSON(r, "detail") || {}
    return { id: r.id, by: r.getString("actorName"), at: r.getString("created"), action: r.getString("action"), rev: r.getString("target"), changed: d.changed || [], previous: d.previous || null, current: d.current || null }
  })
}

module.exports = { DAY_CAP, HARD, DEF, levelOf, xpFor, add, grant, cfg, save, stats, history, changes }
