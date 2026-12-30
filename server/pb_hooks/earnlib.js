// 💎 سياسة الأرباح: الإعدادات (اختيارات جاهزة + خطط) + قاعدة السبع أيام + حساب الأرباح من الهدايا
// المرحلة الأولى: الأرباح بتتحسب وتظهر للمضيف بس — مفيش سحب. والنظام مقفول افتراضياً.
// بيتحمّل بـ require جوه كل handler

const DAY = 86400000
const NOTICE_DAYS = 7 // 🔒 ثابتة: أي تغيير في إعداد شغال بيتعلن ويبدأ بعد ٧ أيام
const KV = "earnpolicy"

// كل إعداد: k = المفتاح، q = السؤال، opts = [القيمة، النص]، rec = المقترح، live = بيأثر دلوقتي (المرحلة الأولى)
// اللي live: false بيتحفظ بس، وبيشتغل في المراحل الجاية (السحب، التارجت، الوكالات...)
const pct = (a) => a.map((x) => [x, x + "%"])
const SCHEMA = [
  { g: "gifts", t: "🎁 الهدايا", items: [
    { k: "mode", q: "طريقة حساب المضيف", opts: [["pct", "نسبة من كل هدية"], ["salary", "💎 راتب بالماس كل أسبوع"]], rec: "pct", live: true, hint: "الراتب بالماس: جدول المستويات تحت" },
    { k: "hostPct", q: "نسبة المضيف من الهدية", opts: pct([30, 35, 40, 45, 50]), rec: 40, live: true },
    { k: "free", q: "الكوينز المجانية تعمل أرباح؟", opts: [["no", "لا"], ["half", "نص النسبة"], ["full", "زي المدفوعة"]], rec: "no", live: true },
    { k: "lucky", q: "هدايا الحظ تعمل أرباح؟", opts: [[false, "لا"], [true, "أيوه"]], rec: false, live: true },
    { k: "video", q: "زيادة لهدايا الفيديو", opts: [[0, "زي العادية"], [5, "+5%"], [10, "+10%"]], rec: 5, live: true },
  ] },
  { g: "agent", t: "🏢 عمولة الوكيل", items: [
    { k: "agent", q: "نظام العمولة", opts: [["flat10", "ثابتة 10%"], ["t8", "مستويات 8–15%"], ["t10", "مستويات 10–20%"]], rec: "t8", live: true },
    { k: "agentFrom", q: "العمولة من نصيب مين؟", opts: [["chat", "من نصيب الشات"]], rec: "chat", live: true, hint: "المضيف مايتخصمش منه" },
    { k: "who", q: "مين بيكسب أرباح", opts: [["agency", "أعضاء الوكالات بس"], ["all", "أي عضو"]], rec: "agency", live: true },
    { k: "verified", q: "زيادة للمضيف الموثّق", opts: [[0, "مفيش"], [5, "+5%"], [10, "+10%"]], rec: 5, live: false },
  ] },
  { g: "money", t: "💱 العملة والتحويل", items: [
    { k: "currency", q: "العملة الأساسية", opts: [["egp", "جنيه"], ["usd", "دولار"], ["both", "الاتنين"]], rec: "egp", live: true, hint: "سعر الدولار واحد للموقع كله، بيتغيّر من «💳 الشحن»" },
    { k: "rate", q: "كل كام أرباح = 1 جنيه", opts: [[65, "65"], [100, "100"], [125, "125"]], rec: 100, live: true, hint: "الشحن: 50 كوين بجنيه (العضو بيشوفها 1,500)" },
    { k: "holdDays", q: "انتظار الأرباح الجديدة", opts: [[0, "على طول"], [3, "3 أيام"], [7, "7 أيام"], [14, "14 يوم"]], rec: 0, live: true },
  ] },
  { g: "withdraw", t: "💸 السحب", items: [
    { k: "wOn", q: "طلبات السحب", opts: [[false, "مقفولة"], [true, "مفتوحة"]], rec: false, live: false, hint: "فتح وقفل السحب فوري" },
    { k: "minW", q: "أقل سحب", opts: [[250, "250 ج"], [500, "500 ج"], [1000, "1,000 ج"]], rec: 500, live: true },
    { k: "freq", q: "مرات السحب", opts: [["daily", "يومي"], ["weekly", "أسبوعي"], ["half", "مرتين في الشهر"], ["monthly", "شهري"]], rec: "weekly", live: true },
    { k: "monthMax", q: "حد أقصى في الشهر", opts: [[10000, "10K ج"], [20000, "20K ج"], [50000, "50K ج"], [0, "مفتوح"]], rec: 20000, live: true },
    { k: "age", q: "أقل عمر للحساب", opts: [[7, "7 أيام"], [30, "30 يوم"], [60, "60 يوم"]], rec: 30, live: true },
    { k: "wMethods", q: "طرق الاستلام", opts: [["all", "المحافظ + إنستاباي + بنك"], ["vc_ip", "المحافظ + إنستاباي"], ["vc", "فودافون كاش بس"]], rec: "all", live: true },
  ] },
  { g: "target", t: "🏅 التارجت والمكافآت", items: [
    { k: "tOn", q: "التارجت والمكافآت", opts: [[false, "مقفول"], [true, "شغال"]], rec: false, live: false, hint: "التشغيل والإيقاف فوري" },
    { k: "validH", q: "ساعات المايك لليوم الصالح", opts: [[1, "ساعة"], [2, "ساعتين"], [3, "3 ساعات"]], rec: 2, live: true },
    { k: "needEarn", q: "لازم أرباح في اليوم الصالح؟", opts: [[false, "لا"], [true, "أيوه"]], rec: true, live: true },
    { k: "tierSet", q: "صعوبة مستويات البونص", opts: [["easy", "سهلة"], ["mid", "متوسطة"], ["hard", "صعبة"]], rec: "mid", live: true },
    { k: "tiers", q: "عدد مستويات البونص", opts: [[3, "3"], [4, "4"], [5, "5"]], rec: 4, live: true },
    { k: "topBonus", q: "أعلى بونص شهري", opts: pct([8, 12, 15]), rec: 12, live: true, hint: "من أرباح هدايا الشهر" },
    { k: "missed", q: "لو فوّت التارجت", opts: [["none", "مفيش بونص بس"]], rec: "none", live: true, hint: "من غير عقوبة" },
    { k: "newAmt", q: "مكافأة المضيف الجديد (لكل يوم صالح)", opts: [[0, "مقفول"], [1000, "1,000"], [2000, "2,000"], [3000, "3,000"]], rec: 2000, live: true },
    { k: "newDays", q: "مدة مكافأة المضيف الجديد", opts: [[7, "7 أيام"], [14, "14 يوم"], [30, "30 يوم"]], rec: 14, live: true },
    { k: "invite", q: "مكافأة جلب مضيف (بعد 7 أيام صالحة)", opts: [[0, "مقفول"], [10000, "10K"], [20000, "20K"], [50000, "50K"]], rec: 20000, live: true },
  ] },
  { g: "community", t: "🏠 الشحن والروم والعائلات", items: [
    { k: "cOn", q: "نصيب الروم + التحويل لكوينز + الرواتب + وكلاء الشحن", opts: [[false, "مقفول"], [true, "شغال"]], rec: false, live: false, hint: "التشغيل والإيقاف فوري" },
    { k: "topupExtra", q: "كوينز زيادة في باقات الشحن الكبيرة", opts: [[0, "مفيش"], [5, "لحد 5%"], [10, "لحد 10%"]], rec: 5, live: false, hint: "مش شغال — أي تغيير في أسعار الشحن محتاج موافقتك" },
    { k: "seller", q: "خصم وكيل الشحن", opts: pct([5, 8, 10]), rec: 8, live: true },
    { k: "convert", q: "تحويل الأرباح لكوينز", opts: [["off", "مقفول"], ["same", "نفس السعر"], ["plus10", "+10% زيادة"]], rec: "plus10", live: true },
    { k: "roomPct", q: "نصيب صاحب الروم من الهدايا", opts: pct([0, 2, 3, 5]), rec: 3, live: true, hint: "في نظام الراتب بيتخصم من ماس المضيف" },
    { k: "mods", q: "رواتب المشرفين", opts: [["off", "مقفولة"], [20000, "20K"], [30000, "30K"]], rec: "off", live: true },
    { k: "families", q: "العائلات", opts: [[false, "مقفولة"], [true, "مفتوحة"]], rec: true, live: false, hint: "بيشتغل في المرحلة الجاية" },
    { k: "famMax", q: "أقصى أعضاء العائلة", opts: [[30, "30"], [50, "50"], [100, "100"]], rec: 50, live: false, hint: "بيشتغل في المرحلة الجاية" },
    { k: "famReward", q: "مكافأة مستوى العائلة", opts: [["frame", "إطار"], ["frame_entry", "إطار + دخولية"], ["all", "إطار + دخولية + ثيم"]], rec: "frame_entry", live: false, hint: "بيشتغل في المرحلة الجاية" },
  ] },
  { g: "contests", t: "🏆 المسابقات والأمان (المرحلة الجاية)", items: [
    { k: "contest", q: "مدة المسابقة", opts: [["daily", "يومي"], ["weekly", "أسبوعي"], ["monthly", "شهري"]], rec: "weekly", live: false },
    { k: "prize", q: "جايزة المركز الأول", opts: [["title", "لقب + إطار"], ["50k", "50K أرباح"], ["100k", "100K أرباح + لقب"]], rec: "100k", live: false },
    { k: "vip", q: "مكافأة VIP الشهرية", opts: [["frame", "إطار"], ["frame_entry", "إطار + دخولية"], ["all", "إطار + دخولية + ثيم"]], rec: "frame_entry", live: false, hint: "من غير كوينز" },
    { k: "flagPct", q: "مراجعة لو أرباح المضيف من عضو واحد أكتر من", opts: pct([70, 80, 90]), rec: 80, live: false },
    { k: "sameDevice", q: "هدايا بين حسابات نفس الجهاز", opts: [["review", "مراجعة"], ["block", "منع"]], rec: "block", live: false },
  ] },
]
const ITEMS = {}
for (const s of SCHEMA) for (const it of s.items) ITEMS[it.k] = it

