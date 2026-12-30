const ISO = (time) => new Date(time).toISOString().replace("T", " ")

function periodBounds(period, now = Date.now()) {
  const cairo = require(`${__hooks}/cairo.js`)
  const local = cairo.local(now)
  const nextMonth = cairo.dayStart(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1) / cairo.DAY)
  const month = cairo.monthStart(now)
  if (period === "last-month") return { start: cairo.monthStart(month - 1), end: month }
  if (period === "month") return { start: month, end: nextMonth }
  if (period === "yesterday") {
    const today = cairo.todayStart(now)
    return { start: cairo.dayStart(cairo.dayNum(today) - 1), end: today }
  }
  if (period === "week" || period === "last-week") {
    const start = cairo.weekStart(period === "last-week" ? cairo.weekStart(now) - 1 : now)
    return { start, end: cairo.dayStart(cairo.dayNum(start) + 7) }
  }
  return { start: cairo.todayStart(now), end: cairo.dayStart(cairo.dayNum(now) + 1) }
}

const GIFT_WINDOW = "g.created >= {:start} AND g.created < {:end} AND g.price > 0"
const ELIGIBLE_WEEK = `AND ({:weekly} = 0 OR (
  u.guest = 0 AND u.id NOT IN ('kemetbot', 'nefertari')
  AND u.id NOT IN (SELECT value FROM json_each({:admins}))
  AND NOT EXISTS (SELECT 1 FROM bans WHERE id = u.id)
  AND COALESCE(NULLIF(g.[[by]], ''), g.[[from]]) != g.[[to]]
  AND COALESCE(NULLIF(g.[[by]], ''), g.[[from]]) NOT IN (SELECT value FROM json_each({:admins}))
))`
const PEOPLE = {
  givers: `SELECT u.id, u.name, '' AS partner, '' AS partnerName, SUM(g.price) AS points FROM gifts g JOIN users u ON u.id = g.[[from]] WHERE ${GIFT_WINDOW} AND g.[[from]] != '' ${ELIGIBLE_WEEK} GROUP BY u.id`,
  takers: `SELECT u.id, u.name, '' AS partner, '' AS partnerName, SUM(g.price) AS points FROM gifts g JOIN users u ON u.id = g.[[to]] WHERE ${GIFT_WINDOW} ${ELIGIBLE_WEEK} GROUP BY u.id`,
  rooms: `SELECT v.id, v.name, '' AS partner, '' AS partnerName, SUM(g.price) AS points FROM gifts g JOIN voice v ON v.id = g.room WHERE ${GIFT_WINDOW} AND v.locked = 0 AND coalesce(g.kind, '') IN ('', 'voice') GROUP BY v.id`,
  couples: `SELECT u.id, u.name, other.id AS partner, other.name AS partnerName, SUM(g.price) AS points
    FROM gifts g
    JOIN perks p ON p.id = min(g.[[from]], g.[[to]]) AND p.partner = max(g.[[from]], g.[[to]])
    JOIN perks q ON q.id = p.partner AND q.partner = p.id
    JOIN users u ON u.id = p.id JOIN users other ON other.id = q.id
    WHERE ${GIFT_WINDOW}
      AND g.created >= strftime('%Y-%m-%d %H:%M:%fZ', max(p.since, q.since) / 1000.0, 'unixepoch')
      AND coalesce(nullif(p.rel, ''), 'couple') = 'couple' AND coalesce(nullif(q.rel, ''), 'couple') = 'couple'
    GROUP BY u.id, other.id`,
}

function ranking(app, kind, period, uid, now) {
  const bounds = periodBounds(period, now)
  const weekly = (period === "week" || period === "last-week") && (kind === "givers" || kind === "takers")
  const admins = weekly ? require(`${__hooks}/lib.js`).roles(app).admins : []
  const rows = arrayOf(new DynamicModel({ id: "", name: "", partner: "", partnerName: "", points: 0, rank: 0 }))
  app.db().newQuery(`WITH totals AS (${PEOPLE[kind]}),
    positions AS (SELECT *, ROW_NUMBER() OVER (ORDER BY points DESC, id ASC) AS rank FROM totals),
    mine AS (SELECT rank FROM positions WHERE id = {:uid} OR partner = {:uid} LIMIT 1)
    SELECT * FROM positions WHERE rank <= 20 OR rank = (SELECT rank FROM mine) OR rank = (SELECT rank - 1 FROM mine) ORDER BY rank`)
    .bind({ start: ISO(bounds.start), end: ISO(bounds.end), uid: kind === "rooms" ? "" : uid, weekly: weekly ? 1 : 0, admins: JSON.stringify(admins) }).all(rows)
  const plain = rows.map((row) => Object.assign({}, row))
  const mine = kind === "rooms" || !uid ? null : plain.find((row) => row.id === uid || row.partner === uid) || null
  const above = mine ? plain.find((row) => row.rank === mine.rank - 1) : null
  return { ...bounds, rows: plain.filter((row) => row.rank <= 20), mine, above: above ? { points: above.points } : null }
}

function topups(app, period, uid, now) {
  const bounds = periodBounds(period, now)
  const result = new DynamicModel({ egp: 0, coins: 0, count: 0 })
  app.db().newQuery("SELECT COALESCE(SUM(egp), 0) AS egp, COALESCE(SUM(coins), 0) AS coins, COUNT(*) AS count FROM topups WHERE owner = {:uid} AND status = 'approved' AND decided >= {:start} AND decided < {:end}")
    .bind({ ...bounds, uid }).one(result)
  return { ...bounds, ...Object.assign({}, result) }
}

function roomEvent(app, event, uid) {
  const rows = arrayOf(new DynamicModel({ id: "", name: "", points: 0 }))
  app.db().newQuery(`SELECT v.id, v.name, COALESCE(SUM(g.price), 0) AS points FROM voice v
    LEFT JOIN gifts g ON g.room = v.id AND ${GIFT_WINDOW} AND coalesce(g.kind, '') IN ('', 'voice')
    WHERE v.owner = {:uid} AND v.locked = 0 GROUP BY v.id ORDER BY points DESC, v.id LIMIT 20`)
    .bind({ start: ISO(event.at), end: ISO(event.end), uid }).all(rows)
  return { goal: event.goal, rooms: rows.map((row) => Object.assign({}, row)) }
}

module.exports = { ranking, topups, roomEvent, periodBounds, kinds: Object.keys(PEOPLE) }
