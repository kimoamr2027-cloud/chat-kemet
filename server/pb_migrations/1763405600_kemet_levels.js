/// <reference path="../pb_data/types.d.ts" />
// ⭐ مستوى العضو: نقط (xp) على النشاط والهدايا — id = id العضو
migrate((app) => {
  const AUTH = "@request.auth.id != ''"
  app.save(new Collection({
    type: "base", name: "levels",
    listRule: AUTH, viewRule: AUTH, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "id", type: "text", primaryKey: true, system: true, required: true, min: 1, max: 64, pattern: "^[A-Za-z0-9_-]+$", autogeneratePattern: "[a-z0-9]{15}" },
      { name: "xp", type: "number", onlyInt: true },
      { name: "day", type: "number", onlyInt: true },
      { name: "dxp", type: "number", onlyInt: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  }))
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("levels")) } catch (_) {}
})
