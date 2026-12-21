// 👑 الباقات اللي معاك: { مستوى: لحد إمتى } — level/until = الباقة اللي لابسها دلوقتي (زي الأول بالظبط)
migrate((app) => {
  const c = app.findCollectionByNameOrId("vips")
  c.fields.add(new JSONField({ name: "owned", maxSize: 2000 }))
  app.save(c)
  // الباقة الحالية لكل عضو بتتنقل للخانة الجديدة زي ما هي
  const now = Date.now()
  for (const r of app.findRecordsByFilter("vips", "until > {:now} && level > 0", "", 0, 0, { now })) {
    const o = {}; o[String(r.getInt("level"))] = r.getInt("until")
    r.set("owned", o); app.save(r)
  }
}, (app) => {
  const c = app.findCollectionByNameOrId("vips")
  c.fields.removeByName("owned")
  app.save(c)
})
