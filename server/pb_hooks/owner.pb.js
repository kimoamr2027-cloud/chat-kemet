// 👑 مركز القيادة — routes المالك بس
// أي حد غير المالك بياخد 404 (كأن اللوحة مش موجودة)، والمالك نفسه محتاج رقم سري + توكن ١٥ دقيقة
// مفيش هنا أي تعديل على الأرصدة أو الأسعار أو قوانين الألعاب

// حالة الدخول: هل فيه رقم سري؟ هل الحساب مقفول من المحاولات الغلط؟
routerAdd("GET", "/api/kemet/oc/gate", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  ol.gate(e, false)
  const a = ol.kv(e.app, "auth")
  return e.json(200, { claim: !ol.isOwner(e.app, e.auth.id), hasPin: !!a.pin && ol.isOwner(e.app, e.auth.id), lockedUntil: a.lockedUntil > Date.now() ? a.lockedUntil : 0, sessionSec: ol.SESSION_SEC })
}, $apis.requireAuth("users"))

// أول مرة: تعيين الرقم السري. بعد كده: التحقق منه (٥ محاولات غلط = قفل ١٥ دقيقة + تسجيل)
routerAdd("POST", "/api/kemet/oc/pin", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const lib = require(`${__hooks}/lib.js`)
  const uid = ol.gate(e, false)
  const b = e.requestInfo().body || {}
  const pin = String(b.pin || "")
  if (!/^[0-9]{6}$/.test(pin)) lib.fail("الرقم السري ٦ أرقام")
  const h = ol.pinHash(e.app, pin) // قبل قراءة auth علشان السر يكون اتحفظ (وماينمسحش بالحفظ اللي بعده)
  const a = ol.kv(e.app, "auth")
  if (a.lockedUntil > Date.now()) lib.forbid("اللوحة مقفولة مؤقتاً بسبب محاولات غلط")
  if (!ol.isOwner(e.app, uid)) {
    // أول مرة خالص: الأدمن ده بيبقى المالك (مرة واحدة، وبعدها محدش يقدر)
    ol.setKv(e.app, "owner", { uids: [uid], at: Date.now() })
    a.pin = h; a.fails = 0; a.lockedUntil = 0
    ol.setKv(e.app, "auth", a)
    ol.audit(e.app, uid, "security", "استلم ملكية مركز القيادة وعيّن الرقم السري", "", {})
    return e.json(200, { token: ol.token(e.app, uid) })
  }
  if (h !== a.pin) {
    a.fails = (a.fails || 0) + 1
    if (a.fails >= 5) { a.lockedUntil = Date.now() + 15 * 60000; a.fails = 0 }
    ol.setKv(e.app, "auth", a)
    ol.audit(e.app, uid, "security", "محاولة دخول برقم سري غلط", "", { locked: !!a.lockedUntil })
    lib.forbid(a.lockedUntil > Date.now() ? "اللوحة اتقفلت ١٥ دقيقة" : "الرقم السري غلط")
  }
  a.fails = 0; ol.setKv(e.app, "auth", a)
  // تغيير الرقم السري (لازم القديم صح)
  if (b.newPin) {
    if (!/^[0-9]{6}$/.test(String(b.newPin))) lib.fail("الرقم الجديد ٦ أرقام")
    a.pin = ol.pinHash(e.app, String(b.newPin)); ol.setKv(e.app, "auth", a)
    ol.audit(e.app, uid, "security", "غيّر الرقم السري للوحة", "", {})
  }
  return e.json(200, { token: ol.token(e.app, uid) })
}, $apis.requireAuth("users"))

