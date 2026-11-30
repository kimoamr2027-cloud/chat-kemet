/// <reference path="../pb_data/types.d.ts" />
// 🖼 إطارات الصور: اللي العضو اشتراه ({ id: لحد إمتى }) واللي لابسه دلوقتي
migrate((app) => {
  const p = app.findCollectionByNameOrId("perks")
  p.fields.add(new TextField({ name: "frame", max: 20 }))
  p.fields.add(new JSONField({ name: "frames", maxSize: 2000 }))
  app.save(p)
}, (app) => {
  const p = app.findCollectionByNameOrId("perks")
  for (const f of ["frame", "frames"]) p.fields.removeByName(f)
  app.save(p)
})
