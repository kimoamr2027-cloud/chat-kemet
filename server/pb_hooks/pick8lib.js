// 🎯 محرك مشترك لألعاب «توقع رمز من ٨» بنقاط ترفيهية مجانية بس (كنز الساحر، كنوز التنين)
// - جولة واحدة متزامنة لكل الأعضاء: اختيار ← قفل ← حركة (عجلة/إضاءة) ← النتيجة ← الجولة الجاية
// - كل رمز احتماله متساوي (١ من ٨ = 12.5٪). النتيجة بتتسحب على السيرفر بعشوائية آمنة لحظة القفل، مرة واحدة
// - التوقع الصح = درجة الرمز الثابتة، والغلط = صفر. مفيش أي خصم، ومفيش كوينز ولا محفظة ولا أرباح
// - الرصيد = ١٠٠ نقطة بداية + اللي كسبه العضو (نقاط مالهاش قيمة ومش بتتحول)
// - إعدادات الإدارة (المدد، الدرجات، الحد اليومي، الغرف المسموحة) بتبدأ من الجولة اللي بعد الحالية
// - مفيش أي أداة لتحديد نتيجة جولة أو لاعب
// التخزين لكل لعبة (p = بادئة من ٣ حروف):
//   config/<p>cfg (الإعدادات)، config/<p> (آخر النتايج)، owner_kv/<p> (اختيارات الجولة الحالية — سرية لحد السحب)
//   owner_kv/<p>h_<hash> (سجل العضو)، owner_kv/<p>_log (إحصائيات وأخطاء)، scores: <p>p إجمالي، <p>d يومي، <p>w أسبوعي، <p>m شهري
const EPOCH = 1767225600000, KEEP = 30, MAX_PLAYERS = 300, ACT_GAP = 150, HIST_USER = 20, START = 100
const ROOM_RE = /^[a-zA-Z0-9]{5,20}$/

function lib() { return require(`${__hooks}/lib.js`) }
function O() { return require(`${__hooks}/ownerlib.js`) }
function C() { return require(`${__hooks}/cairo.js`) }
function SR() { return require(`${__hooks}/securerand.js`) }
function readCfg(app, id) { try { return lib().readJSON(app.findRecordById("config", id), "data") || {} } catch (_) { return {} } }
function writeCfg(app, id, data) {
  let rec = null
  try { rec = app.findRecordById("config", id) } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", id) }
  rec.set("data", data)
  app.save(rec)
}
const num = (v, lo, hi, d) => { const n = Math.round(Number(v)); return n >= lo && n <= hi ? n : d }

