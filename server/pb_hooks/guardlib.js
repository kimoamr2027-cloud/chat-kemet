// 🛡 CHAT KEMET GUARD — SMART CHAT FILTER V1.0
// محرك الفلتر على السيرفر (الفلتر الحقيقي هنا، مش في التطبيق): عربي + إنجليزي + فرانكو
// - التطبيع: NFKC، شيل الحروف الخفية والتشكيل والمطّ، توحيد أشكال الحروف (أ/إ/آ، ة/ه، ى/ي...)، الأرقام الهندية، الحروف الشبيهة (كيريلي/يوناني)
// - التحايل: المسافات بين الحروف، الحروف المكررة، الرموز والأرقام جوه الكلمة (leet)، البدايات والنهايات العربية، كلمتين لازقين
// - حدود الكلمة: «كلب» ماتمسكش «كلبش» (إلا لو الكلمة متسجلة «تحتوي»)، والاستثناءات بتمنع أي تطابق للكلمة دي
// - اللينكات (بما فيها «dot com» و«نقطة كوم») والسبام (تكرار، سرعة، حروف كتير ورا بعض)
// - العقوبات بالنقاط خلال فترة: تحذير ← كتم مؤقت ← إيقاف مؤقت ← مراجعة الإدارة للحظر النهائي (الحظر النهائي بإيد الأدمن بس)
// التخزين: owner_kv/grd_cfg (الإعدادات)، owner_kv/grd_hist (آخر ١٠ نسخ للرجوع)، guard_words، guard_log، guard_users (كلهم للسيرفر بس)
const AREAS = ["room", "dm", "live", "name", "bio", "roomname"]
const CHAT = { room: 1, dm: 1, live: 1 } // الكتم بيمنع الكلام هنا بس
const PUBLIC = { room: 1, live: 1, name: 1, bio: 1, roomname: 1 } // الخاص: مفيش أي نص في السجل
const CATS = ["insult", "sexual", "religion", "racism", "drugs", "spam", "other"]
const MAX_WORDS = 5000

const DEF = {
  v: 1, on: true,
  rules: { repeats: true, leet: true, symbols: true, spaced: true, joined: true, affixes: true },
  domains: ["chatkemet.pages.dev"],
  areas: {
    room: { on: true, action: "block", links: true, spam: true, punish: true },
    dm: { on: true, action: "block", links: false, spam: true, punish: true },
    live: { on: true, action: "block", links: true, spam: true, punish: true },
    name: { on: true, action: "block", links: true, spam: false, punish: false },
    bio: { on: true, action: "block", links: true, spam: false, punish: false },
    roomname: { on: true, action: "block", links: true, spam: false, punish: false },
  },
  ladder: { window: 24, warn: 1, muteAt: 3, muteMin: 10, suspendAt: 6, suspendH: 24, reviewAt: 10 },
  spam: { rate: 6, rateSec: 10, repeat: 3, repeatSec: 60, run: 20 },
}

function lib() { return require(`${__hooks}/lib.js`) }
function O() { return require(`${__hooks}/ownerlib.js`) }

// ===== التطبيع =====
const INVIS = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0]/g
const DIAC = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g
const MAP = {
  "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ٲ": "ا", "ٳ": "ا", "ة": "ه", "ۀ": "ه", "ھ": "ه", "ہ": "ه", "ى": "ي", "ئ": "ي", "ی": "ي", "ې": "ي", "ۍ": "ي", "ؤ": "و", "ۆ": "و",
  "ک": "ك", "گ": "ك", "ڪ": "ك", "پ": "ب", "چ": "ج", "ژ": "ز", "ڤ": "ف", "ڨ": "ق",
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x", "і": "i", "ј": "j", "ѕ": "s", "ԁ": "d", "ɡ": "g", "к": "k", "м": "m", "т": "t", "в": "b", "н": "h",
  "ο": "o", "α": "a", "ν": "v", "κ": "k", "τ": "t", "ι": "i", "ρ": "p", "υ": "u", "ε": "e", "β": "b",
}
const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g", "@": "a", "$": "s", "!": "i", "|": "l", "+": "t", "€": "e", "£": "l" }
function base(s) {
  s = String(s || "")
  try { s = s.normalize("NFKC") } catch (_) { /* */ }
  s = s.toLowerCase().replace(INVIS, "").replace(DIAC, "")
  let o = ""
  for (const ch of s) {
    const c = ch.charCodeAt(0)
    if (c >= 0x660 && c <= 0x669) o += String(c - 0x660)
    else if (c >= 0x6f0 && c <= 0x6f9) o += String(c - 0x6f0)
    else o += MAP[ch] || ch
  }
  return o
}
const LETTER = /[a-z0-9\u0621-\u064A]/
const strip = (s) => { let o = ""; for (const ch of s) if (LETTER.test(ch)) o += ch; return o }
const collapse = (s) => s.replace(/(.)\1+/g, "$1")
const leet = (s) => { let o = ""; for (const ch of s) o += LEET[ch] || ch; return o }
const hasLatin = (s) => /[a-z]/.test(s)
const hasArabic = (s) => /[\u0621-\u064A]/.test(s)
const PRE = ["وال", "بال", "فال", "كال", "لل", "يا", "ال", "و", "ف", "ب", "ل", "ك"]
const SUF = ["ين", "ون", "ات", "كم", "كو", "ها", "هم", "نا", "ه", "ك", "ي", "ا", "و", "es", "s", "ed", "ing", "er"]

