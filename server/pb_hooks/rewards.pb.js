// 🎁 الترحيب والمكافآت — صندوق الترحيب اللي المشرف بيهديه للعضو الجديد
// ⚠️ مفيش كوينز: الصندوق فيه قطع لأيام بس، والأدمن بيحدد محتواه وعدد الأيام وحصة كل مشرف في اليوم

// إعدادات عامة لأي عضو (شارة «جديد» وغرفة الترحيب)
routerAdd("GET", "/api/kemet/rewards/public", (e) => {
  const R = require(`${__hooks}/rewardslib.js`)
  const c = R.config(e.app)
  let room = null
  if (c.welcomeRoom) { try { const r = e.app.findRecordById("rooms", c.welcomeRoom); room = { id: r.id, name: r.getString("name") } } catch (_) { room = { id: c.welcomeRoom, name: "" } } }
  return e.json(200, { newBadgeDays: c.newBadgeDays, welcomeRoom: room, boxOn: !!(c.box.on && c.box.items.length) })
}, $apis.requireAuth("users"))

// لوحة الأدمن: الإعدادات + الكتالوج + الفريق + الإحصائيات + السجل
routerAdd("GET", "/api/kemet/rewards/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  const R = require(`${__hooks}/rewardslib.js`)
  if (!lib.isAdmin(e.app, e.auth.id) && !O.isOwner(e.app, e.auth.id)) lib.forbid()
  const cfg = R.config(e.app)
  const name = (uid) => { try { return e.app.findRecordById("users", uid).getString("name") } catch (_) { return "" } }
  // الفريق (أي حد في جدول staff) + أي حد ليه حصة
  const staff = {}
  for (const s of e.app.findRecordsByFilter("staff", "id != ''", "", 200, 0)) staff[s.getString("uid")] = { uid: s.getString("uid"), name: name(s.getString("uid")), role: s.getString("role"), suspended: s.getBool("suspended") }
  for (const uid in cfg.quotas) if (!staff[uid]) staff[uid] = { uid, name: name(uid), role: "", suspended: false }
  // إحصائيات كل مشرف: إجمالي الصناديق، النهارده، وكام عضو منهم لسه نشيط (فتح التطبيق آخر ٣ أيام)
  const since3 = R.pbDate(Date.now() - 3 * R.DAY), today = R.pbDate(R.todayStart())
  const rows = e.app.findRecordsByFilter("rewards", "kind = 'box'", "-created", 2000, 0)
  const stats = {}
  for (const r of rows) {
    const by = r.getString("by")
    const s = stats[by] || (stats[by] = { by, byName: r.getString("byName"), given: 0, today: 0, active: 0 })
    s.given++
    if (r.getString("created") >= today) s.today++
    try { if (e.app.findRecordById("presence", r.getString("uid")).getString("at") >= since3) s.active++ } catch (_) {}
  }
  const log = rows.slice(0, 60).map((r) => ({ id: r.id, uid: r.getString("uid"), uname: r.getString("uname"), by: r.getString("by"), byName: r.getString("byName"), items: (lib.readJSON(r, "items") || []).length, opened: r.getBool("opened"), created: r.getString("created") }))
  return e.json(200, { config: cfg, catalog: R.catalog(e.app), staff: Object.values(staff), stats: Object.values(stats).sort((a, b) => b.given - a.given), log })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/rewards/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  const R = require(`${__hooks}/rewardslib.js`)
  if (!lib.isAdmin(e.app, e.auth.id) && !O.isOwner(e.app, e.auth.id)) lib.forbid()
  const next = R.saveConfig(e.app, e.requestInfo().body || {})
  try { O.audit(e.app, e.auth.id, "rewards", "تعديل إعدادات الترحيب والمكافآت", "") } catch (_) {}
  return e.json(200, next)
}, $apis.requireAuth("users"))

