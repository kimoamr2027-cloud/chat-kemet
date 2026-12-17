/// <reference path="../pb_data/types.d.ts" />
// 📸 الحالات: صورة أو كلام على خلفية، بتختفي بعد ٢٤ ساعة (والسيرفر بيمسحها كل ساعة)
migrate((app) => {
  app.save(new Collection({
    type: "base", name: "stories",
    // الإضافة بتعدّي على hook بيتأكد من كل حاجة، والقراية والتعديل من الـ API بتاعنا بس
    listRule: null, viewRule: null, createRule: "@request.auth.id != ''", updateRule: null, deleteRule: null,
    fields: [
      { name: "uid", type: "text", max: 64 },
      { name: "name", type: "text", max: 30 },
      { name: "text", type: "text", max: 250 },
      { name: "bg", type: "text", max: 12 },
      { name: "image", type: "file", maxSelect: 1, maxSize: 3 * 1024 * 1024, mimeTypes: ["image/jpeg", "image/png", "image/webp"], thumbs: ["120x120"] },
      { name: "w", type: "number", onlyInt: true },
      { name: "h", type: "number", onlyInt: true },
      { name: "views", type: "number", onlyInt: true },
      { name: "likes", type: "number", onlyInt: true },
      { name: "hidden", type: "bool" },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_stories_created ON stories (created)", "CREATE INDEX idx_stories_uid ON stories (uid, created)"],
  }))
  app.save(new Collection({
    type: "base", name: "storyviews",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "id", type: "text", primaryKey: true, system: true, required: true, min: 1, max: 80, pattern: "^[A-Za-z0-9_-]+$", autogeneratePattern: "[a-z0-9]{15}" },
      { name: "story", type: "text", max: 40 },
      { name: "uid", type: "text", max: 64 },
      { name: "name", type: "text", max: 30 },
      { name: "liked", type: "bool" },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_storyviews_story ON storyviews (story, created)", "CREATE INDEX idx_storyviews_uid ON storyviews (uid)"],
  }))
}, (app) => {
  for (const c of ["storyviews", "stories"]) { try { app.delete(app.findCollectionByNameOrId(c)) } catch (_) {} }
})
