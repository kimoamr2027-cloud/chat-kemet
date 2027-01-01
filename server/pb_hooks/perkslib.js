// فقاعات الرسايل والارتباط: الأسعار هنا هي اللي بتتحسب (نفس اللي في src/perks.js)
const BUBBLES = { papyrus: 600, turq: 900, lapis: 1200, gold: 1800, fire: 2500, royal: 4000 }
const BUBBLE_NAMES = { papyrus: "بردي", turq: "فيروز", lapis: "ليل النيل", gold: "دهب", fire: "نار رع", royal: "ملكي" }
const RINGS = [1500, 4000, 9000]
// لون الاسم ليوم واحد
const COLOR_PRICE = 200
const COLORS = { red: "#D93025", blue: "#1E6FD9", green: "#1E8E3E", purple: "#8E24AA", orange: "#E8710A", pink: "#D81B60" }
const RING_NAMES = ["خاتم فضة", "خاتم دهب", "خاتم ألماظ"]
// 💞 نوع العلاقة
const RELS = ["couple", "sisters", "brothers", "friends"]
const REL_NAMES = { couple: "كابل", sisters: "أخوات", brothers: "إخوات", friends: "أصحاب" }
// 🖼 إطارات الصور (٣٠ يوم) — نفس اللي في src/components/Frames.jsx
const FRAMES = { boat: 6500, bastet: 8000, maat: 8500, obelisk: 9000, cobra: 9500, throne: 10000, isis: 11000, sphinx: 12000, anubis: 13500, horus: 14000, mask: 15000, karnak: 16000, "a-orbit": 20000, "a-hiero": 22000, "a-crystal": 25000, "a-sun": 30000 }
const FRAME_NAMES = { boat: "المركب المقدس", bastet: "باستت المقدسة", maat: "ميزان ماعت", obelisk: "المسلة العظمى", cobra: "الكوبرا الملكية", throne: "العرش الملكي", isis: "أجنحة إيزيس", sphinx: "حارس الأهرام", anubis: "تميمة أنوبيس", horus: "حورس الصقر", mask: "قناع الفرعون", karnak: "بوابة الكرنك", "a-orbit": "مدار الطاقة ✨", "a-hiero": "حلقة الهيروغليف ✨", "a-crystal": "كرة الكريستال ✨", "a-sun": "بوابة رع ✨" }
const FRAME_DAYS = 30
// 🎬 الدخلات (فيديو بيشتغل لما العضو يدخل الغرفة واسمه مكتوب في آخره) — نفس اللي في src/entries.js
const ENTRIES = { "sun-king": { price: 30000, days: 30, name: "ملك الشمس" }, "lotus-queen": { price: 30000, days: 30, name: "ملكة اللوتس" }, "panther-queen": { price: 30000, days: 30, name: "ملكة النمر الأسود" }, "night-queen": { price: 30000, days: 30, name: "ملكة الليل" }, "diamond-angel": { price: 30000, days: 30, name: "ملاك الألماس" }, "ice-king": { price: 30000, days: 30, name: "ملك الجليد" }, "rose-queen": { price: 30000, days: 30, name: "ملكة الذهب الوردي" }, "anubis-gate": { price: 30000, days: 30, name: "حارس أنوبيس" }, "pharaoh-wings": { price: 30000, days: 30, name: "الفرعون المجنّح" }, "lion-heart": { price: 30000, days: 30, name: "قلب الأسد" }, "sahir": { price: 100000, days: 30, name: "الساحر", celeb: true } }
// ⭐ دخلات المشاهير (celeb): متعملة مخصوص لمشهور (صورته واسمه جوه الفيديو) — الأدمن بس اللي يديها له برقمه
// 💞 هدايا الكابلز — نفس اللي في src/couplegifts.js
const CGIFTS = { c_letter: { price: 500, name: "جواب حب" }, c_ring: { price: 1000, name: "خاتم الخطوبة" }, c_lock: { price: 2000, name: "قفل الحب" }, c_bouquet: { price: 3000, name: "بوكيه ورد" }, c_bears: { price: 5000, name: "دبدوبين" }, c_cake: { price: 8000, name: "تورتة الحب" } }
// 🎙 موجات الصوت حوالين الكرسي وانت بتتكلم — نفس اللي في src/shop2.js
const WAVES = { gold: { price: 6000, days: 30, name: "هالة الدهب" }, nile: { price: 7000, days: 30, name: "موج النيل" }, stars: { price: 8000, days: 30, name: "نجوم الليل" }, lotus: { price: 9000, days: 30, name: "لوتس وردي" }, fire: { price: 12000, days: 30, name: "نار رع" } }
// 🏛 خلفيات متحركة لحفلتك — نفس اللي في src/shop2.js
const THEMES = { nile: { price: 15000, days: 30, name: "ليل النيل" }, ra: { price: 18000, days: 30, name: "شمس رع" }, lotus: { price: 18000, days: 30, name: "حديقة اللوتس" }, giza: { price: 22000, days: 30, name: "أهرامات الجيزة" } }
// كل نوع: اللي لابسه في أنهي خانة، واللي معاه في أنهي خانة، واسمه
const KINDS = { entry: ["entry", "entries", "دخلة"], wave: ["wave", "waves", "موجة صوت"], theme: ["theme", "themes", "خلفية حفلة"], frame: ["frame", "frames", "إطار"] }
// 🎙🏛 ترتيب وإخفاء الموجات والخلفيات من اللوحة (config/shopcat) — الأسعار مش بتتغير من هنا
// المخفي: مايتباعش (الأدمن بس يقدر يهديه)، واللي اشتراه قبل كده بيفضل يلبسه عادي لحد ما مدته تخلص
const CAT_KINDS = { wave: WAVES, theme: THEMES }
function shopCat(app) {
  let d = {}
  try { d = JSON.parse(app.findRecordById("config", "shopcat").getString("data") || "{}") || {} } catch (_) {}
  const out = {}
  for (const k in CAT_KINDS) {
    const ids = Object.keys(CAT_KINDS[k])
    const c = d[k] || {}
    out[k] = {
      hidden: (Array.isArray(c.hidden) ? c.hidden : []).filter((x) => ids.indexOf(x) >= 0),
      order: (Array.isArray(c.order) ? c.order : []).filter((x) => ids.indexOf(x) >= 0),
    }
  }
  return out
}
function itemOffer(app, kind, id, admin) {
  if (kind === "frame") return frameOffer(app, id)
  const t = kind === "entry" ? ENTRIES : kind === "wave" ? WAVES : kind === "theme" ? THEMES : null
  if (!t || !Object.prototype.hasOwnProperty.call(t, id)) return null
  if (CAT_KINDS[kind] && !admin && shopCat(app)[kind].hidden.indexOf(id) >= 0) return null
  return t[id]
}
const DAY = 86400000
const BUBBLE_DAYS = 30
const PROPOSAL_MS = 2 * DAY // الطلب بيستنى يومين وبعدين بيتلغى والكوينز بترجع

