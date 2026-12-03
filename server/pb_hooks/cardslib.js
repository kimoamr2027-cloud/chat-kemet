// ⚠️ متولّد من src/cardsShared.js بـ tools/gen-sharedlib.mjs — ماتعدّلش هنا
// 🃏 ورق كيمت: تعريف الورق وقواعد اللعب (نفس الملف للسيرفر والتطبيق)
// ١٠٨ ورقة: ٤ ألوان × (٠ مرة، و١–٩ مرتين، و٣ أوراق حركة مرتين) + ٤ عنخ (لون) + ٤ فرعون (لون +٤)
// الورقة = رقم من ٠ لـ ١٠٧ → { c: اللون (٠–٣، و٤ للورق الملون), v: القيمة }
// v: ٠–٩ أرقام، ١٠ عين حورس (تخطّي)، ١١ جعران (اعكس)، ١٢ كوبرا (+٢)، ١٣ عنخ (اختار لون)، ١٤ فرعون (لون +٤)
const CARD_COLORS = ['نيل', 'شمس', 'بردي', 'نار']
const SKIP = 10
const REV = 11
const DRAW2 = 12
const WILD = 13
const WILD4 = 14
function cardOf(x) {
  if (x >= 104) return { c: 4, v: WILD4 }
  if (x >= 100) return { c: 4, v: WILD }
  const c = Math.floor(x / 25), k = x % 25
  const v = k === 0 ? 0 : k <= 18 ? 1 + ((k - 1) >> 1) : k <= 20 ? SKIP : k <= 22 ? REV : DRAW2
  return { c, v }
}
const isWild = (x) => x >= 100
// تنفع تتلعب؟ (الورق الملون بينفع دايمًا، والباقي لو نفس اللون أو نفس القيمة)
function canPlay(x, top, color) {
  if (isWild(x)) return true
  const a = cardOf(x), b = cardOf(top)
  return a.c === color || a.v === b.v
}
const CARD_COUNT = 108

module.exports = { CARD_COLORS, SKIP, REV, DRAW2, WILD, WILD4, cardOf, isWild, canPlay, CARD_COUNT }
