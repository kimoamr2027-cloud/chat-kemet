// 👑 أطقم VIP الملكية (VIP1–6): البيانات من manifest.json اللي بعته صاحب المشروع
// o = فتحة الإطار [x, y, w, h] كنسبة من الصورة، t = مكان الكلام، rect = مكان الاسم في فيديو الدخلة
export const ROYAL_KITS = [
  {"level": 1, "name": "الأسد الملكي", "en": "Royal Lion", "accent": "#FFC45A", "round": {"w": 318, "h": 329, "o": [0.2201, 0.2888, 0.5472, 0.5076]}, "square": {"w": 304, "h": 319, "o": [0.2467, 0.3009, 0.4934, 0.5047]}, "info": {"w": 380, "h": 212, "o": [0.1737, 0.3868, 0.6474, 0.4009]}, "banner": {"w": 407, "h": 184, "t": [0.34, 0.504, 0.49, 0.259]}, "bubble": {"w": 329, "h": 144, "t": [0.3, 0.3, 0.57, 0.4]}, "entrance": {"rect": [0.4423, 0.6125, 0.1688, 0.025], "start": 2.55, "end": 5.0}},
  {"level": 2, "name": "كوبرا الزمرد", "en": "Emerald Cobra", "accent": "#42FF8A", "round": {"w": 327, "h": 332, "o": [0.2324, 0.2922, 0.5291, 0.506]}, "square": {"w": 313, "h": 333, "o": [0.2524, 0.2973, 0.5016, 0.5045]}, "info": {"w": 368, "h": 242, "o": [0.1957, 0.3388, 0.6033, 0.3512]}, "banner": {"w": 406, "h": 186, "t": [0.34, 0.482, 0.49, 0.283]}, "bubble": {"w": 354, "h": 145, "t": [0.3, 0.3, 0.57, 0.4]}, "entrance": {"rect": [0.4431, 0.6125, 0.1664, 0.025], "start": 2.55, "end": 5.0}},
  {"level": 3, "name": "ذئب الجليد", "en": "Frost Wolf", "accent": "#75DFFF", "round": {"w": 344, "h": 344, "o": [0.2355, 0.2616, 0.5291, 0.5116]}, "square": {"w": 323, "h": 332, "o": [0.2539, 0.3012, 0.4985, 0.506]}, "info": {"w": 381, "h": 221, "o": [0.2021, 0.3982, 0.5958, 0.3529]}, "banner": {"w": 417, "h": 197, "t": [0.34, 0.467, 0.49, 0.249]}, "bubble": {"w": 339, "h": 153, "t": [0.3, 0.3, 0.57, 0.4]}, "entrance": {"rect": [0.4451, 0.6125, 0.161, 0.025], "start": 2.55, "end": 5.0}},
  {"level": 4, "name": "العنقاء الأسطورية", "en": "Mystic Phoenix", "accent": "#ED68FF", "round": {"w": 347, "h": 366, "o": [0.2277, 0.2842, 0.5418, 0.4918]}, "square": {"w": 342, "h": 355, "o": [0.2368, 0.2901, 0.5234, 0.4958]}, "info": {"w": 382, "h": 229, "o": [0.1911, 0.393, 0.6178, 0.3668]}, "banner": {"w": 405, "h": 190, "t": [0.34, 0.509, 0.49, 0.239]}, "bubble": {"w": 343, "h": 158, "t": [0.3, 0.3, 0.57, 0.4]}, "entrance": {"rect": [0.4446, 0.6125, 0.1622, 0.025], "start": 2.55, "end": 5.0}},
  {"level": 5, "name": "إمبراطور السماء", "en": "Celestial Emperor", "accent": "#FFF0BB", "round": {"w": 351, "h": 341, "o": [0.2479, 0.2522, 0.5128, 0.5132]}, "square": {"w": 338, "h": 333, "o": [0.2574, 0.2733, 0.4852, 0.5105]}, "info": {"w": 376, "h": 244, "o": [0.2101, 0.3893, 0.5798, 0.3607]}, "banner": {"w": 409, "h": 192, "t": [0.34, 0.499, 0.49, 0.221]}, "bubble": {"w": 338, "h": 150, "t": [0.3, 0.3, 0.57, 0.4]}, "entrance": {"rect": [0.4447, 0.6125, 0.1621, 0.025], "start": 2.55, "end": 5.0}},
  {"level": 6, "name": "ملك التنانين", "en": "Fire Dragon Emperor", "accent": "#FF672F", "round": {"w": 333, "h": 341, "o": [0.2432, 0.2845, 0.5135, 0.4809]}, "square": {"w": 331, "h": 334, "o": [0.2598, 0.3204, 0.4924, 0.494]}, "info": {"w": 379, "h": 229, "o": [0.1873, 0.4061, 0.6332, 0.3712]}, "banner": {"w": 400, "h": 182, "t": [0.34, 0.471, 0.49, 0.251]}, "bubble": {"w": 351, "h": 142, "t": [0.3, 0.3, 0.57, 0.4]}, "entrance": {"rect": [0.4427, 0.6125, 0.1676, 0.025], "start": 2.55, "end": 5.0}},
]

