/// <reference path="../pb_data/types.d.ts" />
// 🗿 KEMET EMOJI STUDIO: إعدادات كل إيموشن (حالة، تصنيفات، حركة) + ملفات الإيموشنات الجديدة أو البديلة
// الإيموشنات المدمجة (١٠٠–٧٤٥) ملفاتها في public/stickers، والسجل هنا للتعديلات بس
migrate((app) => {
  app.save(new Collection({
    type: "base", name: "emojis",
    // الأعضاء بيشوفوا المنشور + المدمج المخفي (علشان يختفي من اللوحة)، والمسودات للأدمن بس
    listRule: "@request.auth.id != '' && (status = 'published' || (status = 'hidden' && sid < 1000))",
    viewRule: "@request.auth.id != '' && (status = 'published' || (status = 'hidden' && sid < 1000))",
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "sid", type: "number", onlyInt: true, required: true, min: 1, max: 99999 },
      { name: "status", type: "select", maxSelect: 1, values: ["draft", "published", "hidden"] },
      { name: "cats", type: "json", maxSize: 2000 },
      { name: "anim", type: "json", maxSize: 4000 },
      { name: "name", type: "text", max: 60 },
      { name: "file", type: "file", maxSelect: 1, maxSize: 1024 * 1024, mimeTypes: ["image/webp", "image/png", "image/gif"] },
      { name: "src", type: "text", max: 40 },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_emojis_sid ON emojis (sid)"],
  }))
  for (const name of ["messages", "dms"]) {
    const c = app.findCollectionByNameOrId(name)
    c.fields.getByName("sticker").max = 99999
    app.save(c)
  }
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("emojis")) } catch (_) {}
})
