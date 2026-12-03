/// <reference path="../pb_data/types.d.ts" />
// 💞 هدايا الكابلز: فيديو بصورة واسم الاتنين، العضو بيبعته للي مرتبط بيه
migrate((app) => {
  const nc = app.findCollectionByNameOrId("notifications")
  const nf = nc.fields.getByName("type")
  const vals = [].concat(nf.values)
  if (vals.indexOf("cgift") < 0) vals.push("cgift")
  nf.values = vals
  app.save(nc)
  const MINE = "@request.auth.id != '' && (from = @request.auth.id || to = @request.auth.id)"
  app.save(new Collection({
    type: "base", name: "cgifts",
    listRule: MINE, viewRule: MINE, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "gift", type: "text", required: true, max: 40 },
      { name: "from", type: "text", required: true, max: 64 },
      { name: "fromName", type: "text", max: 40 },
      { name: "to", type: "text", required: true, max: 64 },
      { name: "toName", type: "text", max: 40 },
      { name: "price", type: "number", onlyInt: true },
      { name: "seen", type: "bool" },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_cgifts_to ON cgifts (`to`, seen)"],
  }))
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("cgifts")) } catch (_) {}
})
