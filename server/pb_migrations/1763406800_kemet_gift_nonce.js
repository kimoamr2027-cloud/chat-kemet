/// <reference path="../pb_data/types.d.ts" />
// 🔁 منع الخصم المكرر: كل ضغطة "ابعت" ليها nonce، ونفس الـ nonce من نفس العضو مايتسجلش مرتين (index فريد)
migrate((app) => {
  const g = app.findCollectionByNameOrId("gifts")
  g.fields.add(new TextField({ name: "nonce", max: 64, hidden: true }))
  g.addIndex("idx_gifts_nonce", true, "by, nonce", "nonce != ''")
  app.save(g)
}, (app) => {
  const g = app.findCollectionByNameOrId("gifts")
  g.removeIndex("idx_gifts_nonce")
  g.fields.removeByName("nonce")
  app.save(g)
})
