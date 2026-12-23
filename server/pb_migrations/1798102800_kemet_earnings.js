/// <reference path="../pb_data/types.d.ts" />
// 💎 سياسة الأرباح (المرحلة الأولى): حساب أرباح المضيفين والوكلاء من الهدايا المدفوعة بس — من غير سحب
// - wallets.paid: الجزء المدفوع (من الشحن) من رصيد الكوينز. الكوينز المجانية بتتصرف الأول.
//   الأرصدة الموجودة بتبدأ بـ 0 مدفوع (يعني مابتعملش أرباح لحد أول شحن جديد) — مفيش أي تغيير في رصيد حد.
// - earnings: دفتر أرباح بيتكتب من الـ hooks بس (مقفول من الـ API)
migrate((app) => {
  const w = app.findCollectionByNameOrId("wallets")
  w.fields.add(new NumberField({ name: "paid", onlyInt: true, min: 0 }))
  app.save(w)
  const rules = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null }
  app.save(new Collection({
    type: "base", name: "earnings", ...rules,
    fields: [
      { name: "uid", type: "text", required: true, max: 64 },
      { name: "amount", type: "number", onlyInt: true },
      { name: "kind", type: "text", max: 16 },
      { name: "src", type: "text", max: 64 },
      { name: "gift", type: "text", max: 64 },
      { name: "room", type: "text", max: 64 },
      { name: "agency", type: "text", max: 64 },
      { name: "base", type: "number", onlyInt: true },
      { name: "pct", type: "number" },
      { name: "avail", type: "number", onlyInt: true },
      { name: "month", type: "text", max: 7 },
      { name: "cfgv", type: "number", onlyInt: true },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    ],
    indexes: [
      "CREATE INDEX idx_earn_uid ON earnings (uid, created)",
      "CREATE INDEX idx_earn_agency ON earnings (agency, month)",
      "CREATE INDEX idx_earn_month ON earnings (month, kind)",
    ],
  }))
}, (app) => {
  // الرجوع: الدفتر بيتمسح بس لو فاضي، علشان مانضيّعش أرباح حد
  const c = app.findCollectionByNameOrId("earnings")
  if (app.countRecords("earnings") > 0) throw new Error("earnings ledger is not empty — keep it")
  app.delete(c)
  const w = app.findCollectionByNameOrId("wallets")
  w.fields.removeByName("paid")
  app.save(w)
})
