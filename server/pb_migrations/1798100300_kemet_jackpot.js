/// <reference path="../pb_data/types.d.ts" />
// ⚡ جاكبوت هدايا الحظ: الجولات (كل فترة + يومي)، مساهمة كل عضو في الجولة، والكسبانين
// + نوع إشعار جديد jackpot
migrate((app) => {
  const rounds = new Collection({
    type: "base",
    name: "jackpots",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null, // السيرفر بس (ميعاد الصرف العشوائي سر)
    fields: [
      { name: "kind", type: "text", required: true, max: 2 }, // h = كل فترة، d = يومي
      { name: "start", type: "number", onlyInt: true },
      { name: "end", type: "number", onlyInt: true },
      { name: "pool", type: "number" },
      { name: "status", type: "text", max: 10 }, // open / paid
      { name: "mins", type: "number", onlyInt: true },
      { name: "rnd", type: "bool" },
      { name: "winners", type: "json", maxSize: 20000 },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE INDEX idx_jackpots_status ON jackpots (status, kind, end)"],
  })
  app.save(rounds)
  const bets = new Collection({
    type: "base",
    name: "jackpot_bets",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "jp", type: "text", required: true, max: 20 },
      { name: "uid", type: "text", required: true, max: 40 },
      { name: "name", type: "text", max: 60 },
      { name: "amt", type: "number", onlyInt: true },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_jpbets_jp_uid ON jackpot_bets (jp, uid)",
      "CREATE INDEX idx_jpbets_jp_amt ON jackpot_bets (jp, amt)",
    ],
  })
  app.save(bets)
  const wins = new Collection({
    type: "base",
    name: "jackpot_wins",
    // الكسبانين معلنين للكل (علشان شريط المكسب)
    listRule: "@request.auth.id != ''", viewRule: "@request.auth.id != ''", createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "jp", type: "text", required: true, max: 20 },
      { name: "kind", type: "text", max: 2 },
      { name: "uid", type: "text", max: 40 },
      { name: "name", type: "text", max: 60 },
      { name: "rank", type: "number", onlyInt: true },
      { name: "amount", type: "number", onlyInt: true },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_jpwins_created ON jackpot_wins (created)"],
  })
  app.save(wins)
  const n = app.findCollectionByNameOrId("notifications")
  const f = n.fields.getByName("type")
  if (f.values.indexOf("jackpot") < 0) f.values = f.values.concat(["jackpot"])
  app.save(n)
}, (app) => {
  for (const name of ["jackpot_wins", "jackpot_bets", "jackpots"]) {
    try { app.delete(app.findCollectionByNameOrId(name)) } catch (_) {}
  }
  const n = app.findCollectionByNameOrId("notifications")
  const f = n.fields.getByName("type")
  f.values = f.values.filter((v) => v !== "jackpot")
  app.save(n)
})
