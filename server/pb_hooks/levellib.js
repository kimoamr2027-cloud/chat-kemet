// ⭐ مستوى العضو
// النقط: دقيقة في الغرفة الصوتية = ١، رسالة في غرفة دردشة = ١ (الاتنين بحد أقصى ٣٠٠ في اليوم)
// الهدايا: كل ١٠ كوينز بتبعتها = ١، وكل ٢٠ كوين بتجيلك = ١ (من غير حد)
const DAY_CAP = 300
const dayNum = () => require(`${__hooks}/cairo.js`).dayNum(Date.now()) // توقيت مصر بالصيفي
const levelOf = (xp) => Math.min(99, Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1)
const xpFor = (lv) => 100 * (lv - 1) * (lv - 1)

function add(app, uid, n, capped) {
  n = Math.floor(n)
  if (!uid || !(n > 0)) return 0
  let r = null
  try { r = app.findRecordById("levels", uid) } catch (_) {
    r = new Record(app.findCollectionByNameOrId("levels"))
    r.set("id", uid)
  }
  if (capped) {
    const d = dayNum()
    if (r.getInt("day") !== d) { r.set("day", d); r.set("dxp", 0) }
    n = Math.min(n, DAY_CAP - r.getInt("dxp"))
    if (n <= 0) return 0
    r.set("dxp", r.getInt("dxp") + n)
  }
  r.set("xp", r.getInt("xp") + n)
  try { app.save(r) } catch (err) { console.log("level save: " + err); return 0 }
  return n
}

module.exports = { DAY_CAP, levelOf, xpFor, add }
