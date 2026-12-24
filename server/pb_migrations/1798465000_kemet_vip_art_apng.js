/// <reference path="../pb_data/types.d.ts" />
// 🎞 الشارة والفقاعة المتحركة من الفيديو بتترفع كـ APNG، والسيرفر بيتعرّف عليها كنوع منفصل — بنسمح بيه في خانة القطعة بس
// مفيش أي تعديل على البيانات الموجودة
const APNG = "image/vnd.mozilla.apng"
migrate((app) => {
  const c = app.findCollectionByNameOrId("vip_art")
  for (const n of ["art", "lite"]) { const f = c.fields.getByName(n); if (f && f.mimeTypes.indexOf(APNG) < 0) f.mimeTypes = f.mimeTypes.concat([APNG]) }
  app.save(c)
}, (app) => {
  const c = app.findCollectionByNameOrId("vip_art")
  for (const n of ["art", "lite"]) { const f = c.fields.getByName(n); if (f) f.mimeTypes = f.mimeTypes.filter((x) => x !== APNG) }
  app.save(c)
})
