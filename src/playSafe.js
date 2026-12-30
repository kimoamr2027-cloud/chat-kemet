// 🛡 نسخة جوجل بلاي: جوجل بيمنع توجيه العضو يدفع بره المتجر، حتى لو اللي كاتب كده عضو.
// فجوه نسخة بلاي (والمتاجر التانية): أرقام الموبايل بتستخبى، ورسايل إعلانات الشحن بتتقفل.
// ده عرض بس: الرسالة نفسها مابتتغيرش، والموقع والـ APK بيشوفوها عادي.
import { isPlay } from './browser.js'

export const HIDDEN_MSG = '🔒 رسالة مخفية في النسخة دي'
const AR = '٠١٢٣٤٥٦٧٨٩', FA = '۰۱۲۳۴۵۶۷۸۹'
// أرقام عربي/فارسي ← إنجليزي، حرف بحرف (علشان أماكن الحروف تفضل زي ما هي)
const norm = (s) => s.replace(/[٠-٩۰-۹]/g, (d) => String(Math.max(AR.indexOf(d), FA.indexOf(d))))
const PAY = /(فودافون|فودا|اتصالات|اورنج|أورنج|وي|we)\s*كاش|(انستا|إنستا)\s*باي|instapay|vodafone\s*cash|vf\s*cash|orange\s*cash|فوري|fawry|محفظ[ةه]\s*كاش/i
const TOPUP = /(اشحن|شحن|بشحن|هشحن|وكيل|وكالة\s*شحن|top\s*-?\s*up|recharge)/i
const CONTACT = /(واتس|واتساب|whats\s*app|wa\.me|t\.me|تليجرام|telegram|https?:\/\/|\d{7,})/i
// موبايل مصري (01x) بمسافات أو شرط، أو رقم دولي طويل
const PHONE = /(?:\+?\s*2\s*)?0\s*1\s*[0125](?:[\s-]*\d){8}|\+\s*\d(?:[\s-]*\d){9,13}/g

export function shouldHide(text) {
  const t = norm(String(text || ''))
  return PAY.test(t) || (TOPUP.test(t) && CONTACT.test(t))
}
export function maskPhones(text) {
  const s = String(text || '')
  const t = norm(s)
  let out = '', last = 0
  for (const m of t.matchAll(PHONE)) { out += s.slice(last, m.index) + '•••'; last = m.index + m[0].length }
  return out + s.slice(last)
}
// النص اللي بيتعرض للعضو (في نسخة بلاي بس)
export function playSafe(text, play = isPlay()) {
  if (!play || typeof text !== 'string' || !text) return text
  return shouldHide(text) ? HIDDEN_MSG : maskPhones(text)
}

// 🎲 الترابيزات بدخولية كوينز (الكسبان بياخد الحصالة) = رهان، فمش متاحة في نسخة بلاي
export const PLAY_FEE_MSG = 'الترابيزات بدخولية مش متاحة في النسخة دي — العب مجاني 🎲'
export const playNoFee = (t, play = isPlay()) => play && !!t?.fee
