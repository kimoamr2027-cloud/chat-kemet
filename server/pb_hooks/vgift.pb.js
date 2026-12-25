// 🦁 هدايا الفيديو الشفافة — للأدمن بس
// رفع MP4 (بخلفية خضرا) + صورة مصغّرة اتعملت أوتوماتيك + إعدادات الشفافية → مسودة
// بعد المعاينة: تعديل الإعدادات/الاسم/السعر، وبعدين «اعتماد» (نشر) أو إخفاء

routerAdd("GET", "/api/kemet/vgift/all", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { validCategory, vgOut, vgCfg } = require(`${__hooks}/vgiftlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const rows = e.app.findRecordsByFilter("vgifts", "id != ''", "sort,created", 500, 0)
  return e.json(200, rows.map(vgOut).filter((x) => !x.cfg.gone))
}, $apis.requireAuth("users"))

// multipart: video + poster + name + price + cat + cfg → مسودة
routerAdd("POST", "/api/kemet/vgift/upload", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { validCategory, vgOut, vgCfg } = require(`${__hooks}/vgiftlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  let video = [], poster = []
  try { video = e.findUploadedFiles("video") || [] } catch (_) {}
  try { poster = e.findUploadedFiles("poster") || [] } catch (_) {}
  let song = []
  try { song = e.findUploadedFiles("song") || [] } catch (_) {}
  if (!video.length && !poster.length) lib.fail("ارفع فيديو أو صورة للهدية")
  const b = e.requestInfo().body || {}
  const name = String(b.name || "").trim().slice(0, 40) || "هدية جديدة"
  const price = Math.max(0, Math.min(1000000, parseInt(b.price, 10) || 0))
  const cat = b.cat === undefined ? "star" : String(b.cat)
  if (!validCategory(e.app, cat)) lib.fail("القسم غير صالح")
  const r = new Record(e.app.findCollectionByNameOrId("vgifts"))
  r.set("gid", "v_" + $security.randomStringWithAlphabet(10, "abcdefghijkmnpqrstuvwxyz23456789"))
  r.set("name", name); r.set("price", price); r.set("cat", cat); r.set("status", "draft")
  r.set("cfg", vgCfg(b.cfg))
  if (video.length) r.set("video", video[0])
  if (poster.length) r.set("poster", poster[0])
  if (song.length) r.set("song", song[0])
  r.set("sort", Math.floor(Date.now() / 1000) % 1000000)
  try { e.app.save(r) } catch (err) { console.log("vgift save: " + err); lib.fail("مقدرناش نحفظ الفيديو: " + err) }
  return e.json(200, vgOut(r))
}, $apis.requireAuth("users"))

