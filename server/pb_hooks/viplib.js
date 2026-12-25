// VIP: الأسعار والأسامي (نفس اللي في src/vip.js)
// VIP7 وVIP8 (جداد): مقفولين لحد ما الإدارة تفتحهم من اللوحة (config «vipx»)
const VIP_PRICES = [1000, 2000, 3500, 5000, 8000, 12000, 18000, 25000]
const VIP_NAMES = ["البجعة الملكية","الطاووس اللؤلؤي","الذئب البنفسجي","التنين المائي","العنقاء الذهبية","التنين الأحمر","فرعون الشمس","حورس الأبدي"]
const VIP_MAX = 8
const VIP_EXTRA = [7, 8]
const VIP_DAYS = 30
const DAY = 86400000

// مستوى العضو دلوقتي (٠ = مش VIP أو خلص)
function level(app, uid) {
  try {
    const r = app.findRecordById("vips", uid)
    return r.getInt("until") > Date.now() ? r.getInt("level") : 0
  } catch (_) { return 0 }
}

// 🎒 الباقات اللي معاه وشغالة { "6": until, "3": until } (ومعاها الباقة اللابسها لو مش متسجّلة)
function owned(r) {
  let o = {}
  try { o = JSON.parse(r.getString("owned") || "{}") || {} } catch (_) { o = {} }
  const now = Date.now(), out = {}
  for (const k in o) { const lv = parseInt(k, 10), u = Number(o[k]) || 0; if (lv >= 1 && lv <= VIP_MAX && u > now) out[String(lv)] = u }
  const lv = r.getInt("level"), u = r.getInt("until")
  if (lv >= 1 && u > now && !(out[String(lv)] >= u)) out[String(lv)] = u
  return out
}
// أعلى باقة شغالة معاه (أو 0)
function best(own) { let b = 0; for (const k in own) b = Math.max(b, parseInt(k, 10)); return b }
const ALL_HIDDEN = 255
// 🔒 المستويات الجديدة مفتوحة للشراء؟ (١–٦ مفتوحين دايماً)
function extraCfg(app) {
  let d = {}
  try { d = JSON.parse(app.findRecordById("config", "vipx").getString("data") || "{}") || {} } catch (_) { d = {} }
  return { on7: d.on7 === true, on8: d.on8 === true }
}
function openLv(app, lv) {
  if (lv >= 1 && lv <= 6) return true
  if (VIP_EXTRA.indexOf(lv) < 0) return false
  return extraCfg(app)["on" + lv] === true
}
function saveExtra(app, b) {
  const cur = extraCfg(app), next = { on7: b.on7 !== undefined ? b.on7 === true : cur.on7, on8: b.on8 !== undefined ? b.on8 === true : cur.on8 }
  let r
  try { r = app.findRecordById("config", "vipx") } catch (_) { r = new Record(app.findCollectionByNameOrId("config")); r.set("id", "vipx") }
  r.set("data", JSON.stringify(next)); app.save(r)
  return { cur, next }
}   // كل قطع الطقم مستخبية = «قالع» الـ VIP

module.exports = { VIP_PRICES, VIP_NAMES, VIP_MAX, VIP_EXTRA, VIP_DAYS, DAY, level, owned, best, ALL_HIDDEN, extraCfg, openLv, saveExtra }