// المقترح لكل إعداد + النظام مقفول
function defaults() {
  const d = { on: false }
  for (const k in ITEMS) d[k] = ITEMS[k].rec
  return d
}
// 3 خطط جاهزة (بتغيّر الإعدادات المهمة بس، والباقي على المقترح)
const PRESETS = {
  safe: { name: "🛡️ محافظة", note: "مكسب الشات أعلى", set: { hostPct: 30, agent: "flat10", holdDays: 14, minW: 1000, freq: "half", monthMax: 10000, video: 0 } },
  balanced: { name: "⚖️ متوازنة", note: "مقترحة", set: {} },
  growth: { name: "🚀 جذابة للمضيفين", note: "نمو أسرع", set: { hostPct: 50, agent: "t10", holdDays: 3, minW: 250, freq: "weekly", monthMax: 50000, video: 10 } },
}
for (const p in PRESETS) PRESETS[p].cfg = Object.assign(defaults(), PRESETS[p].set)

// مستويات عمولة الوكيل حسب أرباح مضيفين الوكالة في الشهر ده
const AGENT_TIERS = {
  flat10: [[0, 10, "—"]],
  t8: [[0, 8, "C"], [1e6, 10, "B"], [5e6, 12, "A"], [2e7, 15, "S"]],
  t10: [[0, 10, "C"], [1e6, 13, "B"], [5e6, 16, "A"], [2e7, 20, "S"]],
}
function agentTier(mode, monthBase) {
  const t = AGENT_TIERS[mode] || AGENT_TIERS.t8
  let r = t[0]
  for (const x of t) if (monthBase >= x[0]) r = x
  return { pct: r[1], tier: r[2] }
}

