/// <reference path="../pb_data/types.d.ts" />
// 📸 الحالات: صورة أو كلام على خلفية، بتعيش ٢٤ ساعة بس

// حالة جديدة: عضو مسجّل بس، ١٠ في اليوم، والكلام بيعدّي على الفلتر
onRecordCreateRequest((e) => {
  const lib = require(`${__hooks}/lib.js`)
  const S = require(`${__hooks}/storylib.js`)
  if (e.hasSuperuserAuth()) return e.next()
  const me = e.auth
  if (!me) throw new UnauthorizedError()
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تنزّل حالة")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const r = e.record
  const text = r.getString("text").trim()
  const iv = r.get("image")
  const hasImg = !!iv && (typeof iv === "object" ? !!iv.name : String(iv) !== "")
  if (!text && !hasImg) lib.fail("اكتب حاجة أو اختار صورة")
  if (text.length > 250) lib.fail("الكلام طويل أوي")
  if (text && !lib.clean(e.app, text)) lib.fail("الكلام فيه كلمة ممنوعة")
  const t = text.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/(\d)[\s\-.()]+(?=\d)/g, "$1")
  if (/(?:\+?20|0)1[0125]\d{8}/.test(t) || /\d{9,}/.test(t)) lib.fail("🛡 أرقام التليفونات ممنوعة في الحالات")
  const admin = lib.isAdmin(e.app, me.id)
  if (!admin && /(https?:\/\/|www\.|wa\.me|t\.me|bit\.ly)/i.test(text.toLowerCase().replace(/chatkemet\.pages\.dev/g, ""))) lib.fail("🛡 اللينكات ممنوعة في الحالات")
  if (!admin && e.app.countRecords("stories", $dbx.exp("uid = {:u} AND created >= {:t}", { u: me.id, t: S.iso(Date.now() - S.DAY) })) >= S.PER_DAY) lib.fail("نزّلت " + S.PER_DAY + " حالات النهارده، كمّل بكرة 🙏")
  r.set("uid", me.id); r.set("name", me.getString("name")); r.set("text", text)
  r.set("bg", S.BGS.indexOf(r.getString("bg")) >= 0 ? r.getString("bg") : S.BGS[0])
  r.set("views", 0); r.set("likes", 0); r.set("hidden", false)
  const w = r.getInt("w"), h = r.getInt("h")
  if (w < 0 || w > 4000 || h < 0 || h > 4000) { r.set("w", 0); r.set("h", 0) }
  e.next()
}, "stories")

// كل الحالات الشغالة (آخر ٢٤ ساعة)، متجمّعة لكل عضو، ومعاها اللي انا شفته
routerAdd("GET", "/api/kemet/stories", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const S = require(`${__hooks}/storylib.js`)
  const me = e.auth.id
  const list = e.app.findRecordsByFilter("stories", "created >= {:t} && hidden = false", "created", 600, 0, { t: S.iso(Date.now() - S.DAY) })
  const mine = lib.settingsOf(e.app, me).blocked || {}
  const seen = {}
  if (list.length) {
    const ids = list.map((s) => s.id + "_" + me)
    for (const v of e.app.findRecordsByIds("storyviews", ids)) seen[v.getString("story")] = v.getBool("liked") ? 2 : 1
  }
  const cache = {}
  const blockedBy = (u) => { if (!(u in cache)) cache[u] = !!(lib.settingsOf(e.app, u).blocked || {})[me]; return cache[u] }
  const by = {}
  const order = []
  for (const s of list) {
    const u = s.getString("uid")
    if (u !== me && (mine[u] || blockedBy(u))) continue
    if (!by[u]) { by[u] = { uid: u, name: s.getString("name"), items: [] }; order.push(u) }
    by[u].items.push(S.out(s, seen[s.id], u === me))
  }
  const groups = order.map((u) => by[u])
  for (const g of groups) { g.last = g.items[g.items.length - 1].created; g.unseen = g.items.some((x) => !x.seen) }
  // حالاتي الأول، بعدين اللي لسه ماشفتهاش (الأحدث الأول)، بعدين اللي شفتها
  groups.sort((a, b) => (a.uid === me ? -1 : b.uid === me ? 1 : (b.unseen - a.unseen) || (a.last < b.last ? 1 : -1)))
  return e.json(200, { groups })
}, $apis.requireAuth("users"))

