/// <reference path="../pb_data/types.d.ts" />
// 🎁 الهدية الحصرية بتاعة VIP3 (العنقاء القرمزي) في نظام هدايا الفيديو الحالي: مسودة مش منشورة ومن غير سعر
// الفيديو بخلفية خضرا (key أخضر)
// الإدارة هي اللي بتحدد سعرها وبتنشرها من «استوديو هدايا الفيديو» (السيرفر مابيسمحش بالنشر من غير سعر)
// مفيش أي تعديل على النظام المالي أو الهدايا الموجودة
migrate((app) => {
  try { app.findFirstRecordByFilter("vgifts", "gid = 'v_vip3phoenix'"); return } catch (_) {}
  const dir = (typeof __hooks !== "undefined" ? __hooks : "pb_hooks") + "/../seed/"
  const r = new Record(app.findCollectionByNameOrId("vgifts"))
  r.set("gid", "v_vip3phoenix"); r.set("name", "هدية العنقاء الحصرية"); r.set("price", 0); r.set("cat", "vip"); r.set("status", "draft"); r.set("sort", 0)
  r.set("cfg", { key: [12, 227, 22], auto: true, cut: 0.85, soft: 0.95, spill: 1, size: 80, x: 0, y: 0, sound: true, inA: "fade", rate: 1, loops: 1, dim: 0, flip: false, op: 100, t0: 0, t1: 0, edge: 0, vip: 3 })
  try {
    r.set("video", $filesystem.fileFromPath(dir + "vip3_exclusive_gift.mp4"))
    r.set("poster", $filesystem.fileFromPath(dir + "vip3_exclusive_gift.webp"))
  } catch (err) { console.log("vip3 gift seed: file missing " + err) }
  app.save(r)
}, (app) => {
  try {
    const r = app.findFirstRecordByFilter("vgifts", "gid = 'v_vip3phoenix'")
    if (r.getString("status") === "draft") app.delete(r)
  } catch (_) {}
})
