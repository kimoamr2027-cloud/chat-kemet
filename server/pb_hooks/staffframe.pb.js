/// <reference path="../pb_data/types.d.ts" />
// 🎖 إطارات الفريق: الأدمن الكامل أو المالك بس بيدّي/بيشيل إطار فريق لعضو بعينه.
// الإطار نفسه قطعة من استوديو «قطع VIP» (مستوى 0 + staff). مفيش كوينز ولا بيع، والإطار مابيدّيش أي صلاحية.

// القائمة + الإطارات اللي مع العضو
routerAdd("GET", "/api/kemet/admin/staffframe", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  if (!lib.isAdmin(e.app, e.auth.id) && !O.isOwner(e.app, e.auth.id)) lib.forbid()
  const uid = String(e.request.url.query().get("uid") || "")
  const list = e.app.findRecordsByFilter("vip_art", "level = 0 && status = 'published' && piece = 'frame'", "name", 100, 0)
    .filter((r) => (lib.readJSON(r, "cfg") || {}).staff)
    .map((r) => ({ id: "ca-" + r.id, name: r.getString("name"), poster: r.getString("poster") || r.getString("art"), rid: r.id, collectionId: r.collection().id }))
  let has = {}, worn = ""
  if (uid) {
    try {
      const P = require(`${__hooks}/perkslib.js`)
      const u = P.rec(e.app, uid)
      const own = lib.readJSON(u, "frames") || {}, now = Date.now()
      for (const it of list) if (own[it.id] > now) has[it.id] = own[it.id]
      worn = u.getString("frame")
    } catch (_) {}
  }
  return e.json(200, { list, has, worn })
}, $apis.requireAuth("users"))

// action: give (days 1–3650) / take
routerAdd("POST", "/api/kemet/admin/staffframe", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  const R = require(`${__hooks}/rewardslib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  if (!lib.isAdmin(e.app, e.auth.id) && !O.isOwner(e.app, e.auth.id)) lib.forbid()
  const b = e.requestInfo().body || {}
  const action = String(b.action || ""), fid = String(b.id || "")
  let u
  try { u = e.app.findRecordById("users", String(b.uid || "")) } catch (_) { lib.fail("العضو مش موجود") }
  if (u.getBool("guest")) lib.fail("العضو لسه زائر")
  let art
  try { art = e.app.findRecordById("vip_art", fid.replace(/^ca-/, "")) } catch (_) { lib.fail("الإطار مش موجود") }
  if (!/^ca-/.test(fid) || art.getInt("level") !== 0 || art.getString("piece") !== "frame" || art.getString("status") !== "published" || !(lib.readJSON(art, "cfg") || {}).staff) lib.fail("ده مش إطار فريق منشور")
  const name = art.getString("name") || "إطار فريق", tag = "ID " + u.getInt("num")
  if (action === "give") {
    const days = Math.max(1, Math.min(3650, parseInt(b.days, 10) || 30))
    e.app.runInTransaction((tx) => { R.grant(tx, u.id, [{ kind: "frame", id: fid, days }]) })
    O.audit(e.app, e.auth.id, "team", "إدّى إطار الفريق «" + name + "» لـ " + u.getString("name") + " (" + days + " يوم)", tag, { id: fid, days })
    try { P.giftNotify(e.app, e.auth, u, "إطار «" + name + "» 🎖", days) } catch (_) {}
  } else if (action === "take") {
    e.app.runInTransaction((tx) => {
      const r = P.rec(tx, u.id)
      const own = lib.readJSON(r, "frames") || {}
      if (!own[fid]) lib.fail("العضو مامعهوش الإطار ده")
      delete own[fid]
      r.set("frames", own)
      if (r.getString("frame") === fid) r.set("frame", "")
      tx.save(r)
    })
    O.audit(e.app, e.auth.id, "team", "شال إطار الفريق «" + name + "» من " + u.getString("name"), tag, { id: fid })
  } else lib.fail("حركة غلط")
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