// كل أشكال الكلمة/التوكن اللي ممكن تتقارن (من غير رموز، و leet للإنجليزي، ومن غير أرقام جوه الكلام العربي)
// entry=true: كلمة من القايمة. الكلمة الفرانكو اللي فيها أرقام (a7a) مابتتحولش leet علشان مانمسكش كلمة عادية
function forms(raw, R, entry) {
  const b = base(raw)
  const out = []
  const add = (x) => { if (x && out.indexOf(x) < 0) out.push(x) }
  add(strip(b))
  if (R.leet && hasLatin(b) && /[0-9@$!|+€£]/.test(b) && !(entry && /[0-9]/.test(b))) add(strip(leet(b)))
  if (R.symbols && hasArabic(b) && /[0-9]/.test(b)) add(strip(b).replace(/[0-9]/g, ""))
  return out
}
// الحروف المكررة: «fuuuuck» = «fuck»، بس «as» مش «ass» (كل حرف لازم يتكرر على الأقل قد الكلمة الأصلية)
const runs = (s) => { const o = []; let prev = "", n = 0; for (const ch of s) { if (ch === prev) n++; else { if (prev) o.push(n); prev = ch; n = 1 } } if (prev) o.push(n); return o }
function put(map, R, f, v) { const k = R.repeats ? collapse(f) : f; (map[k] = map[k] || []).push({ ...v, r: runs(f) }) }
function find(map, R, f) {
  const k = R.repeats ? collapse(f) : f, list = map[k]
  if (!list) return null
  if (!R.repeats) return list[0]
  const r = runs(f)
  return list.find((x) => x.r.length === r.length && x.r.every((n, i) => r[i] >= n)) || null
}
// إزالة البادئة/اللاحقة العربية (والإنجليزية البسيطة) — بيدّي أشكال إضافية بس، الأصل بيفضل موجود
function affixed(f) {
  const out = []
  const ar = hasArabic(f)
  for (const p of ar ? [""].concat(PRE) : [""]) {
    if (p && (f.indexOf(p) !== 0 || f.length - p.length < 2)) continue
    const a = f.slice(p.length)
    if (p) out.push(a)
    for (const s of SUF) {
      if ((ar ? !/[a-z]/.test(s) : /[a-z]/.test(s)) && a.length - s.length >= 2 && a.slice(-s.length) === s) out.push(a.slice(0, -s.length))
    }
  }
  return out
}

