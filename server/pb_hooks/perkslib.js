// فقاعات الرسايل والارتباط: الأسعار هنا هي اللي بتتحسب (نفس اللي في src/perks.js)
const BUBBLES = { papyrus: 600, turq: 900, lapis: 1200, gold: 1800, fire: 2500, royal: 4000 }
const BUBBLE_NAMES = { papyrus: "بردي", turq: "فيروز", lapis: "ليل النيل", gold: "دهب", fire: "نار رع", royal: "ملكي" }
const RINGS = [1500, 4000, 9000]
// لون الاسم ليوم واحد
const COLOR_PRICE = 200
const COLORS = { red: "#D93025", blue: "#1E6FD9", green: "#1E8E3E", purple: "#8E24AA", orange: "#E8710A", pink: "#D81B60" }
const RING_NAMES = ["خاتم فضة", "خاتم دهب", "خاتم ألماظ"]
// 🖼 إطارات الصور (٣٠ يوم) — نفس اللي في src/components/Frames.jsx
const FRAMES = { boat: 6500, bastet: 8000, maat: 8500, obelisk: 9000, cobra: 9500, throne: 10000, isis: 11000, sphinx: 12000, anubis: 13500, horus: 14000, mask: 15000, karnak: 16000 }
const FRAME_NAMES = { boat: "المركب المقدس", bastet: "باستت المقدسة", maat: "ميزان ماعت", obelisk: "المسلة العظمى", cobra: "الكوبرا الملكية", throne: "العرش الملكي", isis: "أجنحة إيزيس", sphinx: "حارس الأهرام", anubis: "تميمة أنوبيس", horus: "حورس الصقر", mask: "قناع الفرعون", karnak: "بوابة الكرنك" }
const FRAME_DAYS = 30
// 🎬 الدخلات (فيديو بيشتغل لما العضو يدخل الغرفة واسمه مكتوب في آخره) — نفس اللي في src/entries.js
const ENTRIES = { "sun-king": { price: 30000, days: 30, name: "ملك الشمس" }, "lotus-queen": { price: 30000, days: 30, name: "ملكة اللوتس" } }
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

module.exports = { ENTRIES, FRAMES, FRAME_NAMES, FRAME_DAYS, COLOR_PRICE, COLORS, BUBBLES, BUBBLE_NAMES, RINGS, RING_NAMES, DAY, BUBBLE_DAYS, PROPOSAL_MS, rec, partnerOf }