// ===== النظرة العامة =====
routerAdd("GET", "/api/kemet/oc/overview", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const CT = require(`${__hooks}/cairo.js`)
  ol.gate(e)
  const app = e.app
  const iso = (ms) => new Date(ms).toISOString().replace("T", " ")
  const c = (coll, where, params) => app.countRecords(coll, $dbx.exp(where, params || {}))
  const tn = CT.dayNum()
  const today = CT.dayStart(tn)
  const sumEgp = (a, b) => {
    const r = new DynamicModel({ egp: 0 })
    app.db().newQuery("SELECT COALESCE(SUM(egp),0) AS egp FROM topups WHERE status = 'approved' AND decided >= {:a} AND decided < {:b}").bind({ a: a, b: b }).one(r)
    return r.egp
  }
  const days = []
  for (let i = 13; i >= 0; i--) days.push({ at: CT.dayStart(tn - i), egp: sumEgp(CT.dayStart(tn - i), CT.dayStart(tn - i + 1)) })
  const online = c("presence", "at >= {:t}", { t: iso(Date.now() - 5 * 60000) })
  const activeRooms = new DynamicModel({ n: 0 })
  app.db().newQuery("SELECT COUNT(DISTINCT room) AS n FROM presence WHERE room != '' AND at >= {:t}").bind({ t: iso(Date.now() - 5 * 60000) }).one(activeRooms)
  // تنبيهات: عضو جاله ٣ بلاغات أو أكتر في ٢٤ ساعة
  const hot = arrayOf(new DynamicModel({ reported: "", name: "", n: 0 }))
  app.db().newQuery("SELECT reported, MAX(reportedName) AS name, COUNT(*) AS n FROM reports WHERE created >= {:t} GROUP BY reported HAVING n >= 3 ORDER BY n DESC LIMIT 5").bind({ t: iso(Date.now() - 86400000) }).all(hot)
  const alerts = hot.map((h) => ({ kind: "reports", text: "🚩 " + h.n + " بلاغات على «" + (h.name || "عضو") + "» في آخر ٢٤ ساعة", uid: h.reported }))
  const staffList = app.findRecordsByFilter("staff", "suspended = false", "", 200, 0)
  const idle = staffList.filter((s) => {
    const last = app.findRecordsByFilter("audit", "actor = {:u}", "-created", 1, 0, { u: s.getString("uid") })
    return !last.length || new Date(last[0].getString("created").replace(" ", "T")).getTime() < Date.now() - 5 * 86400000
  }).length
  if (idle) alerts.push({ kind: "staff", text: "😴 " + idle + " من الفريق مالهمش نشاط من ٥ أيام" })
  const pendingTopups = c("topups", "status = 'pending'")
  if (pendingTopups) alerts.push({ kind: "topup", text: "💳 " + pendingTopups + " طلب شحن مستني مراجعة" })
  const feed = app.findRecordsByFilter("audit", "id != ''", "-created", 10, 0).map((r) => ({ actorName: r.getString("actorName"), action: r.getString("action"), target: r.getString("target"), created: r.getString("created") }))
  return e.json(200, {
    online, activeRooms: activeRooms.n,
    revenueToday: sumEgp(today, today + 2 * 86400000), days,
    pendingTopups, reports24: c("reports", "created >= {:t}", { t: iso(Date.now() - 86400000) }),
    members: c("users", "name != '' AND guest = FALSE"), membersToday: c("users", "name != '' AND created >= {:t}", { t: iso(today) }),
    bans: c("bans", "id != ''"), staff: staffList.length,
    switches: ol.switches(app), alerts, feed,
  })
}, $apis.requireAuth("users"))

// ===== الفريق =====
routerAdd("GET", "/api/kemet/oc/staff", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const lib = require(`${__hooks}/lib.js`)
  ol.gate(e)
  const app = e.app
  const out = app.findRecordsByFilter("staff", "id != ''", "created", 300, 0).map((r) => {
    const uid = r.getString("uid")
    let u = null
    try { u = app.findRecordById("users", uid) } catch (_) {}
    const last = app.findRecordsByFilter("audit", "actor = {:u}", "-created", 1, 0, { u: uid })
    let perms = []
    try { perms = JSON.parse(r.getString("perms") || "[]") } catch (_) {}
    return {
      id: r.id, uid, name: u ? u.getString("name") : "", num: u ? u.getInt("num") : 0,
      role: r.getString("role"), perms, until: r.getInt("until"), suspended: r.getBool("suspended"), note: r.getString("note"), badge: r.getBool("badge"),
      actions7: app.countRecords("audit", $dbx.exp("actor = {:u} AND created >= {:t}", { u: uid, t: new Date(Date.now() - 7 * 86400000).toISOString().replace("T", " ") })),
      lastAt: last.length ? last[0].getString("created") : "", created: r.getString("created"),
    }
  })
  // الأدمن الكاملين (القدام) والمشرفين على الغرف للعرض
  const roles = lib.roles(app)
  const numOf = (uid) => { try { return app.findRecordById("users", uid).getInt("num") } catch (_) { return 0 } }
  const admins = roles.admins.map((uid) => ({ uid, name: ol.nameOf(app, uid), num: numOf(uid), owner: ol.isOwner(app, uid) }))
  const mods = []
  for (const room in roles.mods) for (const uid of roles.mods[room] || []) mods.push({ uid, room, name: ol.nameOf(app, uid) })
  return e.json(200, { staff: out, admins, mods, perms: ol.PERMS, roles: ol.ROLES })
}, $apis.requireAuth("users"))

