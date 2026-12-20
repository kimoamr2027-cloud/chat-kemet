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

// 🧩 الرفع على حتت صغيرة: بعض الشبكات بتقطع الطلب الكبير، فالملف بيترفع حتة حتة (كل حتة ~٢٥٦ك)
// والحتت بتتجمع على السيرفر في ملف واحد وقت «ادّي»/«احفظ» — وبعدها بتتمسح
const UP_MAX_PARTS = 400, UP_PART_MAX = 1 << 20
function upRoot(app) { return app.dataDir() + "/centry_up" }
function upDir(app, uid, up) {
  if (!/^[a-z0-9]{8,32}$/.test(String(up || ""))) throw new Error("bad upload id")
  return upRoot(app) + "/" + uid + "_" + up
}
// حفظ حتة: الحتة رقم i من الرفع up
function savePart(app, uid, up, i, file) {
  const n = parseInt(i, 10)
  if (!(n >= 0 && n < UP_MAX_PARTS)) throw new Error("bad part")
  if (!file || file.size > UP_PART_MAX) throw new Error("bad part size")
  const dir = upDir(app, uid, up)
  if (n === 0) {
    // أول حتة: نمسح أي رفع متساب من أكتر من ساعتين (من أي أدمن)
    try {
      const now = Date.now() / 1000
      for (const d of $os.readDir(upRoot(app))) { try { if (now - d.info().modTime().unix() > 7200) $os.removeAll(upRoot(app) + "/" + d.name()) } catch (_) {} }
    } catch (_) {}
  }
  $os.mkdirAll(dir, 493)
  const rc = file.reader.open()
  try { $os.writeFile(dir + "/" + ("00000" + n).slice(-5), toBytes(rc, UP_PART_MAX + 1), 420) } finally { rc.close() }
}
// تجميع الحتت في ملف واحد (name = اسم الملف بامتداده) — بيرجع ملف جاهز للحفظ
function joinParts(app, uid, up, name, parts) {
  const dir = upDir(app, uid, up)
  const n = parseInt(parts, 10)
  if (!(n > 0 && n <= UP_MAX_PARTS)) throw new Error("bad parts")
  for (let i = 0; i < n; i++) { try { $os.stat(dir + "/" + ("00000" + i).slice(-5)) } catch (_) { throw new Error("missing part " + i) } }
  // اسم الملف = نوعه (video/song) + الامتداد — وPocketBase بيزود عليه حروف عشوائية لوحده
  const kind = /^song/.test(String(name || "")) ? "song" : "video"
  const ext = (String(name || "").match(/\.([A-Za-z0-9]{1,5})$/) || [, kind === "song" ? "wav" : "mp4"])[1].toLowerCase()
  const safe = kind + "." + ext
  $os.cmd("sh", "-c", 'cd "$1" && cat [0-9][0-9][0-9][0-9][0-9] > "$2"', "sh", dir, safe).run()
  return $filesystem.fileFromPath(dir + "/" + safe)
}
function dropUpload(app, uid, up) { try { $os.removeAll(upDir(app, uid, up)) } catch (_) {} }

module.exports = { ceOut, grantDays, revoke, daysOf, DAY, entryCfg, saveErr, savePart, joinParts, dropUpload }
