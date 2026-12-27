/// <reference path="../pb_data/types.d.ts" />
// 👨‍👩‍👧 العائلات: فتح عائلة، طلبات الانضمام، الأدوار، الترتيب الأسبوعي، وإدارة العائلات من اللوحة (الحسابات في familylib.js)

// الإعدادات اللي الأعضاء محتاجينها
routerAdd("GET", "/api/kemet/family/cfg", (e) => {
  const c = require(`${__hooks}/familylib.js`).cfg(e.app)
  return e.json(200, { on: c.on, minLv: c.minLv })
}, $apis.requireAuth("users"))

// القايمة: الأعلى في النقط أو البحث + ترتيب الأسبوع + عائلتي
routerAdd("GET", "/api/kemet/families", (e) => {
  const F = require(`${__hooks}/familylib.js`)
  const app = e.app
  const c = F.cfg(app)
  const q = String(e.request.url.query().get("q") || "").trim().slice(0, 30)
  let list
  if (q) {
    const n = parseInt(q.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)), 10)
    list = n > 0 ? app.findRecordsByFilter("families", "num = {:n}", "", 1, 0, { n }) : []
    if (!list.length) list = app.findRecordsByFilter("families", "name ~ {:q}", "-pts", 30, 0, { q })
  } else list = app.findRecordsByFilter("families", "id != ''", "-pts", 30, 0)
  const week = app.findRecordsByFilter("families", "weekKey = {:w} && weekPts > 0", "-weekPts", 10, 0, { w: F.weekKey() })
  const mine = F.familyOf(app, e.auth.id)
  const m = F.membership(app, e.auth.id)
  const lv = require(`${__hooks}/levellib.js`).levelOf((() => { try { return app.findRecordById("levels", e.auth.id).getInt("xp") } catch (_) { return 0 } })())
  return e.json(200, {
    on: c.on, minLv: c.minLv, myLv: lv, guest: e.auth.getBool("guest"),
    list: list.map((f) => F.view(app, f, c)), week: week.map((f) => F.view(app, f, c)),
    mine: mine ? { id: mine.fam.id, role: mine.role } : null,
    pending: m && m.getString("role") === "pending" ? m.getString("family") : "",
    cooldown: m && m.getInt("leftAt") ? Math.max(0, m.getInt("leftAt") + F.COOLDOWN - Date.now()) : 0,
  })
}, $apis.requireAuth("users"))

// صفحة العائلة: البيانات والأعضاء، والطلبات للكبير والنواب
routerAdd("GET", "/api/kemet/family/one", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const F = require(`${__hooks}/familylib.js`)
  const app = e.app
  let f
  try { f = app.findRecordById("families", String(e.request.url.query().get("id") || "")) } catch (_) { lib.fail("العائلة مش موجودة") }
  const rows = app.findRecordsByFilter("family_members", "family = {:f}", "joinedAt", 600, 0, { f: f.id })
  const mine = F.membership(app, e.auth.id)
  const myRole = mine && mine.getString("family") === f.id ? mine.getString("role") : ""
  const boss = myRole === "owner" || myRole === "vice"
  const order = { owner: 0, vice: 1, member: 2 }
  const people = []
  const pending = []
  for (const r of rows) {
    const role = r.getString("role")
    let name = "عضو", num = 0
    try { const u = app.findRecordById("users", r.id); name = u.getString("name"); num = u.getInt("num") } catch (_) {}
    if (role === "pending") { if (boss) pending.push({ uid: r.id, name, num }) } else people.push({ uid: r.id, name, num, role })
  }
  people.sort((a, b) => order[a.role] - order[b.role])
  return e.json(200, { family: F.view(app, f), members: people, pending, myRole })
}, $apis.requireAuth("users"))

