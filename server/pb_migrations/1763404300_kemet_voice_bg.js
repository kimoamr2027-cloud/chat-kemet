/// <reference path="../pb_data/types.d.ts" />
// 🖼 خلفية الغرفة الصوتية: المشرف بيختار صورة تبان ورا الكراسي
migrate((app) => {
  const v = app.findCollectionByNameOrId("voice")
  v.fields.add(new FileField({ name: "bg", maxSelect: 1, maxSize: 3 * 1024 * 1024, mimeTypes: ["image/jpeg", "image/png", "image/webp"] }))
  v.fields.add(new TextField({ name: "bgBy", max: 100 }))
  app.save(v)
}, (app) => {
  const v = app.findCollectionByNameOrId("voice")
  for (const f of ["bg", "bgBy"]) v.fields.removeByName(f)
  app.save(v)
})
