/// <reference path="../pb_data/types.d.ts" />
// 📣 بوست الأدمن في الميدان بيوصل إشعار لكل الأعضاء: نوع إشعار جديد «pnew»
migrate((app) => {
  const n = app.findCollectionByNameOrId("notifications")
  const f = n.fields.getByName("type")
  const vals = [].concat(f.values)
  if (vals.indexOf("pnew") < 0) vals.push("pnew")
  f.values = vals
  app.save(n)
}, (app) => {})