// تعديل: name/price/cat/cfg/status (+ poster جديدة اختياري)
routerAdd("POST", "/api/kemet/vgift/update", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { validCategory, vgOut, vgCfg } = require(`${__hooks}/vgiftlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  let r
  try { r = e.app.findRecordById("vgifts", String(b.id || "")) } catch (_) { lib.fail("الهدية مش موجودة") }
  if (b.name !== undefined) { const n = String(b.name).trim().slice(0, 40); if (!n) lib.fail("اكتب اسم الهدية"); r.set("name", n) }
  if (b.price !== undefined) r.set("price", Math.max(0, Math.min(1000000, parseInt(b.price, 10) || 0)))
  if (b.cat !== undefined) {
    if (!validCategory(e.app, String(b.cat))) lib.fail("القسم غير صالح")
    r.set("cat", String(b.cat))
  }
  if (b.cfg !== undefined) r.set("cfg", vgCfg(b.cfg))
  if (b.sort !== undefined) r.set("sort", parseInt(b.sort, 10) || 0)
  let poster = []
  try { poster = e.findUploadedFiles("poster") || [] } catch (_) {}
  if (poster.length) r.set("poster", poster[0])
  // 🎵 صوت الهدية: ملف جديد، أو شيل الصوت
  let song = []
  try { song = e.findUploadedFiles("song") || [] } catch (_) {}
  if (song.length) r.set("song", song[0])
  else if (b.noSong === true || String(b.noSong) === "true") r.set("song", "")
  if (b.status !== undefined) {
    const st = String(b.status)
    if (["draft", "published", "hidden"].indexOf(st) < 0) lib.fail("حالة غلط")
    if (st === "published" && (r.getInt("price") < 1 || (!r.getString("video") && !r.getString("poster")))) lib.fail("حدد سعر وارفع ملف للهدية الأول")
    r.set("status", st)
  }
  try { e.app.save(r) } catch (err) { console.log("vgift update: " + err); lib.fail("مقدرناش نحفظ: " + err) }
  return e.json(200, vgOut(r))
}, $apis.requireAuth("users"))

// حذف المسودة بس (اللي اتنشرت مابتتحذفش علشان سجل الهدايا وحائط الهدايا — بتتخفي)
routerAdd("POST", "/api/kemet/vgift/delete", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { validCategory, vgOut, vgCfg } = require(`${__hooks}/vgiftlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  let r
  try { r = e.app.findRecordById("vgifts", String(b.id || "")) } catch (_) { lib.fail("الهدية مش موجودة") }
  let used = null
  try { used = e.app.findFirstRecordByFilter("gifts", "gift = {:g}", { g: r.getString("gid") }) } catch (_) {}
  // اتبعتت قبل كده: بتختفي من اللوحة ومن الهدايا للأبد، بس فاضلة في حائط الهدايا (علشان محدش يخسر حاجة وصلته)
  if (used) {
    r.set("status", "hidden"); r.set("cfg", Object.assign(vgCfg(lib.readJSON(r, "cfg") || {}), { gone: true }))
    e.app.save(r)
    return e.json(200, { ok: true, archived: true })
  }
  e.app.delete(r)
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// 📊 إحصائيات البيع: كام مرة اتبعتت كل هدية فيديو، وإجمالي الكوينز (قراية بس)
routerAdd("GET", "/api/kemet/vgift/stats", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const rows = arrayOf(new DynamicModel({ gift: "", n: 0, coins: 0, last: "" }))
  e.app.db().newQuery("SELECT gift, COALESCE(SUM(CASE WHEN n > 0 THEN n ELSE 1 END), 0) AS n, COALESCE(SUM(price), 0) AS coins, MAX(created) AS last FROM gifts GROUP BY gift").all(rows)
  const out = {}
  for (const r of rows) out[r.gift] = { n: r.n, coins: r.coins, last: r.last }
  return e.json(200, out)
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/vgift/categories", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  let categories = {}
  try { categories = lib.readJSON(e.app.findRecordById("config", "giftcats"), "data") || {} } catch (_) {}
  return e.json(200, categories)
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/vgift/categories", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { validCategory } = require(`${__hooks}/vgiftlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const { gift, cat, off } = e.requestInfo().body || {}
  const catalog = "g_rose g_coffee g_icecream g_heart g_teddy g_ring g_crown g_bouquet g_car g_rocket g_yacht g_jet g_palace fl_eg fl_sa fl_ae fl_kw fl_ma lm_eg lm_sa lm_kw lm_ma lk_balloon lk_melon lk_donut lk_juice lk_cat lk_clover lk_box lk_money".split(" ")
  // 👁️ إخفاء/إظهار هدية أساسية (off): بتختفي من لوحة الهدايا والسيرفر بيرفض بعتها، وفاضلة في حائط الهدايا والسجل
  const hide = typeof off === "boolean"
  if (!catalog.includes(gift) || (!hide && !validCategory(e.app, cat))) lib.fail("الهدية أو القسم غير صالح")
  e.app.runInTransaction((tx) => {
    let record
    try { record = tx.findRecordById("config", "giftcats") } catch (_) {
      record = new Record(tx.findCollectionByNameOrId("config"))
      record.set("id", "giftcats")
    }
    const categories = lib.readJSON(record, "data") || {}
    if (hide) {
      const list = Array.isArray(categories._off) ? categories._off.filter((x) => x !== gift) : []
      if (off) list.push(gift)
      categories._off = list
    } else categories[gift] = cat
    record.set("data", categories)
    tx.save(record)
  })
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/vgift/sections", (e) => {
  const { customSections } = require(`${__hooks}/vgiftlib.js`)
  return e.json(200, customSections(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/vgift/sections", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { customSections } = require(`${__hooks}/vgiftlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const { label } = e.requestInfo().body || {}
  const name = typeof label === "string" ? label.trim().replace(/\s+/g, " ") : ""
  if (!name || name.length > 28 || !lib.clean(e.app, name)) lib.fail("اكتب اسم قسم صالح لحد ٢٨ حرف")
  let section
  e.app.runInTransaction((tx) => {
    const sections = customSections(tx)
    const reserved = ["عادي", "محظوظ", "البلد", "مميز", "رائج", "العلاقة"]
    const normalized = name.normalize("NFKC").toLowerCase()
    if ([...reserved, ...sections.map((entry) => entry.label)].some((entry) => entry.normalize("NFKC").toLowerCase() === normalized)) lib.fail("القسم ده موجود بالفعل")
    let record
    try { record = tx.findRecordById("config", "giftsections") } catch (_) {
      record = new Record(tx.findCollectionByNameOrId("config"))
      record.set("id", "giftsections")
    }
    section = { id: "sec_" + $security.randomStringWithAlphabet(10, "abcdefghijklmnopqrstuvwxyz0123456789"), label: name }
    record.set("data", { sections: [...sections, section] })
    tx.save(record)
  })
  return e.json(200, section)
}, $apis.requireAuth("users"))
