/// <reference path="../pb_data/types.d.ts" />
// 🆔 رقم لكل غرفة (ID) علشان الأعضاء يدوروا عليها بيه
migrate((app) => {
  for (const name of ["voice", "rooms"]) {
    const c = app.findCollectionByNameOrId(name)
    c.fields.add(new NumberField({ name: "num", onlyInt: true }))
    c.addIndex("idx_" + name + "_num", true, "num", "num > 0")
    app.save(c)
  }
  // رقم حفلة العضو بيفضل معاه: لو قفلها وفتحها تاني ترجع بنفس الرقم
  const u = app.findCollectionByNameOrId("users")
  u.fields.add(new NumberField({ name: "partyNum", onlyInt: true }))
  app.save(u)
  // الغرف القديمة: الرسمية الأول، بعدها غرف الدردشة بترتيبها، بعدها الحفلات من الأقدم
  let n = 100000
  const rows = arrayOf(new DynamicModel({ t: "", id: "" }))
  app.db().newQuery("SELECT t, id FROM (SELECT 'voice' AS t, id, 0 AS g, 0 AS o, rowid AS c FROM voice WHERE owner = '' UNION ALL SELECT 'rooms' AS t, id, 1 AS g, COALESCE(\"order\", 0) AS o, rowid AS c FROM rooms UNION ALL SELECT 'voice' AS t, id, 2 AS g, 0 AS o, rowid AS c FROM voice WHERE owner != '') ORDER BY g, o, c, id").all(rows)
  for (const r of rows) {
    n++
    app.db().newQuery("UPDATE " + (r.t === "voice" ? "voice" : "rooms") + " SET num = {:n} WHERE id = {:id}").bind({ n, id: r.id }).execute()
  }
  app.db().newQuery("UPDATE users SET partyNum = (SELECT num FROM voice WHERE voice.owner = users.id LIMIT 1) WHERE id IN (SELECT owner FROM voice WHERE owner != '')").execute()
}, (app) => {
  const u = app.findCollectionByNameOrId("users")
  u.fields.removeByName("partyNum")
  app.save(u)
  for (const name of ["voice", "rooms"]) {
    const c = app.findCollectionByNameOrId(name)
    c.removeIndex("idx_" + name + "_num")
    c.fields.removeByName("num")
    app.save(c)
  }
})
