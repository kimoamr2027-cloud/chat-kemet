/// <reference path="../pb_data/types.d.ts" />
// 🍉 فروت 77: ٤ جداول جديدة معزولة تماماً (مفيش أي تعديل على أي جدول أو بيانات موجودة)
// نقاط الترفيه هنا مالهاش أي علاقة بالكوينز أو المحفظة أو الهدايا أو الأرباح: مابتتشحنش ولا بتتحول ولا بتتسحب
// - f7_wallets: رصيد كل عضو (id = id العضو)
// - f7_ledger: سجل كل حركة (منح/تخصيص/إلغاء/مكسب/استرجاع/تجديد) — مفتاح فريد (uid, key) بيمنع تكرار الخصم أو المكافأة
// - f7_rounds: الجولات (المواعيد من السيرفر، الحالة، القطاع، نسخة الإعدادات، والتزام sha256 بالنتيجة قبل أي اختيار)
// - f7_bets: تخصيص كل عضو على كل رمز في الجولة (فريد لكل جولة/عضو/رمز)
// كل القراية والكتابة من السيرفر بس (الـ routes)، مفيش أي وصول مباشر من العميل
migrate((app) => {
  const ID = { name: "id", type: "text", primaryKey: true, system: true, required: true, min: 1, max: 64, pattern: "^[A-Za-z0-9_-]+$", autogeneratePattern: "[a-z0-9]{15}" }
  const base = (name, fields, indexes) => app.save(new Collection({
    type: "base", name, listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [...fields, { name: "created", type: "autodate", onCreate: true }, { name: "updated", type: "autodate", onCreate: true, onUpdate: true }],
    indexes,
  }))
  base("f7_wallets", [
    ID,
    { name: "balance", type: "number", onlyInt: true, min: 0, max: 1000000000000 },
    { name: "refillDay", type: "text", max: 12 },
    { name: "refills", type: "number", onlyInt: true, min: 0 },
  ], [])
  base("f7_ledger", [
    { name: "uid", type: "text", required: true, max: 64 },
    { name: "k", type: "number", onlyInt: true },
    { name: "kind", type: "select", maxSelect: 1, required: true, values: ["grant", "bet", "repeat", "cancel", "win", "refund", "refill"] },
    { name: "symbol", type: "text", max: 16 },
    { name: "amount", type: "number", onlyInt: true },
    { name: "bal", type: "number", onlyInt: true, min: 0 },
    { name: "key", type: "text", required: true, max: 80 },
  ], [
    "CREATE UNIQUE INDEX idx_f7_ledger_key ON f7_ledger (uid, key)",
    "CREATE INDEX idx_f7_ledger_uid ON f7_ledger (uid, created)",
    "CREATE INDEX idx_f7_ledger_k ON f7_ledger (k)",
  ])
  base("f7_rounds", [
    { name: "k", type: "number", onlyInt: true, required: true },
    { name: "status", type: "select", maxSelect: 1, required: true, values: ["OPEN", "LOCKED", "REVEALED", "SETTLED", "VOID"] },
    { name: "opens_at", type: "number", onlyInt: true },
    { name: "locks_at", type: "number", onlyInt: true },
    { name: "reveal_at", type: "number", onlyInt: true },
    { name: "ends_at", type: "number", onlyInt: true },
    { name: "config_version", type: "number", onlyInt: true },
    { name: "weights", type: "json", maxSize: 2000 },
    { name: "sector", type: "number", onlyInt: true, min: 0, max: 8 },
    { name: "result", type: "text", max: 16 },
    { name: "salt", type: "text", max: 64 },
    { name: "commit", type: "text", max: 64 },
    { name: "players", type: "number", onlyInt: true, min: 0 },
    { name: "staked", type: "number", onlyInt: true, min: 0 },
    { name: "paid", type: "number", onlyInt: true, min: 0 },
    { name: "note", type: "text", max: 200 },
    { name: "top", type: "json", maxSize: 2000 }, // أكبر ٣ مكافآت حقيقية في الجولة (اسم العضو والمبلغ)
  ], [
    "CREATE UNIQUE INDEX idx_f7_rounds_k ON f7_rounds (k)",
    "CREATE INDEX idx_f7_rounds_status ON f7_rounds (status, reveal_at)",
  ])
  base("f7_bets", [
    { name: "k", type: "number", onlyInt: true, required: true },
    { name: "uid", type: "text", required: true, max: 64 },
    { name: "symbol", type: "text", required: true, max: 16 },
    { name: "amount", type: "number", onlyInt: true, min: 0 },
  ], [
    "CREATE UNIQUE INDEX idx_f7_bets_one ON f7_bets (k, uid, symbol)",
    "CREATE INDEX idx_f7_bets_uid ON f7_bets (uid, k)",
  ])
}, (app) => {
  for (const n of ["f7_bets", "f7_rounds", "f7_ledger", "f7_wallets"]) { try { app.delete(app.findCollectionByNameOrId(n)) } catch (_) {} }
  try { app.delete(app.findRecordById("config", "fruit77cfg")) } catch (_) {}
})
