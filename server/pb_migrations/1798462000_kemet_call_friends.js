/// <reference path="../pb_data/types.d.ts" />
// 📞 «مين يقدر يتصل بيك؟»: اختيار جديد «الأصدقاء» (صداقة مقبولة من الطرفين)
// إضافة قيمة بس — القيم القديمة فاضلة علشان محدش إعداده يبوظ (follow القديمة بتتعامل كـ «الأصدقاء»)
migrate((app) => {
  const st = app.findCollectionByNameOrId("settings")
  const f = st.fields.getByName("callWho")
  if (f.values.indexOf("friends") < 0) { f.values = [...f.values, "friends"]; app.save(st) }
}, (app) => {
  const st = app.findCollectionByNameOrId("settings")
  const f = st.fields.getByName("callWho")
  app.db().newQuery("UPDATE settings SET callWho = 'follow' WHERE callWho = 'friends'").execute()
  f.values = f.values.filter((v) => v !== "friends"); app.save(st)
})
