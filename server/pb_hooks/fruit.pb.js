/// <reference path="../pb_data/types.d.ts" />
// 🍇 فروت رويال (الحسبة في fruitlib.js). لعبة حظ بالكوينز: بتتخفي في نسخة جوجل بلاي زي باقي ألعاب الحظ

// حالة الجولة + رهاني + رصيدي
routerAdd("GET", "/api/kemet/fruit/state", (e) => {
  const F = require(`${__hooks}/fruitlib.js`)
  const now = Date.now(), q = e.request.url.query()
  const out = F.state(e.app, e.auth.id, now)
  const k = parseInt(q.get("mine") || "", 10)
  if (k > 0) out.my = F.myRound(e.app, e.auth.id, k)
  return e.json(200, out)
}, $apis.requireAuth("users"))

// رهان واحد (فيشة) على فاكهة في الجولة الحالية
routerAdd("POST", "/api/kemet/fruit/bet", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const F = require(`${__hooks}/fruitlib.js`)
  F.gate(e.app, me.id)
  let r
  try { r = F.bet(e.app, me, e.requestInfo().body, Date.now()) } catch (err) {
    if (err && err.status === 403) throw err
    lib.fail(String(err.message || err))
  }
  return e.json(200, r)
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/fruit/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/fruitlib.js`).admin(e.app))
}, $apis.requireAuth("users"))

// كل دقيقة: نحسم الجولات اللي فيها رهانات حتى لو محدش فاتح اللعبة (علشان محدش فلوسه تتعلق)
cronAdd("kemetFruitSettle", "* * * * *", () => {
  try { require(`${__hooks}/fruitlib.js`).tick($app, Date.now()) } catch (err) { console.log("fruit settle: " + err) }
})
