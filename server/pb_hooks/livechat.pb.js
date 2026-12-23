routerAdd("POST", "/api/kemet/live/comment", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const body = e.requestInfo().body || {}
  const uid = e.auth.id
  const action = String(body.action || "")
  const id = String(body.id || "")
  if (lib.appBanned(e.app, uid)) lib.forbid("حسابك محظور")
  let commentId = ""
  // 🛡 Kemet Guard قبل الـ transaction (علشان سجل المخالفة والعقوبة يتحفظوا حتى لو التعليق اترفض)
  let guarded = null
  if (action === "send") {
    const raw = String(body.text || "").trim()
    if (raw && raw.length <= 150) guarded = lib.guard(e.app, uid, "live", raw, e.auth.getString("name"))
  }
  e.app.runInTransaction((tx) => {
    let live
    try { live = tx.findRecordById("lives", id) } catch (_) { lib.fail("اللايف مش موجود") }
    if (live.getString("status") !== "live") lib.fail("اللايف خلص")
    const host = live.getString("host")
    const moderates = host === uid || lib.isAdmin(tx, uid)
    const settings = lib.readJSON(live, "commentSettings") || {}
    if (action === "send") {
      if (settings.closed && !moderates) lib.forbid("التعليقات متوقفة")
      const now = Date.now()
      if (tx.countRecords("live_comment_mutes", $dbx.exp("liveId = {:live} AND author = {:uid} AND until > {:now}", { live: id, uid, now }))) lib.forbid("التعليق متوقف مؤقتًا لحسابك")
      if (lib.settingsOf(tx, host).blocked[uid] || lib.settingsOf(tx, uid).blocked[host]) lib.forbid("التعليقات مش متاحة ليك")
      const text = guarded === null ? "" : guarded
      if (!text || text.length > 150 || /(?:https?:\/\/|www\.|[\w-]+\.(?:com|net|org|io|dev)\b)/i.test(text)) lib.fail("التعليق غير مسموح")
      const delay = settings.slow ? 10000 : 2500
      const since = new Date(now - delay).toISOString().replace("T", " ")
      if (tx.countRecords("live_comments", $dbx.exp("liveId = {:live} AND author = {:uid} AND created > {:since}", { live: id, uid, since }))) lib.fail("استنى شوية قبل التعليق التاني")
      const rec = new Record(tx.findCollectionByNameOrId("live_comments"))
      rec.set("liveId", id)
      rec.set("author", uid)
      rec.set("authorName", e.auth.getString("name"))
      rec.set("text", text)
      tx.save(rec)
      commentId = rec.id
      return
    }
    if (!moderates) lib.forbid("للمضيف أو الإدارة فقط")
    if (action === "settings") {
      settings.closed = body.closed === true
      settings.slow = body.slow === true
    } else if (action === "unpin") {
      delete settings.pinned
    } else {
      let rec
      try { rec = tx.findRecordById("live_comments", String(body.comment || "")) } catch (_) { lib.fail("التعليق مش موجود") }
      if (rec.getString("liveId") !== id || rec.getBool("removed")) lib.fail("التعليق مش موجود")
      if (action === "pin") settings.pinned = { id: rec.id, name: rec.getString("authorName"), text: rec.getString("text") }
      else if (action === "remove") {
        if (settings.pinned?.id === rec.id) delete settings.pinned
        rec.set("text", "")
        rec.set("removed", true)
        tx.save(rec)
      } else if (action === "mute") {
        const author = rec.getString("author")
        if (author === uid || author === host || lib.isAdmin(tx, author)) lib.forbid("لا يمكن كتم العضو ده")
        let mute
        try { mute = tx.findFirstRecordByFilter("live_comment_mutes", "liveId = {:id} && author = {:author}", { id, author }) } catch (_) {}
        if (!mute) {
          mute = new Record(tx.findCollectionByNameOrId("live_comment_mutes"))
          mute.set("liveId", id)
          mute.set("author", author)
        }
        mute.set("until", Date.now() + 10 * 60000)
        tx.save(mute)
        return
      } else lib.fail("الإجراء غير صالح")
    }
    live.set("commentSettings", settings)
    tx.save(live)
  })
  return e.json(200, { ok: true, id: commentId })
}, $apis.requireAuth("users"))

cronAdd("liveProCommentRetention", "17 * * * *", () => {
  const before = new Date(Date.now() - 7 * 86400000).toISOString().replace("T", " ")
  const old = $app.findRecordsByFilter("live_comments", "created < {:before}", "created", 500, 0, { before })
  for (const rec of old) $app.delete(rec)
  const expired = $app.findRecordsByFilter("live_comment_mutes", "until < {:now}", "until", 500, 0, { now: Date.now() })
  for (const rec of expired) $app.delete(rec)
})
