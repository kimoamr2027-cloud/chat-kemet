/// <reference path="../pb_data/types.d.ts" />
// 🖼 صورة غلاف الحفلة: بتظهر في كارت الحفلة في القايمة (بدل صورة صاحبها)
migrate((app) => {
  const v = app.findCollectionByNameOrId("voice")
  v.fields.add(new FileField({ name: "cover", maxSelect: 1, maxSize: 2 * 1024 * 1024, mimeTypes: ["image/jpeg", "image/png", "image/webp"], thumbs: ["160x160"] }))
  v.fields.add(new TextField({ name: "coverBy", max: 100 }))
  app.save(v)
}, (app) => {
  const v = app.findCollectionByNameOrId("voice")
  for (const f of ["cover", "coverBy"]) v.fields.removeByName(f)
  app.save(v)
})