// تعيين أو تعديل عضو في الفريق (بالـ ID الرقمي أو الـ uid)
routerAdd("POST", "/api/kemet/oc/staff/save", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const lib = require(`${__hooks}/lib.js`)
  const me = ol.gate(e)
  const app = e.app
  const b = e.requestInfo().body || {}
  let uid = String(b.uid || "")
  if (!uid && b.num) {
    try { uid = app.findFirstRecordByData("users", "num", parseInt(b.num, 10)).id } catch (_) { lib.fail("مفيش عضو بالـ ID ده") }
  }
  let u
  try { u = app.findRecordById("users", uid) } catch (_) { lib.fail("العضو مش موجود") }
  if (ol.isOwner(app, uid)) lib.fail("المالك عنده كل الصلاحيات")
  if (u.getBool("guest")) lib.fail("الزائر مايتعيّنش — لازم حساب مسجّل")
  const role = ol.ROLES[b.role] ? b.role : "custom"
  const perms = (Array.isArray(b.perms) ? b.perms : ol.ROLES[role].perms).filter((p, i, a) => ol.PERMS[p] && a.indexOf(p) === i)
  const until = Math.max(0, parseInt(b.until, 10) || 0)
  let r = ol.staffRec(app, uid)
  const isNew = !r
  const before = r ? { role: r.getString("role"), perms: r.getString("perms"), suspended: r.getBool("suspended"), until: r.getInt("until") } : null
  if (!r) { r = new Record(app.findCollectionByNameOrId("staff")); r.set("uid", uid); r.set("by", me) }
  r.set("role", role); r.set("perms", perms); r.set("until", until)
  r.set("suspended", !!b.suspended); r.set("note", String(b.note || "").slice(0, 300)); r.set("badge", !!b.badge)
  app.save(r)
  ol.audit(app, me, "team", (isNew ? "عيّن " : "عدّل صلاحيات ") + u.getString("name") + " (" + ol.ROLES[role].name + ")" + (b.badge ? " · الشارة ظاهرة" : " · الشارة مخفية"), "ID " + u.getInt("num"), { before, perms, until, suspended: !!b.suspended, badge: !!b.badge })
  if (isNew) {
    try { require(`${__hooks}/pushlib.js`).send(app, uid, { title: "👑 اتعيّنت في فريق الإدارة", body: "رتبتك: " + ol.ROLES[role].name + " — افتح لوحة الأدمن", url: "#/admin", tag: "staff" }) } catch (_) {}
  }
  return e.json(200, { ok: true, id: r.id })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/oc/staff/remove", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const lib = require(`${__hooks}/lib.js`)
  const me = ol.gate(e)
  const r = ol.staffRec(e.app, String((e.requestInfo().body || {}).uid || ""))
  if (!r) lib.fail("مش في الفريق")
  const uid = r.getString("uid")
  e.app.delete(r)
  ol.audit(e.app, me, "team", "شال " + ol.nameOf(e.app, uid) + " من الفريق", uid, {})
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// ===== سجل التدقيق =====
routerAdd("GET", "/api/kemet/oc/audit", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  ol.gate(e)
  const q = e.request.url.query()
  const kind = q.get("kind"), actor = q.get("actor")
  const page = Math.max(0, parseInt(q.get("page"), 10) || 0)
  let f = "id != ''"
  const p = {}
  if (kind) { f += " && kind = {:k}"; p.k = kind }
  if (actor) { f += " && actor = {:a}"; p.a = actor }
  const list = e.app.findRecordsByFilter("audit", f, "-created", 50, page * 50, p).map((r) => ({
    id: r.id, actor: r.getString("actor"), actorName: r.getString("actorName"), kind: r.getString("kind"),
    action: r.getString("action"), target: r.getString("target"), created: r.getString("created"),
  }))
  return e.json(200, { list, more: list.length === 50 })
}, $apis.requireAuth("users"))

// ===== مفاتيح الطوارئ ووضع الدرع =====
routerAdd("POST", "/api/kemet/oc/switch", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const lib = require(`${__hooks}/lib.js`)
  const me = ol.gate(e)
  const b = e.requestInfo().body || {}
  if (!ol.SWITCHES[b.key]) lib.fail("مفتاح غلط")
  const s = ol.kv(e.app, "switches")
  s[b.key] = !!b.on
  ol.setKv(e.app, "switches", s)
  ol.audit(e.app, me, "security", (b.on ? "شغّل " : "وقّف ") + ol.SWITCHES[b.key], "", {})
  return e.json(200, { switches: ol.switches(e.app) })
}, $apis.requireAuth("users"))

