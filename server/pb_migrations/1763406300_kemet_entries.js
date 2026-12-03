/// <reference path="../pb_data/types.d.ts" />
// 🎬 الدخلات: اللي العضو اشتراه ({ id: لحد إمتى }) واللي شغّاله دلوقتي
migrate((app) => {
  const p = app.findCollectionByNameOrId("perks")
  p.fields.add(new TextField({ name: "entry", max: 30 }))
  p.fields.add(new JSONField({ name: "entries", maxSize: 2000 }))
  app.save(p)
}, (app) => {
  const p = app.findCollectionByNameOrId("perks")
  for (const f of ["entry", "entries"]) p.fields.removeByName(f)
  app.save(p)
})
