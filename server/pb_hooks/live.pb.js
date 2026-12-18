/// <reference path="../pb_data/types.d.ts" />
// 🔴 اللايف بالفيديو (LiveKit نفسه بتاع الغرفة الصوتية — غرفة LiveKit اسمها live_رقم اللايف)
// أي عضو مسجّل: سنه ١٨ أو أكتر + حسابه عدّى ٣ أيام + مش ممنوع من اللايف + وافق على القواعد. ٥ لايفات بالكتير في نفس الوقت
routerAdd("POST", "/api/kemet/live/start", (e) => {
  const KEMET_LIVE_MAX = 5
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const me = e.app.findRecordById("users", e.auth.id)
  const admin = lib.isAdmin(e.app, me.id)
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  if (!vl.secret() || !vl.publicUrl()) return e.json(503, { message: "اللايف لسه بيتجهّز على السيرفر" })
  if (!admin) {
    if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تفتح لايف")
    if (!(me.getInt("age") >= 18)) lib.forbid("اللايف لـ 18 سنة وفوق (اكتب سنك في بياناتك من حسابي)")
    const days = Math.ceil((3 * 86400000 - (Date.now() - new Date(me.getString("created").replace(" ", "T")).getTime())) / 86400000)
    if (days > 0) lib.forbid("اللايف للحسابات اللي عدّى عليها 3 أيام — فاضلك " + days + (days === 1 ? " يوم" : " أيام"))
    const ban = me.getFloat("liveBan")
    if (ban > Date.now()) lib.forbid(ban > Date.now() + 365 * 86400000 ? "انت ممنوع من اللايف" : "انت ممنوع من اللايف لحد " + require(`${__hooks}/cairo.js`).local(ban).toISOString().slice(11, 16) + " بسبب البلاغات")
    if (!me.getBool("livePledge")) {
      if (!(e.requestInfo().body || {}).pledge) lib.fail("لازم توافق على قواعد اللايف الأول")
      me.set("livePledge", true); e.app.saveNoValidate(me)
    }
  }
  const title = String((e.requestInfo().body || {}).title || "").trim().slice(0, 60)
  const CATS = ["chat", "music", "games", "talent", "other"]
  const cat = CATS.indexOf((e.requestInfo().body || {}).cat) >= 0 ? (e.requestInfo().body || {}).cat : "chat"
  if (title && !lib.clean(e.app, title)) lib.fail("العنوان فيه كلمة ممنوعة")
  let rec = null
  let created = false
  e.app.runInTransaction((tx) => {
    try { rec = tx.findFirstRecordByFilter("lives", "host = {:u} && status = 'live'", { u: me.id }) } catch (_) {}
    if (!rec) {
      if (tx.countRecords("lives", $dbx.hashExp({ status: "live" })) >= KEMET_LIVE_MAX) lib.fail("فيه " + KEMET_LIVE_MAX + " لايفات شغالين دلوقتي، استنى شوية")
      rec = new Record(tx.findCollectionByNameOrId("lives"))
      rec.set("host", me.id); rec.set("hostName", me.getString("name")); rec.set("title", title || ("لايف " + me.getString("name")))
      rec.set("cat", cat); rec.set("fresh", tx.countRecords("lives", $dbx.hashExp({ host: me.id })) < 3)
      rec.set("status", "live"); rec.set("viewers", 0); rec.set("startAt", Date.now()); rec.set("endAt", 0); rec.set("seenAt", Date.now())
      tx.save(rec)
      created = true
    }
  })
  // 👥 المتابعين: «فلان بدأ لايف»
  if (created) try { require(`${__hooks}/followlib.js`).notify(e.app, [me.id], me.id, me.getString("name"), "flive", "ادخل اتفرج دلوقتي", "/live/" + rec.id, "🔴 " + me.getString("name") + " بدأ لايف") } catch (err) { console.log("follow notify: " + err) }
  return e.json(200, { id: rec.id, url: vl.publicUrl(), token: vl.token(me.id, me.getString("name"), "live_" + rec.id, true) })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/live/join", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const me = e.auth
  if (!me.getString("name")) lib.forbid("كمّل بياناتك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  let rec
  try { rec = e.app.findRecordById("lives", String((e.requestInfo().body || {}).id || "")) } catch (_) { lib.fail("اللايف مش موجود") }
  if (rec.getString("status") !== "live") lib.fail("اللايف خلص")
  if (!vl.secret() || !vl.publicUrl()) return e.json(503, { message: "اللايف لسه بيتجهّز على السيرفر" })
  const host = rec.getString("host") === me.id
  const guest = (lib.readJSON(rec, "guests") || []).find((g) => g.uid === me.id)
  return e.json(200, { id: rec.id, host, guest: !!guest, hostId: rec.getString("host"), url: vl.publicUrl(), token: vl.token(me.id, me.getString("name"), "live_" + rec.id, host || !!guest, !host && guest?.mode === "audio" ? ["microphone"] : undefined) })
}, $apis.requireAuth("users"))

// 🙋 ضيوف اللايف
// ask/cancel: المتفرج يطلب يطلع أو يلغي — accept/reject: المضيف — kick: المضيف أو الأدمن — leave: الضيف ينزل
routerAdd("POST", "/api/kemet/live/guest", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const GUESTS_MAX = 3
  const me = e.app.findRecordById("users", e.auth.id)
  const b = e.requestInfo().body || {}
  const action = String(b.action || "")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  let rec, guests, asks, room
  const after = []
  e.app.runInTransaction((tx) => {
    try { rec = tx.findRecordById("lives", String(b.id || "")) } catch (_) { lib.fail("اللايف مش موجود") }
    if (rec.getString("status") !== "live") lib.fail("اللايف خلص")
    const host = rec.getString("host")
    const iHost = host === me.id
    const admin = lib.isAdmin(tx, me.id)
    guests = lib.readJSON(rec, "guests") || []
    asks = lib.readJSON(rec, "asks") || {}
    room = "live_" + rec.id
    if (action === "ask") {
      if (iHost) lib.fail("انت صاحب اللايف 😄")
      if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تطلع لايف")
      if (!(me.getInt("age") >= 18)) lib.forbid("الطلوع في اللايف لـ 18 سنة وفوق (اكتب سنك في بياناتك من حسابي)")
      if (me.getFloat("liveBan") > Date.now()) lib.forbid("انت ممنوع من اللايف")
      if (guests.some((g) => g.uid === me.id)) lib.fail("انت طالع فعلًا")
      try { if (require(`${__hooks}/pklib.js`).activeLive(tx, rec.id)) lib.fail("فيه تحدي شغال دلوقتي، اطلب بعد ما يخلص") } catch (err) { if (String(err).indexOf("تحدي") >= 0) throw err }
      if (guests.length >= GUESTS_MAX) lib.fail("الأماكن مليانة (" + GUESTS_MAX + " ضيوف) — استنى حد ينزل")
      if (Object.keys(asks).length >= 30 && !asks[me.id]) lib.fail("فيه طلبات كتير، جرب كمان شوية")
      if (b.mode !== undefined && !["audio", "video"].includes(b.mode)) lib.fail("نوع الطلب غير صالح")
      asks[me.id] = { name: me.getString("name"), at: Date.now(), mode: b.mode === "audio" ? "audio" : "video" }
    } else if (action === "cancel") {
      delete asks[me.id]
    } else if (action === "leave") {
      if (!guests.some((g) => g.uid === me.id)) return
      guests = guests.filter((g) => g.uid !== me.id)
      after.push([me.id, false])
    } else {
      const target = String(b.uid || "")
      if (action === "kick") {
        if (!iHost && !admin) lib.forbid()
        if (!guests.some((g) => g.uid === target)) lib.fail("العضو مش ضيف في اللايف")
        guests = guests.filter((g) => g.uid !== target)
        after.push([target, false])
      } else {
        if (!iHost) lib.forbid("للمضيف بس")
        if (action === "accept") {
          if (!asks[target]) lib.fail("الطلب ده اتلغى")
          if (guests.length >= GUESTS_MAX) lib.fail("عندك " + GUESTS_MAX + " ضيوف، نزّل حد الأول")
          try { if (require(`${__hooks}/pklib.js`).activeLive(tx, rec.id)) lib.fail("فيه تحدي شغال دلوقتي") } catch (err) { if (String(err).indexOf("تحدي") >= 0) throw err }
          if (lib.appBanned(tx, target)) lib.forbid("الحساب محظور")
          const mode = asks[target].mode === "audio" ? "audio" : "video"
          guests.push({ uid: target, name: asks[target].name, at: Date.now(), mode })
          delete asks[target]
          after.push([target, true, mode === "audio" ? [2] : undefined])
        } else if (action === "reject") {
          delete asks[target]
        } else lib.fail("حركة غلط")
      }
    }
    rec.set("guests", guests); rec.set("asks", asks)
    tx.save(rec)
  })
  for (const [uid, on, sources] of after) { try { vl.setPublish(room, uid, on, sources) } catch (_) {} }
  return e.json(200, { ok: true, guests, asks })
}, $apis.requireAuth("users"))

