/// <reference path="../pb_data/types.d.ts" />
// 🎮 ألعاب الغرفة: سجل اللعب (علشان الغرفة تشوف مين كسب) + تحديات حجر ورقة مقص
migrate((app) => {
  const AUTH = "@request.auth.id != ''"
  app.save(new Collection({
    type: "base", name: "miniplays",
    listRule: AUTH, viewRule: AUTH, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "uid", type: "text", required: true, max: 64 },
      { name: "name", type: "text", max: 30 },
      { name: "room", type: "text", max: 40 },
      { name: "game", type: "text", max: 20 },
      { name: "bet", type: "number", onlyInt: true },
      { name: "win", type: "number", onlyInt: true },
      { name: "detail", type: "json", maxSize: 2000 },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_miniplays_room ON miniplays (room, created)"],
  }))
  app.save(new Collection({
    type: "base", name: "moras",
    listRule: AUTH, viewRule: AUTH, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "room", type: "text", max: 40 },
      { name: "a", type: "text", required: true, max: 64 },
      { name: "aName", type: "text", max: 30 },
      { name: "ah", type: "text", max: 10, hidden: true },
      { name: "b", type: "text", max: 64 },
      { name: "bName", type: "text", max: 30 },
      { name: "bh", type: "text", max: 10 },
      { name: "aShow", type: "text", max: 10 },
      { name: "bet", type: "number", onlyInt: true },
      { name: "status", type: "text", max: 10 },
      { name: "winner", type: "text", max: 64 },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE INDEX idx_moras_room ON moras (room, status)"],
  }))
}, (app) => {
  for (const n of ["miniplays", "moras"]) { try { app.delete(app.findCollectionByNameOrId(n)) } catch (_) {} }
})
