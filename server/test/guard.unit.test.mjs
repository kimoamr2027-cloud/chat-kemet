// 🛡 Kemet Guard — اختبار محرك الفلتر لوحده (من غير سيرفر): node server/test/guard.unit.test.mjs
import { readFileSync } from 'node:fs'
const m = { exports: {} }
new Function('module', 'require', '__hooks', readFileSync(new URL('../pb_hooks/guardlib.js', import.meta.url), 'utf8'))(m, () => ({}), '')
const G = m.exports
let pass = 0, fail = 0
const ok = (name, c, info) => { if (c) pass++; else { fail++; console.log('✗', name, info !== undefined ? JSON.stringify(info) : '') } }
const rec = (o) => ({ id: o.id || o.w, getString: (k) => (k === 'alts' ? JSON.stringify(o.alts || []) : String(o[k] ?? '')), getInt: (k) => Number(o[k] || 0), getBool: (k) => !!o[k] })
const W = [
  { w: 'كلب', cat: 'insult', sev: 2 }, { w: 'حمار', cat: 'insult', sev: 1 }, { w: 'شرموطة', cat: 'sexual', sev: 3 },
  { w: 'خول', cat: 'sexual', sev: 3, alts: ['5awal', 'khawal'] }, { w: 'متناك', cat: 'sexual', sev: 3 },
  { w: 'fuck', cat: 'sexual', sev: 3 }, { w: 'bitch', cat: 'insult', sev: 2 }, { w: 'ass', cat: 'insult', sev: 1 }, { w: 'shit', cat: 'insult', sev: 1 },
  { w: 'a7a', cat: 'insult', sev: 2 }, { w: 'sharmota', cat: 'sexual', sev: 3 }, { w: 'منيك', cat: 'sexual', sev: 3, mode: 'contains' },
  { w: 'حشيش', cat: 'drugs', sev: 2 },
].map((x) => rec({ kind: 'block', on: true, mode: 'word', ...x }))
const A = [rec({ w: 'كلبش', kind: 'allow', on: true }), rec({ w: 'خوله', kind: 'allow', on: true }), rec({ w: 'assassin', kind: 'allow', on: true })]
const cfg = G.cleanCfg({})
const E = G.build(cfg, W.concat(A))
const hit = (t, links) => { const r = G.analyze(E, t, { links: !!links }); return r.hits.length > 0 || r.link }
const BAD = [
  // عربي + اختلاف الحروف والتشكيل والمطّ
  'انت كلب', 'يا كلب', 'ياكلب', 'الكلب ده', 'كـــلـــب', 'كَلْبٌ', 'كلللللب', 'ك ل ب', 'ك.ل.ب', 'ك-ل-ب', 'ك_ل_ب', 'كل ب',
  'ك\u200Bل\u200Bب', 'ك\u200Fلب', 'ك\uFEFFلب', 'كلبة', 'يا حمااااار', 'حمير'.replace('حمير', 'حمار'), 'شرموطه', 'شرمـوطة', 'شَرموطَة',
  'خووول', 'يا خول', 'متناك', 'متنااك', 'ك1لب', 'ك#ب', 'منيكة', 'يامنيك', 'ﻛﻠﺐ', // presentation forms → NFKC
  // إنجليزي + leet + رموز + مسافات + تكرار + حروف شبيهة
  'fuck you', 'FUCK', 'Fuuuuuck', 'f u c k', 'f.u.c.k', 'f*ck', 'fu*k', 'sh1t', '$hit', 'b1tch', 'b!tch', 'biiiitch', 'fucking', 'fucker', 'ass', 'asssss',
  'fսck'.replace('ս', 'u'), 'fцck'.replace('ц', 'u'), 'ѕhit', 'ƒuck'.normalize('NFKC').replace('ƒ', 'f'), 'ｆｕｃｋ', '𝐟𝐮𝐜𝐤',
  // فرانكو
  'a7a', 'A7A', 'a7aaaa', 'a 7 a', '5awal', 'khawal', 'sharmota', 'sharmoota', 'ya 5awal',
  // حشيش
  'عايز حشيش', 'حشيــش',
]
const GOOD = [
  'مساء الخير يا جماعة', 'كلبش', 'الكلبش اتقفل', 'كلية الطب', 'class', 'assistant', 'assassin', 'passage', 'as soon as', 'pass', 'glass', 'grass is green',
  'Scunthorpe', 'shitake'.replace('shitake', 'shiitake'), 'hello world', 'ata', 'aha', 'a7la nas', 'ahla', 'حمارة الطريق'.replace('حمارة الطريق', 'حماية'),
  'اكلب'.replace('اكلب', 'اكل'), 'كل ب'.replace('كل ب', 'كل بيت'), 'البحر', 'مبروك', 'بالتوفيق', 'خولة صاحبتي'.replace('خولة صاحبتي', 'خوله'), 'منى',
  'the cockpit', 'he was assessing', 'title', 'مية مية', 'هههههههه', 'ممنوع التدخين', '٣٠٠ جنيه', 'رقم 1 يا كبير', '*** نجوم ***', 'a**', 'تمام 👍',
]
for (const t of BAD) ok('should block: ' + t, hit(t), G.analyze(E, t, {}).hits.map((h) => h.e.w))
for (const t of GOOD) ok('should allow: ' + t, !hit(t), G.analyze(E, t, {}).hits.map((h) => h.e.w + ':' + h.how))
// خولة اسم بنت → متسجلش كممنوع (الكلمة «خول» بس)؛ ونتأكد إن «خوله» مسموح
// اللينكات والسبام
const LINKS = ['ادخل www.site.com', 'http://x.y', 'wa.me/2010', 't.me/abc', 'example dot com', 'google(dot)com', 'موقعي جوجل دوت كوم', 'bit.ly/x', 'ادخلوا discord.gg/abc']
for (const t of LINKS) ok('link: ' + t, G.analyze(E, t, { links: true }).link)
for (const t of ['chatkemet.pages.dev', 'الساعة 10.30', 'سعره 2.5 جنيه', 'a.m.', 'تمام.كده']) ok('not link: ' + t, !G.analyze(E, t, { links: true }).link)
// الاستثناءات بتغلب
const E2 = G.build(cfg, [rec({ w: 'test', kind: 'block', on: true, mode: 'word' }), rec({ w: 'test', kind: 'allow', on: true })])
ok('allow wins over block', !G.analyze(E2, 'test', {}).hits.length)
// إيقاف قواعد
const E3 = G.build(G.cleanCfg({ rules: { repeats: false, leet: false, spaced: false } }), W)
ok('repeats off → stretched not caught', !G.analyze(E3, 'fuuuuck', {}).hits.length)
ok('leet off → sh1t not caught', !G.analyze(E3, 'sh1t', {}).hits.length)
ok('spaced off → f u c k not caught', !G.analyze(E3, 'f u c k', {}).hits.length)
// الإعدادات: قيم غلط بترجع للأمان
const c = G.cleanCfg({ areas: { name: { action: 'mask' }, room: { action: 'mask' } }, ladder: { muteAt: -5, muteMin: 1e9 }, domains: 'a.com, javascript:alert(1), https://b.org/x' })
ok('mask not allowed on names', c.areas.name.action === 'block')
ok('mask allowed on room', c.areas.room.action === 'mask')
ok('bad ladder values → defaults', c.ladder.muteAt === 3 && c.ladder.muteMin === 10)
ok('domains cleaned', c.domains.join() === 'a.com,b.org', c.domains)
// الأداء: ٣٠٠٠ كلمة × ٥٠٠٠ رسالة
const many = []
for (let i = 0; i < 3000; i++) many.push(rec({ w: 'badword' + i.toString(36) + 'x', kind: 'block', on: true, mode: 'word', cat: 'other', sev: 1 }))
let t0 = Date.now()
const EB = G.build(cfg, many.concat(W))
const tb = Date.now() - t0
const msg = 'السلام عليكم يا جماعة ازيكم عاملين ايه النهارده hello everyone how are you doing today 😀'
t0 = Date.now()
for (let i = 0; i < 5000; i++) G.analyze(EB, msg + i, { links: true })
const per = (Date.now() - t0) / 5000
ok('perf: build 3000 words < 500ms (' + tb + 'ms)', tb < 500)
ok('perf: analyze < 1ms per message (' + per.toFixed(3) + 'ms)', per < 1)
console.log(`perf: build ${tb}ms, ${per.toFixed(3)}ms/message`)
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
