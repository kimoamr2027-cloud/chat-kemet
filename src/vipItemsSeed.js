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
export const VIP_SEED = VIP_SEED_RAW.map((s, i) => ({ id: 'seed' + i, level: 1, cat: s.cat, name: s.name, isDefault: s.isDefault !== undefined ? s.isDefault : true, sort: s.sort || 0, access: 'included', price: 0, days: 0, offer: {}, media: s.media, cfg: s.cfg }))
