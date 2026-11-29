/// <reference path="../pb_data/types.d.ts" />
// 🎵 أغاني الغرفة الصوتية: صاحب الغرفة/المشرف يحمّل أغاني ويشغّلها للكل
// songs: الملفات نفسها، و voice.music: اللي شغال دلوقتي ({ song, title, file, dur, at, pos, playing })
migrate((app) => {
  const AUTH = "@request.auth.id != ''"
  app.save(new Collection({
    type: "base", name: "songs",
    listRule: AUTH, viewRule: AUTH, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "room", type: "text", required: true, max: 40 },
      { name: "title", type: "text", max: 80 },
      { name: "file", type: "file", maxSelect: 1, maxSize: 12 * 1024 * 1024, mimeTypes: ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/aac", "audio/ogg", "audio/wav", "audio/x-wav", "audio/webm", "video/mp4"] },
      { name: "dur", type: "number" },
      { name: "by", type: "text", max: 64 },
      { name: "byName", type: "text", max: 30 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    ],
    indexes: ["CREATE INDEX idx_songs_room ON songs (room)"],
  }))
  const v = app.findCollectionByNameOrId("voice")
  v.fields.add(new JSONField({ name: "music", maxSize: 2000 }))
  app.save(v)
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("songs")) } catch (_) {}
  const v = app.findCollectionByNameOrId("voice")
  v.fields.removeByName("music")
  app.save(v)
})
