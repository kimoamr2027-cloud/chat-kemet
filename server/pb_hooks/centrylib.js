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

// 🎵 توقيت الأغنية: s0 بداية (ثانية)، s1 نهاية (0 = لحد آخر الدخلة)، svol صوتها %
function songCfg(raw) {
  let c = raw
  if (typeof c === "string") { try { c = JSON.parse(c) } catch (_) { c = {} } }
  if (!c || typeof c !== "object") c = {}
  const num = (v, lo, hi, d) => { const n = Number(v); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
  const s0 = Math.round(num(c.s0, 0, 3600, 0) * 10) / 10
  let s1 = Math.round(num(c.s1, 0, 3600, 0) * 10) / 10
  if (s1 && s1 < s0 + 0.5) s1 = 0
  return { s0, s1, svol: Math.round(num(c.svol, 0, 100, 90)) }
}
function entryCfg(raw) {
  const { vgCfg } = require(`${__hooks}/vgiftlib.js`)
  return Object.assign(vgCfg(raw), songCfg(raw))
}
// رسالة مفهومة بدل «Something went wrong»
function saveErr(err) {
  const s = String(err)
  if (/song/.test(s) && /mime/.test(s)) return "نوع ملف الأغنية مش مدعوم — جرّب MP3"
  if (/song/.test(s) && /size/.test(s)) return "الأغنية كبيرة — أقصى حجم ١٥ ميجا"
  if (/video/.test(s) && /mime/.test(s)) return "نوع ملف الفيديو مش مدعوم — جرّب MP4"
  if (/video/.test(s) && /size/.test(s)) return "الفيديو كبير — أقصى حجم ٤٠ ميجا"
  return "مقدرناش نحفظ: " + s.slice(0, 160)
}

const daysOf = (v) => Math.max(1, Math.min(3650, parseInt(v, 10) || 30))

module.exports = { ceOut, grantDays, revoke, daysOf, DAY, entryCfg, saveErr }
