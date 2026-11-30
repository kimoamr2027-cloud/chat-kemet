// 👥 المتابعة: الإشعارات للي متابعين (عضو أو حفلة)
const MAX_NOTIFY = 3000

// بلّغ المتابعين (من غير تكرار: نفس الحاجة مرة كل ساعتين بالكتير)
function notify(app, targets, actor, actorName, type, text, link, pushTitle) {
  const key = "fnot:" + type + ":" + targets.join(",")
  const last = $app.store().get(key) || 0
  if (Date.now() - last < 2 * 3600000) return 0
  $app.store().set(key, Date.now())
  const rows = arrayOf(new DynamicModel({ a: "" }))
  const ph = targets.map((_, i) => "{:t" + i + "}").join(",")
  const params = {}
  targets.forEach((t, i) => { params["t" + i] = t })
  app.db().newQuery("SELECT DISTINCT a FROM follows WHERE b IN (" + ph + ") LIMIT " + MAX_NOTIFY).bind(params).all(rows)
  const col = app.findCollectionByNameOrId("notifications")
  let n = 0
  const push = require(`${__hooks}/pushlib.js`)
  for (const r of rows) {
    if (r.a === actor) continue
    try {
      const x = new Record(col)
      x.set("owner", r.a); x.set("type", type); x.set("from", actor); x.set("fromName", actorName)
      x.set("text", text); x.set("roomId", link); x.set("roomName", ""); x.set("msgId", link); x.set("emoji", "")
      app.save(x)
      n++
    } catch (_) {}
    try { push.send(app, r.a, { title: pushTitle, body: text, url: "#" + link, tag: type + link }) } catch (_) {}
  }
  return n
}

module.exports = { notify }
