// 🎙 الحفلات + 🎉 الغرف الحية + 🏆 لوحة الشرف + البانرات
const iso = (ms) => new Date(ms).toISOString().replace("T", " ")
const BOTS = ["kemetbot", "nefertari"]
const PARTY_MAX = 40 // أقصى عدد حفلات مفتوحة في نفس الوقت
const PARTY_IDLE_DAYS = 3 // الحفلة اللي فضيت 3 أيام بتتقفل لوحدها
const PARTY_MIN_DAYS = 0 // اتلغى: أي عضو مسجّل يفتح حفلة على طول
const ARENA_EVENT_TYPES = ["general", "agency", "room-gifts", "couples"]
const BANNER_COLORS = ["gold", "purple", "blue", "green", "red", "night"]

// بداية اليوم بتوقيت مصر
function dayStart() { return require(`${__hooks}/cairo.js`).todayStart() }
function since(period) { return period === "week" ? require(`${__hooks}/starlib.js`).weekStart() : dayStart() }
// 🏆 حدود فترة لوحة الشرف [from, to): النهارده / الأسبوع / الشهر / الشهر اللي فات (بتوقيت مصر)
function honorRange(period, now) {
  const C = require(`${__hooks}/cairo.js`)
  now = now || Date.now()
  const far = now + 86400000
  if (period === "month") return [C.monthStart(now), far]
  if (period === "lastmonth") { const m = C.monthStart(now); return [C.monthStart(m - 86400000), m] }
  return [since(period), far]
}

// مين موجود في كل غرفة كتابة دلوقتي (العدد + أحدث ٤)
function liveRooms(app) {
  const rows = arrayOf(new DynamicModel({ id: "", room: "", name: "" }))
  app.db().newQuery("SELECT p.id AS id, p.room AS room, COALESCE(u.name, '') AS name FROM presence p LEFT JOIN users u ON u.id = p.id WHERE p.room != '' AND p.roomAt >= {:c} AND p.id NOT IN ('kemetbot', 'nefertari') ORDER BY p.roomAt DESC LIMIT 2000")
    .bind({ c: iso(Date.now() - 5 * 60000) }).all(rows)
  const out = {}
  for (const r of rows) {
    const x = out[r.room] || (out[r.room] = { n: 0, faces: [] })
    x.n++
    if (x.faces.length < 4 && r.name) x.faces.push({ uid: r.id, name: r.name })
  }
  return out
}

// لوحة الشرف: الأغنى (بعتوا هدايا) + النجوم (استلموا) + أنشط الغرف
function honor(app, period) {
  const r = honorRange(period)
  const a = iso(r[0]), b = iso(r[1])
  const q = (sql, model) => { const rows = arrayOf(new DynamicModel(model)); app.db().newQuery(sql).bind({ a, b }).all(rows); return rows }
  const givers = q("SELECT [[from]] AS uid, MAX(fromName) AS name, SUM(price) AS n FROM gifts WHERE created >= {:a} AND created < {:b} AND [[from]] != '' GROUP BY [[from]] ORDER BY n DESC LIMIT 20", { uid: "", name: "", n: 0 })
  const takers = q("SELECT [[to]] AS uid, MAX(toName) AS name, SUM(price) AS n FROM gifts WHERE created >= {:a} AND created < {:b} AND [[to]] != '' GROUP BY [[to]] ORDER BY n DESC LIMIT 20", { uid: "", name: "", n: 0 })
  const rooms = q("SELECT m.room AS id, r.name AS name, r.photo AS photo, COUNT(*) AS n FROM messages m JOIN rooms r ON r.id = m.room WHERE m.created >= {:a} AND m.created < {:b} AND m.uid NOT IN ('kemetbot', 'nefertari') AND r.hidden = 0 GROUP BY m.room ORDER BY n DESC LIMIT 10", { id: "", name: "", photo: "", n: 0 })
  const voice = q("SELECT g.room AS id, v.name AS name, '' AS photo, SUM(g.price) AS n FROM gifts g JOIN voice v ON v.id = g.room WHERE g.created >= {:a} AND g.created < {:b} GROUP BY g.room ORDER BY n DESC LIMIT 10", { id: "", name: "", photo: "", n: 0 })
  // 💞 أعلى ثنائي (مرتبطين couple) في الهدايا اللي بينهم في الفترة دي — قراية بس
  const couples = q("SELECT p.id AS a, COALESCE(ua.name, '') AS aName, p.partner AS b, COALESCE(ub.name, p.partnerName) AS bName, SUM(g.price) AS n FROM perks p JOIN gifts g ON g.created >= {:a} AND g.created < {:b} AND ((g.[[from]] = p.id AND g.[[to]] = p.partner) OR (g.[[from]] = p.partner AND g.[[to]] = p.id)) LEFT JOIN users ua ON ua.id = p.id LEFT JOIN users ub ON ub.id = p.partner WHERE p.partner != '' AND p.id < p.partner AND COALESCE(p.rel, '') IN ('', 'couple') GROUP BY p.id, p.partner ORDER BY n DESC LIMIT 1", { a: "", aName: "", b: "", bName: "", n: 0 })
  const plain = (rs) => rs.map((r) => Object.assign({}, r))
  return { givers: plain(givers), takers: plain(takers), rooms: plain(rooms), voice: plain(voice), couple: couples.length ? plain(couples)[0] : null }
}

