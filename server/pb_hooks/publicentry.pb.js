routerAdd("GET", "/api/kemet/public-entry/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  return e.json(200, e.app.findRecordsByFilter("public_entries", "id != ''", "rank,id", 0, 0))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/public-entry/save", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { setCategory } = require(`${__hooks}/publicentrylib.js`)
  const { vgCfg } = require(`${__hooks}/vgiftlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const name = String(b.name || "").trim()
  const price = Number(b.price), days = Number(b.days), rank = Number(b.rank)
  if (!name || name.length > 40) lib.fail("اكتب اسم الدخلة")
  if (!Number.isInteger(price) || price < 1 || price > 10000000) lib.fail("راجع السعر بالكوينز")
  if (!Number.isInteger(days) || days < 1 || days > 365) lib.fail("راجع مدة الاستخدام")
  if (!Number.isInteger(rank) || rank < 0 || rank > 10000) lib.fail("راجع ترتيب الدخلة")
  if (!["draft", "published", "hidden"].includes(b.status)) lib.fail("حالة الدخلة غلط")
  let video = [], poster = []
  try { video = e.findUploadedFiles("video") || [] } catch (_) {}
  try { poster = e.findUploadedFiles("poster") || [] } catch (_) {}
  let saved
  e.app.runInTransaction((tx) => {
    const r = b.id ? tx.findRecordById("public_entries", String(b.id)) : new Record(tx.findCollectionByNameOrId("public_entries"))
    if (!b.id && !video.length) lib.fail("ارفع فيديو الدخلة")
    if (b.category !== undefined) setCategory(tx, r, b.category)
    let raw = {}
    try { raw = JSON.parse(String(b.cfg || "{}")) || {} } catch (_) {}
    const cfg = vgCfg(raw)
    const tolerance = Math.max(0.025, Math.min(0.5, Number(raw.cut) || 0.1))
    r.set("name", name); r.set("price", price); r.set("days", days); r.set("rank", rank)
    r.set("status", b.status); r.set("cfg", { ...cfg, cut: tolerance, keyMode: "distance" })
    if (video.length) r.set("video", video[0])
    if (poster.length) r.set("poster", poster[0])
    tx.save(r)
    saved = r
  })
  return e.json(200, saved)
}, $apis.requireAuth("users"), $apis.bodyLimit(34 * 1024 * 1024))

routerAdd("POST", "/api/kemet/public-entry/remove", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const id = String((e.requestInfo().body || {}).id || "")
  let archived = false
  e.app.runInTransaction((tx) => {
    const r = tx.findRecordById("public_entries", id)
    archived = r.getBool("acquired")
    if (archived) { r.set("status", "hidden"); tx.save(r) }
    else tx.delete(r)
  })
  return e.json(200, { archived })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/public-entry/sections", (e) => {
  const { sections } = require(`${__hooks}/publicentrylib.js`)
  return e.json(200, sections(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/public-entry/sections", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { sections, saveSections } = require(`${__hooks}/publicentrylib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const id = String(b.id || ""), label = String(b.label || "").trim().replace(/\s+/g, " "), rank = Number(b.rank)
  let updated
  e.app.runInTransaction((tx) => {
    const list = sections(tx)
    const original = list.find((section) => section.id === id)
    if (id && !original) lib.fail("القسم مش موجود")
    if (b.remove === true) {
      if (!original) lib.fail("اختار قسم")
      for (const entry of tx.findRecordsByFilter("public_entries", "category = {:id}", "", 0, 0, { id })) {
        entry.set("category", "")
        tx.save(entry)
      }
      updated = list.filter((section) => section.id !== id)
    } else {
      if (!label || label.length > 28 || !Number.isInteger(rank) || rank < 0 || rank > 10000) lib.fail("راجع اسم القسم وترتيبه")
      const normalized = label.normalize("NFKC").toLowerCase()
      if (["الدخلات العامة", "دخلات المشاهير"].includes(normalized) || list.some((section) => section.id !== id && section.label.normalize("NFKC").toLowerCase() === normalized)) lib.fail("اسم القسم موجود")
      if (!id && list.length >= 50) lib.fail("وصلت للحد الأقصى للأقسام")
      const section = { id: id || ("es_" + $security.randomStringWithAlphabet(12, "abcdefghijklmnopqrstuvwxyz0123456789")), label, rank }
      updated = [...list.filter((item) => item.id !== id), section].sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label))
    }
    saveSections(tx, updated)
  })
  return e.json(200, updated)
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/public-entry/manage", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { setCategory } = require(`${__hooks}/publicentrylib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  let entry
  e.app.runInTransaction((tx) => {
    entry = tx.findRecordById("public_entries", String(b.id || ""))
    if (b.category !== undefined) setCategory(tx, entry, b.category)
    if (b.status !== undefined) {
      if (!["published", "hidden"].includes(b.status) || entry.getString("status") === "draft") lib.fail("افتح التعديل واعتمد الدخلة الأول")
      entry.set("status", b.status)
    }
    tx.save(entry)
  })
  return e.json(200, entry)
}, $apis.requireAuth("users"))
