// ⭐ المشاهير: اللي الأدمن اختارهم (config/stars) + أي حد فاتح لايف دلوقتي
// هدايا المشاهير بتتبعت للمشاهير بس، والمشهور بياخد ٤٠٪ من تمنها (الهدايا العادية ٢٠٪)
// هدايا المشاهير القديمة اتشالت (بقرار صاحب المشروع)
const GIFTS = {}
const NAMES = {}
const SHARE = 0.4

function list(app) {
  try {
    const d = JSON.parse(app.findRecordById("config", "stars").getString("data") || "{}") || {}
    return Array.isArray(d.list) ? d.list : []
  } catch (_) { return [] }
}
function save(app, ids) {
  let r
  try { r = app.findRecordById("config", "stars") } catch (_) {
    r = new Record(app.findCollectionByNameOrId("config")); r.set("id", "stars")
  }
  r.set("data", { list: ids.slice(0, 500) })
  app.saveNoValidate(r)
}
function onLive(app, uid) {
  try { return app.countRecords("lives", $dbx.hashExp({ host: uid, status: "live" })) > 0 } catch (_) { return false }
}
const isStar = (app, uid) => !!uid && (list(app).indexOf(uid) >= 0 || onLive(app, uid))

module.exports = { GIFTS, NAMES, SHARE, list, save, isStar, onLive }
