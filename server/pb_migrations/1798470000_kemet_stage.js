/// <reference path="../pb_data/types.d.ts" />
// 🎉 حفلة المسرح: ٣ جداول جديدة (مفيش أي تعديل على أي جدول أو بيانات موجودة)
// الرصيد نفسه هو محفظة الكوينز (wallets) وكل حركة بتعدّي من gamelib.addCoins وبتتسجل في coinlog زي باقي الألعاب
// - ps_ledger: سطر لكل حركة كوينز في اللعبة (رهان/إلغاء/مكسب/استرجاع) — مفتاح فريد (uid, key) بيمنع تكرار الخصم أو الصرف
// - ps_rounds: الجولات (المواعيد من السيرفر، الحالة، النتيجة، الأوزان والمضاعفات المثبتة، نسخة الإعدادات)
// - ps_bets: رهان كل عضو على كل شخصية في الجولة (فريد لكل جولة/عضو/شخصية)
// كل القراية والكتابة من السيرفر بس (الـ routes)، مفيش أي وصول مباشر من العميل
migrate((app) => {
  const base = (name, fields, indexes) => app.save(new Collection({
    type: "base", name, listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [...fields, { name: "created", type: "autodate", onCreate: true }, { name: "updated", type: "autodate", onCreate: true, onUpdate: true }],
    indexes,
  }))
  base("ps_ledger", [
    { name: "uid", type: "text", required: true, max: 64 },
    { name: "k", type: "number", onlyInt: true },
    { name: "kind", type: "select", maxSelect: 1, required: true, values: ["bet", "cancel", "win", "refund"] },
    { name: "slot", type: "text", max: 16 },
    { name: "amount", type: "number", onlyInt: true },
    { name: "bal", type: "number", onlyInt: true },
    { name: "key", type: "text", required: true, max: 80 },
  ], [
    "CREATE UNIQUE INDEX idx_ps_ledger_key ON ps_ledger (uid, key)",
    "CREATE INDEX idx_ps_ledger_uid ON ps_ledger (uid, created)",
    "CREATE INDEX idx_ps_ledger_k ON ps_ledger (k)",
  ])
  base("ps_rounds", [
    { name: "k", type: "number", onlyInt: true, required: true },
    { name: "status", type: "select", maxSelect: 1, required: true, values: ["OPEN", "LOCKED", "SETTLED", "VOID"] },
    { name: "opens_at", type: "number", onlyInt: true },
    { name: "locks_at", type: "number", onlyInt: true },
    { name: "reveal_at", type: "number", onlyInt: true },
    { name: "ends_at", type: "number", onlyInt: true },
    { name: "config_version", type: "number", onlyInt: true },
    { name: "weights", type: "json", maxSize: 2000 },
    { name: "mult", type: "json", maxSize: 2000 },
    { name: "result", type: "text", max: 16 },
    { name: "players", type: "number", onlyInt: true, min: 0 },
    { name: "staked", type: "number", onlyInt: true, min: 0 },
    { name: "paid", type: "number", onlyInt: true, min: 0 },
    { name: "note", type: "text", max: 200 },
    { name: "top", type: "json", maxSize: 4000 },
  ], [
    "CREATE UNIQUE INDEX idx_ps_rounds_k ON ps_rounds (k)",
    "CREATE INDEX idx_ps_rounds_status ON ps_rounds (status, reveal_at)",
  ])
  base("ps_bets", [
    { name: "k", type: "number", onlyInt: true, required: true },
    { name: "uid", type: "text", required: true, max: 64 },
    { name: "slot", type: "text", required: true, max: 16 },
    { name: "amount", type: "number", onlyInt: true, min: 0 },
  ], [
    "CREATE UNIQUE INDEX idx_ps_bets_one ON ps_bets (k, uid, slot)",
    "CREATE INDEX idx_ps_bets_uid ON ps_bets (uid, k)",
  ])
}, (app) => {
  for (const n of ["ps_bets", "ps_rounds", "ps_ledger"]) { try { app.delete(app.findCollectionByNameOrId(n)) } catch (_) {} }
  try { app.delete(app.findRecordById("config", "stagecfg")) } catch (_) {}
})