// شارات العائلات جنب الأسامي (لحد ١٠٠ عضو مرة واحدة)
routerAdd("GET", "/api/kemet/family/of", (e) => {
  const F = require(`${__hooks}/familylib.js`)
  const app = e.app
  const ids = String(e.request.url.query().get("uids") || "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 100)
  const out = {}
  if (!ids.length) return e.json(200, out)
  const top = F.weekWinner(app)
  const ph = ids.map((_, i) => "{:u" + i + "}").join(",")
  const params = {}
  ids.forEach((u, i) => { params["u" + i] = u })
  const rows = arrayOf(new DynamicModel({ u: "", id: "", name: "", emoji: "" }))
  app.db().newQuery("SELECT m.id AS u, f.id AS id, f.name AS name, f.emoji AS emoji FROM family_members m JOIN families f ON f.id = m.family WHERE m.id IN (" + ph + ") AND m.role IN ('owner','vice','member')").bind(params).all(rows)
  for (const r of rows) out[r.u] = { id: r.id, name: r.name, emoji: r.emoji, top: r.id === top }
  return e.json(200, out)
}, $apis.requireAuth("users"))

// ➕ فتح عائلة (ببلاش)
routerAdd("POST", "/api/kemet/family/create", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const F = require(`${__hooks}/familylib.js`)
  const app = e.app
  const me = e.auth
  const c = F.cfg(app)
  if (!c.on) lib.fail("العائلات متوقفة دلوقتي")
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تفتح عائلة")
  if (lib.appBanned(app, me.id)) lib.forbid("حسابك محظور")
  let xp = 0
  try { xp = app.findRecordById("levels", me.id).getInt("xp") } catch (_) {}
  const lv = require(`${__hooks}/levellib.js`).levelOf(xp)
  if (lv < c.minLv) lib.fail("لازم توصل لمستوى " + c.minLv + " علشان تفتح عائلة (انت دلوقتي " + lv + ")")
  const b = e.requestInfo().body || {}
  const v = F.clean(lib, app, me, b, true)
  let id
  app.runInTransaction((tx) => {
    const m = F.membership(tx, me.id)
    if (m && m.getString("family") && m.getString("role") !== "pending") lib.fail("انت في عائلة بالفعل. اخرج منها الأول")
    if (m && m.getInt("leftAt") && Date.now() - m.getInt("leftAt") < F.COOLDOWN) lib.fail("لسه خارج من عائلة. استنى يوم من وقت ما خرجت")
    if (tx.findRecordsByFilter("families", "name = {:n}", "", 1, 0, { n: v.name }).length) lib.fail("الاسم ده موجود، اختار اسم تاني")
    const f = new Record(tx.findCollectionByNameOrId("families"))
    f.set("num", F.nextNum(tx)); f.set("name", v.name); f.set("emoji", v.emoji); f.set("bio", v.bio || "")
    f.set("owner", me.id); f.set("members", 1); f.set("pts", 0); f.set("weekKey", F.weekKey()); f.set("weekPts", 0)
    tx.save(f)
    F.setMember(tx, me.id, f.id, "owner")
    id = f.id
  })
  return e.json(200, { id })
}, $apis.requireAuth("users"))

