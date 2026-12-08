/// <reference path="../pb_data/types.d.ts" />
// 📎 فهرس للملفات حسب صاحبها ووقتها: علشان حد الرفع في الساعة يتحسب بسرعة
migrate((app) => {
  const c = app.findCollectionByNameOrId("media")
  c.addIndex("idx_media_owner_created", false, "owner, created", "")
  app.save(c)
}, (app) => {
  const c = app.findCollectionByNameOrId("media")
  c.removeIndex("idx_media_owner_created")
  app.save(c)
})
