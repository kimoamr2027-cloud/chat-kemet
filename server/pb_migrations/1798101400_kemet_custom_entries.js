/// <reference path="../pb_data/types.d.ts" />
// 🎬 الدخلات الخاصة: الأدمن بيرفع فيديو (بخلفية خضرا) لعضو برقمه، فيبقى دخلته هو بس
// الشفافية بتتعمل على جهاز اللي في الغرفة وقت العرض (نفس محرك هدايا الفيديو)، والإعدادات في cfg
// العضو بيملكها في perks.entries بالاسم «ce-<id>» — مفيش أي تعديل على المحفظة أو العملات
migrate((app) => {
  app.save(new Collection({
    type: "base", name: "centries",
    // أي حد في الغرفة محتاج يشغّلها بالـ id، بس القايمة كلها للأدمن (من الـ routes)
    listRule: null, viewRule: "",
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "uid", type: "text", required: true, max: 64 },
      { name: "uname", type: "text", max: 60 },
      { name: "name", type: "text", max: 40 },
      { name: "video", type: "file", maxSelect: 1, maxSize: 40 * 1024 * 1024, mimeTypes: ["video/mp4", "video/webm", "video/quicktime"] },
      { name: "poster", type: "file", maxSelect: 1, maxSize: 2 * 1024 * 1024, mimeTypes: ["image/webp", "image/png", "image/jpeg"] },
      // 🎵 أغنية اختيارية بتشتغل مع الدخلة (بدل صوت الفيديو أو معاه)
      { name: "song", type: "file", maxSelect: 1, maxSize: 10 * 1024 * 1024, mimeTypes: ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/ogg", "audio/wav", "audio/x-wav", "audio/webm"] },
      { name: "cfg", type: "json", maxSize: 4000 },
      { name: "by", type: "text", max: 64 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE INDEX idx_centries_uid ON centries (uid)"],
  }))
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("centries")) } catch (_) {}
})
