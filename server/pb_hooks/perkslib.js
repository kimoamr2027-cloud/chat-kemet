// فقاعات الرسايل والارتباط: الأسعار هنا هي اللي بتتحسب (نفس اللي في src/perks.js)
const BUBBLES = { papyrus: 600, turq: 900, lapis: 1200, gold: 1800, fire: 2500, royal: 4000 }
const BUBBLE_NAMES = { papyrus: "بردي", turq: "فيروز", lapis: "ليل النيل", gold: "دهب", fire: "نار رع", royal: "ملكي" }
const RINGS = [1500, 4000, 9000]
// لون الاسم ليوم واحد
const COLOR_PRICE = 200
const COLORS = { red: "#D93025", blue: "#1E6FD9", green: "#1E8E3E", purple: "#8E24AA", orange: "#E8710A", pink: "#D81B60" }
const RING_NAMES = ["خاتم فضة", "خاتم دهب", "خاتم ألماظ"]
// 🖼 إطارات الصور (٣٠ يوم) — نفس اللي في src/components/Frames.jsx
const FRAMES = { lotus: 1500, ankh: 2500, horus: 3500, scarab: 5000, ra: 7000, pharaoh: 10000 }
const FRAME_NAMES = { lotus: "لوتس النيل", ankh: "مفتاح الحياة", horus: "عين حورس", scarab: "الجعران المقدّس", ra: "قرص رع", pharaoh: "تاج الفرعون" }
const FRAME_DAYS = 30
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

module.exports = { FRAMES, FRAME_NAMES, FRAME_DAYS, COLOR_PRICE, COLORS, BUBBLES, BUBBLE_NAMES, RINGS, RING_NAMES, DAY, BUBBLE_DAYS, PROPOSAL_MS, rec, partnerOf }
