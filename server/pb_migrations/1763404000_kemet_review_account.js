/// <reference path="../pb_data/types.d.ts" />
// حساب تجريبي لمراجعين جوجل بلاي (اسم المستخدم: playreview): عضو عادي مش أدمن،
// سنه ٢٥ وحسابه قديم ووافق على قواعد اللايف — علشان المراجع يقدر يجرّب كل حاجة من غير انتظار
migrate((app) => {
  const UID = "dGmfUTJSuQeutJPTdcT0wzTPaCv1" // الحساب في Firebase (playreview@users.chat-kemet.web.app)
  try { app.findRecordById("users", UID); return } catch (_) {}
  try {
    const r = new Record(app.findCollectionByNameOrId("users"))
    r.set("id", UID)
    r.set("email", "playreview@users.chat-kemet.web.app")
    r.set("emailVisibility", false)
    r.set("verified", true)
    r.set("rooms", [])
    r.set("guest", false)
    r.set("name", "Google Review")
    r.set("gender", "male")
    r.set("age", 25)
    r.set("livePledge", true)
    r.setPassword($security.randomString(40))
    app.save(r)
    app.db().newQuery("UPDATE users SET created = {:c} WHERE id = {:u}").bind({ c: new Date(Date.now() - 30 * 86400000).toISOString().replace("T", " "), u: UID }).execute()
  } catch (err) { console.log("review account: " + err) }
}, (app) => {})
