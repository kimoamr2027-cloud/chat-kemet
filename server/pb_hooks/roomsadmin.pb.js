/// <reference path="../pb_data/types.d.ts" />
// 🎙 إدارة الغرف الصوتية من لوحة الأدمن: القايمة وعدد الناس، قفل غرفة مخالفة، تغيير اسم، شيل الصورة، تثبيت لحد ٣ غرف فوق
// التثبيت محفوظ في config/pinnedrooms (من غير جداول جديدة). كل حركة بتتسجل في سجل التدقيق
// الصلاحية زي تبويب الأعضاء: الأدمن أو المالك أو صلاحية «الحظر» تعدّل، و«البلاغات» تشوف بس

routerAdd("GET", "/api/kemet/rooms/pinned", (e) => {
  let ids = []
  try { ids = require(`${__hooks}/lib.js`).readJSON(e.app.findRecordById("config", "pinnedrooms"), "data").ids || [] } catch (_) {}
  return e.json(200, { ids })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/admin/rooms", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const acc = require(`${__hooks}/memberslib.js`).access(e)
  if (!acc.view) lib.forbid()
  const app = e.app
  let pinned = []
  try { pinned = lib.readJSON(app.findRecordById("config", "pinnedrooms"), "data").ids || [] } catch (_) {}
  const list = app.findRecordsByFilter("voice", "id != ''", "-lastAt", 300, 0).map((r) => {
    const seats = lib.readJSON(r, "seats") || {}
    const seated = [...(seats.center || []), ...(seats.ring || [])].filter(Boolean).length
    return {
      id: r.id, num: r.getInt("num"), name: r.getString("name"), owner: r.getString("owner"), ownerName: r.getString("ownerName"),
      official: !r.getString("owner"), here: r.getInt("here"), seated, lastAt: r.getInt("lastAt"),
      locked: r.getBool("locked"), hasCover: !!r.getString("cover"), pinned: pinned.indexOf(r.id) >= 0,
    }
  })
  list.sort((a, b) => (b.pinned - a.pinned) || (Math.max(b.here, b.seated) - Math.max(a.here, a.seated)) || (b.lastAt - a.lastAt))
  return e.json(200, { list, pinned, edit: acc.edit })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/admin/rooms/act", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  const acc = require(`${__hooks}/memberslib.js`).access(e)
  if (!acc.edit) lib.forbid()
  const app = e.app
  const b = e.requestInfo().body || {}
  const action = String(b.action || "")
  const reason = String(b.reason || "").trim().slice(0, 200)
  let r
  try { r = app.findRecordById("voice", String(b.id || "")) } catch (_) { lib.fail("الغرفة مش موجودة") }
  const name = r.getString("name"), tag = "غرفة " + (r.getInt("num") || r.id)
  let text = ""
  if (action === "close") {
    if (!r.getString("owner")) lib.fail("دي الغرفة الرسمية، مينفعش تتقفل")
    if (!reason) lib.fail("اكتب سبب القفل")
    try { require(`${__hooks}/voicelib.js`).call("DeleteRoom", { room: r.id }) } catch (_) {}
    app.delete(r)
    text = "قفل غرفة «" + name + "» بتاعة " + r.getString("ownerName")
    try { require(`${__hooks}/pushlib.js`).send(app, r.getString("owner"), { title: "🎙 غرفتك اتقفلت", body: "الإدارة قفلت «" + name + "»: " + reason, url: "/rooms" }) } catch (_) {}
  } else if (action === "rename") {
    const nn = String(b.name || "").replace(/\s+/g, " ").trim()
    if (!lib.str(nn, 2, 30)) lib.fail("الاسم من 2 لـ 30 حرف")
    r.set("name", nn); app.save(r)
    text = "تغيير اسم غرفة «" + name + "» لـ «" + nn + "»"
  } else if (action === "cover") {
    if (!r.getString("cover")) lib.fail("مفيش صورة")
    r.set("cover", ""); app.save(r)
    text = "شيل صورة غرفة «" + name + "»"
  } else if (action === "pin" || action === "unpin") {
    let rec = null, ids = []
    try { rec = app.findRecordById("config", "pinnedrooms"); ids = lib.readJSON(rec, "data").ids || [] } catch (_) {}
    ids = ids.filter((x) => x !== r.id)
    if (action === "pin") {
      if (ids.length >= 3) lib.fail("أقصى حاجة ٣ غرف متثبتة، شيل واحدة الأول")
      ids.unshift(r.id)
    }
    if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", "pinnedrooms") }
    rec.set("data", { ids }); app.save(rec)
    text = (action === "pin" ? "تثبيت" : "شيل تثبيت") + " غرفة «" + name + "»"
  } else lib.fail("حركة غلط")
  O.audit(app, e.auth.id, "room", text + (reason ? " · " + reason : ""), tag, { action, reason })
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
