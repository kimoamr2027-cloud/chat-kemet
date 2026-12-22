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
  dice: { name: "🎲 الزهر", base: 83.3 },
}
const KEYS = Object.keys(GAMES)
const MIN_PAY = 50
// علشان الألعاب ماتخسّرش التطبيق: أقصى نسبة بتخلّي اللي بيرجع للاعب ٩٨٪ بالكتير
const maxPay = (k) => Math.floor((98 / GAMES[k].base) * 100)
const DEF = () => { const g = {}; KEYS.forEach((k) => { g[k] = { enabled: true, pay: 100 } }); return { revision: 0, games: g } }

function lib() { return require(`${__hooks}/lib.js`) }
function read(app) {
  let record = null, data = null
  try { record = app.findRecordById("config", CONFIG); data = lib().readJSON(record, "data") } catch (_) { record = null }
  const d = DEF()
  if (data && data.games) KEYS.forEach((k) => { if (data.games[k]) d.games[k] = Object.assign({}, d.games[k], data.games[k]) })
  d.revision = data && Number.isInteger(data.revision) ? data.revision : 0
  return { record, data: d }
}
function terms(app, k) { return read(app).data.games[k] || { enabled: true, pay: 100 } }
// المكسب بعد النسبة (تقريب لتحت)
const scale = (amount, pay) => (pay === 100 ? amount : Math.floor(amount * pay / 100))

function save(app, input, actor) {
  const b = input || {}
  const games = b.games || {}
  const out = {}
  KEYS.forEach((k) => {
    const g = games[k]
    if (!g || typeof g.enabled !== "boolean" || !Number.isInteger(g.pay) || g.pay < MIN_PAY || g.pay > maxPay(k)) {
      lib().fail(`راجع ${GAMES[k].name}: النسبة من ${MIN_PAY}٪ لـ ${maxPay(k)}٪`)
    }
    out[k] = { enabled: g.enabled, pay: g.pay }
  })
  let data
  app.runInTransaction((tx) => {
    const cur = read(tx)
    if (b.revision !== cur.data.revision) lib().fail("الإعدادات اتغيّرت. حمّلها تاني")
    if (JSON.stringify(cur.data.games) === JSON.stringify(out)) { data = cur.data; return }
    data = { revision: cur.data.revision + 1, games: out }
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
function history(app) {
  return app.findRecordsByFilter("audit", "kind = 'luck-economy'", "-created,-id", 30, 0).map((r) => {
    const d = lib().readJSON(r, "detail") || {}
    return { id: r.id, actor: r.getString("actorName"), at: r.getString("created"), revision: r.getString("target"), previous: d.previous || null, current: d.current || null }
  })
}
function meta() {
  const m = {}
  KEYS.forEach((k) => { m[k] = { name: GAMES[k].name, base: GAMES[k].base, min: MIN_PAY, max: maxPay(k) } })
  return m
}

module.exports = { GAMES, KEYS, read, terms, scale, save, report, history, meta, maxPay }
