/// <reference path="../pb_data/types.d.ts" />
// 👑 مركز القيادة (للمالك بس): فريق الإدارة بصلاحيات مفصّلة + سجل تدقيق مايتمسحش + إعدادات المالك
// كل الجداول دي مقفولة تماماً من الـ API (القواعد null) وبتتقري وتتكتب من الـ hooks بس
// مفيش أي تعديل على المحفظة أو العملات أو المشتريات أو أي جدول موجود
migrate((app) => {
  const rules = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null }
  app.save(new Collection({
    type: "base", name: "staff", ...rules,
    fields: [
      { name: "uid", type: "text", required: true, max: 64 },
      { name: "role", type: "select", maxSelect: 1, values: ["manager", "admin", "mod", "support", "custom"] },
      { name: "perms", type: "json", maxSize: 4000 },
      { name: "until", type: "number", onlyInt: true },
      { name: "suspended", type: "bool" },
      { name: "note", type: "text", max: 300 },
      { name: "by", type: "text", max: 64 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_staff_uid ON staff (uid)"],
  }))
  app.save(new Collection({
    type: "base", name: "audit", ...rules,
    fields: [
      { name: "actor", type: "text", max: 64 },
      { name: "actorName", type: "text", max: 40 },
      { name: "kind", type: "text", max: 20 },
      { name: "action", type: "text", max: 160 },
      { name: "target", type: "text", max: 80 },
      { name: "detail", type: "json", maxSize: 4000 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    ],
    indexes: ["CREATE INDEX idx_audit_created ON audit (created)", "CREATE INDEX idx_audit_actor ON audit (actor, created)"],
  }))
  app.save(new Collection({
    type: "base", name: "owner_kv", ...rules,
    fields: [
      { name: "id", type: "text", primaryKey: true, system: true, required: true, min: 1, max: 40, pattern: "^[a-z0-9_-]+$", autogeneratePattern: "[a-z0-9]{12}" },
      { name: "data", type: "json", maxSize: 20000 },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  }))
}, (app) => {
  for (const n of ["staff", "audit", "owner_kv"]) {
    try { app.delete(app.findCollectionByNameOrId(n)) } catch (_) {}
  }
})
