// 📞 أدوات المكالمات الخاصة (بيتحمّل بـ require)
const RING_MS = 45000 // المكالمة بترن ٤٥ ثانية وبعدها «فايتة»

const room = (id) => "call-" + id
const now = () => new Date().toISOString().replace("T", " ")
const ms = (s) => { const t = new Date(String(s || "").replace(" ", "T")).getTime(); return isNaN(t) ? 0 : t }
const age = (rec) => Date.now() - ms(rec.getString("created"))

// «مين يقدر يتصل بيك»: الكل / اللي أنا متابعهم (الافتراضي) / محدش
function canCall(app, me, to) {
  const lib = require(`${__hooks}/lib.js`)
  const st = lib.settingsOf(app, to)
  if (st.blocked[me]) return false
  let who = "follow"
  try { who = app.findRecordById("settings", to).getString("callWho") || "follow" } catch (_) {}
  if (who === "all") return true
  if (who === "none") return false
  const rows = arrayOf(new DynamicModel({ n: 0 }))
  app.db().newQuery("SELECT COUNT(*) AS n FROM follows WHERE a = {:a} AND b = {:b}").bind({ a: to, b: me }).all(rows)
  return rows.length > 0 && rows[0].n > 0
}

// المكالمات المفتوحة لعضو (بترن أو شغالة)
function open(app, uid) {
  return app.findRecordsByFilter("calls", "(caller = {:u} || callee = {:u}) && (status = 'ringing' || status = 'accepted')", "-created", 10, 0, { u: uid })
}

// مكالمة شغالة بجد؟ (بترن لسه، أو مقبولة والطرفين لسه في الصوت)
function alive(rec) {
  if (rec.getString("status") === "ringing") return age(rec) <= RING_MS
  if (Date.now() - ms(rec.getString("answeredAt")) < 20000) return true // لسه بيتوصلوا
  const ids = require(`${__hooks}/voicelib.js`).participants(room(rec.id))
  return ids === null ? Date.now() - ms(rec.getString("answeredAt")) < 4 * 3600000 : ids.length > 0
}

// مشغول؟ (والمكالمات المفتوحة اللي ماتت بتتقفل)
function busy(app, uid) {
  let b = false
  for (const r of open(app, uid)) {
    if (alive(r)) b = true
    else finish(app, r, "")
  }
  return b
}

// يقفل كل مكالمات العضو المفتوحة (ماعدا واحدة)
function endAll(app, uid, except) {
  for (const r of open(app, uid)) if (r.id !== except) finish(app, r, uid)
}

// قفل مكالمة: بترن → فايتة (لو المتصل قفل أو الوقت خلص) أو مرفوضة (لو المتصل بيه قفل)، شغالة → خلصت
function finish(app, rec, by) {
  const s = rec.getString("status")
  if (s !== "ringing" && s !== "accepted") return
  const missed = s === "ringing" && by !== rec.getString("callee")
  rec.set("status", s === "accepted" ? "ended" : missed ? "missed" : "declined")
  rec.set("endedAt", now())
  app.save(rec)
  if (s === "accepted") require(`${__hooks}/voicelib.js`).call("DeleteRoom", { room: room(rec.id) })
  if (s === "ringing") stopRing(app, rec, missed)
  if (missed) {
    try {
      require(`${__hooks}/pushlib.js`).send(app, rec.getString("callee"), {
        title: "📞 مكالمة فايتة", body: "من " + rec.getString("callerName"), url: "#/dm/" + rec.getString("caller"), tag: "call",
      })
    } catch (_) {}
  }
}

// 📞 تطبيق أندرويد (FCM): الرنة والتطبيق مقفول
// مفتاح الرفض من الإشعار: الموبايل بيرفض من غير ما يفتح التطبيق، والمفتاح بيثبت إن الإشعار جاله من السيرفر
function ringKey(id) {
  const s = $os.getenv("KEMET_CALL_SECRET") || require(`${__hooks}/voicelib.js`).secret()
  return s ? $security.hs256("ring:" + id, s) : ""
}
function ring(app, rec) {
  try {
    require(`${__hooks}/pushlib.js`).sendFcm(app, rec.getString("callee"), {
      type: "call", id: rec.id, from: rec.getString("caller"), name: rec.getString("callerName"),
      key: ringKey(rec.id), ring: String(RING_MS),
    }, Math.round(RING_MS / 1000))
  } catch (_) {}
}
// الرنة وقفت (رد، رفض، المتصل قفل، الوقت خلص): الإشعار يختفي من كل موبايلات المتصل بيه
function stopRing(app, rec, missed) {
  try {
    require(`${__hooks}/pushlib.js`).sendFcm(app, rec.getString("callee"), {
      type: "call_end", id: rec.id, missed: missed ? "1" : "", from: rec.getString("caller"), name: rec.getString("callerName"),
    }, 3600)
  } catch (_) {}
}

module.exports = { RING_MS, room, now, age, canCall, busy, endAll, finish, ringKey, ring, stopRing }
