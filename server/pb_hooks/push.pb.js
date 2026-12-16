/// <reference path="../pb_data/types.d.ts" />
// إشعارات الموبايل: المفتاح العام للاشتراك، واشتراك الجهاز بيتنقل لصاحبه الجديد لو اتغيّر
routerAdd("GET", "/api/kemet/push/key", (e) => {
  const k = require(`${__hooks}/pushlib.js`).publicKey()
  return k ? e.json(200, { key: k }) : e.json(404, { key: "" })
})

onRecordCreateRequest((e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (e.hasSuperuserAuth()) return e.next()
  const r = e.record
  const ep = r.getString("endpoint")
  if (!/^https:\/\/[^\s]+$/.test(ep) && !/^http:\/\/127\.0\.0\.1:\d+\//.test(ep)) lib.fail("اشتراك غلط") // ١٢٧ للاختبارات بس
  const k = lib.readJSON(r, "keys") || {}
  if (!lib.str(k.p256dh, 10, 200) || !lib.str(k.auth, 4, 100)) lib.fail("اشتراك غلط")
  r.set("keys", { p256dh: k.p256dh, auth: k.auth })
  // نفس الموبايل كان مسجّل لعضو تاني (خرج ودخل بحساب تاني): الاشتراك القديم يتمسح
  try { e.app.delete(e.app.findFirstRecordByData("pushsubs", "endpoint", ep)) } catch (_) {}
  e.next()
}, "pushsubs")

// 📞 تطبيق أندرويد بيسجّل توكن FCM بتاعه للعضو اللي داخل (علشان المكالمات ترن والتطبيق مقفول)
// نفس الموبايل لو دخل بحساب تاني: التوكن بينتقل للحساب الجديد
routerAdd("POST", "/api/kemet/push/fcm", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const token = String((e.requestInfo().body || {}).token || "")
  if (!/^[A-Za-z0-9_:\-]{20,400}$/.test(token)) lib.fail("توكن غلط")
  let rec
  try { rec = e.app.findFirstRecordByData("fcmtokens", "token", token) } catch (_) {
    rec = new Record(e.app.findCollectionByNameOrId("fcmtokens"))
    rec.set("token", token)
  }
  rec.set("owner", e.auth.id)
  e.app.save(rec)
  // آخر ٥ أجهزة بس للعضو
  const all = e.app.findRecordsByFilter("fcmtokens", "owner = {:u}", "-updated", 50, 0, { u: e.auth.id })
  for (const r of all.slice(5)) { try { e.app.delete(r) } catch (_) {} }
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// خروج من الحساب: الموبايل ده مايرنّش تاني للحساب ده
routerAdd("POST", "/api/kemet/push/fcm/off", (e) => {
  const token = String((e.requestInfo().body || {}).token || "")
  try {
    const rec = e.app.findFirstRecordByData("fcmtokens", "token", token)
    if (rec.getString("owner") === e.auth.id) e.app.delete(rec)
  } catch (_) {}
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
