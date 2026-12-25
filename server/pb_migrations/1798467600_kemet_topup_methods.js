/// <reference path="../pb_data/types.d.ts" />
// 💳 الشحن الاحترافي (المرحلة ١): طريقة الدفع + الشحن لصاحبك
// حقول جديدة بس في topups (مفيش أي تغيير في الأسعار أو الأرصدة). الطلبات القديمة: method فاضي = فودافون كاش
migrate((app) => {
  const c = app.findCollectionByNameOrId("topups")
  if (!c.fields.getByName("method")) c.fields.add(new TextField({ name: "method", max: 12 }))
  if (!c.fields.getByName("forUid")) c.fields.add(new TextField({ name: "forUid", max: 64 }))
  if (!c.fields.getByName("forName")) c.fields.add(new TextField({ name: "forName", max: 30 }))
  app.save(c)
}, (app) => {
  const c = app.findCollectionByNameOrId("topups")
  for (const f of ["method", "forUid", "forName"]) c.fields.removeByName(f)
  app.save(c)
})