// قفل اللايف: صاحبه أو الأدمن (والأدمن بيقفله عند الكل على طول)
routerAdd("POST", "/api/kemet/live/end", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  let rec
  try { rec = e.app.findRecordById("lives", String((e.requestInfo().body || {}).id || "")) } catch (_) { lib.fail("اللايف مش موجود") }
  const admin = lib.isAdmin(e.app, e.auth.id) || require(`${__hooks}/voicelib.js`).isRoyal(e.app, e.auth.id) || require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "live")
  if (rec.getString("host") !== e.auth.id && !admin) lib.forbid()
  if (rec.getString("status") === "live") {
    rec.set("status", "ended"); rec.set("endAt", Date.now()); rec.set("endedBy", e.auth.id)
    e.app.save(rec)
    vl.call("DeleteRoom", { room: "live_" + rec.id })
    // لو كان في تحدي: يخلص على طول
    try { const K = require(`${__hooks}/pklib.js`); const p = K.activeLive(e.app, rec.id); if (p) { if (p.getString("status") === "live") K.finish(e.app, p); else { p.set("status", "off"); e.app.save(p) } } } catch (_) {}
  }
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// الأدمن: يمنع عضو من اللايف (على طول) أو يرجّعهوله
routerAdd("POST", "/api/kemet/live/ban", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "live")) lib.forbid("للأدمن بس")
  const b = e.requestInfo().body || {}
  const u = e.app.findRecordById("users", String(b.uid || ""))
  u.set("liveBan", b.on ? 9e15 : 0); e.app.saveNoValidate(u)
  if (b.on) {
    try {
      const r = e.app.findFirstRecordByFilter("lives", "host = {:u} && status = 'live'", { u: u.id })
      r.set("status", "ended"); r.set("endAt", Date.now()); r.set("endedBy", e.auth.id); e.app.save(r)
      require(`${__hooks}/voicelib.js`).call("DeleteRoom", { room: "live_" + r.id })
    } catch (_) {}
  }
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
// الممنوعين من اللايف دلوقتي
routerAdd("GET", "/api/kemet/live/banned", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "live")) lib.forbid("للأدمن بس")
  return e.json(200, e.app.findRecordsByFilter("users", "liveBan > {:n}", "name", 200, 0, { n: Date.now() }).map((u) => ({ uid: u.id, name: u.getString("name"), until: u.getFloat("liveBan") })))
}, $apis.requireAuth("users"))

