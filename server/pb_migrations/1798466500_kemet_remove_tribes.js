/// <reference path="../pb_data/types.d.ts" />
// 🏺 حذف القبايل نهائياً (بطلب صريح من صاحب المشروع): جدول القبايل + قبيلة كل عضو (tribe, tribeAt)
// الكوينز اللي اتكسبت من القبايل قبل كده زي ما هي (سجلها في coinlog مالمسناهوش)
// الرجوع بيرجّع الجدول والخانات فاضية بس، لأن البيانات اتمسحت
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")
  try { users.removeIndex("idx_users_tribe") } catch (_) {}
  users.fields.removeByName("tribe")
  users.fields.removeByName("tribeAt")
  app.save(users)
  try { app.delete(app.findCollectionByNameOrId("tribes")) } catch (_) {}
}, (app) => {
  const AUTH = "@request.auth.id != ''"
  app.save(new Collection({
    type: "base", name: "tribes",
    listRule: AUTH, viewRule: AUTH, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "id", type: "text", primaryKey: true, system: true, required: true, min: 1, max: 20, pattern: "^[a-z0-9_-]+$", autogeneratePattern: "[a-z0-9]{10}" },
      { name: "name", type: "text", required: true, max: 30 },
      { name: "icon", type: "text", max: 8 },
      { name: "desc", type: "text", max: 120 },
      { name: "order", type: "number", onlyInt: true },
    ],
  }))
  const users = app.findCollectionByNameOrId("users")
  users.fields.add(new TextField({ name: "tribe", max: 20 }))
  users.fields.add(new NumberField({ name: "tribeAt", onlyInt: true, hidden: true }))
  users.addIndex("idx_users_tribe", false, "tribe", "")
  app.save(users)
})
