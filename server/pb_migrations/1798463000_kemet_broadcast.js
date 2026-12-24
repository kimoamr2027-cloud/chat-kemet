/// <reference path="../pb_data/types.d.ts" />
// 📣 إشعار من اللوحة لكل الأعضاء: نوع إشعار جديد «bcast» بس (مفيش جداول جديدة)
migrate((app) => {
  const n = app.findCollectionByNameOrId("notifications")
  const f = n.fields.getByName("type")
  if (f.values.indexOf("bcast") < 0) f.values = f.values.concat(["bcast"])
  app.save(n)
}, (app) => {
  // الرجوع: إشعارات البث بس بتتمسح (لأن النوع بيتشال)
  try { app.db().newQuery("DELETE FROM notifications WHERE type = 'bcast'").execute() } catch (_) {}
  const n = app.findCollectionByNameOrId("notifications")
  const f = n.fields.getByName("type")
  f.values = f.values.filter((v) => v !== "bcast")
  app.save(n)
})
