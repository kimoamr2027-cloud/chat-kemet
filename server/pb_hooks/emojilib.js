// 🗿 سجل إيموشن من الاستوديو برقمه (أو null)
function emojiRec(app, sid) { try { return app.findFirstRecordByFilter("emojis", "sid = {:s}", { s: sid }) } catch (_) { return null } }

function rj(r, f) { try { return JSON.parse(r.getString(f) || "null") } catch (_) { return null } }

// يوم القاهرة (YYYY-MM-DD)
function day(off) {
  const d = new Date(Date.now() - (off || 0) * 86400000)
  try { return d.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" }) } catch (_) { return d.toISOString().slice(0, 10) }
}

// 📊 عدّاد استخدام (رقم بس — من غير مين بعته). أي غلط هنا مايوقفش الرسالة
function count(app, sid) {
  if (!(sid > 0)) return
  try {
    app.db().newQuery("INSERT INTO emoji_stats (id, sid, day, n) VALUES ({:id}, {:s}, {:d}, 1) ON CONFLICT(sid, day) DO UPDATE SET n = n + 1")
      .bind({ id: $security.randomStringWithAlphabet(15, "abcdefghijklmnopqrstuvwxyz0123456789"), s: sid, d: day() }).execute()
  } catch (_) {}
}

// إعدادات الاستوديو (الباقات + مهلة الصوت)
function cfg(app) {
  try {
    const d = rj(app.findRecordById("config", "emojipro"), "data") || {}
    return { packs: Array.isArray(d.packs) ? d.packs : [], soundCd: d.soundCd >= 0 ? d.soundCd : 0 }
  } catch (_) { return { packs: [], soundCd: 0 } }
}

// 🔊 إيموشن بصوت؟ (صوتي، أو فيديو جواه صوت)
function noisy(r) { return !!r && ((r.getString("kind") === "sound" && r.getString("audio")) || (r.getString("kind") === "video" && r.getString("media") && !(rj(r, "anim") || {}).mute)) }

// ٠–٥ القديمة + نطاقات الستيكرات المدمجة + اللي اتنشرت من الاستوديو (والمخفي/المسودة/السلة ممنوع)
const RANGES = [[0, 5], [100, 171], [200, 249], [300, 335], [400, 459], [600, 628], [700, 745], [800, 849]]
function allowed(app, s) {
  const er = emojiRec(app, s)
  const builtin = RANGES.some(([a, b]) => s >= a && s <= b)
  return { ok: er ? er.getString("status") === "published" : builtin, rec: er }
}

// شكل السجل للأدمن
function row(lib, r) {
  return {
    id: r.id, sid: r.getInt("sid"), status: r.getString("status"), cats: lib.readJSON(r, "cats") || [], anim: lib.readJSON(r, "anim") || null,
    name: r.getString("name"), nameEn: r.getString("nameEn"), short: r.getString("short"), kw: lib.readJSON(r, "kw") || [], pk: r.getString("pk"), ord: r.getInt("ord"),
    kind: r.getString("kind") || "static", file: r.getString("file"), media: r.getString("media"), audio: r.getString("audio"), dur: r.getFloat("dur"), src: r.getString("src"), col: r.collection().id,
  }
}

module.exports = { rj, allowed, emojiRec, count, cfg, noisy, row, day }
