/// <reference path="../pb_data/types.d.ts" />
// 🎵 أغاني الموبايل (m4a/3gp/amr/flac) بتتعرف ساعات كـ video/mp4 أو 3gpp — نسمح بيها في خانة الأغنية بس
const OLD = ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/ogg", "audio/wav", "audio/x-wav", "audio/webm"]
const NEW = OLD.concat(["video/mp4", "video/3gpp", "audio/3gpp", "audio/amr", "audio/flac", "audio/x-flac", "audio/opus", "video/webm", "application/ogg", "audio/x-aac", "audio/vnd.wave"])
migrate((app) => {
  const c = app.findCollectionByNameOrId("centries")
  const f = c.fields.getByName("song")
  f.mimeTypes = NEW
  f.maxSize = 15 * 1024 * 1024
  app.save(c)
}, (app) => {
  const c = app.findCollectionByNameOrId("centries")
  const f = c.fields.getByName("song")
  f.mimeTypes = OLD
  f.maxSize = 10 * 1024 * 1024
  app.save(c)
})