// def: { id, p, syms: [{ id, s }], dur: { sel, lock, anim, show } }
function make(def) {
  const P = def.p, IDS = def.syms.map((x) => x.id)
  const DEF = { sel: def.dur.sel, lock: def.dur.lock, anim: def.dur.anim, show: def.dur.show, cap: 5000, solo: true, rooms: [], score: {} }
  def.syms.forEach((x) => { DEF.score[x.id] = x.s })

  function cleanSet(s) {
    s = s || {}
    const score = {}
    IDS.forEach((k) => { score[k] = num((s.score || {})[k], 1, 100, DEF.score[k]) })
    const rooms = (Array.isArray(s.rooms) ? s.rooms : String(s.rooms || "").split(/[\s,]+/)).map((r) => String(r).trim()).filter((r) => ROOM_RE.test(r)).slice(0, 200)
    return {
      sel: num(s.sel, 15, 60, DEF.sel), lock: num(s.lock, 2, 5, DEF.lock), anim: num(s.anim, 4, 10, DEF.anim), show: num(s.show, 3, 10, DEF.show),
      cap: num(s.cap, 50, 100000, DEF.cap), solo: s.solo == null ? DEF.solo : !!s.solo, rooms: rooms.filter((r, i) => rooms.indexOf(r) === i), score,
    }
  }
  function conf(app) {
    const d = readCfg(app, P + "cfg")
    const cur = d.cur && d.cur.start ? { ...cleanSet(d.cur), start: d.cur.start, k0: d.cur.k0 } : { ...cleanSet({}), start: EPOCH, k0: 0 }
    const next = d.next && d.next.start ? { ...cleanSet(d.next), start: d.next.start, k0: d.next.k0 } : null
    return { cur, next }
  }
  const active = (c, now) => (c.next && now >= c.next.start ? c.next : c.cur)
  const cycleOf = (s) => (s.sel + s.lock + s.anim + s.show) * 1000
  function roundAt(c, now) {
    const s = active(c, now), cy = cycleOf(s)
    const i = Math.floor((now - s.start) / cy), start = s.start + i * cy
    const selEnd = start + s.sel * 1000, lockEnd = selEnd + s.lock * 1000, animEnd = lockEnd + s.anim * 1000, end = start + cy
    const phase = now < selEnd ? "select" : now < lockEnd ? "lock" : now < animEnd ? "anim" : "show"
    return { k: s.k0 + i, phase, start, selEnd, lockEnd, animEnd, end, set: s }
  }
  const draw = () => SR().int(IDS.length) // احتمال متساوي لكل رمز (0..7)
  function gate(app, uid, room) {
    const admin = O().can(app, uid, "games")
    const G = require(`${__hooks}/gamecenterlib.js`)
    const g = G.gameCfg(G.cfg(app), def.id)
    if (!admin) {
      if (g.maint) lib().fail("اللعبة في صيانة دلوقتي، جرب كمان شوية 🛠")
      if (!g.on) lib().fail("اللعبة مش متاحة دلوقتي")
      const s = active(conf(app), Date.now())
      if (!room && !s.solo) lib().fail("اللعبة متاحة جوه الغرف بس")
      if (room && s.rooms.length && s.rooms.indexOf(room) < 0) lib().fail("اللعبة مش متاحة في الغرفة دي")
    }
    return admin
  }
  function logErr(app, msg) {
    try { const d = O().kv(app, P + "_log"); d.err = (d.err || []).slice(-29); d.err.push({ at: Date.now(), msg: String(msg).slice(0, 200) }); O().setKv(app, P + "_log", d) } catch (_) {}
  }
  const hkey = (uid) => P + "h_" + $security.md5(uid).slice(0, 20)

  // ===== النقاط (في scores الموجودة، من غير أي تغيير في قاعدة البيانات) =====
  function scoreRec(tx, id, board, uid) {
    try { return tx.findRecordById("scores", id) } catch (_) {}
    const r = new Record(tx.findCollectionByNameOrId("scores"))
    r.set("id", id); r.set("board", board); r.set("uid", uid); r.set("n", 0)
    return r
  }
  const periods = () => ({ d: C().dateStr(), w: C().dateStr(C().weekStart()), m: C().dateStr().slice(0, 7) })
  function addPoints(tx, uid, name, pts, cap) {
    const T = periods(), d = scoreRec(tx, P + "d_" + uid, P + "d", uid)
    if (d.getString("week") !== T.d) { d.set("week", T.d); d.set("n", 0) }
    const got = Math.max(0, Math.min(pts, cap - d.getInt("n")))
    if (got <= 0) return 0
    const save = (r) => { r.set("name", name); tx.save(r) }
    d.set("n", d.getInt("n") + got); save(d)
    const a = scoreRec(tx, P + "p_" + uid, P + "p", uid); a.set("n", a.getInt("n") + got); save(a)
    for (const [b, wk] of [[P + "w", T.w], [P + "m", T.m]]) {
      const r = scoreRec(tx, b + "_" + uid, b, uid)
      if (r.getString("week") !== wk) { r.set("week", wk); r.set("n", 0) }
      r.set("n", r.getInt("n") + got); save(r)
    }
    return got
  }
  function profile(app, uid) {
    const get = (id) => { try { return app.findRecordById("scores", id) } catch (_) { return null } }
    const T = periods(), a = get(P + "p_" + uid), d = get(P + "d_" + uid)
    const won = a ? a.getInt("n") : 0
    return { balance: START + won, won, today: d && d.getString("week") === T.d ? d.getInt("n") : 0, hist: (O().kv(app, hkey(uid)).h || []).slice().reverse() }
  }
  function top(app, uid, p) {
    const T = periods(), map = { day: [P + "d", T.d], week: [P + "w", T.w], month: [P + "m", T.m], all: [P + "p", ""] }
    const [board, wk] = map[p] || map.day
    const rows = app.findRecordsByFilter("scores", wk ? "board = {:b} && week = {:w} && n > 0" : "board = {:b} && n > 0", "-n,updated", 20, 0, { b: board, w: wk })
    const list = rows.map((r) => ({ uid: r.getString("uid"), name: r.getString("name"), n: r.getInt("n") }))
    let me = null
    try {
      const m = app.findRecordById("scores", board + "_" + uid)
      if (m.getInt("n") > 0 && (!wk || m.getString("week") === wk)) me = { rank: app.countRecords("scores", wk ? $dbx.exp("board = {:b} AND week = {:w} AND n > {:n}", { b: board, w: wk, n: m.getInt("n") }) : $dbx.exp("board = {:b} AND n > {:n}", { b: board, n: m.getInt("n") })) + 1, n: m.getInt("n") }
    } catch (_) {}
    return { list, me }
  }

  // ===== الجولات: السحب والصرف مرة واحدة جوه transaction =====
  function settle(tx, c, now) {
    const cur = roundAt(c, now)
    const st = O().kv(tx, P), pub = readCfg(tx, P)
    st.rounds = st.rounds || {}
    pub.res = Array.isArray(pub.res) ? pub.res : []
    let changed = false
    const ks = Object.keys(st.rounds).map(Number)
    if (cur.phase !== "select") ks.push(cur.k)
    ks.filter((k, i, a) => a.indexOf(k) === i).sort((a, b) => a - b).forEach((k) => {
      if (k > cur.k || (k === cur.k && cur.phase === "select")) return
      let res = pub.res.find((r) => r.k === k)
      const set = k === cur.k ? cur.set : active(c, now)
      if (!res) {
        const i = draw(); res = { k, i, f: IDS[i], n: 0, won: 0, w: [], ppl: [], cnt: {} }
        if (def.extra) res.x = def.extra(i, () => SR().random()) // بيانات عرض إضافية حوالين النتيجة (زي قرعة البطولة) — مش بتغير النتيجة
        pub.res.push(res); changed = true
      }
      const rd = st.rounds[k]
      if (rd) {
        const winners = []
        for (const uid in rd.p) {
          const pick = rd.p[uid], pts = pick === res.f ? addPoints(tx, uid, rd.n[uid] || "", set.score[pick], set.cap) : 0
          if (pts) winners.push({ u: uid, name: rd.n[uid] || "", n: pts })
          const h = O().kv(tx, hkey(uid)); h.h = (h.h || []).concat([{ k, p: pick, r: res.f, n: pts }]).slice(-HIST_USER); O().setKv(tx, hkey(uid), h)
        }
        winners.sort((a, b) => b.n - a.n)
        res.w = winners.slice(0, 5); res.n = Object.keys(rd.p).length; res.won = winners.length
        res.ppl = Object.keys(rd.p).slice(0, 30).map((u) => ({ u, name: rd.n[u] || "" }))
        res.cnt = {}; for (const u in rd.p) res.cnt[rd.p[u]] = (res.cnt[rd.p[u]] || 0) + 1
        delete st.rounds[k]
        changed = true
      }
    })
    if (changed) {
      pub.res = pub.res.filter((r, i, a) => a.findIndex((x) => x.k === r.k) === i).sort((a, b) => a.k - b.k).slice(-KEEP)
      writeCfg(tx, P, pub)
      O().setKv(tx, P, st)
      const L = O().kv(tx, P + "_log"), day = C().dateStr(), days = L.days || {}
      const x = days[day] || { rounds: 0, plays: 0, wins: 0, pts: 0 }
      pub.res.filter((r) => r.k > (L.lastK || -1)).forEach((r) => { x.rounds++; x.plays += r.n || 0; x.wins += r.won || 0; x.pts += (r.w || []).reduce((a, w) => a + w.n, 0) })
      L.lastK = Math.max(L.lastK || -1, ...pub.res.map((r) => r.k))
      days[day] = x; Object.keys(days).sort().slice(0, -14).forEach((kk) => delete days[kk]); L.days = days
      O().setKv(tx, P + "_log", L)
    }
  }
  function needSettle(app, c, now) {
    const cur = roundAt(c, now), st = O().kv(app, P), pub = readCfg(app, P)
    if (cur.phase !== "select" && !(pub.res || []).some((r) => r.k === cur.k)) return true
    return Object.keys(st.rounds || {}).some((k) => Number(k) < cur.k || (Number(k) === cur.k && cur.phase !== "select"))
  }
  function tick(app, now) {
    const t0 = Date.now(), c = conf(app)
    if (needSettle(app, c, now)) { try { app.runInTransaction((tx) => settle(tx, c, now)) } catch (err) { logErr(app, "settle: " + err) } }
    try { const s = $app.store(), n = Number(s.get(P + "perf:n") || 0) + 1, ms = Date.now() - t0; s.set(P + "perf:n", String(n)); s.set(P + "perf:sum", String(Number(s.get(P + "perf:sum") || 0) + ms)); if (ms > Number(s.get(P + "perf:max") || 0)) s.set(P + "perf:max", String(ms)) } catch (_) {}
    return c
  }
  const myLast = (app, uid, k) => (O().kv(app, hkey(uid)).h || []).find((x) => x.k === k) || null

  function state(app, uid, now) {
    const c = tick(app, now), cur = roundAt(c, now)
    const st = O().kv(app, P), pub = readCfg(app, P), rd = (st.rounds || {})[cur.k]
    const counts = {}; IDS.forEach((f) => { counts[f] = 0 })
    const people = []
    if (rd) for (const u in rd.p) { counts[rd.p[u]]++; if (people.length < 30) people.push({ u, name: rd.n[u] || "" }) }
    const done = !rd && cur.phase !== "select" ? (pub.res || []).find((r) => r.k === cur.k) : null
    if (done && done.ppl) { done.ppl.forEach((p) => people.push(p)); IDS.forEach((f) => { counts[f] = (done.cnt || {})[f] || 0 }) }
    const rr = cur.phase === "anim" || cur.phase === "show" ? (pub.res || []).find((r) => r.k === cur.k) || null : null
    const res = rr ? { ...(rr.x || {}), k: rr.k, i: rr.i, f: rr.f } : null // النتيجة بتتبعت بس بعد القفل
    let mine = rd && rd.p[uid] ? rd.p[uid] : null, myPts = null
    if (!mine && rr) { const h = myLast(app, uid, cur.k); if (h) { mine = h.p; myPts = cur.phase === "show" ? h.n : null } }
    const s = cur.set
    return {
      now, k: cur.k, phase: cur.phase, start: cur.start, selEnd: cur.selEnd, lockEnd: cur.lockEnd, animEnd: cur.animEnd, end: cur.end,
      mine, myPts, counts, players: rd ? Object.keys(rd.p).length : done ? done.n || 0 : 0, people, res,
      winners: rr && cur.phase === "show" ? rr.w : [],
      last: (pub.res || []).filter((r) => r.k < cur.k || (rr && r.k === cur.k && cur.phase === "show")).slice(-20).reverse().map((r) => ({ k: r.k, f: r.f })),
      cfg: { syms: IDS, score: s.score, cap: s.cap, sel: s.sel, lock: s.lock, anim: s.anim, show: s.show, prob: 1 / IDS.length, start: START, next: c.next && now < c.next.start ? { k: c.next.k0 } : null },
    }
  }
  function pick(app, me, body, now) {
    const uid = me.id, f = String((body || {}).f || "")
    if (IDS.indexOf(f) < 0) lib().fail("اختار رمز")
    const rk = P + "rl:" + uid, last = Number($app.store().get(rk) || 0)
    if (now - last < ACT_GAP) lib().fail("بالراحة شوية 🙂")
    $app.store().set(rk, String(now))
    const c = tick(app, now), cur = roundAt(c, now)
    if (cur.phase !== "select" || cur.selEnd - now < 250) lib().fail("الاختيار قفل — استنى الجولة الجاية")
    if (body.k != null && Number(body.k) !== cur.k) lib().fail("الجولة دي خلصت") // منع إعادة إرسال طلب جولة قديمة
    let out
    app.runInTransaction((tx) => {
      const st = O().kv(tx, P); st.rounds = st.rounds || {}
      const rd = st.rounds[cur.k] || { p: {}, n: {} }
      if (!rd.p[uid] && Object.keys(rd.p).length >= MAX_PLAYERS) lib().fail("الجولة زحمة، استنى الجولة الجاية")
      rd.p[uid] = f; rd.n[uid] = me.getString("name").slice(0, 30)
      st.rounds[cur.k] = rd
      O().setKv(tx, P, st)
      out = { k: cur.k, mine: f }
    })
    return out
  }

  // ===== الإدارة =====
  function admin(app) {
    const c = conf(app), now = Date.now(), cur = roundAt(c, now), L = O().kv(app, P + "_log"), days = L.days || {}
    const st = O().kv(app, P), pub = readCfg(app, P), s = $app.store(), n = Number(s.get(P + "perf:n") || 0)
    return {
      cur: c.cur, next: c.next && now < c.next.start ? c.next : null, syms: IDS, prob: 1 / IDS.length,
      round: { k: cur.k, phase: cur.phase, players: (st.rounds || {})[cur.k] ? Object.keys(st.rounds[cur.k].p).length : 0 },
      stats: Object.keys(days).sort().reverse().slice(0, 7).map((k) => ({ day: k, ...days[k] })),
      last: (pub.res || []).slice().reverse().map((r) => ({ k: r.k, f: r.f, n: r.n || 0, won: r.won || 0 })),
      err: (L.err || []).slice().reverse(),
      perf: { n, avg: n ? Math.round(Number(s.get(P + "perf:sum") || 0) / n) : 0, max: Number(s.get(P + "perf:max") || 0) },
    }
  }
  function adminSave(app, uid, b) {
    if (!b || !b.set) return admin(app)
    const c = conf(app), now = Date.now(), cur = roundAt(c, now), base = active(c, now)
    const n = cleanSet({ ...base, ...b.set, score: { ...base.score, ...(b.set.score || {}) } })
    const next = { ...n, start: cur.end, k0: cur.k + 1 }
    const strip = (x) => { const o = { ...x }; delete o.start; delete o.k0; return o }
    writeCfg(app, P + "cfg", { cur: base, next })
    O().audit(app, uid, "games", def.name + ": الإعدادات (من الجولة " + next.k0 + ")", def.id, { previous: strip(base), current: strip(next) })
    return admin(app)
  }

  return { GAME_ID: def.id, IDS, DEF, START, cleanSet, conf, roundAt, gate, state, pick, profile, top, tick, admin, adminSave, logErr }
}

module.exports = { make, ROOM_RE }
