/// <reference path="../pb_data/types.d.ts" />
// 🍀 مركز النشاط: كوينز الحظ المقفولة في المحفظة + الجزء المدفوع منها في الهدية
migrate((app) => {
  const w = app.findCollectionByNameOrId("wallets")
  if (!w.fields.getByName("lucky")) { w.fields.add(new NumberField({ name: "lucky", onlyInt: true })); app.save(w) }
  const g = app.findCollectionByNameOrId("gifts")
  if (!g.fields.getByName("lk")) { g.fields.add(new NumberField({ name: "lk", onlyInt: true })); app.save(g) }
}, () => {})
