// 🦅 نسخة قطع VIP1 (النسر الياقوتي) جوه التطبيق — نفس اللي بتتسجل في القاعدة (server/pb_migrations/1798950000_kemet_vip_center.js)
// بتتستخدم لحد ما القايمة الحقيقية توصل من السيرفر. الاختبار tests/vipItems.test.mjs بيتأكد إنهم زي بعض
const B = (f) => "b:vip/royal/1/" + f
const FR = { w: 339, h: 480, o: [0.1944, 0.3275, 0.5694, 0.402] }
export const VIP_SEED_RAW = [
  { cat: "frame", name: "إطار النسر الياقوتي", media: { still: B("round_avatar.webp"), anim: B("m/round_avatar.webp") }, cfg: { geo: FR, tall: true, speed: 1, places: ["profile", "seat", "card"] } },
  { cat: "badge", name: "شارة الدرع الياقوتي", media: { still: B("badge.webp"), anim: B("m/badge.webp") }, cfg: { speed: 1, places: ["profile", "chat", "card"] } },
  { cat: "bubble", name: "فقاعة النسر", media: { still: B("message_bubble.webp") }, cfg: { bubble: { w: 640, h: 342, slice: [0.7, 0.375, 0.25, 0.07], text: { cy: 0.6, l: 0.08, r: 0.38 }, hEm: 5 }, places: ["chat"] } },
  { cat: "banner", name: "بانر الاسم الياقوتي", media: { still: B("name_banner.webp"), anim: B("m/name_banner.webp") }, cfg: { geo: { w: 480, h: 192, t: [0.417, 0.445, 0.458, 0.314] }, speed: 1, places: ["profile", "card"] } },
  { cat: "seat", name: "العرش (كرسي المايك)", media: { still: B("mic_seat.webp") }, cfg: { places: ["seat"] } },
  { cat: "wave", name: "هالة المايك", media: { still: B("mic_wave.webp"), anim: B("m/mic_wave.webp") }, cfg: { size: 160, x: 0, y: 0, speed: 1, places: ["seat"] } },
  { cat: "entrance", name: "دخلة العربية الملكية", isDefault: true, sort: 1, media: { video: B("entry_fx.webm"), packed: B("entry_fx.mp4"), still: B("entrance.webp"), sound: B("entry_fx.ogg"), sound2: B("entry_fx.mp3"), bar: B("entry_bar.webp") }, cfg: { aspect: [540, 474], ms: 3600, size: 100, volume: 60, speed: 1, bar: { ar: [480, 192], pad: "8% 12.5% 0 41.7%" }, places: ["room"] } },
  { cat: "entrance", name: "دخلة العرش الملكي", isDefault: false, sort: 2, media: { video: B("entry_throne.webm"), packed: B("entry_throne.mp4"), still: B("entry_throne.webp"), sound: B("entry_throne.ogg"), sound2: B("entry_throne.mp3"), bar: B("entry_bar.webp") }, cfg: { aspect: [338, 600], ms: 3600, size: 80, fade: 10, volume: 60, speed: 1, bar: { ar: [480, 192], pad: "8% 12.5% 0 41.7%" }, places: ["room"] } },
  { cat: "upgrade", name: "ترقية الدرع", media: { video: B("upgrade.webm"), packed: B("upgrade.mp4"), still: B("upgrade.webp"), sound: B("upgrade.ogg"), sound2: B("upgrade.mp3") }, cfg: { aspect: [432, 696], ms: 3600, size: 100, volume: 60, speed: 1, places: ["screen"] } },
  // التاج: فوق اسم العضو في البروفايل وجنب اسمه في الشات
  { cat: "crown", name: "التاج الياقوتي", media: { still: B("crown.webp"), anim: B("m/crown.webp") }, cfg: { speed: 1, places: ["profile", "chat"], pos: { profile: { x: 0, y: -62, size: 42 }, chat: { size: 1.5 } } } },
  // المايك الملكي: على كرسي العضو وهو بيتكلم
  { cat: "mic", name: "المايك الملكي", media: { still: B("royal_mic.webp"), anim: B("m/royal_mic.webp") }, cfg: { speed: 1, places: ["seat"], pos: { seat: { x: 40, y: -30, size: 34, show: "speaking" } } } },
  // السماعات: على كرسي العضو وهو ساكت (المايك مقفول أو مابيتكلمش)
  { cat: "headphones", name: "السماعات الملكية", media: { still: B("headphones.webp"), anim: B("m/headphones.webp") }, cfg: { speed: 1, places: ["seat"], pos: { seat: { x: -40, y: -30, size: 34, show: "silent" } } } },
  { cat: "emblem", name: "شعار النسر", media: { still: B("emblem.webp"), anim: B("m/emblem.webp") }, cfg: { places: ["vip", "composer"] } },
]
// 🐉 VIP2 (التنين الزمردي) — نفس اللي في server/pb_migrations/1799100000_kemet_vip2_emerald.js
const B2 = (f) => "b:vip/royal/2/" + f
const FR2 = { w: 329, h: 420, o: [0.2028, 0.281, 0.6056, 0.4749] }
const BAR2 = { ar: [480, 206], pad: "10% 21% 0 21%" }
export const VIP2_SEED_RAW = [
  { cat: "frame", name: "إطار التنين الزمردي", media: { still: B2("round_avatar.webp"), anim: B2("m/round_avatar.webp") }, cfg: { geo: FR2, tall: true, speed: 1, places: ["profile", "seat", "card"] } },
  // مفيش فيديو شارة في المجموعة: الشارة مؤقتاً من رسمة التاج (فيها «VIP 2») لحد ما الإدارة ترفع شارة من اللوحة
  { cat: "badge", name: "شارة التاج الزمردي", media: { still: B2("badge.webp"), anim: B2("m/badge.webp") }, cfg: { speed: 1, places: ["profile", "chat", "card"] } },
  { cat: "bubble", name: "فقاعة التنين الزمردي", media: { still: B2("message_bubble.webp") }, cfg: { bubble: { w: 640, h: 320, slice: [0.42, 0.4, 0.18, 0.28], text: { cy: 0.6, l: 0.29, r: 0.13 }, hEm: 4.6 }, places: ["chat"] } },
  { cat: "banner", name: "بانر الاسم الزمردي", media: { still: B2("name_banner.webp"), anim: B2("m/name_banner.webp") }, cfg: { geo: { w: 480, h: 206, t: [0.21, 0.52, 0.58, 0.26] }, speed: 1, places: ["profile", "card"] } },
  { cat: "seat", name: "عرش التنين (كرسي المايك)", media: { still: B2("mic_seat.webp"), anim: B2("m/mic_seat.webp") }, cfg: { places: ["seat"] } },
  { cat: "wave", name: "هالة التنين الزمردي", media: { still: B2("mic_wave.webp"), anim: B2("m/mic_wave.webp") }, cfg: { size: 160, x: 0, y: 0, speed: 1, places: ["seat"] } },
  // الدخلة الأساسية: العرش الملكي بالتنين، والعربية دخلة تانية العضو يختار بينهم (مابيشتغلوش مع بعض)
  { cat: "entrance", name: "دخلة عرش التنين الزمردي", isDefault: true, sort: 1, media: { video: B2("entry_throne.webm"), packed: B2("entry_throne.mp4"), still: B2("entry_throne.webp"), sound: B2("entry_throne.ogg"), sound2: B2("entry_throne.mp3"), bar: B2("entry_bar.webp") }, cfg: { aspect: [372, 600], ms: 3600, size: 80, fade: 10, volume: 60, speed: 1, bar: BAR2, places: ["room"] } },
  { cat: "entrance", name: "دخلة العربية الزمردية", isDefault: false, sort: 2, media: { video: B2("entry_fx.webm"), packed: B2("entry_fx.mp4"), still: B2("entrance.webp"), sound: B2("entry_fx.ogg"), sound2: B2("entry_fx.mp3"), bar: B2("entry_bar.webp") }, cfg: { aspect: [424, 540], ms: 3600, size: 100, volume: 60, speed: 1, bar: BAR2, places: ["room"] } },
  { cat: "upgrade", name: "صعود التنين الزمردي", media: { video: B2("upgrade.webm"), packed: B2("upgrade.mp4"), still: B2("upgrade.webp"), sound: B2("upgrade.ogg"), sound2: B2("upgrade.mp3") }, cfg: { aspect: [432, 664], ms: 3600, size: 100, volume: 60, speed: 1, places: ["screen"] } },
  { cat: "crown", name: "التاج الزمردي", media: { still: B2("crown.webp"), anim: B2("m/crown.webp") }, cfg: { speed: 1, places: ["profile", "chat"], pos: { profile: { x: 0, y: -62, size: 42 }, chat: { size: 1.5 } } } },
  { cat: "mic", name: "مايك التنين الزمردي", media: { still: B2("royal_mic.webp"), anim: B2("m/royal_mic.webp") }, cfg: { speed: 1, places: ["seat"], pos: { seat: { x: 40, y: -30, size: 34, show: "speaking" } } } },
  { cat: "headphones", name: "سماعات التنين الزمردي", media: { still: B2("headphones.webp"), anim: B2("m/headphones.webp") }, cfg: { speed: 1, places: ["seat"], pos: { seat: { x: -40, y: -30, size: 34, show: "silent" } } } },
  { cat: "emblem", name: "شعار التنين الزمردي", media: { still: B2("emblem.webp"), anim: B2("m/emblem.webp") }, cfg: { places: ["vip", "composer"] } },
]
const row = (level, pre) => (s, i) => ({ id: pre + i, level, cat: s.cat, name: s.name, isDefault: s.isDefault !== undefined ? s.isDefault : true, sort: s.sort || 0, access: 'included', price: 0, days: 0, offer: {}, media: s.media, cfg: s.cfg })
// 🔥 VIP3 (العنقاء القرمزي) — نفس بذرة migration 1799100200 بالظبط
const B3 = (f) => "b:vip/royal/3/" + f
const FR3 = { w: 326, h: 440, o: [0.2333, 0.2685, 0.5278, 0.3909] }
const AURA3 = { w: 342, h: 440, o: [0.2361, 0.2657, 0.5222, 0.406] }
const BAR3 = { ar: [480, 265], pad: "17.5% 21% 0 21%" }
export const VIP3_SEED_RAW = [
  { cat: "frame", name: "إطار العنقاء الملكي", sort: 1, media: { still: B3("round_avatar.webp"), anim: B3("m/round_avatar.webp") }, cfg: { geo: FR3, tall: true, speed: 1, places: ["profile", "seat", "card"] } },
  // الهالة النارية فيها راس العنقاء جوه الفتحة: إطار بديل العضو يختاره (مش فوق الإطار الأساسي)
  { cat: "frame", name: "هالة العنقاء النارية (إطار بديل)", isDefault: false, sort: 2, media: { still: B3("aura_frame.webp"), anim: B3("m/aura_frame.webp") }, cfg: { geo: AURA3, tall: true, speed: 1, places: ["profile", "seat", "card"] } },
  { cat: "badge", name: "شارة العنقاء الملكية", media: { still: B3("badge.webp"), anim: B3("m/badge.webp") }, cfg: { speed: 1, places: ["profile", "chat", "card"] } },
  { cat: "bubble", name: "فقاعة العنقاء الملكية", media: { still: B3("message_bubble.webp") }, cfg: { bubble: { w: 640, h: 313, slice: [0.38, 0.12, 0.34, 0.2], text: { cy: 0.52, l: 0.2, r: 0.11 }, hEm: 4.6 }, places: ["chat"] } },
  { cat: "banner", name: "بانر اسم العنقاء", media: { still: B3("name_banner.webp"), anim: B3("m/name_banner.webp") }, cfg: { geo: { w: 480, h: 265, t: [0.21, 0.6, 0.58, 0.2] }, speed: 1, places: ["profile", "card"] } },
  { cat: "seat", name: "عرش العنقاء الناري (كرسي المايك)", media: { still: B3("mic_seat.webp"), anim: B3("m/mic_seat.webp") }, cfg: { places: ["seat"] } },
  // نفس الهالة كموجة مايك: مسودة، الإدارة تنشرها لو عايزاها بدل الإطار البديل
  { cat: "wave", name: "هالة العنقاء (موجة المايك)", status: "draft", media: { still: B3("mic_wave.webp"), anim: B3("m/mic_wave.webp") }, cfg: { size: 160, x: 0, y: 0, speed: 1, places: ["seat"] } },
  // الدخلة الأساسية: دخول العنقاء الأسطوري، والعربية دخلة تانية العضو يختار بينهم (مابيشتغلوش مع بعض)
  { cat: "entrance", name: "دخول العنقاء الأسطوري", isDefault: true, sort: 1, media: { video: B3("entry_throne.webm"), packed: B3("entry_throne.mp4"), still: B3("entry_throne.webp"), sound: B3("entry_throne.ogg"), sound2: B3("entry_throne.mp3"), bar: B3("entry_bar.webp") }, cfg: { aspect: [380, 640], ms: 3600, size: 80, fade: 10, volume: 60, speed: 1, bar: BAR3, places: ["room"] } },
  { cat: "entrance", name: "سيارة العنقاء النارية", isDefault: false, sort: 2, media: { video: B3("entry_fx.webm"), packed: B3("entry_fx.mp4"), still: B3("entrance.webp"), sound: B3("entry_fx.ogg"), sound2: B3("entry_fx.mp3"), bar: B3("entry_bar.webp") }, cfg: { aspect: [420, 540], ms: 3600, size: 100, volume: 60, speed: 1, bar: BAR3, places: ["room"] } },
  { cat: "upgrade", name: "صعود العنقاء", media: { video: B3("upgrade.webm"), packed: B3("upgrade.mp4"), still: B3("upgrade.webp"), sound: B3("upgrade.ogg"), sound2: B3("upgrade.mp3") }, cfg: { aspect: [432, 644], ms: 3600, size: 100, volume: 60, speed: 1, places: ["screen"] } },
  { cat: "crown", name: "تاج العنقاء الناري", media: { still: B3("crown.webp"), anim: B3("m/crown.webp") }, cfg: { speed: 1, places: ["profile", "chat"], pos: { profile: { x: 0, y: -62, size: 42 }, chat: { size: 1.5 } } } },
  { cat: "mic", name: "مايك العنقاء الملكي", media: { still: B3("royal_mic.webp"), anim: B3("m/royal_mic.webp") }, cfg: { speed: 1, places: ["seat"], pos: { seat: { x: 40, y: -30, size: 34, show: "speaking" } } } },
  { cat: "headphones", name: "سماعات العنقاء الملكية", media: { still: B3("headphones.webp"), anim: B3("m/headphones.webp") }, cfg: { speed: 1, places: ["seat"], pos: { seat: { x: -40, y: -30, size: 34, show: "silent" } } } },
  { cat: "emblem", name: "شعار العنقاء", media: { still: B3("emblem.webp"), anim: B3("m/emblem.webp") }, cfg: { places: ["vip", "composer"] } },
]
// المسودات (زي موجة الهالة) مابتظهرش للأعضاء لحد ما الإدارة تنشرها
export const VIP_SEED = [...VIP_SEED_RAW.map(row(1, 'seed')), ...VIP2_SEED_RAW.map(row(2, 'seed2_')), ...VIP3_SEED_RAW.map(row(3, 'seed3_')).filter((r, i) => !VIP3_SEED_RAW[i].status)]