// حركات الأعضاء جوه العائلة
routerAdd("POST", "/api/kemet/family/act", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const F = require(`${__hooks}/familylib.js`)
  const app = e.app
  const me = e.auth
  const b = e.requestInfo().body || {}
  const action = String(b.action || "")
  const target = String(b.uid || "")
  const c = F.cfg(app)
  let out = { ok: true }
  app.runInTransaction((tx) => {
    const m = F.membership(tx, me.id)
    const myFam = m && m.getString("role") !== "pending" ? m.getString("family") : ""
    const myRole = myFam ? m.getString("role") : ""
    const getFam = (id) => { try { return tx.findRecordById("families", id) } catch (_) { lib.fail("العائلة مش موجودة") } }
    const tMember = (fid) => {
      const t = F.membership(tx, target)
      if (!t || t.getString("family") !== fid) lib.fail("العضو ده مش في عائلتك")
      return t
    }
    if (action === "request") {
      if (!c.on) lib.fail("العائلات متوقفة دلوقتي")
      if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
      if (myFam) lib.fail("انت في عائلة بالفعل")
      if (m && m.getInt("leftAt") && Date.now() - m.getInt("leftAt") < F.COOLDOWN) lib.fail("لسه خارج من عائلة. استنى يوم من وقت ما خرجت")
      const f = getFam(String(b.id || ""))
      if (f.getInt("members") >= F.maxOf(c, F.lvOf(f.getInt("pts")))) lib.fail("العائلة دي كاملة")
      F.setMember(tx, me.id, f.id, "pending")
      F.push(tx, f.getString("owner"), "👨‍👩‍👧 طلب انضمام", me.getString("name") + " عايز يدخل «" + f.getString("name") + "»", "/family/" + f.id)
    } else if (action === "cancel") {
      if (!m || m.getString("role") !== "pending") lib.fail("مفيش طلب")
      m.set("family", ""); m.set("role", ""); tx.save(m)
    } else if (action === "leave") {
      if (!myFam) lib.fail("انت مش في عائلة")
      if (myRole === "owner") lib.fail("انت قائد العائلة. سلّم الكبارة لحد تاني الأول، أو اقفل العائلة")
      F.leave(tx, me.id); F.recount(tx, myFam)
    } else if (action === "disband") {
      if (myRole !== "owner") lib.forbid("قائد العائلة بس")
      const f = getFam(myFam)
      for (const r of tx.findRecordsByFilter("family_members", "family = {:f}", "", 1000, 0, { f: f.id })) {
        if (r.getString("role") === "pending") { r.set("family", ""); r.set("role", ""); tx.save(r) } else F.leave(tx, r.id)
      }
      tx.delete(f)
    } else if (["accept", "reject", "kick", "vice", "unvice", "transfer"].indexOf(action) >= 0) {
      if (myRole !== "owner" && myRole !== "vice") lib.forbid("الكبير والنواب بس")
      if (target === me.id) lib.fail("مينفعش على نفسك")
      const f = getFam(myFam)
      const t = tMember(f.id)
      const tRole = t.getString("role")
      if (action === "accept" || action === "reject") {
        if (tRole !== "pending") lib.fail("مفيش طلب من العضو ده")
        if (action === "accept") {
          if (f.getInt("members") >= F.maxOf(c, F.lvOf(f.getInt("pts")))) lib.fail("العائلة كاملة")
          F.setMember(tx, target, f.id, "member"); F.recount(tx, f.id)
          F.push(tx, target, "👨‍👩‍👧 اتقبلت في العائلة", "أهلاً بيك في «" + f.getString("name") + "»", "/family/" + f.id)
        } else { t.set("family", ""); t.set("role", ""); tx.save(t) }
      } else if (action === "kick") {
        if (tRole === "pending") lib.fail("ده طلب، ارفضه")
        if (tRole === "owner" || (tRole === "vice" && myRole !== "owner")) lib.forbid("مينفعش تطرد " + (tRole === "owner" ? "الكبير" : "نايب"))
        F.leave(tx, target); F.recount(tx, f.id)
      } else {
        if (myRole !== "owner") lib.forbid("قائد العائلة بس")
        if (action === "vice") {
          if (tRole !== "member") lib.fail("العضو ده مش عضو عادي")
          if (tx.countRecords("family_members", $dbx.exp("family = {:f} AND role = 'vice'", { f: f.id })) >= F.VICES) lib.fail("أقصى حاجة " + F.VICES + " نواب")
          t.set("role", "vice"); tx.save(t)
        } else if (action === "unvice") {
          if (tRole !== "vice") lib.fail("العضو ده مش نايب")
          t.set("role", "member"); tx.save(t)
        } else {
          if (tRole === "pending") lib.fail("العضو ده لسه مادخلش")
          t.set("role", "owner"); tx.save(t)
          m.set("role", "vice"); tx.save(m)
          f.set("owner", target); tx.save(f)
          F.push(tx, target, "👑 بقيت قائد العائلة", "«" + f.getString("name") + "» بقت مسؤوليتك", "/family/" + f.id)
        }
      }
    } else if (action === "edit") {
      if (myRole !== "owner") lib.forbid("قائد العائلة بس")
      const f = getFam(myFam)
      const v = F.clean(lib, tx, me, b, false)
      if (v.name && v.name !== f.getString("name") && tx.findRecordsByFilter("families", "name = {:n} && id != {:i}", "", 1, 0, { n: v.name, i: f.id }).length) lib.fail("الاسم ده موجود، اختار اسم تاني")
      for (const k in v) f.set(k, v[k])
      tx.save(f)
    } else lib.fail("حركة غلط")
  })
  return e.json(200, out)
}, $apis.requireAuth("users"))

