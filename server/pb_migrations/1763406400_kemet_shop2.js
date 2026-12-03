/// <reference path="../pb_data/types.d.ts" />
// 🎙 موجات الصوت و🏛 خلفيات الحفلات (اللي العضو اشتراه واللي شغّاله) + 🧧 ظروف العيدية في الغرف
migrate((app) => {
  const p = app.findCollectionByNameOrId("perks")
  p.fields.add(new TextField({ name: "wave", max: 30 }))
  p.fields.add(new JSONField({ name: "waves", maxSize: 2000 }))
  p.fields.add(new TextField({ name: "theme", max: 30 }))
  p.fields.add(new JSONField({ name: "themes", maxSize: 2000 }))
  app.save(p)
  // 🎁 نوع إشعار جديد: «فلان بعتلك هدية من المتجر»
  const nc = app.findCollectionByNameOrId("notifications")
  const nf = nc.fields.getByName("type")
  const vals = [].concat(nf.values)
  if (vals.indexOf("sgift") < 0) vals.push("sgift")
  nf.values = vals
  app.save(nc)
  const AUTH = "@request.auth.id != ''"
  app.save(new Collection({
    type: "base", name: "envelopes",
    listRule: AUTH, viewRule: AUTH, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "room", type: "text", required: true, max: 40 },
      { name: "from", type: "text", required: true, max: 64 },
      { name: "fromName", type: "text", max: 40 },
      { name: "total", type: "number", onlyInt: true },
      { name: "n", type: "number", onlyInt: true },
      { name: "left", type: "number", onlyInt: true },
      { name: "pool", type: "json", maxSize: 2000, hidden: true },
      { name: "got", type: "json", maxSize: 6000 },
      { name: "expires", type: "number", onlyInt: true },
      { name: "done", type: "bool" },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_envelopes_room ON envelopes (room, done)"],
  }))
}, (app) => {
  const p = app.findCollectionByNameOrId("perks")
  for (const f of ["wave", "waves", "theme", "themes"]) p.fields.removeByName(f)
  app.save(p)
  try { app.delete(app.findCollectionByNameOrId("envelopes")) } catch (_) {}
})
