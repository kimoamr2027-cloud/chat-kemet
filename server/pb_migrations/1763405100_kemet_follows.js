/// <reference path="../pb_data/types.d.ts" />
// 👥 المتابعة: تتابع عضو (b = رقمه) أو حفلة (b = "v:" + رقم الحفلة) — ويجيلك إشعار لما يفتح حفلة أو لايف
migrate((app) => {
  const AUTH = "@request.auth.id != ''"
  app.save(new Collection({
    type: "base", name: "follows",
    listRule: AUTH, viewRule: AUTH, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "a", type: "text", required: true, max: 64 },
      { name: "b", type: "text", required: true, max: 70 },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_follows_ab ON follows (a, b)", "CREATE INDEX idx_follows_b ON follows (b)"],
  }))
  const n = app.findCollectionByNameOrId("notifications")
  const f = n.fields.getByName("type")
  const vals = [].concat(f.values)
  for (const t of ["follow", "fparty", "flive"]) if (vals.indexOf(t) < 0) vals.push(t)
  f.values = vals
  app.save(n)
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("follows")) } catch (_) {}
})