// شفت حالة / لايك عليها
routerAdd("POST", "/api/kemet/stories/view", (e) => {
  const S = require(`${__hooks}/storylib.js`)
  const lib = require(`${__hooks}/lib.js`)
  const me = e.auth
  const b = e.requestInfo().body || {}
  const s = S.get(e.app, b.id)
  const like = b.like === true || b.like === false ? b.like : null
  if (like !== null && me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تعمل لايك ❤️")
  if (s.getString("uid") === me.id) return e.json(200, { ok: true })
  const vid = s.id + "_" + me.id
  let liked = false
  e.app.runInTransaction((tx) => {
    let v = null
    try { v = tx.findRecordById("storyviews", vid) } catch (_) {}
    if (!v) {
      v = new Record(tx.findCollectionByNameOrId("storyviews"))
      v.set("id", vid); v.set("story", s.id); v.set("uid", me.id); v.set("name", me.getString("name")); v.set("liked", false)
    }
    if (like !== null) v.set("liked", like)
    liked = v.getBool("liked")
    tx.save(v)
    const st = tx.findRecordById("stories", s.id)
    st.set("views", tx.countRecords("storyviews", $dbx.exp("story = {:s}", { s: s.id })))
    st.set("likes", tx.countRecords("storyviews", $dbx.exp("story = {:s} AND liked = 1", { s: s.id })))
    tx.save(st)
  })
  return e.json(200, { ok: true, liked })
}, $apis.requireAuth("users"))

// مين شاف حالتي (صاحبها بس أو الأدمن)
routerAdd("GET", "/api/kemet/stories/viewers", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const S = require(`${__hooks}/storylib.js`)
  const s = S.get(e.app, String(e.request.url.query().get("id") || ""))
  if (s.getString("uid") !== e.auth.id && !lib.isAdmin(e.app, e.auth.id)) lib.forbid()
  const list = e.app.findRecordsByFilter("storyviews", "story = {:s}", "-created", 500, 0, { s: s.id })
  return e.json(200, { viewers: list.map((v) => ({ uid: v.getString("uid"), name: v.getString("name"), liked: v.getBool("liked"), created: v.getString("created") })) })
}, $apis.requireAuth("users"))

// مسح حالة: صاحبها أو الأدمن
routerAdd("POST", "/api/kemet/stories/delete", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const S = require(`${__hooks}/storylib.js`)
  const s = S.get(e.app, (e.requestInfo().body || {}).id)
  if (s.getString("uid") !== e.auth.id && !lib.isAdmin(e.app, e.auth.id)) lib.forbid()
  S.remove(e.app, s)
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// بلاغ: بيروح للأدمن، و٣ بلاغات من ناس مختلفة = الحالة بتستخبى
routerAdd("POST", "/api/kemet/stories/report", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const S = require(`${__hooks}/storylib.js`)
  const me = e.auth
  const s = S.get(e.app, (e.requestInfo().body || {}).id)
  if (s.getString("uid") === me.id) lib.fail("دي حالتك 😄")
  const key = "story:" + s.id
  if (e.app.countRecords("reports", $dbx.exp("reporter = {:u} AND chatId = {:k}", { u: me.id, k: key })) > 0) return e.json(200, { ok: true })
  const r = new Record(e.app.findCollectionByNameOrId("reports"))
  r.set("reporter", me.id); r.set("reported", s.getString("uid")); r.set("reportedName", s.getString("name"))
  r.set("reason", "حالة مش لائقة"); r.set("chatId", key)
  e.app.save(r)
  if (!me.getBool("guest") && e.app.countRecords("reports", $dbx.exp("chatId = {:k}", { k: key })) >= 3) { s.set("hidden", true); e.app.save(s) }
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// كل ساعة: نمسح الحالات اللي عدّى عليها ٢٤ ساعة (والصور بتتمسح معاها)
cronAdd("kemetStoriesClean", "23 * * * *", () => {
  try { require(`${__hooks}/storylib.js`).cleanup($app) } catch (err) { console.log("stories clean failed: " + err) }
})
