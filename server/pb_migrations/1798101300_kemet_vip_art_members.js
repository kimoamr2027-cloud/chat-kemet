/// <reference path="../pb_data/types.d.ts" />
// 🎁 قطع للأعضاء العاديين (مستوى 0) في نفس استوديو قطع VIP: إطار/موجة/فقاعة بتتدي هدايا بس (مفيش بيع ولا كوينز)
migrate((app) => {
  const c = app.findCollectionByNameOrId("vip_art")
  const f = c.fields.getByName("level")
  f.min = 0; f.required = false
  app.save(c)
}, (app) => {
  const c = app.findCollectionByNameOrId("vip_art")
  const f = c.fields.getByName("level")
  f.min = 1; f.required = true
  app.save(c)
})
