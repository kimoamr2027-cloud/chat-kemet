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

// 🎵 أغنية البروفايل: العضو يحمّل أغنية، واللي بيزور بروفايله يسمع منها ١٥ ثانية (من الثانية اللي هو اختارها)
routerAdd("POST", "/api/kemet/profile/song", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const me = e.auth
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  const b = e.requestInfo().body || {}
  let files = []
  try { files = e.findUploadedFiles("file") || [] } catch (_) { files = [] }
  let r = null
  try { r = e.app.findRecordById("psongs", me.id) } catch (_) {}
  if (!r) {
    if (!files.length) lib.fail("اختار أغنية")
    r = new Record(e.app.findCollectionByNameOrId("psongs"))
    r.set("id", me.id)
  }
  if (files.length) {
    let title = String(b.title || "").replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_]+/g, " ").trim().slice(0, 80) || "أغنيتي"
    if (!lib.clean(e.app, title)) title = "أغنيتي"
    r.set("title", title)
    r.set("file", files[0])
  }
  r.set("start", Math.max(0, Math.min(1200, parseInt(b.start, 10) || 0)))
  e.app.save(r)
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/profile/song/delete", (e) => {
  try { e.app.delete(e.app.findRecordById("psongs", e.auth.id)) } catch (_) {}
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// 🏆 أنشط الرومات الأسبوع ده (بالهدايا اللي اتبعتت فيها)
routerAdd("GET", "/api/kemet/rooms/weektop", (e) => {
  const cached = $app.store().get("roomsweektop2")
  if (cached && Date.now() - cached.at < 10 * 60000) return e.json(200, cached.v)
  const ws = require(`${__hooks}/starlib.js`).weekStart()
  const rows = arrayOf(new DynamicModel({ id: "", name: "", cover: "", n: 0 }))
  e.app.db().newQuery("SELECT g.room AS id, MAX(v.name) AS name, MAX(v.cover) AS cover, SUM(g.price) AS n FROM gifts g JOIN voice v ON v.id = g.room WHERE g.created >= {:w} GROUP BY g.room ORDER BY n DESC LIMIT 3")
    .bind({ w: new Date(ws).toISOString().replace("T", " ") }).all(rows)
  const v = rows.filter((r) => r.n > 0).map((r, i) => ({ id: r.id, name: r.name, cover: r.cover, n: r.n, rank: i + 1 }))
  $app.store().set("roomsweektop2", { at: Date.now(), v })
  return e.json(200, v)
}, $apis.requireAuth("users"))

// ⭐ رسالة في غرفة دردشة = نقطة مستوى
onRecordAfterCreateSuccess((e) => {
  try { require(`${__hooks}/levellib.js`).add(e.app, e.record.getString("uid"), 1, true) } catch (_) {}
  e.next()
}, "messages")

// ⭐ مستويات مجموعة أعضاء مرة واحدة: ?ids=a,b,c → { uid: xp }
routerAdd("GET", "/api/kemet/levels", (e) => {
  const ids = String(e.request.url.query().get("ids") || "").split(",").map((x) => x.trim()).filter((x) => /^[A-Za-z0-9_-]{1,64}$/.test(x)).slice(0, 100)
  const out = {}
  if (!ids.length) return e.json(200, out)
  const ph = ids.map((_, i) => "{:i" + i + "}").join(",")
  const params = {}
  ids.forEach((x, i) => { params["i" + i] = x })
  const rows = arrayOf(new DynamicModel({ id: "", xp: 0 }))
  e.app.db().newQuery("SELECT id, xp FROM levels WHERE id IN (" + ph + ")").bind(params).all(rows)
  for (const r of rows) out[r.id] = r.xp
  return e.json(200, out)
}, $apis.requireAuth("users"))

// حساب المستوى من المعاملات المسجلة، بما فيها المعاملات القديمة.
routerAdd("GET", "/api/kemet/my-level-tracks", (e) => {
  const uid = String(e.request.url.query().get("uid") || e.auth.id)
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(uid)) throw new BadRequestError("Invalid member ID")
  const rows = arrayOf(new DynamicModel({ wealth: 0, charm: 0 }))
  e.app.db().newQuery(`
    SELECT
      (SELECT COALESCE(SUM(-amount), 0) FROM coinlog WHERE owner = {:uid} AND amount < 0) AS wealth,
      (SELECT COALESCE(SUM(price), 0) FROM gifts
        WHERE "to" = {:uid} AND COALESCE(NULLIF("by", ''), "from", '') != {:uid} AND price > 0) AS charm
  `).bind({ uid }).all(rows)
  if (uid !== e.auth.id) {
    const level = (xp) => Math.min(150, Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1)
    return e.json(200, { wealthLevel: level(rows[0].wealth), charmLevel: level(rows[0].charm) })
  }
  return e.json(200, rows[0])
}, $apis.requireAuth("users"))

// 💰✨ مستوى الثروة والسحر لمجموعة أعضاء مرة واحدة (للشارات جنب الأسامي): ?ids=a,b,c → { uid: [ثروة، سحر] }
// النتيجة بتتحفظ في الذاكرة ٥ دقايق لكل عضو علشان الحسبة ماتتكررش
routerAdd("GET", "/api/kemet/level-tracks", (e) => {
  const ids = String(e.request.url.query().get("ids") || "").split(",").map((x) => x.trim()).filter((x) => /^[A-Za-z0-9_-]{1,64}$/.test(x)).slice(0, 50)
  const R = require(`${__hooks}/rewardslib.js`)
  const out = {}, now = Date.now()
  for (const id of ids) {
    const k = "ltr:" + id
    const c = e.app.store().get(k)
    if (c && now - c.at < 300000) { out[id] = c.v; continue }
    const t = R.tracks(e.app, id)
    const v = [t.wealthLevel, t.charmLevel]
    e.app.store().set(k, { at: now, v })
    out[id] = v
  }
  return e.json(200, out)
}, $apis.requireAuth("users"))