// 🚩 بلاغ عن لايف: ٣ أعضاء مختلفين = اللايف يتقفل وصاحبه يتمنع من اللايف ٢٤ ساعة
routerAdd("POST", "/api/kemet/live/report", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const me = e.auth
  let rec
  try { rec = e.app.findRecordById("lives", String((e.requestInfo().body || {}).id || "")) } catch (_) { lib.fail("اللايف مش موجود") }
  const host = rec.getString("host")
  if (host === me.id) lib.fail("ده اللايف بتاعك 😄")
  const key = "live:" + rec.id
  if (e.app.countRecords("reports", $dbx.exp("reporter = {:u} AND chatId = {:k}", { u: me.id, k: key })) > 0) return e.json(200, { ok: true, ended: false })
  const r = new Record(e.app.findCollectionByNameOrId("reports"))
  r.set("reporter", me.id); r.set("reported", host); r.set("reportedName", rec.getString("hostName"))
  r.set("reason", "لايف مش لائق"); r.set("chatId", key)
  e.app.save(r)
  // البلاغات من الأعضاء المسجّلين بس هي اللي بتقفل اللايف
  const rows = arrayOf(new DynamicModel({ n: 0 }))
  e.app.db().newQuery("SELECT COUNT(DISTINCT r.reporter) AS n FROM reports r JOIN users u ON u.id = r.reporter WHERE r.chatId = {:k} AND u.guest = 0").bind({ k: key }).all(rows)
  let ended = false
  if (rows.length && rows[0].n >= 3 && rec.getString("status") === "live") {
    rec.set("status", "ended"); rec.set("endAt", Date.now()); rec.set("endedBy", "reports"); e.app.save(rec)
    try { vl.call("DeleteRoom", { room: "live_" + rec.id }) } catch (_) {}
    try { const K = require(`${__hooks}/pklib.js`); const p = K.activeLive(e.app, rec.id); if (p && p.getString("status") === "live") K.finish(e.app, p) } catch (_) {}
    try {
      const u = e.app.findRecordById("users", host)
      if (!lib.isAdmin(e.app, host) && u.getFloat("liveBan") < Date.now() + 86400000) { u.set("liveBan", Date.now() + 86400000); e.app.saveNoValidate(u) }
    } catch (_) {}
    ended = true
  }
  return e.json(200, { ok: true, ended })
}, $apis.requireAuth("users"))

