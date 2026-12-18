function totals(app, live) {
  const row = new DynamicModel({ points: 0, gifts: 0 })
  app.db().newQuery(
    "SELECT COALESCE(SUM(price), 0) AS points, COALESCE(SUM(n), 0) AS gifts FROM gifts WHERE room = {:room} AND kind = 'live' AND [[to]] = {:host}"
  ).bind({ room: live.id, host: live.getString("host") }).one(row)
  return { points: row.points, gifts: row.gifts }
}

module.exports = { totals }
