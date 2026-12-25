// 💸 سحب الأرباح (المرحلة التانية)
// المضيف بيطلب → الطلب بيتخصم من الأرباح الجاهزة فوراً → المالك أو مساعد معاه صلاحية «السحب» بيحوّل يدوي
// برة الموقع ويعلّم «اتدفع» برقم التحويل، أو يرفض بسبب (والأرباح بترجع). مفيش أي خدمة دفع أوتوماتيك.
const DAY = 86400000
const METHODS = { vodafone: "فودافون كاش", etisalat: "اتصالات كاش", orange: "أورنج كاش", we: "وي باي", instapay: "إنستاباي", bank: "تحويل بنكي" }
// المحافظ: كل محفظة ليها بداية رقم
const WALLETS = { vodafone: "010", etisalat: "011", orange: "012", we: "015" }
const SETS = { all: ["vodafone", "etisalat", "orange", "we", "instapay", "bank"], vc_ip: ["vodafone", "etisalat", "orange", "we", "instapay"], vc: ["vodafone"] }
// رقم الطلب اللي بيظهر للمضيف والإدارة (آخر ٦ حروف من رقم السجل)
const orderNo = (id) => "#" + String(id || "").slice(-6).toUpperCase()
// سعر الدولار واحد للموقع كله: من «💳 الشحن» في اللوحة
const usdNow = (app) => { try { return require(`${__hooks}/toplib.js`).read(app).usd } catch (_) { return 53.9 } }
const FREQ = { daily: "مرة في اليوم", weekly: "مرة في الأسبوع", half: "مرتين في الشهر", monthly: "مرة في الشهر" }
const EARN_KINDS = "('gift','agent','newbie','invite','bonus','room','salary','hsal','asal')"

const lib = () => require(`${__hooks}/lib.js`)
const ol = () => require(`${__hooks}/ownerlib.js`)
const E = () => require(`${__hooks}/earnlib.js`)
const CT = () => require(`${__hooks}/cairo.js`)
const iso = (ms) => new Date(ms).toISOString().replace("T", " ")

// مين يراجع ويدفع: المالك، أو حد من الفريق معاه صلاحية «payouts» صريحة (الأدمن القديم لوحده مش كفاية)
function canPay(app, uid) {
  if (!uid) return false
  return ol().isOwner(app, uid) || ol().permsOf(app, uid).indexOf("payouts") >= 0
}

// بداية الفترة الحالية حسب «مرات السحب» + بداية الفترة الجاية (بتوقيت مصر)
function period(freq, now) {
  const C = CT()
  if (freq === "daily") { const s = C.todayStart(now); return { start: s, next: C.dayStart(C.dayNum(s) + 1) } }
  if (freq === "weekly") { const s = C.weekStart(now); return { start: s, next: C.dayStart(C.dayNum(s) + 7) } }
  const ms = C.monthStart(now)
  const nextMonth = C.monthStart(ms + 32 * DAY)
  if (freq === "half") {
    const mid = C.dayStart(C.dayNum(ms) + 15)
    return now >= mid ? { start: mid, next: nextMonth } : { start: ms, next: mid }
  }
  return { start: ms, next: nextMonth }
}

