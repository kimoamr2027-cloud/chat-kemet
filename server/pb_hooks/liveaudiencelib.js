function measure(previous, participants, host, guests, now) {
  const guestIds = new Set(guests.map((guest) => guest.uid))
  const audience = participants.filter((participant) => participant.identity !== host && !guestIds.has(participant.identity) && !participant.permission?.hidden).length
  const bucket = Math.floor(now / 60000)
  if (previous?.bucket === bucket) return { audience, stats: previous }
  const publisher = participants.find((participant) => participant.identity === host)
  const active = Boolean(publisher?.tracks?.some((track) => !track.muted && ["CAMERA", "MICROPHONE", "SCREEN_SHARE", 1, 2, 3].includes(track.source)))
  const stats = {
    bucket,
    samples: (previous?.samples || 0) + 1,
    total: (previous?.total || 0) + audience,
    peak: Math.max(previous?.peak || 0, audience),
    hostSamples: (previous?.hostSamples || 0) + (active ? 1 : 0),
  }
  return { audience, stats }
}

function progression(value, step) {
  const units = Math.max(0, Math.floor(value || 0))
  const level = Math.min(60, Math.floor(units / step))
  return { level, units, next: level < 60 ? (level + 1) * step : null }
}

function levels(app, host, viewer) {
  const hostResult = new DynamicModel({ units: 0 })
  const supporterResult = new DynamicModel({ units: 0 })
  app.db().newQuery("SELECT COALESCE(SUM(CASE WHEN json_valid(audienceStats) THEN json_extract(audienceStats, '$.hostSamples') ELSE 0 END), 0) AS units FROM lives WHERE host = {:host}")
    .bind({ host }).one(hostResult)
  app.db().newQuery("SELECT COUNT(DISTINCT room) AS units FROM gifts WHERE kind = 'live' AND [[by]] = {:viewer}")
    .bind({ viewer }).one(supporterResult)
  return { host: progression(hostResult.units, 10), supporter: progression(supporterResult.units, 5) }
}

module.exports = { measure, progression, levels }
