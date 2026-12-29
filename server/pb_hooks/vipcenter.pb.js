// 👑 مركز إدارة VIP: اللوحة (اللي معاه صلاحية «المحتوى») + شراء واختيار القطع للأعضاء
// الشراء بيخصم سعر القطعة بس من رصيد العضو (نفس طريقة شراء قطع «مميز»). مفيش تغيير في الأرباح أو الشحن أو السحب أو باقات VIP

// كل القطع (حتى المسودات والمؤرشفة) + عدد اللي شاريين كل قطعة
routerAdd("GET", "/api/kemet/vipc/admin/all", (e) => {
  require(`${__hooks}/vipcenterlib.js`).vcAdmin(e)
  const { vcOut } = require(`${__hooks}/vipcenterlib.js`)
  const owners = {}
  for (const o of e.app.findRecordsByFilter("vip_item_owned", "until = 0 || until > {:now}", "", 0, 0, { now: Date.now() })) owners[o.getString("item")] = (owners[o.getString("item")] || 0) + 1
  return e.json(200, e.app.findRecordsByFilter("vip_items", "id != ''", "level,cat,sort,-updated", 2000, 0).map((r) => vcOut(r, { owners: owners[r.id] || 0 })))
}, $apis.requireAuth("users"))

// رفع ملف (صورة/فيديو/صوت) → «m:رقم/اسم» يتحط في ملفات القطعة
routerAdd("POST", "/api/kemet/vipc/admin/upload", (e) => {
  require(`${__hooks}/vipcenterlib.js`).vcAdmin(e)
  const lib = require(`${__hooks}/lib.js`)
  const b = e.requestInfo().body || {}
  let f = []
  try { f = e.findUploadedFiles("file") || [] } catch (_) {}
  if (!f.length) lib.fail("اختار ملف")
  const r = new Record(e.app.findCollectionByNameOrId("vip_media"))
  r.set("file", f[0]); r.set("kind", String(b.kind || "").slice(0, 20)); r.set("item", String(b.item || "").slice(0, 20)); r.set("by", e.auth.id)
  try { e.app.save(r) } catch (err) { lib.fail("مقدرناش نرفع الملف: " + err) }
  const name = r.getString("file")
  return e.json(200, { ref: "m:" + r.id + "/" + name, url: "/api/files/" + r.collection().id + "/" + r.id + "/" + name })
}, $apis.requireAuth("users"))

// إضافة أو تعديل قطعة (كل تعديل بيتحفظ قبله إصدار)
routerAdd("POST", "/api/kemet/vipc/admin/save", (e) => {
  require(`${__hooks}/vipcenterlib.js`).vcAdmin(e)
  const lib = require(`${__hooks}/lib.js`)
  const L = require(`${__hooks}/vipcenterlib.js`)
  const b = e.requestInfo().body || {}
  let out = null
  e.app.runInTransaction((tx) => {
    let r = null
    if (b.id) { try { r = tx.findRecordById("vip_items", String(b.id)) } catch (_) { lib.fail("القطعة مش موجودة") } }
    const isNew = !r
    if (isNew) { r = new Record(tx.findCollectionByNameOrId("vip_items")); r.set("status", "draft"); r.set("rev", 0); r.set("access", "included") }
    else L.vcVersion(tx, r, e.auth.id, String(b.why || "تعديل"))
    if (b.level !== undefined || isNew) { const l = parseInt(b.level, 10); if (!(l >= 1 && l <= 10)) lib.fail("اختار مستوى من ١ لـ ١٠"); r.set("level", l) }
    if (b.cat !== undefined || isNew) { const c = String(b.cat || ""); if (L.VC_CATS.indexOf(c) < 0) lib.fail("اختار التصنيف"); r.set("cat", c) }
    if (b.name !== undefined) r.set("name", String(b.name).trim().slice(0, 60))
    if (b.sort !== undefined) r.set("sort", Math.max(-999, Math.min(999, parseInt(b.sort, 10) || 0)))
    if (b.access !== undefined) { const a = String(b.access); if (["included", "free", "paid"].indexOf(a) < 0) lib.fail("نوع الإتاحة غلط"); r.set("access", a) }
    if (b.price !== undefined) { const p = parseInt(b.price, 10) || 0; if (p < 0 || p > 100000000) lib.fail("السعر غلط"); r.set("price", p) }
    if (b.days !== undefined) { const d = parseInt(b.days, 10) || 0; if (d < 0 || d > 3650) lib.fail("المدة غلط"); r.set("days", d) }
    if (b.offer !== undefined) r.set("offer", L.vcOffer(b.offer))
    if (b.note !== undefined) r.set("note", String(b.note).slice(0, 300))
    try {
      if (b.media !== undefined) r.set("media", L.vcMedia(tx, b.media))
      if (b.cfg !== undefined) r.set("cfg", L.vcCfg(b.cfg))
    } catch (err) { lib.fail(String(err.message || err)) }
    if (b.isDefault !== undefined) r.set("isDefault", b.isDefault === true)
    if (b.status !== undefined) { const s = String(b.status); if (["draft", "published", "archived"].indexOf(s) < 0) lib.fail("حالة غلط"); r.set("status", s) }
    if (r.getString("access") === "paid" && !(r.getInt("price") > 0) && r.getString("status") === "published") lib.fail("حط سعر للقطعة المدفوعة قبل النشر")
    r.set("rev", r.getInt("rev") + 1)
    tx.save(r)
    L.vcOnlyDefault(tx, r)
    out = L.vcOut(r)
    require(`${__hooks}/ownerlib.js`).audit(tx, e.auth.id, "vip", (isNew ? "إضافة قطعة VIP: " : "تعديل قطعة VIP: ") + r.getString("name"), r.id, { level: r.getInt("level"), cat: r.getString("cat"), status: r.getString("status"), price: r.getInt("price") })
  })
  return e.json(200, out)
}, $apis.requireAuth("users"))

