/// <reference path="../pb_data/types.d.ts" />
// حالة السيرفر (من غير أي بيانات خاصة): نفتحها من المتصفح علشان نتأكد إنه شغال
routerAdd("GET", "/api/kemet/status", (e) => {
  // عام (لأي حد): حالة الخدمة بس — من غير أي تفاصيل عن السيرفر (الذاكرة/المعالج/الهارد/الـ commit)
  // التفاصيل في /api/kemet/status/full للأدمن (أو لفحص GitHub بمفتاح التشغيل)
  let voice = "off"
  try {
    const vl = require(`${__hooks}/voicelib.js`)
    if (vl.secret() && vl.publicUrl()) voice = vl.participants("kings") === null ? "no-livekit" : "on"
  } catch (_) {}
  return e.json(200, { ok: true, voice })
})

// التفاصيل الفنية: للأدمن المسجّل دخول، أو بمفتاح التشغيل (نفس مفتاح النسخة الاحتياطية اللي في GitHub Secrets)
routerAdd("GET", "/api/kemet/status/full", (e) => {
  require(`${__hooks}/backuplib.js`).access(e)
  let collections = 0
  try { collections = $app.findAllCollections().filter((c) => !c.system).length } catch (_) {}
  // الصوت المباشر: جاهز لو مفتاح LiveKit موجود والسيرفر شغال من ورا Caddy
  let voice = "off"
  try {
    const vl = require(`${__hooks}/voicelib.js`)
    if (vl.secret() && vl.publicUrl()) voice = vl.participants("kings") === null ? "no-livekit" : "on"
  } catch (_) {}
  // حمل السيرفر (علشان نعرف لو التقل من السيرفر): المعالج والذاكرة والبرامج الشغالة
  let load = "", mem = "", cpus = "", disk = ""
  try { load = toString($os.readFile("/proc/loadavg")).trim() } catch (_) {}
  try {
    const m = toString($os.readFile("/proc/meminfo"))
    const kb = (k) => { const x = new RegExp(k + ":\\s+(\\d+)").exec(m); return x ? Math.round(parseInt(x[1], 10) / 1024) : 0 }
    mem = "total " + kb("MemTotal") + "MB, available " + kb("MemAvailable") + "MB, swap free " + kb("SwapFree") + "/" + kb("SwapTotal") + "MB"
  } catch (_) {}
  try { cpus = toString($os.cmd("nproc").output()).trim() } catch (_) {}
  try { disk = toString($os.cmd("sh", "-c", "df -h / | tail -1").output()).trim() } catch (_) {}
  // آخر commit السيرفر سحبه (علشان فحص GitHub يتأكد إن التحديث وصل)
  let commit = ""
  try { commit = toString($os.cmd("git", "-C", $os.getenv("KEMET_REPO") || "/opt/kemet/repo", "rev-parse", "HEAD").output()).trim().slice(0, 40) } catch (_) {}
  return e.json(200, {
    ok: true,
    voice,
    server: { cpus, load, mem, disk }, // من غير قايمة البرامج الشغالة
    app: "chat-kemet",
    commit,
    collections,
    time: new Date().toISOString(),
  })
})

// أمر فتح بورتات الصوت في Oracle — رابط قصير علشان يتكتب بالإيد في Cloud Shell من الموبايل:
//   curl -sL 158-101-231-239.sslip.io/v | bash
routerAdd("GET", "/v", (e) => {
  const repo = $os.getenv("KEMET_REPO") || "/opt/kemet/repo"
  try { return e.string(200, toString($os.readFile(repo + "/server/oci-voice-ports.sh"))) } catch (_) { return e.string(404, "echo not found") }
})
