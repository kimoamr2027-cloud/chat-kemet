// 🎲 إعدادات ملك النرد من اللوحة: مدة الجولة، قيم الرهان، والرصيد اللي اللاعب بيبدأ بيه
// الرصيد ترفيهي مجاني على جهاز اللاعب، مالوش أي علاقة بالكوينز. قوانين اللعبة والمكاسب (×2، ×70...) ثابتة ومش هنا
// مفيش أي إعداد بيأثر على النتيجة: النرد عشوائي عادل دايماً
const CONFIG = "dicecfg"
const HISTORY = 10
const DEF = () => ({ rev: 0, on: true, openSec: 35, chips: [1000, 5000, 10000, 50000], start: 100000 })
const NAMES = { on: "اللعبة شغالة", openSec: "وقت التوقع", chips: "قيم الرهان", start: "الرصيد اللي بيبدأ بيه" }
const HARD = { openSec: [15, 120], start: [10000, 1000000] }
const CHIP = [100, 1000000]

function raw(app) { try { return require(`${__hooks}/lib.js`).readJSON(app.findRecordById("config", CONFIG), "data") } catch (_) { return null } }
function cfg(app) { const d = raw(app); return d && d.cfg ? Object.assign(DEF(), d.cfg) : DEF() }
function pub(app) { const c = cfg(app); const o = Object.assign({}, c); delete o.rev; return o }

function save(app, actor, b, restore) {
  const lib = require(`${__hooks}/lib.js`)
  let next
  app.runInTransaction((tx) => {
    const d = raw(tx) || {}
    const c = d.cfg ? Object.assign(DEF(), d.cfg) : DEF()
    if (b.rev !== c.rev) lib.fail("الإعدادات اتغيّرت من حد تاني. حمّلها تاني")
    const input = restore ? DEF() : b
    const v = Object.assign({}, c)
    if (input.on != null) { if (typeof input.on !== "boolean") lib.fail(NAMES.on + ": أيوه أو لأ"); v.on = input.on }
    for (const k in HARD) {
      if (input[k] == null) continue
      const x = input[k]
      if (!Number.isInteger(x) || x < HARD[k][0] || x > HARD[k][1]) lib.fail(`${NAMES[k]}: من ${HARD[k][0]} لـ ${HARD[k][1]}`)
      v[k] = x
    }
    if (input.chips != null) {
      const x = input.chips
      if (!Array.isArray(x) || x.length < 2 || x.length > 6) lib.fail(NAMES.chips + ": من ٢ لـ ٦ قيم")
      const clean = []
      for (const n of x) {
        if (!Number.isInteger(n) || n < CHIP[0] || n > CHIP[1]) lib.fail(`${NAMES.chips}: كل قيمة من ${CHIP[0]} لـ ${CHIP[1]}`)
        if (clean.indexOf(n) < 0) clean.push(n)
      }
      if (clean.length < 2) lib.fail(NAMES.chips + ": محتاج قيمتين مختلفتين على الأقل")
      clean.sort((p, q) => p - q)
      v.chips = clean
    }
    if (v.chips[0] > v.start) lib.fail("أصغر رهان لازم يبقى أقل من الرصيد اللي بيبدأ بيه")
    const strip = (x) => { const y = Object.assign({}, x); delete y.rev; return JSON.stringify(y) }
    if (strip(v) === strip(c)) { next = c; return }
    next = Object.assign({}, v, { rev: c.rev + 1 })
    const history = [{ cfg: c, at: new Date().toISOString(), by: actor.getString("name").slice(0, 40) }].concat(d.history || []).slice(0, HISTORY)
    let rec = null
    try { rec = tx.findRecordById("config", CONFIG) } catch (_) {}
    if (!rec) { rec = new Record(tx.findCollectionByNameOrId("config")); rec.set("id", CONFIG) }
    rec.set("data", { cfg: next, history })
    tx.save(rec)
    const a = new Record(tx.findCollectionByNameOrId("audit"))
    a.set("actor", actor.id); a.set("actorName", actor.getString("name").slice(0, 40)); a.set("kind", "dice")
    a.set("action", restore ? "رجوع إعدادات ملك النرد للأصلية" : "تعديل إعدادات ملك النرد")
    a.set("target", String(next.rev))
    a.set("detail", { previous: c, current: next, changed: Object.keys(next).filter((k) => k !== "rev" && JSON.stringify(next[k]) !== JSON.stringify(c[k])) })
    tx.save(a)
  })
  return next
}

function changes(app) {
  return app.findRecordsByFilter("audit", "kind = 'dice'", "-created,-id", 20, 0).map((r) => {
    let d = {}; try { d = JSON.parse(r.getString("detail")) || {} } catch (_) {}
    return { id: r.id, by: r.getString("actorName"), at: r.getString("created"), action: r.getString("action"), changed: d.changed || [] }
  })
}

module.exports = { CONFIG, DEF, NAMES, HARD, CHIP, cfg, pub, save, changes }
