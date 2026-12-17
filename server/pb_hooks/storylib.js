// 📸 الحالات: ثوابت ومساعدات
const DAY = 24 * 3600 * 1000
const PER_DAY = 10
const BGS = ["gold", "nile", "night", "rose", "papyrus", "emerald"]
const iso = (ms) => new Date(ms).toISOString().replace("T", " ")

function get(app, id) {
  let s = null
  try { s = app.findRecordById("stories", String(id || "")) } catch (_) {}
  if (!s || s.getBool("hidden") || Date.parse(s.getString("created").replace(" ", "T")) < Date.now() - DAY) throw new NotFoundError("الحالة دي خلصت")
  return s
}

function out(s, seen, mine) {
  const o = { id: s.id, collectionId: s.collection().id, text: s.getString("text"), bg: s.getString("bg"), image: s.getString("image"),
    w: s.getInt("w"), h: s.getInt("h"), created: s.getString("created"), seen: mine ? true : !!seen, liked: seen === 2 }
  if (mine) { o.views = s.getInt("views"); o.likes = s.getInt("likes") }
  return o
}

function remove(app, s) {
  app.runInTransaction((tx) => {
    for (const v of tx.findRecordsByFilter("storyviews", "story = {:s}", "", 5000, 0, { s: s.id })) tx.delete(v)
    tx.delete(tx.findRecordById("stories", s.id))
  })
}

function cleanup(app) {
  const old = app.findRecordsByFilter("stories", "created < {:t}", "created", 500, 0, { t: iso(Date.now() - DAY) })
  for (const s of old) { try { remove(app, s) } catch (err) { console.log("story remove failed: " + err) } }
  return old.length
}

module.exports = { DAY, PER_DAY, BGS, iso, get, out, remove, cleanup }
