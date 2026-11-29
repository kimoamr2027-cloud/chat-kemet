/// <reference path="../pb_data/types.d.ts" />
// 🛡 مشرفين الغرفة الصوتية: الأدمن أو صاحب الحفلة بيعيّنهم، وبيبقوا مشرفين في الغرفة دي بس
migrate((app) => {
  const v = app.findCollectionByNameOrId("voice")
  v.fields.add(new JSONField({ name: "mods", maxSize: 4000 }))
  app.save(v)
}, (app) => {
  const v = app.findCollectionByNameOrId("voice")
  v.fields.removeByName("mods")
  app.save(v)
})