function same(a, b) { return JSON.stringify(a) === JSON.stringify(b) }
// تنضيف: أي قيمة مش من الاختيارات = ترجع للقيمة الحالية
function clean(input, base) {
  const out = Object.assign({}, base)
  if (input && typeof input.on === "boolean") out.on = input.on
  for (const k in ITEMS) {
    if (!input || !(k in input)) continue
    if (ITEMS[k].opts.some((o) => same(o[0], input[k]))) out[k] = input[k]
  }
  return out
}
// الفرق بين إعدادين: [{k, q, from, to, live}]
function diff(a, b) {
  const out = []
  if (!!a.on !== !!b.on) out.push({ k: "on", q: "نظام الأرباح", from: a.on ? "شغال" : "مقفول", to: b.on ? "شغال" : "مقفول", live: true })
  for (const k in ITEMS) {
    if (same(a[k], b[k])) continue
    const lbl = (v) => { const o = ITEMS[k].opts.find((x) => same(x[0], v)); return o ? o[1] : String(v) }
    out.push({ k, q: ITEMS[k].q, from: lbl(a[k]), to: lbl(b[k]), live: !!ITEMS[k].live })
  }
  return out
}
const txt = (changes) => changes.map((c) => c.q + " " + c.from + " ← " + c.to).join("، ")

