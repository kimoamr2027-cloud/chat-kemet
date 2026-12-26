/// <reference path="../pb_data/types.d.ts" />
// 💎 سياسة الأرباح — المرحلة الأولى (الحساب والعرض) + التانية (السحب، في wdlib.js)

// ===== لوحة المالك (المالك بس + الرقم السري) =====
routerAdd("GET", "/api/kemet/oc/earn", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const E = require(`${__hooks}/earnlib.js`)
  ol.gate(e)
  const app = e.app
  const st = E.state(app)
  const month = E.monthKey(Date.now())
  const byKind = arrayOf(new DynamicModel({ kind: "", n: 0, base: 0, c: 0 }))
  app.db().newQuery("SELECT kind, COALESCE(SUM(amount),0) AS n, COALESCE(SUM(base),0) AS base, COUNT(DISTINCT uid) AS c FROM earnings WHERE month = {:m} GROUP BY kind").bind({ m: month }).all(byKind)
  const top = arrayOf(new DynamicModel({ uid: "", n: 0 }))
  app.db().newQuery("SELECT uid, SUM(amount) AS n FROM earnings WHERE month = {:m} AND kind IN ('gift','agent','newbie','invite','bonus','room','salary','hsal','asal') GROUP BY uid ORDER BY n DESC LIMIT 10").bind({ m: month }).all(top)
  const all = E.sumQ(app, "SELECT COALESCE(SUM(amount),0) AS n FROM earnings WHERE kind IN ('gift','agent','newbie','invite','bonus','room','salary','hsal','asal')")
  const owed = E.sumQ(app, "SELECT COALESCE(SUM(amount),0) AS n FROM earnings")
  const W = require(`${__hooks}/wdlib.js`)
  const payouts = { pending: E.sumQ(app, "SELECT COUNT(*) AS n FROM withdrawals WHERE status = 'pending'"), pendingEgp: W.sumEgp(app, "status = 'pending'", {}), paidEgp: W.sumEgp(app, "status = 'paid'", {}) }
  const history = app.findRecordsByFilter("audit", "kind = 'earn'", "-created", 15, 0).map((r) => ({ action: r.getString("action"), by: r.getString("actorName"), created: r.getString("created") }))
  return e.json(200, {
    schema: E.SCHEMA, presets: E.PRESETS, tiers: E.AGENT_TIERS, notice: E.NOTICE_DAYS,
    cfg: st.cfg, v: st.v, pending: st.pending,
    stats: { month, byKind: byKind.map((k) => ({ kind: k.kind, n: k.n, base: k.base, c: k.c })), all, owed, payouts, top: top.map((t) => ({ uid: t.uid, name: ol.nameOf(app, t.uid), n: t.n })) },
    history,
  })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/oc/earn/save", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const E = require(`${__hooks}/earnlib.js`)
  const uid = ol.gate(e)
  const b = e.requestInfo().body || {}
  return e.json(200, E.save(e.app, uid, b.cfg || {}, b.reason))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/oc/earn/cancel", (e) => {
  const ol = require(`${__hooks}/ownerlib.js`)
  const uid = ol.gate(e)
  return e.json(200, { ok: require(`${__hooks}/earnlib.js`).cancel(e.app, uid) })
}, $apis.requireAuth("users"))

