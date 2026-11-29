// 📣 إشعار لكل الأعضاء (بوست الأدمن في الميدان)
// بيتحط في طابور (config/sqcast) وكرون كل دقيقة بيبعت دفعة: إشعارات الموبايل ٣٠٠ جهاز، وإشعارات التطبيق ١٠٠٠ عضو
const PUSH_BATCH = 300
const NOTIF_BATCH = 1000
const iso = (ms) => new Date(ms).toISOString().replace("T", " ")
function readQ(app) {
  try { return require(`${__hooks}/lib.js`).readJSON(app.findRecordById("config", "sqcast"), "data") || null } catch (_) { return null }
}
function writeQ(app, q) {
  let rec = null
  try { rec = app.findRecordById("config", "sqcast") } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", "sqcast") }
  rec.set("data", q)
  app.save(rec)
}
// بوست جديد من الأدمن: نبدأ طابور جديد (لو فيه واحد قديم لسه شغال بيتلغي — آخر بوست هو اللي يتبعت)
function queuePost(app, post, from) {
  const text = post.getString("text").replace(/\s+/g, " ").trim()
  const short = text ? (text.length > 90 ? text.slice(0, 90) + "…" : text) : (post.getString("image") ? "📷 صورة جديدة" : "")
  const lib = require(`${__hooks}/lib.js`)
  writeQ(app, { post: post.id, from, fromName: lib.ADMIN_NAME || post.getString("name") || "الأدمن", body: short, push: "", notif: "", done: false, at: Date.now() })
}
// دفعة واحدة (الكرون)
function step(app) {
  const q = readQ(app)
  if (!q || q.done) return null
  let sent = 0, made = 0
  // ١) إشعارات التطبيق لكل الأعضاء المسجّلين اللي دخلوا آخر ٦٠ يوم
  if (q.notif !== "end") {
    const rows = arrayOf(new DynamicModel({ id: "" }))
    app.db().newQuery("SELECT id FROM users WHERE guest = 0 AND id > {:c} AND id != {:f} AND updated >= {:a} ORDER BY id LIMIT " + NOTIF_BATCH)
      .bind({ c: q.notif || "", f: q.from, a: iso(Date.now() - 60 * 86400000) }).all(rows)
    const col = app.findCollectionByNameOrId("notifications")
    app.runInTransaction((tx) => {
      for (const r of rows) {
        try {
          const n = new Record(col)
          n.set("id", ("pn" + q.post + r.id).replace(/[^A-Za-z0-9]/g, "").slice(0, 60))
          n.set("owner", r.id); n.set("type", "pnew"); n.set("from", q.from); n.set("fromName", q.fromName)
          n.set("text", q.body); n.set("roomId", ""); n.set("roomName", ""); n.set("msgId", q.post); n.set("emoji", "")
          n.set("read", false); n.set("at", new DateTime())
          tx.save(n); made++
        } catch (_) {}
      }
    })
    q.notif = rows.length < NOTIF_BATCH ? "end" : rows[rows.length - 1].id
  }
  // ٢) إشعارات الموبايل لكل الأجهزة المشتركة
  if (q.push !== "end") {
    const subs = app.findRecordsByFilter("pushsubs", "id > {:c} && owner != {:f}", "id", PUSH_BATCH, 0, { c: q.push || "", f: q.from })
    const P = require(`${__hooks}/pushlib.js`)
    const r = P.sendSubs(app, subs, { title: "🏛 " + q.fromName + " نزّل بوست جديد", body: q.body || "شوف البوست الجديد في الميدان", url: "#/p/" + q.post, tag: "pnew" })
    sent = r.sent || 0
    q.push = subs.length < PUSH_BATCH ? "end" : subs[subs.length - 1].id
  }
  q.done = q.push === "end" && q.notif === "end"
  q.sent = (q.sent || 0) + sent; q.made = (q.made || 0) + made
  writeQ(app, q)
  return q
}
module.exports = { queuePost, step, readQ }