function banners(app) {
  try { return (require(`${__hooks}/lib.js`).readJSON(app.findRecordById("config", "banners"), "data") || {}).list || [] } catch (_) { return [] }
}
function cleanBanner(app, x) {
  const lib = require(`${__hooks}/lib.js`)
  const s = (v, n) => String(v || "").trim().slice(0, n)
  const b = { id: s(x.id, 20) || String(Date.now()), title: s(x.title, 40), sub: s(x.sub, 90), e: s(x.e, 8), color: BANNER_COLORS.indexOf(x.color) >= 0 ? x.color : "gold", link: s(x.link, 80), until: parseInt(x.until, 10) || 0 }
  // حدث بميعاد: at = بيبدأ، end = بيخلص، winner = الفايز بعد ما يخلص (البانر بيفضل يوم بعده)
  const at = parseInt(x.at, 10) || 0
  if (at) {
    const end = Math.max(at + 15 * 60000, parseInt(x.end, 10) || 0)
    if (end - at > 30 * 86400000) lib.fail("الحدث أطول من 30 يوم")
    b.at = at; b.end = end; b.until = end + 86400000
    b.winner = s(x.winner, 40)
    b.category = ARENA_EVENT_TYPES.includes(x.category) ? x.category : "general"
    b.rules = s(x.rules, 600)
    b.prizes = s(x.prizes, 420)
    const goal = Number(x.goal || 0)
    if (b.category === "room-gifts" && Number.isSafeInteger(goal) && goal > 0 && goal <= 1000000000) b.goal = goal
  }
  // 🖼 صورة البانر: هنا المفتاح بس، والصورة نفسها في سجل لوحدها (config/bnimg-…)
  if (BANNER_IMG.test(String(x.img || ""))) { b.img = x.img; if (x.imgOnly) b.imgOnly = true }
  // 📢 إعلان وسط الغرف: صورة بس، secs = بيقلب لوحده كل كام ثانية (0 = بالإيد بس)
  if (x.place === "rooms") {
    if (!b.img && !x.imgNew) lib.fail("حط صورة الإعلان")
    b.place = "rooms"
    b.secs = Math.min(60, Math.max(0, parseInt(x.secs, 10) || 0))
  }
  // العنوان اختياري، بس البانر مايبقاش فاضي
  if (!b.title && !b.sub && !b.img && !x.imgNew) lib.fail("حط صورة أو اكتب عنوان للبانر")
  if (b.link && !/^\/[\w\/-]*(\?[\w=&-]*)?$/.test(b.link)) lib.fail("اللينك لازم يبدأ بـ / (صفحة جوه الشات)")
  if (!lib.clean(app, b.title + " " + b.sub + " " + (b.winner || "") + " " + (b.rules || "") + " " + (b.prizes || ""))) lib.fail("فيه كلمة ممنوعة")
  return b
}

// 🖼 صور البانرات: كل صورة سجل في config علشان قايمة البانرات تفضل خفيفة
const BANNER_IMG = /^bnimg-[a-z0-9]{12}$/
function saveBannerImage(app, data) {
  const img = String(data || "")
  if (img.length > 190000 || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+\/]+={0,2}$/.test(img)) require(`${__hooks}/lib.js`).fail("صورة البانر مش نافعة، جرب صورة تانية")
  const rec = new Record(app.findCollectionByNameOrId("config"))
  const key = "bnimg-" + $security.randomStringWithAlphabet(12, "abcdefghijklmnopqrstuvwxyz0123456789")
  rec.set("id", key)
  rec.set("data", { img })
  app.save(rec)
  return key
}
function bannerImage(app, key) {
  if (!BANNER_IMG.test(key)) return ""
  try { return (require(`${__hooks}/lib.js`).readJSON(app.findRecordById("config", key), "data") || {}).img || "" } catch (_) { return "" }
}

