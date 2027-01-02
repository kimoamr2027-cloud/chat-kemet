/// <reference path="../pb_data/types.d.ts" />
// 🎁 الهدية الحصرية بتاعة VIP2 (التنين الزمردي) في نظام هدايا الفيديو الحالي: مسودة مش منشورة ومن غير سعر
// الفيديو بخلفية زرقا (key أزرق، مش أخضر علشان الزمردي مايتشالش)
// الإدارة هي اللي بتحدد سعرها وبتنشرها من «استوديو هدايا الفيديو» (السيرفر مابيسمحش بالنشر من غير سعر)
// مفيش أي تعديل على النظام المالي أو الهدايا الموجودة
migrate((app) => {
  try { app.findFirstRecordByFilter("vgifts", "gid = 'v_vip2dragon'"); return } catch (_) {}
  const dir = (typeof __hooks !== "undefined" ? __hooks : "pb_hooks") + "/../seed/"
  const r = new Record(app.findCollectionByNameOrId("vgifts"))
  r.set("gid", "v_vip2dragon"); r.set("name", "هدية التنين الزمردي"); r.set("price", 0); r.set("cat", "vip"); r.set("status", "draft"); r.set("sort", 0)
  r.set("cfg", { key: [3, 8, 225], auto: true, cut: 0.85, soft: 0.95, spill: 1, size: 80, x: 0, y: 0, sound: true, inA: "fade", rate: 1, loops: 1, dim: 0, flip: false, op: 100, t0: 0, t1: 0, edge: 0, vip: 2 })
  try {
    r.set("video", $filesystem.fileFromPath(dir + "vip2_exclusive_gift.mp4"))
    r.set("poster", $filesystem.fileFromPath(dir + "vip2_exclusive_gift.webp"))
  } catch (err) { console.log("vip2 gift seed: file missing " + err) }
  app.save(r)
}, (app) => {
  try {
    const r = app.findFirstRecordByFilter("vgifts", "gid = 'v_vip2dragon'")
    if (r.getString("status") === "draft") app.delete(r)
  } catch (_) {}
})