// ===== للعضو: أرباحي + إعلان أي تغيير جاي =====
routerAdd("GET", "/api/kemet/earn/me", (e) => {
  const E = require(`${__hooks}/earnlib.js`)
  const app = e.app
  const me = e.auth.id
  const st = E.state(app)
  const P = st.cfg
  const s = E.summary(app, me)
  let agency = null
  try {
    const m = require(`${__hooks}/agencylib.js`).membership(app, me)
    if (m) { const a = app.findRecordById("agencies", m.getString("agency")); if (a.getString("status") === "active") agency = { id: a.id, name: a.getString("name"), owner: a.getString("owner") === me } }
  } catch (_) {}
  const eligible = P.on && (P.who === "all" || !!agency)
  if (!(P.on || s.total > 0 || s.available !== 0)) {
    // اللي سحب كل أرباحه ولسه عنده طلبات قديمة يفضل شايف الصفحة
    try { app.findFirstRecordByFilter("withdrawals", "uid = {:u}", { u: me }) } catch (_) { return e.json(200, { show: false }) }
  }
  const W = require(`${__hooks}/wdlib.js`)
  const mine = app.findRecordsByFilter("withdrawals", "uid = {:u}", "-created", 10, 0, { u: me }).map((r) => W.row(r, false))
  const last = mine[0] ? { method: mine[0].method, account: mine[0].account, holder: mine[0].holder, bank: mine[0].bank } : null
  const ws = W.status(app, me, P)
  const wd = {
    on: !!P.wOn, minW: P.minW, freq: P.freq, freqText: W.FREQ[P.freq], monthMax: P.monthMax, age: P.age,
    methods: (W.SETS[P.wMethods] || W.SETS.all).map((k) => [k, W.METHODS[k]]),
    can: ws.can, why: ws.why, nextAt: ws.nextAt, monthUsed: ws.monthUsed, last, list: mine,
    support: (() => { const s = require(`${__hooks}/toplib.js`).supportOf(app, require(`${__hooks}/toplib.js`).read(app)); return s ? { uid: s.uid, name: s.name } : null })(),
  }
  const recent = app.findRecordsByFilter("earnings", "uid = {:u}", "-created", 30, 0, { u: me }).map((r) => {
    let from = ""
    try { from = app.findRecordById("gifts", r.getString("gift")).getString("fromName") } catch (_) {}
    const g = r.getString("gift")
    return { amount: r.getInt("amount"), kind: r.getString("kind"), pct: r.getFloat("pct"), base: r.getInt("base"), from, use: r.getString("kind") === "dia" && r.getInt("base") < 0 ? (g === "ex" ? "ex" : g.indexOf("sal:") === 0 ? "sal" : "") : "", avail: r.getInt("avail"), created: r.getString("created") }
  })
  // الإعلان: التغييرات اللي تهم المضيف بس (من غير اسم اللي عملها)
  const pend = st.pending ? { at: st.pending.at, reason: st.pending.reason, changes: (st.pending.changes || []).filter((c) => c.live).map((c) => ({ q: c.q, from: c.from, to: c.to })) } : null
  return e.json(200, Object.assign({
    show: true, on: P.on, eligible, agency,
    hostPct: P.hostPct, video: P.video, free: P.free, holdDays: P.holdDays, who: P.who,
    rate: P.rate, currency: P.currency, usdRate: W.usdNow(app),
    recent, wd, conv: (() => { const c = require(`${__hooks}/p4lib.js`).convertInfo(P); return c ? { per: c.per, rate: c.rate, min: c.min, mode: c.mode } : null })(), mode: P.mode, sal: eligible && P.mode === "salary" ? require(`${__hooks}/sallib.js`).progress(app, me, P) : null, roomPct: P.on && P.cOn ? Number(P.roomPct) || 0 : 0, tgt: P.tOn ? require(`${__hooks}/tgtlib.js`).progress(app, me, P) : null, pending: pend && pend.changes.length ? pend : null,
  }, s))
}, $apis.requireAuth("users"))