// سحب صلاحيات الفريق كله فوراً (بيتوقفوا، مش بيتمسحوا — تقدر ترجّع كل واحد)
routerAdd("POST", "/api/kemet/oc/revoke-all", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const me = ol.gate(e)
  let n = 0
  for (const r of e.app.findRecordsByFilter("staff", "suspended = false", "", 500, 0)) { r.set("suspended", true); e.app.save(r); n++ }
  ol.audit(e.app, me, "security", "سحب صلاحيات الفريق كله (" + n + ")", "", { n })
  return e.json(200, { n })
}, $apis.requireAuth("users"))

// ===== ملف العضو =====
routerAdd("GET", "/api/kemet/oc/member", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const lib = require(`${__hooks}/lib.js`)
  ol.gate(e)
  const app = e.app
  const q = String(e.request.url.query().get("q") || "").trim()
  const uid = String(e.request.url.query().get("uid") || "")
  if (!uid) {
    if (q.length < 1) return e.json(200, { list: [] })
    let list = []
    if (/^[0-9]+$/.test(q)) list = app.findRecordsByFilter("users", "num = {:n}", "", 5, 0, { n: parseInt(q, 10) })
    if (!list.length) { try { list = [app.findRecordById("users", q)] } catch (_) {} }
    if (!list.length) list = app.findRecordsByFilter("users", "name ~ {:q}", "-created", 15, 0, { q: q })
    return e.json(200, { list: list.map((u) => ({ uid: u.id, name: u.getString("name"), num: u.getInt("num"), guest: u.getBool("guest") })) })
  }
  let u
  try { u = app.findRecordById("users", uid) } catch (_) { lib.fail("العضو مش موجود") }
  let coins = 0
  try { coins = app.findRecordById("wallets", uid).getInt("coins") } catch (_) {}
  const tp = new DynamicModel({ egp: 0, n: 0 })
  app.db().newQuery("SELECT COALESCE(SUM(egp),0) AS egp, COUNT(*) AS n FROM topups WHERE owner = {:u} AND status = 'approved'").bind({ u: uid }).one(tp)
  const c = (coll, where) => app.countRecords(coll, $dbx.exp(where, { u: uid }))
  let ban = null
  try { const b = app.findRecordById("bans", uid); ban = { reason: b.getString("reason"), created: b.getString("created") } } catch (_) {}
  const st = ol.staffRec(app, uid)
  const reports = app.findRecordsByFilter("reports", "reported = {:u}", "-created", 10, 0, { u: uid }).map((r) => ({ reason: r.getString("reason"), created: r.getString("created") }))
  const ledger = app.findRecordsByFilter("coinlog", "owner = {:u}", "-created", 15, 0, { u: uid }).map((r) => ({ amount: r.getInt("amount"), kind: r.getString("kind"), note: r.getString("note"), created: r.getString("created") }))
  const audit = app.findRecordsByFilter("audit", "target ~ {:t} || actor = {:u}", "-created", 10, 0, { t: "ID " + u.getInt("num"), u: uid }).map((r) => ({ actorName: r.getString("actorName"), action: r.getString("action"), created: r.getString("created") }))
  return e.json(200, {
    uid, name: u.getString("name"), num: u.getInt("num"), guest: u.getBool("guest"), created: u.getString("created"),
    admin: lib.isAdmin(app, uid), owner: ol.isOwner(app, uid), staff: st ? { role: st.getString("role"), suspended: st.getBool("suspended") } : null,
    coins, topupEgp: tp.egp, topups: tp.n,
    giftsSent: c("gifts", "[[from]] = {:u}"), giftsGot: c("gifts", "[[to]] = {:u}"),
    reportsN: c("reports", "reported = {:u}"), reports, ban, ledger, audit,
  })
}, $apis.requireAuth("users"))

