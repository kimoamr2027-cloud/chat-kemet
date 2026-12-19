// 🎬 الدخلات الخاصة: أدوات مشتركة (الـ routes مابتشوفش الدوال اللي برة)
const DAY = 86400000

function ceOut(app, r) {
  const lib = require(`${__hooks}/lib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const uid = r.getString("uid")
  let num = 0, uname = r.getString("uname"), until = 0, on = false
  try { const u = app.findRecordById("users", uid); num = u.getInt("num"); uname = u.getString("name") || uname } catch (_) {}
  try { const p = P.rec(app, uid); until = (lib.readJSON(p, "entries") || {})["ce-" + r.id] || 0; on = p.getString("entry") === "ce-" + r.id } catch (_) {}
  return { id: r.id, uid, uname, num, name: r.getString("name"), video: r.getString("video"), poster: r.getString("poster"), song: r.getString("song"), cfg: lib.readJSON(r, "cfg") || {}, until, on, collectionId: r.collection().id, created: r.getString("created") }
}

// بيزوّد أيام الدخلة للعضو، ولو قال «شغّلها» بتبقى الدخلة اللي شغالة
function grantDays(tx, uid, rid, days, wear) {
  const lib = require(`${__hooks}/lib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const p = P.rec(tx, uid)
  const own = lib.readJSON(p, "entries") || {}
  const k = "ce-" + rid
  own[k] = Math.max(own[k] || 0, Date.now()) + days * DAY
  p.set("entries", own)
  if (wear) p.set("entry", k)
  tx.save(p)
  return own[k]
}

// بتشيلها من حقيبة العضو (لما الأدمن يمسحها)
function revoke(tx, uid, rid) {
  const lib = require(`${__hooks}/lib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const p = P.rec(tx, uid)
  const own = lib.readJSON(p, "entries") || {}
  const k = "ce-" + rid
  delete own[k]
  p.set("entries", own)
  if (p.getString("entry") === k) p.set("entry", "")
  tx.save(p)
}

const daysOf = (v) => Math.max(1, Math.min(3650, parseInt(v, 10) || 30))

module.exports = { ceOut, grantDays, revoke, daysOf, DAY }