// 👑 بانر تلقائي: آخر 24 ساعة قبل تتويج ملك الأسبوع (بداية الأسبوع الجاي بتوقيت مصر)
function crownBanner(now) {
  const C = require(`${__hooks}/cairo.js`)
  const next = C.weekStart(C.weekStart(now) + 8 * C.DAY)
  if (next - now > C.DAY) return null
  return { id: "auto-crown", auto: true, title: "تتويج ملك الأسبوع", sub: "مين هياخد التاج؟ شوف ترتيبك", e: "👑", color: "gold", link: "/honor", at: next, end: next, until: next, crown: true }
}

// 🔔 إشعارات «فكّرني»: قبل الحدث بـ10 دقايق
const REMIND_BEFORE = 10 * 60000
function sendReminders(app) {
  const list = banners(app)
  const byId = {}
  for (const b of list) byId[b.id] = b
  const now = Date.now()
  const rows = arrayOf(new DynamicModel({ id: "", uid: "", ev: "" }))
  app.db().newQuery("SELECT id, uid, ev FROM event_reminders WHERE sent = 0 AND at <= {:t} LIMIT 3000").bind({ t: now + REMIND_BEFORE }).all(rows)
  if (!rows.length) return 0
  const col = app.findCollectionByNameOrId("notifications")
  const push = require(`${__hooks}/pushlib.js`)
  let n = 0
  for (const r of rows) {
    const b = byId[r.ev]
    // الحدث اتشال أو اتأجل أو خلص: مفيش إشعار
    if (!b || !b.at) { app.db().newQuery("DELETE FROM event_reminders WHERE id = {:id}").bind({ id: r.id }).execute(); continue }
    if (b.at - now > REMIND_BEFORE) { app.db().newQuery("UPDATE event_reminders SET at = {:at} WHERE id = {:id}").bind({ id: r.id, at: b.at }).execute(); continue }
    app.db().newQuery("UPDATE event_reminders SET sent = 1 WHERE id = {:id}").bind({ id: r.id }).execute()
    if (now > b.end) continue
    const mins = Math.max(0, Math.round((b.at - now) / 60000))
    const text = (b.e ? b.e + " " : "") + (b.title || b.sub || "حدث كيمت") + (mins > 0 ? " هيبدأ بعد " + (mins === 1 ? "دقيقة" : mins === 2 ? "دقيقتين" : mins <= 10 ? mins + " دقايق" : mins + " دقيقة") : " بدأ دلوقتي")
    const link = b.link || "/events"
    try {
      const x = new Record(col)
      x.set("owner", r.uid); x.set("type", "event"); x.set("from", "kemetbot"); x.set("fromName", "كيمت")
      x.set("text", text); x.set("roomId", link); x.set("roomName", ""); x.set("msgId", b.id); x.set("emoji", b.e || "")
      app.save(x)
      n++
    } catch (_) {}
    try { push.send(app, r.uid, { title: "🔔 فكّرتك", body: text, url: "#" + link, tag: "event" + b.id }) } catch (_) {}
  }
  return n
}

// الأكتر هدايا في اللايفات الشغالة في آخر ساعة
function liveTop(app) {
  const rows = arrayOf(new DynamicModel({ id: "", n: 0 }))
  app.db().newQuery("SELECT g.room AS id, SUM(g.price) AS n FROM gifts g JOIN lives l ON l.id = g.room WHERE l.status = 'live' AND g.created >= {:a} GROUP BY g.room ORDER BY n DESC LIMIT 10")
    .bind({ a: iso(Date.now() - 3600000) }).all(rows)
  const out = {}
  for (const r of rows) out[r.id] = r.n
  return out
}

module.exports = { honorRange, iso, BOTS, PARTY_MAX, PARTY_IDLE_DAYS, PARTY_MIN_DAYS, BANNER_COLORS, dayStart, since, liveRooms, honor, banners, cleanBanner, saveBannerImage, bannerImage, liveTop, crownBanner, sendReminders, REMIND_BEFORE }
