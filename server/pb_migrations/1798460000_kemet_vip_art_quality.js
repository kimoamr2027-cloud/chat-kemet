/// <reference path="../pb_data/types.d.ts" />
// 🎞 إطارات متحركة وثابتة من فيديو: نسخة «متوسطة» أخف للموبايلات العادية (lite)
// إضافة بس: مفيش أي تغيير في الخانات الموجودة ولا في الأسعار أو المحفظة
migrate((app) => {
  const c = app.findCollectionByNameOrId("vip_art")
  if (!c.fields.getByName("lite")) {
    c.fields.add(new FileField({ name: "lite", maxSelect: 1, maxSize: 2 * 1024 * 1024, mimeTypes: ["image/webp", "image/png", "image/gif"] }))
    app.save(c)
  }
}, (app) => {
  const c = app.findCollectionByNameOrId("vip_art")
  if (c.fields.getByName("lite")) { c.fields.removeByName("lite"); app.save(c) }
})
