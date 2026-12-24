// 👑 مركز القيادة: المالك + فريق الإدارة بصلاحيات مفصّلة + سجل التدقيق + مفاتيح الطوارئ
// بيتحمّل بـ require جوه كل handler (زي lib.js)

// الصلاحيات اللي ينفع تتدي للفريق (المالك عنده كل حاجة)
const PERMS = {
  stats: "الإحصائيات",
  topup: "قبول ورفض طلبات الشحن",
  finance: "مشاهدة المكسب ودفتر الكوينز",
  payouts: "مراجعة ودفع طلبات سحب الأرباح",
  reports: "مراجعة البلاغات",
  ban: "الحظر من التطبيق وفكّه",
  content: "هدايا الفيديو والإيموشنات",
  diag: "سجل الأخطاء",
  live: "اللايف: إنهاء ومنع",
  stars: "المشاهير",
  banners: "البانرات",
  words: "الكلمات الممنوعة",
  gamesView: "مشاهدة إحصائيات وسجل لاكي جيمز (من غير تعديل)",
}
// قوالب الرتب (المالك يقدر يعدّل عليها لكل شخص)
const ROLES = {
  manager: { name: "مدير عام", perms: ["stats", "topup", "finance", "reports", "ban", "content", "diag", "live", "stars", "banners", "words"] },
  admin: { name: "أدمن", perms: ["stats", "topup", "reports", "ban"] },
  mod: { name: "مشرف", perms: ["reports"] },
  support: { name: "دعم فني", perms: ["reports"] },
  custom: { name: "مخصّص", perms: [] },
}
// مفاتيح الطوارئ (المالك بس)
const SWITCHES = {
  maintenance: "وضع الصيانة",
  topupOff: "إيقاف الشحن مؤقتاً",
  giftsOff: "إيقاف الهدايا",
  regOff: "قفل التسجيل الجديد",
  shield: "وضع الدرع",
  forceUpdate: "إجبار تحديث التطبيق",
}

function kv(app, id) {
  try { return JSON.parse(app.findRecordById("owner_kv", id).getString("data") || "null") || {} } catch (_) { return {} }
}
function setKv(app, id, data) {
  let r
  try { r = app.findRecordById("owner_kv", id) } catch (_) { r = new Record(app.findCollectionByNameOrId("owner_kv")); r.set("id", id) }
  r.set("data", data)
  app.save(r)
}

// المالك: المحفوظ في owner_kv/owner. لو لسه مفيش مالك، أول أدمن كامل يفتح اللوحة ويعيّن رقم سري بيبقى هو المالك (مرة واحدة بس)
function owners(app) {
  const o = kv(app, "owner")
  return Array.isArray(o.uids) ? o.uids : []
}
function claimable(app, uid) {
  if (!uid || owners(app).length) return false
  return require(`${__hooks}/lib.js`).isAdmin(app, uid)
}
function isOwner(app, uid) { return !!uid && owners(app).indexOf(uid) >= 0 }

function staffRec(app, uid) {
  if (!uid) return null
  try { return app.findFirstRecordByData("staff", "uid", uid) } catch (_) { return null }
}
// صلاحيات العضو الفعّالة دلوقتي (متوقف أو خلصت مدته = ولا حاجة)
function permsOf(app, uid) {
  const r = staffRec(app, uid)
  if (!r || r.getBool("suspended")) return []
  const until = r.getInt("until")
  if (until && until < Date.now()) return []
  let p = []
  try { p = JSON.parse(r.getString("perms") || "[]") } catch (_) {}
  return Array.isArray(p) ? p.filter((x) => PERMS[x]) : []
}
// الأدمن الكامل (القديم) أو المالك = كل حاجة، الفريق = حسب الصلاحية
function can(app, uid, perm) {
  if (!uid) return false
  const lib = require(`${__hooks}/lib.js`)
  if (lib.isAdmin(app, uid) || isOwner(app, uid)) return true
  return permsOf(app, uid).indexOf(perm) >= 0
}

function nameOf(app, uid) {
  try { return app.findRecordById("users", uid).getString("name") } catch (_) { return "" }
}
// سجل التدقيق: بيتكتب بس (مفيش route بيمسح أو يعدّل)
function audit(app, actor, kind, action, target, detail) {
  try {
    const r = new Record(app.findCollectionByNameOrId("audit"))
    r.set("actor", actor || "system")
    r.set("actorName", actor && actor !== "system" && actor !== "automod" ? nameOf(app, actor).slice(0, 40) : (actor === "automod" ? "الحماية التلقائية" : "النظام"))
    r.set("kind", kind); r.set("action", String(action).slice(0, 160)); r.set("target", String(target || "").slice(0, 80))
    r.set("detail", detail || {})
    app.save(r)
  } catch (err) { console.log("audit failed: " + err) }
}

function switches(app) {
  const s = kv(app, "switches")
  const out = {}
  for (const k in SWITCHES) out[k] = !!s[k]
  return out
}
function isOn(app, key) { return !!kv(app, "switches")[key] }

// ===== الدخول للوحة: رقم سري + توكن قصير =====
const SESSION_SEC = 15 * 60
function secret(app) {
  const o = kv(app, "auth")
  if (o.secret) return o.secret
  o.secret = $security.randomString(48)
  setKv(app, "auth", o)
  return o.secret
}
function pinHash(app, pin) { return $security.sha256(secret(app) + ":" + pin) }
function token(app, uid) { return $security.createJWT({ uid: uid, oc: 1 }, secret(app), SESSION_SEC) }
// أي طلب للوحة: لازم يكون المالك + توكن سليم. غير كده = 404 (كأن اللوحة مش موجودة)
function gate(e, needToken) {
  const uid = e.auth && e.auth.id
  if (needToken === false && claimable(e.app, uid)) return uid
  if (!isOwner(e.app, uid)) throw new NotFoundError("")
  if (needToken === false) return uid
  const t = e.request.header.get("X-OC") || ""
  try {
    const c = $security.parseJWT(t, secret(e.app))
    if (c.uid !== uid || !c.oc) throw new Error("x")
  } catch (_) { throw new UnauthorizedError("locked") }
  return uid
}

module.exports = { PERMS, ROLES, SWITCHES, kv, setKv, owners, isOwner, claimable, staffRec, permsOf, can, audit, switches, isOn, pinHash, token, gate, nameOf, SESSION_SEC }
