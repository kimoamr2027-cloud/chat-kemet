/// <reference path="../pb_data/types.d.ts" />
// 📞 المكالمات الخاصة (صوت بس): جدول المكالمات + «مين يقدر يتصل بيك» في الإعدادات
// كل الكتابة من السيرفر (calls.pb.js)، والطرفين بس يشوفوا المكالمة
migrate((app) => {
  const BOTH = "@request.auth.id != '' && (caller = @request.auth.id || callee = @request.auth.id)"
  app.save(new Collection({
    type: "base", name: "calls",
    listRule: BOTH, viewRule: BOTH, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "caller", type: "text", required: true, max: 64 },
      { name: "callerName", type: "text", max: 40 },
      { name: "callee", type: "text", required: true, max: 64 },
      { name: "calleeName", type: "text", max: 40 },
      // ringing → accepted → ended | declined | missed | busy
      { name: "status", type: "select", maxSelect: 1, required: true, values: ["ringing", "accepted", "ended", "declined", "missed"] },
      { name: "answeredAt", type: "date" },
      { name: "endedAt", type: "date" },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE INDEX calls_callee ON calls (callee, status)",
      "CREATE INDEX calls_caller ON calls (caller, status)",
    ],
  }))
  const st = app.findCollectionByNameOrId("settings")
  st.fields.add(new SelectField({ name: "callWho", maxSelect: 1, values: ["all", "follow", "none"] }))
  app.save(st)
}, (app) => {
  app.delete(app.findCollectionByNameOrId("calls"))
  const st = app.findCollectionByNameOrId("settings")
  st.fields.removeByName("callWho")
  app.save(st)
})
