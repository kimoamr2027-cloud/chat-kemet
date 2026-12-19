/// <reference path="../pb_data/types.d.ts" />
// 👑 قطع VIP من لوحة الأدمن: إطار / موجة مايك / فقاعة رسالة / شارة لكل مستوى (١–٦)
// الأدمن بيرفع فيديو بخلفية خضرا أو صورة، واللوحة بتحوّله لصورة متحركة خفيفة (sprite) قبل الرفع
// المنشورة بتحل مكان القطعة الأصلية لنفس المستوى، ولو اتخفت بترجع الأصلية تاني
// مفيش أي تعديل على أسعار VIP أو المحفظة أو اشتراكات الأعضاء
migrate((app) => {
  app.save(new Collection({
    type: "base", name: "vip_art",
    listRule: "status = 'published'",
    viewRule: "status = 'published'",
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "level", type: "number", required: true, onlyInt: true, min: 1, max: 6 },
      { name: "piece", type: "select", required: true, maxSelect: 1, values: ["frame", "wave", "bubble", "badge"] },
      { name: "name", type: "text", max: 40 },
      { name: "status", type: "select", maxSelect: 1, values: ["draft", "published", "hidden"] },
      { name: "art", type: "file", maxSelect: 1, maxSize: 8 * 1024 * 1024, mimeTypes: ["image/webp", "image/png", "image/gif"] },
      { name: "poster", type: "file", maxSelect: 1, maxSize: 1024 * 1024, mimeTypes: ["image/webp", "image/png", "image/jpeg"] },
      { name: "cfg", type: "json", maxSize: 4000 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE INDEX idx_vip_art_lp ON vip_art (level, piece, status)"],
  }))
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("vip_art")) } catch (_) {}
})
