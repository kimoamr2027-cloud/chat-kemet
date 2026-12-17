/// <reference path="../pb_data/types.d.ts" />
// 🆔 رقم الغرفة: بيتدي لكل غرفة جديدة، وتدوّر بيه (أو بالاسم) على أي غرفة

// أي غرفة جديدة (حفلة أو غرفة دردشة أو رسمية) تاخد الرقم اللي عليه الدور
// (والحفلة: لو صاحبها كان ليه رقم قبل كده بترجع بيه)
onRecordCreate((e) => {
  const r = e.record
  // The room-number migration backfills records created by earlier seed migrations.
  if (r.collection().fields.getByName("num") && !r.getInt("num")) {
    const owner = r.collection().name === "voice" ? r.getString("owner") : ""
    let u = null, n = 0
    if (owner) {
      try { u = e.app.findRecordById("users", owner) } catch (_) { u = null }
      const old = u ? u.getInt("partyNum") : 0
      if (old && !e.app.countRecords("voice", $dbx.hashExp({ num: old })) && !e.app.countRecords("rooms", $dbx.hashExp({ num: old }))) n = old
    }
    if (!n) n = require(`${__hooks}/idlib.js`).roomNext(e.app)
    r.set("num", n)
    if (u && u.getInt("partyNum") !== n) { try { u.set("partyNum", n); e.app.saveNoValidate(u) } catch (err) { console.log("partyNum: " + err) } }
  }
  e.next()
}, "voice", "rooms")

// دوّر: ?q=100001 (رقم الغرفة) أو جزء من اسمها
routerAdd("GET", "/api/kemet/rooms/find", (e) => {
  const q = String(e.request.url.query().get("q") || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\s+/g, " ").trim().slice(0, 30)
  if (!q) return e.json(200, [])
  const rows = arrayOf(new DynamicModel({ t: "", id: "", name: "", num: 0, pic: "", owner: "", here: 0 }))
  const num = /^\d{3,9}$/.test(q) ? parseInt(q, 10) : -1
  const like = "%" + q.replace(/[%_\\]/g, "\\$&") + "%"
  e.app.db().newQuery(
    "SELECT * FROM (" +
    "SELECT 'voice' AS t, id, name, COALESCE(num, 0) AS num, COALESCE(cover, '') AS pic, owner, COALESCE(here, 0) AS here FROM voice WHERE num = {:n} OR name LIKE {:l} ESCAPE '\\' " +
    "UNION ALL SELECT 'room' AS t, id, name, COALESCE(num, 0) AS num, COALESCE(photo, '') AS pic, COALESCE(owner, '') AS owner, 0 AS here FROM rooms WHERE COALESCE(hidden, 0) = 0 AND (num = {:n} OR name LIKE {:l} ESCAPE '\\')" +
    ") ORDER BY (num = {:n}) DESC, here DESC, num LIMIT 15"
  ).bind({ n: num, l: like }).all(rows)
  return e.json(200, rows.map((r) => ({ kind: r.t, id: r.id, name: r.name, num: r.num, pic: r.pic, party: !!r.owner, here: r.here })))
}, $apis.requireAuth("users"))
