/// <reference path="../pb_data/types.d.ts" />
// 🆔 رقم العضو: تدوّر بيه على حد، وتشتري رقم مميز بالكوينز

// مين صاحب الرقم ده؟
routerAdd("GET", "/api/kemet/id/find", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const n = parseInt(e.request.url.query().get("n") || "", 10)
  if (!(n > 0)) lib.fail("اكتب رقم صح")
  let u = null
  try { u = e.app.findFirstRecordByFilter("users", "num = {:n}", { n }) } catch (_) { return e.json(404, { message: "مفيش عضو بالرقم ده" }) }
  return e.json(200, { id: u.id, name: u.getString("name"), num: n })
}, $apis.requireAuth("users"))

// الرقم ده مميز؟ وسعره كام؟ ومتاح؟
routerAdd("GET", "/api/kemet/id/check", (e) => {
  const I = require(`${__hooks}/idlib.js`)
  const n = parseInt(e.request.url.query().get("n") || "", 10)
  const k = I.kind(n)
  if (!k) return e.json(200, { ok: false, why: "الرقم ده مش مميز — الأرقام المميزة: من ٣ لـ ٦ أرقام، أو ٧ أرقام زي 7777777 / 1234567 / 2000000 / 1234321" })
  if (I.taken(e.app, n)) return e.json(200, { ok: false, why: "الرقم ده محجوز لعضو تاني" })
  return e.json(200, { ok: true, n, price: I.PRICES[k], kind: I.NAMES[k] })
}, $apis.requireAuth("users"))

// اشتري الرقم (بيفضل معاك على طول، ورقمك القديم بيتساب)
routerAdd("POST", "/api/kemet/id/buy", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const I = require(`${__hooks}/idlib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const n = parseInt((e.requestInfo().body || {}).n, 10)
  const price = I.price(n)
  if (!price) lib.fail("الرقم ده مش مميز")
  const admin = lib.isAdmin(e.app, me.id)
  e.app.runInTransaction((tx) => {
    if (I.taken(tx, n)) lib.fail("الرقم ده لسه حد خده")
    if (!admin) g.addCoins(tx, me.id, -price, "idbuy", "ID مميز " + n)
    const u = tx.findRecordById("users", me.id)
    u.set("num", n); u.set("numVip", true)
    tx.saveNoValidate(u)
  })
  return e.json(200, { ok: true, num: n })
}, $apis.requireAuth("users"))
