/// <reference path="../pb_data/types.d.ts" />
// 🎁 كومبو الهدايا (n = عدد النسخ في المرة الواحدة) + 🔒 قفل شات الغرفة الصوتية
migrate((app) => {
  const g = app.findCollectionByNameOrId("gifts")
  g.fields.add(new NumberField({ name: "n", onlyInt: true }))
  app.save(g)
  const v = app.findCollectionByNameOrId("voice")
  v.fields.add(new BoolField({ name: "chatLock" }))
  app.save(v)
}, (app) => {
  const g = app.findCollectionByNameOrId("gifts")
  g.fields.removeByName("n")
  app.save(g)
  const v = app.findCollectionByNameOrId("voice")
  v.fields.removeByName("chatLock")
  app.save(v)
})
