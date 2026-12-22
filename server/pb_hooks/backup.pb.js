// النسخة الاحتياطية المقفولة: GitHub بيسحبها كل يوم ويحفظها برّه السيرفر.
// الملف متشفّر بالمفتاح العام (server/backup/pub.pem)، ومحدش يقدر يفتحه غير اللي معاه المفتاح الخاص (الأدمن).
// الوصول (حالة النسخة وتنزيلها) مش متاح لأي حد: لازم واحد من الاتنين:
//   ١) أدمن مسجّل دخول، أو
//   ٢) مفتاح الوصول السري (X-Kemet-Backup-Token) — ده اللي GitHub بيستخدمه (secret: KEMET_BACKUP_TOKEN).
// المفتاح بيتعمل على السيرفر أول مرة الأدمن يطلبه من لوحة الأدمن، ومتخزّن في ملف مقفول (0600) جنب النسخة — مش في مكان متاح على النت.
// كل محاولة (ناجحة أو مرفوضة) بتتسجل في Logs بتاع PocketBase.

routerAdd("GET", "/api/kemet/backup/status", (e) => {
  const a = require(`${__hooks}/backuplib.js`).access(e)
  let info = ""
  try { info = toString($os.readFile(a.path + ".txt")).trim() } catch (_) {}
  if (!info) return e.json(200, { ok: false })
  const [at, size] = info.split(" ")
  return e.json(200, { ok: true, at, size: parseInt(size, 10) || 0 })
})

routerAdd("GET", "/api/kemet/backup/file", (e) => {
  const a = require(`${__hooks}/backuplib.js`).access(e)
  let data
  try { data = $os.readFile(a.path) } catch (_) { return e.json(404, { message: "لسه مفيش نسخة" }) }
  e.app.logger().info("backup downloaded", "by", a.who, "ip", e.realIP())
  e.response.header().set("Content-Disposition", "attachment; filename=kemet-backup.enc")
  e.response.header().set("Cache-Control", "no-store")
  return e.blob(200, "application/octet-stream", data)
})

// الأدمن بس: مفتاح الوصول اللي يتحط في GitHub (Settings ← Secrets ← KEMET_BACKUP_TOKEN)
// أول مرة بيتعمل مفتاح عشوائي (٤٨ حرف)، و rotate=1 بيعمل واحد جديد (القديم يبطل على طول)
routerAdd("POST", "/api/kemet/backup/token", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "backup")) lib.forbid("للأدمن بس")
  const BL = require(`${__hooks}/backuplib.js`)
  const dir = BL.dir(), tokenFile = BL.tokenFile()
  const b = e.requestInfo().body || {}
  let tok = ""
  try { tok = toString($os.readFile(tokenFile)).trim() } catch (_) {}
  if (tok.length < 32 || b.rotate) {
    tok = $security.randomStringWithAlphabet(48, "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789")
    try { $os.mkdirAll(dir, 0o700) } catch (_) {}
    $os.writeFile(tokenFile, tok, 0o600)
    e.app.logger().info("backup token created", "by", e.auth.id, "rotate", !!b.rotate)
  }
  return e.json(200, { token: tok })
}, $apis.requireAuth("users"))
