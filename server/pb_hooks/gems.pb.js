/// <reference path="../pb_data/types.d.ts" />
// 💎 لاكي جيمز: إعدادات وإحصائيات من لوحة الإدارة (الحسبة في gemslib.js)

// للاعب: الحدود والمضاعفات (والاحتمالات لو الإدارة مفعّلة عرضها)
routerAdd("GET", "/api/kemet/gems/info", (e) => {
  return e.json(200, require(`${__hooks}/gemslib.js`).info(e.app, e.auth.id))
}, $apis.requireAuth("users"))


routerAdd("GET", "/api/kemet/gems/admin", (e) => {
  const G = require(`${__hooks}/gemslib.js`)
  const role = require(`${__hooks}/gemslib.js`).need(e)
  const c = G.cur(e.app)
  const LE = require(`${__hooks}/luckeconomylib.js`)
  const eco = LE.read(e.app).data.games.gems
  const period = String(e.request.url.query().get("period") || "day")
  return e.json(200, {
    role, cfg: c, def: G.DEF(), hard: G.HARD, names: G.NAMES,
    rtp: G.rtp(c), pay: eco.pay, enabled: eco.enabled, rtpEff: Math.round(G.rtp(c) * eco.pay) / 100,
    stats: G.stats(e.app, G.PERIODS[period] ? period : "day"),
    history: G.hist(e.app).map((h) => ({ rev: h.cfg.rev, at: h.at, by: h.by, rtp: G.rtp(Object.assign(G.DEF(), h.cfg)) })),
    changes: G.changes(e.app),
  })
}, $apis.requireAuth("users"))

// معاينة قبل الحفظ: نسبة الرجوع ونسبة الكسب للإعدادات المقترحة (من غير ما يتحفظ حاجة)
routerAdd("POST", "/api/kemet/gems/admin/preview", (e) => {
  const G = require(`${__hooks}/gemslib.js`)
  require(`${__hooks}/gemslib.js`).need(e)
  const lib = require(`${__hooks}/lib.js`)
  const b = e.requestInfo().body || {}
  const c = G.cur(e.app)
  let v
  try { v = G.validate(e.app, b, c) } catch (err) {
    // نرجّع الحسبة برضه علشان اللوحة توضّح الرقم
    const raw = Object.assign({}, c, b)
    let r = 0
    try { r = G.rtp(raw) } catch (_) {}
    return e.json(200, { ok: false, error: String(err.message || err), rtp: r })
  }
  const pay = require(`${__hooks}/luckeconomylib.js`).read(e.app).data.games.gems.pay || 100
  return e.json(200, { ok: true, rtp: G.rtp(v), rtpEff: Math.round(G.rtp(v) * pay) / 100, hit: G.hitRate(v, 20000) })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/gems/admin", (e) => {
  const G = require(`${__hooks}/gemslib.js`)
  const lib = require(`${__hooks}/lib.js`)
  require(`${__hooks}/gemslib.js`).need(e)
  const b = e.requestInfo().body || {}
  const c = G.save(e.app, e.auth, b, null)
  return e.json(200, { cfg: c, rtp: G.rtp(c) })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/gems/admin/restore", (e) => {
  const G = require(`${__hooks}/gemslib.js`)
  const lib = require(`${__hooks}/lib.js`)
  require(`${__hooks}/gemslib.js`).need(e)
  const b = e.requestInfo().body || {}
  if (!Number.isInteger(b.to)) lib.fail("اختار النسخة")
  const c = G.save(e.app, e.auth, { rev: b.rev }, b.to)
  return e.json(200, { cfg: c, rtp: G.rtp(c) })
}, $apis.requireAuth("users"))

// سجل عضو معين (بالـ ID الرقمي أو الأصلي)
routerAdd("GET", "/api/kemet/gems/admin/user", (e) => {
  const G = require(`${__hooks}/gemslib.js`)
  const lib = require(`${__hooks}/lib.js`)
  require(`${__hooks}/gemslib.js`).need(e)
  const q = String(e.request.url.query().get("q") || "").trim().slice(0, 40)
  if (!q) lib.fail("اكتب ID العضو")
  let u = null
  try { u = e.app.findRecordById("users", q) } catch (_) {}
  if (!u && /^\d+$/.test(q)) { try { u = e.app.findFirstRecordByFilter("users", "num = {:n}", { n: parseInt(q, 10) }) } catch (_) {} }
  if (!u) lib.fail("العضو مش موجود")
  const rows = G.userLog(e.app, u.id, 200)
  const sum = rows.reduce((a, r) => ({ bet: a.bet + r.bet, win: a.win + r.win }), { bet: 0, win: 0 })
  return e.json(200, { uid: u.id, name: u.getString("name"), rows, sum })
}, $apis.requireAuth("users"))

// 📄 تصدير CSV: تقرير يوم بيوم للفترة، أو لفات عضو
routerAdd("GET", "/api/kemet/gems/admin/csv", (e) => {
  const G = require(`${__hooks}/gemslib.js`)
  require(`${__hooks}/gemslib.js`).need(e)
  const qs = e.request.url.query()
  const uid = String(qs.get("uid") || "").slice(0, 40)
  let body, name
  if (uid) {
    body = G.csv(G.userLog(e.app, uid, 5000), [["at", "الوقت"], ["bet", "الرهان"], ["win", "المكسب"], ["x", "المضاعف"], ["lines", "خطوط كسبانة"], ["cfg", "نسخة الإعدادات"], ["id", "رقم اللفة"]])
    name = "lucky-gems-user.csv"
  } else {
    const period = G.PERIODS[qs.get("period")] ? qs.get("period") : "month"
    const s = G.stats(e.app, period)
    body = G.csv(s.days.map((d) => Object.assign({}, d, { rtp: d.bet ? Math.round(d.won / d.bet * 1000) / 10 : 0, net: d.bet - d.won })), [["d", "اليوم"], ["rounds", "اللفات"], ["players", "اللاعبين"], ["bet", "الكوينز المستخدمة"], ["won", "الكوينز الموزعة"], ["net", "الفرق"], ["rtp", "نسبة الرجوع ٪"]])
    name = "lucky-gems-" + period + ".csv"
  }
  e.response.header().set("Content-Type", "text/csv; charset=utf-8")
  e.response.header().set("Content-Disposition", 'attachment; filename="' + name + '"')
  return e.string(200, body)
}, $apis.requireAuth("users"))

// 🎁 استلام هدية الدخول اليومية أو جايزة المهمة (كوينز حظ)
routerAdd("POST", "/api/kemet/gems/claim", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (e.auth.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  if (lib.appBanned(e.app, e.auth.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  return e.json(200, require(`${__hooks}/gemslib.js`).claim(e.app, e.auth, String(b.kind || "")))
}, $apis.requireAuth("users"))
