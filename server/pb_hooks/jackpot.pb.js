/// <reference path="../pb_data/types.d.ts" />
// ⚡ جاكبوت هدايا الحظ (الحسبة في jackpotlib.js)

// اللي بيشوفه العضو: المبلغ، والعداد (لو مش عشوائي)، وأعلى ٥، ومساهمتك، وآخر الكسبانين
routerAdd("GET", "/api/kemet/jackpot", (e) => {
  return e.json(200, require(`${__hooks}/jackpotlib.js`).state(e.app, e.auth.id))
}, $apis.requireAuth("users"))

// الأدمن: الإعدادات + سجل التغييرات + الجولات المفتوحة (بميعادها الحقيقي)
routerAdd("GET", "/api/kemet/jackpot/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const J = require(`${__hooks}/jackpotlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "jackpot")) lib.forbid()
  const c = J.readCfg(e.app)
  const rows = arrayOf(new DynamicModel({ id: "", kind: "", pool: -0, start: 0, rnd: 0, mins: 0 }))
  e.app.db().newQuery("SELECT id, kind, pool, start, rnd, mins FROM jackpots WHERE status = 'open'").all(rows)
  return e.json(200, { h: c.h, d: c.d, carry: c.carry, log: c.log, mins: J.MINS, open: rows.map((r) => ({ id: r.id, kind: r.kind, pool: Math.floor(r.pool), start: r.start, rnd: !!r.rnd, mins: r.mins })) })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/jackpot/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const J = require(`${__hooks}/jackpotlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "jackpot")) lib.forbid()
  let c
  try { c = J.setCfg(e.app, e.auth.id, e.auth.getString("name"), e.requestInfo().body || {}) } catch (err) { lib.fail(String(err.message || err)) }
  // لو اتشغّل ومفيش جولة: نبدأ واحدة على طول (الجولة الشغالة بتكمّل بإعداداتها)
  try { J.ensure(e.app, Date.now()) } catch (_) {}
  return e.json(200, { h: c.h, d: c.d, log: c.log })
}, $apis.requireAuth("users"))

// كل دقيقة: اصرف الجولات اللي خلصت وابدأ الجديدة
cronAdd("kemetJackpot", "* * * * *", () => {
  try { require(`${__hooks}/jackpotlib.js`).tick($app) } catch (err) { console.log("jackpot: " + err) }
})