// نسخ قطعة (لنفس المستوى أو مستوى تاني) كمسودة
routerAdd("POST", "/api/kemet/vipc/admin/clone", (e) => {
  require(`${__hooks}/vipcenterlib.js`).vcAdmin(e)
  const lib = require(`${__hooks}/lib.js`)
  const L = require(`${__hooks}/vipcenterlib.js`)
  const b = e.requestInfo().body || {}
  let src
  try { src = e.app.findRecordById("vip_items", String(b.id || "")) } catch (_) { lib.fail("القطعة مش موجودة") }
  const s = L.vcSnap(src)
  const r = new Record(e.app.findCollectionByNameOrId("vip_items"))
  for (const k in s) r.set(k, s[k])
  const l = b.level !== undefined ? parseInt(b.level, 10) : src.getInt("level")
  if (!(l >= 1 && l <= 10)) lib.fail("اختار مستوى من ١ لـ ١٠")
  r.set("level", l); r.set("status", "draft"); r.set("isDefault", false); r.set("rev", 1); r.set("name", (src.getString("name") + " (نسخة)").slice(0, 60))
  e.app.save(r)
  return e.json(200, L.vcOut(r))
}, $apis.requireAuth("users"))

// الحذف النهائي: بس لو محدش شاريها (غير كده أرشفها علشان حقوق اللي اشتروها)
routerAdd("POST", "/api/kemet/vipc/admin/delete", (e) => {
  require(`${__hooks}/vipcenterlib.js`).vcAdmin(e)
  const lib = require(`${__hooks}/lib.js`)
  const b = e.requestInfo().body || {}
  let r
  try { r = e.app.findRecordById("vip_items", String(b.id || "")) } catch (_) { lib.fail("القطعة مش موجودة") }
  const owned = e.app.findRecordsByFilter("vip_item_owned", "item = {:i} && (until = 0 || until > {:now})", "", 1, 0, { i: r.id, now: Date.now() })
  if (owned.length) lib.fail("فيه أعضاء شاريين القطعة دي، فمينفعش تتمسح. أرشفها بدل كده")
  if (r.getString("status") === "published") lib.fail("وقّف نشر القطعة الأول (أرشفها أو خليها مسودة)")
  const name = r.getString("name")
  e.app.runInTransaction((tx) => {
    for (const v of tx.findRecordsByFilter("vip_item_versions", "item = {:i}", "", 0, 0, { i: r.id })) tx.delete(v)
    tx.delete(r)
    require(`${__hooks}/ownerlib.js`).audit(tx, e.auth.id, "vip", "حذف قطعة VIP: " + name, b.id, {})
  })
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/vipc/admin/versions", (e) => {
  require(`${__hooks}/vipcenterlib.js`).vcAdmin(e)
  const lib = require(`${__hooks}/lib.js`)
  const id = String(e.request.url.query().get("id") || "")
  return e.json(200, e.app.findRecordsByFilter("vip_item_versions", "item = {:i}", "-rev,-created", 60, 0, { i: id }).map((v) => ({ id: v.id, rev: v.getInt("rev"), by: v.getString("by"), why: v.getString("why"), created: v.getString("created"), snap: lib.readJSON(v, "snap") || {} })))
}, $apis.requireAuth("users"))

