// 💣 CRAZY BOMB: تطابق الحسبة بين الجهاز والسيرفر + اختبارات القنبلة والبوتات
// node server/test/bomb.test.mjs
import { readFileSync } from 'node:fs'
import * as C from '../../src/gamecenter/games/crazyBomb/sim.js'
const mod = { exports: {} }
new Function('module', readFileSync(new URL('../pb_hooks/bombsim.js', import.meta.url), 'utf8'))(mod)
const S = mod.exports
let ok = 0, bad = 0
const ck = (n, c, x) => { if (c) ok++; else bad++; console.log(c ? 'PASS' : 'FAIL', n, x !== undefined ? JSON.stringify(x).slice(0, 300) : '') }
const part = (s) => s.slice(s.indexOf('// === shared:start ==='), s.indexOf('// === shared:end ==='))
ck('shared code identical', part(readFileSync(new URL('../../src/gamecenter/games/crazyBomb/sim.js', import.meta.url), 'utf8')) === part(readFileSync(new URL('../pb_hooks/bombsim.js', import.meta.url), 'utf8')))
const set = C.settings({})
function randLog(seed, n = 1400) {
  let x = seed >>> 0 || 7; const r = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296 }
  const mv = [], ds = []
  for (let t = 0; t < n; t += 3 + Math.floor(r() * 12)) mv.push([t, Math.round((r() - 0.5) * 200), Math.round((r() - 0.5) * 200)])
  for (let t = 10; t < n; t += 15 + Math.floor(r() * 40)) ds.push(t)
  return { mv, ds }
}
let same = true, wins = 0, draws = 0, humanWins = 0, maxT = 0, allEl = 0, passes = 0, throws = 0, booms = 0
const lens = []
for (let i = 1; i <= 120; i++) {
  const lg = randLog(i * 7919)
  const a = C.replay(i * 2654435761 >>> 0, set, i % 4, lg), b = S.replay(i * 2654435761 >>> 0, set, i % 4, lg)
  if (JSON.stringify(a.res) !== JSON.stringify(b.res) || a.st.t !== b.st.t || JSON.stringify(a.st.p) !== JSON.stringify(b.st.p)) same = false
  if (a.st.win >= 0) wins++; else draws++
  if (a.st.win === 0) humanWins++
  maxT = Math.max(maxT, a.st.t); lens.push(a.st.t / 20)
  allEl += a.res.reduce((s, x) => s + x.el, 0)
}
// عدّ الأحداث في ماتشات بوتات بس
for (let i = 1; i <= 30; i++) {
  const st = C.init(i * 31, set, [0, 1, 2, 3].map((id) => ({ id, c: id, bot: true })))
  while (!st.end) { C.step(st, set, null); for (const e of st.ev) { if (e.k === 'pass') passes++; if (e.k === 'throw') throws++; if (e.k === 'boom') booms++ } }
}
ck('120 replays identical (client vs server code)', same)
ck('every match has a winner (no draws)', draws === 0 && wins === 120, { wins, draws })
ck('matches end within max ticks', maxT < C.maxTicks(set), [maxT, C.maxTicks(set)])
lens.sort((a, b) => a - b)
ck('match length ≈ 3 rounds (median 30–55s)', lens[60] >= 30 && lens[60] <= 55, { min: lens[0], med: lens[60], max: lens[119], humanWins })
ck('bots pass + throw the bomb a lot', passes > 30 * 6 && throws > 30 * 2, { passes, throws })
ck('bots-only: exactly 3 explosions per 4-player match', booms === 90, booms)
ck('eliminations credited to whoever passed the bomb', allEl > 120, allEl)
// العداد بيقصر كل جولة
ck('fuse shortens per round (15→13→11, min 8)', C.fuseAt(set, 0) === 300 && C.fuseAt(set, 1) === 260 && C.fuseAt(set, 2) === 220 && C.fuseAt(set, 5) === 160)
// سيناريو: ٢ لاعبين، القنبلة مع ٠ واللاعب ١ لابس درع
function duo() { const st = C.init(5, set, [{ id: 0, c: 0 }, { id: 1, c: 1 }]); st.o = []; st.gap = 0; st.u = []; st.nu = 1e9; st.b.h = 0; st.b.t = 200; st.b.t0 = 200; st.b.cd = 0; st.p[0].x = -100; st.p[0].y = 0; st.p[1].x = 100; st.p[1].y = 0; return st }
let st = duo(); st.p[1].x = -45
C.step(st, set, [{ x: 0, y: 0, d: 0 }, { x: 0, y: 0, d: 0 }])
ck('touch passes the bomb', st.b.h === 1 && st.ev.some((e) => e.k === 'pass' && e.how === 'touch'), st.b)
C.step(st, set, [{ x: 0, y: 0, d: 0 }, { x: 0, y: 0, d: 0 }])
ck('no instant pass-back (cooldown)', st.b.h === 1)
st = duo(); st.p[1].x = -45; st.p[1].sh = 50
C.step(st, set, [{ x: 0, y: 0, d: 0 }, { x: 0, y: 0, d: 0 }])
ck('shield blocks touch pass', st.b.h === 0)
// الرمي
st = duo(); st.p[0].fx = 1; st.p[0].fy = 0
let caught = false
for (let k = 0; k < 14; k++) { C.step(st, set, [{ x: 0, y: 0, d: k === 0 ? 1 : 0 }, { x: 0, y: 0, d: 0 }]); if (st.b.h === 1) { caught = true; break } }
ck('throw hits target → target holds bomb', caught && st.b.lf === 0, st.b)
ck('throw cooldown applied', st.p[0].tc > 0)
st = duo(); st.p[0].fx = 0; st.p[0].fy = 1
for (let k = 0; k < 16; k++) C.step(st, set, [{ x: 0, y: 0, d: k === 0 ? 1 : 0 }, { x: 0, y: 0, d: 0 }])
ck('missed throw comes back to thrower', st.b.h === 0 && !st.b.f, st.b)
st = duo(); st.p[0].fx = 1; st.p[0].fy = 0; st.p[1].sh = 60
for (let k = 0; k < 16; k++) C.step(st, set, [{ x: 0, y: 0, d: k === 0 ? 1 : 0 }, { x: 0, y: 0, d: 0 }])
ck('shield deflects thrown bomb', st.b.h === 0)
// الانفجار
st = duo(); st.b.t = 2; st.b.lf = 1; st.p[1].x = 0
C.step(st, set, [{ x: 0, y: 0, d: 0 }, { x: 0, y: 0, d: 0 }]); C.step(st, set, [{ x: 0, y: 0, d: 0 }, { x: 0, y: 0, d: 0 }])
ck('timer ends → holder eliminated, passer credited, winner set', st.p[0].a === 0 && st.p[1].el === 1 && st.p[0].by === 1 && st.end && st.win === 1, { a: st.p[0].a, el: st.p[1].el, win: st.win })
const res = C.results(st)
ck('results rank winner first', res[0].id === 1 && res[0].rank === 1 && res[1].rank === 2)
// أسوار الحلبة
st = duo(); st.p[1].x = 290; st.p[1].vx = 600
C.step(st, set, [{ x: 0, y: 0, d: 0 }, { x: 100, y: 0, d: 0 }])
ck('wall keeps players inside', Math.hypot(st.p[1].x, st.p[1].y) <= C.R0 - C.PR + 0.01 && st.p[1].vx < 0)
// القدرات
st = C.init(9, set, [0, 1, 2, 3].map((id) => ({ id, c: id, bot: true })))
let spawned = 0, got = 0
while (!st.end) { C.step(st, set, null); for (const e of st.ev) { if (e.k === 'puspawn') spawned++; if (e.k === 'pu') got++ } }
ck('power-ups spawn and get collected', spawned > 0 && got > 0, { spawned, got })
const noPw = C.settings({ power: { speed: false, shield: false } })
st = C.init(9, noPw, [0, 1, 2, 3].map((id) => ({ id, c: id, bot: true }))); spawned = 0
while (!st.end) { C.step(st, noPw, null); for (const e of st.ev) if (e.k === 'puspawn') spawned++ }
ck('power-ups can be disabled', spawned === 0)
// صعوبة البوتات
for (const ai of ['easy', 'hard']) {
  const s2 = C.settings({ ai }); let tot = 0
  for (let i = 1; i <= 20; i++) { const s = C.init(i * 13, s2, [0, 1, 2, 3].map((id) => ({ id, c: id, bot: true }))); while (!s.end) C.step(s, s2, null); tot += s.t / 20 }
  console.log('   ai', ai, 'avg match s', (tot / 20).toFixed(1))
}
// الـlog
ck('bad log rejected', !C.validLog({ mv: [[5, 900, 0]], ds: [] }, set) && !C.validLog({ mv: [[5, 1, 0], [5, 2, 0]], ds: [] }, set) && !C.validLog(null, set))
ck('good log accepted', C.validLog(randLog(3, 800), set))
ck('settings cleaned', JSON.stringify(C.settings({ fuse: 99, fuseMin: 50, throwCd: 0, ai: 'x', maxPlayers: 9 })) === JSON.stringify({ fuse: 30, fuseMin: 20, fuseStep: 2, throwCd: 1, maxPlayers: 4, ai: 'normal', power: { speed: true, shield: true, every: 7 }, modes: { solo: true, online: true } }))
console.log(`${ok} نجح، ${bad} فشل`)
process.exit(bad ? 1 : 0)
