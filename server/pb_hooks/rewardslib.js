// 🎁 الترحيب والمكافآت: الإعدادات (config «rewards») + إدّي قطع لأيام لعضو
// ⚠️ مفيش كوينز خالص هنا: القطع بتتكتب في حقيبة العضو (perks) لمدة أيام، ومفيش أي خصم أو إضافة للمحفظة
const DAY = 86400000
const KINDS = ["frame", "entry", "wave", "theme", "bubble"]
const KIND_NAMES = { frame: "إطار", entry: "دخلة", wave: "موجة صوت", theme: "خلفية حفلة", bubble: "فقاعة رسايل" }
const DEFAULTS = {
  box: { on: true, newDays: 7, items: [] },
  quotas: {},           // { uid: عدد الصناديق في اليوم }
  newBadgeDays: 7,      // 🌱 شارة «جديد» جنب الاسم
  welcomeRoom: "",      // غرفة الترحيب اللي بنقترحها على الجداد
}

// كل القطع اللي ينفع تتدي (من نفس كتالوج المتجر)
function catalog(app) {
  const P = require(`${__hooks}/perkslib.js`)
  const out = { frame: [], entry: [], wave: [], theme: [], bubble: [] }
  const fc = P.frameCat(app).frames
  for (const id in fc) out.frame.push({ id, name: fc[id].name || id })
  for (const id in P.ENTRIES) if (!P.ENTRIES[id].celeb) out.entry.push({ id, name: P.ENTRIES[id].name })
  for (const id in P.WAVES) out.wave.push({ id, name: P.WAVES[id].name })
  for (const id in P.THEMES) out.theme.push({ id, name: P.THEMES[id].name })
  for (const id in P.BUBBLES) out.bubble.push({ id, name: P.BUBBLE_NAMES[id] })
  return out
}
function itemName(app, it) {
  const c = catalog(app)[it.kind] || []
  const f = c.find((x) => x.id === it.id)
  return (KIND_NAMES[it.kind] || "") + " «" + (f ? f.name : it.id) + "»"
}
// القطع المسموحة بس، والأيام من ١ لـ ٣٠
function cleanItems(app, raw) {
  const c = catalog(app), out = []
  for (const it of Array.isArray(raw) ? raw : []) {
    if (!it || KINDS.indexOf(it.kind) < 0) continue
    if (!(c[it.kind] || []).some((x) => x.id === it.id)) continue
    out.push({ kind: it.kind, id: String(it.id), days: Math.max(1, Math.min(30, parseInt(it.days, 10) || 3)) })
    if (out.length >= 8) break
  }
  return out
}
function config(app) {
  let d = {}
  try { d = JSON.parse(app.findRecordById("config", "rewards").getString("data") || "{}") || {} } catch (_) {}
  return Object.assign({}, DEFAULTS, d, { box: Object.assign({}, DEFAULTS.box, d.box || {}) })
}
function saveConfig(app, raw) {
  const cur = config(app)
  const b = raw || {}
  const num = (v, lo, hi, d) => { const n = parseInt(v, 10); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
  const next = {
    box: {
      on: b.box ? b.box.on !== false : cur.box.on,
      newDays: num(b.box && b.box.newDays, 1, 30, cur.box.newDays),
      items: b.box && b.box.items !== undefined ? cleanItems(app, b.box.items) : cur.box.items,
    },
    quotas: cur.quotas,
    newBadgeDays: num(b.newBadgeDays, 0, 30, cur.newBadgeDays),
    welcomeRoom: b.welcomeRoom !== undefined ? String(b.welcomeRoom || "").trim().slice(0, 40) : cur.welcomeRoom,
  }
  if (b.quotas && typeof b.quotas === "object") {
    const q = {}
    for (const uid in b.quotas) { const n = num(b.quotas[uid], 0, 100, 0); if (n > 0 && /^[a-z0-9]{5,30}$/i.test(uid)) q[uid] = n }
    next.quotas = q
  }
  let r
  try { r = app.findRecordById("config", "rewards") } catch (_) { r = new Record(app.findCollectionByNameOrId("config")); r.set("id", "rewards") }
  r.set("data", next)
  app.save(r)
  return next
}

// 🎒 إدّي القطع (لأيام) لعضو جوه transaction. لو لابس حاجة من نفس النوع بنسيبها، ولو مش لابس بنلبّسه الجديدة
// الفقاعة: لو معاه فقاعة تانية شغالة (ممكن يكون شاريها) مابنغيّرهاش
function grant(tx, uid, items) {
  const lib = require(`${__hooks}/lib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const r = P.rec(tx, uid)
  const now = Date.now(), given = []
  const FIELD = { frame: ["frame", "frames"], entry: ["entry", "entries"], wave: ["wave", "waves"], theme: ["theme", "themes"] }
  for (const it of items) {
    if (it.kind === "bubble") {
      const cur = r.getString("bubble"), until = r.getInt("bubbleUntil")
      if (cur && cur !== it.id && until > now) continue
      r.set("bubble", it.id); r.set("bubbleUntil", (cur === it.id && until > now ? until : now) + it.days * DAY)
      given.push(it); continue
    }
    const f = FIELD[it.kind]
    if (!f) continue
    const own = lib.readJSON(r, f[1]) || {}
    own[it.id] = (own[it.id] > now ? own[it.id] : now) + it.days * DAY
    for (const k in own) if (own[k] <= now) delete own[k]
    r.set(f[1], own)
    const worn = r.getString(f[0])
    if (!worn || !(own[worn] > now)) r.set(f[0], it.id)
    given.push(it)
  }
  tx.save(r)
  return given
}
const ageDays = (u) => (Date.now() - new Date(u.getString("created").replace(" ", "T")).getTime()) / DAY
// بداية النهارده بتوقيت مصر (للحصة اليومية)
function todayStart() {
  const C = require(`${__hooks}/cairo.js`)
  return C.dayStart(C.dayNum())
}
const pbDate = (ms) => new Date(ms).toISOString().replace("T", " ")
// الحصة: الأدمن/المالك من غير حد، والمشرف حسب اللي الأدمن حدده
function quotaOf(app, uid, cfg) {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  if (lib.isAdmin(app, uid) || O.isOwner(app, uid)) return 999
  return (cfg || config(app)).quotas[uid] || 0
}
function usedToday(app, uid) {
  return app.countRecords("rewards", $dbx.exp("by = {:u} AND kind = 'box' AND created >= {:s}", { u: uid, s: pbDate(todayStart()) }))
}
module.exports = { DAY, KINDS, KIND_NAMES, catalog, itemName, cleanItems, config, saveConfig, grant, ageDays, quotaOf, usedToday, todayStart, pbDate }
