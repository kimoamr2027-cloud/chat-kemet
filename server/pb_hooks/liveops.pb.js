routerAdd("GET", "/api/kemet/live/operations", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "liveops") || lib.appBanned(e.app, e.auth.id)) lib.forbid("للإدارة فقط")
  const sessions = e.app.findRecordsByFilter("lives", "status = 'ended'", "-endAt", 15, 0)
  const recent = sessions.map((rec) => {
    const reports = new DynamicModel({ total: 0 })
    e.app.db().newQuery("SELECT COUNT(DISTINCT reporter) AS total FROM reports WHERE chatId = {:key}")
      .bind({ key: "live:" + rec.id }).one(reports)
    const sample = lib.readJSON(rec, "audienceStats")
    const endedBy = rec.getString("endedBy")
    return {
      id: rec.id, title: rec.getString("title"), hostName: rec.getString("hostName"),
      endAt: rec.getInt("endAt"), duration: Math.max(0, rec.getInt("endAt") - rec.getInt("startAt")),
      reason: ["reports", "auto"].includes(endedBy) ? endedBy : endedBy === rec.getString("host") ? "host" : "other",
      reports: reports.total, peak: sample?.samples ? sample.peak : null,
    }
  })
  return e.json(200, { recent })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/live/history", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (lib.appBanned(e.app, e.auth.id)) lib.forbid("حسابك محظور")
  const sessions = e.app.findRecordsByFilter("lives", "status = 'ended' && host = {:host}", "-endAt", 20, 0, { host: e.auth.id })
  return e.json(200, { history: sessions.map((rec) => ({
    id: rec.id, title: rec.getString("title"), endAt: rec.getInt("endAt"),
    duration: Math.max(0, rec.getInt("endAt") - rec.getInt("startAt")),
  })) })
}, $apis.requireAuth("users"))
