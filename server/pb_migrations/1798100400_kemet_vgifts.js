/// <reference path="../pb_data/types.d.ts" />
// 🦁 هدايا الفيديو الشفافة (Chroma Key): الأدمن بيرفع MP4 بخلفية خضرا من اللوحة
// الشفافية بتتعمل على جهاز العضو وقت العرض (WebGL)، والإعدادات (لون الخلفية/الحساسية/الحجم/المكان) في cfg
// السعر هنا هو اللي السيرفر بيخصمه (voice.pb.js)، والهدية مابتتبعتش غير وهي «منشورة»
// مفيش أي تعديل على المحفظة أو العملات أو الهدايا الموجودة
migrate((app) => {
  app.save(new Collection({
    type: "base", name: "vgifts",
    // المسودات للأدمن بس (من الـ routes). المخفية بتفضل ظاهرة في حائط الهدايا بس مابتتبعتش
    listRule: "status != 'draft'",
    viewRule: "status != 'draft'",
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "gid", type: "text", required: true, min: 4, max: 24, pattern: "^v_[a-z0-9]+$" },
      { name: "name", type: "text", required: true, max: 40 },
      { name: "price", type: "number", onlyInt: true, min: 0, max: 1000000 },
      { name: "cat", type: "text", max: 20 },
      { name: "status", type: "select", maxSelect: 1, values: ["draft", "published", "hidden"] },
      { name: "video", type: "file", maxSelect: 1, maxSize: 30 * 1024 * 1024, mimeTypes: ["video/mp4", "video/webm", "video/quicktime"] },
      { name: "poster", type: "file", maxSelect: 1, maxSize: 2 * 1024 * 1024, mimeTypes: ["image/webp", "image/png", "image/jpeg"] },
      { name: "cfg", type: "json", maxSize: 4000 },
      { name: "sort", type: "number", onlyInt: true },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_vgifts_gid ON vgifts (gid)"],
  }))
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("vgifts")) } catch (_) {}
})