// حظر أو فك حظر من اللوحة (بيتسجل)
routerAdd("POST", "/api/kemet/oc/ban", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const lib = require(`${__hooks}/lib.js`)
  const me = ol.gate(e)
  const app = e.app
  const b = e.requestInfo().body || {}
  let u
  try { u = app.findRecordById("users", String(b.uid || "")) } catch (_) { lib.fail("العضو مش موجود") }
  if (ol.isOwner(app, u.id) || lib.isAdmin(app, u.id)) lib.fail("مينفعش تحظر الأدمن")
  if (b.on) {
    let exists = false
    try { app.findRecordById("bans", u.id); exists = true } catch (_) {}
    if (exists) lib.fail("محظور أصلاً")
    const r = new Record(app.findCollectionByNameOrId("bans"))
    r.set("id", u.id); r.set("name", u.getString("name").slice(0, 30)); r.set("reason", String(b.reason || "").slice(0, 200)); r.set("by", me)
    app.save(r)
  } else {
    try { app.delete(app.findRecordById("bans", u.id)) } catch (_) { lib.fail("مش محظور") }
  }
  ol.audit(app, me, "ban", (b.on ? "حظر " : "فك حظر ") + u.getString("name"), "ID " + u.getInt("num"), { reason: b.reason || "" })
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// ===== الغرف الحية =====
routerAdd("GET", "/api/kemet/oc/rooms", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  ol.gate(e)
  const app = e.app
  const rows = arrayOf(new DynamicModel({ room: "", n: 0 }))
  app.db().newQuery("SELECT room, COUNT(*) AS n FROM presence WHERE room != '' AND at >= {:t} GROUP BY room ORDER BY n DESC LIMIT 60").bind({ t: new Date(Date.now() - 5 * 60000).toISOString().replace("T", " ") }).all(rows)
  const list = rows.map((r) => {
    let name = ""
    try { name = app.findRecordById("rooms", r.room).getString("name") } catch (_) {}
    return { id: r.room, name: name || r.room, n: r.n }
  })
  return e.json(200, { list })
}, $apis.requireAuth("users"))

// ===== دفتر الكوينز (قراءة بس) =====
routerAdd("GET", "/api/kemet/oc/ledger", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const CT = require(`${__hooks}/cairo.js`)
  ol.gate(e)
  const app = e.app
  const t = new Date(CT.dayStart(CT.dayNum())).toISOString().replace("T", " ")
  const s = new DynamicModel({ inn: 0, out: 0 })
  app.db().newQuery("SELECT COALESCE(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END),0) AS inn, COALESCE(SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END),0) AS out FROM coinlog WHERE created >= {:t}").bind({ t: t }).one(s)
  const byKind = arrayOf(new DynamicModel({ kind: "", total: 0 }))
  app.db().newQuery("SELECT kind, SUM(amount) AS total FROM coinlog WHERE created >= {:t} GROUP BY kind ORDER BY ABS(SUM(amount)) DESC LIMIT 12").bind({ t: t }).all(byKind)
  const tot = new DynamicModel({ coins: 0 })
  app.db().newQuery("SELECT COALESCE(SUM(coins),0) AS coins FROM wallets").one(tot)
  const list = app.findRecordsByFilter("coinlog", "id != ''", "-created", 60, 0).map((r) => ({
    owner: r.getString("owner"), name: ol.nameOf(app, r.getString("owner")), amount: r.getInt("amount"), kind: r.getString("kind"), note: r.getString("note"), created: r.getString("created"),
  }))
  return e.json(200, { today: { inn: s.inn, out: s.out }, byKind: byKind.map((k) => ({ kind: k.kind, total: k.total })), walletsTotal: tot.coins, list })
}, $apis.requireAuth("users"))

// ===== للأعضاء: المفاتيح العامة (الصيانة وغيرها) + صلاحياتي في الفريق =====
routerAdd("GET", "/api/kemet/switches", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  return e.json(200, ol.switches(e.app))
})
routerAdd("GET", "/api/kemet/me/staff", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const lib = require(`${__hooks}/lib.js`)
  const uid = e.auth.id
  const full = lib.isAdmin(e.app, uid) || ol.isOwner(e.app, uid)
  const r = ol.staffRec(e.app, uid)
  // «السحب» (فلوس حقيقية) للمالك أو اللي معاه الصلاحية صريحة بس — الأدمن الكامل القديم مش تلقائي
  const pay = require(`${__hooks}/wdlib.js`).canPay(e.app, uid)
  const perms = (full ? Object.keys(ol.PERMS) : ol.permsOf(e.app, uid)).filter((p) => p !== "payouts" || pay)
  return e.json(200, { full, perms, role: r ? r.getString("role") : "", owner: ol.isOwner(e.app, uid) })
}, $apis.requireAuth("users"))

// شارات الفريق الظاهرة (المالك هو اللي بيختار مين شارته تظهر). المخفي مابيطلعش هنا خالص
routerAdd("GET", "/api/kemet/staff/badges", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const out = {}
  for (const r of e.app.findRecordsByFilter("staff", "badge = true && suspended = false", "", 500, 0)) {
    const until = r.getInt("until")
    if (until && until < Date.now()) continue
    const role = r.getString("role")
    out[r.getString("uid")] = role === "custom" ? "admin" : role
  }
  return e.json(200, out)
}, $apis.requireAuth("users"))
