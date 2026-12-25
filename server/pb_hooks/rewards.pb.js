// 🎁 الترحيب والمكافآت — صندوق الترحيب اللي المشرف بيهديه للعضو الجديد
// ⚠️ مفيش كوينز: الصندوق فيه قطع لأيام بس، والأدمن بيحدد محتواه وعدد الأيام وحصة كل مشرف في اليوم

// إعدادات عامة لأي عضو (شارة «جديد» وغرفة الترحيب)
routerAdd("GET", "/api/kemet/rewards/public", (e) => {
  const R = require(`${__hooks}/rewardslib.js`)
  const c = R.config(e.app)
  let room = null
  if (c.welcomeRoom) { try { const r = e.app.findRecordById("rooms", c.welcomeRoom); room = { id: r.id, name: r.getString("name") } } catch (_) { room = { id: c.welcomeRoom, name: "" } } }
  return e.json(200, { newBadgeDays: c.newBadgeDays, welcomeRoom: room, boxOn: !!(c.box.on && c.box.items.length), streakOn: !!(c.streak.on && c.streak.steps.some((x) => x.items.length)), levelsOn: !!(c.levels.on && c.levels.steps.some((x) => x.items.length)), wheelOn: !!(c.wheel.on && c.wheel.slots.length) })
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
  R.autoBox(e.app, e.auth.id)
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

// ===== المرحلة ٢: أيام الدخول ورا بعض + مكافآت المستوى + عجلة الحظ اليومية (قطع بس، مفيش كوينز) =====

// صفحة «مكافآتي»
routerAdd("GET", "/api/kemet/rewards/me", (e) => {
  const R = require(`${__hooks}/rewardslib.js`)
  const L = require(`${__hooks}/levellib.js`)
  const C = require(`${__hooks}/cairo.js`)
  const me = e.auth.id, cfg = R.config(e.app), today = C.dayNum()
  let st = null
  try { st = e.app.findRecordById("reward_state", me) } catch (_) {}
  const day = st ? st.getInt("day") : 0
  const streak = st && day >= today - 1 ? st.getInt("streak") : 0
  let xp = 0
  try { xp = e.app.findRecordById("levels", me).getInt("xp") } catch (_) {}
  const level = L.levelOf(xp)
  const got = {}
  for (const r of e.app.findRecordsByFilter("rewards", "uid = {:u} && kind = 'level'", "", 50, 0, { u: me })) got[r.getString("key")] = 1
  return e.json(200, {
    streak: { on: !!cfg.streak.on, n: streak, best: st ? st.getInt("best") : 0, today: day === today, steps: cfg.streak.steps.filter((x) => x.items.length).map((x) => ({ at: x.at, items: R.named(e.app, x.items) })) },
    levels: { on: !!cfg.levels.on, level, steps: cfg.levels.steps.filter((x) => x.items.length).map((x) => ({ at: x.at, got: !!got["lv:" + me + ":" + x.at], items: R.named(e.app, x.items) })) },
    wheel: { on: !!cfg.wheel.on, spun: !!st && st.getInt("spin") === today, slots: R.named(e.app, cfg.wheel.slots).map((x) => ({ kind: x.kind, id: x.id, days: x.days, name: x.name })) },
  })
}, $apis.requireAuth("users"))

// 🔥 فتح التطبيق: بنحسب أيام الدخول ورا بعض، وبنشوف لو يستاهل مكافأة سلسلة أو مستوى
// المكافأة بتتسجل «لسه ماتفتحتش» علشان تظهر للعضو بحركة الفتح (welcome/inbox)
routerAdd("POST", "/api/kemet/rewards/checkin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const R = require(`${__hooks}/rewardslib.js`)
  const L = require(`${__hooks}/levellib.js`)
  const C = require(`${__hooks}/cairo.js`)
  const me = e.auth
  if (me.getBool("guest") || lib.appBanned(e.app, me.id)) return e.json(200, { n: 0, got: [] })
  const cfg = R.config(e.app), today = C.dayNum()
  let n = 0, got = []
  e.app.runInTransaction((tx) => {
    const st = R.state(tx, me.id)
    const last = st.getInt("day")
    if (last !== today) {
      n = last === today - 1 ? st.getInt("streak") + 1 : 1
      st.set("day", today); st.set("streak", n); st.set("best", Math.max(st.getInt("best"), n))
      tx.save(st)
      if (cfg.streak.on) {
        const step = R.streakStep(cfg.streak.steps, n)
        if (step) { const g = R.award(tx, me, "streak", "streak:" + me.id + ":" + today, step.items, false); if (g) got.push({ kind: "streak", at: n }) }
      }
    } else n = st.getInt("streak")
    if (cfg.levels.on) {
      let xp = 0
      try { xp = tx.findRecordById("levels", me.id).getInt("xp") } catch (_) {}
      const lv = L.levelOf(xp)
      for (const step of cfg.levels.steps) {
        if (step.at > lv || !step.items.length) continue
        const g = R.award(tx, me, "level", "lv:" + me.id + ":" + step.at, step.items, false)
        if (g) got.push({ kind: "level", at: step.at })
      }
    }
    // 💰✨ مستوى الثروة والسحر (نفس حسبة البروفايل: من الكوينز المصروفة والهدايا اللي وصلت)
    if (cfg.wealth.on || cfg.charm.on) {
      const t = R.tracks(tx, me.id)
      for (const [k, key, lv] of [["wealth", "wl", t.wealthLevel], ["charm", "ch", t.charmLevel]]) {
        if (!cfg[k].on) continue
        for (const step of cfg[k].steps) {
          if (step.at > lv || !step.items.length) continue
          const g = R.award(tx, me, "level", key + ":" + me.id + ":" + step.at, step.items, false)
          if (g) got.push({ kind: k, at: step.at })
        }
      }
    }
  })
  return e.json(200, { n, got })
}, $apis.requireAuth("users"))

// 🎡 لفّة العجلة المجانية (مرة في اليوم)
routerAdd("POST", "/api/kemet/rewards/spin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const R = require(`${__hooks}/rewardslib.js`)
  const C = require(`${__hooks}/cairo.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const cfg = R.config(e.app), today = C.dayNum()
  const slots = cfg.wheel.slots
  if (!cfg.wheel.on || !slots.length) lib.fail("العجلة مقفولة دلوقتي")
  const total = slots.reduce((a, s) => a + s.w, 0)
  let r = Math.floor(Math.random() * total), i = 0
  while (r >= slots[i].w) { r -= slots[i].w; i++ }
  let given = null
  e.app.runInTransaction((tx) => {
    const st = R.state(tx, me.id)
    if (st.getInt("spin") === today) lib.fail("لفّيت النهارده، استنى لبكرة 🎡")
    st.set("spin", today); tx.save(st)
    given = R.award(tx, me, "wheel", "wheel:" + me.id + ":" + today, [slots[i]], true)
  })
  // لو القطعة ماتدتش (مثلاً معاه فقاعة تانية شغالة) بنقوله بصراحة
  return e.json(200, { slot: i, item: R.named(e.app, [slots[i]])[0], given: !!given })
}, $apis.requireAuth("users"))