// استرجاع إصدار قديم (الحالي بيتحفظ كإصدار قبلها، فممكن ترجع تاني)
routerAdd("POST", "/api/kemet/vipc/admin/restore", (e) => {
  require(`${__hooks}/vipcenterlib.js`).vcAdmin(e)
  const lib = require(`${__hooks}/lib.js`)
  const L = require(`${__hooks}/vipcenterlib.js`)
  const b = e.requestInfo().body || {}
  let out = null
  e.app.runInTransaction((tx) => {
    let r, v
    try { r = tx.findRecordById("vip_items", String(b.id || "")) } catch (_) { lib.fail("القطعة مش موجودة") }
    try { v = tx.findRecordById("vip_item_versions", String(b.version || "")) } catch (_) { lib.fail("الإصدار مش موجود") }
    if (v.getString("item") !== r.id) lib.fail("الإصدار ده مش بتاع القطعة دي")
    L.vcVersion(tx, r, e.auth.id, "قبل الاسترجاع")
    const s = lib.readJSON(v, "snap") || {}
    for (const k of ["level", "cat", "name", "status", "isDefault", "sort", "access", "price", "days", "note"]) if (s[k] !== undefined) r.set(k, s[k])
    r.set("offer", s.offer || {})
    try { r.set("media", L.vcMedia(tx, s.media || {})); r.set("cfg", L.vcCfg(s.cfg || {})) } catch (err) { lib.fail(String(err.message || err)) }
    r.set("rev", r.getInt("rev") + 1)
    tx.save(r)
    L.vcOnlyDefault(tx, r)
    out = L.vcOut(r)
    require(`${__hooks}/ownerlib.js`).audit(tx, e.auth.id, "vip", "استرجاع إصدار قطعة VIP: " + r.getString("name"), r.id, { rev: v.getInt("rev") })
  })
  return e.json(200, out)
}, $apis.requireAuth("users"))

// هدية قطعة لعضو (من اللوحة) بمدة
routerAdd("POST", "/api/kemet/vipc/admin/grant", (e) => {
  require(`${__hooks}/vipcenterlib.js`).vcAdmin(e)
  const lib = require(`${__hooks}/lib.js`)
  const L = require(`${__hooks}/vipcenterlib.js`)
  const b = e.requestInfo().body || {}
  const uid = String(b.uid || "")
  try { e.app.findRecordById("users", uid) } catch (_) { lib.fail("العضو مش موجود") }
  let r
  try { r = e.app.findRecordById("vip_items", String(b.id || "")) } catch (_) { lib.fail("القطعة مش موجودة") }
  const days = Math.max(0, Math.min(3650, parseInt(b.days, 10) || 0))
  let own
  try { own = e.app.findFirstRecordByFilter("vip_item_owned", "uid = {:u} && item = {:i}", { u: uid, i: r.id }) } catch (_) { own = new Record(e.app.findCollectionByNameOrId("vip_item_owned")); own.set("uid", uid); own.set("item", r.id); own.set("paid", 0) }
  const now = Date.now(), cur = own.getInt("until")
  own.set("until", days ? Math.max(now, cur > 0 ? cur : now) + days * L.VC_DAY : 0); own.set("src", "grant")
  e.app.save(own)
  require(`${__hooks}/ownerlib.js`).audit(e.app, e.auth.id, "vip", "هدية قطعة VIP: " + r.getString("name"), uid, { item: r.id, days })
  return e.json(200, { ok: true, until: own.getInt("until") })
}, $apis.requireAuth("users"))

