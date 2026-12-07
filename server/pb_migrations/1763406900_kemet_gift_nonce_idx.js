/// <reference path="../pb_data/types.d.ts" />
// ⚡ البحث عن الـ nonce قبل الخصم كان بيلف على جدول الهدايا كله (الـ index الفريد جزئي فـ SQLite مش بيستخدمه للبحث)
// index عادي على (by, nonce) علشان البحث يبقى فوري
migrate((app) => {
  const g = app.findCollectionByNameOrId("gifts")
  g.addIndex("idx_gifts_by_nonce", false, "by, nonce", "")
  app.save(g)
}, (app) => {
  const g = app.findCollectionByNameOrId("gifts")
  g.removeIndex("idx_gifts_by_nonce")
  app.save(g)
})
