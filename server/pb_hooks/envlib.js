// 🧧 ظروف العيدية: المبالغ والتقسيم والرجوع
const SR = require(`${__hooks}/securerand.js`) // عشوائية آمنة (crypto) بدل Math.random
const TOTALS = [1000, 2000, 5000, 10000, 20000]
const COUNTS = [5, 10, 20]
const LIFE = 5 * 60000 // الظرف بيفضل مفتوح ٥ دقايق
const MAX_OPEN = 3

// تقسيم عشوائي: كل واحد ليه على الأقل ٣٠٪ من المتوسط، والباقي عشوائي — والمجموع بالظبط = المبلغ
function split(total, n) {
  const min = Math.max(1, Math.floor((total / n) * 0.3))
  const ws = []
  for (let i = 0; i < n; i++) ws.push(SR.random() + 0.05)
  const sum = ws.reduce((a, b) => a + b, 0)
  const rest = total - min * n
  const out = ws.map((w) => min + Math.floor((rest * w) / sum))
  let diff = total - out.reduce((a, b) => a + b, 0)
  for (let i = 0; diff > 0; i = (i + 1) % n, diff--) out[i]++
  // نخلطهم علشان مين ياخد الأكبر يبقى صدفة
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(SR.random() * (i + 1)); const t = out[i]; out[i] = out[j]; out[j] = t }
  return out
}
function openIn(app, room) {
  return app.countRecords("envelopes", $dbx.exp("room = {:r} AND done = false AND expires > {:t}", { r: room, t: Date.now() }))
}
// الظروف اللي وقتها خلص: نقفلها ونرجّع الباقي لصاحبها (كوينز عادية زي ما دفعها)
function sweep(app) {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  let list = []
  try { list = app.findRecordsByFilter("envelopes", "done = false && expires < {:t}", "", 50, 0, { t: Date.now() }) } catch (_) { return }
  for (const r0 of list) {
    try {
      app.runInTransaction((tx) => {
        const r = tx.findRecordById("envelopes", r0.id)
        if (r.getBool("done")) return
        const pool = lib.readJSON(r, "pool") || []
        const back = pool.reduce((a, b) => a + b, 0)
        r.set("pool", []); r.set("left", 0); r.set("done", true)
        tx.save(r)
        if (back > 0 && !lib.isAdmin(tx, r.getString("from"))) g.addCoins(tx, r.getString("from"), back, "envelope", "💌 رجعلك الباقي من ظرف العيدية")
      })
    } catch (_) {}
  }
}
module.exports = { TOTALS, COUNTS, LIFE, MAX_OPEN, split, openIn, sweep }
