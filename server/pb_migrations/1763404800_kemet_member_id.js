/// <reference path="../pb_data/types.d.ts" />
// 🆔 رقم العضو (ID) + اللي اتشترى بالكوينز
migrate((app) => {
  const u = app.findCollectionByNameOrId("users")
  u.fields.add(new NumberField({ name: "num", onlyInt: true }))
  u.fields.add(new BoolField({ name: "numVip" }))
  u.addIndex("idx_users_num", true, "num", "num > 0")
  app.save(u)
  // الأعضاء القدام: بالترتيب من أقدم واحد (والأرقام المميزة بنعدّي عليها)
  const lib = require(`${__hooks}/idlib.js`)
  let n = lib.START
  const rows = arrayOf(new DynamicModel({ id: "" }))
  app.db().newQuery("SELECT id FROM users ORDER BY created, id").all(rows)
  for (const r of rows) {
    n++
    while (lib.kind(n)) n++
    app.db().newQuery("UPDATE users SET num = {:n} WHERE id = {:id}").bind({ n, id: r.id }).execute()
  }
}, (app) => {
  const u = app.findCollectionByNameOrId("users")
  u.removeIndex("idx_users_num")
  for (const f of ["num", "numVip"]) u.fields.removeByName(f)
  app.save(u)
})