// ===== 💸 السحب =====
routerAdd("POST", "/api/kemet/earn/withdraw", (e) => {
  return e.json(200, require(`${__hooks}/wdlib.js`).request(e.app, e.auth.id, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/earn/withdraw/cancel", (e) => {
  const b = e.requestInfo().body || {}
  return e.json(200, { ok: require(`${__hooks}/wdlib.js`).cancel(e.app, e.auth.id, b.id) })
}, $apis.requireAuth("users"))

// صورة التحويل: لصاحب الطلب أو اللي بيراجع
routerAdd("GET", "/api/kemet/earn/withdraw/proof", (e) => {
  const W = require(`${__hooks}/wdlib.js`)
  let r
  try { r = e.app.findRecordById("withdrawals", String(e.request.url.query().get("id") || "")) } catch (_) { throw new NotFoundError("") }
  if (r.getString("uid") !== e.auth.id && !W.canPay(e.app, e.auth.id)) throw new NotFoundError("")
  if (!r.getString("proof")) throw new NotFoundError("")
  return e.json(200, { proof: r.getString("proof"), no: W.orderNo(r.id) })
}, $apis.requireAuth("users"))

// المراجعة: المالك أو مساعد معاه صلاحية «السحب» (غير كده 404)
routerAdd("GET", "/api/kemet/payouts", (e) => {
  const W = require(`${__hooks}/wdlib.js`)
  if (!W.canPay(e.app, e.auth.id)) throw new NotFoundError("")
  return e.json(200, W.queue(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/payouts/decide", (e) => {
  const W = require(`${__hooks}/wdlib.js`)
  if (!W.canPay(e.app, e.auth.id)) throw new NotFoundError("")
  return e.json(200, W.decide(e.app, e.auth.id, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

// ===== 🏅 بونص التارجت الشهري (المالك بيراجع ويصرف) =====
routerAdd("GET", "/api/kemet/oc/earn/bonus", (e) => {
  require(`${__hooks}/ownerlib.js`).gate(e)
  return e.json(200, require(`${__hooks}/tgtlib.js`).review(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/oc/earn/bonus/pay", (e) => {
  const uid = require(`${__hooks}/ownerlib.js`).gate(e)
  const b = e.requestInfo().body || {}
  return e.json(200, require(`${__hooks}/tgtlib.js`).pay(e.app, uid, String(b.month || ""), b.skip, b.reason))
}, $apis.requireAuth("users"))

// ===== 💎 راتب الماس (sallib.js) =====
routerAdd("POST", "/api/kemet/earn/dia/exchange", (e) => {
  return e.json(200, require(`${__hooks}/sallib.js`).exchange(e.app, e.auth, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/oc/earn/salary", (e) => {
  require(`${__hooks}/ownerlib.js`).gate(e)
  return e.json(200, require(`${__hooks}/sallib.js`).review(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/oc/earn/salary/cfg", (e) => {
  const uid = require(`${__hooks}/ownerlib.js`).gate(e)
  return e.json(200, require(`${__hooks}/sallib.js`).saveConfig(e.app, uid, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/oc/earn/salary/share", (e) => {
  const uid = require(`${__hooks}/ownerlib.js`).gate(e)
  return e.json(200, require(`${__hooks}/sallib.js`).shareSet(e.app, uid, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/oc/earn/salary/pay", (e) => {
  const uid = require(`${__hooks}/ownerlib.js`).gate(e)
  const b = e.requestInfo().body || {}
  return e.json(200, require(`${__hooks}/sallib.js`).pay(e.app, uid, String(b.week || ""), b.skip, b.reason))
}, $apis.requireAuth("users"))

// ===== 🏠 المرحلة الرابعة (p4lib.js) =====
// تحويل الأرباح لكوينز (المضيف)
routerAdd("POST", "/api/kemet/earn/convert", (e) => {
  return e.json(200, require(`${__hooks}/p4lib.js`).convert(e.app, e.auth, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

// رواتب المشرفين: المالك بيراجع ويصرف للشهر اللي فات
routerAdd("GET", "/api/kemet/oc/earn/salaries", (e) => {
  require(`${__hooks}/ownerlib.js`).gate(e)
  return e.json(200, require(`${__hooks}/p4lib.js`).salaryReview(e.app))
}, $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/oc/earn/salaries/pay", (e) => {
  const uid = require(`${__hooks}/ownerlib.js`).gate(e)
  const b = e.requestInfo().body || {}
  return e.json(200, require(`${__hooks}/p4lib.js`).salaryPay(e.app, uid, String(b.month || ""), b.skip, b.reason))
}, $apis.requireAuth("users"))

// وكلاء الشحن: المالك بيضيف ويشيل (برقم العضو)
routerAdd("GET", "/api/kemet/oc/earn/sellers", (e) => {
  require(`${__hooks}/ownerlib.js`).gate(e)
  return e.json(200, { list: require(`${__hooks}/p4lib.js`).sellerList(e.app) })
}, $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/oc/earn/sellers", (e) => {
  const uid = require(`${__hooks}/ownerlib.js`).gate(e)
  const b = e.requestInfo().body || {}
  return e.json(200, { list: require(`${__hooks}/p4lib.js`).sellerSet(e.app, uid, b.who, !!b.on) })
}, $apis.requireAuth("users"))

// الوكيل نفسه: رصيده + آخر تحويلاته، والتحويل لعضو
routerAdd("GET", "/api/kemet/seller/me", (e) => {
  return e.json(200, { seller: require(`${__hooks}/p4lib.js`).sellerMe(e.app, e.auth.id) })
}, $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/seller/send", (e) => {
  return e.json(200, require(`${__hooks}/p4lib.js`).sellerSend(e.app, e.auth, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))
