/// <reference path="../pb_data/types.d.ts" />
// 🔔 «فكّرني» في أحداث الشات: مين عايز إشعار قبل الحدث بـ10 دقايق
// + نوع إشعار جديد event
migrate((app) => {
  const c = new Collection({
    type: "base",
    name: "event_reminders",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null, // السيرفر بس
    fields: [
      { name: "uid", type: "text", required: true, max: 40 },
      { name: "ev", type: "text", required: true, max: 20 },
      { name: "at", type: "number", onlyInt: true },
      { name: "sent", type: "bool" },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_evrem_uid_ev ON event_reminders (uid, ev)",
      "CREATE INDEX idx_evrem_sent_at ON event_reminders (sent, at)",
    ],
  })
  app.save(c)
  const n = app.findCollectionByNameOrId("notifications")
  const f = n.fields.getByName("type")
  if (f.values.indexOf("event") < 0) f.values = f.values.concat(["event"])
  app.save(n)
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("event_reminders")) } catch (_) {}
  const n = app.findCollectionByNameOrId("notifications")
  const f = n.fields.getByName("type")
  f.values = f.values.filter((v) => v !== "event")
  app.save(n)
})
