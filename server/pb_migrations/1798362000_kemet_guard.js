/// <reference path="../pb_data/types.d.ts" />
// 🛡 Kemet Guard — Smart Chat Filter V1.0
// guard_words: الكلمات الممنوعة والاستثناءات. guard_log: سجل المخالفات (من غير نص الرسايل الخاصة).
// guard_users: نقاط المخالفات والكتم والإيقاف المؤقت لكل عضو.
// كله مقفول من الـ API (السيرفر بس)، والإدارة من /api/kemet/guard/* بصلاحية «الكلمات الممنوعة».
// الكلمات القديمة (config/filter) بتتنسخ هنا ومابتتمسحش، وبتفضل شغالة لو الفلتر الجديد اتقفل.
migrate((app) => {
  const rules = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null }
  const created = { name: "created", type: "autodate", onCreate: true }
  const updated = { name: "updated", type: "autodate", onCreate: true, onUpdate: true }
  app.save(new Collection({
    type: "base", name: "guard_words", ...rules,
    fields: [
      { name: "w", type: "text", required: true, max: 60 },
      { name: "kind", type: "text", required: true, max: 5 }, // block | allow
      { name: "cat", type: "text", max: 12 },
      { name: "sev", type: "number", onlyInt: true, min: 1, max: 3 },
      { name: "mode", type: "text", max: 8 }, // word | contains
      { name: "alts", type: "json", maxSize: 4000 },
      { name: "on", type: "bool" },
      { name: "by", type: "text", max: 64 },
      created, updated,
    ],
    indexes: ["CREATE INDEX idx_gw_kind ON guard_words (kind, cat)"],
  }))
  app.save(new Collection({
    type: "base", name: "guard_log", ...rules,
    fields: [
      { name: "uid", type: "text", max: 64 },
      { name: "area", type: "text", max: 10 },
      { name: "cat", type: "text", max: 12 },
      { name: "act", type: "text", max: 6 },
      { name: "lvl", type: "text", max: 8 },
      { name: "how", type: "text", max: 40 },
      { name: "sn", type: "text", max: 200 },
      created,
    ],
    indexes: ["CREATE INDEX idx_gl_created ON guard_log (created)", "CREATE INDEX idx_gl_uid ON guard_log (uid, created)"],
  }))
  app.save(new Collection({
    type: "base", name: "guard_users", ...rules,
    fields: [
      { name: "name", type: "text", max: 60 },
      { name: "pts", type: "json", maxSize: 8000 },
      { name: "warns", type: "number", onlyInt: true, min: 0 },
      { name: "muteUntil", type: "number", onlyInt: true, min: 0 },
      { name: "suspUntil", type: "number", onlyInt: true, min: 0 },
      { name: "review", type: "text", max: 8 },
      updated,
    ],
    indexes: ["CREATE INDEX idx_gu_review ON guard_users (review)"],
  }))
  // النسخة العامة (on + v) علشان التطبيقات تعرف إن الفلتر الجديد شغال
  try { app.findRecordById("config", "guard") } catch (_) {
    const c = new Record(app.findCollectionByNameOrId("config"))
    c.set("id", "guard"); c.set("data", { on: true, v: 1 })
    app.save(c)
  }
  // نسخ الكلمات القديمة
  let words = []
  try { words = JSON.parse(app.findRecordById("config", "filter").getString("data") || "{}").words || [] } catch (_) { words = [] }
  const col = app.findCollectionByNameOrId("guard_words"), seen = {}
  for (const w of words) {
    const t = String(w || "").trim().slice(0, 60)
    if (!t || seen[t]) continue
    seen[t] = 1
    const r = new Record(col)
    r.set("w", t); r.set("kind", "block"); r.set("cat", "other"); r.set("sev", 2); r.set("mode", "word"); r.set("alts", []); r.set("on", true); r.set("by", "migration")
    app.save(r)
  }
  // استثناءات مبدئية: أسماء ممكن تتشابه مع كلمة + لاحقة (خوله = خول + ه)
  for (const t of ["خوله", "كلبش"]) {
    const r = new Record(col)
    r.set("w", t); r.set("kind", "allow"); r.set("cat", "other"); r.set("sev", 1); r.set("mode", "word"); r.set("alts", []); r.set("on", true); r.set("by", "migration")
    app.save(r)
  }
}, (app) => {
  // الرجوع: الكلمات بتفضل في config/filter زي ما هي. guard_words بيتشال بس لو مفيهوش غير المنسوخ من القديم
  const extra = app.countRecords("guard_words", $dbx.exp("by != 'migration'"))
  if (extra > 0) throw new Error("guard_words has admin data — export it from the dashboard first, then delete manually")
  for (const n of ["guard_users", "guard_log", "guard_words"]) app.delete(app.findCollectionByNameOrId(n))
  try { app.delete(app.findRecordById("owner_kv", "grd_cfg")) } catch (_) {}
  try { app.delete(app.findRecordById("config", "guard")) } catch (_) {}
  try { app.delete(app.findRecordById("owner_kv", "grd_hist")) } catch (_) {}
})
