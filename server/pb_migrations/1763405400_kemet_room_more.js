/// <reference path="../pb_data/types.d.ts" />
// 📣 ترحيب صاحب الروم + 📌 رسالة مثبّتة + 🎭 الهدية السرية (اللي بعتها متخزّن مخفي) + 🔔 إشعار «على الكرسي»
migrate((app) => {
  const v = app.findCollectionByNameOrId("voice")
  v.fields.add(new TextField({ name: "welcome", max: 200 }))
  v.fields.add(new TextField({ name: "pinned", max: 200 }))
  app.save(v)
  const g = app.findCollectionByNameOrId("gifts")
  g.fields.add(new TextField({ name: "by", max: 64, hidden: true }))
  app.save(g)
  // 🔔 نوع إشعار جديد: «فلان على الكرسي دلوقتي»
  const n = app.findCollectionByNameOrId("notifications")
  const f = n.fields.getByName("type")
  const vals = [].concat(f.values)
  if (vals.indexOf("fseat") < 0) vals.push("fseat")
  f.values = vals
  app.save(n)
}, (app) => {
  const v = app.findCollectionByNameOrId("voice")
  for (const f of ["welcome", "pinned"]) v.fields.removeByName(f)
  app.save(v)
  const g = app.findCollectionByNameOrId("gifts")
  g.fields.removeByName("by")
  app.save(g)
})
