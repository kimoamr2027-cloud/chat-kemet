// إرسال إشعار للموبايل (Web Push) — بيتحمّل بـ require
// البعت نفسه بيعمله server/push/send.py (بيحتاج تشفير مش موجود جوه PocketBase)
function dir() { return $os.getenv("KEMET_PUSH_DIR") || "/opt/kemet/push" }
function publicKey() {
  try { return toString($os.readFile(dir() + "/vapid.pub")).trim() } catch (_) { return "" }
}
// payload: { title, body, url, tag }
function send(app, uid, payload) {
  const d = dir()
  let py = d + "/venv/bin/python"
  try { $os.stat(py) } catch (_) { return { sent: 0, skipped: "no sender" } }
  const subs = app.findRecordsByFilter("pushsubs", "owner = {:u}", "-created", 10, 0, { u: uid })
  return sendSubs(app, subs, payload)
}
// نفس البعت بس لقايمة أجهزة (لكذا عضو مرة واحدة)
function sendSubs(app, subs, payload) {
  const d = dir()
  let py = d + "/venv/bin/python"
  try { $os.stat(py) } catch (_) { return { sent: 0, skipped: "no sender" } }
  if (!subs.length) return { sent: 0 }
  const job = {
    subs: subs.map((s) => ({ id: s.id, endpoint: s.getString("endpoint"), keys: JSON.parse(s.getString("keys") || "{}") })),
    payload,
  }
  const f = d + "/job-" + $security.randomString(12) + ".json"
  $os.writeFile(f, JSON.stringify(job), 0o600)
  let out = { sent: 0 }
  try {
    const script = ($os.getenv("KEMET_REPO") || "/opt/kemet/repo") + "/server/push/send.py"
    out = JSON.parse(toString($os.cmd(py, script, f).output()))
    for (const id of out.gone || []) { try { app.delete(app.findRecordById("pushsubs", id)) } catch (_) {} }
  } catch (err) {
    out = { sent: 0, error: String(err).slice(0, 200) }
  }
  try { $os.remove(f) } catch (_) {}
  return out
}
// 📞 تطبيق أندرويد (FCM): رسالة بيانات بأولوية عالية لكل أجهزة العضو — بيبعتها server/push/fcm.py
// data: قيم نصية بس، ttl بالثواني. لو مفيش fcm.json على السيرفر بيكمّل عادي من غير ما يبعت
function sendFcm(app, uid, data, ttl) {
  const d = dir()
  const py = d + "/venv/bin/python"
  try { $os.stat(py); $os.stat(d + "/fcm.json") } catch (_) { return { sent: 0, skipped: "no fcm" } }
  const rows = app.findRecordsByFilter("fcmtokens", "owner = {:u}", "-updated", 5, 0, { u: uid })
  if (!rows.length) return { sent: 0 }
  const f = d + "/fcm-" + $security.randomString(12) + ".json"
  $os.writeFile(f, JSON.stringify({ tokens: rows.map((r) => ({ id: r.id, token: r.getString("token") })), data, ttl: ttl || 60 }), 0o600)
  let out = { sent: 0 }
  try {
    const script = ($os.getenv("KEMET_REPO") || "/opt/kemet/repo") + "/server/push/fcm.py"
    out = JSON.parse(toString($os.cmd(py, script, f).output()))
    for (const id of out.gone || []) { try { app.delete(app.findRecordById("fcmtokens", id)) } catch (_) {} }
  } catch (err) {
    out = { sent: 0, error: String(err).slice(0, 200) }
  }
  try { $os.remove(f) } catch (_) {}
  return out
}
module.exports = { publicKey, send, sendSubs, sendFcm }
