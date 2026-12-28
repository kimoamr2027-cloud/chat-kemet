/// <reference path="../pb_data/types.d.ts" />
// 🎵 أغاني الغرفة الصوتية
// صاحب الغرفة أو الأدمن بيحمّلوا أغاني ويشغّلوها، وكل اللي في الغرفة بيسمعوها مع بعض في نفس اللحظة
// السيرفر بيحفظ «الأغنية شغالة من إمتى» وكل موبايل بيشغّلها من نفس الثانية

// حمّل أغنية (multipart: room, title, dur, file)
routerAdd("POST", "/api/kemet/voice/song", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const me = e.auth
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const v = vl.readRoom(e.app, b.room)
  if (v.rec.getString("owner") !== me.id && !lib.isAdmin(e.app, me.id)) lib.forbid("صاحب الغرفة أو الأدمن بس")
  const max = v.rec.getString("owner") ? 15 : 40
  const n = e.app.countRecords("songs", $dbx.hashExp({ room: v.rec.id }))
  if (n >= max) lib.fail(`أقصى حاجة ${max} أغنية في الغرفة — امسح واحدة الأول`)
  let files = []
  try { files = e.findUploadedFiles("file") || [] } catch (_) { files = [] }
  if (!files.length) lib.fail("اختار أغنية")
  let title = String(b.title || "").replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_]+/g, " ").trim().slice(0, 80) || "أغنية"
  if (!lib.clean(e.app, title)) title = "أغنية"
  const r = new Record(e.app.findCollectionByNameOrId("songs"))
  r.set("room", v.rec.id)
  r.set("title", title)
  r.set("file", files[0])
  r.set("dur", Math.max(0, Math.min(3600, Number(b.dur) || 0)))
  r.set("by", me.id)
  r.set("byName", me.getString("name"))
  e.app.save(r)
  return e.json(200, { id: r.id, title })
}, $apis.requireAuth("users"))

// امسح أغنية
routerAdd("POST", "/api/kemet/voice/song/delete", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const b = e.requestInfo().body || {}
  let s = null
  try { s = e.app.findRecordById("songs", String(b.id || "")) } catch (_) { lib.fail("الأغنية مش موجودة") }
  const v = vl.readRoom(e.app, s.getString("room"))
  if (v.rec.getString("owner") !== e.auth.id && !lib.isAdmin(e.app, e.auth.id)) lib.forbid()
  const m = lib.readJSON(v.rec, "music")
  if (m && m.song === s.id) { v.rec.set("music", null); e.app.save(v.rec) }
  e.app.delete(s)
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// التحكم: play (song) / pause / resume / stop / next (from)
routerAdd("POST", "/api/kemet/voice/music", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const me = e.auth
  const b = e.requestInfo().body || {}
  const v = vl.readRoom(e.app, b.room)
  if (v.rec.getString("owner") !== me.id && !lib.isAdmin(e.app, me.id)) lib.forbid("صاحب الغرفة أو الأدمن بس")
  const action = String(b.action || "")
  const m = lib.readJSON(v.rec, "music")
  const now = Date.now()
  const start = (s) => ({ song: s.id, title: s.getString("title"), file: s.getString("file"), dur: s.getFloat("dur"), at: now + 800, pos: 0, playing: true, by: me.getString("name") })
  const list = () => e.app.findRecordsByFilter("songs", "room = {:r}", "created", 100, 0, { r: v.rec.id })
  if (action === "play") {
    let s = null
    try { s = e.app.findRecordById("songs", String(b.song || "")) } catch (_) {}
    if (!s || s.getString("room") !== v.rec.id) lib.fail("الأغنية مش موجودة")
    v.rec.set("music", start(s))
  } else if (action === "pause") {
    if (!m || !m.playing) return e.json(200, { ok: true })
    m.pos = Math.max(0, (now - m.at) / 1000); m.playing = false
    v.rec.set("music", m)
  } else if (action === "resume") {
    if (!m || m.playing) return e.json(200, { ok: true })
    m.at = now + 500 - (m.pos || 0) * 1000; m.playing = true
    v.rec.set("music", m)
  } else if (action === "stop") {
    v.rec.set("music", null)
  } else if (action === "next") {
    // الأغنية خلصت (أو «اللي بعدها»): بنشغّل اللي بعدها في القايمة — مرة واحدة بس لو كذا حد بعت
    if (!m || (b.from && m.song !== b.from)) return e.json(200, { ok: true, skipped: true })
    const all = list()
    if (!all.length) { v.rec.set("music", null) } else {
      const i = all.findIndex((s) => s.id === m.song)
      v.rec.set("music", start(all[(i + 1) % all.length]))
    }
  } else lib.fail("حركة غلط")
  e.app.save(v.rec)
  return e.json(200, { ok: true, now })
}, $apis.requireAuth("users"))

// الغرفة اتقفلت/اتمسحت: أغانيها تتمسح (والملفات من السيرفر)
onRecordAfterDeleteSuccess((e) => {
  try {
    for (const s of e.app.findRecordsByFilter("songs", "room = {:r}", "", 200, 0, { r: e.record.id })) { try { e.app.delete(s) } catch (_) {} }
  } catch (err) { console.log("songs cleanup: " + err) }
  e.next()
}, "voice")
