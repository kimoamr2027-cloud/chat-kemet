// 📊 مكسب وخسارة ألعاب الحظ (والزهر): تشغيل/إيقاف + «نسبة المكسب» لكل لعبة
// نسبة المكسب = نسبة من المضاعفات الأصلية للعبة. ١٠٠٪ = اللعبة زي ما هي من غير أي تغيير
// مثال: ٩٠٪ → أي مكسب بيتصرف ٩٠٪ منه. الفرص نفسها (احتمال الكسب) ماتتغيرش
// الإعدادات في config/luckeconomy، وكل تعديل بيتسجل في سجل التدقيق (audit) بمين وإمتى وقبل/بعد
const CONFIG = "luckeconomy"
// base = اللاعب بيرجعله كام ٪ من الرهان على المدى الطويل لما النسبة ١٠٠٪ (محسوبة من قوانين كل لعبة)
const GAMES = {
  chariot: { name: "🏇 سباق العربات", base: 90 },
  number: { name: "🔢 رقم الحظ", base: 90.1 },
  horus: { name: "🦅 حورس ولا أنوبيس", base: 96.2 },
  lion: { name: "🦁 عجلة الأسد", base: 90.4 },
  roulette: { name: "🎯 روليت كيمت", base: 97.3 },
  slots: { name: "🎰 سلوت الكنوز", base: 86.4 },
  fish: { name: "🐟 صيد النيل", base: 90 },
  gems: { name: "💎 لاكي جيمز", base: 85.4 },
  fruit: { name: "🍇 فروت رويال", base: 92.3 },
  dice: { name: "🎲 الزهر", base: 83.3 },
}
const KEYS = Object.keys(GAMES)
const MIN_PAY = 50
// علشان الألعاب ماتخسّرش التطبيق: أقصى نسبة بتخلّي اللي بيرجع للاعب ٩٨٪ بالكتير
// لاكي جيمز: النسبة الأساسية بتتحسب من إعدادات اللوحة (gemslib.js) لو اتعدّلت
function baseOf(k, app) {
  if (k === "gems" && app) { try { const G = require(`${__hooks}/gemslib.js`); return G.rtp(G.cur(app)) } catch (_) {} }
  return GAMES[k].base
}
const maxPay = (k, app) => Math.floor((98 / baseOf(k, app)) * 100)
// ⏰ ساعة الحظ: وقت ثابت بتوقيت مصر النسبة فيه بتبقى أعلى (أو أقل) للألعاب المختارة، وبعدها بترجع لوحدها
// days: أيام الأسبوع (0=الحد … 6=السبت)، فاضية = كل يوم. from/to بالدقايق من ١٢ بالليل، ولو to أصغر من from يبقى بتعدّي نص الليل
// maxWin: أقصى مكسب في اللفة الواحدة (0 = من غير حد). alerts: تنبيه للمالك لو لعبة صرفت النهارده أكتر من المتوقع بكتير
const HAPPY_DEF = () => ({ enabled: false, days: [], from: 21 * 60, to: 23 * 60, pay: 110, games: [] })
const DEF = () => { const g = {}; KEYS.forEach((k) => { g[k] = { enabled: true, pay: 100 } }); return { revision: 0, games: g, happy: HAPPY_DEF(), maxWin: 0, winTo: "coins", rake: 10 } }
// 🪙 winTo: مكسب ألعاب الحظ وهدية الحظ بيرجع «coins» (كوينز عادية زي باقي التطبيقات) أو «lucky» (كوينز حظ للهدايا بس، ومابتدّيش المضيف أرباح)
// 🎲 rake: نسبة التطبيق من حصالة ألعاب الترابيزة (لودو/دومينو/...) — الفايز بياخد الباقي
const RAKE_MAX = 20
const MAXWIN_MAX = 1000000
// تنبيه: لو اللعبة رجّعت النهارده أكتر من المتوقع بـ ٢٠ نقطة (بعد ٥٠٠٠ كوين رهان على الأقل)، أو التطبيق خسر فيها أكتر من ٢٠ ألف
const ALERT_MIN_BET = 5000, ALERT_POINTS = 20, ALERT_LOSS = 20000

