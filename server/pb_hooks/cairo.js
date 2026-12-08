// توقيت مصر (Africa/Cairo) بالتوقيت الصيفي — بدل فرق الساعتين الثابت
// القاعدة (من ٢٠٢٣): الصيفي (UTC+3) من آخر جمعة في أبريل ١٢ بالليل لحد آخر خميس في أكتوبر ١٢ بالليل، وباقي السنة UTC+2.
// نفس الكود بالظبط في src/cairoTime.js (الاختبار server/test/cairo.test.mjs بيتأكد إنهم متطابقين ومع Intl).
// ملحوظة أمان: رقم اليوم (dayNum) بيزيد دايمًا ومبيرجعش لورا عند تغيير الساعة، فمفيش يوم بيتكرر:
//   يوم دخول الصيفي = ٢٣ ساعة، ويوم الرجوع للشتوي = ٢٥ ساعة، ومفيش مكافأة يومية بتتاخد مرتين.
const H = 3600000
const DAY = 86400000
// تاريخ آخر يوم معين (0=الحد … 6=السبت) في الشهر، الساعة ١٢ بالليل UTC
function lastDow(y, m, dow) {
  const last = new Date(Date.UTC(y, m + 1, 0))
  return Date.UTC(y, m + 1, 0 - ((last.getUTCDay() - dow + 7) % 7))
}
// [بداية الصيفي، نهايته] بالـ UTC لسنة معينة (قبل ٢٠٢٣ مكانش فيه صيفي في الفترة اللي الموقع شغال فيها)
function dstRange(y) {
  if (y < 2023) return null
  return [lastDow(y, 3, 5) - 2 * H, lastDow(y, 9, 4) + DAY - 3 * H]
}
// فرق التوقيت (بالمللي ثانية) في لحظة معينة
function offset(ms) {
  const r = dstRange(new Date(ms + 2 * H).getUTCFullYear())
  return r && ms >= r[0] && ms < r[1] ? 3 * H : 2 * H
}
// رقم اليوم بتوقيت مصر
function dayNum(ms) { if (ms == null) ms = Date.now(); return Math.floor((ms + offset(ms)) / DAY) }
// أول لحظة (UTC ms) في يوم رقم d بتوقيت مصر
function dayStart(d) {
  if (d == null) d = dayNum()
  let best = null
  for (const off of [3 * H, 2 * H]) { const c = d * DAY - off; if (dayNum(c) === d && (best === null || c < best)) best = c }
  return best === null ? d * DAY - 2 * H : best
}
// التاريخ بتوقيت مصر كـ Date (استخدم getUTC* عليه)
function local(ms) { if (ms == null) ms = Date.now(); return new Date(ms + offset(ms)) }
// بداية اليوم ده / الشهر ده / الأسبوع ده (الاتنين) بتوقيت مصر
function todayStart(ms) { return dayStart(dayNum(ms)) }
function monthStart(ms) { const t = local(ms); return dayStart(Math.floor(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1) / DAY)) }
function weekStart(ms) { const t = local(ms); return dayStart(dayNum(ms) - ((t.getUTCDay() + 6) % 7)) }
// تاريخ النهارده كنص YYYY-MM-DD بتوقيت مصر
function dateStr(ms) { return local(ms).toISOString().slice(0, 10) }
module.exports = { offset, dayNum, dayStart, local, todayStart, monthStart, weekStart, dateStr, DAY }