function readKv(app) { return require(`${__hooks}/ownerlib.js`).kv(app, KV) }
function writeKv(app, d) { require(`${__hooks}/ownerlib.js`).setKv(app, KV, d) }

// الإعدادات الحالية — ولو فيه تغيير معاده جه، بيتطبق هنا (أول ما حد يطلب السياسة)
function state(app) {
  const d = readKv(app)
  let cfg = clean(d.cfg || {}, defaults())
  let v = d.v || 1
  let pending = d.pending || null
  // ⚡ مرة واحدة (بأمر المالك): الماس ينزل جاهز على طول، وباقي آخر سياسة زي ما هي
  const ol = require(`${__hooks}/ownerlib.js`)
  if (!ol.kv(app, "earnhold0").done) {
    ol.setKv(app, "earnhold0", { done: true, at: Date.now(), from: cfg.holdDays })
    if (cfg.holdDays !== 0) {
      const from = cfg.holdDays
      cfg = Object.assign({}, cfg, { holdDays: 0 }); v += 1
      if (pending && pending.cfg) pending = Object.assign({}, pending, { cfg: Object.assign({}, pending.cfg, { holdDays: 0 }) })
      writeKv(app, { cfg, v, pending })
      try { ol.audit(app, "system", "earn", "الماس بقى بينزل جاهز على طول (انتظار الأرباح " + from + " ← على طول)", "", {}) } catch (_) {}
    }
  }
  if (pending && pending.at <= Date.now()) {
    const next = clean(pending.cfg, cfg)
    const changes = diff(cfg, next)
    cfg = next; v += 1
    const done = pending
    pending = null
    writeKv(app, { cfg, v, pending: null, applied: { at: done.at, reason: done.reason } })
    try { require(`${__hooks}/ownerlib.js`).audit(app, done.by || "system", "earn", "اتطبق تغيير سياسة الأرباح: " + txt(changes).slice(0, 120), "", { changes, reason: done.reason }) } catch (_) {}
  }
  return { cfg, v, pending }
}
function policy(app) { return state(app).cfg }
// ⏳ مدة انتظار الأرباح الجديدة (0 = الماس بيبقى جاهز على طول)
function holdMs(P) { const d = Number(P && P.holdDays); return (d >= 0 ? d : 7) * DAY }