// ===== الإعدادات (كاش في كل runtime، والنسخة في $app.store علشان التحديث يوصل فوراً) =====
const num = (v, lo, hi, d) => { const n = Math.round(Number(v)); return n >= lo && n <= hi ? n : d }
function cleanCfg(c) {
  c = c || {}
  const r = c.rules || {}, rules = {}
  for (const k in DEF.rules) rules[k] = r[k] == null ? DEF.rules[k] : !!r[k]
  const areas = {}
  for (const a of AREAS) {
    const x = (c.areas || {})[a] || {}, d = DEF.areas[a]
    areas[a] = { on: x.on == null ? d.on : !!x.on, action: x.action === "mask" && CHAT[a] ? "mask" : "block", links: x.links == null ? d.links : !!x.links, spam: x.spam == null ? d.spam : !!x.spam && !!CHAT[a], punish: x.punish == null ? d.punish : !!x.punish }
  }
  const L = c.ladder || {}, D = DEF.ladder
  const ladder = { window: num(L.window, 1, 720, D.window), warn: num(L.warn, 1, 100, D.warn), muteAt: num(L.muteAt, 1, 1000, D.muteAt), muteMin: num(L.muteMin, 1, 10080, D.muteMin), suspendAt: num(L.suspendAt, 1, 1000, D.suspendAt), suspendH: num(L.suspendH, 1, 720, D.suspendH), reviewAt: num(L.reviewAt, 1, 1000, D.reviewAt) }
  const S = c.spam || {}, SD = DEF.spam
  const spam = { rate: num(S.rate, 2, 100, SD.rate), rateSec: num(S.rateSec, 1, 120, SD.rateSec), repeat: num(S.repeat, 2, 20, SD.repeat), repeatSec: num(S.repeatSec, 5, 3600, SD.repeatSec), run: num(S.run, 5, 200, SD.run) }
  const domains = (Array.isArray(c.domains) ? c.domains : String(c.domains || "").split(/[\s,،]+/)).map((d) => String(d).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "")).filter((d) => /^[a-z0-9.-]{3,80}$/.test(d)).slice(0, 100)
  return { v: num(c.v, 1, 1e12, 1), on: c.on == null ? true : !!c.on, rules, areas, ladder, spam, domains: domains.filter((d, i) => domains.indexOf(d) === i) }
}
function readCfg(app) { const k = O().kv(app, "grd_cfg"); return cleanCfg(k && k.areas ? k : DEF) }
let CACHE = null
function storeV() { try { return String($app.store().get("grd:v") || "") } catch (_) { return "" } }
function bump(app, cfg) {
  cfg.v = (cfg.v || 1) + 1
  O().setKv(app, "grd_cfg", cfg)
  try { $app.store().set("grd:v", String(cfg.v)) } catch (_) { /* */ }
  // نسخة عامة صغيرة (on + v) علشان التطبيقات تعرف لحظياً إن الفلتر اتحدّث (realtime على config/guard)
  try {
    let r
    try { r = app.findRecordById("config", "guard") } catch (_) { r = new Record(app.findCollectionByNameOrId("config")); r.set("id", "guard") }
    r.set("data", { on: cfg.on, v: cfg.v })
    app.save(r)
  } catch (err) { console.log("guard pub: " + err) }
  CACHE = null
  return cfg
}
function engine(app) {
  const sv = storeV()
  if (CACHE && sv && CACHE.cfg.v === Number(sv)) return CACHE
  const cfg = readCfg(app)
  if (!sv) try { $app.store().set("grd:v", String(cfg.v)) } catch (_) { /* */ }
  CACHE = build(cfg, app.findRecordsByFilter("guard_words", "on = true", "", MAX_WORDS * 2, 0))
  return CACHE
}
function build(cfg, recs) {
  const R = cfg.rules, exact = {}, contains = [], allow = {}, orig = []
  for (const r of recs) {
    const e = { id: r.id, w: r.getString("w"), cat: r.getString("cat") || "other", sev: r.getInt("sev") || 1, mode: r.getString("mode") || "word" }
    let alts = []
    try { alts = JSON.parse(r.getString("alts") || "[]") } catch (_) { alts = [] }
    const isAllow = r.getString("kind") === "allow"
    for (const raw of [e.w].concat(Array.isArray(alts) ? alts : [])) {
      for (const f of forms(raw, R, true)) {
        if (isAllow) { put(allow, R, f, {}); continue }
        if (e.mode === "contains" && f.length >= 3) contains.push({ f: R.repeats ? collapse(f) : f, e })
        else { put(exact, R, f, { e }); if (f.length >= 3 && f.length <= 20) orig.push({ f, e }) }
      }
    }
  }
  return { cfg, exact, contains, allow, orig }
}

