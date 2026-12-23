/// <reference path="../pb_data/types.d.ts" />
// 💎 سياسة الأرباح — المرحلة الأولى (حساب وعرض بس، مفيش سحب)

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
  app.db().newQuery("SELECT uid, SUM(amount) AS n FROM earnings WHERE month = {:m} GROUP BY uid ORDER BY n DESC LIMIT 10").bind({ m: month }).all(top)
  const all = E.sumQ(app, "SELECT COALESCE(SUM(amount),0) AS n FROM earnings")
  const history = app.findRecordsByFilter("audit", "kind = 'earn'", "-created", 15, 0).map((r) => ({ action: r.getString("action"), by: r.getString("actorName"), created: r.getString("created") }))
  return e.json(200, {
    schema: E.SCHEMA, presets: E.PRESETS, tiers: E.AGENT_TIERS, notice: E.NOTICE_DAYS,
    cfg: st.cfg, v: st.v, pending: st.pending,
    stats: { month, byKind: byKind.map((k) => ({ kind: k.kind, n: k.n, base: k.base, c: k.c })), all, top: top.map((t) => ({ uid: t.uid, name: ol.nameOf(app, t.uid), n: t.n })) },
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
  if (!(P.on || s.total > 0)) return e.json(200, { show: false })
  const recent = app.findRecordsByFilter("earnings", "uid = {:u}", "-created", 30, 0, { u: me }).map((r) => {
    let from = ""
    try { from = app.findRecordById("gifts", r.getString("gift")).getString("fromName") } catch (_) {}
    return { amount: r.getInt("amount"), kind: r.getString("kind"), pct: r.getFloat("pct"), base: r.getInt("base"), from, avail: r.getInt("avail"), created: r.getString("created") }
  })
  // الإعلان: التغييرات اللي تهم المضيف بس (من غير اسم اللي عملها)
  const pend = st.pending ? { at: st.pending.at, reason: st.pending.reason, changes: (st.pending.changes || []).filter((c) => c.live).map((c) => ({ q: c.q, from: c.from, to: c.to })) } : null
  return e.json(200, Object.assign({
    show: true, on: P.on, eligible, agency,
    hostPct: P.hostPct, video: P.video, free: P.free, holdDays: P.holdDays, who: P.who,
    rate: P.rate, currency: P.currency, usdRate: P.usdRate,
    recent, pending: pend && pend.changes.length ? pend : null,
  }, s))
}, $apis.requireAuth("users"))