function lib() { return require(`${__hooks}/lib.js`) }
function read(app) {
  let record = null, data = null
  try { record = app.findRecordById("config", CONFIG); data = lib().readJSON(record, "data") } catch (_) { record = null }
  const d = DEF()
  if (data && data.games) KEYS.forEach((k) => { if (data.games[k]) d.games[k] = Object.assign({}, d.games[k], data.games[k]) })
  if (data && data.happy) d.happy = Object.assign(HAPPY_DEF(), data.happy)
  if (data && Number.isInteger(data.maxWin)) d.maxWin = data.maxWin
  if (data && (data.winTo === "coins" || data.winTo === "lucky")) d.winTo = data.winTo
  if (data && Number.isInteger(data.rake) && data.rake >= 0 && data.rake <= RAKE_MAX) d.rake = data.rake
  d.revision = data && Number.isInteger(data.revision) ? data.revision : 0
  return { record, data: d }
}
function cairo() { return require(`${__hooks}/cairo.js`) }
// حالة ساعة الحظ في لحظة معينة: شغالة؟ بتخلص إمتى؟ اللي جاية إمتى؟
function happyAt(h, ms) {
  if (ms == null) ms = Date.now()
  const out = { on: false, until: 0, next: 0 }
  if (!h || !h.enabled || h.from === h.to) return out
  const C = cairo()
  const dayOk = (dow) => !h.days.length || h.days.indexOf(dow) >= 0
  const today = C.dayNum(ms)
  const dowOf = (d) => new Date(d * C.DAY).getUTCDay()
  const wrap = h.to < h.from
  // بنبص على امبارح والنهارده (علشان الساعة اللي بتعدّي نص الليل) وبعدها ٨ أيام قدام
  for (let i = -1; i <= 8; i++) {
    const d = today + i
    if (!dayOk(dowOf(d))) continue
    const start = C.dayStart(d) + h.from * 60000
    const end = C.dayStart(wrap ? d + 1 : d) + h.to * 60000
    if (ms >= start && ms < end) { out.on = true; out.until = end }
    else if (start > ms && !out.next) out.next = start
    if (out.on && out.next) break
  }
  return out
}
function terms(app, k, ms) {
  const d = read(app).data
  const g = Object.assign({ enabled: true, pay: 100 }, d.games[k] || {})
  const h = d.happy
  const happy = happyAt(h, ms).on && (!h.games.length || h.games.indexOf(k) >= 0)
  if (happy) g.pay = Math.min(h.pay, maxPay(k, app))
  g.happy = happy
  g.maxWin = d.maxWin || 0
  return g
}
// المكسب النهائي: النسبة الأول، وبعدين الحد الأقصى للفة
function final(amount, t) {
  let v = scale(amount, t.pay)
  if (t.maxWin > 0 && v > t.maxWin) v = t.maxWin
  return v
}
// المكسب بعد النسبة (تقريب لتحت)
const scale = (amount, pay) => (pay === 100 ? amount : Math.floor(amount * pay / 100))

function save(app, input, actor) {
  const b = input || {}
  const games = b.games || {}
  const out = {}
  KEYS.forEach((k) => {
    const g = games[k]
    if (!g || typeof g.enabled !== "boolean" || !Number.isInteger(g.pay) || g.pay < MIN_PAY || g.pay > maxPay(k, app)) {
      lib().fail(`راجع ${GAMES[k].name}: النسبة من ${MIN_PAY}٪ لـ ${maxPay(k, app)}٪`)
    }
    out[k] = { enabled: g.enabled, pay: g.pay }
  })
  const h = b.happy || {}
  const minute = (v) => Number.isInteger(v) && v >= 0 && v < 1440
  if (typeof h.enabled !== "boolean" || !minute(h.from) || !minute(h.to) || (h.enabled && h.from === h.to)
    || !Array.isArray(h.days) || h.days.some((x) => !Number.isInteger(x) || x < 0 || x > 6)
    || !Array.isArray(h.games) || h.games.some((x) => KEYS.indexOf(x) < 0)
    || !Number.isInteger(h.pay) || h.pay < MIN_PAY || h.pay > Math.max.apply(null, KEYS.map((k) => maxPay(k, app)))) {
    lib().fail("راجع ساعة الحظ: الوقت والأيام والنسبة")
  }
  const happy = { enabled: h.enabled, days: h.days.filter((x, i, a) => a.indexOf(x) === i).sort(), from: h.from, to: h.to, pay: h.pay, games: h.games.filter((x, i, a) => a.indexOf(x) === i) }
  const maxWin = b.maxWin
  if (!Number.isInteger(maxWin) || maxWin < 0 || maxWin > MAXWIN_MAX || (maxWin > 0 && maxWin < 100)) lib().fail("أقصى مكسب في اللفة: ٠ (من غير حد) أو من ١٠٠ لـ مليون")
  const winTo = b.winTo === "lucky" ? "lucky" : b.winTo === "coins" ? "coins" : null
  if (!winTo) lib().fail("اختار المكسب بيرجع إيه")
  const rake = b.rake
  if (!Number.isInteger(rake) || rake < 0 || rake > RAKE_MAX) lib().fail("نسبة التطبيق من الترابيزات من ٠ لـ " + RAKE_MAX + "٪")
  let data
  app.runInTransaction((tx) => {
    const cur = read(tx)
    if (b.revision !== cur.data.revision) lib().fail("الإعدادات اتغيّرت. حمّلها تاني")
    const next = { games: out, happy, maxWin, winTo, rake }
    if (JSON.stringify({ games: cur.data.games, happy: cur.data.happy, maxWin: cur.data.maxWin, winTo: cur.data.winTo, rake: cur.data.rake }) === JSON.stringify(next)) { data = cur.data; return }
    data = Object.assign({ revision: cur.data.revision + 1 }, next)
    const rec = cur.record || new Record(tx.findCollectionByNameOrId("config"))
    if (!cur.record) rec.set("id", CONFIG)
    rec.set("data", data)
    tx.save(rec)
    const a = new Record(tx.findCollectionByNameOrId("audit"))
    a.set("actor", actor.id)
    a.set("actorName", actor.getString("name").slice(0, 40))
    a.set("kind", "luck-economy")
    a.set("action", "تعديل مكسب وخسارة ألعاب الحظ")
    a.set("target", String(data.revision))
    a.set("detail", { previous: cur.data, current: data })
    tx.save(a)
  })
  return data
}

