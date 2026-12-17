// اختبار توقيت مصر: server/pb_hooks/cairo.js و src/cairoTime.js
// - مطابق لقاعدة بيانات التوقيت الحقيقية (Intl Africa/Cairo) كل ربع ساعة من ٢٠٢٣ لـ ٢٠٤٠
// - رقم اليوم مبيرجعش لورا أبدًا (مفيش يوم بيتكرر = مفيش مكافأة يومية مرتين)
// - النسختين (السيرفر والمتصفح) متطابقين
// - في الشتا النتيجة = الكود القديم (+٢ ثابت) بالظبط
import { readFileSync } from 'node:fs'
import * as C2 from '../../src/cairoTime.js'
// ملف السيرفر CommonJS (زي ما PocketBase بيحمّله)
const mod = { exports: {} }
new Function('module', readFileSync(new URL('../pb_hooks/cairo.js', import.meta.url), 'utf8'))(mod)
const C = mod.exports
let pass = 0, fail = 0
const t = (name, ok, info = '') => { if (ok) { pass++; console.log('✓ ' + name) } else { fail++; console.log('✗ ' + name + ' ' + info) } }
const H = 3600000, DAY = 86400000, Q = 15 * 60000
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const intlOff = (ms) => { const p = Object.fromEntries(fmt.formatToParts(ms).map((x) => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(ms / 60000) * 60000 }
const from = Date.UTC(2023, 0, 1), to = Date.UTC(2041, 0, 1)
let bad = null, back = null, diff = null, oldDiff = null, prev = -1
for (let ms = from; ms < to; ms += Q) {
  if (!bad && C.offset(ms) !== intlOff(ms)) bad = new Date(ms).toISOString() + ' ours=' + C.offset(ms) / H + ' intl=' + intlOff(ms) / H
  const d = C.dayNum(ms)
  if (d < prev && !back) back = new Date(ms).toISOString()
  prev = d
  if (!diff && (C2.dayNum(ms) !== d || C2.dayStart(d) !== C.dayStart(d))) diff = new Date(ms).toISOString()
  if (!oldDiff && C.offset(ms) === 2 * H && d !== Math.floor((ms + 2 * H) / DAY)) oldDiff = new Date(ms).toISOString()
}
t('offset matches Intl Africa/Cairo every 15 min 2023–2040', !bad, bad)
t('day number never goes backwards (no repeated day)', !back, back)
t('server and browser copies give identical results', !diff, diff)
t('in winter the result equals the old fixed +2 code', !oldDiff, oldDiff)
// بداية كل يوم: أول لحظة فيه
let sBad = null
for (let d = C.dayNum(from) + 1; d < C.dayNum(to); d++) { const s = C.dayStart(d); if (C.dayNum(s) !== d || C.dayNum(s - 1) !== d - 1) { sBad = d; break } }
t('dayStart(d) is the first instant of day d (all days 2023–2040)', sBad === null, sBad)
// أطوال الأيام عند التحويل
const len = (y, m, dd) => { const d = Math.floor(Date.UTC(y, m, dd) / DAY); return (C.dayStart(d + 1) - C.dayStart(d)) / H }
t('2026 spring-forward day (Fri 24 Apr) is 23h', len(2026, 3, 24) === 23, len(2026, 3, 24))
t('2026 fall-back day (Thu 29 Oct) is 25h', len(2026, 9, 29) === 25, len(2026, 9, 29))
t('normal day is 24h', len(2026, 6, 1) === 24 && len(2026, 11, 8) === 24)
// المكافأة اليومية: محاكاة عضو بيطلب كل ٥ دقايق طول أسبوع الرجوع للشتوي — لازم ياخد مرة واحدة بس في كل يوم
let claims = 0, last = null
const days = new Set()
const f0 = Math.floor(Date.UTC(2026, 9, 26) / DAY)
for (let ms = C.dayStart(f0); ms < C.dayStart(f0 + 7); ms += 5 * 60000) { const d = C.dayNum(ms); if (d !== last) { claims++; last = d; days.add(d) } }
t('daily claim simulation around fall-back: one claim per day (7 days → 7 claims)', claims === 7 && days.size === 7, claims)
claims = 0; last = null
const s0 = Math.floor(Date.UTC(2026, 3, 21) / DAY)
for (let ms = C.dayStart(s0); ms < C.dayStart(s0 + 7); ms += 5 * 60000) { const d = C.dayNum(ms); if (d !== last) { claims++; last = d } }
t('daily claim simulation around spring-forward: 7 claims in 7 days', claims === 7, claims)
// الأسبوع والشهر
const ws = C.weekStart(Date.UTC(2026, 6, 15, 12)) // أربع
t('weekStart = Monday 00:00 Cairo summer (Sun 21:00 UTC)', new Date(ws).toISOString() === '2026-07-12T21:00:00.000Z', new Date(ws).toISOString())
t('weekStart winter = Sun 22:00 UTC', new Date(C.weekStart(Date.UTC(2026, 11, 9, 12))).toISOString() === '2026-12-06T22:00:00.000Z')
t('monthStart summer = last day 21:00 UTC', new Date(C.monthStart(Date.UTC(2026, 6, 15))).toISOString() === '2026-06-30T21:00:00.000Z')
t('dateStr at 22:30 UTC in summer is next day', C.dateStr(Date.UTC(2026, 6, 15, 22, 30)) === '2026-07-16')
t('dateStr at 22:30 UTC in winter is next day', C.dateStr(Date.UTC(2026, 11, 15, 22, 30)) === '2026-12-16')
t('dateStr at 21:30 UTC in winter is same day', C.dateStr(Date.UTC(2026, 11, 15, 21, 30)) === '2026-12-15')
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
