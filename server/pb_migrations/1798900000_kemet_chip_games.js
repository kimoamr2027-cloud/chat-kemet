/// <reference path="../pb_data/types.d.ts" />
// 🎰 ألعاب الفيشات (فود رويال، كنوز التنين، كنز الساحر): ٤ جداول جديدة معزولة لكل لعبة (fdc_ / dgc_ / mgc_)، بنفس تصميم جداول مهرجان الغابة بالظبط
// مفيش أي تعديل على أي جدول أو بيانات موجودة. كوينز اللعبة مجانية ومالهاش أي علاقة بكوينز الشات أو المحفظة أو الهدايا أو الأرباح
// كل القراية والكتابة من السيرفر بس (الـ routes)، مفيش أي وصول مباشر من العميل
migrate((app) => {
  for (const P of ["fdc", "dgc", "mgc"]) {
  const ID = { name: "id", type: "text", primaryKey: true, system: true, required: true, min: 1, max: 64, pattern: "^[A-Za-z0-9_-]+$", autogeneratePattern: "[a-z0-9]{15}" }
  const base = (name, fields, indexes) => app.save(new Collection({
    type: "base", name, listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [...fields, { name: "created", type: "autodate", onCreate: true }, { name: "updated", type: "autodate", onCreate: true, onUpdate: true }],
    indexes,
  }))
  base(P + "_wallets", [
    ID,
    { name: "balance", type: "number", onlyInt: true, min: 0, max: 1000000000000 },
    { name: "refillDay", type: "text", max: 12 },
    { name: "refills", type: "number", onlyInt: true, min: 0 },
  ], [])
  base(P + "_ledger", [
    { name: "uid", type: "text", required: true, max: 64 },
    { name: "k", type: "number", onlyInt: true },
    { name: "kind", type: "select", maxSelect: 1, required: true, values: ["grant", "bet", "cancel", "win", "refund", "refill"] },
    { name: "animal", type: "text", max: 32 },
    { name: "amount", type: "number", onlyInt: true },
    { name: "bal", type: "number", onlyInt: true, min: 0 },
    { name: "key", type: "text", required: true, max: 80 },
  ], [
    `CREATE UNIQUE INDEX idx_${P}_ledger_key ON ${P}_ledger (uid, key)`,
    `CREATE INDEX idx_${P}_ledger_uid ON ${P}_ledger (uid, created)`,
    `CREATE INDEX idx_${P}_ledger_k ON ${P}_ledger (k)`,
  ])
  base(P + "_rounds", [
    { name: "k", type: "number", onlyInt: true, required: true },
    { name: "status", type: "select", maxSelect: 1, required: true, values: ["OPEN", "LOCKED", "REVEALED", "SETTLED", "VOID"] },
    { name: "opens_at", type: "number", onlyInt: true },
    { name: "locks_at", type: "number", onlyInt: true },
    { name: "reveal_at", type: "number", onlyInt: true },
    { name: "ends_at", type: "number", onlyInt: true },
    { name: "config_version", type: "number", onlyInt: true },
    { name: "weights", type: "json", maxSize: 2000 },
    { name: "result", type: "text", max: 32 },
    { name: "players", type: "number", onlyInt: true, min: 0 },
    { name: "staked", type: "number", onlyInt: true, min: 0 },
    { name: "paid", type: "number", onlyInt: true, min: 0 },
    { name: "note", type: "text", max: 200 },
    { name: "top", type: "json", maxSize: 2000 }, // أكبر ٣ مكافآت حقيقية في الجولة (اسم العضو والمبلغ)
  ], [
    `CREATE UNIQUE INDEX idx_${P}_rounds_k ON ${P}_rounds (k)`,
    `CREATE INDEX idx_${P}_rounds_status ON ${P}_rounds (status, reveal_at)`,
  ])
  base(P + "_bets", [
    { name: "k", type: "number", onlyInt: true, required: true },
    { name: "uid", type: "text", required: true, max: 64 },
    { name: "animal", type: "text", required: true, max: 32 },
    { name: "amount", type: "number", onlyInt: true, min: 0 },
  ], [
    `CREATE UNIQUE INDEX idx_${P}_bets_one ON ${P}_bets (k, uid, animal)`,
    `CREATE INDEX idx_${P}_bets_uid ON ${P}_bets (uid, k)`,
  ])
  }
}, (app) => {
  for (const P of ["fdc", "dgc", "mgc"]) for (const n of ["bets", "rounds", "ledger", "wallets"]) { try { app.delete(app.findCollectionByNameOrId(P + "_" + n)) } catch (_) {} }
  for (const id of ["foodchipcfg", "dragonchipcfg", "magicchipcfg"]) { try { app.delete(app.findRecordById("config", id)) } catch (_) {} }
})
