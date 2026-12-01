// 👑 داعم الأسبوع (أكبر واحد بعت هدايا من أول الأسبوع، من غير الأدمن والهدايا السرية)
routerAdd("GET", "/api/kemet/weektop", (e) => {
  const cached = $app.store().get("weektop")
  if (cached && Date.now() - cached.at < 5 * 60000) return e.json(200, cached.v)
  const lib = require(`${__hooks}/lib.js`)
  const ws = require(`${__hooks}/starlib.js`).weekStart()
  const rows = arrayOf(new DynamicModel({ uid: "", name: "", n: 0 }))
  e.app.db().newQuery("SELECT [[from]] AS uid, MAX(fromName) AS name, SUM(price) AS n FROM gifts WHERE created >= {:w} AND [[from]] != '' GROUP BY [[from]] ORDER BY n DESC LIMIT 5")
    .bind({ w: new Date(ws).toISOString().replace("T", " ") }).all(rows)
  const admins = lib.roles(e.app).admins
  const top = rows.find((r) => admins.indexOf(r.uid) < 0)
  const v = top ? { uid: top.uid, name: top.name, n: top.n } : {}
  $app.store().set("weektop", { at: Date.now(), v })
  return e.json(200, v)
}, $apis.requireAuth("users"))

// 💞 عدّاد الكابل: الهدايا اللي بينهم (الاتنين لبعض) من يوم الارتباط
routerAdd("GET", "/api/kemet/couple/meter", (e) => {
  const COUPLE_LEVELS = [[0, "بداية الحكاية"], [500, "ودّ"], [2000, "حب"], [10000, "عشق"], [50000, "حب أسطوري"], [200000, "خلود فرعوني"]]
  const uid = String(e.request.url.query().get("uid") || "")
  let a = null
  try { a = e.app.findRecordById("perks", uid) } catch (_) { return e.json(200, {}) }
  const b = a.getString("partner")
  if (!b) return e.json(200, {})
  const since = a.getInt("since") || 0
  const rows = arrayOf(new DynamicModel({ n: 0 }))
  e.app.db().newQuery("SELECT COALESCE(SUM(price), 0) AS n FROM gifts WHERE created >= {:s} AND ((([[from]] = {:a}) OR (by = {:a})) AND [[to]] = {:b} OR (([[from]] = {:b}) OR (by = {:b})) AND [[to]] = {:a})")
    .bind({ a: uid, b, s: new Date(since).toISOString().replace("T", " ") }).all(rows)
  const n = rows.length ? rows[0].n : 0
  let lv = 0
  while (lv + 1 < COUPLE_LEVELS.length && n >= COUPLE_LEVELS[lv + 1][0]) lv++
  const next = COUPLE_LEVELS[lv + 1]
  const from = COUPLE_LEVELS[lv][0]
  return e.json(200, { n, level: lv + 1, name: COUPLE_LEVELS[lv][1], next: next ? next[0] : 0, nextName: next ? next[1] : "", pct: next ? Math.min(100, Math.round(((n - from) / (next[0] - from)) * 100)) : 100 })
}, $apis.requireAuth("users"))