// أرقام عربي → إنجليزي، ومن غير مسافات أو شرط
function digits(s) {
  return String(s || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[\s-]/g, "")
}
// بيانات الاستلام: بنتأكد من الشكل بس، ومابنبعتهاش لأي مكان
function checkAccount(method, b) {
  const L = lib()
  const holder = String(b.holder || "").trim().slice(0, 60)
  const bank = String(b.bank || "").trim().slice(0, 40)
  let account = digits(b.account)
  if (WALLETS[method]) {
    if (!new RegExp("^" + WALLETS[method] + "\\d{8}$").test(account)) L.fail("رقم " + METHODS[method] + " لازم يبدأ بـ " + WALLETS[method] + " ويكون 11 رقم")
  } else if (method === "instapay") {
    const raw = String(b.account || "").trim().toLowerCase()
    if (/^[a-z0-9._-]{3,40}@instapay$/.test(raw)) account = raw
    else if (!/^01[0125]\d{8}$/.test(account)) L.fail("اكتب عنوان إنستاباي (مثلاً name@instapay) أو رقم الموبايل المربوط بيه")
    if (holder.length < 3) L.fail("اكتب الاسم اللي على حساب إنستاباي")
  } else if (method === "bank") {
    account = account.toUpperCase()
    if (!/^EG\d{27}$/.test(account) && !/^\d{8,20}$/.test(account)) L.fail("اكتب رقم الحساب أو الـ IBAN (بيبدأ بـ EG وبعده 27 رقم)")
    if (holder.length < 3) L.fail("اكتب اسم صاحب الحساب زي ما هو في البنك")
    if (bank.length < 2) L.fail("اكتب اسم البنك")
  } else L.fail("اختار طريقة الاستلام")
  return { account, holder, bank: method === "bank" ? bank : "" }
}

function sumEgp(app, where, p) {
  return E().sumQ(app, "SELECT COALESCE(SUM(egp),0) AS n FROM withdrawals WHERE " + where, p)
}

// حالة السحب لعضو: يقدر يطلب دلوقتي؟ ولو لأ ليه؟
function status(app, uid, P, now) {
  now = now || Date.now()
  const out = { can: false, why: "", nextAt: 0, monthUsed: 0, ageDays: 0, pendingId: "" }
  try { out.pendingId = app.findFirstRecordByFilter("withdrawals", "uid = {:u} && status = 'pending'", { u: uid }).id } catch (_) {}
  out.monthUsed = sumEgp(app, "uid = {:u} AND status IN ('pending','paid') AND created >= {:t}", { u: uid, t: iso(CT().monthStart(now)) })
  try { out.ageDays = Math.floor((now - new Date(app.findRecordById("users", uid).getString("created").replace(" ", "T")).getTime()) / DAY) } catch (_) {}
  const pr = period(P.freq, now)
  const inPeriod = E().sumQ(app, "SELECT COUNT(*) AS n FROM withdrawals WHERE uid = {:u} AND status IN ('pending','paid') AND created >= {:t}", { u: uid, t: iso(pr.start) })
  if (!P.wOn) out.why = "السحب مقفول دلوقتي"
  else if (out.pendingId) out.why = "عندك طلب سحب لسه بيتراجع"
  else if (out.ageDays < P.age) out.why = "حسابك لازم يكمّل " + P.age + " يوم قبل أول سحب"
  else if (inPeriod > 0) { out.why = "السحب " + FREQ[P.freq]; out.nextAt = pr.next }
  else if (P.monthMax && out.monthUsed >= P.monthMax) { out.why = "وصلت الحد الأقصى للشهر ده"; out.nextAt = CT().monthStart(CT().monthStart(now) + 32 * DAY) }
  out.can = !out.why
  return out
}

function row(r, full) {
  const o = {
    id: r.id, amount: r.getInt("amount"), egp: r.getInt("egp"), usd: r.getFloat("usd"), method: r.getString("method"),
    account: r.getString("account"), holder: r.getString("holder"), bank: r.getString("bank"),
    status: r.getString("status"), note: r.getString("note"), ref: r.getString("ref"), decided: r.getInt("decided"), created: r.getString("created"),
    no: orderNo(r.id), hasProof: !!r.getString("proof"),
  }
  if (full) { o.uid = r.getString("uid"); o.name = r.getString("name"); o.byName = r.getString("byName") }
  return o
}

function ledger(tx, uid, amount, kind, wdId) {
  const r = new Record(tx.findCollectionByNameOrId("earnings"))
  const now = Date.now()
  r.set("uid", uid); r.set("amount", amount); r.set("kind", kind); r.set("gift", wdId)
  r.set("base", 0); r.set("pct", 0); r.set("avail", now); r.set("month", E().monthKey(now)); r.set("cfgv", E().state(tx).v)
  tx.save(r)
}

