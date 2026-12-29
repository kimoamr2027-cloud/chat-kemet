// 👑 مركز إدارة VIP: التحقق من الإعدادات، والسعر بعد الخصم، ومين يقدر يستخدم القطعة
const VC_CATS = ["frame", "badge", "bubble", "banner", "seat", "wave", "entrance", "upgrade", "crown", "mic", "headphones", "emblem", "card", "cover", "info_frame"]
const VC_MEDIA = ["still", "anim", "video", "packed", "green", "sound", "sound2", "bar", "thumb"]
const VC_DAY = 86400000

// الإعدادات: أي JSON بس بحدود (أرقام سليمة، نصوص قصيرة، عمق محدود) — الواجهة بتقرا اللي تعرفه وتتجاهل الباقي
function vcClean(v, depth) {
  if (depth > 5) return null
  if (v === null || v === undefined) return null
  if (typeof v === "boolean") return v
  if (typeof v === "number") return isFinite(v) ? Math.max(-1e7, Math.min(1e7, Math.round(v * 10000) / 10000)) : null
  if (typeof v === "string") return v.slice(0, 200)
  if (Array.isArray(v)) return v.slice(0, 24).map((x) => vcClean(x, depth + 1))
  if (typeof v === "object") {
    const o = {}
    let n = 0
    for (const k in v) {
      if (n++ >= 40) break
      if (!/^[A-Za-z0-9_]{1,24}$/.test(k)) continue
      const x = vcClean(v[k], depth + 1)
      if (x !== null) o[k] = x
    }
    return o
  }
  return null
}
function vcCfg(raw) {
  let c = raw
  if (typeof c === "string") { try { c = JSON.parse(c) } catch (_) { c = {} } }
  const out = vcClean(c && typeof c === "object" && !Array.isArray(c) ? c : {}, 0) || {}
  if (JSON.stringify(out).length > 11000) throw new Error("الإعدادات كبيرة أوي")
  return out
}
// الملفات: «b:مسار في الموقع» (ملفات الحزمة) أو «m:رقم الملف/اسمه» (مرفوع من اللوحة)
function vcMedia(app, raw) {
  let m = raw
  if (typeof m === "string") { try { m = JSON.parse(m) } catch (_) { m = {} } }
  const out = {}
  if (!m || typeof m !== "object") return out
  for (const k of VC_MEDIA) {
    const v = String(m[k] || "")
    if (!v) continue
    if (/^b:vip\/royal\/\d{1,2}\/[A-Za-z0-9_./-]{1,80}$/.test(v) && v.indexOf("..") < 0) { out[k] = v; continue }
    const mm = /^m:([a-z0-9]{15})\/([A-Za-z0-9_.-]{1,120})$/.exec(v)
    if (mm) {
      let r = null
      try { r = app.findRecordById("vip_media", mm[1]) } catch (_) {}
      if (r && r.getString("file") === mm[2]) { out[k] = v; continue }
    }
    throw new Error("ملف غلط: " + k)
  }
  return out
}
function vcOffer(raw) {
  let o = raw
  if (typeof o === "string") { try { o = JSON.parse(o) } catch (_) { o = {} } }
  if (!o || typeof o !== "object") return {}
  const pct = Math.round(Number(o.pct) || 0)
  if (!(pct >= 1 && pct <= 90)) return {}
  const from = Math.max(0, Math.round(Number(o.from) || 0)), to = Math.max(0, Math.round(Number(o.to) || 0))
  return { pct, from, to, label: String(o.label || "").slice(0, 40) }
}
// السعر بعد الخصم (لو العرض شغال دلوقتي)
function vcPrice(r, now) {
  const p = r.getInt("price")
  const o = (() => { try { return JSON.parse(r.getString("offer") || "{}") || {} } catch (_) { return {} } })()
  const t = now || Date.now()
  if (o.pct >= 1 && o.pct <= 90 && !(o.from && t < o.from) && !(o.to && t > o.to)) return Math.max(1, Math.round(p * (100 - o.pct) / 100))
  return p
}
function vcOut(r, extra) {
  const lib = require(`${__hooks}/lib.js`)
  const o = {
    id: r.id, level: r.getInt("level"), cat: r.getString("cat"), name: r.getString("name"), status: r.getString("status"),
    isDefault: r.getBool("isDefault"), sort: r.getInt("sort"), access: r.getString("access"), price: r.getInt("price"), days: r.getInt("days"),
    offer: lib.readJSON(r, "offer") || {}, media: lib.readJSON(r, "media") || {}, cfg: lib.readJSON(r, "cfg") || {}, rev: r.getInt("rev"), note: r.getString("note"), updated: r.getString("updated"),
    now: vcPrice(r),
  }
  if (extra) for (const k in extra) o[k] = extra[k]
  return o
}
// نسخة كاملة من القطعة (قبل أي تعديل) علشان ترجع لها
function vcSnap(r) {
  const lib = require(`${__hooks}/lib.js`)
  const s = {}
  for (const k of ["level", "cat", "name", "status", "isDefault", "sort", "access", "price", "days", "note"]) s[k] = r.get(k)
  for (const k of ["offer", "media", "cfg"]) s[k] = lib.readJSON(r, k) || {}
  return s
}
function vcVersion(app, r, by, why) {
  const v = new Record(app.findCollectionByNameOrId("vip_item_versions"))
  v.set("item", r.id); v.set("rev", r.getInt("rev")); v.set("snap", vcSnap(r)); v.set("by", by || ""); v.set("why", String(why || "").slice(0, 60))
  app.save(v)
}
// افتراضية واحدة بس لكل مستوى وتصنيف
function vcOnlyDefault(app, r) {
  if (!r.getBool("isDefault")) return
  for (const o of app.findRecordsByFilter("vip_items", "level = {:l} && cat = {:c} && isDefault = true && id != {:id}", "", 100, 0, { l: r.getInt("level"), c: r.getString("cat"), id: r.id })) {
    o.set("isDefault", false); app.save(o)
  }
}
// أعلى مستوى VIP شغال مع العضو (من كل الباقات اللي معاه)
function vcBest(app, uid) {
  const V = require(`${__hooks}/viplib.js`)
  try { return V.best(V.owned(app.findRecordById("vips", uid))) } catch (_) { return 0 }
}
function vcOwned(app, uid, itemId) {
  try {
    const o = app.findFirstRecordByFilter("vip_item_owned", "uid = {:u} && item = {:i}", { u: uid, i: itemId })
    const u = o.getInt("until")
    return u === 0 || u > Date.now() ? { until: u } : null
  } catch (_) { return null }
}
// يقدر يستخدم القطعة؟ بيرجع { until } (٠ = طول ما العضوية شغالة/على طول) أو null
function vcCan(app, uid, r) {
  if (r.getString("status") !== "published") return null
  const access = r.getString("access")
  if (access === "free") return { until: 0 }
  const best = vcBest(app, uid)
  const cfg = (() => { try { return JSON.parse(r.getString("cfg") || "{}") || {} } catch (_) { return {} } })()
  if (access === "included") return best >= r.getInt("level") ? { until: 0 } : null
  const own = vcOwned(app, uid, r.id)
  if (!own) return null
  if (cfg.needVip !== false && best < r.getInt("level")) return null
  return own
}
function vcPrefs(app, uid) {
  try { return app.findFirstRecordByFilter("vip_prefs", "uid = {:u}", { u: uid }) } catch (_) {
    const p = new Record(app.findCollectionByNameOrId("vip_prefs"))
    p.set("uid", uid); p.set("sel", {})
    return p
  }
}
// اللوحة: صلاحية «المحتوى» (زي استوديو قطع VIP)
function vcAdmin(e) {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
}
module.exports = { vcAdmin, VC_CATS, VC_MEDIA, VC_DAY, vcCfg, vcMedia, vcOffer, vcPrice, vcOut, vcSnap, vcVersion, vcOnlyDefault, vcBest, vcOwned, vcCan, vcPrefs }
