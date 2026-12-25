/// <reference path="../pb_data/types.d.ts" />
// 👨‍👩‍👧 الأسر (المرحلة الأولى، بموافقة صاحب المشروع): جدولين جداد بس، ومفيش أي تعديل على أي جدول أو بيانات موجودة
// - families: الأسرة (الاسم والشعار والنبذة والكبير والعدد والنقط ونقط الأسبوع)
// - family_members: عضوية كل عضو (id = id العضو، فالعضو مايقدرش يبقى في أكتر من أسرة) + الطلبات + وقت آخر خروج
// كل الكتابة من السيرفر بس (hooks)، والأعضاء بيقروا
migrate((app) => {
  const AUTH = "@request.auth.id != ''"
  app.save(new Collection({
    type: "base", name: "families",
    listRule: AUTH, viewRule: AUTH, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "num", type: "number", onlyInt: true, min: 0 },
      { name: "name", type: "text", required: true, max: 16 },
      { name: "emoji", type: "text", max: 16 },
      { name: "bio", type: "text", max: 120 },
      { name: "owner", type: "text", required: true, max: 64 },
      { name: "members", type: "number", onlyInt: true, min: 0 },
      { name: "pts", type: "number", onlyInt: true, min: 0 },
      { name: "weekKey", type: "text", max: 12 },
      { name: "weekPts", type: "number", onlyInt: true, min: 0 },
      { name: "prevKey", type: "text", max: 12 },
      { name: "prevPts", type: "number", onlyInt: true, min: 0 },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_families_num ON families (num)",
      "CREATE INDEX idx_families_week ON families (weekKey, weekPts)",
      "CREATE INDEX idx_families_pts ON families (pts)",
    ],
  }))
  app.save(new Collection({
    type: "base", name: "family_members",
    listRule: AUTH, viewRule: AUTH, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "id", type: "text", primaryKey: true, system: true, required: true, min: 1, max: 64, pattern: "^[A-Za-z0-9_-]+$", autogeneratePattern: "[a-z0-9]{15}" },
      { name: "family", type: "text", max: 64 },
      { name: "role", type: "select", maxSelect: 1, values: ["owner", "vice", "member", "pending"] },
      { name: "joinedAt", type: "number", onlyInt: true, min: 0 },
      { name: "leftAt", type: "number", onlyInt: true, min: 0 },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE INDEX idx_family_members_family ON family_members (family, role)"],
  }))
}, (app) => {
  for (const n of ["family_members", "families"]) { try { app.delete(app.findCollectionByNameOrId(n)) } catch (_) {} }
  try { app.delete(app.findRecordById("config", "familycfg")) } catch (_) {}
  try { app.delete(app.findRecordById("config", "familyweek")) } catch (_) {}
})
