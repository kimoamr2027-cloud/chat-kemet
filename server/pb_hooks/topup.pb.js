// شحن الكوينز بفودافون كاش (يدوي): العضو بيحوّل ويبعت الطلب، والأدمن بيتأكد من فودافون كاش ويوافق
// الباقات في toplib.js (٥٠ كوين داخلي بجنيه، من غير هدايا) — نفس اللي في src/topup.js

// طرق الدفع المتاحة + الباقات + الدعم (لأي عضو). vodafone فاضل للنسخ القديمة
routerAdd("GET", "/api/kemet/pay", (e) => {
  const T = require(`${__hooks}/toplib.js`)
  return e.json(200, T.publicInfo(e.app, e.auth.id))
}, $apis.requireAuth("users"))

// الأدمن: كل الطرق بأرقامها + عضو الدعم
routerAdd("GET", "/api/kemet/pay/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "topup")) lib.forbid("للأدمن بس")
  return e.json(200, require(`${__hooks}/toplib.js`).adminInfo(e.app))
}, $apis.requireAuth("users"))

// الأدمن بيغيّر الأرقام: { methods: {vodafone, etisalat, orange, we, instapay}, support } (أو vodafone لوحده زي الأول)
routerAdd("POST", "/api/kemet/pay", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!lib.isAdmin(e.app, e.auth.id)) lib.forbid("للأدمن بس")
  const T = require(`${__hooks}/toplib.js`)
  const out = T.save(e.app, e.requestInfo().body || {})
  try { require(`${__hooks}/ownerlib.js`).audit(e.app, e.auth.id, "money", "غيّر أرقام الشحن", "") } catch (_) {}
  return e.json(200, Object.assign({ vodafone: (out.methods.find((m) => m.k === "vodafone") || {}).to || "" }, out))
}, $apis.requireAuth("users"))

// 🎁 الشحن لصاحبك: مين صاحب الرقم ده؟
routerAdd("GET", "/api/kemet/topup/who", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const u = require(`${__hooks}/p4lib.js`).findMember(e.app, e.requestInfo().query.q)
  if (!u || u.getBool("guest")) lib.fail("مفيش عضو بالرقم ده")
  if (u.id === e.auth.id) lib.fail("ده رقمك انت 🙂")
  return e.json(200, { uid: u.id, name: u.getString("name"), num: u.getInt("num") })
}, $apis.requireAuth("users"))

// العضو بيبعت طلب شحن
routerAdd("POST", "/api/kemet/topup", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const PACKS = require(`${__hooks}/toplib.js`).PACKS
  const me = e.auth
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  if (require(`${__hooks}/ownerlib.js`).isOn(e.app, "topupOff")) lib.fail("الشحن متوقف مؤقتاً — جرّب كمان شوية")
  const b = e.requestInfo().body || {}
  const p = PACKS[parseInt(b.pack, 10)]
  if (!p) lib.fail("باقة غلط")
  const T = require(`${__hooks}/toplib.js`)
  const method = T.KEYS.indexOf(String(b.method || "")) >= 0 ? String(b.method) : "vodafone" // النسخ القديمة مابتبعتش method
  if (!T.read(e.app).methods[method]) lib.fail(T.nameOf(method) + " مش متاح دلوقتي — اختار طريقة تانية")
  const sender = T.cleanSender(method, b.sender)
  // 🎁 لصاحبك (اختياري): رقم العضو
  let forU = null
  if (b.to) {
    forU = require(`${__hooks}/p4lib.js`).findMember(e.app, b.to)
    if (!forU || forU.getBool("guest")) lib.fail("مفيش عضو بالرقم ده")
    if (forU.id === me.id) forU = null
    else if (lib.appBanned(e.app, forU.id)) lib.fail("العضو ده محظور")
  }
  const proof = String(b.proof || "")
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(proof) || proof.length > 450000) lib.fail("ارفع صورة رسالة التحويل")
  // بصمة الصورة: نفس صورة التحويل مينفعش تتبعت في طلب تاني (حتى بعد ما الطلب الأول يتوافق عليه وصورته تتمسح)
  const proofHash = $security.sha256(proof)
  let r
  // العدّ والإضافة في transaction واحدة: طلبات كتير في نفس اللحظة مايعدّوش الحد (٣ مستنيين)
  e.app.runInTransaction((tx) => {
    const pending = tx.findRecordsByFilter("topups", "owner = {:me} && status = 'pending'", "", 10, 0, { me: me.id })
    if (pending.length >= 3) lib.fail("عندك 3 طلبات مستنية — استنى الأدمن يراجعهم")
    const dup = tx.findRecordsByFilter("topups", "proofHash = {:h} && status != 'rejected'", "", 1, 0, { h: proofHash })
    if (dup.length) lib.fail("صورة التحويل دي اتبعتت قبل كده في طلب تاني — ابعت صورة التحويل الجديد")
    r = new Record(tx.findCollectionByNameOrId("topups"))
    r.set("owner", me.id); r.set("name", me.getString("name")); r.set("egp", p[0]); r.set("coins", p[1])
    r.set("sender", sender); r.set("proof", proof); r.set("proofHash", proofHash); r.set("status", "pending"); r.set("method", method)
    if (forU) { r.set("forUid", forU.id); r.set("forName", forU.getString("name").slice(0, 30)) }
    tx.save(r)
  })
  // إشعار للأدمن
  const push = require(`${__hooks}/pushlib.js`)
  for (const a of lib.roles(e.app).admins) {
    try { push.send(e.app, a, { title: "💳 طلب شحن جديد", body: me.getString("name") + " حوّل " + p[0] + " جنيه بـ" + T.nameOf(method) + " (" + require(`${__hooks}/cu.js`).c(p[1]) + " كوين)" + (forU ? " لـ " + forU.getString("name") : ""), url: "#/admin", tag: "topup" }) } catch (_) {}
  }
  return e.json(200, { id: r.id })
}, $apis.requireAuth("users"))

