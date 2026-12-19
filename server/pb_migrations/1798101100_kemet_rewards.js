/// <reference path="../pb_data/types.d.ts" />
// 🎁 سجل الترحيب والمكافآت: صندوق الترحيب (من المشرف) والمكافآت اللي العضو خدها
// key فريد = كل مكافأة مرة واحدة بس (مثلاً box:<العضو>). الإعدادات نفسها في config «rewards»
// المكافآت قطع لأيام بس (إطار/دخلة/موجة/فقاعة/خلفية) — مفيش أي كوينز ولا تعديل على المحفظة
migrate((app) => {
  app.save(new Collection({
    type: "base", name: "rewards",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "uid", type: "text", required: true, max: 30 },
      { name: "uname", type: "text", max: 60 },
      { name: "kind", type: "text", required: true, max: 20 },
      { name: "key", type: "text", required: true, max: 80 },
      { name: "by", type: "text", max: 30 },
      { name: "byName", type: "text", max: 60 },
      { name: "items", type: "json", maxSize: 4000 },
      { name: "opened", type: "bool" },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_rewards_key ON rewards (key)",
      "CREATE INDEX idx_rewards_uid ON rewards (uid, kind)",
      "CREATE INDEX idx_rewards_by ON rewards (by, kind, created)",
    ],
  }))
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("rewards")) } catch (_) {}
})