import { vipArtOf } from './vipArt.js'
import { managedArt } from './vipItems.js'

// المفتاح: لو حصلت مشكلة نقفله هنا، أو على جهاز واحد: localStorage['kemet-vip-legacy'] = '1'
const ROYAL_VIP = true
export const royalOn = () => { try { return ROYAL_VIP && localStorage.getItem('kemet-vip-legacy') !== '1' } catch { return ROYAL_VIP } }
// VIP7 وVIP8: نفس مقاسات طقم VIP6 (لحد ما الإدارة ترفع رسوماتهم من الاستوديو) بس باسمهم
const EXTRA = { 7: { name: 'فرعون الشمس', en: 'Sun Pharaoh', accent: '#F5C542' }, 8: { name: 'حورس الأبدي', en: 'Eternal Horus', accent: '#B57BFF' } }
const extraKit = (level) => (EXTRA[level] ? { ...ROYAL_KITS[5], ...EXTRA[level], level } : null)
// 🆕 حزمة VIP الكاملة (VIP1–8): إطار ٧٠٠×٧٠٠ فتحته دايرة في النص بقطر SAFE[level]، وفقاعة وشريط اسم بمقاسات ثابتة
const SAFE = { 1: 388, 2: 315, 3: 334, 4: 334, 5: 221, 6: 266, 7: 237, 8: 254 }
// الفتحة الصغيرة (VIP5/VIP7) كانت بتكبّر الإطار ٣ أضعاف الصورة وبيغطي الاسم: بنثبتها على ٣٢٠ على الأقل والصورة بتدخل تحت حلقة الإطار
const geo = (d0) => {
  const d = Math.max(d0, 320), s = d / 700, x = (350 - d / 2) / 700, f = { w: 360, h: 360, o: [x, x, s, s] }
  return { round: f, square: f, banner: { w: 640, h: 170, t: [0.09, 0.27, 0.66, 0.46] }, bubble: { w: 640, h: 240, t: [0.16, 0.22, 0.68, 0.5] }, wave: 255 }
}
// 🦅 VIP1 «النسر الياقوتي» (ديسمبر ٢٠٢٦): مقاسات القطع الجديدة (مقاسة من الفيديوهات بعد شيل الخلفية الخضرا)
// الإطار مش مربع: النسر والأجنحة فوق أطول من تحت، فالفتحة [x, y, w, h] كنسبة من الصورة ٣٣٩×٤٨٠
// الفقاعة 9-slice: الزخارف (التاج فوق على الشمال والنسر يمين) ثابتة، والنص في المستطيل الأزرق
const LEVEL_GEO = {
  1: {
    name: 'النسر الياقوتي', en: 'Sapphire Eagle', accent: '#4FB8FF',
    round: { w: 339, h: 480, o: [0.1944, 0.3275, 0.5694, 0.402] }, square: { w: 339, h: 480, o: [0.1944, 0.3275, 0.5694, 0.402] },
    banner: { w: 480, h: 192, t: [0.417, 0.445, 0.458, 0.314] },
    // النسر والتاج جوه الشريحة اللي فوق، والرسالة لما تطول بيتمد شريط رفيع في جسم الفقاعة تحت الكلام
    bubbleSpec: { w: 640, h: 342, slice: [0.7, 0.375, 0.25, 0.07], text: { cy: 0.6, l: 0.08, r: 0.38 }, hEm: 5 },
    wave: 277,
    entrance: { rect: [0.25, 0.72, 0.5, 0.045], start: 0.4, end: 3.0 },
    entryMs: 3600, fxAspect: '540 / 474', entryBar: { ar: '480 / 192', pad: '8% 12.5% 0 41.7%' },
    // tallFrame: لوحة VIP تحت الإطار طويلة، فالبروفايل بيصغّر الصورة والإطار سنة علشان مايغطيش الاسم
    upgradeSound: true, tallFrame: true, ver: 'e1',
  },
  // 🐉 VIP2 «التنين الزمردي» (يناير ٢٠٢٧): فيديوهات بخلفية زرقا اتشالت بمفتاح الأزرق (الأخضر الزمردي جزء من التصميم)
  // الإطار ٣٢٩×٤٢٠ (لوحة VIP 2 تحت)، الفقاعة 9-slice: التنين شمال والتاج فوق يمين ثابتين، والنص في المستطيل الأخضر الغامق
  2: {
    name: 'التنين الزمردي', en: 'Emerald Dragon', accent: '#2BE07A',
    round: { w: 329, h: 420, o: [0.2028, 0.281, 0.6056, 0.4749] }, square: { w: 329, h: 420, o: [0.2028, 0.281, 0.6056, 0.4749] },
    banner: { w: 480, h: 206, t: [0.21, 0.52, 0.58, 0.26] },
    bubbleSpec: { w: 640, h: 320, slice: [0.42, 0.4, 0.18, 0.28], text: { cy: 0.6, l: 0.29, r: 0.13 }, hEm: 4.6 },
    wave: 240,
    entrance: { rect: [0.25, 0.72, 0.5, 0.045], start: 0.4, end: 3.0 },
    entryMs: 3600, fxAspect: '424 / 540', entryBar: { ar: '480 / 206', pad: '10% 21% 0 21%' },
    upgradeSound: true, tallFrame: true, ver: 'e2',
  },
  // 🔥 VIP3 «العنقاء القرمزي» (يناير ٢٠٢٧): فيديوهات بخلفية خضرا اتشالت، الإطار ٣٢٦×٤٤٠ (فتحة دايرة مركزها ٣٥٨،٦٢٥)
  3: {
    name: 'العنقاء القرمزي', en: 'Crimson Phoenix', accent: '#FF4A2B',
    round: { w: 326, h: 440, o: [0.2333, 0.2685, 0.5278, 0.3909] }, square: { w: 326, h: 440, o: [0.2333, 0.2685, 0.5278, 0.3909] },
    banner: { w: 480, h: 265, t: [0.21, 0.6, 0.58, 0.2] },
    bubbleSpec: { w: 640, h: 313, slice: [0.38, 0.12, 0.34, 0.2], text: { cy: 0.52, l: 0.2, r: 0.11 }, hEm: 4.6 },
    wave: 250,
    entrance: { rect: [0.25, 0.72, 0.5, 0.045], start: 0.4, end: 3.0 },
    entryMs: 3600, fxAspect: '420 / 540', entryBar: { ar: '480 / 265', pad: '17.5% 21% 0 21%' },
    upgradeSound: true, tallFrame: true, ver: 'p3',
  },
}
const KITS = {}
export const royalKit = (level) => {
  if (!royalOn()) return null
  const base = ROYAL_KITS[level - 1] || extraKit(level)
  if (!base) return null
  return (KITS[level] ||= { ...base, ...geo(SAFE[level]), ...(LEVEL_GEO[level] || {}) })
}
// رقم نسخة في آخر اللينك للمستويات اللي رسوماتها اتغيرت بنفس الاسم، علشان الموبايل مايفضلش عارض القديمة من الكاش
export const royalVer = (level) => (LEVEL_GEO[level]?.ver ? `?v=${LEVEL_GEO[level].ver}` : '')
// VIP7 وVIP8: قطع الحزمة الجديدة في فولدرهم، والباقي (الشعار، كارت المعلومات) لسه من فولدر VIP6
const PACK = new Set(['round_avatar', 'square_avatar', 'mic_wave', 'message_bubble', 'badge', 'name_banner', 'membership_card', 'profile_cover', 'mic_seat'])
const artDir = (level, name) => (EXTRA[level] && !PACK.has(name) ? 6 : level)
// القطع الثابتة (webp من الـ PNG) والمتحركة (m/)
// 👑 لو الأدمن نشر شارة أو فقاعة للمستوى ده من اللوحة، بتتعرض بدل الأصلية (الـ sprite بياخد صورته الثابتة)
const OVR = { badge: 'badge', message_bubble: 'bubble' }
const ovrUrl = (a) => (a ? (a.cfg?.kind === 'sprite' ? a.poster : a.url) : '')
// 👑 مركز إدارة VIP أولاً: لو المستوى ليه قطع في القاعدة بتتعرض هي (ولو التصنيف مالوش قطعة = '' يعني من غير زخرفة)
// القطع اللي الطقم الجديد مالوش رسمة ليها (القديمة اتنقلت للأرشيف): مانرجعش لينك لملف مش موجود علشان مايظهرش مكسور
const NO_ART = { 2: ['info_frame', 'profile_cover', 'membership_card'], 3: ['info_frame', 'profile_cover', 'membership_card'] }
export const royalArt = (level, name, motion = false) => managedArt(level, name, motion) ?? (NO_ART[level]?.includes(name) ? '' : royalArt0(level, name, motion))
const royalArt0 = (level, name, motion = false) => (OVR[name] && ovrUrl(vipArtOf(level, OVR[name]))) || `${import.meta.env.BASE_URL}vip/royal/${artDir(level, name)}/${motion ? 'm/' : ''}${name}.webp${royalVer(artDir(level, name))}`
