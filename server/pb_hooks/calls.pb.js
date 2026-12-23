/// <reference path="../pb_data/types.d.ts" />
// 📞 المكالمات الخاصة (صوت بس) على LiveKit: كل مكالمة غرفة صوت صغيرة اسمها call-<id>
// البدء والرد والإنهاء من هنا بس، والطرفين بيسمعوا تغييرات جدول calls لحظياً

// بيبدأ مكالمة: {to} → { id, url, token }
routerAdd("POST", "/api/kemet/call/start", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const cl = require(`${__hooks}/callslib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const me = e.auth
  const to = String((e.requestInfo().body || {}).to || "")
  if (!me.getString("name")) lib.forbid("كمّل بياناتك الأول")
  if (!to || to === me.id || to === "kemetbot") lib.fail("مش هينفع تتصل بالعضو ده")
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تقدر تتصل")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  let other
  try { other = e.app.findRecordById("users", to) } catch (_) { lib.fail("العضو مش موجود") }
  if (!vl.secret() || !vl.publicUrl()) lib.fail("المكالمات مش شغالة دلوقتي")
  if (!cl.canCall(e.app, me.id, to)) lib.forbid(cl.callWho(e.app, to) === "friends" ? "العضو ده بيستقبل مكالمات من أصدقائه بس — ابعتله طلب صداقة الأول" : "العضو ده مش بيستقبل مكالمات منك")
  // مكالماتي القديمة اللي لسه مفتوحة (قفلت التطبيق في النص مثلاً): تتقفل
  cl.endAll(e.app, me.id)
  if (cl.busy(e.app, to)) lib.fail("مشغول في مكالمة تانية، جرّب بعد شوية")
  const rec = new Record(e.app.findCollectionByNameOrId("calls"))
  rec.set("caller", me.id); rec.set("callerName", me.getString("name").slice(0, 40))
  rec.set("callee", to); rec.set("calleeName", other.getString("name").slice(0, 40))
  rec.set("status", "ringing")
  e.app.save(rec)
  try {
    require(`${__hooks}/pushlib.js`).send(e.app, to, {
      title: "📞 مكالمة من " + me.getString("name"), body: "اضغط علشان ترد", url: "#/dm/" + me.id, tag: "call",
      type: "call", id: rec.id, caller: me.id, callerName: me.getString("name").slice(0, 40), dk: cl.declineKey(rec.id),
    }, { ttl: 45, urgent: true })
  } catch (_) {}
  return e.json(200, { id: rec.id, url: vl.publicUrl(), token: vl.token(me.id, me.getString("name"), cl.room(rec.id), true), ringMs: cl.RING_MS })
}, $apis.requireAuth("users"))

// الرد: {id, ok} → لو وافق { url, token }
routerAdd("POST", "/api/kemet/call/answer", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const cl = require(`${__hooks}/callslib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const b = e.requestInfo().body || {}
  let out = null
  e.app.runInTransaction((tx) => {
    let rec
    try { rec = tx.findRecordById("calls", String(b.id || "")) } catch (_) { lib.fail("المكالمة خلصت") }
    if (rec.getString("callee") !== e.auth.id) lib.forbid()
    if (rec.getString("status") !== "ringing" || cl.age(rec) > cl.RING_MS) {
      if (rec.getString("status") === "ringing") { rec.set("status", "missed"); rec.set("endedAt", cl.now()); tx.save(rec) }
      out = { gone: true }
      return
    }
    if (b.ok) {
      cl.endAll(tx, e.auth.id, rec.id)
      rec.set("status", "accepted"); rec.set("answeredAt", cl.now())
    } else {
      rec.set("status", "declined"); rec.set("endedAt", cl.now())
    }
    tx.save(rec)
    out = b.ok ? { url: vl.publicUrl(), token: vl.token(e.auth.id, e.auth.getString("name"), cl.room(rec.id), true) } : { ok: true }
  })
  if (out.gone) lib.fail("المكالمة خلصت")
  // ⚡ لو كان متصل في السر وهو بيرن: نفتحله السماع والكلام على نفس الاتصال
  if (b.ok) vl.call("UpdateParticipant", { room: cl.room(String(b.id)), identity: e.auth.id, permission: { can_publish: true, can_subscribe: true, can_publish_data: true } })
  return e.json(200, out)
}, $apis.requireAuth("users"))

// ⚡ المتصل بيه وهو بيرن: {id} → { url, token } يدخل بيه الغرفة من غير سماع ولا كلام
// علشان أول ما يرد الصوت يشتغل على طول بدل ما يستنى الاتصال بالسيرفر
routerAdd("POST", "/api/kemet/call/prep", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const cl = require(`${__hooks}/callslib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  let rec
  try { rec = e.app.findRecordById("calls", String((e.requestInfo().body || {}).id || "")) } catch (_) { lib.fail("المكالمة خلصت") }
  if (rec.getString("callee") !== e.auth.id) lib.forbid()
  if (rec.getString("status") !== "ringing" || cl.age(rec) > cl.RING_MS) lib.fail("المكالمة خلصت")
  return e.json(200, { url: vl.publicUrl(), token: vl.token(e.auth.id, e.auth.getString("name"), cl.room(rec.id), false, null, true) })
}, $apis.requireAuth("users"))

// الإنهاء (أي طرف، في أي وقت)
routerAdd("POST", "/api/kemet/call/end", (e) => {
  const cl = require(`${__hooks}/callslib.js`)
  const id = String((e.requestInfo().body || {}).id || "")
  let rec
  try { rec = e.app.findRecordById("calls", id) } catch (_) { return e.json(200, { ok: true }) }
  if (rec.getString("caller") !== e.auth.id && rec.getString("callee") !== e.auth.id) return e.json(403, { message: "" })
  cl.finish(e.app, rec, e.auth.id)
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// «رفض» من إشعار الموبايل (التطبيق مقفول): بمفتاح المكالمة دي بس
routerAdd("POST", "/api/kemet/call/decline", (e) => {
  const cl = require(`${__hooks}/callslib.js`)
  const b = e.requestInfo().body || {}
  const id = String(b.id || "")
  const dk = String(b.dk || "")
  const want = cl.declineKey(id)
  if (!id || !want || dk.length !== want.length || !$security.equal(dk, want)) return e.json(403, { message: "" })
  let rec
  try { rec = e.app.findRecordById("calls", id) } catch (_) { return e.json(200, { ok: true }) }
  if (rec.getString("status") === "ringing") cl.finish(e.app, rec, rec.getString("callee"))
  return e.json(200, { ok: true })
})

// 🔔 تطبيق أندرويد: رقم الجهاز في FCM (بيتحفظ مع اشتراكات الإشعارات العادية)
routerAdd("POST", "/api/kemet/push/fcm", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const t = String((e.requestInfo().body || {}).token || "")
  if (!/^[A-Za-z0-9_:\-]{20,300}$/.test(t)) lib.fail("رقم الجهاز غلط")
  const ep = "fcm:" + t
  let rec = null
  try { rec = e.app.findFirstRecordByData("pushsubs", "endpoint", ep) } catch (_) {}
  if (rec && rec.getString("owner") === e.auth.id) return e.json(200, { ok: true })
  if (rec) e.app.delete(rec) // نفس الموبايل بقى لعضو تاني
  rec = new Record(e.app.findCollectionByNameOrId("pushsubs"))
  rec.set("owner", e.auth.id); rec.set("endpoint", ep); rec.set("keys", {}); rec.set("ua", "android-app")
  e.app.save(rec)
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
