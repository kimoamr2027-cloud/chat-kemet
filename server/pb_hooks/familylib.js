// 👨‍👩‍👧 العائلات (المرحلة الأولى): من غير أي كوينز
// - فتح العائلة ببلاش لأي عضو مسجّل وصل للمستوى المطلوب (من اللوحة)
// - العضو في عائلة واحدة بس (family_members.id = id العضو)، وبعد الخروج يستنى يوم
// - نقط العائلة = نقط المستوى اللي أعضاؤها بيكسبوها من نشاطهم (مايك، رسايل، هدايا اتبعتت فعلاً). مفيش شحن ولا أرصدة
// - ترتيب أسبوعي (توقيت مصر)، والعائلة الأولى في الأسبوع اللي فات بتاخد شارة «عائلة الأسبوع» (شكلية)
const CONFIG = "familycfg"
const WEEK = "familyweek"
const DEF = () => ({ rev: 0, on: true, minLv: 10, maxMembers: 30, perLevel: 2, cap: 100 })
const HARD = { minLv: [1, 99], maxMembers: [5, 200], perLevel: [0, 20], cap: [5, 500] }
const NAMES = { on: "العائلات شغالة", minLv: "المستوى المطلوب لفتح عائلة", maxMembers: "أقصى عدد أعضاء في البداية", perLevel: "زيادة الأعضاء مع كل مستوى", cap: "أقصى عدد أعضاء خالص" }
const VICES = 3
const COOLDOWN = 24 * 3600000
const lvOf = (pts) => Math.min(50, Math.floor(Math.sqrt(Math.max(0, pts) / 500)) + 1)
const ptsFor = (lv) => 500 * (lv - 1) * (lv - 1)

function lib() { return require(`${__hooks}/lib.js`) }
function raw(app, id) { try { return lib().readJSON(app.findRecordById("config", id), "data") } catch (_) { return null } }
function cfg(app) { const d = raw(app, CONFIG); return d && d.cfg ? Object.assign(DEF(), d.cfg) : DEF() }
function maxOf(c, lv) { return Math.min(c.cap, c.maxMembers + (lv - 1) * c.perLevel) }
function weekKey(ms) { const d = new Date(require(`${__hooks}/cairo.js`).weekStart(ms || Date.now()) + 3 * 3600000); return d.toISOString().slice(0, 10) }

function membership(app, uid) { try { return app.findRecordById("family_members", uid) } catch (_) { return null } }
function familyOf(app, uid) {
  const m = membership(app, uid)
  if (!m || !m.getString("family") || m.getString("role") === "pending") return null
  try { return { fam: app.findRecordById("families", m.getString("family")), role: m.getString("role"), m } } catch (_) { return null }
}

function view(app, f, c) {
  c = c || cfg(app)
  const lv = lvOf(f.getInt("pts"))
  const wk = weekKey()
  return {
    id: f.id, num: f.getInt("num"), name: f.getString("name"), emoji: f.getString("emoji"), bio: f.getString("bio"), owner: f.getString("owner"),
    members: f.getInt("members"), max: maxOf(c, lv), pts: f.getInt("pts"), lv, next: ptsFor(lv + 1), from: ptsFor(lv),
    week: f.getString("weekKey") === wk ? f.getInt("weekPts") : 0, top: weekWinner(app) === f.id, created: f.getString("created"),
  }
}

// ➕ نقط للعائلة من نشاط عضو (بيتنادي من levellib بعد ما العضو ياخد نقط مستوى)
function addPts(app, uid, n) {
  if (!(n > 0)) return
  const m = membership(app, uid)
  if (!m || !m.getString("family") || m.getString("role") === "pending") return
  let f
  try { f = app.findRecordById("families", m.getString("family")) } catch (_) { return }
  const wk = weekKey()
  if (f.getString("weekKey") !== wk) {
    f.set("prevKey", f.getString("weekKey")); f.set("prevPts", f.getInt("weekPts"))
    f.set("weekKey", wk); f.set("weekPts", 0)
  }
  f.set("weekPts", f.getInt("weekPts") + n)
  f.set("pts", f.getInt("pts") + n)
  try { app.save(f) } catch (err) { console.log("family pts: " + err) }
}

// 🏆 عائلة الأسبوع اللي فات (بتتحسب مرة وتتخزن)
function weekWinner(app) {
  const last = weekKey(Date.now() - 7 * 86400000)
  const cached = app.store().get("familyWeek")
  if (cached && cached.week === last) return cached.id
  let d = raw(app, WEEK)
  if (!d || d.week !== last) {
    let best = null, bestPts = 0
    for (const f of app.findRecordsByFilter("families", "weekKey = {:l} || prevKey = {:l}", "", 2000, 0, { l: last })) {
      const p = f.getString("weekKey") === last ? f.getInt("weekPts") : f.getInt("prevPts")
      if (p > bestPts) { bestPts = p; best = f.id }
    }
    d = { week: last, id: best || "", pts: bestPts }
    try {
      let rec = null
      try { rec = app.findRecordById("config", WEEK) } catch (_) {}
      if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", WEEK) }
      rec.set("data", d); app.save(rec)
    } catch (_) {}
  }
  app.store().set("familyWeek", { week: last, id: d.id })
  return d.id
}

