/// <reference path="../pb_data/types.d.ts" />
// 🐉 VIP2 «التنين الزمردي» في مركز إدارة VIP (نفس الجداول بتاعة VIP1، من غير جداول جديدة)
// - بيسجّل قطع VIP2 الجديدة بملفاتها اللي في الموقع (public/vip/royal/2) كمنشورة ومع العضوية
// - من ساعة ما المستوى يبقى ليه قطع في القاعدة، أي تصنيف مالوش قطعة (بطاقة العضوية، الغلاف، إطار المعلومات القديمة) بيبان من غير زخرفة
// - مفيش أي تعديل على سعر باقة VIP2 أو اشتراكات الأعضاء أو المحافظ أو الأرباح
// - لو فيه قطع VIP2 في القاعدة أصلاً (الأدمن ضافها من اللوحة) مابنضيفش حاجة
migrate((app) => {
  try { if (app.findRecordsByFilter("vip_items", "level = 2", "", 1, 0).length) return } catch (_) { return }
  const B = (f) => "b:vip/royal/2/" + f
  const FR = { w: 329, h: 420, o: [0.2028, 0.281, 0.6056, 0.4749] }
  const BAR = { ar: [480, 206], pad: "10% 21% 0 21%" }
  const seeds = [
    { cat: "frame", name: "إطار التنين الزمردي", media: { still: B("round_avatar.webp"), anim: B("m/round_avatar.webp") }, cfg: { geo: FR, tall: true, speed: 1, places: ["profile", "seat", "card"] } },
    // مفيش فيديو شارة في المجموعة: الشارة مؤقتاً من رسمة التاج (فيها «VIP 2») لحد ما الإدارة ترفع شارة من اللوحة
    { cat: "badge", name: "شارة التاج الزمردي", media: { still: B("badge.webp"), anim: B("m/badge.webp") }, cfg: { speed: 1, places: ["profile", "chat", "card"] } },
    { cat: "bubble", name: "فقاعة التنين الزمردي", media: { still: B("message_bubble.webp") }, cfg: { bubble: { w: 640, h: 320, slice: [0.42, 0.4, 0.18, 0.28], text: { cy: 0.6, l: 0.29, r: 0.13 }, hEm: 4.6 }, places: ["chat"] } },
    { cat: "banner", name: "بانر الاسم الزمردي", media: { still: B("name_banner.webp"), anim: B("m/name_banner.webp") }, cfg: { geo: { w: 480, h: 206, t: [0.21, 0.52, 0.58, 0.26] }, speed: 1, places: ["profile", "card"] } },
    { cat: "seat", name: "عرش التنين (كرسي المايك)", media: { still: B("mic_seat.webp"), anim: B("m/mic_seat.webp") }, cfg: { places: ["seat"] } },
    { cat: "wave", name: "هالة التنين الزمردي", media: { still: B("mic_wave.webp"), anim: B("m/mic_wave.webp") }, cfg: { size: 160, x: 0, y: 0, speed: 1, places: ["seat"] } },
    // الدخلة الأساسية: العرش الملكي بالتنين، والعربية دخلة تانية العضو يختار بينهم (مابيشتغلوش مع بعض)
    { cat: "entrance", name: "دخلة عرش التنين الزمردي", isDefault: true, sort: 1, media: { video: B("entry_throne.webm"), packed: B("entry_throne.mp4"), still: B("entry_throne.webp"), sound: B("entry_throne.ogg"), sound2: B("entry_throne.mp3"), bar: B("entry_bar.webp") }, cfg: { aspect: [372, 600], ms: 3600, size: 80, fade: 10, volume: 60, speed: 1, bar: BAR, places: ["room"] } },
    { cat: "entrance", name: "دخلة العربية الزمردية", isDefault: false, sort: 2, media: { video: B("entry_fx.webm"), packed: B("entry_fx.mp4"), still: B("entrance.webp"), sound: B("entry_fx.ogg"), sound2: B("entry_fx.mp3"), bar: B("entry_bar.webp") }, cfg: { aspect: [424, 540], ms: 3600, size: 100, volume: 60, speed: 1, bar: BAR, places: ["room"] } },
    { cat: "upgrade", name: "صعود التنين الزمردي", media: { video: B("upgrade.webm"), packed: B("upgrade.mp4"), still: B("upgrade.webp"), sound: B("upgrade.ogg"), sound2: B("upgrade.mp3") }, cfg: { aspect: [432, 664], ms: 3600, size: 100, volume: 60, speed: 1, places: ["screen"] } },
    { cat: "crown", name: "التاج الزمردي", media: { still: B("crown.webp"), anim: B("m/crown.webp") }, cfg: { speed: 1, places: ["profile", "chat"], pos: { profile: { x: 0, y: -62, size: 42 }, chat: { size: 1.5 } } } },
    { cat: "mic", name: "مايك التنين الزمردي", media: { still: B("royal_mic.webp"), anim: B("m/royal_mic.webp") }, cfg: { speed: 1, places: ["seat"], pos: { seat: { x: 40, y: -30, size: 34, show: "speaking" } } } },
    { cat: "headphones", name: "سماعات التنين الزمردي", media: { still: B("headphones.webp"), anim: B("m/headphones.webp") }, cfg: { speed: 1, places: ["seat"], pos: { seat: { x: -40, y: -30, size: 34, show: "silent" } } } },
    { cat: "emblem", name: "شعار التنين الزمردي", media: { still: B("emblem.webp"), anim: B("m/emblem.webp") }, cfg: { places: ["vip", "composer"] } },
  ]
  const col = app.findCollectionByNameOrId("vip_items")
  for (const s of seeds) {
    const r = new Record(col)
    r.set("level", 2); r.set("cat", s.cat); r.set("name", s.name); r.set("status", "published")
    r.set("isDefault", s.isDefault !== undefined ? s.isDefault : true); r.set("sort", s.sort || 0)
    r.set("access", "included"); r.set("price", 0); r.set("days", 0); r.set("offer", {})
    r.set("media", s.media); r.set("cfg", s.cfg); r.set("rev", 1); r.set("note", "seed-vip2")
    app.save(r)
  }
}, (app) => {
  // الرجوع: بيشيل بس القطع اللي المايجريشن ده ضافها ومحدش عدّلها (rev = 1) ومحدش اشتراها
  let list = []
  try { list = app.findRecordsByFilter("vip_items", "level = 2 && note = 'seed-vip2' && rev = 1", "", 100, 0) } catch (_) { return }
  for (const r of list) {
    let owned = []
    try { owned = app.findRecordsByFilter("vip_item_owned", "item = {:i}", "", 1, 0, { i: r.id }) } catch (_) {}
    if (!owned.length) app.delete(r)
  }
})
