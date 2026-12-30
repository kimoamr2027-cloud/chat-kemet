/// <reference path="../pb_data/types.d.ts" />
// 🎙 حفلات الأعضاء + 🎉 الغرف الحية + 🏆 لوحة الشرف + البانرات (الحسابات في partylib.js)

// افتح حفلتك: غرفة صوتية باسمك وانت صاحبها (واحدة بس لكل عضو)
routerAdd("POST", "/api/kemet/party/open", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const L = require(`${__hooks}/partylib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تفتح حفلة 🎙")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const name = String((e.requestInfo().body || {}).name || "").replace(/\s+/g, " ").trim()
  if (!lib.str(name, 2, 30)) lib.fail("اسم الحفلة من 2 لـ 30 حرف")
  lib.guard(e.app, me.id, "roomname", name, me.getString("name"))
  // أي عضو مسجّل يفتح حفلة على طول (من غير شرط عمر الحساب) — الزائر لأ
  const mine = e.app.findRecordsByFilter("voice", "owner = {:u}", "", 1, 0, { u: me.id })
  if (mine.length) return e.json(200, { id: mine[0].id, existed: true })
  if (e.app.countRecords("voice", $dbx.exp("owner != ''")) >= L.PARTY_MAX) lib.fail("فيه حفلات كتير مفتوحة دلوقتي، جرب كمان شوية")
  const r = new Record(e.app.findCollectionByNameOrId("voice"))
  r.set("name", name); r.set("topic", ""); r.set("owner", me.id); r.set("ownerName", me.getString("name")); r.set("lastAt", Date.now())
  // الحفلة من غير مجلس العرش: صاحبها على أول كرسي
  r.set("seats", { center: [], ring: [{ uid: me.id, name: me.getString("name"), at: Date.now() }, null, null, null, null, null, null, null], locked: [] })
  r.set("muted", {}); r.set("hands", {}); r.set("here", 0)
  e.app.save(r)
  // 👥 المتابعين: «فلان فتح حفلة»
  try { require(`${__hooks}/followlib.js`).notify(e.app, [me.id], me.id, me.getString("name"), "fparty", "«" + name + "» — ادخل اسمعه", "/voice/" + r.id, "🎙 " + me.getString("name") + " فتح حفلة") } catch (err) { console.log("follow notify: " + err) }
  return e.json(200, { id: r.id })
}, $apis.requireAuth("users"))

// غيّر اسم الغرفة: صاحب الحفلة أو المشرفين أو الأدمن (والغرفة الرسمية للأدمن بس)
routerAdd("POST", "/api/kemet/party/rename", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const b = e.requestInfo().body || {}
  let r = null
  try { r = e.app.findRecordById("voice", String(b.id || "")) } catch (_) { lib.fail("الحفلة مش موجودة") }
  const admin = lib.isAdmin(e.app, e.auth.id)
  if (!r.getString("owner") && !admin) lib.forbid("اسم الغرفة الرسمية بيغيّره الأدمن بس")
  if (!vl.isRoyal(e.app, e.auth.id, r)) lib.forbid("صاحب الغرفة والمشرفين بس اللي يغيّروا الاسم")
  const name = String(b.name || "").replace(/\s+/g, " ").trim()
  if (!lib.str(name, 2, 30)) lib.fail("اسم الغرفة من 2 لـ 30 حرف")
  lib.guard(e.app, e.auth.id, "roomname", name, e.auth.getString("name"))
  const flat = name.toLowerCase().replace(/[أإآ]/g, "ا").replace(/[\sـ._-]+/g, "")
  if (!admin && ["ادمن", "admin", "مشرف", "الادارة", "شاتكيمت", "kemet"].some((w) => flat.indexOf(w) >= 0)) lib.fail("الاسم ده محجوز، اختار اسم تاني")
  r.set("name", name)
  vl.logOp(r, e.auth, "rename")
  e.app.save(r)
  return e.json(200, { ok: true, name })
}, $apis.requireAuth("users"))

// اقفل الحفلة: صاحبها أو الأدمن
routerAdd("POST", "/api/kemet/party/close", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const id = String((e.requestInfo().body || {}).id || "")
  let r = null
  try { r = e.app.findRecordById("voice", id) } catch (_) { lib.fail("الحفلة مش موجودة") }
  if (!r.getString("owner")) lib.forbid("دي غرفة الشات الرسمية")
  if (r.getString("owner") !== e.auth.id && !lib.isAdmin(e.app, e.auth.id)) lib.forbid()
  try { vl.call("DeleteRoom", { room: r.id }) } catch (_) {}
  e.app.delete(r)
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// مين في كل غرفة كتابة دلوقتي
routerAdd("GET", "/api/kemet/rooms/live", (e) => {
  const now = Date.now()
  const cached = e.app.store().get("roomsLiveSnapshot")
  if (cached && now - cached.at < 5000) return e.json(200, cached.data)
  const data = require(`${__hooks}/partylib.js`).liveRooms(e.app)
  e.app.store().set("roomsLiveSnapshot", { at: now, data })
  return e.json(200, data)
}, $apis.requireAuth("users"))

// 🏆 لوحة الشرف (النهارده / الأسبوع / الشهر / الشهر اللي فات)
routerAdd("GET", "/api/kemet/honor", (e) => {
  const q = e.request.url.query().get("p")
  const p = ["week", "month", "lastmonth"].includes(q) ? q : "day"
  return e.json(200, require(`${__hooks}/partylib.js`).honor(e.app, p))
}, $apis.requireAuth("users"))

// 🎉 البانرات: للكل (الشغالة بس)، والأدمن بيشوف الكل ويعدّل
routerAdd("GET", "/api/kemet/banners", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const L = require(`${__hooks}/partylib.js`)
  const all = L.banners(e.app)
  const admin = e.request.url.query().get("all") === "1" && lib.isAdmin(e.app, e.auth.id)
  if (admin) return e.json(200, all)
  const now = Date.now()
  const out = all.filter((b) => !b.until || b.until > now)
  const crown = L.crownBanner(now)
  if (crown) out.push(crown)
  return e.json(200, out)
}, $apis.requireAuth("users"))

// 🖼 صورة بانر بالمفتاح (الصورة مابتتغيرش: أي صورة جديدة ليها مفتاح جديد، فبتتحفظ على الموبايل)
routerAdd("GET", "/api/kemet/banners/img/{key}", (e) => {
  const img = require(`${__hooks}/partylib.js`).bannerImage(e.app, e.request.pathValue("key"))
  if (!img) throw new NotFoundError("الصورة مش موجودة")
  e.response.header().set("Cache-Control", "private, max-age=2592000, immutable")
  return e.json(200, { img })
}, $apis.requireAuth("users"))

// 🔔 فكّرني: {id, on} — إشعار قبل الحدث بـ10 دقايق
routerAdd("POST", "/api/kemet/events/remind", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const L = require(`${__hooks}/partylib.js`)
  if (e.auth.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  const body = e.requestInfo().body || {}
  const id = String(body.id || "").slice(0, 20)
  const b = L.banners(e.app).find((x) => x.id === id)
  const uid = e.auth.id
  if (!body.on) {
    e.app.db().newQuery("DELETE FROM event_reminders WHERE uid = {:u} AND ev = {:ev}").bind({ u: uid, ev: id }).execute()
    return e.json(200, { on: false })
  }
  if (!b || !b.at || b.at <= Date.now()) lib.fail("الحدث ده بدأ أو مش موجود")
  let rec = null
  try { rec = e.app.findFirstRecordByFilter("event_reminders", "uid = {:u} && ev = {:ev}", { u: uid, ev: id }) } catch (_) {}
  if (!rec) {
    const n = arrayOf(new DynamicModel({ n: 0 }))
    e.app.db().newQuery("SELECT COUNT(*) AS n FROM event_reminders WHERE uid = {:u} AND sent = 0").bind({ u: uid }).all(n)
    if (n[0] && n[0].n >= 30) lib.fail("عندك تفكيرات كتير")
    rec = new Record(e.app.findCollectionByNameOrId("event_reminders"))
    rec.set("uid", uid); rec.set("ev", id)
  }
  rec.set("at", b.at); rec.set("sent", false)
  e.app.save(rec)
  return e.json(200, { on: true })
}, $apis.requireAuth("users"))

// الأحداث اللي أنا طالب أتفكّر بيها
routerAdd("GET", "/api/kemet/events/mine", (e) => {
  const rows = arrayOf(new DynamicModel({ ev: "" }))
  e.app.db().newQuery("SELECT ev FROM event_reminders WHERE uid = {:u} AND sent = 0 LIMIT 100").bind({ u: e.auth.id }).all(rows)
  return e.json(200, rows.map((r) => r.ev))
}, $apis.requireAuth("users"))

// كل دقيقة: ابعت إشعارات «فكّرني»
cronAdd("kemetEventRemind", "* * * * *", () => {
  try { require(`${__hooks}/partylib.js`).sendReminders($app) } catch (err) { console.log("event remind: " + err) }
})
routerAdd("POST", "/api/kemet/banners", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const L = require(`${__hooks}/partylib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "banners")) lib.forbid()
  const list = (e.requestInfo().body || {}).list
  if (!Array.isArray(list)) lib.fail("بانرات غلط")
  const ads = list.filter((x) => x && x.place === "rooms").length
  if (ads > 10 || list.length - ads > 10) lib.fail("10 بانرات و10 إعلانات بالكتير، شيل حاجة الأول")
  const clean = list.map((x) => L.cleanBanner(e.app, x || {}))
  e.app.runInTransaction((tx) => {
    // 🖼 imgNew = صورة جديدة (base64)
    list.forEach((x, i) => {
      if (!x || !x.imgNew) return
      clean[i].img = L.saveBannerImage(tx, x.imgNew)
      if (x.imgOnly) clean[i].imgOnly = true
    })
    let rec = null
    try { rec = tx.findRecordById("config", "banners") } catch (_) {}
    const old = rec ? L.banners(tx) : []
    if (!rec) { rec = new Record(tx.findCollectionByNameOrId("config")); rec.set("id", "banners") }
    rec.set("data", { list: clean })
    tx.save(rec)
    // الصور اللي اتشالت أو اتبدّلت
    const used = clean.map((b) => b.img)
    for (const b of old) {
      if (!b.img || used.indexOf(b.img) >= 0) continue
      try { tx.delete(tx.findRecordById("config", b.img)) } catch (_) {}
    }
  })
  // الأحداث اللي اتشالت: امسح تفكيراتها
  const ids = clean.map((b) => b.id)
  try {
    const params = {}
    ids.forEach((id, i) => { params["i" + i] = id })
    const ph = ids.length ? ids.map((_, i) => "{:i" + i + "}").join(",") : "''"
    e.app.db().newQuery("DELETE FROM event_reminders WHERE ev NOT IN (" + ph + ")").bind(params).execute()
  } catch (_) {}
  return e.json(200, clean)
}, $apis.requireAuth("users"))

// 📺 الأكتر هدايا في اللايفات (آخر ساعة)
routerAdd("GET", "/api/kemet/live/top", (e) => {
  return e.json(200, require(`${__hooks}/partylib.js`).liveTop(e.app))
}, $apis.requireAuth("users"))

// كل ساعة: الحفلات اللي فضيت أيام بتتقفل
cronAdd("kemetPartyClean", "23 * * * *", () => {
  const L = require(`${__hooks}/partylib.js`)
  const cut = Date.now() - L.PARTY_IDLE_DAYS * 86400000
  for (const r of $app.findRecordsByFilter("voice", "owner != '' && here = 0 && lastAt < {:c}", "", 100, 0, { c: cut })) {
    try { $app.delete(r) } catch (err) { console.log("party clean: " + err) }
  }
})
