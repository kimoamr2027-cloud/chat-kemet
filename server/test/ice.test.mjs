// 🐧 ICE BATTLE: تطابق الحسبة بين الجهاز والسيرفر + اختبارات الفيزيا والبوتات
// node server/test/ice.test.mjs
import { readFileSync } from 'node:fs'
import * as C from '../../src/gamecenter/games/iceBattle/sim.js'
const mod = { exports: {} }
new Function('module', readFileSync(new URL('../pb_hooks/icesim.js', import.meta.url), 'utf8'))(mod)
const S = mod.exports
let ok = 0, bad = 0
const ck = (n, c, x) => { if (c) ok++; else bad++; console.log(c ? 'PASS' : 'FAIL', n, x !== undefined ? JSON.stringify(x).slice(0, 300) : '') }
const part = (s) => s.slice(s.indexOf('// === shared:start ==='), s.indexOf('// === shared:end ==='))
ck('shared code identical', part(readFileSync(new URL('../../src/gamecenter/games/iceBattle/sim.js', import.meta.url), 'utf8')) === part(readFileSync(new URL('../pb_hooks/icesim.js', import.meta.url), 'utf8')))
const set = C.settings({})
// لاعب بيمشي عشوائي ويندفع
function randLog(seed) {
  let x = seed >>> 0 || 7; const r = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296 }
  const mv = [], ds = []
  for (let t = 0; t < 1400; t += 3 + Math.floor(r() * 12)) mv.push([t, Math.round((r() - 0.5) * 200), Math.round((r() - 0.5) * 200)])
  for (let t = 10; t < 1400; t += 20 + Math.floor(r() * 60)) ds.push(t)
  return { mv, ds }
}
let same = true, ends = { win: 0, draw: 0 }, humanWins = 0, maxT = 0, allEl = 0
const lens = []
for (let i = 1; i <= 120; i++) {
  const lg = randLog(i * 7919)
  const a = C.replay(i * 2654435761 >>> 0, set, i % 4, lg), b = S.replay(i * 2654435761 >>> 0, set, i % 4, lg)
  if (JSON.stringify(a.res) !== JSON.stringify(b.res) || a.st.t !== b.st.t || JSON.stringify(a.st.p) !== JSON.stringify(b.st.p)) same = false
  if (a.st.win >= 0) ends.win++; else ends.draw++
  if (a.st.win === 0) humanWins++
  maxT = Math.max(maxT, a.st.t); lens.push(a.st.t / 20)
  allEl += a.res.reduce((s, x) => s + x.el, 0)
}
ck('120 replays identical (client vs server code)', same)
ck('matches end within duration+overtime', maxT <= C.maxTicks(set), maxT)
lens.sort((a, b) => a - b)
ck('match length reasonable (median 15–70s)', lens[60] >= 15 && lens[60] <= 70, { min: lens[0], med: lens[60], max: lens[119], ends, humanWins, elims: allEl })
ck('eliminations get credited', allEl > 60, allEl)
// جزيرة بتصغر
ck('arena shrinks over time', C.radiusAt(0, set) === 300 && C.radiusAt(1200, set) < 140 && C.radiusAt(1400, set) === C.RMIN, [C.radiusAt(0, set), C.radiusAt(600, set), C.radiusAt(1200, set), C.radiusAt(1400, set)])
ck('shrink setting scales', C.radiusAt(1100, C.settings({ shrink: 0.5 })) > C.radiusAt(1100, set))
// فيزيا: اندفاع ناحية خصم واقف بيزقه
{
  const st = C.init(5, set, [{ id: 0, c: 0 }, { id: 1, c: 1 }])
  st.p[0].x = -60; st.p[0].y = 0; st.p[1].x = 10; st.p[1].y = 0; st.o = []; st.u = []; st.nu = 1e9
  C.step(st, set, [{ x: 100, y: 0, d: 1 }, { x: 0, y: 0, d: 0 }])
  for (let k = 0; k < 4; k++) C.step(st, set, [{ x: 0, y: 0, d: 0 }, { x: 0, y: 0, d: 0 }])
  ck('dash knocks opponent', st.p[1].vx > 150 && st.p[1].x > 40, { vx: st.p[1].vx, x: st.p[1].x })
  const st2 = C.init(5, set, [{ id: 0, c: 0 }, { id: 1, c: 1 }])
  st2.p[0].x = -60; st2.p[0].y = 0; st2.p[1].x = 10; st2.p[1].y = 0; st2.p[1].sh = 80; st2.o = []; st2.nu = 1e9
  C.step(st2, set, [{ x: 100, y: 0, d: 1 }, { x: 0, y: 0, d: 0 }])
  for (let k = 0; k < 4; k++) C.step(st2, set, [{ x: 0, y: 0, d: 0 }, { x: 0, y: 0, d: 0 }])
  ck('shield reduces knockback', st2.p[1].vx < st.p[1].vx * 0.5, [st2.p[1].vx, st.p[1].vx])
  const st3 = C.init(5, set, [{ id: 0, c: 0 }, { id: 1, c: 1 }])
  st3.p[0].x = -60; st3.p[0].y = 0; st3.p[1].x = 10; st3.p[1].y = 0; st3.p[0].pw = 1; st3.o = []; st3.nu = 1e9
  C.step(st3, set, [{ x: 100, y: 0, d: 1 }, { x: 0, y: 0, d: 0 }])
  for (let k = 0; k < 4; k++) C.step(st3, set, [{ x: 0, y: 0, d: 0 }, { x: 0, y: 0, d: 0 }])
  ck('power dash hits harder', st3.p[1].vx > st.p[1].vx * 1.3 && st3.p[0].pw === 0, [st3.p[1].vx, st.p[1].vx])
  // كولداون
  const st4 = C.init(5, set, [{ id: 0, c: 0 }, { id: 1, c: 1 }]); st4.o = []; st4.nu = 1e9
  C.step(st4, set, [{ x: 100, y: 0, d: 1 }, null]); const v1 = st4.p[0].vx
  C.step(st4, set, [{ x: 100, y: 0, d: 1 }, null])
  ck('dash cooldown blocks second dash', st4.p[0].dc === Math.round(set.dashCd * 20) - 2 && st4.p[0].vx < v1 + 100, st4.p[0].dc)
  // الوقوع في المية + تسجيل الإقصاء
  const st5 = C.init(5, set, [{ id: 0, c: 0 }, { id: 1, c: 1 }, { id: 2, c: 2 }]); st5.o = []; st5.nu = 1e9
  st5.p[1].x = 296; st5.p[1].y = 0; st5.p[1].vx = 300; st5.p[1].lh = 0; st5.p[1].lt = 0
  st5.p[2].x = -100; st5.p[2].y = 100
  C.step(st5, set, [{ x: 0, y: 0, d: 0 }, { x: 0, y: 0, d: 0 }, { x: 0, y: 0, d: 0 }])
  ck('falls off edge + elimination credited', st5.p[1].a === 0 && st5.p[0].el === 1 && st5.ev.some((e) => e.k === 'fall'))
  // القدرات بتظهر وبتتاخد
  const st6 = C.init(9, set, [{ id: 0, c: 0 }, { id: 1, c: 1 }])
  let spawned = 0, got = 0
  for (let k = 0; k < 600 && !st6.end; k++) { C.step(st6, set, [null, null]); spawned += st6.ev.filter((e) => e.k === 'puspawn').length; got += st6.ev.filter((e) => e.k === 'pu').length }
  ck('power-ups spawn and get collected (bots)', spawned >= 3 && got >= 1, { spawned, got })
  const off = C.settings({ power: { speed: false, shield: false, power: false } }), st7 = C.init(9, off, [{ id: 0, c: 0 }, { id: 1, c: 1 }])
  let sp7 = 0
  for (let k = 0; k < 600 && !st7.end; k++) { C.step(st7, off, [null, null]); sp7 += st7.ev.filter((e) => e.k === 'puspawn').length }
  ck('power-ups can be disabled', sp7 === 0)
}
// بوتات بس: لازم يكون فيه فايز غالباً، ومحدش يقف من غير ما يتحرك
{
  let wins = 0, idle = 0
  for (let i = 1; i <= 40; i++) {
    const st = C.init(i * 101, set, [0, 1, 2, 3].map((id) => ({ id, c: id, bot: true })))
    while (!st.end) C.step(st, set, [null, null, null, null])
    if (st.win >= 0) wins++
    if (st.t >= C.maxTicks(set) && st.win < 0) idle++
  }
  ck('bots-only matches usually produce a winner', wins >= 28, { wins, draws: 40 - wins })
  for (const lvl of ['easy', 'hard']) {
    const s2 = C.settings({ ai: lvl }); let t = 0
    for (let i = 1; i <= 20; i++) { const st = C.init(i * 31, s2, [0, 1, 2, 3].map((id) => ({ id, c: id, bot: true }))); while (!st.end) C.step(st, s2, [null, null, null, null]); t += st.t }
    console.log('   ai', lvl, 'avg match s', (t / 20 / 20).toFixed(1))
  }
}
// التحقق من الأوامر
ck('rejects bad logs', !C.validLog({ mv: [[5, 0, 0], [5, 1, 1]], ds: [] }, set) && !C.validLog({ mv: [[1, 500, 0]], ds: [] }, set) && !C.validLog({ mv: [[1, 0.5, 0]], ds: [] }, set) && !C.validLog({ mv: [], ds: [9, 3] }, set) && !C.validLog(null, set))
ck('accepts good log', C.validLog(randLog(3), set))
ck('settings cleaned', JSON.stringify(C.settings({ duration: 9999, maxPlayers: 9, ai: 'x', shrink: 7, power: { every: 0 } })) === JSON.stringify({ duration: 120, maxPlayers: 4, ai: 'normal', shrink: 1.5, dashCd: 2.5, power: { speed: true, shield: true, power: true, every: 3 }, modes: { solo: true, online: true } }))
console.log(`${ok} نجح، ${bad} فشل`)
if (bad) process.exit(1)
