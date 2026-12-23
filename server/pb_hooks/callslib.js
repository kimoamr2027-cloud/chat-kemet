// 📞 أدوات المكالمات الخاصة (بيتحمّل بـ require)
const RING_MS = 45000 // المكالمة بترن 45 ثانية وبعدها «فايتة»

const room = (id) => "call-" + id
const now = () => new Date().toISOString().replace("T", " ")
const ms = (s) => { const t = new Date(String(s || "").replace(" ", "T")).getTime(); return isNaN(t) ? 0 : t }
const age = (rec) => Date.now() - ms(rec.getString("created"))

// مفتاح «رفض» لمكالمة واحدة (زرار الرفض في إشعار الموبايل بيبعته من غير تسجيل دخول)
function declineKey(id) {
  const s = require(`${__hooks}/voicelib.js`).secret()
  return s ? $security.hs256("call-decline:" + id, s) : ""
}

// «مين يقدر يتصل بيك»: الكل / اللي أنا متابعهم (الافتراضي) / محدش
function canCall(app, me, to) {
  const lib = require(`${__hooks}/lib.js`)
  const st = lib.settingsOf(app, to)
  if (st.blocked[me]) return false
  const who = callWho(app, to)
  if (who === "all") return true
  if (who === "none") return false
  // 👫 الأصدقاء: صداقة مقبولة من الطرفين
  return areFriends(app, me, to)
}
// «مين يقدر يتصل بيك؟»: all / friends / none (follow القديمة = friends، والفاضي = friends)
function callWho(app, uid) {
  let who = ""
  try { who = app.findRecordById("settings", uid).getString("callWho") } catch (_) {}
  return who === "all" || who === "none" ? who : "friends"
}
function areFriends(app, x, y) {
  const rows = arrayOf(new DynamicModel({ n: 0 }))
  app.db().newQuery("SELECT COUNT(*) AS n FROM friends WHERE status = 'ok' AND ((a = {:x} AND b = {:y}) OR (a = {:y} AND b = {:x}))").bind({ x, y }).all(rows)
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
  // الموبايل اللي بيرن يقف (ولو فاتتك: إشعار «مكالمة فايتة»)
  if (s === "ringing") {
    try {
      require(`${__hooks}/pushlib.js`).send(app, rec.getString("callee"), missed
        ? { type: "callend", id: rec.id, title: "📞 مكالمة فايتة", body: "من " + rec.getString("callerName"), url: "#/dm/" + rec.getString("caller"), tag: "call" }
        : { type: "callend", id: rec.id }, missed ? { ttl: 86400 } : { ttl: 120, fcmOnly: true })
    } catch (_) {}
  }
}

module.exports = { RING_MS, room, now, age, canCall, callWho, busy, endAll, finish, declineKey }
