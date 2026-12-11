/// <reference path="../pb_data/types.d.ts" />
// 💳 بصمة صورة التحويل (sha256): الصورة نفسها بتتمسح بعد المراجعة، فبنحتفظ ببصمتها علشان نفس الإثبات
// مايتبعتش في طلب شحن تاني. الطلبات القديمة بصمتها فاضية (مش بتأثر على حاجة).
migrate((app) => {
  const c = app.findCollectionByNameOrId("topups")
  if (!c.fields.getByName("proofHash")) {
    c.fields.add(new TextField({ name: "proofHash", max: 64, hidden: true }))
    c.addIndex("idx_topups_proofhash", false, "proofHash", "proofHash != ''")
    app.save(c)
  }
}, (app) => {
  const c = app.findCollectionByNameOrId("topups")
  c.removeIndex("idx_topups_proofhash")
  c.fields.removeByName("proofHash")
  app.save(c)
})