// الأدمن: الطلبات (المستنية بصورها + آخر اللي اتراجعوا)
routerAdd("GET", "/api/kemet/topups", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "topup")) lib.forbid("للأدمن بس")
  const row = (r, withProof) => ({ id: r.id, owner: r.getString("owner"), name: r.getString("name"), egp: r.getInt("egp"), coins: r.getInt("coins"), sender: r.getString("sender"),
    status: r.getString("status"), note: r.getString("note"), created: r.getString("created"), decided: r.getInt("decided"), proof: withProof ? r.getString("proof") : "",
    method: r.getString("method") || "vodafone", forUid: r.getString("forUid"), forName: r.getString("forName") })
  const pending = e.app.findRecordsByFilter("topups", "status = 'pending'", "created", 100, 0).map((r) => row(r, true))
  const done = e.app.findRecordsByFilter("topups", "status != 'pending'", "-decided", 30, 0).map((r) => row(r, false))
  return e.json(200, { pending, done })
}, $apis.requireAuth("users"))

// الأدمن بيوافق أو يرفض
routerAdd("POST", "/api/kemet/topup/decide", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "topup")) lib.forbid("للأدمن بس")
  const b = e.requestInfo().body || {}
  const ok = !!b.ok
  let r, first = 0
  e.app.runInTransaction((tx) => {
    try { r = tx.findRecordById("topups", String(b.id || "")) } catch (_) { lib.fail("الطلب مش موجود") }
    if (r.getString("status") !== "pending") lib.fail("الطلب ده اتراجع قبل كده")
    r.set("status", ok ? "approved" : "rejected"); r.set("decided", Date.now()); r.set("note", String(b.note || "").slice(0, 120))
    r.set("proof", "") // الصورة مش محتاجينها بعد المراجعة
    tx.save(r)
    const T = require(`${__hooks}/toplib.js`)
    const how = T.nameOf(r.getString("method") || "vodafone")
    const forUid = r.getString("forUid")
    // 🎁 لصاحبك: الكوينز (مدفوعة) بتنزل عنده هو. خصم وكيل الشحن للي بيشحن لنفسه بس
    if (ok && forUid) g.addCoins(tx, forUid, r.getInt("coins"), "topup", "شحن من " + r.getString("name") + " (" + r.getInt("egp") + " جنيه بـ" + how + ")")
    if (ok && !forUid) g.addCoins(tx, r.getString("owner"), r.getInt("coins"), "topup", "شحن " + r.getInt("egp") + " جنيه بـ" + how)
    // 🎁 عرض أول شحنة (لو مفتوح): للي بيشحن لنفسه، أول مرة بس
    if (ok && !forUid) first = T.firstBonus(tx, r.getString("owner"), r.getInt("coins"), r.id)
    if (ok && !forUid) { try { require(`${__hooks}/p4lib.js`).topupBonus(tx, r.getString("owner"), r.getInt("coins")) } catch (err) { console.log("seller bonus: " + err) } }
  })
  require(`${__hooks}/ownerlib.js`).audit(e.app, e.auth.id, "money", (ok ? "قبل شحن " : "رفض شحن ") + r.getInt("egp") + " ج (" + require(`${__hooks}/cu.js`).c(r.getInt("coins")) + " كوين) لـ " + r.getString("name") + (first ? " + هدية أول شحنة " + require(`${__hooks}/cu.js`).c(first) + " كوين" : ""), r.getString("owner"), { id: r.id, note: r.getString("note") })
  const push = require(`${__hooks}/pushlib.js`)
  try {
    push.send(e.app, r.getString("owner"), ok
      ? (r.getString("forUid")
        ? { title: "✅ الشحن وصل لصاحبك", body: "نزل " + require(`${__hooks}/cu.js`).c(r.getInt("coins")) + " كوين لـ " + r.getString("forName"), url: "#/me", tag: "topup" }
        : { title: "✅ الكوينز نزلت!", body: "اتشحنلك " + require(`${__hooks}/cu.js`).c(r.getInt("coins")) + " كوين" + (first ? " + " + require(`${__hooks}/cu.js`).c(first) + " هدية أول شحنة 🎁" : "") + " — استمتع 👑", url: "#/games", tag: "topup" })
      : { title: "❌ طلب الشحن اترفض", body: r.getString("note") || "التحويل ماوصلش — كلّم الأدمن", url: "#/games", tag: "topup" })
  } catch (_) {}
  if (ok && r.getString("forUid")) {
    try { push.send(e.app, r.getString("forUid"), { title: "🎁 " + r.getString("name") + " شحنلك!", body: "نزلك " + require(`${__hooks}/cu.js`).c(r.getInt("coins")) + " كوين هدية", url: "#/me", tag: "topup-gift" }) } catch (_) {}
  }
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// الأدمن: مكسب الشات (من الشحن) + الناس بتصرف الكوينز على إيه
routerAdd("GET", "/api/kemet/earnings", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "finance")) lib.forbid("للأدمن بس")
  const CT = require(`${__hooks}/cairo.js`) // توقيت مصر بالصيفي
  const DAY = 86400000
  const tn = CT.dayNum()
  const today = CT.dayStart(tn)
  const d = CT.local()
  const week = CT.dayStart(tn - ((d.getUTCDay() + 1) % 7)) // الأسبوع بيبدأ السبت
  const month = CT.monthStart()
  const sumSince = (since) => {
    const r = new DynamicModel({ egp: 0, n: 0, payers: 0 })
    e.app.db().newQuery("SELECT COALESCE(SUM(egp),0) AS egp, COUNT(*) AS n, COUNT(DISTINCT owner) AS payers FROM topups WHERE status = 'approved' AND decided >= {:s}").bind({ s: since }).one(r)
    return { egp: r.egp, n: r.n, payers: r.payers }
  }
  // آخر ٧ أيام (بالجنيه)
  const days = []
  for (let i = 6; i >= 0; i--) {
    const from = CT.dayStart(tn - i)
    const r = new DynamicModel({ egp: 0 })
    e.app.db().newQuery("SELECT COALESCE(SUM(egp),0) AS egp FROM topups WHERE status = 'approved' AND decided >= {:a} AND decided < {:b}").bind({ a: from, b: CT.dayStart(tn - i + 1) }).one(r)
    days.push({ at: from, egp: r.egp })
  }
  // الكوينز اتصرفت على إيه الشهر ده
  const iso = new Date(month).toISOString().replace("T", " ")
  const rows = arrayOf(new DynamicModel({ kind: "", coins: 0 }))
  e.app.db().newQuery("SELECT kind, COALESCE(SUM(-amount),0) AS coins FROM coinlog WHERE amount < 0 AND created >= {:s} GROUP BY kind").bind({ s: iso }).all(rows)
  const spent = {}
  for (const r of rows) spent[r.kind] = r.coins
  // الخواتم: اللي رجع (رفض أو إلغاء) مايتحسبش
  const back = new DynamicModel({ coins: 0 })
  e.app.db().newQuery("SELECT COALESCE(SUM(amount),0) AS coins FROM coinlog WHERE kind = 'ring-back' AND created >= {:s}").bind({ s: iso }).one(back)
  if (spent.ring) spent.ring = Math.max(0, spent.ring - back.coins)
  const pending = new DynamicModel({ n: 0, egp: 0 })
  e.app.db().newQuery("SELECT COUNT(*) AS n, COALESCE(SUM(egp),0) AS egp FROM topups WHERE status = 'pending'").bind({}).one(pending)
  return e.json(200, { today: sumSince(today), week: sumSince(week), month: sumSince(month), all: sumSince(0), days, spent, pending: { n: pending.n, egp: pending.egp } })
}, $apis.requireAuth("users"))
