// 💰✨ مستوى الثروة والسحر: الإدارة بتحدد كام كوينز لكل مستوى في كل شريحة (١–٩، ١٠–١٩، ...، ١٤٠–١٥٠)
// - من غير ما الإدارة تحفظ: نفس الحسبة القديمة بالظبط (محدش مستواه بيتغير)
// - الثروة: من كل الكوينز اللي العضو بيصرفها (زي الأول) أو من الهدايا اللي بيبعتها بس (لما يدعم)
// - السحر: من قيمة الهدايا اللي بتوصله من أعضاء تانيين
// مجرد أرقام عرض: مفيش أي كوينز بتتصرف أو بتتدفع هنا
const MAX = 150
const BANDS = 15 // ١–٩ ثم ١٠–١٩ ... ١٤٠–١٤٩ (وبعدها ١٥٠ آخر مستوى)
const oldXp = (L) => 100 * (L - 1) * (L - 1)
// أرقام تبدأ بيها اللوحة: بتطلع نفس حدود الشرايح بتاعة الحسبة القديمة
function defaultBands() {
  const out = []
  for (let b = 0; b < BANDS; b++) {
    const from = b === 0 ? 1 : b * 10, to = (b + 1) * 10
    out.push(Math.round((oldXp(to) - oldXp(from)) / (to - from)))
  }
  return out
}
const DEF = { rev: 0, custom: false, wealthFrom: "spent", wealth: defaultBands(), charm: defaultBands() }
const LIMIT = { lo: 1, hi: 100000000 }

function cfg(app) {
  const st = app.store().get("trackcfg")
  if (st && Date.now() - st.at < 30000) return st.v
  let d = {}
  try { d = JSON.parse(app.findRecordById("config", "trackcfg").getString("data") || "{}") || {} } catch (_) {}
  const v = Object.assign({}, DEF, d.cfg || {})
  app.store().set("trackcfg", { at: Date.now(), v })
  return v
}
// النقط اللي محتاجها علشان توصل مستوى L
function xpFor(c, track, L) {
  L = Math.max(1, Math.min(MAX, L))
  if (!c.custom) return oldXp(L)
  const bands = c[track] || DEF[track]
  let xp = 0
  for (let lv = 1; lv < L; lv++) xp += bands[Math.min(BANDS - 1, Math.floor(lv / 10))]
  return xp
}
function levelOf(c, track, pts) {
  pts = Math.max(0, pts || 0)
  if (!c.custom) return Math.min(MAX, Math.floor(Math.sqrt(pts / 100)) + 1)
  const bands = c[track] || DEF[track]
  let lv = 1, need = 0
  while (lv < MAX) { need += bands[Math.min(BANDS - 1, Math.floor(lv / 10))]; if (pts < need) break; lv++ }
  return lv
}
function points(app, uid, c) {
  c = c || cfg(app)
  const m = new DynamicModel({ wealth: 0, charm: 0 })
  const wealthSql = c.wealthFrom === "gifts"
    ? `(SELECT COALESCE(SUM(price), 0) FROM gifts WHERE "by" = {:uid} AND "to" != {:uid} AND price > 0)`
    : `(SELECT COALESCE(SUM(-amount), 0) FROM coinlog WHERE owner = {:uid} AND amount < 0)`
  app.db().newQuery(`SELECT ${wealthSql} AS wealth,
      (SELECT COALESCE(SUM(price), 0) FROM gifts WHERE "to" = {:uid} AND COALESCE(NULLIF("by", ''), "from", '') != {:uid} AND price > 0) AS charm`).bind({ uid }).one(m)
  return { wealth: m.wealth, charm: m.charm, wealthLevel: levelOf(c, "wealth", m.wealth), charmLevel: levelOf(c, "charm", m.charm) }
}
// للعرض في البروفايل: بداية المستوى الحالي والمستوى الجاي
function progress(c, track, pts) {
  const lv = levelOf(c, track, pts)
  return { level: lv, from: xpFor(c, track, lv), next: xpFor(c, track, Math.min(MAX, lv + 1)) }
}
function pub(c) { return { custom: !!c.custom, wealthFrom: c.wealthFrom, wealth: c.wealth, charm: c.charm, max: MAX } }

function cleanBands(raw, cur) {
  if (!Array.isArray(raw) || raw.length !== BANDS) throw new BadRequestError("لازم ١٥ رقم لكل مستوى")
  const out = raw.map((x) => parseInt(x, 10))
  for (const n of out) if (!(n >= LIMIT.lo && n <= LIMIT.hi)) throw new BadRequestError("كل رقم لازم يكون من ١ لـ ١٠٠ مليون")
  return out
}
function save(app, b) {
  const cur = cfg(app)
  if (b.rev !== undefined && parseInt(b.rev, 10) !== cur.rev) throw new BadRequestError("حد تاني عدّل الإعدادات دلوقتي. حدّث الصفحة.")
  let next
  if (b.reset) next = Object.assign({}, DEF, { rev: cur.rev + 1 })
  else next = {
    rev: cur.rev + 1,
    custom: true,
    wealthFrom: b.wealthFrom === "gifts" ? "gifts" : "spent",
    wealth: cleanBands(b.wealth, cur.wealth),
    charm: cleanBands(b.charm, cur.charm),
  }
  let r
  try { r = app.findRecordById("config", "trackcfg") } catch (_) { r = new Record(app.findCollectionByNameOrId("config")); r.set("id", "trackcfg") }
  r.set("data", { cfg: next })
  app.save(r)
  app.store().remove("trackcfg")
  return next
}

module.exports = { MAX, BANDS, DEF, defaultBands, cfg, xpFor, levelOf, points, progress, pub, save }
