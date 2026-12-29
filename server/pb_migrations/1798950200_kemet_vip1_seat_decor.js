/// <reference path="../pb_data/types.d.ts" />
// 🎙 VIP1: هالة المايك أصغر (مابتدخلش على الكراسي اللي جنبها)، والسماعات والمايك فوق الصورة بدل ما يغطّوا الاسم
// بيعدّل بس القطع اللي لسه بإعدادات البداية (لو الأدمن عدّلها من مركز الإدارة مابنلمسهاش)
const FIX = [
  { cat: "wave", old: (c) => c.size === 277, set: (c) => { c.size = 160 }, back: (c) => { c.size = 277 } },
  { cat: "mic", old: (c) => c.pos?.seat?.x === 36 && c.pos.seat.y === 30 && c.pos.seat.size === 40, set: (c) => { Object.assign(c.pos.seat, { x: 40, y: -30, size: 34 }) }, back: (c) => { Object.assign(c.pos.seat, { x: 36, y: 30, size: 40 }) } },
  { cat: "headphones", old: (c) => c.pos?.seat?.x === -36 && c.pos.seat.y === 30 && c.pos.seat.size === 40, set: (c) => { Object.assign(c.pos.seat, { x: -40, y: -30, size: 34 }) }, back: (c) => { Object.assign(c.pos.seat, { x: -36, y: 30, size: 40 }) } },
]
function run(app, down) {
  for (const f of FIX) {
    let list = []
    try { list = app.findRecordsByFilter("vip_items", "level = 1 && cat = {:c}", "", 50, 0, { c: f.cat }) } catch (_) { continue }
    for (const r of list) {
      let c = {}
      try { c = JSON.parse(r.getString("cfg") || "{}") } catch (_) { continue }
      const isNew = f.cat === "wave" ? c.size === 160 : c.pos?.seat?.y === -30 && c.pos.seat.size === 34
      if (down ? !isNew : !f.old(c)) continue
      down ? f.back(c) : f.set(c)
      r.set("cfg", c)
      app.save(r)
    }
  }
}
migrate((app) => run(app, false), (app) => run(app, true))