// المشرف: أقدر أهدي العضو ده؟ (الحصة + هل هو جديد + خد قبل كده؟)
routerAdd("GET", "/api/kemet/welcome/can", (e) => {
  const R = require(`${__hooks}/rewardslib.js`)
  const me = e.auth.id, cfg = R.config(e.app)
  const quota = R.quotaOf(e.app, me, cfg)
  if (!quota) return e.json(200, { quota: 0 })
  const used = R.usedToday(e.app, me)
  const to = String(e.requestInfo().query.to || "")
  let reason = "", newbie = false
  if (!cfg.box.on || !cfg.box.items.length) reason = "صندوق الترحيب مقفول دلوقتي"
  else if (to) {
    try {
      const u = e.app.findRecordById("users", to)
      newbie = R.ageDays(u) <= cfg.box.newDays
      if (to === me) reason = "ماينفعش تهدي نفسك"
      else if (u.getBool("guest")) reason = "لسه زائر، لازم يسجّل الأول"
      else if (!newbie) reason = "العضو ده مش جديد (أكتر من " + cfg.box.newDays + " يوم)"
      else { try { e.app.findFirstRecordByData("rewards", "key", "box:" + to); reason = "خد صندوق الترحيب قبل كده" } catch (_) {} }
    } catch (_) { reason = "العضو مش موجود" }
  }
  return e.json(200, { quota, used, left: Math.max(0, quota - used), newbie, ok: !reason && quota - used > 0, reason, items: cfg.box.items.map((it) => ({ ...it, name: R.itemName(e.app, it) })) })
}, $apis.requireAuth("users"))

// 🎁 المشرف بيهدي صندوق الترحيب
routerAdd("POST", "/api/kemet/welcome/box", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const R = require(`${__hooks}/rewardslib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  const cfg = R.config(e.app)
  const quota = R.quotaOf(e.app, me.id, cfg)
  if (!quota) lib.forbid("مش معاك صناديق ترحيب — الأدمن بيحدد الحصة")
  if (!cfg.box.on || !cfg.box.items.length) lib.fail("صندوق الترحيب مقفول دلوقتي")
  const b = e.requestInfo().body || {}
  let to
  try { to = e.app.findRecordById("users", String(b.to || "")) } catch (_) { lib.fail("العضو مش موجود") }
  if (to.id === me.id) lib.fail("ماينفعش تهدي نفسك")
  if (to.getBool("guest")) lib.fail("العضو لسه زائر، لازم يسجّل الأول")
  if (R.ageDays(to) > cfg.box.newDays) lib.fail("الصندوق للأعضاء الجداد بس (أول " + cfg.box.newDays + " يوم)")
  if (lib.appBanned(e.app, to.id)) lib.fail("العضو ده محظور")
  let given = []
  e.app.runInTransaction((tx) => {
    if (R.usedToday(tx, me.id) >= quota) lib.fail("خلّصت صناديق النهارده (" + quota + ")، استنى لبكرة")
    try { tx.findFirstRecordByData("rewards", "key", "box:" + to.id); lib.fail("العضو ده خد صندوق الترحيب قبل كده") } catch (err) { if (String(err).indexOf("قبل كده") >= 0) throw err }
    given = R.grant(tx, to.id, cfg.box.items)
    const r = new Record(tx.findCollectionByNameOrId("rewards"))
    r.set("uid", to.id); r.set("uname", to.getString("name")); r.set("kind", "box"); r.set("key", "box:" + to.id)
    r.set("by", me.id); r.set("byName", me.getString("name")); r.set("items", given); r.set("opened", false)
    tx.save(r)
  })
  P.giftNotify(e.app, me, to, "صندوق الترحيب 🎁", Math.max(...given.map((x) => x.days), 1))
  return e.json(200, { ok: true, items: given.map((it) => ({ ...it, name: R.itemName(e.app, it) })), left: Math.max(0, quota - R.usedToday(e.app, me.id)) })
}, $apis.requireAuth("users"))

// العضو: صناديق لسه ماتفتحتش (بنعرضها بحركة الفتح)
routerAdd("GET", "/api/kemet/welcome/inbox", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const R = require(`${__hooks}/rewardslib.js`)
  const rows = e.app.findRecordsByFilter("rewards", "uid = {:u} && opened = false", "created", 5, 0, { u: e.auth.id })
  return e.json(200, rows.map((r) => ({ id: r.id, kind: r.getString("kind"), byName: r.getString("byName"), items: (lib.readJSON(r, "items") || []).map((it) => ({ ...it, name: R.itemName(e.app, it) })) })))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/welcome/open", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  let r
  try { r = e.app.findRecordById("rewards", String((e.requestInfo().body || {}).id || "")) } catch (_) { lib.fail("مش موجود") }
  if (r.getString("uid") !== e.auth.id) lib.forbid()
  r.set("opened", true); e.app.save(r)
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