function pick(cfg, changes) { const o = {}; for (const c of changes) o[c.k] = cfg[c.k]; return o }
// حفظ من لوحة المالك:
// - النظام مقفول (محدش بيكسب) أو التغيير في إعدادات المراحل الجاية بس → يتطبق فوراً
// - إيقاف الحساب بس (من غير أي تغيير تاني) → فوراً (مابيمسّش الأرباح القديمة)
// - غير كده → يتعلن ويبدأ بعد ٧ أيام بالظبط
function save(app, uid, input, reason) {
  const st = state(app)
  const next = clean(input, st.cfg)
  const changes = diff(st.cfg, next)
  if (!changes.length) return { ok: true, changes: [], immediate: true, cfg: st.cfg, pending: st.pending }
  // ⚡ كل التغييرات بتتطبق على طول (المالك شال فترة الـ٧ أيام)
  const immediate = true
  const ol = require(`${__hooks}/ownerlib.js`)
  const why = String(reason || "").trim().slice(0, 120)
  if (immediate) {
    // التغيير الفوري بيتطبق كمان على التغيير المتجدول (علشان مايرجعش القيمة القديمة لما ييجي معاده)
    const pending = st.pending ? Object.assign({}, st.pending, { cfg: Object.assign({}, st.pending.cfg, pick(next, changes)) }) : null
    writeKv(app, { cfg: next, v: st.v + 1, pending })
    ol.audit(app, uid, "earn", "غيّر سياسة الأرباح (فوري): " + txt(changes).slice(0, 120), "", { changes, reason: why })
    return { ok: true, changes, immediate: true, cfg: next, pending }
  }
  if (why.length < 3) require(`${__hooks}/lib.js`).fail("اكتب سبب التغيير — بيظهر للمضيفين")
  const at = Date.now() + NOTICE_DAYS * DAY
  const pending = { cfg: next, at, reason: why, by: uid, created: Date.now(), changes }
  writeKv(app, { cfg: st.cfg, v: st.v, pending })
  ol.audit(app, uid, "earn", "جدول تغيير سياسة الأرباح بعد ٧ أيام: " + txt(changes).slice(0, 110), "", { changes, reason: why, at })
  return { ok: true, changes, immediate: false, cfg: st.cfg, pending }
}
function cancel(app, uid) {
  const st = state(app)
  if (!st.pending) return false
  writeKv(app, { cfg: st.cfg, v: st.v, pending: null })
  require(`${__hooks}/ownerlib.js`).audit(app, uid, "earn", "لغى تغيير سياسة الأرباح المتجدول", "", { changes: st.pending.changes || [] })
  return true
}

function monthKey(ms) { return require(`${__hooks}/cairo.js`).local(ms).toISOString().slice(0, 7) }
function sumQ(app, sql, params) {
  const m = new DynamicModel({ n: 0 })
  app.db().newQuery(sql).bind(params || {}).one(m)
  return m.n || 0
}

