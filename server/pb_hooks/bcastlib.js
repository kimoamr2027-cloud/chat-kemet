// 📣 إشعار من اللوحة لكل الأعضاء (أو للنشطين / للـ VIP)
// نفس فكرة castlib: طابور في config/bcast وكرون كل دقيقة بيبعت دفعة (٣٠٠ جهاز + ١٠٠٠ إشعار جوه التطبيق)
const PUSH_BATCH = 300
const NOTIF_BATCH = 1000
const DAY = 86400000
const AUDS = { all: "كل الأعضاء (اللي دخلوا آخر ٦٠ يوم)", active: "النشطين (آخر ٧ أيام)", vip: "أعضاء VIP بس" }
const iso = (ms) => new Date(ms).toISOString().replace("T", " ")
function readCfg(app, id) {
  try { return require(`${__hooks}/lib.js`).readJSON(app.findRecordById("config", id), "data") || null } catch (_) { return null }
}
function writeCfg(app, id, data) {
  let rec = null
  try { rec = app.findRecordById("config", id) } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", id) }
  rec.set("data", data)
  app.save(rec)
}
// اللينك: جوه الموقع بس (#/... أو /...) — مفيش لينكات برّه
function cleanUrl(u) {
  let s = String(u || "").trim()
  if (!s) return "/"
  if (s.indexOf("#/") === 0) s = s.slice(1)
  if (s[0] !== "/" || s.indexOf("//") === 0 || /[\s<>"']/.test(s)) return null
  return s.slice(0, 64)
}
// شرط الجمهور على جدول users (alias u)
function audSql(aud) {
  const now = Date.now()
  if (aud === "active") return { w: "u.guest = 0 AND u.updated >= {:a}", b: { a: iso(now - 7 * DAY) } }
  if (aud === "vip") return { w: "u.guest = 0 AND u.id IN (SELECT id FROM vips WHERE until > {:n})", b: { n: now } }
  return { w: "u.guest = 0 AND u.updated >= {:a}", b: { a: iso(now - 60 * DAY) } }
}
function count(app, aud) {
  const q = audSql(aud)
  const one = new DynamicModel({ n: 0 })
  app.db().newQuery("SELECT COUNT(*) AS n FROM users u WHERE " + q.w).bind(q.b).one(one)
  const dev = new DynamicModel({ n: 0 })
  app.db().newQuery("SELECT COUNT(*) AS n FROM pushsubs p JOIN users u ON u.id = p.owner WHERE " + q.w).bind(q.b).one(dev)
  return { members: one.n, devices: dev.n }
}
function queue(app, from, b) {
  const title = String(b.title || "").replace(/\s+/g, " ").trim().slice(0, 30)
  const body = String(b.body || "").replace(/\s+/g, " ").trim().slice(0, 120)
  const url = cleanUrl(b.url)
  const aud = AUDS[b.aud] ? b.aud : "all"
  if (title.length < 2) throw new Error("اكتب عنوان (حرفين على الأقل)")
  if (body.length < 2) throw new Error("اكتب نص الإشعار")
  if (url === null) throw new Error("اللينك لازم يكون جوه الموقع ويبدأ بـ /")
  const cur = readCfg(app, "bcast")
  if (cur && !cur.done) throw new Error("فيه إشعار لسه بيتبعت، استنى يخلص")
  if (cur && cur.at && Date.now() - cur.at < 10 * 60000) throw new Error("استنى ١٠ دقايق بين كل إشعار والتاني")
  const id = $security.randomString(10)
  const lib = require(`${__hooks}/lib.js`)
  const q = { id, from, fromName: lib.ADMIN_NAME || "الأدمن", title, body, url, aud, total: count(app, aud), push: "", notif: "", sent: 0, made: 0, done: false, at: Date.now() }
  writeCfg(app, "bcast", q)
  const log = readCfg(app, "bcastlog") || []
  log.unshift({ id, title, body, url, aud, at: q.at, from })
  writeCfg(app, "bcastlog", log.slice(0, 20))
  return q
}
function ids(app, sql, bind) {
  const rows = arrayOf(new DynamicModel({ id: "" }))
  app.db().newQuery(sql).bind(bind).all(rows)
  return rows.map((r) => r.id)
}
function step(app) {
  const q = readCfg(app, "bcast")
  if (!q || q.done) return null
  const a = audSql(q.aud)
  let made = 0, sent = 0
  if (q.notif !== "end") {
    const list = ids(app, "SELECT u.id AS id FROM users u WHERE " + a.w + " AND u.id > {:c} AND u.id != {:f} ORDER BY u.id LIMIT " + NOTIF_BATCH, Object.assign({ c: q.notif || "", f: q.from }, a.b))
    const col = app.findCollectionByNameOrId("notifications")
    app.runInTransaction((tx) => {
      for (const uid of list) {
        try {
          const n = new Record(col)
          n.set("id", ("bc" + q.id + uid).replace(/[^A-Za-z0-9]/g, "").slice(0, 60))
          n.set("owner", uid); n.set("type", "bcast"); n.set("from", q.from); n.set("fromName", q.fromName)
          n.set("text", q.body); n.set("roomId", ""); n.set("roomName", q.title); n.set("msgId", q.url); n.set("emoji", "📣")
          n.set("read", false); n.set("at", new DateTime())
          tx.save(n); made++
        } catch (_) {}
      }
    })
    q.notif = list.length < NOTIF_BATCH ? "end" : list[list.length - 1]
  }
  if (q.push !== "end") {
    const list = ids(app, "SELECT p.id AS id FROM pushsubs p JOIN users u ON u.id = p.owner WHERE " + a.w + " AND p.id > {:c} AND p.owner != {:f} ORDER BY p.id LIMIT " + PUSH_BATCH, Object.assign({ c: q.push || "", f: q.from }, a.b))
    const subs = list.length ? app.findRecordsByIds("pushsubs", list) : []
    if (subs.length) {
      const r = require(`${__hooks}/pushlib.js`).sendSubs(app, subs, { title: "📣 " + q.title, body: q.body, url: "#" + q.url, tag: "bcast" + q.id })
      sent = r.sent || 0
    }
    q.push = list.length < PUSH_BATCH ? "end" : list[list.length - 1]
  }
  q.made += made; q.sent += sent
  q.done = q.push === "end" && q.notif === "end"
  writeCfg(app, "bcast", q)
  return q
}
// وقف البعت (اللي اتبعت اتبعت، الباقي مش هيتبعت)
function stop(app) {
  const q = readCfg(app, "bcast")
  if (!q || q.done) return q
  q.done = true; q.stopped = true
  writeCfg(app, "bcast", q)
  return q
}
// للأدمن الكامل والمالك بس
function guard(e) {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  const uid = e.auth && e.auth.id
  if (!uid || !(lib.isAdmin(e.app, uid) || O.isOwner(e.app, uid))) lib.forbid()
  return uid
}
module.exports = { guard, AUDS, cleanUrl, count, queue, step, stop, readCfg }
