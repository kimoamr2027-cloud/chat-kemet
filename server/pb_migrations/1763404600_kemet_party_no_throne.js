/// <reference path="../pb_data/types.d.ts" />
// 🎉 الحفلات من غير مجلس العرش: اللي قاعدين فيه بينزلوا على كراسي الأعضاء (الملوك القدماء زي ما هي)
migrate((app) => {
  for (const r of app.findRecordsByFilter("voice", "owner != ''", "", 1000, 0)) {
    let seats = null
    try { seats = JSON.parse(r.getString("seats") || "null") } catch (_) {}
    if (!seats || !Array.isArray(seats.center) || !seats.center.length) continue
    seats.ring = Array.isArray(seats.ring) ? seats.ring : []
    const up = seats.center.filter((s) => s && s.uid)
    // صاحب الحفلة الأول
    up.sort((a, b) => (a.uid === r.getString("owner") ? -1 : b.uid === r.getString("owner") ? 1 : 0))
    for (const s of up) {
      const i = seats.ring.findIndex((x) => !x)
      if (i >= 0) seats.ring[i] = s
      else if (seats.ring.length < 20) seats.ring.push(s)
    }
    seats.center = []
    r.set("seats", seats)
    app.save(r)
  }
}, () => {})
