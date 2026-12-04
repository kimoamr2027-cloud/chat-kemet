// 🆔 رقم العضو (ID): كل عضو ليه رقم من ٧ أرقام بيتدي بالترتيب
// الأرقام المميزة (أقصر من ٧، أو ٧ أرقام شكلها حلو) مابتتديش بالترتيب — بتتشترى بالكوينز
const START = 1000000

function kind(n) {
  const s = String(n)
  if (!/^[1-9][0-9]{2,6}$/.test(s)) return ""
  if (s.length <= 6) return "short" + s.length
  if (/^(\d)\1{6}$/.test(s)) return "same"
  if ("1234567890".indexOf(s) >= 0 || "9876543210".indexOf(s) >= 0) return "run"
  if (n % 100000 === 0) return "round"
  if (s === s.split("").reverse().join("")) return "mirror"
  return ""
}
// السعر بالكوينز (٠ = رقم عادي مش للبيع)
const PRICES = { short3: 100000, short4: 50000, short5: 25000, short6: 12000, same: 20000, run: 15000, round: 10000, mirror: 6000 }
const NAMES = { short3: "٣ أرقام", short4: "٤ أرقام", short5: "٥ أرقام", short6: "٦ أرقام", same: "نفس الرقم", run: "أرقام ورا بعض", round: "رقم مدوّر", mirror: "رقم مرايه" }
const price = (n) => PRICES[kind(n)] || 0

function taken(app, n) {
  try { app.findFirstRecordByFilter("users", "num = {:n}", { n }); return true } catch (_) { return false }
}
// الرقم الجاي بالترتيب (بيعدّي على الأرقام المميزة)
function next(app) {
  const rows = arrayOf(new DynamicModel({ m: 0 }))
  // (الأرقام المميزة اللي اتشترت مابتتحسبش — علشان الترتيب مايقفزش لـ 7777778 بعد ما حد يشتري 7777777)
  app.db().newQuery("SELECT COALESCE(MAX(num), 0) AS m FROM users WHERE num >= " + START + " AND COALESCE(numVip, 0) = 0").all(rows)
  let n = Math.max(START, (rows[0] && rows[0].m) || 0) + 1
  while (kind(n) || taken(app, n)) n++
  return n
}
function ensure(app, rec) {
  if (rec.getInt("num")) return rec.getInt("num")
  for (let i = 0; i < 5; i++) {
    const n = next(app)
    rec.set("num", n)
    try { app.save(rec); return n } catch (_) { /* حد خد نفس الرقم في نفس اللحظة: نجرب اللي بعده */ }
  }
  return 0
}

module.exports = { START, kind, price, PRICES, NAMES, taken, next, ensure }

// 🆔 رقم الغرفة (ID): كل غرفة (رسمية أو حفلة أو غرفة دردشة) ليها رقم من ٦ أرقام، والأرقام واحدة للنوعين
const ROOM_START = 100000
function roomNext(app) {
  const rows = arrayOf(new DynamicModel({ m: 0 }))
  app.db().newQuery("SELECT MAX(m) AS m FROM (SELECT COALESCE(MAX(num), 0) AS m FROM voice UNION ALL SELECT COALESCE(MAX(num), 0) AS m FROM rooms UNION ALL SELECT COALESCE(MAX(partyNum), 0) AS m FROM users)").all(rows)
  return Math.max(ROOM_START, (rows[0] && rows[0].m) || 0) + 1
}
module.exports.ROOM_START = ROOM_START
module.exports.roomNext = roomNext
