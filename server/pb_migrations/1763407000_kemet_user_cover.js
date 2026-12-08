/// <reference path="../pb_data/types.d.ts" />
// 🖼 غلاف البروفايل: ملف صورة واحد على السيرفر (مش جوه بيانات العضو علشان القوايم ماتتقلش)
migrate((app) => {
  const u = app.findCollectionByNameOrId("users")
  if (!u.fields.getByName("cover")) {
    u.fields.add(new FileField({ name: "cover", maxSelect: 1, maxSize: 1572864, mimeTypes: ["image/jpeg", "image/png", "image/webp"], thumbs: ["720x0"] }))
    app.save(u)
  }
}, (app) => {
  const u = app.findCollectionByNameOrId("users")
  u.fields.removeByName("cover")
  app.save(u)
})
