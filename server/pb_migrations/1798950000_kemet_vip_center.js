/// <reference path="../pb_data/types.d.ts" />
// 👑 مركز إدارة VIP: كل قطع VIP (١–١٠) بقت في قاعدة البيانات — صورها وفيديوهاتها وأصواتها ومقاساتها وأسعارها
// - vip_items: القطعة نفسها (المستوى، التصنيف، الحالة، الافتراضية، السعر بالكوينز، المدة، العرض، الملفات، الإعدادات)
// - vip_media: الملفات المرفوعة (مابتتمسحش لما القطعة تتغير، علشان استرجاع الإصدارات القديمة)
// - vip_item_versions: نسخة من القطعة قبل كل تعديل
// - vip_item_owned: القطع اللي العضو اشتراها (مدتها)
// - vip_prefs: القطعة اللي العضو مختارها في كل تصنيف (زي الدخلة: العربية ولا العرش)
// مفيش أي تعديل على أسعار باقات VIP أو المحفظة أو الأرباح أو الشحن والسحب أو اشتراكات الأعضاء
// وقطع VIP1 الحالية (النسر الياقوتي) بتتسجل هنا بملفاتها اللي في الموقع، والمستويات التانية مالهاش قطع لسه (بتفضل بأشكالها زي ما هي)
const CATS = ["frame", "badge", "bubble", "banner", "seat", "wave", "entrance", "upgrade", "crown", "mic", "headphones", "emblem", "card", "cover", "info_frame"]

migrate((app) => {
  app.save(new Collection({
    type: "base", name: "vip_media",
    // الملفات نفسها عامة (لينك الصورة)، بس القايمة للوحة بس
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "file", type: "file", maxSelect: 1, maxSize: 40 * 1024 * 1024, mimeTypes: ["image/webp", "image/png", "image/apng", "image/gif", "image/jpeg", "video/webm", "video/mp4", "video/quicktime", "audio/ogg", "audio/mpeg", "audio/mp4", "audio/wav", "audio/x-wav", "audio/webm"] },
      { name: "kind", type: "text", max: 20 },
      { name: "item", type: "text", max: 20 },
      { name: "by", type: "text", max: 40 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    ],
  }))
  app.save(new Collection({
    type: "base", name: "vip_items",
    // الأعضاء بيشوفوا المنشور بس (علشان يتعرض)، والتعديل من اللوحة بس (routes)
    listRule: "status = 'published'", viewRule: "status = 'published'",
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "level", type: "number", required: true, onlyInt: true, min: 1, max: 10 },
      { name: "cat", type: "select", required: true, maxSelect: 1, values: CATS },
      { name: "name", type: "text", max: 60 },
      { name: "status", type: "select", required: true, maxSelect: 1, values: ["draft", "published", "archived"] },
      { name: "isDefault", type: "bool" },
      { name: "sort", type: "number", onlyInt: true },
      // included = مع العضوية، free = مجاني لأي عضو، paid = بيتشترى بالكوينز
      { name: "access", type: "select", required: true, maxSelect: 1, values: ["included", "free", "paid"] },
      // السعر بالوحدة الداخلية (٥٠ = ١ جنيه) — العرض للعضو ×٣٠ زي باقي الكوينز
      { name: "price", type: "number", onlyInt: true, min: 0 },
      // مدة الصلاحية بالأيام بعد الشراء (٠ = على طول)
      { name: "days", type: "number", onlyInt: true, min: 0 },
      // الخصم: { pct, from, to, label }
      { name: "offer", type: "json", maxSize: 2000 },
      // الملفات: { still, anim, video, packed, green, sound, sound2, bar, thumb } — كل واحد «b:مسار في الموقع» أو «m:رقم/اسم الملف»
      { name: "media", type: "json", maxSize: 6000 },
      // المقاسات والمواضع وأماكن الظهور والسرعة والصوت
      { name: "cfg", type: "json", maxSize: 12000 },
      { name: "rev", type: "number", onlyInt: true },
      { name: "note", type: "text", max: 300 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE INDEX idx_vip_items_lc ON vip_items (level, cat, status)"],
  }))
  app.save(new Collection({
    type: "base", name: "vip_item_versions",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "item", type: "text", required: true, max: 20 },
      { name: "rev", type: "number", onlyInt: true },
      { name: "snap", type: "json", maxSize: 24000 },
      { name: "by", type: "text", max: 40 },
      { name: "why", type: "text", max: 60 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    ],
    indexes: ["CREATE INDEX idx_vip_item_versions_item ON vip_item_versions (item, rev)"],
  }))
  app.save(new Collection({
    type: "base", name: "vip_item_owned",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "uid", type: "text", required: true, max: 40 },
      { name: "item", type: "text", required: true, max: 20 },
      // لحد إمتى (ms) — ٠ = على طول
      { name: "until", type: "number", onlyInt: true },
      { name: "src", type: "text", max: 20 },
      { name: "paid", type: "number", onlyInt: true },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_vip_item_owned_ui ON vip_item_owned (uid, item)"],
  }))
  app.save(new Collection({
    type: "base", name: "vip_prefs",
    // اختيارات العضو بتبان لكل اللي في الغرفة (علشان يشوفوا دخلته)، والتعديل من الـ route بس
    listRule: "", viewRule: "", createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "uid", type: "text", required: true, max: 40 },
      // { تصنيف: { id, until } }
      { name: "sel", type: "json", maxSize: 4000 },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_vip_prefs_uid ON vip_prefs (uid)"],
  }))

  // 🦅 قطع VIP1 الحالية (النسر الياقوتي) بملفاتها اللي في الموقع
  const B = (f) => "b:vip/royal/1/" + f
  const FR = { w: 339, h: 480, o: [0.1944, 0.3275, 0.5694, 0.402] }
  const seeds = [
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
  const col = app.findCollectionByNameOrId("vip_items")
  for (const s of seeds) {
    const r = new Record(col)
    r.set("level", 1); r.set("cat", s.cat); r.set("name", s.name); r.set("status", "published")
    r.set("isDefault", s.isDefault !== undefined ? s.isDefault : true); r.set("sort", s.sort || 0)
    r.set("access", "included"); r.set("price", 0); r.set("days", 0); r.set("offer", {})
    r.set("media", s.media); r.set("cfg", s.cfg); r.set("rev", 1); r.set("note", "seed")
    app.save(r)
  }
}, (app) => {
  for (const n of ["vip_prefs", "vip_item_owned", "vip_item_versions", "vip_items", "vip_media"]) {
    try { app.delete(app.findCollectionByNameOrId(n)) } catch (_) {}
  }
})