// 🎁 هدية اتبعتت: احسب أرباح المضيف والوكيل (جوه نفس الـ transaction بتاعة الهدية)
// x = { from, to, gift, giftId, room, coins (الكوينز العادية اللي اتصرفت), paid (منها مدفوع), lucky, self, admin }
function accrue(tx, x) {
  const st = state(tx), P = st.cfg, v = st.v
  if (!P.on || x.self || x.admin || !x.to) return null
  const SAL = P.mode === "salary"
  if (x.lucky && !P.lucky && !SAL) return null
  const paid = Math.max(0, Math.min(x.paid || 0, x.coins || 0))
  const freeUsed = Math.max(0, (x.coins || 0) - paid)
  const base = Math.floor(paid + (P.free === "full" ? freeUsed : P.free === "half" ? freeUsed / 2 : 0))
  if (base <= 0) return null
  const AG = require(`${__hooks}/agencylib.js`)
  let agency = null
  try {
    const m = AG.membership(tx, x.to)
    if (m) { const a = tx.findRecordById("agencies", m.getString("agency")); if (a.getString("status") === "active") agency = a }
  } catch (_) {}
  if (P.who === "agency" && !agency) return null
  // 💎 نظام الراتب: الهدية بتدي ماس بس (والراتب آخر الأسبوع)
  // نصيب صاحب الروم بيتخصم من ماس المضيف: لو صاحب الروم خد نسبته، المضيف ياخد ماس بالباقي (يعني الراتب كله — المضيف والوكيل — بيقل بنفس النسبة)
  if (SAL) {
    const SL = require(`${__hooks}/sallib.js`)
    let room = 0
    if (!x.lucky) { try { room = require(`${__hooks}/p4lib.js`).roomShare(tx, x, P, base, Date.now() + holdMs(P)) } catch (err) { console.log("room share: " + err) } }
    const dbase = room > 0 ? Math.floor(base * (100 - (Number(P.roomPct) || 0)) / 100) : base
    const out = { host: 0, agent: 0, dia: SL.addDia(tx, x, dbase, agency, P, SL.config(tx)) }
    if (room) out.room = room
    return out
  }
  const now = Date.now()
  const month = monthKey(now)
  const avail = now + holdMs(P)
  const hp = P.hostPct + (String(x.gift || "").indexOf("v_") === 0 ? (P.video || 0) : 0)
  const out = { host: 0, agent: 0 }
  const put = (uid, amount, kind, pctv) => {
    const r = new Record(tx.findCollectionByNameOrId("earnings"))
    r.set("uid", uid); r.set("amount", amount); r.set("kind", kind); r.set("src", x.from || ""); r.set("gift", x.giftId || "")
    r.set("room", x.room || ""); r.set("agency", agency ? agency.id : ""); r.set("base", base); r.set("pct", pctv)
    r.set("avail", avail); r.set("month", month); r.set("cfgv", v)
    tx.save(r)
  }
  out.host = Math.floor(base * hp / 100)
  if (out.host > 0) {
    put(x.to, out.host, "gift", hp)
    try { require(`${__hooks}/tgtlib.js`).onEarn(tx, x.to, out.host, P) } catch (err) { console.log("target earn: " + err) }
  }
  // 🏠 نصيب صاحب الروم (مرحلة ٤): من نصيب الشات، والمضيف مايتخصمش منه
  try { out.room = require(`${__hooks}/p4lib.js`).roomShare(tx, x, P, base, avail) } catch (err) { console.log("room share: " + err) }
  // الوكيل (صاحب الوكالة): من نصيب الشات، والمضيف مايتخصمش منه
  if (agency && agency.getString("owner") && agency.getString("owner") !== x.to) {
    const mb = sumQ(tx, "SELECT COALESCE(SUM(base),0) AS n FROM earnings WHERE agency = {:a} AND month = {:m} AND kind = 'gift'", { a: agency.id, m: month })
    const t = agentTier(P.agent, mb)
    out.agent = Math.floor(base * t.pct / 100)
    if (out.agent > 0) put(agency.getString("owner"), out.agent, "agent", t.pct)
  }
  return out
}

// ملخص أرباح عضو
function summary(app, uid) {
  const now = Date.now()
  const CT = require(`${__hooks}/cairo.js`)
  const iso = (ms) => new Date(ms).toISOString().replace("T", " ")
  // النهارده/الأسبوع/الشهر = اللي اتكسب بس (من غير قيود السحب)، والرصيد = الصافي بعد السحب
  const K = " AND kind IN ('gift','agent','newbie','invite','bonus','room','salary','hsal','asal')"
  const q = (where, p) => sumQ(app, "SELECT COALESCE(SUM(amount),0) AS n FROM earnings WHERE uid = {:u}" + where, Object.assign({ u: uid }, p || {}))
  return {
    total: q(""),
    available: q(" AND avail <= {:n}", { n: now }),
    held: q(" AND avail > {:n}", { n: now }),
    today: q(K + " AND created >= {:t}", { t: iso(CT.todayStart(now)) }),
    week: q(K + " AND created >= {:t}", { t: iso(CT.weekStart(now)) }),
    month: q(K + " AND created >= {:t}", { t: iso(CT.monthStart(now)) }),
  }
}

module.exports = { holdMs, SCHEMA, ITEMS, PRESETS, AGENT_TIERS, NOTICE_DAYS, defaults, clean, diff, state, policy, save, cancel, accrue, summary, agentTier, monthKey, sumQ }