// ===== التحليل =====
const LINK_RE = /(https?:\/\/|www\.|\b(?:t|wa)\s*\.\s*me\b|bit\s*\.\s*ly|tinyurl|discord\s*\.\s*gg)/i
const DOM_RE = /\b[a-z0-9-]{2,}\s*(?:\.|\(dot\)|\[dot\]|\sdot\s|نقطه)\s*(?:com|net|org|io|me|ly|app|link|xyz|site|online|info|eg|tv|gg|co|shop|store|live|top|club|vip|cc|ru|biz)\b/i
const AR_DOM = /(دوت|نقطه)\s*(كوم|نت|اورج)/
function analyze(E, text, opts) {
  opts = opts || {}
  const R = E.cfg.rules, C = (x) => (R.repeats ? collapse(x) : x)
  const raw = String(text || "")
  const toks = raw.split(/\s+/).filter((t) => t.length)
  const isAllowed = (f) => !!find(E.allow, R, f)
  const info = toks.map((t) => {
    const fs = forms(t, R)
    return { t, fs, allowed: fs.some(isAllowed), core: fs[0] || "" }
  })
  const hits = []
  const hit = (e, idx, how) => { if (!hits.some((h) => h.e.id === e.id && h.idx.join() === idx.join())) hits.push({ e, idx, how }) }
  const covered = (i) => hits.some((h) => h.idx.indexOf(i) >= 0)
  const match = (f) => {
    if (!f || isAllowed(f)) return null
    const x = find(E.exact, R, f)
    if (x) return x.e
    if (R.affixes) for (const a of affixed(f)) { if (isAllowed(a)) return null; const y = find(E.exact, R, a); if (y) return y.e }
    const cf = C(f)
    for (const c of E.contains) if (cf.indexOf(c.f) >= 0) return c.e
    return null
  }
  info.forEach((x, i) => {
    if (x.allowed) return
    for (const f of x.fs) { const e = match(f); if (e) { hit(e, [i], "word"); break } }
    // حروف متغطية بنجمة/شباك: «f*ck» «ك#ب» (لازم حرفين حقيقيين على الأقل، وطول الكلمة زي ما هو)
    if (!covered(i) && R.symbols) {
      const b = base(x.t).replace(/[^a-z0-9\u0621-\u064A*#]/g, "")
      const stars = (b.match(/[*#]/g) || []).length, letters = b.length - stars
      if (stars && letters >= 2 && letters > stars && b.length >= 3 && b.length <= 20) {
        const re = new RegExp("^" + b.replace(/[*#]/g, ".") + "$")
        const m = E.orig.find((o) => o.f.length === b.length && re.test(o.f) && !isAllowed(o.f))
        if (m) hit(m.e, [i], "masked")
      }
    }
  })
  // حروف متفرقة بمسافات: «ك ل ب» / «f u c k»
  if (R.spaced) {
    let run = []
    const flush = () => {
      if (run.length >= 2) {
        const e = match(run.map((i) => info[i].core).join(""))
        if (e) hit(e, run.slice(), "spaced")
      }
      run = []
    }
    info.forEach((x, i) => { if (x.core.length === 1 && !x.allowed) run.push(i); else flush() })
    flush()
  }
  // كلمتين لازقين في بعض: «كل ب» → لازم يطابقوا كلمة محظورة بالظبط (من غير بادئات) علشان مانمسكش كلام عادي
  if (R.joined) {
    for (let i = 0; i + 1 < info.length; i++) {
      const a = info[i], b = info[i + 1]
      if (a.allowed || b.allowed || !a.core || !b.core || covered(i) || covered(i + 1)) continue
      const f = a.core + b.core
      const x = !isAllowed(f) && find(E.exact, R, f)
      if (x) hit(x.e, [i, i + 1], "joined")
    }
  }
  // «تحتوي»: على الكلام كله لازق (بعد شيل الكلمات المستثناة)
  if (E.contains.length) {
    const sq = C(info.filter((x) => !x.allowed).map((x) => x.core).join(""))
    for (const c of E.contains) if (sq.indexOf(c.f) >= 0 && !hits.some((h) => h.e.id === c.e.id)) hit(c.e, [], "contains")
  }
  // اللينكات (من غير الدومينات المسموحة)
  let link = false
  if (opts.links) {
    let b = base(raw)
    for (const d of E.cfg.domains) b = b.split(d).join(" ")
    link = LINK_RE.test(b) || DOM_RE.test(b) || AR_DOM.test(b)
  }
  return { hits, link, toks }
}
function maskText(raw, toks, hits) {
  const bad = {}
  hits.forEach((h) => h.idx.forEach((i) => { bad[i] = 1 }))
  let k = 0
  return raw.replace(/\S+/g, (t) => { const i = k++; return bad[i] ? "*".repeat(Math.max(3, Math.min(8, [...t].length))) : t })
}

// ===== السبام (في الذاكرة، لكل عضو ومكان) =====
function spamCheck(E, uid, area, text) {
  const S = E.cfg.spam, st = $app.store(), now = Date.now()
  if (new RegExp("(.)\\1{" + (S.run - 1) + ",}").test(text)) return "run"
  const rk = "grd:r:" + area + ":" + uid
  const times = String(st.get(rk) || "").split(",").map(Number).filter((t) => t > now - S.rateSec * 1000)
  times.push(now)
  st.set(rk, times.slice(-50).join(","))
  if (times.length > S.rate) return "rate"
  const lk = "grd:l:" + area + ":" + uid, norm = collapse(strip(base(text)))
  let last = {}
  try { last = JSON.parse(st.get(lk) || "{}") } catch (_) { last = {} }
  const same = last.h === norm && now - last.at < S.repeatSec * 1000
  const n = same ? last.n + 1 : 1
  st.set(lk, JSON.stringify({ h: norm, n, at: same ? last.at : now }))
  if (norm && n >= S.repeat) return "repeat"
  return ""
}

// ===== حالة العضو والعقوبات =====
function userRec(app, uid, create) {
  try { return app.findRecordById("guard_users", uid) } catch (_) {}
  if (!create) return null
  const r = new Record(app.findCollectionByNameOrId("guard_users"))
  r.set("id", uid); r.set("pts", []); r.set("muteUntil", 0); r.set("suspUntil", 0); r.set("warns", 0); r.set("review", "")
  return r
}
function stateOf(app, uid) {
  const r = userRec(app, uid, false), now = Date.now()
  if (!r) return { muted: 0, suspended: 0, warns: 0, pts: 0, review: "" }
  let pts = []
  try { pts = JSON.parse(r.getString("pts") || "[]") } catch (_) { pts = [] }
  const win = engineCfgWindow(app)
  return { muted: r.getInt("muteUntil") > now ? r.getInt("muteUntil") : 0, suspended: r.getInt("suspUntil") > now ? r.getInt("suspUntil") : 0, warns: r.getInt("warns"), pts: pts.filter((p) => p.at > now - win).reduce((a, p) => a + p.n, 0), review: r.getString("review") }
}
function engineCfgWindow(app) { return engine(app).cfg.ladder.window * 3600000 }
function exempt(app, uid) { try { return lib().isAdmin(app, uid) || O().can(app, uid, "words") } catch (_) { return false } }
function punish(app, uid, n, name) {
  const L = engine(app).cfg.ladder, now = Date.now(), win = L.window * 3600000
  const r = userRec(app, uid, true)
  let pts = []
  try { pts = JSON.parse(r.getString("pts") || "[]") } catch (_) { pts = [] }
  pts = pts.filter((p) => p.at > now - win).concat([{ at: now, n }]).slice(-100)
  const total = pts.reduce((a, p) => a + p.n, 0)
  r.set("pts", pts)
  let level = "", until = 0
  if (total >= L.reviewAt && r.getString("review") !== "pending" && r.getString("review") !== "banned") { r.set("review", "pending"); r.set("name", String(name || "").slice(0, 60)); level = "review" }
  if (total >= L.suspendAt) { until = now + L.suspendH * 3600000; if (r.getInt("suspUntil") < until) r.set("suspUntil", until); level = level || "suspend" }
  else if (total >= L.muteAt) { until = now + L.muteMin * 60000; if (r.getInt("muteUntil") < until) r.set("muteUntil", until); level = level || "mute" }
  else if (total >= L.warn) { r.set("warns", r.getInt("warns") + 1); level = "warn" }
  app.save(r)
  return { level, until, total }
}
function log(app, x) {
  try {
    const r = new Record(app.findCollectionByNameOrId("guard_log"))
    r.set("uid", x.uid || ""); r.set("area", x.area); r.set("cat", x.cat || ""); r.set("act", x.act); r.set("lvl", x.lvl || ""); r.set("how", x.how || "")
    r.set("sn", PUBLIC[x.area] ? String(x.sn || "").slice(0, 160) : "") // الخاص: مفيش أي نص
    app.save(r)
  } catch (err) { console.log("guard log: " + err) }
}

// ===== التطبيق على أي نص =====
const AREA_AR = { room: "الرسالة", dm: "الرسالة", live: "التعليق", name: "الاسم", bio: "النبذة", roomname: "اسم الغرفة" }
const fmtUntil = (t) => { const m = Math.ceil((t - Date.now()) / 60000); return m >= 120 ? Math.ceil(m / 60) + " ساعة" : m + " دقيقة" }
// بيرجّع النص النهائي (ممكن متغطي بنجوم) أو بيرفض الطلب برسالة واضحة
function enforce(app, uid, area, text, name) {
  const E = engine(app)
  if (!E.cfg.on) { if (!legacyClean(app, text)) lib().fail(AREA_AR[area] + " فيها كلمة ممنوعة"); return text }
  const A = E.cfg.areas[area]
  if (!A || !A.on) return text
  const ex = uid ? exempt(app, uid) : true
  if (uid && !ex) {
    const s = stateOf(app, uid)
    if (s.suspended) lib().forbid("🛡 حسابك موقوف مؤقتاً بسبب مخالفات متكررة — باقي " + fmtUntil(s.suspended))
    if (s.muted && CHAT[area]) lib().forbid("🛡 انت مكتوم مؤقتاً بسبب مخالفات — باقي " + fmtUntil(s.muted))
  }
  const r = analyze(E, text, { links: A.links })
  const spam = A.spam && uid && !ex ? spamCheck(E, uid, area, text) : ""
  if (!r.hits.length && !r.link && !spam) return text
  const maskable = r.hits.length && !r.link && !spam && A.action === "mask" && r.hits.every((h) => h.idx.length)
  const act = maskable ? "mask" : "block"
  const sev = Math.max(r.hits.reduce((a, h) => Math.max(a, h.e.sev), 0), r.link || spam ? 1 : 0)
  const cat = r.hits.length ? r.hits.slice().sort((a, b) => b.e.sev - a.e.sev)[0].e.cat : r.link ? "link" : "spam"
  const how = r.hits.length ? r.hits.map((h) => h.how).filter((v, i, a) => a.indexOf(v) === i).join(",") : r.link ? "link" : spam
  const masked = r.hits.length ? maskText(text, r.toks, r.hits.filter((h) => h.idx.length)) : text
  let p = { level: "" }
  if (A.punish && uid && !ex) p = punish(app, uid, sev, name)
  log(app, { uid, area, cat, act, lvl: p.level, how, sn: masked })
  const extra = p.level === "review" ? " — حسابك اتحول لمراجعة الإدارة" : p.level === "suspend" ? " — حسابك اتوقف " + fmtUntil(p.until) : p.level === "mute" ? " — اتكتمت " + fmtUntil(p.until) : p.level === "warn" ? " — ده تحذير" : ""
  if (act === "block") {
    const why = r.link ? "اللينكات ممنوعة هنا" : spam === "rate" ? "بتبعت بسرعة كبيرة" : spam === "repeat" ? "بلاش تكرار نفس الكلام" : spam === "run" ? "حروف مكررة كتير" : "فيها كلام ممنوع"
    lib().fail("🛡 " + AREA_AR[area] + ": " + why + extra)
  }
  return masked
}
// بدون عضو وبدون عقوبات: true لو الكلام سليم (للأماكن العامة التانية زي أسماء الأقسام والتعليقات في الألعاب)
function isClean(app, text) {
  const E = engine(app)
  if (!E.cfg.on) return legacyClean(app, text)
  return !analyze(E, text, {}).hits.length
}
function legacyClean(app, text) {
  try {
    const d = lib().readJSON(app.findRecordById("config", "filter"), "data") || {}
    if (!d.pattern) return true
    return !new RegExp(d.pattern).test(String(text).toLowerCase())
  } catch (_) { return true }
}

// ===== الإدارة =====
function test(app, text, area) {
  const E = engine(app), A = E.cfg.areas[area] || E.cfg.areas.room
  const r = analyze(E, text, { links: A.links })
  const masked = maskText(text, r.toks, r.hits.filter((h) => h.idx.length))
  const would = !E.cfg.on || !A.on ? "allow" : r.link || (r.hits.length && (A.action !== "mask" || r.hits.some((h) => !h.idx.length))) ? "block" : r.hits.length ? "mask" : "allow"
  return { on: E.cfg.on, areaOn: A.on, would, link: r.link, masked, normalized: r.toks.map((t) => { const f = forms(t, E.cfg.rules)[0] || ""; return E.cfg.rules.repeats ? collapse(f) : f }).join(" "), hits: r.hits.map((h) => ({ id: h.e.id, w: h.e.w, cat: h.e.cat, sev: h.e.sev, mode: h.e.mode, how: h.how, tokens: h.idx.map((i) => r.toks[i]) })) }
}
function saveCfg(app, uid, c) {
  const cur = readCfg(app)
  const next = cleanCfg({ ...cur, ...c, v: cur.v })
  const H = O().kv(app, "grd_hist")
  H.items = (H.items || []).concat([{ at: Date.now(), by: uid, cfg: cur }]).slice(-10)
  O().setKv(app, "grd_hist", H)
  bump(app, next)
  O().audit(app, uid, "words", "🛡 Kemet Guard: الإعدادات (نسخة " + next.v + ")", "guard", { on: next.on })
  return next
}
function restore(app, uid, at) {
  const H = O().kv(app, "grd_hist"), it = (H.items || []).find((x) => x.at === Number(at))
  if (!it) lib().fail("النسخة مش موجودة")
  return saveCfg(app, uid, it.cfg)
}
function touch(app) { bump(app, readCfg(app)) }
function wordOut(r) { let alts = []; try { alts = JSON.parse(r.getString("alts") || "[]") } catch (_) { alts = [] } return { id: r.id, w: r.getString("w"), cat: r.getString("cat"), sev: r.getInt("sev"), mode: r.getString("mode"), alts, on: r.getBool("on"), kind: r.getString("kind"), updated: r.getString("updated") } }
function cleanWord(b) {
  const w = String(b.w || "").trim().slice(0, 60)
  if (!w || !strip(base(w))) lib().fail("كلمة فاضية أو كلها رموز")
  const alts = (Array.isArray(b.alts) ? b.alts : String(b.alts || "").split(/[,،\n]/)).map((x) => String(x).trim().slice(0, 60)).filter((x) => x && strip(base(x))).slice(0, 20)
  return { w, cat: CATS.indexOf(b.cat) >= 0 ? b.cat : "other", sev: num(b.sev, 1, 3, 2), mode: b.mode === "contains" ? "contains" : "word", alts, on: b.on == null ? true : !!b.on }
}
function addWords(app, uid, b) {
  const kind = b.kind === "allow" ? "allow" : "block"
  const list = (Array.isArray(b.items) ? b.items : String(b.bulk || "").split(/[,،\n]/).map((w) => ({ w, cat: b.cat, sev: b.sev, mode: b.mode })))
  if (!list.length) lib().fail("مفيش كلمات")
  if (list.length > 500) lib().fail("أقصى حاجة ٥٠٠ كلمة في المرة")
  const total = app.countRecords("guard_words")
  if (total + list.length > MAX_WORDS) lib().fail("وصلت لأقصى عدد (" + MAX_WORDS + ")")
  let added = 0, dup = 0
  const existing = {}
  app.findRecordsByFilter("guard_words", "kind = {:k}", "", MAX_WORDS, 0, { k: kind }).forEach((r) => { existing[strip(base(r.getString("w")))] = 1 })
  app.runInTransaction((tx) => {
    for (const it of list) {
      if (!String(it.w || "").trim()) continue
      const w = cleanWord(it), key = strip(base(w.w))
      if (existing[key]) { dup++; continue }
      existing[key] = 1
      const r = new Record(tx.findCollectionByNameOrId("guard_words"))
      r.set("w", w.w); r.set("cat", w.cat); r.set("sev", w.sev); r.set("mode", w.mode); r.set("alts", w.alts); r.set("on", w.on); r.set("kind", kind); r.set("by", uid)
      tx.save(r); added++
    }
  })
  touch(app)
  O().audit(app, uid, "words", "🛡 Kemet Guard: إضافة " + added + (kind === "allow" ? " استثناء" : " كلمة"), "guard", {})
  return { added, dup }
}
function editWord(app, uid, id, b) {
  const r = app.findRecordById("guard_words", id)
  const w = cleanWord({ ...wordOut(r), ...b })
  r.set("w", w.w); r.set("cat", w.cat); r.set("sev", w.sev); r.set("mode", w.mode); r.set("alts", w.alts); r.set("on", w.on); r.set("by", uid)
  app.save(r); touch(app)
  return wordOut(r)
}
function delWord(app, uid, id) {
  const r = app.findRecordById("guard_words", id)
  app.delete(r); touch(app)
  O().audit(app, uid, "words", "🛡 Kemet Guard: حذف «" + r.getString("w") + "»", "guard", {})
}
function listWords(app, q) {
  const kind = q.kind === "allow" ? "allow" : "block", page = num(q.page, 1, 1000, 1), per = 60
  const term = String(q.q || "").trim().slice(0, 40), cat = CATS.indexOf(q.cat) >= 0 ? q.cat : ""
  let filter = "kind = {:k}"
  if (term) filter += " && w ~ {:q}"
  if (cat) filter += " && cat = {:c}"
  const p = { k: kind, q: term, c: cat }
  let sql = "kind = {:k}"
  if (term) sql += " AND w LIKE {:ql} ESCAPE '\\'"
  if (cat) sql += " AND cat = {:c}"
  const total = app.countRecords("guard_words", $dbx.exp(sql, { k: kind, ql: "%" + term.replace(/[\\%_]/g, (m) => "\\" + m) + "%", c: cat }))
  const items = app.findRecordsByFilter("guard_words", filter, "-created", per, (page - 1) * per, p).map(wordOut)
  return { items, total, page, per }
}
function stats(app) {
  const since = new Date(Date.now() - 14 * 86400000).toISOString().replace("T", " ")
  const rows = arrayOf(new DynamicModel({ d: "", area: "", act: "", n: 0 }))
  app.db().newQuery("SELECT substr(created,1,10) AS d, area, act, COUNT(*) AS n FROM guard_log WHERE created >= {:t} GROUP BY d, area, act").bind({ t: since }).all(rows)
  const cats = arrayOf(new DynamicModel({ cat: "", n: 0 }))
  app.db().newQuery("SELECT cat, COUNT(*) AS n FROM guard_log WHERE created >= {:t} GROUP BY cat ORDER BY n DESC").bind({ t: since }).all(cats)
  return { days: rows.map((r) => ({ d: r.d, area: r.area, act: r.act, n: r.n })), cats: cats.map((r) => ({ cat: r.cat, n: r.n })) }
}
function logs(app, q) {
  const page = num(q.page, 1, 1000, 1), per = 50
  const parts = [], p = {}
  if (AREAS.indexOf(q.area) >= 0) { parts.push("area = {:a}"); p.a = q.area }
  if (q.uid && /^[a-zA-Z0-9]{5,30}$/.test(q.uid)) { parts.push("uid = {:u}"); p.u = q.uid }
  if (q.act === "block" || q.act === "mask") { parts.push("act = {:x}"); p.x = q.act }
  const filter = parts.join(" && ") || "id != ''"
  const items = app.findRecordsByFilter("guard_log", filter, "-created", per, (page - 1) * per, p).map((r) => ({ id: r.id, at: r.getString("created"), uid: r.getString("uid"), area: r.getString("area"), cat: r.getString("cat"), act: r.getString("act"), lvl: r.getString("lvl"), how: r.getString("how"), sn: r.getString("sn") }))
  const names = {}
  items.forEach((it) => { if (it.uid && !names[it.uid]) { try { names[it.uid] = app.findRecordById("users", it.uid).getString("name") } catch (_) { names[it.uid] = "" } } })
  items.forEach((it) => { it.name = names[it.uid] || "" })
  return { items, page, per }
}
function reviews(app) {
  return app.findRecordsByFilter("guard_users", "review = 'pending' || muteUntil > {:n} || suspUntil > {:n}", "-updated", 100, 0, { n: Date.now() }).map((r) => userOut(app, r))
}
function userOut(app, r) {
  let name = r.getString("name")
  try { name = app.findRecordById("users", r.id).getString("name") || name } catch (_) { /* */ }
  const s = stateOf(app, r.id)
  return { uid: r.id, name, ...s, banned: (() => { try { app.findRecordById("bans", r.id); return true } catch (_) { return false } })() }
}
function userOp(app, me, uid, op) {
  if (!/^[a-zA-Z0-9]{5,30}$/.test(String(uid || ""))) lib().fail("رقم العضو غلط")
  const r = userRec(app, uid, true)
  if (op === "unmute") r.set("muteUntil", 0)
  else if (op === "unsuspend") r.set("suspUntil", 0)
  else if (op === "clear") { r.set("pts", []); r.set("muteUntil", 0); r.set("suspUntil", 0); r.set("warns", 0); r.set("review", "") }
  else if (op === "dismiss") { r.set("review", ""); r.set("pts", []) }
  else if (op === "ban") {
    // الحظر النهائي: بعد مراجعة أدمن عنده صلاحية الحظر، وبنفس نظام الحظر الموجود (bans)
    if (!O().can(app, me, "ban")) lib().forbid("محتاج صلاحية الحظر")
    if (lib().isAdmin(app, uid) || O().isOwner(app, uid)) lib().forbid("مايتحظرش")
    let b = null
    try { b = app.findRecordById("bans", uid) } catch (_) {}
    if (!b) {
      b = new Record(app.findCollectionByNameOrId("bans"))
      b.set("id", uid)
      let nm = ""
      try { nm = app.findRecordById("users", uid).getString("name") } catch (_) { /* */ }
      b.set("name", nm.slice(0, 30)); b.set("reason", "Kemet Guard: مخالفات متكررة بعد المراجعة"); b.set("by", me)
      app.save(b)
    }
    r.set("review", "banned")
  } else lib().fail("عملية غلط")
  app.save(r)
  O().audit(app, me, op === "ban" ? "ban" : "words", "🛡 Kemet Guard: " + op, uid, {})
  return userOut(app, r)
}
function exportAll(app) {
  return { v: 1, at: new Date().toISOString(), cfg: readCfg(app), words: app.findRecordsByFilter("guard_words", "id != ''", "created", MAX_WORDS * 2, 0).map(wordOut).map((w) => ({ w: w.w, cat: w.cat, sev: w.sev, mode: w.mode, alts: w.alts, on: w.on, kind: w.kind })) }
}
function importAll(app, uid, b) {
  if (!b || !Array.isArray(b.words) || b.words.length > MAX_WORDS * 2) lib().fail("ملف غلط")
  app.runInTransaction((tx) => {
    if (b.replace) tx.findRecordsByFilter("guard_words", "id != ''", "", MAX_WORDS * 2, 0).forEach((r) => tx.delete(r))
  })
  const blocks = b.words.filter((w) => w.kind !== "allow"), allows = b.words.filter((w) => w.kind === "allow")
  const res = { added: 0, dup: 0 }
  for (const [kind, ws] of [["block", blocks], ["allow", allows]]) {
    for (let i = 0; i < ws.length; i += 500) { const r = addWords(app, uid, { kind, items: ws.slice(i, i + 500) }); res.added += r.added; res.dup += r.dup }
  }
  if (b.cfg) saveCfg(app, uid, b.cfg)
  else touch(app)
  return res
}
function overview(app) {
  const E = engine(app)
  return {
    cfg: E.cfg, cats: CATS, areas: AREAS,
    counts: { block: app.countRecords("guard_words", $dbx.exp("kind = 'block'")), allow: app.countRecords("guard_words", $dbx.exp("kind = 'allow'")), active: Object.keys(E.exact).length + E.contains.length, off: app.countRecords("guard_words", $dbx.exp("kind = 'block' AND [[on]] = FALSE")) },
    hist: (O().kv(app, "grd_hist").items || []).map((x) => ({ at: x.at, v: x.cfg.v, on: x.cfg.on })).reverse(),
    stats: stats(app), review: reviews(app),
  }
}

function adminAuth(e) {
  const uid = e.auth && e.auth.id
  if (!uid || !O().can(e.app, uid, "words")) lib().forbid("محتاج صلاحية الكلمات الممنوعة")
  // حد للطلبات: ١٥٠ طلب كل ١٠ ثواني لكل مشرف
  const st = e.app.store(), k = "grd:adm:" + uid, now = Date.now()
  const t = String(st.get(k) || "").split(",").map(Number).filter((x) => x > now - 10000)
  if (t.length >= 150) throw new TooManyRequestsError("براحة شوية")
  t.push(now); st.set(k, t.join(","))
  return uid
}

module.exports = { adminAuth, AREAS, CATS, DEF, base, forms, analyze, build, cleanCfg, engine, enforce, isClean, legacyClean, stateOf, test, saveCfg, restore, addWords, editWord, delWord, listWords, logs, stats, reviews, userOp, exportAll, importAll, overview, readCfg }
