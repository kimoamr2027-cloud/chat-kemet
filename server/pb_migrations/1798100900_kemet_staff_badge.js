/// <reference path="../pb_data/types.d.ts" />
// 👑 مركز القيادة: المالك يختار شارة رتبة كل واحد في الفريق تظهر للناس ولا تفضل مخفية
// إضافة حقل واحد على جدول staff بس (جدول مركز القيادة)، والافتراضي مخفي
migrate((app) => {
  const c = app.findCollectionByNameOrId("staff")
  c.fields.add(new BoolField({ name: "badge" }))
  app.save(c)
}, (app) => {
  const c = app.findCollectionByNameOrId("staff")
  c.fields.removeByName("badge")
  app.save(c)
})
