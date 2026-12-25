const CONFIG = "gameeconomy"

function read(app) {
  const M = require(`${__hooks}/minilib.js`)
  const lib = require(`${__hooks}/lib.js`)
  const record = app.findRecordsByFilter("config", "id = {:id}", "", 1, 0, { id: CONFIG })[0]
  const data = record ? lib.readJSON(record, "data") : null
  return { record, data: data || {
    revision: 0,
    wheel: { enabled: true, cost: M.WHEEL_COST, weights: M.WHEEL.map((slot) => slot.w) },
    mora: { enabled: true, maxBet: M.MAX_BET, refundPercent: 0 },
  } }
}

function save(app, input, actor) {
  const M = require(`${__hooks}/minilib.js`)
  const lib = require(`${__hooks}/lib.js`)
  const { wheel, mora } = input || {}
  const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max
  if (!wheel || typeof wheel.enabled !== "boolean" || !integer(wheel.cost, 10, M.MAX_BET)
    || !Array.isArray(wheel.weights) || wheel.weights.length !== M.WHEEL.length
    || wheel.weights.some((weight) => !integer(weight, 0, 100)) || wheel.weights.reduce((a, b) => a + b, 0) !== 100) {
    lib.fail("راجع تمن العجلة. نسب الخانات لازم مجموعها ١٠٠٪")
  }
  if (!mora || typeof mora.enabled !== "boolean" || !integer(mora.maxBet, 10, M.MAX_BET)
    || !integer(mora.refundPercent, 0, 100)) lib.fail("راجع الحد الأقصى ونسبة استرداد الخاسر")
  const wheelTerms = { enabled: wheel.enabled, cost: wheel.cost, weights: wheel.weights }
  const moraTerms = { enabled: mora.enabled, maxBet: mora.maxBet, refundPercent: mora.refundPercent }
  let data
  app.runInTransaction((tx) => {
    const current = read(tx)
    if (input.revision !== current.data.revision) lib.fail("الإعدادات اتغيّرت. حمّلها تاني")
    const record = current.record || new Record(tx.findCollectionByNameOrId("config"))
    if (!current.record) record.set("id", CONFIG)
    data = { revision: current.data.revision + 1, wheel: wheelTerms, mora: moraTerms }
    const currentWheel = current.data.wheel
    const currentMora = current.data.mora
    if (currentWheel.enabled === wheelTerms.enabled && currentWheel.cost === wheelTerms.cost &&
      currentWheel.weights.every((weight, index) => weight === wheelTerms.weights[index]) &&
      currentMora.enabled === moraTerms.enabled && currentMora.maxBet === moraTerms.maxBet &&
      currentMora.refundPercent === moraTerms.refundPercent) {
      data = current.data
      return
    }
    record.set("data", data)
    tx.save(record)
    const audit = new Record(tx.findCollectionByNameOrId("audit"))
    audit.set("actor", actor.id)
    audit.set("actorName", actor.getString("name").slice(0, 40))
    audit.set("kind", "game-economy")
    audit.set("action", "تعديل إعدادات مكسب وخسارة الألعاب")
    audit.set("target", String(data.revision))
    audit.set("detail", { previous: current.data, current: data })
    tx.save(audit)
  })
  return data
}

function payout(bet, refundPercent) {
  const loser = Math.floor(bet * refundPercent / 100)
  return { loser, winner: bet * 2 - loser }
}

function report(app) {
  const rows = arrayOf(new DynamicModel({ game: "", entries: 0, paid: 0, n: 0 }))
  const since = new Date(Date.now() - 7 * 86400000).toISOString().replace("T", " ")
  app.db().newQuery("SELECT game, SUM(bet) AS entries, SUM(win) AS paid, COUNT(*) AS n FROM miniplays WHERE game IN ('wheel', 'mora') AND created >= {:start} GROUP BY game").bind({ start: since }).all(rows)
  return rows.map((row) => ({ game: row.game, entries: row.entries, paid: row.paid, rounds: row.game === "mora" ? row.n / 2 : row.n }))
}

function history(app) {
  const lib = require(`${__hooks}/lib.js`)
  return app.findRecordsByFilter("audit", "kind = 'game-economy'", "-created,-id", 30, 0).map((row) => {
    const detail = lib.readJSON(row, "detail") || {}
    return { id: row.id, actor: row.getString("actorName"), at: row.getString("created"), revision: row.getString("target"), previous: detail.previous || null, current: detail.current || null }
  })
}

module.exports = { read, save, payout, report, history }
