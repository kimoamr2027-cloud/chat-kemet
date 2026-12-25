// 💳 الشحن: طرق الدفع (أرقام المالك من اللوحة) + الدعم — بيتحمّل بـ require جوه كل handler
// الباقات ثابتة هنا (PACKS) — بالوحدة الداخلية: ٥٠ كوين داخلي = ١ جنيه (العضو بيشوفها ×٣٠ = ١٥٠٠ للجنيه، cu.js)
// [جنيه، كوين داخلي] — من غير هدايا زيادة (موافقة صاحب المشروع)
const PACKS = [[10, 500], [25, 1250], [50, 2500], [100, 5000], [200, 10000], [500, 25000], [1000, 50000]]
const USD_DEF = 53.9 // سعر الدولار بالجنيه (الأدمن بيغيّره من اللوحة)
// 🎁 عرض أول شحنة: كوينز مجانية زيادة على أول شحنة للعضو لنفسه — مقفول (0) لحد ما المالك يفتحه
// النسبة من كوينز الباقة، وليها حد أقصى (بالوحدة الداخلية). الهدية كوينز مجانية: مابتعملش أرباح للمضيفين
const FIRST_PCTS = [0, 20, 50, 100]
const FIRST_MAXES = [1250, 2500, 5000] // = ٢٥ / ٥٠ / ١٠٠ جنيه

// [المفتاح، الاسم، اللون] — من غير لوجوهات الشركات (علامات تجارية)، بس اسم ولون
const METHODS = [
  ["vodafone", "فودافون كاش", "#e60000"],
  ["etisalat", "اتصالات كاش", "#3fa535"],
  ["orange", "أورنج كاش", "#ff7900"],
  ["we", "وي باي", "#5b2c91"],
  ["instapay", "إنستاباي", "#3b2a8f"],
]
const KEYS = METHODS.map((m) => m[0])
const nameOf = (k) => (METHODS.find((m) => m[0] === k) || METHODS[0])[1]

const digits = (s) => String(s == null ? "" : s).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
const PHONE = /^01[0125][0-9]{8}$/
const IPA = /^[a-z0-9._-]{2,40}@instapay$/

// عنوان الاستلام: رقم محفظة، ولإنستاباي رقم أو عنوان name@instapay
function cleanTo(k, v) {
  let s = digits(v).trim()
  if (!s) return ""
  if (k === "instapay") {
    s = s.toLowerCase().replace(/\s+/g, "")
    if (PHONE.test(s.replace(/[^0-9]/g, "")) && /^[0-9 +-]+$/.test(s)) return s.replace(/[^0-9]/g, "")
    if (IPA.test(s)) return s
    require(`${__hooks}/lib.js`).fail("عنوان إنستاباي غلط — اكتب رقم الموبايل أو name@instapay")
  }
  s = s.replace(/[^0-9]/g, "")
  if (!PHONE.test(s)) require(`${__hooks}/lib.js`).fail("رقم " + nameOf(k) + " غلط (11 رقم يبدأ بـ 01)")
  return s
}

// اللي العضو حوّل منه: رقم محفظة، ولإنستاباي رقم أو عنوان أو الاسم اللي على الحساب
function cleanSender(k, v) {
  const lib = require(`${__hooks}/lib.js`)
  const s = digits(v).trim()
  if (k === "instapay") {
    const t = s.replace(/[\u0000-\u001f<>]/g, "").slice(0, 40)
    if (t.length < 2) lib.fail("اكتب رقمك أو عنوانك على إنستاباي أو اسمك اللي على الحساب")
    return t
  }
  const n = s.replace(/[^0-9]/g, "")
  if (!PHONE.test(n)) lib.fail("اكتب رقم " + nameOf(k) + " اللي حوّلت منه صح (11 رقم)")
  return n
}

function read(app) {
  const lib = require(`${__hooks}/lib.js`)
  let d = {}
  try { d = lib.readJSON(app.findRecordById("config", "pay"), "data") || {} } catch (_) {}
  const methods = Object.assign({}, d.methods || {})
  if (!("vodafone" in methods) && d.vodafone) methods.vodafone = d.vodafone // القديم
  const usd = Number(d.usd) >= 10 && Number(d.usd) <= 1000 ? Number(d.usd) : USD_DEF
  const fp = FIRST_PCTS.indexOf(Number(d.firstPct)) >= 0 ? Number(d.firstPct) : 0
  const fm = FIRST_MAXES.indexOf(Number(d.firstMax)) >= 0 ? Number(d.firstMax) : 2500
  return { methods, support: d.support || "", usd, firstPct: fp, firstMax: fm }
}