// المضيف بيطلب سحب: b = { egp, method, account, holder, bank }
function request(app, uid, b) {
  const L = lib()
  let out
  app.runInTransaction((tx) => {
    const st = E().state(tx), P = st.cfg
    const s = status(tx, uid, P)
    if (!s.can) L.fail(s.why)
    const egp = parseInt(digits(b.egp), 10)
    if (!(egp > 0)) L.fail("اكتب المبلغ بالجنيه")
    if (egp < P.minW) L.fail("أقل سحب " + P.minW + " جنيه")
    if (P.monthMax && s.monthUsed + egp > P.monthMax) L.fail("باقيلك الشهر ده " + (P.monthMax - s.monthUsed) + " جنيه بس")
    const method = String(b.method || "")
    if ((SETS[P.wMethods] || SETS.all).indexOf(method) < 0) L.fail("طريقة الاستلام دي مش متاحة")
    const acc = checkAccount(method, b)
    const amount = egp * P.rate
    const avail = E().summary(tx, uid).available
    if (amount > avail) L.fail("أرباحك الجاهزة " + Math.floor(avail / P.rate) + " جنيه بس")
    const r = new Record(tx.findCollectionByNameOrId("withdrawals"))
    r.set("uid", uid); r.set("name", ol().nameOf(tx, uid).slice(0, 60)); r.set("amount", amount); r.set("egp", egp)
    const usd = usdNow(tx)
    r.set("usd", Math.round((egp / usd) * 100) / 100); r.set("rate", P.rate); r.set("usdRate", usd)
    r.set("method", method); r.set("account", acc.account); r.set("holder", acc.holder); r.set("bank", acc.bank)
    r.set("status", "pending"); r.set("cfgv", st.v)
    tx.save(r)
    ledger(tx, uid, -amount, "withdraw", r.id)
    out = r
  })
  ol().audit(app, uid, "money", "طلب سحب " + orderNo(out.id) + " " + out.getInt("egp") + " ج (" + METHODS[out.getString("method")] + ")", uid, { id: out.id })
  return row(out, false)
}

// المضيف بيلغي طلبه وهو لسه بيتراجع → الأرباح بترجع
function cancel(app, uid, id) {
  const L = lib()
  let r
  app.runInTransaction((tx) => {
    try { r = tx.findRecordById("withdrawals", String(id || "")) } catch (_) { L.fail("الطلب مش موجود") }
    if (r.getString("uid") !== uid) L.fail("الطلب مش موجود")
    if (r.getString("status") !== "pending") L.fail("الطلب ده اتراجع خلاص")
    r.set("status", "cancelled"); r.set("decided", Date.now())
    tx.save(r)
    ledger(tx, uid, r.getInt("amount"), "wd_back", r.id)
  })
  ol().audit(app, uid, "money", "لغى طلب سحب " + r.getInt("egp") + " ج", uid, { id: r.id })
  return true
}