// سجل العضو (ولو مش موجود بيتعمل فاضي)
function rec(tx, uid) {
  try { return tx.findRecordById("perks", uid) } catch (_) {}
  const r = new Record(tx.findCollectionByNameOrId("perks"))
  r.set("id", uid)
  return r
}
function partnerOf(tx, uid) {
  try { return tx.findRecordById("perks", uid).getString("partner") } catch (_) { return "" }
}

// 👑 أساطير كيمت: الأسعار والندرة من config «framecat» (الأدمن بيعدّلها من اللوحة)
const RARITY_PRICES = { rare: 8000, epic: 15000, legendary: 25000, mythic: 40000, imperial: 60000 }
const LEGENDS = {
  "lg-horus": { name: "عين حورس الملكية", rarity: "imperial", days: 30 },
  "lg-fairy": { name: "جنية الزمرد", rarity: "epic", days: 30 },
  "lg-swan": { name: "بجعة الساكورا", rarity: "legendary", days: 30 },
  "lg-wolf": { name: "ذئب البرق", rarity: "legendary", days: 30 },
  "lg-icedragon": { name: "تنين الجليد", rarity: "mythic", days: 30 },
  "lg-star": { name: "نجمة السماء", rarity: "imperial", days: 30 },
  "lg-amethyst": { name: "ملكة الجمشت", rarity: "mythic", days: 30 },
  "lg-rose": { name: "أميرة الورد", rarity: "legendary", days: 30 },
  "lg-falcon": { name: "صقر الزمرد الملكي", rarity: "imperial", days: 30 },
  // 💎 التاج الماسي: سعره ١٬٦٦٧ داخلي = ٥٠٬٠١٠ كوين قدام العضو (موافقة صاحب المشروع: ٥٠٬٠٠٠ للعضو)
  "lg-crown": { name: "التاج الماسي", rarity: "imperial", days: 30, price: 1667 },
  // ⭐ في قسم «مميز»: ١٥٠٬٠٠٠ كوين قدام العضو = ٥٠٠٠ بالوحدة الداخلية (أمر المالك)
  "lg-gwolf": { name: "الذئب الذهبي", rarity: "legendary", days: 30, price: 5000 },
  "lg-gwolfrun": { name: "الذئب الذهبي الماشي", rarity: "legendary", days: 30, price: 5000 },
}
function frameCat(app) {
  let d = {}
  try { d = JSON.parse(app.findRecordById("config", "framecat").getString("data") || "{}") || {} } catch (_) {}
  const rp = Object.assign({}, RARITY_PRICES, d.rarity || {})
  const frames = {}
  for (const id in LEGENDS) frames[id] = Object.assign({ enabled: true }, LEGENDS[id], (d.frames || {})[id] || {})
  for (const id in d.frames || {}) if (!frames[id] && /^lg-[a-z0-9-]{2,30}$/.test(id)) frames[id] = Object.assign({ enabled: false, days: 30, rarity: "rare" }, d.frames[id])
  for (const id in frames) { const f = frames[id]; f.ownPrice = f.price > 0 ? f.price : 0; f.price = f.ownPrice || rp[f.rarity] || 0 }
  return { rarity: rp, frames }
}
// سعر ومدة وأسم أي إطار (القديم أو الأساطير) — ٠ = مش للبيع
// الإطارات القديمة اتشالت من المتجر (مابقتش بتتباع ولا بتتجدد ولا بتتهدى)،
// بس اللي اشتراها بيفضل لابسها ومعاه في الحقيبة لحد ما مدتها تخلص — أسعارها ومشترياتها زي ما هي
const RETIRED_FRAMES = true
function frameOffer(app, id) {
  if (FRAMES[id]) return RETIRED_FRAMES ? null : { price: FRAMES[id], days: FRAME_DAYS, name: FRAME_NAMES[id] }
  if (!/^lg-/.test(id)) return null
  const f = frameCat(app).frames[id]
  if (!f || !f.enabled || !(f.price > 0)) return null
  return { price: f.price, days: Math.max(1, Math.min(365, f.days || 30)), name: f.name || id }
}
// 🎁 هدية لعضو تاني برقمه (ID) أو الـ id بتاعه — بيرجّع null لو مفيش «to» (يعني شراء لنفسك)
function giftTarget(app, lib, me, raw) {
  const t = String(raw == null ? "" : raw).trim()
  if (!t) return null
  // 🛑 «إيقاف الهدايا» من لوحة المالك بيوقف الإهداء من المتجر كمان (الشراء لنفسك شغال عادي)
  if (require(`${__hooks}/ownerlib.js`).isOn(app, "giftsOff")) lib.fail("الهدايا متوقفة مؤقتاً — جرّب كمان شوية")
  let to = null
  try {
    to = /^[0-9]{1,9}$/.test(t) ? app.findFirstRecordByFilter("users", "num = {:n}", { n: parseInt(t, 10) }) : app.findRecordById("users", t)
  } catch (_) { lib.fail("مفيش عضو بالرقم ده") }
  if (to.id === me.id) lib.fail("دي هدية — اختار عضو تاني (أو اشتريها لنفسك)")
  if (to.getBool("guest")) lib.fail("العضو ده لسه زائر — لازم يسجّل الأول علشان ياخد هدايا")
  return to
}
// إشعار + push للي جاتله الهدية
function giftNotify(app, me, to, what, days) {
  try {
    const n = new Record(app.findCollectionByNameOrId("notifications"))
    n.set("owner", to.id); n.set("type", "sgift"); n.set("from", me.id); n.set("fromName", me.getString("name"))
    n.set("text", "هاداك " + what + " لمدة " + days + " يوم 🎁")
    n.set("roomId", ""); n.set("roomName", ""); n.set("msgId", ""); n.set("emoji", "🎁"); n.set("read", false); n.set("at", new DateTime())
    app.save(n)
    require(`${__hooks}/pushlib.js`).send(app, to.id, { title: "🎁 " + me.getString("name") + " بعتلك هدية", body: what + " لمدة " + days + " يوم", url: "#/me", tag: "sgift_" + me.id })
  } catch (_) {}
}
module.exports = { shopCat, CAT_KINDS, giftTarget, giftNotify, ENTRIES, CGIFTS, WAVES, THEMES, KINDS, itemOffer, RARITY_PRICES, frameCat, frameOffer, FRAMES, FRAME_NAMES, FRAME_DAYS, COLOR_PRICE, COLORS, BUBBLES, BUBBLE_NAMES, RINGS, RING_NAMES, RELS, REL_NAMES, DAY, BUBBLE_DAYS, PROPOSAL_MS, rec, partnerOf }