// 🛡 لوحة الأدمن: القايمة والإعدادات
routerAdd("GET", "/api/kemet/admin/families", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const F = require(`${__hooks}/familylib.js`)
  const acc = require(`${__hooks}/memberslib.js`).access(e)
  if (!acc.view) lib.forbid()
  const app = e.app
  const q = String(e.request.url.query().get("q") || "").trim().slice(0, 30)
  const n = parseInt(q, 10)
  let list = q ? (n > 0 ? app.findRecordsByFilter("families", "num = {:n}", "", 1, 0, { n }) : []) : app.findRecordsByFilter("families", "id != ''", "-created", 100, 0)
  if (q && !list.length) list = app.findRecordsByFilter("families", "name ~ {:q}", "-pts", 50, 0, { q })
  const c = F.cfg(app)
  const changes = app.findRecordsByFilter("audit", "kind = 'family'", "-created,-id", 30, 0).map((r) => ({ id: r.id, by: r.getString("actorName"), at: r.getString("created"), action: r.getString("action") }))
  return e.json(200, {
    list: list.map((f) => { const v = F.view(app, f, c); let on = ""; try { on = app.findRecordById("users", v.owner).getString("name") } catch (_) {} return Object.assign(v, { ownerName: on }) }),
    total: app.countRecords("families"), cfg: c, hard: F.HARD, edit: acc.edit, full: acc.full, changes,
  })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/admin/families/act", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const F = require(`${__hooks}/familylib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  const acc = require(`${__hooks}/memberslib.js`).access(e)
  if (!acc.edit) lib.forbid()
  const app = e.app
  const b = e.requestInfo().body || {}
  const action = String(b.action || "")
  const reason = String(b.reason || "").trim().slice(0, 200)
  let f
  try { f = app.findRecordById("families", String(b.id || "")) } catch (_) { lib.fail("العائلة مش موجودة") }
  const name = f.getString("name"), tag = "عائلة " + f.getInt("num")
  let text = ""
  app.runInTransaction((tx) => {
    const r = tx.findRecordById("families", f.id)
    if (action === "name") { r.set("name", "عائلة " + r.getInt("num")); tx.save(r); text = "تغيير اسم عائلة «" + name + "» (مش مناسب)" }
    else if (action === "emoji") { r.set("emoji", "👪"); tx.save(r); text = "تغيير شعار عائلة «" + name + "»" }
    else if (action === "bio") { r.set("bio", ""); tx.save(r); text = "مسح نبذة عائلة «" + name + "»" }
    else if (action === "close") {
      if (!reason) lib.fail("اكتب سبب القفل")
      for (const m of tx.findRecordsByFilter("family_members", "family = {:f}", "", 1000, 0, { f: r.id })) {
        m.set("family", ""); m.set("role", ""); tx.save(m) // من غير مهلة اليوم، لأن الإدارة هي اللي قفلت
      }
      tx.delete(r)
      text = "قفل عائلة «" + name + "»"
    } else lib.fail("حركة غلط")
    O.audit(tx, e.auth.id, "family", text + (reason ? " · " + reason : ""), tag, { action, reason })
  })
  if (action === "close") F.push(app, f.getString("owner"), "👨‍👩‍👧 عائلتك اتقفلت", "الإدارة قفلت «" + name + "»: " + reason, "/families")
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/admin/familycfg", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  if (!lib.isAdmin(e.app, e.auth.id) && !O.isOwner(e.app, e.auth.id)) lib.forbid()
  return e.json(200, { cfg: require(`${__hooks}/familylib.js`).save(e.app, e.auth, e.requestInfo().body || {}) })
}, $apis.requireAuth("users"))