// المراجعة: ok = اتدفع (لازم رقم التحويل) / رفض (لازم سبب، والأرباح بترجع)
function decide(app, actor, b) {
  const L = lib()
  const ok = !!b.ok
  const ref = String(b.ref || "").trim().slice(0, 60)
  const note = String(b.note || "").trim().slice(0, 160)
  if (ok && ref.length < 3) L.fail("اكتب رقم عملية التحويل")
  if (!ok && note.length < 3) L.fail("اكتب سبب الرفض — بيظهر للمضيف")
  // صورة التحويل (اختياري مع «اتحوّل»): المضيف بيشوفها
  const proof = ok ? String(b.proof || "") : ""
  if (proof && (!/^data:image\/(jpeg|png|webp);base64,/.test(proof) || proof.length > 450000)) L.fail("صورة التحويل مش نافعة — جرّب صورة تانية")
  let r
  app.runInTransaction((tx) => {
    try { r = tx.findRecordById("withdrawals", String(b.id || "")) } catch (_) { L.fail("الطلب مش موجود") }
    if (r.getString("status") !== "pending") L.fail("الطلب ده اتراجع قبل كده")
    if (r.getString("uid") === actor && !ol().isOwner(tx, actor)) L.fail("مينفعش تراجع طلب سحب بتاعك")
    r.set("status", ok ? "paid" : "rejected"); r.set("decided", Date.now()); r.set("ref", ok ? ref : ""); r.set("note", note)
    r.set("by", actor); r.set("byName", ol().nameOf(tx, actor).slice(0, 40))
    if (proof) r.set("proof", proof)
    tx.save(r)
    if (!ok) ledger(tx, r.getString("uid"), r.getInt("amount"), "wd_back", r.id)
  })
  ol().audit(app, actor, "money", (ok ? "دفع سحب " : "رفض سحب ") + orderNo(r.id) + " " + r.getInt("egp") + " ج لـ " + r.getString("name") + " (" + METHODS[r.getString("method")] + ")", r.getString("uid"), { id: r.id, ref, note })
  try {
    require(`${__hooks}/pushlib.js`).send(app, r.getString("uid"), ok
      ? { title: "✅ فلوس السحب اتحوّلت", body: "طلب " + orderNo(r.id) + ": " + r.getInt("egp") + " جنيه على " + METHODS[r.getString("method")] + " — رقم العملية " + ref + (proof ? " (صورة التحويل في صفحة أرباحي)" : ""), url: "#/earnings", tag: "withdraw" }
      : { title: "❌ طلب السحب اترفض", body: "طلب " + orderNo(r.id) + ": " + note + " — أرباحك رجعتلك", url: "#/earnings", tag: "withdraw" })
  } catch (_) {}
  return row(r, true)
}

// قايمة المراجعة: المستني (الأقدم الأول) + معلومات تساعد في كشف الغش + آخر اللي اتراجعوا
function queue(app) {
  const now = Date.now()
  const pending = app.findRecordsByFilter("withdrawals", "status = 'pending'", "created", 100, 0).map((r) => {
    const o = row(r, true), u = o.uid
    o.ageDays = 0; o.num = 0
    try { const usr = app.findRecordById("users", u); o.num = usr.getInt("num"); o.ageDays = Math.floor((now - new Date(usr.getString("created").replace(" ", "T")).getTime()) / DAY) } catch (_) {}
    o.earned = E().sumQ(app, "SELECT COALESCE(SUM(amount),0) AS n FROM earnings WHERE uid = {:u} AND kind IN " + EARN_KINDS, { u })
    const top = new DynamicModel({ src: "", n: 0 })
    try { app.db().newQuery("SELECT src, SUM(amount) AS n FROM earnings WHERE uid = {:u} AND kind = 'gift' GROUP BY src ORDER BY n DESC LIMIT 1").bind({ u }).one(top) } catch (_) {}
    const gifts = E().sumQ(app, "SELECT COALESCE(SUM(amount),0) AS n FROM earnings WHERE uid = {:u} AND kind = 'gift'", { u })
    o.topPct = gifts > 0 ? Math.round((top.n / gifts) * 100) : 0
    o.topName = top.src ? ol().nameOf(app, top.src) : ""
    o.paidBefore = E().sumQ(app, "SELECT COUNT(*) AS n FROM withdrawals WHERE uid = {:u} AND status = 'paid'", { u })
    return o
  })
  const done = app.findRecordsByFilter("withdrawals", "status != 'pending'", "-decided", 40, 0).map((r) => row(r, true))
  const month = CT().monthStart(now)
  return {
    pending, done, methods: METHODS,
    totals: { pendingEgp: sumEgp(app, "status = 'pending'", {}), paidMonthEgp: sumEgp(app, "status = 'paid' AND decided >= {:d}", { d: month }) },
  }
}

module.exports = { METHODS, WALLETS, orderNo, usdNow, SETS, FREQ, EARN_KINDS, canPay, period, status, request, cancel, decide, queue, row, sumEgp }