// كل دقيقة: عدد المتفرجين، واللايف اللي صاحبه مشي من أكتر من دقيقتين بيتقفل
cronAdd("kemetLives", "* * * * *", () => {
  try {
    const vl = require(`${__hooks}/voicelib.js`)
    const lib = require(`${__hooks}/lib.js`)
    const audience = require(`${__hooks}/liveaudiencelib.js`)
    for (const active of $app.findRecordsByFilter("lives", "status = 'live'", "", 20, 0)) {
      const room = "live_" + active.id
      const result = vl.call("ListParticipants", { room })
      if (!result) continue
      const participants = result.participants || []
      let ended = false
      $app.runInTransaction((tx) => {
        const r = tx.findRecordById("lives", active.id)
        if (r.getString("status") !== "live") return
        const now = Date.now()
        const host = r.getString("host")
        const hostIn = participants.some((participant) => participant.identity === host)
        if (hostIn) r.set("seenAt", now)
        const sample = audience.measure(lib.readJSON(r, "audienceStats"), participants, host, lib.readJSON(r, "guests") || [], now)
        r.set("viewers", sample.audience)
        r.set("audienceStats", sample.stats)
        if (!hostIn && now - r.getInt("seenAt") > 120000) {
          r.set("status", "ended")
          r.set("endAt", now)
          r.set("endedBy", "auto")
          ended = true
        }
        tx.save(r)
      })
      if (ended) {
        vl.call("DeleteRoom", { room })
        try { const K = require(`${__hooks}/pklib.js`); const p = K.activeLive($app, active.id); if (p && p.getString("status") === "live") K.finish($app, p) } catch (_) {}
      }
    }
  } catch (err) { console.log("lives cron failed: " + err) }
})

routerAdd("POST", "/api/kemet/live/goal", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const stats = require(`${__hooks}/livestatslib.js`)
  if (lib.appBanned(e.app, e.auth.id)) lib.forbid("حسابك محظور")
  const body = e.requestInfo().body || {}
  const id = String(body.id || "")
  const clear = body.clear === true
  const name = String(body.name || "").trim()
  const target = body.target
  const type = body.type
  if (!clear && (!name || name.length > 60 || !lib.clean(e.app, name) || !Number.isInteger(target) || target < 1 || target > 100000000 || !["gifts", "points"].includes(type))) lib.fail("راجع بيانات هدف الدعم")
  e.app.runInTransaction((tx) => {
    let rec
    try { rec = tx.findRecordById("lives", id) } catch (_) { lib.fail("اللايف مش موجود") }
    if (rec.getString("host") !== e.auth.id) lib.forbid("المضيف بس يقدر يغيّر الهدف")
    if (rec.getString("status") !== "live") lib.fail("اللايف خلص")
    const goal = clear ? null : { name, target, type, baseline: stats.totals(tx, rec)[type], revision: $security.randomString(16) }
    rec.set("supportGoal", goal)
    tx.save(rec)
  })
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/live/stats", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const stats = require(`${__hooks}/livestatslib.js`)
  if (lib.appBanned(e.app, e.auth.id)) lib.forbid("حسابك محظور")
  let rec
  try { rec = e.app.findRecordById("lives", e.request.url.query().get("id")) } catch (_) { lib.fail("اللايف مش موجود") }
  const goal = lib.readJSON(rec, "supportGoal")
  const isHost = rec.getString("host") === e.auth.id
  const ended = rec.getString("status") === "ended"
  const totals = goal || (ended && isHost) ? stats.totals(e.app, rec) : null
  const progress = goal ? { revision: goal.revision, current: Math.max(0, totals[goal.type] - goal.baseline) } : null
  const sampled = lib.readJSON(rec, "audienceStats")
  const summary = ended && isHost ? {
    ...totals,
    duration: Math.max(0, rec.getInt("endAt") - rec.getInt("startAt")),
    audience: sampled?.samples ? { peak: sampled.peak, average: sampled.total / sampled.samples, samples: sampled.samples } : null,
  } : null
  return e.json(200, { progress, summary })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/live/levels", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const uid = e.auth.id
  if (lib.appBanned(e.app, uid)) lib.forbid("حسابك محظور")
  const host = String(e.request.url.query().get("host") || uid)
  if (lib.settingsOf(e.app, host).blocked[uid] || lib.settingsOf(e.app, uid).blocked[host]) lib.forbid("المستوى غير متاح")
  return e.json(200, require(`${__hooks}/liveaudiencelib.js`).levels(e.app, host, uid))
}, $apis.requireAuth("users"))
