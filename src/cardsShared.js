// 🃏 ورق كيمت: تعريف الورق وقواعد اللعب (نفس الملف للسيرفر والتطبيق)
// ١٠٨ ورقة: ٤ ألوان × (٠ مرة، و١–٩ مرتين، و٣ أوراق حركة مرتين) + ٤ عنخ (لون) + ٤ فرعون (لون +٤)
// الورقة = رقم من ٠ لـ ١٠٧ → { c: اللون (٠–٣، و٤ للورق الملون), v: القيمة }
// v: ٠–٩ أرقام، ١٠ عين حورس (تخطّي)، ١١ جعران (اعكس)، ١٢ كوبرا (+٢)، ١٣ عنخ (اختار لون)، ١٤ فرعون (لون +٤)
export const CARD_COLORS = ['نيل', 'شمس', 'بردي', 'نار']
export const SKIP = 10
export const REV = 11
export const DRAW2 = 12
export const WILD = 13
export const WILD4 = 14
export function cardOf(x) {
  if (x >= 104) return { c: 4, v: WILD4 }
  if (x >= 100) return { c: 4, v: WILD }
  const c = Math.floor(x / 25), k = x % 25
  const v = k === 0 ? 0 : k <= 18 ? 1 + ((k - 1) >> 1) : k <= 20 ? SKIP : k <= 22 ? REV : DRAW2
  return { c, v }
}
export const isWild = (x) => x >= 100
// تنفع تتلعب؟ (الورق الملون بينفع دايمًا، والباقي لو نفس اللون أو نفس القيمة)
export function canPlay(x, top, color) {
  if (isWild(x)) return true
  const a = cardOf(x), b = cardOf(top)
  return a.c === color || a.v === b.v
}
export const CARD_COUNT = 108