// آخر ٧ أيام من سجل اللعب الموجود
function report(app) {
  const rows = arrayOf(new DynamicModel({ game: "", entries: 0, paid: 0, n: 0, u: 0 }))
  const since = new Date(Date.now() - 7 * 86400000).toISOString().replace("T", " ")
  app.db().newQuery("SELECT game, COALESCE(SUM(bet),0) AS entries, COALESCE(SUM(win),0) AS paid, COUNT(*) AS n, COUNT(DISTINCT uid) AS u FROM miniplays WHERE game IN ('" + KEYS.join("','") + "') AND created >= {:s} GROUP BY game").bind({ s: since }).all(rows)
  return rows.map((r) => ({ game: r.game, entries: r.entries, paid: r.paid, rounds: r.n, players: r.u }))
}
// تنبيهات النهارده (بتوقيت مصر) للمالك
function alerts(app) {
  const d = read(app).data
  const rows = arrayOf(new DynamicModel({ game: "", entries: 0, paid: 0 }))
  const since = new Date(cairo().todayStart()).toISOString().replace("T", " ")
  app.db().newQuery("SELECT game, COALESCE(SUM(bet),0) AS entries, COALESCE(SUM(win),0) AS paid FROM miniplays WHERE game IN ('" + KEYS.join("','") + "') AND created >= {:s} GROUP BY game").bind({ s: since }).all(rows)
  const out = []
  rows.forEach((r) => {
    if (!r.entries) return
    const actual = r.paid / r.entries * 100
    const expected = baseOf(r.game, app) * d.games[r.game].pay / 100
    const loss = r.paid - r.entries
    if (loss > ALERT_LOSS || (r.entries >= ALERT_MIN_BET && actual > expected + ALERT_POINTS)) {
      out.push({ game: r.game, entries: r.entries, paid: r.paid, actual: Math.round(actual * 10) / 10, expected: Math.round(expected * 10) / 10, loss })
    }
  })
  return out
}
// مقارنة آخر ٧ أيام: اللعب جوه ساعة الحظ وبرّاها (من علامة h في سجل اللعب)
function happyCompare(app) {
  const rows = arrayOf(new DynamicModel({ h: 0, entries: 0, paid: 0, n: 0 }))
  const since = new Date(Date.now() - 7 * 86400000).toISOString().replace("T", " ")
  app.db().newQuery("SELECT CASE WHEN json_extract(detail,'$.h') = 1 THEN 1 ELSE 0 END AS h, COALESCE(SUM(bet),0) AS entries, COALESCE(SUM(win),0) AS paid, COUNT(*) AS n FROM miniplays WHERE game IN ('" + KEYS.join("','") + "') AND created >= {:s} GROUP BY 1").bind({ s: since }).all(rows)
  const out = { in: { entries: 0, paid: 0, rounds: 0 }, out: { entries: 0, paid: 0, rounds: 0 } }
  rows.forEach((r) => { out[r.h ? "in" : "out"] = { entries: r.entries, paid: r.paid, rounds: r.n } })
  return out
}
// للأعضاء: ساعة الحظ شغالة ولا لأ (من غير أي إعدادات تانية)
function happyPublic(app) {
  const h = read(app).data.happy
  const s = happyAt(h)
  if (!h.enabled) return { on: false }
  return { on: s.on, until: s.until, next: s.next, pay: h.pay, games: h.games }
}
function history(app) {
  return app.findRecordsByFilter("audit", "kind = 'luck-economy'", "-created,-id", 30, 0).map((r) => {
    const d = lib().readJSON(r, "detail") || {}
    return { id: r.id, actor: r.getString("actorName"), at: r.getString("created"), revision: r.getString("target"), previous: d.previous || null, current: d.current || null }
  })
}
function meta(app) {
  const m = {}
  KEYS.forEach((k) => { m[k] = { name: GAMES[k].name, base: Math.round(baseOf(k, app) * 10) / 10, min: MIN_PAY, max: maxPay(k, app) } })
  return m
}

module.exports = { GAMES, KEYS, baseOf, read, terms, scale, final, happyAt, happyPublic, happyCompare, alerts, save, report, history, meta, maxPay, MAXWIN_MAX }