function setMember(app, uid, family, role) {
  let m = membership(app, uid)
  if (!m) { m = new Record(app.findCollectionByNameOrId("family_members")); m.set("id", uid) }
  m.set("family", family); m.set("role", role)
  if (role !== "pending" && family) m.set("joinedAt", Date.now())
  app.save(m)
  return m
}
function leave(app, uid) {
  const m = membership(app, uid)
  if (!m) return
  m.set("family", ""); m.set("role", ""); m.set("leftAt", Date.now())
  app.save(m)
}
function recount(app, fid) {
  const f = app.findRecordById("families", fid)
  f.set("members", app.countRecords("family_members", $dbx.exp("family = {:f} AND role IN ('owner','vice','member')", { f: fid })))
  app.save(f)
  return f
}
function nextNum(app) {
  const rows = arrayOf(new DynamicModel({ n: 0 }))
  app.db().newQuery("SELECT COALESCE(MAX(num), 1000) AS n FROM families").all(rows)
  return (rows[0] ? rows[0].n : 1000) + 1
}
function push(app, to, title, body, url) { try { require(`${__hooks}/pushlib.js`).send(app, to, { title, body, url: "#" + url, tag: "family" }) } catch (_) {} }

// ⚙️ حفظ الإعدادات من اللوحة + سجل تدقيق
function save(app, actor, b) {
  let next
  app.runInTransaction((tx) => {
    const d = raw(tx, CONFIG) || {}
    const c = d.cfg ? Object.assign(DEF(), d.cfg) : DEF()
    if (b.rev !== c.rev) lib().fail("الإعدادات اتغيّرت من حد تاني. حمّلها تاني")
    const input = b.restore === true ? DEF() : b
    const v = Object.assign({}, c)
    if (input.on != null) { if (typeof input.on !== "boolean") lib().fail(NAMES.on + ": أيوه أو لأ"); v.on = input.on }
    for (const k in HARD) {
      if (input[k] == null) continue
      const x = input[k]
      if (!Number.isInteger(x) || x < HARD[k][0] || x > HARD[k][1]) lib().fail(`${NAMES[k]}: من ${HARD[k][0]} لـ ${HARD[k][1]}`)
      v[k] = x
    }
    if (v.cap < v.maxMembers) lib().fail("أقصى عدد خالص لازم يبقى أكبر من عدد البداية")
    const strip = (x) => { const y = Object.assign({}, x); delete y.rev; return JSON.stringify(y) }
    if (strip(v) === strip(c)) { next = c; return }
    next = Object.assign({}, v, { rev: c.rev + 1 })
    let rec = null
    try { rec = tx.findRecordById("config", CONFIG) } catch (_) {}
    if (!rec) { rec = new Record(tx.findCollectionByNameOrId("config")); rec.set("id", CONFIG) }
    rec.set("data", { cfg: next }); tx.save(rec)
    const a = new Record(tx.findCollectionByNameOrId("audit"))
    a.set("actor", actor.id); a.set("actorName", actor.getString("name").slice(0, 40)); a.set("kind", "family")
    a.set("action", b.restore === true ? "رجوع إعدادات العائلات للأصلية" : "تعديل إعدادات العائلات")
    a.set("target", String(next.rev))
    a.set("detail", { previous: c, current: next, changed: Object.keys(next).filter((k) => k !== "rev" && JSON.stringify(next[k]) !== JSON.stringify(c[k])) })
    tx.save(a)
  })
  return next
}

// تنضيف بيانات العائلة (الاسم والشعار والنبذة)
function clean(lib, app, me, b, needAll) {
  const out = {}
  if (b.name != null || needAll) {
    const name = String(b.name || "").replace(/\s+/g, " ").trim()
    if (!lib.str(name, 2, 16)) lib.fail("اسم العائلة من ٢ لـ ١٦ حرف")
    lib.guard(app, me.id, "name", name, me.getString("name"))
    const flat = name.toLowerCase().replace(/[أإآ]/g, "ا").replace(/[\sـ._-]+/g, "")
    if (["ادمن", "admin", "مشرف", "الادارة", "شاتكيمت", "kemet"].some((w) => flat.indexOf(w) >= 0)) lib.fail("الاسم ده محجوز، اختار اسم تاني")
    out.name = name
  }
  if (b.emoji != null || needAll) {
    const emoji = String(b.emoji || "").trim()
    if (!emoji || emoji.length > 16 || /[\sA-Za-z0-9\u0600-\u06FF]/.test(emoji)) lib.fail("الشعار لازم يبقى إيموجي واحد")
    out.emoji = emoji
  }
  if (b.bio != null) {
    const bio = String(b.bio || "").replace(/\s+/g, " ").trim()
    if (bio.length > 120) lib.fail("النبذة ١٢٠ حرف بالكتير")
    if (bio) lib.guard(app, me.id, "bio", bio, me.getString("name"))
    out.bio = bio
  }
  return out
}

module.exports = { clean,  CONFIG, DEF, HARD, NAMES, VICES, COOLDOWN, lvOf, ptsFor, cfg, maxOf, weekKey, membership, familyOf, view, addPts, weekWinner, setMember, leave, recount, nextNum, push, save }
