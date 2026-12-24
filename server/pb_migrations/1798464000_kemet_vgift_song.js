/// <reference path="../pb_data/types.d.ts" />
// 🎵 صوت للهدية (زي الدخلات الخاصة): ملف صوت اختياري بيشتغل مع الهدية في الغرفة
// خانة جديدة فاضية بس: مفيش تعديل على الأسعار ولا الهدايا الموجودة ولا المحفظة
const TYPES = ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/x-aac", "audio/ogg", "application/ogg", "audio/opus", "audio/wav", "audio/x-wav", "audio/vnd.wave", "audio/webm", "video/mp4", "video/webm"]
migrate((app) => {
  const c = app.findCollectionByNameOrId("vgifts")
  if (!c.fields.getByName("song")) c.fields.add(new FileField({ name: "song", maxSelect: 1, maxSize: 4 * 1024 * 1024, mimeTypes: TYPES }))
  app.save(c)
}, (app) => {
  const c = app.findCollectionByNameOrId("vgifts")
  if (c.fields.getByName("song")) c.fields.removeByName("song")
  app.save(c)
})
