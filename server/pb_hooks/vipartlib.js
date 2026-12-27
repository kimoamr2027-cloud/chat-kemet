// 👑 قطع VIP من اللوحة: الإعدادات المسموحة بس، وكل رقم في حدوده
const VA_PIECES = ["frame", "wave", "bubble", "badge"]
function vaCfg(raw) {
  let c = raw
  if (typeof c === "string") { try { c = JSON.parse(c) } catch (_) { c = {} } }
  if (!c || typeof c !== "object") c = {}
  const num = (v, lo, hi, d) => { const n = Number(v); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
  const rect = (a, d) => (Array.isArray(a) && a.length === 4 ? a.map((x) => Math.round(num(x, 0, 1, 0) * 10000) / 10000) : d)
  const out = {
    // sprite = صورة فيها كل الفريمات (cols×rows)، img = صورة عادية (ثابتة أو webp/gif متحركة)
    kind: c.kind === "sprite" ? "sprite" : "img",
    cols: Math.round(num(c.cols, 1, 16, 1)), rows: Math.round(num(c.rows, 1, 16, 1)), n: Math.round(num(c.n, 1, 256, 1)),
    fps: num(c.fps, 1, 30, 10), fw: Math.round(num(c.fw, 16, 1024, 256)), fh: Math.round(num(c.fh, 16, 1024, 256)),
    // o = فتحة الإطار، t = مكان الكلام في الفقاعة (كنسبة من الصورة)
    o: rect(c.o, [0.25, 0.25, 0.5, 0.5]), t: rect(c.t, [0.3, 0.3, 0.57, 0.4]),
    // الموجة: الحجم بالنسبة لصورة العضو (٪) والإزاحة
    scale: num(c.scale, 50, 400, 235), dx: num(c.dx, -50, 50, 0), dy: num(c.dy, -50, 50, 0),
    // 🎞 الإطار: متحرك أو ثابت، وطريقة اللف
    mode: c.mode === "still" ? "still" : "anim",
    loop: ["cut", "fade", "pingpong"].indexOf(c.loop) >= 0 ? c.loop : "cut",
    // ✨ تأثيرات بالكود فوق الإطار (من غير فيديو)
    fx: vaFx(c.fx),
  }
  // النسخة المتوسطة (lite): مقاس فريماتها
  if (c.lite && typeof c.lite === "object") out.lite = { cols: Math.round(num(c.lite.cols, 1, 16, 1)), rows: Math.round(num(c.lite.rows, 1, 16, 1)), n: Math.round(num(c.lite.n, 1, 256, 1)), fps: num(c.lite.fps, 1, 30, 8), fw: Math.round(num(c.lite.fw, 16, 1024, 160)), fh: Math.round(num(c.lite.fh, 16, 1024, 160)) }
  return out
}
function vaFx(raw) {
  const f = raw && typeof raw === "object" ? raw : {}
  return {
    shine: ["gold", "silver"].indexOf(f.shine) >= 0 ? f.shine : "",
    parts: ["stars", "sparks", "hearts"].indexOf(f.parts) >= 0 ? f.parts : "",
    pulse: f.pulse === true,
  }
}
// ⭐ «مميز»: قطعة أعضاء (مستوى 0) بتتباع بالكوينز — السعر والمدة بيحددهم اللي معاه صلاحية «المحتوى» (زي أسعار الدخلات)
function vaShop(raw) {
  const s = raw && typeof raw === "object" ? raw : null
  const price = s ? parseInt(s.price, 10) : 0
  if (!(price > 0)) return null
  return { price: Math.min(10000000, price), days: Math.max(1, Math.min(365, parseInt(s.days, 10) || 30)) }
}
// الكونفج الجديد + السعر (القطع اللي مش مستوى 0 مالهاش سعر)
function vaCfgWithShop(app, uid, raw, old, level) {
  let c = raw
  if (typeof c === "string") { try { c = JSON.parse(c) } catch (_) { c = {} } }
  const out = vaCfg(c)
  // 🎖 إطار فريق: هدية من الأدمن بس (مش للبيع ومش في صناديق الهدايا)
  if (level === 0 && c && c.staff === true) { out.staff = true; return out }
  const shop = level === 0 ? vaShop(c && c.shop) : null
  if (shop) out.shop = shop
  return out
}
function vaOut(r) {
  const lib = require(`${__hooks}/lib.js`)
  return { id: r.id, level: r.getInt("level"), piece: r.getString("piece"), name: r.getString("name"), status: r.getString("status"), art: r.getString("art"), poster: r.getString("poster"), lite: r.getString("lite"), cfg: lib.readJSON(r, "cfg") || {}, updated: r.getString("updated"), collectionId: r.collection().id }
}
// قطعة واحدة بس منشورة لكل مستوى ونوع: لما تنشر واحدة، اللي كانت منشورة قبلها بتتخفي
function vaPublishOnly(app, r) {
  // قطع الأعضاء (مستوى 0) كل واحدة قطعة لوحدها، فمفيش «واحدة بس منشورة»
  if (r.getInt("level") === 0) return
  const old = app.findRecordsByFilter("vip_art", "level = {:l} && piece = {:p} && status = 'published' && id != {:id}", "", 50, 0, { l: r.getInt("level"), p: r.getString("piece"), id: r.id })
  for (const o of old) { o.set("status", "hidden"); app.save(o) }
}
module.exports = { VA_PIECES, vaCfg, vaShop, vaCfgWithShop, vaOut, vaPublishOnly }
