/// <reference path="../pb_data/types.d.ts" />
// 🏅 سياسة الأرباح (المرحلة التالتة): التارجت
// host_days: لكل مضيف في كل يوم (بتوقيت مصر): دقايق المايك + أرباح اليوم + هل اليوم «صالح» + مكافأة المضيف الجديد
// بيتكتب من الـ hooks بس (مقفول من الـ API). مفيش أي تغيير في رصيد حد.
migrate((app) => {
  const rules = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null }
  app.save(new Collection({
    type: "base", name: "host_days", ...rules,
    fields: [
      { name: "uid", type: "text", required: true, max: 64 },
      { name: "day", type: "text", required: true, max: 10 },
      { name: "month", type: "text", max: 7 },
      { name: "mic", type: "number", onlyInt: true, min: 0 },
      { name: "earn", type: "number", onlyInt: true, min: 0 },
      { name: "valid", type: "bool" },
      { name: "paid", type: "number", onlyInt: true, min: 0 },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_hd_uid_day ON host_days (uid, day)",
      "CREATE INDEX idx_hd_month ON host_days (month, uid)",
    ],
  }))
}, (app) => {
  if (app.countRecords("host_days") > 0) throw new Error("host_days is not empty — keep it")
  app.delete(app.findCollectionByNameOrId("host_days"))
})