// ===== الأعضاء =====
// القطع اللي معايا + اختياراتي
routerAdd("GET", "/api/kemet/vipc/mine", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const L = require(`${__hooks}/vipcenterlib.js`)
  const now = Date.now()
  const owned = e.app.findRecordsByFilter("vip_item_owned", "uid = {:u} && (until = 0 || until > {:now})", "", 500, 0, { u: e.auth.id, now }).map((o) => ({ item: o.getString("item"), until: o.getInt("until") }))
  const p = L.vcPrefs(e.app, e.auth.id)
  return e.json(200, { owned, sel: lib.readJSON(p, "sel") || {}, best: L.vcBest(e.app, e.auth.id) })
}, $apis.requireAuth("users"))

// اختيار قطعة في تصنيف (id فاضي = الافتراضية)
routerAdd("POST", "/api/kemet/vipc/select", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const L = require(`${__hooks}/vipcenterlib.js`)
  const b = e.requestInfo().body || {}
  const cat = String(b.cat || ""), id = String(b.id || "")
  if (L.VC_CATS.indexOf(cat) < 0) lib.fail("تصنيف غلط")
  const p = L.vcPrefs(e.app, e.auth.id)
  const sel = lib.readJSON(p, "sel") || {}
  if (!id) delete sel[cat]
  else {
    let r = null
    try { r = e.app.findRecordById("vip_items", id) } catch (_) {}
    if (!r || r.getString("cat") !== cat) lib.fail("القطعة مش موجودة")
    const ok = L.vcCan(e.app, e.auth.id, r)
    if (!ok) lib.fail("القطعة دي مش معاك")
    sel[cat] = { id, until: ok.until, lv: r.getInt("level"), acc: r.getString("access") }
  }
  p.set("sel", sel)
  e.app.save(p)
  return e.json(200, { sel })
}, $apis.requireAuth("users"))

// شراء قطعة مدفوعة: السعر من السيرفر بس (بعد الخصم لو فيه عرض)، والقطعة بتتلبس على طول
routerAdd("POST", "/api/kemet/vipc/buy", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const L = require(`${__hooks}/vipcenterlib.js`)
  const { c } = require(`${__hooks}/cu.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const id = String((e.requestInfo().body || {}).id || "")
  const admin = lib.isAdmin(e.app, me.id)
  let out = null
  e.app.runInTransaction((tx) => {
    let r = null
    try { r = tx.findRecordById("vip_items", id) } catch (_) {}
    if (!r || r.getString("status") !== "published" || r.getString("access") !== "paid") lib.fail("القطعة دي مش متاحة للبيع دلوقتي")
    const cfg = lib.readJSON(r, "cfg") || {}
    if (cfg.needVip !== false && L.vcBest(tx, me.id) < r.getInt("level")) lib.fail("القطعة دي لأعضاء VIP" + r.getInt("level") + " وأعلى")
    const price = L.vcPrice(r)
    if (!(price > 0)) lib.fail("القطعة دي مالهاش سعر لسه")
    const days = r.getInt("days")
    if (!admin) g.addCoins(tx, me.id, -price, "vip_item", "👑 " + (r.getString("name") || "قطعة VIP") + (days ? " (" + days + " يوم)" : ""))
    let own
    try { own = tx.findFirstRecordByFilter("vip_item_owned", "uid = {:u} && item = {:i}", { u: me.id, i: r.id }) } catch (_) { own = new Record(tx.findCollectionByNameOrId("vip_item_owned")); own.set("uid", me.id); own.set("item", r.id) }
    const now = Date.now(), cur = own.getInt("until")
    if (!own.isNew() && cur === 0) lib.fail("القطعة دي معاك على طول")
    own.set("until", days ? Math.max(now, cur) + days * L.VC_DAY : 0); own.set("src", "buy"); own.set("paid", own.getInt("paid") + (admin ? 0 : price))
    tx.save(own)
    const p = L.vcPrefs(tx, me.id)
    const sel = lib.readJSON(p, "sel") || {}
    sel[r.getString("cat")] = { id: r.id, until: own.getInt("until"), lv: r.getInt("level"), acc: "paid" }
    p.set("sel", sel); tx.save(p)
    out = { id: r.id, until: own.getInt("until"), price, msg: "اشتريت " + (r.getString("name") || "القطعة") + " بـ " + c(price) + " كوينز" }
  })
  return e.json(200, out)
}, $apis.requireAuth("users"))
