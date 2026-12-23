// الغرفة الصوتية: مفاتيح LiveKit والتحكم فيه (بيتحمّل بـ require)
// LiveKit هو برنامج الصوت المباشر اللي شغال على نفس السيرفر
const lib = require(`${__hooks}/lib.js`)

const dir = () => $os.getenv("KEMET_LK_DIR") || "/opt/kemet/livekit"
const apiUrl = () => $os.getenv("KEMET_LK_API") || "http://127.0.0.1:7880"
const KEY = "kemet"
function secret() {
  try { return toString($os.readFile(dir() + "/secret")).trim() } catch (_) { return "" }
}
// العنوان اللي التطبيق بيتصل بيه (wss://الدومين)
function publicUrl() { return $os.getenv("KEMET_LK_PUBLIC") || "" }

// مشرفين الغرفة الصوتية دي بس: [{ uid, name }]
function roomMods(rec) {
  const m = rec ? lib.readJSON(rec, "mods") : null
  return Array.isArray(m) ? m : []
}
// مين يقعد في مجلس العرش ويتحكم: الأدمن وأي مشرف، وصاحب الحفلة في حفلته، ومشرفين الغرفة دي
function isRoyal(app, uid, rec) {
  return isStaff(app, uid, rec) || roomMods(rec).some((m) => m.uid === uid)
}
// من غير مشرفين الغرفة: الأدمن والمشرفين العموم وصاحب الحفلة
function isStaff(app, uid, rec) {
  if (rec && rec.getString("owner") && rec.getString("owner") === uid) return true
  const r = lib.roles(app)
  if (r.admins.indexOf(uid) >= 0) return true
  for (const k in r.mods) if ((r.mods[k] || []).indexOf(uid) >= 0) return true
  return false
}

// noSub = بيدخل الغرفة من غير ما يسمع (المكالمة وهي بترن)
function token(uid, name, room, canPublish, sources, noSub) {
  return $security.createJWT({
    iss: KEY, sub: uid, name,
    video: { room, roomJoin: true, canPublish: !!canPublish, ...(sources ? { canPublishSources: sources } : {}), canSubscribe: !noSub, canPublishData: !noSub },
  }, secret(), 6 * 3600)
}

// نداء على LiveKit (Twirp) — لو مش شغال بنكمّل عادي
function call(method, body) {
  const s = secret()
  if (!s) return null
  const admin = $security.createJWT({ iss: KEY, sub: "kemet-server", video: { roomAdmin: true, roomList: true, ...(method === "DeleteRoom" ? { roomCreate: true } : {}), room: body.room || "" } }, s, 600)
  try {
    const res = $http.send({
      url: apiUrl() + "/twirp/livekit.RoomService/" + method, method: "POST", timeout: 5,
      body: JSON.stringify(body), headers: { "content-type": "application/json", authorization: "Bearer " + admin },
    })
    if (res.statusCode === 404 && method === "ListParticipants" && body.room?.startsWith("live_") && res.json?.code === "not_found") {
      return { participants: [] }
    }
    return res.statusCode === 200 ? res.json : null
  } catch (_) { return null }
}
// يقدر يتكلم ولا لأ (لما يقعد على كرسي أو يتنزّل أو يتكتم)
function setPublish(room, uid, on, sources) {
  return call("UpdateParticipant", { room, identity: uid, permission: { can_publish: !!on, ...(sources ? { can_publish_sources: sources } : {}), can_subscribe: true, can_publish_data: true } })
}
function participants(room) {
  const r = call("ListParticipants", { room })
  return r && r.participants ? r.participants.map((p) => p.identity) : null
}

function readRoom(app, id) {
  let rec
  try { rec = app.findRecordById("voice", String(id || "")) } catch (_) { lib.fail("الغرفة مش موجودة") }
  const seats = lib.readJSON(rec, "seats") || { center: [null, null, null], ring: [], locked: [] }
  seats.locked = seats.locked || []
  return { rec, seats, muted: lib.readJSON(rec, "muted") || {}, hands: lib.readJSON(rec, "hands") || {} }
}
function seatOf(seats, uid) {
  for (const side of ["center", "ring"]) {
    const i = seats[side].findIndex((s) => s && s.uid === uid)
    if (i >= 0) return { side, i }
  }
  return null
}
function clearSeat(seats, uid) {
  const s = seatOf(seats, uid)
  if (s) seats[s.side][s.i] = null
  return s
}
// 🔒 الرقم السري: مشفّر بـ id الغرفة
const pinHash = (rec, pin) => $security.sha256("kemet-pin:" + rec.id + ":" + pin)
// مسموحله يدخل الغرفة المقفولة؟ (المشرفين دايمًا، والباقي لو كتب الرقم صح قبل كده)
function canEnter(app, uid, rec) {
  if (!rec.getBool("locked")) return true
  if (isRoyal(app, uid, rec)) return true
  return !!(lib.readJSON(rec, "passed") || {})[uid]
}
// ⛔ ممنوع من الروم دي؟
function isBanned(rec, uid) {
  return (lib.readJSON(rec, "banned") || []).some((x) => x.uid === uid)
}
function save(app, v) {
  v.rec.set("seats", v.seats); v.rec.set("muted", v.muted); v.rec.set("hands", v.hands)
  app.save(v.rec)
}

function logOp(rec, user, action) {
  const old = lib.readJSON(rec, "opsLog")
  const log = Array.isArray(old) ? old : []
  rec.set("opsLog", [{ at: Date.now(), name: user.getString("name").slice(0, 80), action }, ...log].slice(0, 50))
}

// UTF-8 → base64 (الـ JSVM مفيهوش btoa)
function b64(str) {
  const bytes = []
  for (const ch of str) {
    let c = ch.codePointAt(0)
    if (c < 0x80) bytes.push(c)
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63))
    else if (c < 0x10000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63))
    else bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63))
  }
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
  let o = ""
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0)
    o += A[(n >> 18) & 63] + A[(n >> 12) & 63] + (i + 1 < bytes.length ? A[(n >> 6) & 63] : "=") + (i + 2 < bytes.length ? A[n & 63] : "=")
  }
  return o
}

module.exports = { b64, logOp, isBanned, secret, publicUrl, isRoyal, isStaff, roomMods, pinHash, canEnter, token, call, setPublish, participants, readRoom, seatOf, clearSeat, save }
