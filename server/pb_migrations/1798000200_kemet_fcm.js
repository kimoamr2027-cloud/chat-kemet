/// <reference path="../pb_data/types.d.ts" />
// 📞 أجهزة تطبيق أندرويد (Firebase Cloud Messaging): علشان المكالمة ترن والتطبيق مقفول
// الكتابة من السيرفر بس (/api/kemet/push/fcm)، ومحدش يقدر يقرا التوكنات من بره
migrate((app) => {
  app.save(new Collection({
    type: "base", name: "fcmtokens",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "owner", type: "text", required: true, max: 64 },
      { name: "token", type: "text", required: true, max: 400 },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_fcmtokens_token ON fcmtokens (token)", "CREATE INDEX idx_fcmtokens_owner ON fcmtokens (owner)"],
  }))
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("fcmtokens")) } catch (_) {}
})
