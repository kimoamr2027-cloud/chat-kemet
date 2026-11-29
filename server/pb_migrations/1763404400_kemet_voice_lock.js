/// <reference path="../pb_data/types.d.ts" />
// 🔒 قفل الغرفة الصوتية برقم سري: المشرف أو صاحب الحفلة يقفلها، واللي يدخل لازم يكتب الرقم
// الرقم نفسه متخزّن مشفّر ومخفي (مابيتبعتش لحد)، واللي دخل صح مرة مش محتاج يكتبه تاني لحد ما الرقم يتغيّر
migrate((app) => {
  const v = app.findCollectionByNameOrId("voice")
  v.fields.add(new BoolField({ name: "locked" }))
  v.fields.add(new TextField({ name: "pinHash", max: 100, hidden: true }))
  v.fields.add(new JSONField({ name: "passed", maxSize: 50000, hidden: true }))
  v.fields.add(new JSONField({ name: "tries", maxSize: 50000, hidden: true }))
  app.save(v)
}, (app) => {
  const v = app.findCollectionByNameOrId("voice")
  for (const f of ["locked", "pinHash", "passed", "tries"]) v.fields.removeByName(f)
  app.save(v)
})
