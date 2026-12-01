/// <reference path="../pb_data/types.d.ts" />
// ⛔ قايمة الممنوعين من الروم + 🎵 أغنية البروفايل
migrate((app) => {
  const v = app.findCollectionByNameOrId("voice")
  v.fields.add(new JSONField({ name: "banned", maxSize: 20000 }))
  app.save(v)
  const AUTH = "@request.auth.id != ''"
  app.save(new Collection({
    type: "base", name: "psongs",
    listRule: AUTH, viewRule: AUTH, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      // الـ id هو id العضو نفسه (أي طول)
      { name: "id", type: "text", primaryKey: true, system: true, required: true, min: 1, max: 64, pattern: "^[A-Za-z0-9_-]+$", autogeneratePattern: "[a-z0-9]{15}" },
      { name: "title", type: "text", max: 80 },
      { name: "file", type: "file", maxSelect: 1, maxSize: 4 * 1024 * 1024, mimeTypes: ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/aac", "audio/ogg", "audio/wav", "audio/x-wav", "audio/webm", "video/mp4"] },
      { name: "start", type: "number", onlyInt: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  }))
}, (app) => {
  const v = app.findCollectionByNameOrId("voice")
  v.fields.removeByName("banned")
  app.save(v)
  try { app.delete(app.findCollectionByNameOrId("psongs")) } catch (_) {}
})
