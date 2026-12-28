// الكوينز: الحاجات المشتركة (Firebase وسيرفر PocketBase)
import { serverNow } from './presence.js'
import * as CT from './cairoTime.js' // توقيت مصر بالصيفي (نفس كود السيرفر)

export const WELCOME = 300
export const FEES = [0, 20, 50, 100]
export const DAILY = [50, 50, 75, 75, 100, 100, 250]
export const FREE_WIN = 30 // مكافأة الفوز (ومع الدخولية بتتزوّد عليها الحصالة)
export const QUIZ_COINS = 20
export const dayNum = () => CT.dayNum(serverNow())
export const GAME_AR = { ludo: 'لودو', snakes: 'السلم والتعبان', domino: 'دومينو' }

// هدية التسجيل: كل يوم هدية لمدة ٧ أيام من يوم ما العضو سجّل، وبعدها بتختفي
// joined = تاريخ التسجيل. اليوم الكام من السبعة = النهارده - يوم التسجيل + ١ (ولو فوّت يوم هديته بتروح)
export const dayOf = (at) => { const ms = typeof at === 'number' ? at : new Date(String(at).replace(' ', 'T')).getTime(); return CT.dayNum(ms) }
// 🎁 بعد الـ٧ أيام: هدية كل يوم بالرقم اللي المالك حدده من اللوحة (٠ = مقفولة). بيتحدد من السيرفر (setDailyAfter)
let AFTER = 0
export const setDailyAfter = (n) => { AFTER = n > 0 ? n : 0 }
export function dailyState(w, joined) {
  if (!w) return null
  if (!joined) return { claimed: true, over: true }
  const today = dayNum()
  const n = today - dayOf(joined) + 1
  const after = n > DAILY.length && AFTER > 0
  if (!(n >= 1 && (n <= DAILY.length || after))) return { claimed: true, over: true }
  if (w.day === today) return { claimed: true, streak: n, after }
  return { claimed: false, streak: n, reward: after ? AFTER : DAILY[n - 1], after }
}

// الحصالة: الدخولية × اللي دفعوا (الأدمن مابيدفعش، واللي رجعتله فلوسه مايتحسبش)
export function potOf(t, admins) {
  const fee = t.fee || 0
  if (!fee) return FREE_WIN
  const paid = t.seats.filter((u) => !admins.includes(u) && !t.refunded?.[u]).length
  return fee * paid + FREE_WIN
}

// رجوع الدخولية لوحدها: لو الترابيزة اتلغت أو الأدمن كسب
export function needsRefund(t, uid, admins) {
  if (!t || !(t.fee > 0) || !t.seats?.includes(uid) || t.refunded?.[uid] || admins.includes(uid)) return false
  return t.status === 'cancelled' || (t.status === 'done' && admins.includes(t.winner))
}
