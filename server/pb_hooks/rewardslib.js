// 🎁 الترحيب والمكافآت: الإعدادات (config «rewards») + إدّي قطع لأيام لعضو
// ⚠️ مفيش كوينز خالص هنا: القطع بتتكتب في حقيبة العضو (perks) لمدة أيام، ومفيش أي خصم أو إضافة للمحفظة
const DAY = 86400000
const KINDS = ["frame", "entry", "wave", "theme", "bubble"]
const KIND_NAMES = { frame: "إطار", entry: "دخلة", wave: "موجة صوت", theme: "خلفية حفلة", bubble: "فقاعة رسايل" }
const DEFAULTS = {
  box: { on: true, newDays: 7, items: [], auto: false }, // auto: العضو الجديد بياخد الصندوق لوحده أول ما يدخل
  quotas: {},           // { uid: عدد الصناديق في اليوم }
  newBadgeDays: 7,      // 🌱 شارة «جديد» جنب الاسم
  welcomeRoom: "",      // غرفة الترحيب اللي بنقترحها على الجداد
  // 🔥 أيام الدخول ورا بعض: لما يوصل لليوم ده ياخد القطع (وبعد آخر خطوة بتلف من الأول)
  streak: { on: false, steps: [{ at: 3, items: [] }, { at: 7, items: [] }, { at: 14, items: [] }] },
  // ⭐ مكافآت المستوى: مرة واحدة لكل مستوى
  levels: { on: false, steps: [{ at: 5, items: [] }, { at: 10, items: [] }, { at: 20, items: [] }] },
  // 💰 مكافآت مستوى الثروة و✨ مستوى السحر (نفس الفكرة، مستوى من ٢ لـ ١٥٠)
  wealth: { on: false, steps: [{ at: 10, items: [] }, { at: 30, items: [] }, { at: 50, items: [] }] },
  charm: { on: false, steps: [{ at: 10, items: [] }, { at: 30, items: [] }, { at: 50, items: [] }] },
  // 🎡 عجلة الحظ اليومية: لفّة مجانية كل يوم، كل خانة قطعة ليها وزن (فرصة)
  wheel: { on: false, slots: [] },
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
  // 🎁 قطع الأعضاء من استوديو «قطع VIP» (مستوى 0): هدايا بس، مش للبيع — id = ca-<رقم القطعة>
  const lib0 = require(`${__hooks}/lib.js`)
  try {
    for (const r of app.findRecordsByFilter("vip_art", "level = 0 && status = 'published' && piece != 'badge'", "-created", 200, 0)) {
      const k = r.getString("piece")
      if ((lib0.readJSON(r, "cfg") || {}).staff) continue // 🎖 إطارات الفريق: من الأدمن بس
      if (out[k]) out[k].unshift({ id: "ca-" + r.id, name: "✨ " + (r.getString("name") || "قطعة خاصة") })
    }
  } catch (_) {}
  return out
}
function itemName(app, it) {
  const c = catalog(app)[it.kind] || []
  const f = c.find((x) => x.id === it.id)
  if (f && /^ca-/.test(it.id)) return f.name   // قطعة عضو من الاستوديو: اسمها بيوصف نفسه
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
// خطوات (يوم/مستوى + قطع): لحد ٦ خطوات، من غير تكرار، مترتبة
function cleanSteps(app, raw, lo, hi) {
  const out = [], seen = {}
  for (const st of Array.isArray(raw) ? raw : []) {
    const at = parseInt(st && st.at, 10)
    if (!(at >= lo && at <= hi) || seen[at]) continue
    seen[at] = 1
    out.push({ at, items: cleanItems(app, st.items) })
    if (out.length >= 6) break
  }
  return out.sort((a, b) => a.at - b.at)
}
// خانات العجلة: قطعة + وزن (١–١٠٠)، لحد ٨ خانات
function cleanSlots(app, raw) {
  const items = cleanItems(app, raw)
  return items.map((it, i) => ({ ...it, w: Math.max(1, Math.min(100, parseInt((raw[i] || {}).w, 10) || 10)) }))
}
function config(app) {
  let d = {}
  try { d = JSON.parse(app.findRecordById("config", "rewards").getString("data") || "{}") || {} } catch (_) {}
  return Object.assign({}, DEFAULTS, d, {
    box: Object.assign({}, DEFAULTS.box, d.box || {}),
    streak: Object.assign({}, DEFAULTS.streak, d.streak || {}),
    levels: Object.assign({}, DEFAULTS.levels, d.levels || {}),
    wealth: Object.assign({}, DEFAULTS.wealth, d.wealth || {}),
    charm: Object.assign({}, DEFAULTS.charm, d.charm || {}),
    wheel: Object.assign({}, DEFAULTS.wheel, d.wheel || {}),
  })
}
function saveConfig(app, raw) {
  const cur = config(app)
  const b = raw || {}
  const num = (v, lo, hi, d) => { const n = parseInt(v, 10); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
  const next = {
    box: {
      on: b.box ? b.box.on !== false : cur.box.on,
      newDays: num(b.box && b.box.newDays, 1, 30, cur.box.newDays),
      auto: b.box && b.box.auto !== undefined ? !!b.box.auto : !!cur.box.auto,
      items: b.box && b.box.items !== undefined ? cleanItems(app, b.box.items) : cur.box.items,
    },
    quotas: cur.quotas,
    newBadgeDays: num(b.newBadgeDays, 0, 30, cur.newBadgeDays),
    welcomeRoom: b.welcomeRoom !== undefined ? String(b.welcomeRoom || "").trim().slice(0, 40) : cur.welcomeRoom,
    streak: b.streak ? { on: !!b.streak.on, steps: cleanSteps(app, b.streak.steps, 1, 60) } : cur.streak,
    levels: b.levels ? { on: !!b.levels.on, steps: cleanSteps(app, b.levels.steps, 2, 99) } : cur.levels,
    wealth: b.wealth ? { on: !!b.wealth.on, steps: cleanSteps(app, b.wealth.steps, 2, 150) } : cur.wealth,
    charm: b.charm ? { on: !!b.charm.on, steps: cleanSteps(app, b.charm.steps, 2, 150) } : cur.charm,
    wheel: b.wheel ? { on: !!b.wheel.on, slots: cleanSlots(app, b.wheel.slots) } : cur.wheel,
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
// 🎁 إهداء تلقائي: العضو الجديد (مسجّل، مش زائر، عمر حسابه لحد newDays) بياخد صندوق الترحيب مرة واحدة من «شات كيمت»
// المفتاح box:uid فريد، فلو خده من مشرف قبل كده أو اتطلب مرتين مع بعض مابيتكررش
function autoBox(app, uid) {
  const cfg = config(app)
  if (!cfg.box.on || !cfg.box.auto || !cfg.box.items.length) return false
  let u
  try { u = app.findRecordById("users", uid) } catch (_) { return false }
  if (u.getBool("guest") || ageDays(u) > cfg.box.newDays) return false
  if (require(`${__hooks}/lib.js`).appBanned(app, uid)) return false
  try { app.findFirstRecordByData("rewards", "key", "box:" + uid); return false } catch (_) {}
  try {
    app.runInTransaction((tx) => {
      const given = grant(tx, uid, cfg.box.items)
      const r = new Record(tx.findCollectionByNameOrId("rewards"))
      r.set("uid", uid); r.set("uname", u.getString("name")); r.set("kind", "box"); r.set("key", "box:" + uid)
      r.set("by", "kemetbot"); r.set("byName", "شات كيمت"); r.set("items", given); r.set("opened", false)
      tx.save(r)
    })
    return true
  } catch (_) { return false }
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
// حالة العضو (أيام الدخول والعجلة)
function state(tx, uid) {
  try { return tx.findRecordById("reward_state", uid) } catch (_) {
    const r = new Record(tx.findCollectionByNameOrId("reward_state"))
    r.set("id", uid); r.set("day", 0); r.set("streak", 0); r.set("best", 0); r.set("spin", 0)
    return r
  }
}
// 🎁 سجّل مكافأة (مرة واحدة بالمفتاح) وادّي القطع. بترجع القطع أو null لو خدها قبل كده
function award(tx, user, kind, key, items, opened) {
  try { tx.findFirstRecordByData("rewards", "key", key); return null } catch (_) {}
  const given = grant(tx, user.id, items)
  if (!given.length) return null
  const r = new Record(tx.findCollectionByNameOrId("rewards"))
  r.set("uid", user.id); r.set("uname", user.getString("name")); r.set("kind", kind); r.set("key", key)
  r.set("items", given); r.set("opened", !!opened)
  tx.save(r)
  return given
}
// 💰✨ نقط ومستوى الثروة والسحر (الحسبة نفسها في trackslib.js والإدارة بتتحكم فيها)
function tracks(app, uid) { return require(`${__hooks}/trackslib.js`).points(app, uid) }
// اليوم في السلسلة → الخطوة (بعد آخر خطوة بتلف من الأول)
function streakStep(steps, n) {
  const ok = steps.filter((s) => s.items.length)
  if (!ok.length || n < 1) return null
  const max = ok[ok.length - 1].at
  const pos = ((n - 1) % max) + 1
  return ok.find((s) => s.at === pos) || null
}
const named = (app, items) => (items || []).map((it) => Object.assign({}, it, { name: itemName(app, it) }))
module.exports = { autoBox, tracks, named, state, award, streakStep, DAY, KINDS, KIND_NAMES, catalog, itemName, cleanItems, config, saveConfig, grant, ageDays, quotaOf, usedToday, todayStart, pbDate }
