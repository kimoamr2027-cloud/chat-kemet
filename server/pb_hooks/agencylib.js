const lib = require(`${__hooks}/lib.js`)

function find(app, collection, filter, params) {
  return app.findRecordsByFilter(collection, filter, "", 1, 0, params)[0] || null
}
function membership(app, uid) {
  return find(app, "agency_members", "member = {:uid}", { uid })
}
function record(app, collection, fields) {
  const r = new Record(app.findCollectionByNameOrId(collection))
  for (const key in fields) r.set(key, fields[key])
  app.save(r)
  return r
}
function month() { return new Date().toISOString().slice(0, 7) }
function score(app, id, currentMonth) {
  const agency = app.findRecordById("agencies", id)
  if (agency.getString("scoreMonth") !== currentMonth || !agency.getInt("points")) return 0
  return 1 + app.countRecords("agencies", $dbx.exp(
    "status = 'active' AND scoreMonth = {:month} AND (points > {:points} OR (points = {:points} AND id < {:id}))",
    { month: currentMonth, points: agency.getInt("points"), id }
  ))
}
function summary(app, r, rank) {
  return {
    id: r.id, name: r.getString("name"), description: r.getString("description"),
    logo: r.getString("logo"), status: r.getString("status"),
    points: r.getString("scoreMonth") === month() ? r.getInt("points") : 0,
    rank: rank === undefined ? score(app, r.id, month()) : rank,
  }
}
function editable(app, body) {
  const name = String(body.name || "").replace(/\s+/g, " ").trim()
  const description = String(body.description || "").trim()
  const logo = String(body.logo || "")
  if (!lib.str(name, 3, 36) || !lib.clean(app, name)) lib.fail("اكتب اسم وكالة صالح من ٣ لـ ٣٦ حرف")
  if (description.length > 240 || !lib.clean(app, description)) lib.fail("راجع وصف الوكالة")
  if (logo && (logo.length > 110000 || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(logo))) lib.fail("صورة الشعار غير صالحة")
  return { name, nameKey: name.toLowerCase(), description, logo }
}
function credit(app, uid) {
  const now = new Date()
  const day = now.toISOString().slice(0, 10)
  const minute = Math.floor(now.getTime() / 60000)
  app.runInTransaction((tx) => {
    const member = membership(tx, uid)
    if (!member) return
    const agency = tx.findRecordById("agencies", member.getString("agency"))
    if (agency.getString("status") !== "active") return
    const activity = find(tx, "agency_activity", "member = {:uid} && day = {:day}", { uid, day })
    if (activity && (activity.getInt("minutes") >= 60 || activity.getInt("lastMinute") >= minute)) return
    if (activity) {
      activity.set("minutes", activity.getInt("minutes") + 1)
      activity.set("lastMinute", minute)
      tx.save(activity)
    } else record(tx, "agency_activity", { member: uid, day, minutes: 1, lastMinute: minute })
    const current = day.slice(0, 7)
    agency.set("points", (agency.getString("scoreMonth") === current ? agency.getInt("points") : 0) + 1)
    agency.set("scoreMonth", current)
    tx.save(agency)
  })
}
module.exports = { find, membership, record, month, summary, editable, credit }
