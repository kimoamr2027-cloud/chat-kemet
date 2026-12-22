// اختبار حسبة GOLDEN ARCHER: نسخة السيرفر (archersim.js) ونسخة المتصفح (sim.js) لازم يطلعوا نفس النتيجة بالظبط
// + الأهداف جوه الساحة دايماً + كل هدف ممكن يتصاب + التحقق من الأسهم بيرفض الغش الواضح
import { readFileSync } from 'node:fs'
import * as C from '../../src/gamecenter/games/goldenArcher/sim.js'
const mod = { exports: {} }
new Function('module', readFileSync(new URL('../pb_hooks/archersim.js', import.meta.url), 'utf8'))(mod)
const S = mod.exports
let pass = 0, fail = 0
const t = (name, ok, info = '') => { if (ok) { pass++; console.log('✓ ' + name) } else { fail++; console.log('✗ ' + name + ' ' + info) } }
const a = readFileSync(new URL('../../src/gamecenter/games/goldenArcher/sim.js', import.meta.url), 'utf8')
const b = readFileSync(new URL('../pb_hooks/archersim.js', import.meta.url), 'utf8')
const part = (s) => s.slice(s.indexOf('// === shared:start ==='), s.indexOf('// === shared:end ==='))
t('الكود المشترك متطابق حرف بحرف', part(a) === part(b))

const set = C.settings({})
// لاعب «بوت»: بيصوّب على مكان الهدف لما السهم يوصل، بغلطة عشوائية
function bot(seed, err, gap, s = set) {
  const list = C.schedule(seed, s), shots = [], r = C.rng(seed ^ 0xabcdef), dead = {}
  for (let tm = 200; tm <= s.duration * 1000; tm += gap) {
    const alive = list.filter((g) => !dead[g.id] && C.posAt(g, tm + C.FLIGHT))
    if (!alive.length) continue
    const g = alive[alive.length - 1], p = C.posAt(g, tm + C.FLIGHT)
    const ang = r() * 6.283, d = r() * err * g.r
    const shot = { t: tm, x: Math.round(p.x + Math.cos(ang) * d), y: Math.round(p.y + Math.sin(ang) * d) }
    shots.push(shot); C.resolve(list, dead, shot, s)
  }
  return shots
}
let same = true, inField = true, n = 0
for (let seed = 1; seed < 400; seed++) {
  const shots = bot(seed * 7919, 0.8, 450)
  if (JSON.stringify(C.replay(seed * 7919, set, shots)) !== JSON.stringify(S.replay(seed * 7919, S.settings({}), shots))) same = false
  for (const g of C.schedule(seed, set)) for (let tm = g.t0; tm < g.t0 + g.life; tm += 97) {
    const p = C.posAt(g, tm); n++
    if (p.x - g.r < C.FIELD.x0 - 0.001 || p.x + g.r > C.FIELD.x1 + 0.001 || p.y - g.r < C.FIELD.y0 - 0.001 || p.y + g.r > C.FIELD.y1 + 0.001) inField = false
  }
}
t('السيرفر والمتصفح نفس النتيجة (٤٠٠ جولة)', same)
t('الأهداف جوه الساحة دايماً (' + n + ' نقطة)', inField)
const types = new Set(C.schedule(5, set).map((g) => g.type))
t('الأنواع التلاتة بتظهر', types.size === 3, [...types])
const first20 = C.schedule(5, set).filter((g) => g.t0 < 20000)
t('أول ٢٠ ثانية عادي بس', first20.every((g) => g.type === 'normal'))
t('البنفسجي بعد الثانية ٤٠ بس', C.schedule(5, set).filter((g) => g.type === 'special').every((g) => g.t0 >= 40000))
const perfect = C.replay(9, set, bot(9, 0, 330))
t('تصويب مثالي = كل الإصابات في المركز', perfect.hits === perfect.shots && perfect.bulls >= perfect.hits - 2, JSON.stringify(perfect))
t('رفض أسهم أسرع من المسموح', C.validShots([{ t: 0, x: 1, y: 1 }, { t: 100, x: 1, y: 1 }], set) !== '')
t('رفض سهم بعد آخر الوقت', C.validShots([{ t: 61000, x: 1, y: 1 }], set) !== '')
t('رفض مكان برة الشاشة', C.validShots([{ t: 10, x: 9999, y: 1 }], set) !== '')
t('أسهم سليمة مقبولة', C.validShots(bot(3, 1, 400), set) === '')
t('الإعدادات بتتنضف', C.settings({ duration: 9999, points: { normal: [-5, 'x', 30] } }).duration === 60 && C.settings({ points: { normal: [-5, 'x', 30] } }).points.normal.join() === '10,20,30')
// توزيع النتايج (للتوازن)
const dist = (err, gap) => { const v = []; for (let s = 1; s <= 200; s++) v.push(C.replay(s, set, bot(s, err, gap)).score); v.sort((x, y) => x - y); return [v[20], v[100], v[180]] }
console.log('النتايج (١٠٪ / النص / ٩٠٪): محترف', dist(0.35, 420), 'كويس', dist(0.7, 600), 'متوسط', dist(1.1, 800))
console.log(`\n${pass} نجح، ${fail} فشل`)
if (fail) process.exit(1)
