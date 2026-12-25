// 🪙 وحدة عرض الكوينز
// السيرفر وقاعدة البيانات بيشتغلوا بالوحدة الداخلية زي ما هي (مفيش أي رصيد اتغيّر في القاعدة).
// العضو بيشوف كل رقم كوينز مضروب في CU (الجنيه = 50 داخلي = 1,500 قدام العضو).
// ⚠️ أي رقم كوينز بيظهر للعضو لازم يعدي على cv/fmtC، وأي رقم كوينز بيكتبه العضو لازم يرجع بـ fromCv قبل ما يتبعت للسيرفر.
import { ar } from './utils.js'
export const CU = 30
export const cv = (n) => Math.round(Number(n || 0) * CU) // داخلي ← عرض
export const fromCv = (d) => Math.floor(Number(String(d ?? '').replace(/[^\d.]/g, '') || 0) / CU) // عرض ← داخلي
export const fmtC = (n) => ar(cv(n).toLocaleString('en-US'))
// مختصر للأماكن الضيقة (فيش الرهان): 1.5K · 30K · 1.5M
export function fmtCs(n) {
  const v = cv(n)
  const f = (x, s) => (Math.round(x * 10) / 10).toString().replace(/\.0$/, '') + s
  return ar(v >= 1e6 ? f(v / 1e6, 'M') : v >= 1e4 ? f(v / 1e3, 'K') : v.toLocaleString('en-US'))
}
// خانات أسعار الأدمن: الأدمن بيكتب بوحدة العرض، وبيتحفظ داخلي (أقرب رقم)
export const inC = (d) => Math.max(0, Math.round(Number(String(d ?? '').replace(/[٠-٩]/g, (x) => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/[^\d.]/g, '') || 0) / CU))
export const cvS = (n) => (n === '' || n == null ? '' : String(cv(n))) // قيمة أولية لخانة سعر
