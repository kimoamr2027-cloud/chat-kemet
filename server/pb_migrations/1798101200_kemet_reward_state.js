/// <reference path="../pb_data/types.d.ts" />
// 🔥 حالة مكافآت كل عضو: أيام الدخول ورا بعض وآخر لفّة لعجلة الحظ اليومية (id = العضو)
// مفيش كوينز هنا خالص — المكافآت قطع لأيام بتتسجل في rewards
migrate((app) => {
  app.save(new Collection({
    type: "base", name: "reward_state",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "id", type: "text", primaryKey: true, system: true, required: true, min: 1, max: 64, pattern: "^[A-Za-z0-9_-]+$", autogeneratePattern: "[a-z0-9]{15}" },
      { name: "day", type: "number", onlyInt: true },     // آخر يوم فتح فيه (رقم اليوم بتوقيت مصر)
      { name: "streak", type: "number", onlyInt: true },  // كام يوم ورا بعض
      { name: "best", type: "number", onlyInt: true },    // أطول سلسلة
      { name: "spin", type: "number", onlyInt: true },    // آخر يوم لف فيه العجلة
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  }))
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("reward_state")) } catch (_) {}
})