// العضو لسه ماشحنش لنفسه قبل كده؟ (except = الطلب اللي بيتراجع دلوقتي)
function isFirst(app, uid, except) {
  if (!uid) return false
  const r = new DynamicModel({ n: 0 })
  try { app.db().newQuery("SELECT COUNT(*) AS n FROM topups WHERE owner = {:u} AND status = 'approved' AND (forUid = '' OR forUid IS NULL) AND id != {:x}").bind({ u: uid, x: except || "" }).one(r) } catch (_) { return false }
  return r.n === 0
}
const firstOf = (cfg, coins) => (cfg.firstPct > 0 ? Math.min(Math.floor((coins * cfg.firstPct) / 100), cfg.firstMax) : 0)
// جوه transaction الموافقة: لو دي أول شحنة → هدية مجانية. بيرجّع الهدية (أو 0)
function firstBonus(tx, uid, coins, rid) {
  const cfg = read(tx)
  const bonus = firstOf(cfg, coins)
  if (!bonus || !isFirst(tx, uid, rid)) return 0
  require(`${__hooks}/gamelib.js`).addCoins(tx, uid, bonus, "first-topup", "🎁 هدية أول شحنة (" + cfg.firstPct + "%)")
  return bonus
}

function supportOf(app, cfg) {
  const lib = require(`${__hooks}/lib.js`)
  let uid = cfg.support || lib.roles(app).admins[0] || ""
  if (!uid) return null
  try { const u = app.findRecordById("users", uid); return { uid, name: u.getString("name"), num: u.getInt("num") } } catch (_) { return null }
}

// للأعضاء: الطرق المتاحة بس (اللي ليها رقم)
function publicInfo(app, uid) {
  const cfg = read(app)
  const list = METHODS.filter((m) => cfg.methods[m[0]]).map((m) => ({ k: m[0], name: m[1], color: m[2], to: cfg.methods[m[0]] }))
  const off = require(`${__hooks}/ownerlib.js`).isOn(app, "topupOff")
  const sup = supportOf(app, cfg)
  return { vodafone: cfg.methods.vodafone || "", methods: list, off, support: sup ? { uid: sup.uid, name: sup.name } : null, usd: cfg.usd, packs: PACKS,
    first: uid && cfg.firstPct > 0 && isFirst(app, uid, "") ? { pct: cfg.firstPct, max: cfg.firstMax } : null }
}

// للأدمن: كل الطرق (حتى الفاضية) + الدعم
function adminInfo(app) {
  const cfg = read(app)
  return { methods: METHODS.map((m) => ({ k: m[0], name: m[1], color: m[2], to: cfg.methods[m[0]] || "" })), support: supportOf(app, cfg), usd: cfg.usd,
    firstPct: cfg.firstPct, firstMax: cfg.firstMax, firstPcts: FIRST_PCTS, firstMaxes: FIRST_MAXES }
}

function save(app, body) {
  const lib = require(`${__hooks}/lib.js`)
  const b = body || {}
  const cur = read(app)
  const methods = Object.assign({}, cur.methods)
  if (b.methods && typeof b.methods === "object") for (const k of KEYS) if (k in b.methods) methods[k] = cleanTo(k, b.methods[k])
  if ("vodafone" in b && !(b.methods && "vodafone" in b.methods)) methods.vodafone = cleanTo("vodafone", b.vodafone) // القديم
  let support = cur.support
  if ("support" in b) {
    const q = String(b.support == null ? "" : b.support).trim()
    if (!q) support = ""
    else {
      const u = require(`${__hooks}/p4lib.js`).findMember(app, q)
      if (!u) lib.fail("عضو الدعم مش موجود — اكتب رقم العضو")
      support = u.id
    }
  }
  let usd = cur.usd
  if ("usd" in b) {
    usd = Math.round(Number(String(digits(b.usd)).replace(/[^0-9.]/g, "")) * 100) / 100
    if (!(usd >= 10 && usd <= 1000)) lib.fail("سعر الدولار غلط — اكتب رقم بين ١٠ و ١٠٠٠ جنيه")
  }
  let firstPct = cur.firstPct, firstMax = cur.firstMax
  if ("firstPct" in b) { firstPct = Number(b.firstPct); if (FIRST_PCTS.indexOf(firstPct) < 0) lib.fail("نسبة عرض أول شحنة غلط") }
  if ("firstMax" in b) { firstMax = Number(b.firstMax); if (FIRST_MAXES.indexOf(firstMax) < 0) lib.fail("الحد الأقصى لعرض أول شحنة غلط") }
  let r
  try { r = app.findRecordById("config", "pay") } catch (_) { r = new Record(app.findCollectionByNameOrId("config")); r.set("id", "pay") }
  r.set("data", { vodafone: methods.vodafone || "", methods, support, usd, firstPct, firstMax })
  app.save(r)
  return adminInfo(app)
}

module.exports = { PACKS, METHODS, KEYS, nameOf, cleanSender, read, publicInfo, adminInfo, save, supportOf, isFirst, firstOf, firstBonus }
