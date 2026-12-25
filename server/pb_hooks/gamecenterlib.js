// 🎮 مركز ألعاب كيمت: إعدادات كل لعبة (تشغيل/إيقاف، ترتيب، اسم، صورة، صيانة، إصدار) في config/gamecenter
// اللعبة الجديدة بتتسجل في الواجهة (src/gamecenter/registry.js). هنا بس اللي محتاج حماية من السيرفر
const KNOWN = {
  // luck = اسم اللعبة في lucklib (علشان نقفل اللعب من السيرفر لو اللعبة واقفة أو في صيانة)
  "lucky-gems": { luck: "gems" },
}
// أي لعبة جديدة بتبدأ «واقفة»: الأدمن بس بيشوفها ويجربها (معاينة) لحد ما يشغّلها
const DEF = { on: false, maint: false, order: 100, name: null, icon: "", cat: "", ver: "" }
const ID_RE = /^[a-z0-9-]{2,40}$/

function lib() { return require(`${__hooks}/lib.js`) }
function read(app, id) {
  try { return lib().readJSON(app.findRecordById("config", id), "data") || {} } catch (_) { return {} }
}
function write(app, id, data) {
  let rec = null
  try { rec = app.findRecordById("config", id) } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", id) }
  rec.set("data", data)
  app.save(rec)
}
function cfg(app) {
  const d = read(app, "gamecenter")
  return { games: d.games && typeof d.games === "object" ? d.games : {}, log: Array.isArray(d.log) ? d.log : [] }
}
function gameCfg(c, id) { return Object.assign({}, DEF, c.games[id] || {}) }

// السيرفر بيرفض اللعب لو اللعبة واقفة أو في صيانة (الأدمن يقدر يجرب دايماً)
function check(app, luckGame, admin) {
  if (admin) return
  for (const id in KNOWN) {
    if (KNOWN[id].luck !== luckGame) continue
    const g = gameCfg(cfg(app), id)
    if (g.maint) lib().fail("اللعبة في صيانة دلوقتي، جرب كمان شوية 🛠")
    if (!g.on) lib().fail("اللعبة مش متاحة دلوقتي")
  }
}

const str = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, "").trim().slice(0, n)
function clean(b) {
  const o = {}
  if ("on" in b) o.on = !!b.on
  if ("maint" in b) o.maint = !!b.maint
  if ("order" in b) { const n = parseInt(b.order, 10); o.order = n >= 0 && n <= 9999 ? n : 100 }
  if ("name" in b) {
    const n = b.name && typeof b.name === "object" ? b.name : {}
    const ar = str(n.ar, 40), en = str(n.en, 40)
    o.name = ar || en ? { ar, en } : null
  }
  if ("icon" in b) {
    const ic = str(b.icon, 300)
    // صورة من ملفات الموقع نفسه أو https بس
    if (ic && !/^(games\/[a-z0-9_./-]+\.(webp|png|jpg)|https:\/\/[^\s"'<>]+)$/i.test(ic)) lib().fail("رابط الصورة غلط")
    o.icon = ic
  }
  if ("cat" in b) o.cat = str(b.cat, 20).replace(/[^a-z0-9-]/g, "")
  if ("ver" in b) { const v = str(b.ver, 20); if (v && !/^[0-9]+\.[0-9]+\.[0-9]+$/.test(v)) lib().fail("رقم الإصدار غلط"); o.ver = v }
  return o
}
// الأدمن بيعدّل لعبة. كل تعديل بيتسجل (مين وإمتى وإيه اللي اتغير)
function set(app, uid, name, body) {
  const b = body || {}
  const id = String(b.id || "")
  if (!ID_RE.test(id)) lib().fail("لعبة مش موجودة")
  const ch = clean(b)
  const c = cfg(app)
  const before = gameCfg(c, id)
  c.games[id] = Object.assign({}, c.games[id] || {}, ch)
  const diff = Object.keys(ch).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(ch[k])).map((k) => k + ": " + JSON.stringify(before[k]) + " ← " + JSON.stringify(ch[k]))
  if (diff.length) c.log = [{ t: new Date().toISOString(), uid, name: str(name, 40), id, diff: diff.join(" · ").slice(0, 400) }].concat(c.log).slice(0, 60)
  write(app, "gamecenter", c)
  return c
}

// إحصائيات النهارده من سجل اللعب الموجود (miniplays) + آخر الأخطاء
function stats(app) {
  const t = new Date(require(`${__hooks}/partylib.js`).dayStart()).toISOString().replace("T", " ")
  const out = {}
  for (const id in KNOWN) {
    const rows = arrayOf(new DynamicModel({ n: 0, u: 0, bet: 0, win: 0 }))
    app.db().newQuery("SELECT COUNT(*) AS n, COUNT(DISTINCT uid) AS u, COALESCE(SUM(bet),0) AS bet, COALESCE(SUM(win),0) AS win FROM miniplays WHERE game = {:g} AND created >= {:t}").bind({ g: KNOWN[id].luck, t }).all(rows)
    out[id] = { plays: rows[0].n, players: rows[0].u, bet: rows[0].bet, win: rows[0].win }
  }
  // 🏹 الرامي الذهبي (لعبة مهارة: جولات ولاعبين بس، من غير رهان)
  try {
    const d = read(app, "archer"), day = require(`${__hooks}/cairo.js`).dateStr(), x = d.days && d.days[day]
    out["golden-archer"] = { plays: x ? x.rounds : 0, players: x ? x.players.length : 0 }
  } catch (_) {}
  // 🐧 معركة الجليد
  try {
    const d = read(app, "ice"), day = require(`${__hooks}/cairo.js`).dateStr(), x = d.days && d.days[day]
    out["ice-battle"] = { plays: x ? (x.solo || 0) + (x.online || 0) : 0, players: x ? x.players.length : 0 }
  } catch (_) {}
  // 💣 القنبلة المجنونة
  try {
    const d = read(app, "bomb"), day = require(`${__hooks}/cairo.js`).dateStr(), x = d.days && d.days[day]
    out["crazy-bomb"] = { plays: x ? (x.solo || 0) + (x.online || 0) : 0, players: x ? x.players.length : 0 }
  } catch (_) {}
  return out
}
function errors(app) { const d = read(app, "gamecenter_err"); return Array.isArray(d.list) ? d.list : [] }
function addError(app, uid, b) {
  const id = str(b.id, 40), msg = str(b.msg, 300)
  if (!ID_RE.test(id) || !msg) return
  const list = errors(app)
  // نفس العضو مايبعتش أكتر من ١٠ أخطاء في الساعة
  const hr = Date.now() - 3600 * 1000
  if (list.filter((x) => x.uid === uid && Date.parse(x.t) > hr).length >= 10) return
  write(app, "gamecenter_err", { list: [{ t: new Date().toISOString(), uid, id, ver: str(b.ver, 20), msg, ua: str(b.ua, 120) }].concat(list).slice(0, 100) })
}

module.exports = { KNOWN, DEF, cfg, gameCfg, check, set, stats, errors, addError }
