/// <reference path="../pb_data/types.d.ts" />
// 🔥 VIP3 «العنقاء القرمزي» في مركز إدارة VIP (نفس الجداول، من غير جداول جديدة)
// - بيسجّل قطع VIP3 الجديدة بملفاتها اللي في الموقع (public/vip/royal/3) كمنشورة ومع العضوية
// - الهالة النارية: إطار بديل (مش افتراضي) + نسخة موجة مايك كمسودة، علشان ماتتركبش فوق الإطار الأساسي
// - مفيش أي تعديل على سعر باقة VIP3 أو اشتراكات الأعضاء أو المحافظ أو الأرباح
// - لو فيه قطع VIP3 في القاعدة أصلاً (الأدمن ضافها من اللوحة) مابنضيفش حاجة
migrate((app) => {
  try { if (app.findRecordsByFilter("vip_items", "level = 3", "", 1, 0).length) return } catch (_) { return }
  const B = (f) => "b:vip/royal/3/" + f
  const FR = { w: 326, h: 440, o: [0.2333, 0.2685, 0.5278, 0.3909] }
  const AURA = { w: 342, h: 440, o: [0.2361, 0.2657, 0.5222, 0.406] }
  const BAR = { ar: [480, 265], pad: "17.5% 21% 0 21%" }
  const seeds = [
    { cat: "frame", name: "إطار العنقاء الملكي", sort: 1, media: { still: B("round_avatar.webp"), anim: B("m/round_avatar.webp") }, cfg: { geo: FR, tall: true, speed: 1, places: ["profile", "seat", "card"] } },
    // الهالة النارية فيها راس العنقاء جوه الفتحة: إطار بديل العضو يختاره (مش فوق الإطار الأساسي)
    { cat: "frame", name: "هالة العنقاء النارية (إطار بديل)", isDefault: false, sort: 2, media: { still: B("aura_frame.webp"), anim: B("m/aura_frame.webp") }, cfg: { geo: AURA, tall: true, speed: 1, places: ["profile", "seat", "card"] } },
    { cat: "badge", name: "شارة العنقاء الملكية", media: { still: B("badge.webp"), anim: B("m/badge.webp") }, cfg: { speed: 1, places: ["profile", "chat", "card"] } },
    { cat: "bubble", name: "فقاعة العنقاء الملكية", media: { still: B("message_bubble.webp") }, cfg: { bubble: { w: 640, h: 313, slice: [0.38, 0.12, 0.34, 0.2], text: { cy: 0.52, l: 0.2, r: 0.11 }, hEm: 4.6 }, places: ["chat"] } },
    { cat: "banner", name: "بانر اسم العنقاء", media: { still: B("name_banner.webp"), anim: B("m/name_banner.webp") }, cfg: { geo: { w: 480, h: 265, t: [0.21, 0.6, 0.58, 0.2] }, speed: 1, places: ["profile", "card"] } },
    { cat: "seat", name: "عرش العنقاء الناري (كرسي المايك)", media: { still: B("mic_seat.webp"), anim: B("m/mic_seat.webp") }, cfg: { places: ["seat"] } },
    // نفس الهالة كموجة مايك: مسودة، الإدارة تنشرها لو عايزاها بدل الإطار البديل
    { cat: "wave", name: "هالة العنقاء (موجة المايك)", status: "draft", media: { still: B("mic_wave.webp"), anim: B("m/mic_wave.webp") }, cfg: { size: 160, x: 0, y: 0, speed: 1, places: ["seat"] } },
    // الدخلة الأساسية: دخول العنقاء الأسطوري، والعربية دخلة تانية العضو يختار بينهم (مابيشتغلوش مع بعض)
    { cat: "entrance", name: "دخول العنقاء الأسطوري", isDefault: true, sort: 1, media: { video: B("entry_throne.webm"), packed: B("entry_throne.mp4"), still: B("entry_throne.webp"), sound: B("entry_throne.ogg"), sound2: B("entry_throne.mp3"), bar: B("entry_bar.webp") }, cfg: { aspect: [380, 640], ms: 3600, size: 80, fade: 10, volume: 60, speed: 1, bar: BAR, places: ["room"] } },
    { cat: "entrance", name: "سيارة العنقاء النارية", isDefault: false, sort: 2, media: { video: B("entry_fx.webm"), packed: B("entry_fx.mp4"), still: B("entrance.webp"), sound: B("entry_fx.ogg"), sound2: B("entry_fx.mp3"), bar: B("entry_bar.webp") }, cfg: { aspect: [420, 540], ms: 3600, size: 100, volume: 60, speed: 1, bar: BAR, places: ["room"] } },
    { cat: "upgrade", name: "صعود العنقاء", media: { video: B("upgrade.webm"), packed: B("upgrade.mp4"), still: B("upgrade.webp"), sound: B("upgrade.ogg"), sound2: B("upgrade.mp3") }, cfg: { aspect: [432, 644], ms: 3600, size: 100, volume: 60, speed: 1, places: ["screen"] } },
    { cat: "crown", name: "تاج العنقاء الناري", media: { still: B("crown.webp"), anim: B("m/crown.webp") }, cfg: { speed: 1, places: ["profile", "chat"], pos: { profile: { x: 0, y: -62, size: 42 }, chat: { size: 1.5 } } } },
    { cat: "mic", name: "مايك العنقاء الملكي", media: { still: B("royal_mic.webp"), anim: B("m/royal_mic.webp") }, cfg: { speed: 1, places: ["seat"], pos: { seat: { x: 40, y: -30, size: 34, show: "speaking" } } } },
    { cat: "headphones", name: "سماعات العنقاء الملكية", media: { still: B("headphones.webp"), anim: B("m/headphones.webp") }, cfg: { speed: 1, places: ["seat"], pos: { seat: { x: -40, y: -30, size: 34, show: "silent" } } } },
    { cat: "emblem", name: "شعار العنقاء", media: { still: B("emblem.webp"), anim: B("m/emblem.webp") }, cfg: { places: ["vip", "composer"] } },
  ]
  const col = app.findCollectionByNameOrId("vip_items")
  for (const s of seeds) {
    const r = new Record(col)
    r.set("level", 3); r.set("cat", s.cat); r.set("name", s.name); r.set("status", s.status || "published")
    r.set("isDefault", s.isDefault !== undefined ? s.isDefault : true); r.set("sort", s.sort || 0)
    r.set("access", "included"); r.set("price", 0); r.set("days", 0); r.set("offer", {})
    r.set("media", s.media); r.set("cfg", s.cfg); r.set("rev", 1); r.set("note", "seed-vip3")
    app.save(r)
  }
}, (app) => {
  // الرجوع: بيشيل بس القطع اللي المايجريشن ده ضافها ومحدش عدّلها (rev = 1) ومحدش اشتراها
  let list = []
  try { list = app.findRecordsByFilter("vip_items", "level = 3 && note = 'seed-vip3' && rev = 1", "", 100, 0) } catch (_) { return }
  for (const r of list) {
    let owned = []
    try { owned = app.findRecordsByFilter("vip_item_owned", "item = {:i}", "", 1, 0, { i: r.id }) } catch (_) {}
    if (!owned.length) app.delete(r)
  }
})
