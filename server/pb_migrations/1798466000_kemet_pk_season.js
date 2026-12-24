/// <reference path="../pb_data/types.d.ts" />
// ⚔️ مواسم التحدي (نقط الموسم لكل عضو) + كروت المساعدة في التحدي (ببلاش، من غير كوينز)
migrate((app) => {
  const s = app.findCollectionByNameOrId("pkstats")
  s.fields.add(new TextField({ name: "season", max: 10 }))
  s.fields.add(new NumberField({ name: "sp", onlyInt: true }))
  s.addIndex("idx_pkstats_season", false, "season, sp", "")
  app.save(s)
  const p = app.findCollectionByNameOrId("pks")
  p.fields.add(new JSONField({ name: "fx", maxSize: 2000 }))
  app.save(p)
}, (app) => {
  const s = app.findCollectionByNameOrId("pkstats")
  s.removeIndex("idx_pkstats_season"); s.fields.removeByName("season"); s.fields.removeByName("sp")
  app.save(s)
  const p = app.findCollectionByNameOrId("pks")
  p.fields.removeByName("fx")
  app.save(p)
})
