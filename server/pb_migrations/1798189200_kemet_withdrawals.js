/// <reference path="../pb_data/types.d.ts" />
// 💸 سياسة الأرباح (المرحلة التانية): طلبات سحب الأرباح
// - المضيف بيطلب، والمالك (أو مساعد معاه صلاحية «السحب») بيحوّل يدوي برة الموقع ويعلّم «اتدفع» أو يرفض
// - الطلب بيتخصم من الأرباح المتاحة أول ما يتعمل (قيد سالب في earnings)، والرفض أو الإلغاء بيرجّعه (قيد موجب)
// - مقفول من الـ API (بيتكتب ويتقري من الـ hooks بس)، لإن فيه أرقام محافظ وحسابات
migrate((app) => {
  const rules = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null }
  app.save(new Collection({
    type: "base", name: "withdrawals", ...rules,
    fields: [
      { name: "uid", type: "text", required: true, max: 64 },
      { name: "name", type: "text", max: 60 },
      { name: "amount", type: "number", onlyInt: true, min: 0 },
      { name: "egp", type: "number", onlyInt: true, min: 0 },
      { name: "usd", type: "number" },
      { name: "rate", type: "number", onlyInt: true },
      { name: "usdRate", type: "number" },
      { name: "method", type: "text", max: 16 },
      { name: "account", type: "text", max: 40 },
      { name: "holder", type: "text", max: 60 },
      { name: "bank", type: "text", max: 40 },
      { name: "status", type: "text", max: 12 },
      { name: "note", type: "text", max: 160 },
      { name: "ref", type: "text", max: 60 },
      { name: "by", type: "text", max: 64 },
      { name: "byName", type: "text", max: 40 },
      { name: "decided", type: "number", onlyInt: true },
      { name: "cfgv", type: "number", onlyInt: true },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    ],
    indexes: [
      "CREATE INDEX idx_wd_uid ON withdrawals (uid, created)",
      "CREATE INDEX idx_wd_status ON withdrawals (status, created)",
    ],
  }))
}, (app) => {
  // الرجوع: الجدول بيتمسح بس لو فاضي، علشان مانضيّعش طلبات حد
  if (app.countRecords("withdrawals") > 0) throw new Error("withdrawals table is not empty — keep it")
  app.delete(app.findCollectionByNameOrId("withdrawals"))
})
