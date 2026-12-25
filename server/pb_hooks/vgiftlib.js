// 🦁 هدايا الفيديو الشفافة: أدوات مشتركة (الـ routes مابتشوفش الدوال اللي برة)
const VG_CATS = ["star", "pop", "luck", "flag"]

function customSections(app) {
  const lib = require(`${__hooks}/lib.js`)
  try {
    const data = lib.readJSON(app.findRecordById("config", "giftsections"), "data")
    return Array.isArray(data?.sections) ? data.sections : []
  } catch (_) { return [] }
}

function validCategory(app, id) {
  return VG_CATS.includes(id) || customSections(app).some((entry) => entry.id === id)
}

function vgOut(r) {
  const lib = require(`${__hooks}/lib.js`)
  return { id: r.id, gid: r.getString("gid"), name: r.getString("name"), price: r.getInt("price"), cat: r.getString("cat"), status: r.getString("status"), video: r.getString("video"), song: r.getString("song"), poster: r.getString("poster"), cfg: lib.readJSON(r, "cfg") || {}, sort: r.getInt("sort"), collectionId: r.collection().id }
}

// الإعدادات المسموحة بس، وكل رقم في حدوده
function vgCfg(raw) {
  let c = raw
  if (typeof c === "string") { try { c = JSON.parse(c) } catch (_) { c = {} } }
  if (!c || typeof c !== "object") c = {}
  const num = (v, lo, hi, d) => { const n = Number(v); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
  const key = Array.isArray(c.key) && c.key.length === 3 ? c.key.map((x) => Math.round(num(x, 0, 255, 0))) : [0, 255, 0]
  return {
    key, auto: c.auto !== false,
    cut: num(c.cut, 0.2, 1.2, 0.85), soft: num(c.soft, 0.02, 2, 0.95), spill: num(c.spill, 0, 1, 1),
    fit: c.fit === "contain" || c.fit === "cover" ? c.fit : "",
    size: num(c.size, 20, 140, 80), x: num(c.x, -70, 70, 0), y: num(c.y, -70, 70, 0),
    inA: ["fade", "zoom", "up", "none"].indexOf(c.inA) >= 0 ? c.inA : "fade", rate: num(c.rate, 0.5, 2, 1), loops: Math.round(num(c.loops, 1, 3, 1)),
    dim: num(c.dim, 0, 70, 0), flip: c.flip === true, op: num(c.op, 20, 100, 100),
    dur: num(c.dur, 0.5, 60, 6), w: Math.round(num(c.w, 0, 8000, 0)), h: Math.round(num(c.h, 0, 8000, 0)),
    sound: c.sound !== false,
    // 🎵 علو صوت الهدية (الملف المرفوع) من ٠ لـ ١٠٠
    vol: Math.round(num(c.vol, 0, 100, 100)),
    // ✂️ قص الأجناب [شمال، فوق، يمين، تحت] كنسبة (لحد ٤٥٪ من كل ناحية)
    // 🗑️ اتحذفت من اللوحة بعد ما اتبعتت: مخفية للأبد، بس فاضلة في حائط الهدايا وسجل الأعضاء
    gone: c.gone === true,
    // ✂️ قص الوقت + 🧽 تنضيف الحواف + 🗓️ مواعيد الظهور (مللي ثانية، 0 = من غير حد)
    t0: num(c.t0, 0, 60, 0), t1: num(c.t1, 0, 60, 0), edge: num(c.edge, 0, 0.9, 0),
    from: Math.round(num(c.from, 0, 4102444800000, 0)), to: Math.round(num(c.to, 0, 4102444800000, 0)),
    crop: Array.isArray(c.crop) && c.crop.length === 4 ? c.crop.map((x) => Math.round(num(x, 0, 0.45, 0) * 1000) / 1000) : [0, 0, 0, 0],
  }
}

module.exports = { customSections, validCategory, vgOut, vgCfg }
