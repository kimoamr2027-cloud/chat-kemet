const BOARDS = ["givers", "takers"]
const RULES = {
  givers: [
    [{ kind: "entry", id: "diamond-angel", days: 7 }, { kind: "frame", id: "lg-star", days: 7 }],
    [{ kind: "frame", id: "lg-icedragon", days: 5 }],
    [{ kind: "frame", id: "lg-star", days: 3 }],
  ],
  takers: [
    [{ kind: "frame", id: "lg-amethyst", days: 7 }, { kind: "theme", id: "nile", days: 7 }],
    [{ kind: "frame", id: "lg-star", days: 5 }],
    [{ kind: "frame", id: "lg-amethyst", days: 3 }],
  ],
}
const CONFIG = "arenaprizes"

function config(app) {
  const lib = require(`${__hooks}/lib.js`)
  const record = app.findRecordsByFilter("config", "id = {:id}", "", 1, 0, { id: CONFIG })[0]
  const stored = record ? lib.readJSON(record, "data") || {} : {}
  return { record, enabled: stored.enabled !== false, nextEnd: stored.nextEnd || 0, prizes: stored.prizes || RULES, last: stored.last || null }
}

function save(app, current) {
  const record = current.record || new Record(app.findCollectionByNameOrId("config"))
  if (!current.record) record.set("id", CONFIG)
  record.set("data", { enabled: current.enabled, nextEnd: current.nextEnd, prizes: current.prizes, last: current.last })
  app.save(record)
}

function summary(app, current = config(app)) {
  const R = require(`${__hooks}/rewardslib.js`)
  const rewards = R.catalog(app)
  const prizes = {}
  for (const kind of BOARDS) {
    prizes[kind] = current.prizes[kind].map((row) => row.map((item) => ({
      ...item, name: rewards[item.kind].find((reward) => reward.id === item.id)?.name || item.id,
    })))
  }
  return { enabled: current.enabled, nextEnd: current.nextEnd, prizes, last: current.last }
}

function configure(app, body, now = Date.now()) {
  const lib = require(`${__hooks}/lib.js`)
  const R = require(`${__hooks}/rewardslib.js`)
  const A = require(`${__hooks}/arenalib.js`)
  let result
  app.runInTransaction((tx) => {
    const current = config(tx)
    if (current.enabled && current.nextEnd && current.nextEnd <= now) lib.fail("التوزيع مستني يخلص. جرّب تاني بعد شوية")
    if (typeof body.enabled !== "boolean") lib.fail("راجع حالة التوزيع")
    const prizes = {}
    for (const kind of BOARDS) {
      const board = body.prizes?.[kind]
      if (!Array.isArray(board) || board.length !== 3) lib.fail("حدد جوايز أول ٣ مراكز في كل ترتيب")
      prizes[kind] = board.map((row) => {
        if (!Array.isArray(row) || !row.length || row.length > 2) lib.fail("حدد هدية أو هديتين لكل مركز")
        const clean = R.cleanItems(tx, row)
        if (clean.length !== row.length || clean.some((item, i) => !["entry", "frame", "theme"].includes(item.kind) ||
          item.days !== row[i].days || clean.findIndex((other) => other.kind === item.kind && other.id === item.id) !== i)) lib.fail("راجع القطع ومدتها")
        return clean
      })
    }
    if (!current.enabled && body.enabled) current.nextEnd = A.periodBounds("week", now).end
    if (!body.enabled) current.nextEnd = 0
    current.enabled = body.enabled
    current.prizes = prizes
    save(tx, current)
    result = summary(tx, current)
  })
  return result
}

function run(app, now = Date.now()) {
  const A = require(`${__hooks}/arenalib.js`)
  const R = require(`${__hooks}/rewardslib.js`)
  const current = config(app)
  if (!current.enabled || (current.nextEnd && current.nextEnd > now)) return null
  let result = null
  app.runInTransaction((tx) => {
    const state = config(tx)
    if (!state.enabled) return
    if (!state.nextEnd) {
      state.nextEnd = A.periodBounds("week", now).end
      save(tx, state)
      return
    }
    if (state.nextEnd > now) return
    const week = A.periodBounds("week", state.nextEnd - 1)
    const winners = {}
    for (const kind of BOARDS) {
      winners[kind] = A.ranking(tx, kind, "week", "", week.start).rows.slice(0, 3).map((row) => {
        const prize = state.prizes[kind][row.rank - 1]
        const items = R.cleanItems(tx, prize)
        if (items.length !== prize.length) throw new Error("Arena prize unavailable: " + kind + " " + row.rank)
        const user = tx.findRecordById("users", row.id)
        R.award(tx, user, kind === "givers" ? "arena-wealth" : "arena-charm",
          "arena:" + kind + ":" + week.start + ":" + row.rank, items, false)
        return { id: row.id, name: row.name, rank: row.rank, points: row.points, items }
      })
    }
    result = { ...week, winners }
    state.last = result
    state.nextEnd = A.periodBounds("week", week.end).end
    save(tx, state)
  })
  return result
}

module.exports = { config, summary, configure, run }
