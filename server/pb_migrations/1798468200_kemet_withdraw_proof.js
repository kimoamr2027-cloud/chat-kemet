/// <reference path="../pb_data/types.d.ts" />
// 💸 السحب الاحترافي: صورة التحويل اللي الإدارة بترفعها مع «اتحوّل» (اختياري)
// حقل جديد بس في withdrawals — مفيش أي تغيير في الأرباح أو الأرصدة. الكوليكشن مقفول من الـ API زي ما هو
migrate((app) => {
  const c = app.findCollectionByNameOrId("withdrawals")
  if (!c.fields.getByName("proof")) c.fields.add(new TextField({ name: "proof", max: 460000 }))
  app.save(c)
}, (app) => {
  const c = app.findCollectionByNameOrId("withdrawals")
  c.fields.removeByName("proof")
  app.save(c)
})
