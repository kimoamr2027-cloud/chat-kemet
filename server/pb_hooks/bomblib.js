// 💣 CRAZY BOMB: الفردي، واللوبي، والماتشات الأونلاين، والنقاط (من غير أي علاقة بالمحفظة أو الكوينز أو الهدايا)
// - الإعدادات والإحصائيات: config/bomb
// - الجولة الفردية الشغالة: config/bomb_solo (السيرفر بيعيد الجولة كلها من أوامر اللاعب، ومابيصدّقش أي نتيجة جاية من الموبايل)
// - اللوبي في كل غرفة: config/bomblb_<room> (الأعضاء بيتابعوه لحظياً من realtime)
// - الماتش الأونلاين نفسه: في ذاكرة السيرفر ($app.store) — السيرفر هو اللي بيشغّل الفيزيا بخطوة ثابتة (٢٠ في الثانية)
//   ومابيكتبش في قاعدة البيانات كل فريم. بيكتب مرة واحدة بس في الآخر (النتيجة)
// - النقاط والإنجازات: scores (board = bomb / bombw / bombst)
const GAME_ID = "crazy-bomb"
const ROOM_RE = /^[a-z0-9]{1,30}$/
const UID_RE = /^[a-z0-9]{5,30}$/
const START_GAP = 3000, STARTS_HOUR = 60, SOLO_MAX_MS = 30 * 60000
const LOBBY_MS = 15 * 60000, DONE_KEEP = 5 * 60000, COUNTDOWN = 4000
const IDLE_MS = 5000 // لاعب ماوصلش منه حاجة ٥ ثواني: البوت بيكمّل مكانه لحد ما يرجع
const IN_GAP = 40 // أقل وقت بين أمرين من نفس اللاعب
const MAX_LIVE = 40 // أقصى عدد ماتشات أونلاين في نفس الوقت
const PTS = { onWin: 10, onDraw: 4, onElim: 2, soloWin: 3, soloElim: 1, play: 1 }
// الإنجازات (حروف): F أول فوز، E أول إقصاء، T ٣ إقصاءات في ماتش، S ٣ انتصارات ورا بعض، C ١٠ انتصارات أونلاين
const ACH = ["F", "E", "T", "S", "C"]

