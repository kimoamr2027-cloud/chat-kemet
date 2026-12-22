// مساعد النسخة الاحتياطية: مين مسموح له يوصل للنسخة (أدمن أو مفتاح GitHub السري)
function path() { return $os.getenv("KEMET_OFFSITE") || "/opt/kemet/offsite/kemet-backup.enc" }
function dir() { return path().replace(/[^/]*$/, "") }
function tokenFile() { return dir() + "backup.token" }
function access(e) {
  const lib = require(`${__hooks}/lib.js`)
  const ip = e.realIP()
  const uid = e.auth ? e.auth.id : ""
  if (uid && require(`${__hooks}/ownerlib.js`).can(e.app, uid, "backup")) return { path: path(), who: "admin:" + uid }
  const given = String(e.request.header.get("X-Kemet-Backup-Token") || "")
  let saved = ""
  try { saved = toString($os.readFile(tokenFile())).trim() } catch (_) {}
  if (given && saved.length >= 32 && $security.equal($security.sha256(given), $security.sha256(saved))) return { path: path(), who: "token" }
  e.app.logger().warn("backup access denied", "ip", ip, "uid", uid, "hasToken", !!given)
  lib.forbid("مش مسموح")
}

module.exports = { path, dir, tokenFile, access }
