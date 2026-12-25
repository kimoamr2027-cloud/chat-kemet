/// <reference path="../pb_data/types.d.ts" />
// 🗿 KEMET EMOJI STUDIO PRO: خانات جديدة في جدول الإيموشنات (من غير ما نلمس أي إيموشن موجود)
// - kind: static / anim (متحرك) / sound (بصوت) / video (فيديو ستيكر) — كل الموجود بيفضل static
// - media (ملف الحركة أو الفيديو) + audio (الصوت) + dur (المدة بالثواني)
// - nameEn + short (اختصار) + kw (كلمات بحث) + pk (الباقة) + ord (الترتيب جوه الباقة)
// - حالة «trash» (سلة المحذوفات) — الحذف النهائي للإيموشنات الجديدة بس
// - emoji_stats: عدد مرات الاستخدام في اليوم لكل إيموشن (رقم بس، من غير مين استخدمه)
// - config/emojipro: الباقات (الاسم والترتيب والأيقونة) + مهلة الإيموشن الصوتي
migrate((app) => {
  const c = app.findCollectionByNameOrId("emojis")
  c.fields.add(new SelectField({ name: "kind", maxSelect: 1, values: ["static", "anim", "sound", "video"] }))
  c.fields.add(new FileField({ name: "media", maxSelect: 1, maxSize: 3 * 1024 * 1024, mimeTypes: ["image/webp", "image/gif", "image/png", "video/webm", "video/mp4"] }))
  c.fields.add(new FileField({ name: "audio", maxSelect: 1, maxSize: 1024 * 1024, mimeTypes: ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/wave", "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/aac", "audio/ogg", "audio/webm"] }))
  c.fields.add(new NumberField({ name: "dur", min: 0, max: 10 }))
  c.fields.add(new TextField({ name: "nameEn", max: 60 }))
  c.fields.add(new TextField({ name: "short", max: 40 }))
  c.fields.add(new JSONField({ name: "kw", maxSize: 2000 }))
  c.fields.add(new TextField({ name: "pk", max: 24 }))
  c.fields.add(new NumberField({ name: "ord", onlyInt: true }))
  const st = c.fields.getByName("status")
  st.values = ["draft", "published", "hidden", "trash"]
  // المدمج المخفي/المحذوف لازم يوصل للأعضاء علشان يختفي من اللوحة (ملفه موجود في الموقع أصلاً)
  c.listRule = "@request.auth.id != '' && (status = 'published' || sid < 1000)"
  c.viewRule = c.listRule
  app.save(c)

  app.save(new Collection({
    type: "base", name: "emoji_stats",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "sid", type: "number", onlyInt: true, required: true, min: 0, max: 99999 },
      { name: "day", type: "text", required: true, max: 10 },
      { name: "n", type: "number", onlyInt: true, min: 0 },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_emoji_stats_sd ON emoji_stats (sid, day)", "CREATE INDEX idx_emoji_stats_day ON emoji_stats (day)"],
  }))

  try { app.findRecordById("config", "emojipro") } catch (_) {
    const r = new Record(app.findCollectionByNameOrId("config"))
    r.set("id", "emojipro"); r.set("data", { packs: [], soundCd: 5 })
    app.save(r)
  }
}, (app) => {
  const c = app.findCollectionByNameOrId("emojis")
  // لو فيه إيموشنات صوتية/فيديو أو في السلة، مانرجعش (علشان مانمسحش شغل الأدمن)
  const rows = arrayOf(new DynamicModel({ n: 0 }))
  app.db().newQuery("SELECT COUNT(*) AS n FROM emojis WHERE (kind != '' AND kind != 'static') OR status = 'trash'").all(rows)
  if (rows[0] && rows[0].n > 0) throw new Error("فيه إيموشنات متحركة/صوتية أو في السلة — انقلها الأول قبل الرجوع")
  for (const f of ["kind", "media", "audio", "dur", "nameEn", "short", "kw", "pk", "ord"]) c.fields.removeByName(f)
  c.fields.getByName("status").values = ["draft", "published", "hidden"]
  c.listRule = "@request.auth.id != '' && (status = 'published' || (status = 'hidden' && sid < 1000))"
  c.viewRule = c.listRule
  app.save(c)
  try { app.delete(app.findCollectionByNameOrId("emoji_stats")) } catch (_) {}
  try { app.delete(app.findRecordById("config", "emojipro")) } catch (_) {}
})
