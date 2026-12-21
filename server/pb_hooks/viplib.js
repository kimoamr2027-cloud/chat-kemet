// VIP: الأسعار والأسامي (نفس اللي في src/vip.js)
const VIP_PRICES = [1000, 2000, 3500, 5000, 8000, 12000]
const VIP_NAMES = ["البجعة الملكية","الطاووس اللؤلؤي","الذئب البنفسجي","التنين المائي","العنقاء الذهبية","التنين الأحمر"]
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
  for (const k in o) { const lv = parseInt(k, 10), u = Number(o[k]) || 0; if (lv >= 1 && lv <= 6 && u > now) out[String(lv)] = u }
  const lv = r.getInt("level"), u = r.getInt("until")
  if (lv >= 1 && u > now && !(out[String(lv)] >= u)) out[String(lv)] = u
  return out
}
// أعلى باقة شغالة معاه (أو 0)
function best(own) { let b = 0; for (const k in own) b = Math.max(b, parseInt(k, 10)); return b }
const ALL_HIDDEN = 255   // كل قطع الطقم مستخبية = «قالع» الـ VIP

module.exports = { VIP_PRICES, VIP_NAMES, VIP_DAYS, DAY, level, owned, best, ALL_HIDDEN }