function lib() { return require(`${__hooks}/lib.js`) }
function S() { return require(`${__hooks}/bombsim.js`) }
function C() { return require(`${__hooks}/cairo.js`) }
function readCfg(app, id) { try { return lib().readJSON(app.findRecordById("config", id), "data") || {} } catch (_) { return {} } }
function writeCfg(app, id, data) {
  let rec = null
  try { rec = app.findRecordById("config", id) } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", id) }
  rec.set("data", data)
  app.save(rec)
}
function settings(app) { return S().settings(readCfg(app, "bomb").set) }
function rid() { const SR = require(`${__hooks}/securerand.js`); let s = ""; for (let i = 0; i < 16; i++) s += "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(SR.random() * 36)]; return s }
function seed() { const SR = require(`${__hooks}/securerand.js`); return (Math.floor(SR.random() * 4294967295) >>> 0) || 1 }
function isAdmin(app, uid) { return require(`${__hooks}/ownerlib.js`).can(app, uid, "games") }

function gate(app, uid) {
  const admin = isAdmin(app, uid)
  const G = require(`${__hooks}/gamecenterlib.js`)
  const g = G.gameCfg(G.cfg(app), GAME_ID)
  if (!admin) {
    if (g.maint) lib().fail("اللعبة في صيانة دلوقتي، جرب كمان شوية 🛠")
    if (!g.on) lib().fail("اللعبة مش متاحة دلوقتي")
  }
  return admin
}

// ===== الفردي (ضد ٣ بوتات) =====
function soloStart(app, me, body) {
  const uid = me.id, now = Date.now(), b = body || {}
  const color = [0, 1, 2, 3].indexOf(Number(b.c)) >= 0 ? Number(b.c) : 0
  let out
  app.runInTransaction((tx) => {
    const set = settings(tx)
    if (!set.modes.solo) lib().fail("اللعب ضد البوتات متوقف دلوقتي")
    const all = readCfg(tx, "bomb_solo")
    for (const k in all) if (now - (all[k].at || 0) > SOLO_MAX_MS + 60000 && (all[k].hist || []).every((x) => now - x > 3600000)) delete all[k]
    const cur = all[uid] || {}
    const hist = (cur.hist || []).filter((x) => now - x < 3600000)
    if (hist.length && now - hist[hist.length - 1] < START_GAP) lib().fail("استنى ثانية وجرب تاني")
    if (hist.length >= STARTS_HOUR) lib().fail("لعبت كتير الساعة دي 😅 ارتاح شوية")
    hist.push(now)
    const r = { rid: rid(), seed: seed(), at: now, c: color, set, hist }
    all[uid] = r
    writeCfg(tx, "bomb_solo", all)
    out = { rid: r.rid, seed: r.seed, c: color, set, now }
  })
  return out
}
function soloFinish(app, me, body) {
  const uid = me.id, now = Date.now(), b = body || {}
  let out
  app.runInTransaction((tx) => {
    const all = readCfg(tx, "bomb_solo"), r = all[uid]
    if (!r || !r.rid || r.rid !== b.rid) lib().fail("الجولة دي خلصت أو مش موجودة")
    // الجولة بتتحسب مرة واحدة بس
    all[uid] = { hist: r.hist }
    writeCfg(tx, "bomb_solo", all)
    const log = b.log
    if (!S().validLog(log, r.set)) lib().fail("الجولة مش سليمة")
    const rep = S().replay(r.seed, r.set, r.c, log)
    const played = now - r.at
    // اللاعب ماينفعش يخلّص أسرع من الوقت الحقيقي اللي فضل فيه في الحلبة (السيرفر بيكمّل الباقي لوحده)
    if (played < rep.humanOut * S().STEP - 3000) lib().fail("الجولة خلصت أسرع من المفروض")
    if (played > SOLO_MAX_MS) lib().fail("الجولة طوّلت أوي")
    const me0 = rep.res.find((x) => x.id === 0)
    const name = me.getString("name").slice(0, 30)
    const pts = PTS.play + (me0.win ? PTS.soloWin : 0) + me0.el * PTS.soloElim
    const rec = saveStats(tx, uid, name, { win: me0.win, draw: me0.draw, el: me0.el, online: false }, pts)
    dayStats(tx, uid, "solo", rep.st.win < 0)
    out = Object.assign({ res: rep.res, win: rep.st.win, t: rep.st.t, me: me0, pts }, rec)
  })
  return out
}

// ===== النقاط والإحصائيات =====
function scoreRec(tx, id, board, uid) {
  try { return tx.findRecordById("scores", id) } catch (_) {}
  const r = new Record(tx.findCollectionByNameOrId("scores"))
  r.set("id", id); r.set("board", board); r.set("uid", uid); r.set("n", 0)
  return r
}
function weekKey() { return C().dateStr(C().weekStart()) }
// st.name = "wins|elims|streak|best|ach"
function parseSt(s) { const a = String(s || "").split("|"); return { w: +a[0] || 0, e: +a[1] || 0, s: +a[2] || 0, b: +a[3] || 0, a: a[4] || "", ow: +a[5] || 0 } }
function saveStats(tx, uid, name, r, pts) {
  const s = scoreRec(tx, "bombst_" + uid, "bombst", uid), x = parseSt(s.getString("name"))
  const had = x.a, got = []
  if (r.win) { x.w++; x.s++; if (r.online) x.ow++ } else if (!r.draw) x.s = 0
  x.b = Math.max(x.b, x.s); x.e += r.el
  const add = (k, ok) => { if (ok && had.indexOf(k) < 0) got.push(k) }
  add("F", r.win); add("E", r.el > 0); add("T", r.el >= 3); add("S", x.s >= 3); add("C", x.ow >= 10)
  x.a = ACH.filter((k) => had.indexOf(k) >= 0 || got.indexOf(k) >= 0).join("")
  s.set("name", [x.w, x.e, x.s, x.b, x.a, x.ow].join("|").slice(0, 30)); s.set("n", s.getInt("n") + 1); tx.save(s)
  const a = scoreRec(tx, "bomb_" + uid, "bomb", uid)
  a.set("n", a.getInt("n") + pts); a.set("name", name); tx.save(a)
  const w = scoreRec(tx, "bombw_" + uid, "bombw", uid), wk = weekKey()
  if (w.getString("week") !== wk) { w.set("week", wk); w.set("n", 0) }
  w.set("n", w.getInt("n") + pts); w.set("name", name); tx.save(w)
  return { total: a.getInt("n"), week: w.getInt("n"), wins: x.w, streak: x.s, newAch: got.join(""), ach: x.a }
}
function dayStats(tx, uid, kind, draw) {
  const d = readCfg(tx, "bomb"), day = C().dateStr(), days = d.days || {}
  const x = days[day] || { solo: 0, online: 0, draws: 0, players: [] }
  x[kind] = (x[kind] || 0) + 1
  if (draw) x.draws++
  ;[].concat(uid).forEach((u) => { if (x.players.indexOf(u) < 0 && x.players.length < 5000) x.players.push(u) })
  days[day] = x
  Object.keys(days).sort().slice(0, -14).forEach((k) => delete days[k])
  d.days = days
  writeCfg(tx, "bomb", d)
}
function profile(app, uid) {
  const get = (id) => { try { return app.findRecordById("scores", id) } catch (_) { return null } }
  const a = get("bomb_" + uid), w = get("bombw_" + uid), s = get("bombst_" + uid), x = parseSt(s ? s.getString("name") : "")
  return { total: a ? a.getInt("n") : 0, week: w && w.getString("week") === weekKey() ? w.getInt("n") : 0, played: s ? s.getInt("n") : 0, wins: x.w, elims: x.e, streak: x.s, best: x.b, ach: x.a }
}
function top(app, uid, period) {
  const wk = period === "week"
  const filter = wk ? "board = 'bombw' && week = {:w} && n > 0" : "board = 'bomb' && n > 0"
  const rows = app.findRecordsByFilter("scores", filter, "-n,updated", 20, 0, { w: weekKey() })
  const list = rows.map((r) => ({ uid: r.getString("uid"), name: r.getString("name"), n: r.getInt("n") }))
  let me = null
  try {
    const mine = app.findRecordById("scores", (wk ? "bombw_" : "bomb_") + uid)
    if (mine.getInt("n") > 0 && (!wk || mine.getString("week") === weekKey())) {
      const better = app.countRecords("scores", wk ? $dbx.exp("board = 'bombw' AND week = {:w} AND n > {:n}", { w: weekKey(), n: mine.getInt("n") }) : $dbx.exp("board = 'bomb' AND n > {:n}", { n: mine.getInt("n") }))
      me = { rank: better + 1, n: mine.getInt("n") }
    }
  } catch (_) {}
  return { list, me }
}

// ===== الماتش الأونلاين (في الذاكرة) =====
const MKEY = (id) => "bombm:" + id
function mGet(id) { const s = $app.store().get(MKEY(id)); return s ? JSON.parse(s) : null }
// بيقدّم الماتش لحد الوقت الحالي بخطوات ثابتة. اللاعب الغايب بيلعب مكانه البوت
function advance(m, now) {
  const target = Math.floor((now - m.startAt) / S().STEP)
  let n = 0
  const inputs = [null, null, null, null]
  while (m.st.t < target && !m.st.end && n < 800) {
    for (const seat in m.hum) {
      const i = m.inp[seat]
      if (!i || now - i.at > IDLE_MS) { inputs[seat] = null; continue }
      const d = i.dn > (m.dn[seat] || 0) ? 1 : 0
      if (d) m.dn[seat] = i.dn
      inputs[seat] = { x: i.x, y: i.y, d }
    }
    S().step(m.st, m.set, inputs)
    if (m.st.ev.length) { m.ev.push([m.st.t, m.st.ev]); if (m.ev.length > 60) m.ev.splice(0, m.ev.length - 60) }
    n++
  }
  m.st.ev = []
}
// بيقرا/بيعدّل الماتش جوه قفل واحد (setFunc)، فمفيش طلبين يعدّلوا نفس الماتش في نفس اللحظة
function mUpdate(id, fn) {
  let out = null
  $app.store().setFunc(MKEY(id), (old) => {
    if (!old) return old
    try {
      const m = JSON.parse(old)
      out = fn(m)
      return JSON.stringify(m)
    } catch (err) { out = { err: String(err) }; return old }
  })
  return out
}
function liveCount() { let n = 0; const all = $app.store().getAll(); for (const k in all) if (k.indexOf("bombm:") === 0) n++; return n }
function mCreate(app, lb, now) {
  if (liveCount() >= MAX_LIVE) lib().fail("السيرفر مشغول، جرب كمان دقيقة")
  const set = settings(app), players = [], hum = {}, names = {}
  lb.seats.forEach((s, i) => { if (s) { players.push({ id: i, c: s.c, bot: false }); hum[i] = s.u; names[i] = s.name } })
  if (lb.fill) {
    const used = players.map((p) => p.c)
    for (let i = 0; i < set.maxPlayers; i++) if (!lb.seats[i]) { const c = [0, 1, 2, 3].find((x) => used.indexOf(x) < 0); used.push(c); players.push({ id: i, c, bot: true }); names[i] = "🤖 AI" }
  }
  players.sort((a, b) => a.id - b.id)
  const m = { id: rid(), room: lb.room, seed: seed(), set, startAt: now + COUNTDOWN, st: null, hum, names, inp: {}, dn: {}, ev: [], done: 0, rec: 0 }
  m.st = S().init(m.seed, set, players)
  $app.store().set(MKEY(m.id), JSON.stringify(m))
  return m
}
// النتيجة بتتسجل مرة واحدة بس (العلامة rec بتتحط جوه القفل)
function finalize(app, mid) {
  const claim = mUpdate(mid, (m) => {
    if (!m.st.end || m.rec) return null
    m.rec = 1; m.endAt = Date.now()
    return { res: S().results(m.st), hum: m.hum, names: m.names, room: m.room, win: m.st.win, t: m.st.t }
  })
  if (!claim || claim.err) return
  const res = claim.res
  try {
    app.runInTransaction((tx) => {
      const uids = []
      for (const seat in claim.hum) {
        const uid = claim.hum[seat], r = res.find((x) => String(x.id) === String(seat))
        if (!r) continue
        uids.push(uid)
        const pts = PTS.play + (r.win ? PTS.onWin : r.draw ? PTS.onDraw : 0) + r.el * PTS.onElim
        r.pts = pts
        saveStats(tx, uid, String(claim.names[seat] || "").slice(0, 30), { win: r.win, draw: r.draw, el: r.el, online: true }, pts)
      }
      dayStats(tx, uids, "online", claim.win < 0)
      const lb = readCfg(tx, "bomblb_" + claim.room)
      if (lb.id && lb.mid === mid) {
        lb.status = "done"; lb.ended = Date.now(); lb.votes = []
        lb.results = res.map((r) => ({ id: r.id, rank: r.rank, el: r.el, win: r.win, draw: r.draw, bot: r.bot, pts: r.pts || 0, name: claim.names[r.id] || "" }))
        lb.v = (lb.v || 0) + 1
        writeCfg(tx, "bomblb_" + claim.room, lb)
      }
    })
  } catch (err) { console.log("bomb finalize: " + err) }
}
// أمر من اللاعب (الاتجاه + عدد ضغطات الاندفاع) وبيرجع حالة الماتش
function input(app, uid, body, now) {
  const b = body || {}, mid = String(b.m || "")
  if (!/^[a-z0-9]{16}$/.test(mid)) lib().fail("الماتش مش موجود")
  const evAfter = Math.floor(Number(b.ev) || 0)
  const out = mUpdate(mid, (m) => {
    let seat = -1
    for (const s in m.hum) if (m.hum[s] === uid) seat = Number(s)
    advance(m, now)
    if (seat >= 0 && !m.st.end) {
      const prev = m.inp[seat]
      if (!prev || now - prev.at >= IN_GAP) {
        const x = Math.max(-100, Math.min(100, Math.round(Number(b.x) || 0))), y = Math.max(-100, Math.min(100, Math.round(Number(b.y) || 0)))
        // عدد ضغطات الاندفاع لازم يزيد واحدة واحدة (مايتخزنش ضغطات)
        let dn = Math.floor(Number(b.dn) || 0), had = prev ? prev.dn : (m.dn[seat] || 0)
        if (dn > had + 1) dn = had + 1
        if (dn < had) dn = had
        m.inp[seat] = { x, y, dn, at: now }
      }
    }
    const idle = {}
    for (const s in m.hum) { const i = m.inp[s]; if (!i || now - i.at > IDLE_MS) idle[s] = 1 }
    const others = {}
    for (const s in m.inp) others[s] = [m.inp[s].x, m.inp[s].y]
    return {
      id: m.id, seat, t: m.st.t, now, startAt: m.startAt, set: m.set, st: m.st, names: m.names, idle, inp: others,
      ack: seat >= 0 ? (m.dn[seat] || 0) : 0, ev: m.ev.filter((e) => e[0] > evAfter), end: m.st.end, win: m.st.win, res: m.st.end ? S().results(m.st) : null,
    }
  })
  if (!out) lib().fail("الماتش خلص")
  if (out.err) lib().fail("حصلت مشكلة")
  if (out.end) finalize(app, mid)
  return out
}
// تنضيف الماتشات القديمة من الذاكرة
function cleanup(app) {
  const all = $app.store().getAll(), now = Date.now()
  for (const k in all) {
    if (k.indexOf("bombm:") !== 0) continue
    let m = null
    try { m = JSON.parse(all[k]) } catch (_) { $app.store().remove(k); continue }
    const maxEnd = m.startAt + S().maxTicks(m.set) * S().STEP + 30000
    if (!m.st.end && now > maxEnd) { mUpdate(m.id, (x) => { advance(x, Math.min(now, maxEnd)); return null }); finalize(app, m.id) }
    if ((m.endAt && now - m.endAt > 3 * 60000) || now - m.startAt > 20 * 60000) $app.store().remove(k)
  }
}

// ===== اللوبي (config/bomblb_<room>) =====
function lbFresh(app, room) {
  const lb = readCfg(app, "bomblb_" + room), now = Date.now()
  if (!lb.id) return null
  if (lb.status === "lobby" && now - lb.created > LOBBY_MS) return null
  if (lb.status === "live") {
    const m = mGet(lb.mid)
    if (!m) { lb.status = "cancelled"; lb.ended = now } // السيرفر اتعمله restart
    else if (!m.st.end && now > m.startAt + S().maxTicks(m.set) * S().STEP + 30000) { cleanup(app); return readCfg(app, "bomblb_" + room) }
  }
  if ((lb.status === "done" || lb.status === "cancelled") && now - (lb.ended || lb.created) > DONE_KEEP) return null
  return lb
}
function seatOf(lb, uid) { return lb.seats.findIndex((s) => s && s.u === uid) }
function humans(lb) { return lb.seats.filter((s) => s).length }
function roomMembers(app, room) {
  try {
    const v = require(`${__hooks}/voicelib.js`).readRoom(app, room)
    const out = []
    ;["center", "ring"].forEach((side) => (v.seats[side] || []).forEach((s) => { if (s && s.uid) out.push({ u: s.uid, name: s.name || "" }) }))
    return out
  } catch (_) { return [] }
}
function lbAction(app, me, body) {
  const b = body || {}, room = String(b.room || ""), uid = me.id, now = Date.now()
  if (!ROOM_RE.test(room)) lib().fail("الغرفة مش صح")
  if (me.getBool("guest")) lib().forbid("سجّل حسابك الأول علشان تلعب")
  const name = me.getString("name").slice(0, 30)
  const A = String(b.action || "")
  let out, startMatch = false
  app.runInTransaction((tx) => {
    const set = settings(tx)
    let lb = lbFresh(tx, room)
    const open = lb && (lb.status === "lobby" || lb.status === "live")
    const freeColor = (l) => [0, 1, 2, 3].find((c) => !l.seats.some((s) => s && s.c === c))
    if (A === "create") {
      if (open) lib().fail("فيه ماتش شغال في الغرفة دي")
      if (!set.modes.online) lib().fail("اللعب أونلاين متوقف دلوقتي")
      lb = { id: rid(), room, host: uid, hostName: name, status: "lobby", created: now, priv: !!b.priv, fill: !!b.fill, max: set.maxPlayers, seats: [null, null, null, null], inv: [], dec: [], votes: [], mid: "", results: null }
      lb.seats[0] = { u: uid, name, c: 0, ready: true }
    } else {
      if (!lb) lib().fail("مفيش ماتش في الغرفة دي")
      if (b.id && b.id !== lb.id) lib().fail("الماتش ده خلص")
      const i = seatOf(lb, uid), host = uid === lb.host
      if (A === "join") {
        if (lb.status !== "lobby") lib().fail("الماتش بدأ خلاص")
        if (i < 0) {
          if (lb.priv && lb.inv.indexOf(uid) < 0) lib().forbid("الماتش ده خاص — لازم صاحبه يدعوك")
          let s = Number(b.seat)
          if (!(s >= 0 && s < lb.max && !lb.seats[s])) s = lb.seats.findIndex((x, k) => !x && k < lb.max)
          if (s < 0) lib().fail("الماتش كامل")
          lb.seats[s] = { u: uid, name, c: freeColor(lb), ready: false }
          lb.inv = lb.inv.filter((x) => x !== uid)
        }
      } else if (A === "leave") {
        if (i >= 0 && lb.status !== "live") lb.seats[i] = null
        if (host && lb.status === "lobby") { lb.status = "cancelled"; lb.ended = now }
        else if (lb.status === "done") { lb.votes = lb.votes.filter((x) => x !== uid); if (!humans(lb)) { lb.status = "cancelled"; lb.ended = now } }
        if (lb.status === "lobby" && !humans(lb)) { lb.status = "cancelled"; lb.ended = now }
      } else if (A === "color") {
        const c = Number(b.c)
        if (i < 0 || lb.status !== "lobby") lib().fail("مش في الماتش")
        if (!(c >= 0 && c <= 3)) lib().fail("اللون مش صح")
        if (lb.seats.some((s, k) => s && k !== i && s.c === c)) lib().fail("اللون ده حد خده")
        lb.seats[i].c = c
      } else if (A === "ready") {
        if (i < 0 || lb.status !== "lobby") lib().fail("مش في الماتش")
        lb.seats[i].ready = !!b.on
      } else if (A === "invite") {
        if (!host) lib().forbid("صاحب الماتش بس اللي يدعو")
        const u = String(b.u || "")
        if (!UID_RE.test(u) || u === uid) lib().fail("العضو مش صح")
        if (!roomMembers(tx, room).some((x) => x.u === u)) lib().fail("العضو مش على المايك في الغرفة")
        if (lb.inv.indexOf(u) < 0 && seatOf(lb, u) < 0) { lb.inv.push(u); if (lb.inv.length > 12) lb.inv.shift() }
        lb.dec = lb.dec.filter((x) => x !== u)
      } else if (A === "decline") {
        lb.inv = lb.inv.filter((x) => x !== uid)
        if (lb.dec.indexOf(uid) < 0) lb.dec.push(uid)
      } else if (A === "fill") {
        if (!host || lb.status !== "lobby") lib().forbid("صاحب الماتش بس")
        lb.fill = !!b.on
      } else if (A === "kick") {
        if (!host || lb.status !== "lobby") lib().forbid("صاحب الماتش بس")
        const k = seatOf(lb, String(b.u || ""))
        if (k > 0) lb.seats[k] = null
      } else if (A === "start") {
        if (!host) lib().forbid("صاحب الماتش بس اللي يبدأ")
        if (lb.status !== "lobby") lib().fail("الماتش بدأ خلاص")
        const n = humans(lb)
        if (n < 2 && !lb.fill) lib().fail("لازم لاعبين على الأقل، أو شغّل «كمّل بالبوتات»")
        if (lb.seats.some((s) => s && !s.ready && s.u !== lb.host)) lib().fail("فيه لاعبين لسه مش جاهزين")
        startMatch = true
      } else if (A === "rematch") {
        if (lb.status !== "done") lib().fail("الماتش لسه ماخلصش")
        if (i < 0) lib().fail("مش في الماتش")
        if (lb.votes.indexOf(uid) < 0) lb.votes.push(uid)
        if (lb.seats.every((s) => !s || lb.votes.indexOf(s.u) >= 0)) startMatch = true
      } else if (A === "cancel") {
        if (!host && !isAdmin(tx, uid)) lib().forbid()
        lb.status = "cancelled"; lb.ended = now
        if (lb.mid) $app.store().remove(MKEY(lb.mid))
      } else lib().fail("طلب مش معروف")
    }
    if (startMatch) {
      lb.max = Math.min(lb.max, set.maxPlayers)
      const m = mCreate(tx, lb, now)
      lb.status = "live"; lb.mid = m.id; lb.startAt = m.startAt; lb.results = null; lb.votes = []
      lb.seats.forEach((s) => { if (s) s.ready = false })
    }
    lb.v = (lb.v || 0) + 1
    writeCfg(tx, "bomblb_" + room, lb)
    out = lb
  })
  return out
}

// ===== الإدارة =====
function admin(app) {
  const d = readCfg(app, "bomb"), days = d.days || {}
  const stats = Object.keys(days).sort().reverse().slice(0, 7).map((k) => ({ day: k, solo: days[k].solo || 0, online: days[k].online || 0, draws: days[k].draws || 0, players: days[k].players.length }))
  const rows = app.findRecordsByFilter("config", "id ~ 'bomblb_'", "-updated", 50, 0)
  const live = rows.map((r) => lbFresh(app, r.id.slice("bomblb_".length))).filter((l) => l && (l.status === "lobby" || l.status === "live"))
    .map((l) => ({ room: l.room, status: l.status, host: l.hostName, players: humans(l), fill: l.fill, created: l.created }))
  return { set: settings(app), defaults: S().DEFAULTS, stats, live, matches: liveCount(), now: Date.now() }
}
function saveSettings(app, actor, input) {
  const clean = S().settings(input || {})
  const d = readCfg(app, "bomb"), prev = S().settings(d.set)
  d.set = clean
  writeCfg(app, "bomb", d)
  require(`${__hooks}/ownerlib.js`).audit(app, actor, "games", "تعديل إعدادات القنبلة المجنونة", GAME_ID, { previous: prev, current: clean })
  return clean
}
function cancelRoom(app, room) {
  if (!ROOM_RE.test(room)) lib().fail("الغرفة مش صح")
  const lb = readCfg(app, "bomblb_" + room)
  if (!lb.id) return
  lb.status = "cancelled"; lb.ended = Date.now(); lb.v = (lb.v || 0) + 1
  if (lb.mid) $app.store().remove(MKEY(lb.mid))
  writeCfg(app, "bomblb_" + room, lb)
}

module.exports = { GAME_ID, ROOM_RE, gate, soloStart, soloFinish, profile, top, input, cleanup, lbFresh, lbAction, roomMembers, admin, saveSettings, cancelRoom, settings }
