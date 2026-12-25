// 🕵️ مين الجاسوس؟ (GAME 005) — السيرفر هو الحكم في كل حاجة. لعبة مجانية: نقاط للتسلية بس، مفيش كوينز ولا رهان
// - الحالة العامة (من غير أي سر): config/spylb_<room> — كل اللي في الروم بيتابعوها لحظياً
// - السر (مين الجاسوس + المكان + الأصوات + آخر أماكن اتلعبت): owner_kv/spysec_<room> — مقفولة على السيرفر بس،
//   ومحدش يقدر يقراها من الموبايل. كل لاعب بياخد دوره هو بس من /api/kemet/spy/me
// - الإعدادات والأماكن الإضافية والإحصائيات: config/spy
// - النقاط والإنجازات: scores (board = spy / spyw / spyst)
// المراحل: lobby → role → talk → vote → (guess) → done → rematch
const GAME_ID = "who-is-the-spy"
const ROOM_RE = /^[a-z0-9]{1,30}$/
const UID_RE = /^[a-z0-9]{5,30}$/
const LOBBY_MS = 20 * 60000, DONE_KEEP = 10 * 60000, ROLE_MS = 12000, ACT_GAP = 250, MAX_SEATS = 12
const MIN_TALK_BEFORE_VOTE = 30000, RECENT_KEEP = 40, OPTS = 12
const DEFAULTS = {
  min: 4, max: 12, talk: 300, talks: [180, 300, 600], vote: 60, guess: 20, turn: 30, spies: 1,
  pts: { spy: 100, det: 100, play: 0 },
}
// الإنجازات: F أول فوز، S أول فوز كجاسوس، G خمّن المكان صح، V ١٠ أصوات صح على الجاسوس، W ٣ انتصارات ورا بعض
const ACH = ["F", "S", "G", "V", "W"]

function lib() { return require(`${__hooks}/lib.js`) }
function D() { return require(`${__hooks}/spydata.js`) }
function C() { return require(`${__hooks}/cairo.js`) }
function O() { return require(`${__hooks}/ownerlib.js`) }
function SR() { return require(`${__hooks}/securerand.js`) }
function readCfg(app, id) { try { return lib().readJSON(app.findRecordById("config", id), "data") || {} } catch (_) { return {} } }
function writeCfg(app, id, data) {
  let rec = null
  try { rec = app.findRecordById("config", id) } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", id) }
  rec.set("data", data)
  app.save(rec)
}
const secGet = (app, room) => O().kv(app, "spysec_" + room)
const secSet = (app, room, d) => O().setKv(app, "spysec_" + room, d)
function rid() { let s = ""; for (let i = 0; i < 16; i++) s += "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(SR().random() * 36)]; return s }
function rint(n) { return Math.floor(SR().random() * n) }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rint(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t } return a }
function isAdmin(app, uid) { return O().can(app, uid, "games") }
const num = (v, lo, hi, d) => { const n = Math.round(Number(v)); return n >= lo && n <= hi ? n : d }
const str = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n)

function settings(raw) {
  const s = raw && typeof raw === "object" ? raw : {}, p = s.pts || {}
  const min = num(s.min, 3, 12, DEFAULTS.min), max = Math.max(min, num(s.max, 3, MAX_SEATS, DEFAULTS.max))
  let talks = Array.isArray(s.talks) ? s.talks.map((x) => num(x, 60, 1200, 0)).filter((x) => x) : DEFAULTS.talks
  talks = talks.filter((x, i) => talks.indexOf(x) === i).sort((a, b) => a - b).slice(0, 5)
  if (!talks.length) talks = DEFAULTS.talks
  const talk = talks.indexOf(Number(s.talk)) >= 0 ? Number(s.talk) : (talks.indexOf(DEFAULTS.talk) >= 0 ? DEFAULTS.talk : talks[0])
  return {
    min, max, talks, talk,
    vote: num(s.vote, 20, 180, DEFAULTS.vote), guess: num(s.guess, 10, 60, DEFAULTS.guess), turn: num(s.turn, 10, 120, DEFAULTS.turn),
    spies: 1, // جاسوس واحد في الماتش دلوقتي (الحسبة كلها شغالة على قايمة علشان نزوّد بعدين)
    pts: { spy: num(p.spy, 0, 1000, DEFAULTS.pts.spy), det: num(p.det, 0, 1000, DEFAULTS.pts.det), play: num(p.play, 0, 100, DEFAULTS.pts.play) },
  }
}
function conf(app) { const d = readCfg(app, "spy"); return { d, set: settings(d.set) } }
// الأماكن المتاحة = الأساسية (من غير اللي الأدمن وقفها) + اللي الأدمن ضافها
function locations(d) {
  const off = Array.isArray(d.off) ? d.off : [], extra = Array.isArray(d.locs) ? d.locs : []
  return D().LOCS.concat(extra).filter((l) => off.indexOf(l.id) < 0)
}
function locById(d, id) { return D().LOCS.concat(Array.isArray(d.locs) ? d.locs : []).find((l) => l.id === id) || null }
function questions(d) { return D().QS.concat(Array.isArray(d.qs) ? d.qs : []) }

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
// منع الضغط المتكرر (طلب كل ربع ثانية للعضو)
function rate(uid) {
  const k = "spyrl:" + uid, now = Date.now(), last = Number($app.store().get(k) || 0)
  if (now - last < ACT_GAP) lib().fail("بالراحة شوية 🙂")
  $app.store().set(k, String(now))
}

// ===== المراحل (السيرفر بيقدّمها لوحده لما الوقت يخلص، مع أي طلب أو كل دقيقة) =====
function players(lb) { return lb.seats.filter((s) => s).map((s) => s.u) }
function seatOf(lb, uid) { return lb.seats.findIndex((s) => s && s.u === uid) }
function setPhase(lb, ph, ms, now) { lb.phase = ph; lb.phaseAt = now; lb.phaseEnd = ms ? now + ms : 0 }

// بداية جولة جديدة: جاسوس عشوائي + مكان عشوائي (مش من آخر الأماكن اللي اتلعبت في الروم)
function deal(tx, lb, now) {
  const { d, set } = conf(tx)
  const sec = secGet(tx, lb.room)
  const recent = Array.isArray(sec.recent) ? sec.recent : []
  const all = locations(d)
  if (all.length < OPTS) lib().fail("الأماكن المتاحة قليلة — الأدمن لازم يشغّل أماكن أكتر")
  let pool = all.filter((l) => recent.indexOf(l.id) < 0)
  if (!pool.length) pool = all
  const loc = pool[rint(pool.length)]
  const ps = players(lb)
  const spies = shuffle(ps.slice()).slice(0, set.spies)
  const s = { lb: lb.id, round: (lb.round || 0) + 1, spies, loc: loc.id, votes: {}, guess: "", opts: [], recent: recent.concat(loc.id).slice(-RECENT_KEEP) }
  secSet(tx, lb.room, s)
  lb.round = s.round
  lb.status = "live"; lb.results = null; lb.votes = []; lb.voted = []
  lb.order = shuffle(ps.slice())
  lb.set = { talk: lb.talk || set.talk, vote: set.vote, guess: set.guess, turn: set.turn, mode: lb.mode === "turn" ? "turn" : "free" }
  lb.seats.forEach((x) => { if (x) x.ready = false })
  setPhase(lb, "role", ROLE_MS, now)
}

// عدّ الأصوات: الأعلى لوحده هو اللي بيتمسك. تعادل أو محدش صوّت = الجاسوس كسب. اللي ماصوّتش = امتنع
function tally(lb, sec) {
  const t = {}
  for (const u in sec.votes) { const v = sec.votes[u]; if (seatOf(lb, v) >= 0) t[v] = (t[v] || 0) + 1 }
  let top = "", best = 0, tie = false
  for (const u in t) { if (t[u] > best) { best = t[u]; top = u; tie = false } else if (t[u] === best) tie = true }
  return { t, top: tie ? "" : top, tie: tie && best > 0, none: best === 0 }
}

function finish(tx, lb, sec, now, why) {
  const { d, set } = conf(tx)
  const tl = tally(lb, sec)
  const loc = locById(d, sec.loc) || { id: sec.loc, ar: "؟", en: "?" }
  const g = sec.guess ? locById(d, sec.guess) : null
  // why: innocent (اتمسك واحد بريء) | tie | none | guessOk | guessBad | timeout
  const spyWin = why !== "guessBad" && why !== "timeout"
  const res = { why, win: spyWin ? "spy" : "det", spies: sec.spies, loc: { ar: loc.ar, en: loc.en }, guess: g ? { ar: g.ar, en: g.en } : null, tally: tl.t, caught: tl.top, votes: sec.votes, pts: {}, round: sec.round }
  const uids = players(lb)
  uids.forEach((u) => {
    const spy = sec.spies.indexOf(u) >= 0, won = spy ? spyWin : !spyWin
    const pts = set.pts.play + (won ? (spy ? set.pts.spy : set.pts.det) : 0)
    res.pts[u] = pts
    const s = lb.seats[seatOf(lb, u)]
    saveStats(tx, u, s ? s.name : "", { won, spy, goodVote: !spy && sec.spies.indexOf(sec.votes[u]) >= 0, guessOk: spy && why === "guessOk" }, pts)
  })
  dayStats(tx, uids, spyWin)
  lb.results = res
  lb.status = "done"; lb.ended = now; lb.votes = []
  setPhase(lb, "done", 0, now)
  // الماتش خلص: السر بيتمسح (بنسيب بس آخر الأماكن علشان مانكررهاش)
  secSet(tx, lb.room, { recent: sec.recent || [] })
}

function closeVote(tx, lb, sec, now) {
  const tl = tally(lb, sec)
  if (tl.none) return finish(tx, lb, sec, now, "none")
  if (tl.tie) return finish(tx, lb, sec, now, "tie")
  if (sec.spies.indexOf(tl.top) < 0) return finish(tx, lb, sec, now, "innocent")
  // الجاسوس اتمسك: فرصة أخيرة يخمّن المكان من ١٢ اختيار متلخبطين
  const { d } = conf(tx)
  const others = shuffle(locations(d).filter((l) => l.id !== sec.loc)).slice(0, OPTS - 1).map((l) => l.id)
  sec.opts = shuffle(others.concat(sec.loc))
  secSet(tx, lb.room, sec)
  lb.caught = tl.top
  setPhase(lb, "guess", (lb.set.guess || 20) * 1000, now)
}

// بيقدّم المرحلة لو وقتها خلص. بيرجع true لو حصل تغيير
function tick(tx, lb, now) {
  if (!lb || lb.status !== "live") return false
  const sec = secGet(tx, lb.room)
  if (!sec.lb || sec.lb !== lb.id || sec.round !== lb.round) {
    // السر ضاع (مثلاً الماتش اتلغى من مكان تاني): نقفل الماتش من غير نتيجة
    lb.status = "cancelled"; lb.ended = now; return true
  }
  let changed = false, n = 0
  while (lb.status === "live" && lb.phaseEnd && now >= lb.phaseEnd && n++ < 5) {
    const at = lb.phaseEnd
    if (lb.phase === "role") setPhase(lb, "talk", lb.set.talk * 1000, at)
    else if (lb.phase === "talk") { setPhase(lb, "vote", lb.set.vote * 1000, at); lb.voted = [] }
    else if (lb.phase === "vote") closeVote(tx, lb, sec, at)
    else if (lb.phase === "guess") finish(tx, lb, sec, at, "timeout")
    changed = true
  }
  return changed
}

// ===== اللوبي =====
function lbFresh(app, room) {
  const lb = readCfg(app, "spylb_" + room), now = Date.now()
  if (!lb.id) return null
  if (lb.status === "lobby" && now - lb.created > LOBBY_MS) return null
  if ((lb.status === "done" || lb.status === "cancelled") && now - (lb.ended || lb.created) > DONE_KEEP) return null
  return lb
}
// بيقرا اللوبي ويقدّمه لو الوقت خلص (جوه transaction)
function lbLive(app, room) {
  let out = null
  app.runInTransaction((tx) => {
    const lb = lbFresh(tx, room)
    if (lb && tick(tx, lb, Date.now())) { lb.v = (lb.v || 0) + 1; writeCfg(tx, "spylb_" + room, lb) }
    out = lb
  })
  return out
}
function roomMembers(app, room) {
  try {
    const v = require(`${__hooks}/voicelib.js`).readRoom(app, room)
    const out = []
    ;["center", "ring"].forEach((side) => (v.seats[side] || []).forEach((s) => { if (s && s.uid) out.push({ u: s.uid, name: s.name || "" }) }))
    return out
  } catch (_) { return [] }
}

// الحالة الخاصة بيا أنا بس: دوري، والمكان (للمحقق بس)، وصوتي، واختيارات التخمين (للجاسوس بس وقت التخمين)
function mine(app, lb, uid) {
  if (!lb || lb.status !== "live" || seatOf(lb, uid) < 0) return null
  const sec = secGet(app, lb.room)
  if (sec.lb !== lb.id || sec.round !== lb.round) return null
  const spy = sec.spies.indexOf(uid) >= 0
  const out = { round: sec.round, role: spy ? "spy" : "det", vote: sec.votes[uid] || "" }
  const { d } = conf(app)
  if (!spy) { const l = locById(d, sec.loc); out.loc = l ? { ar: l.ar, en: l.en, cat: l.cat } : null }
  if (spy && lb.phase === "guess") {
    out.opts = sec.opts.map((id) => { const l = locById(d, id); return l ? { id: l.id, ar: l.ar, en: l.en } : null }).filter((x) => x)
    out.guessed = !!sec.guess
  }
  return out
}

function lbAction(app, me, body) {
  const b = body || {}, room = String(b.room || ""), uid = me.id, now = Date.now()
  if (!ROOM_RE.test(room)) lib().fail("الغرفة مش صح")
  if (me.getBool("guest")) lib().forbid("سجّل حسابك الأول علشان تلعب")
  const name = me.getString("name").slice(0, 30)
  const A = String(b.action || "")
  rate(uid)
  let out
  app.runInTransaction((tx) => {
    const { set } = conf(tx)
    let lb = lbFresh(tx, room)
    if (lb) tick(tx, lb, now)
    const open = lb && (lb.status === "lobby" || lb.status === "live")
    if (A === "create") {
      if (open) lib().fail("فيه ماتش شغال في الغرفة دي")
      const talk = set.talks.indexOf(Number(b.talk)) >= 0 ? Number(b.talk) : set.talk
      lb = { id: rid(), room, host: uid, hostName: name, status: "lobby", created: now, priv: !!b.priv, mode: b.mode === "turn" ? "turn" : "free", talk, max: set.max, min: set.min, seats: [], inv: [], dec: [], votes: [], voted: [], order: [], round: 0, results: null, phase: "lobby", phaseAt: now, phaseEnd: 0 }
      for (let i = 0; i < MAX_SEATS; i++) lb.seats.push(null)
      lb.seats[0] = { u: uid, name, ready: true }
    } else {
      if (!lb) lib().fail("مفيش ماتش في الغرفة دي")
      if (b.id && b.id !== lb.id) lib().fail("الماتش ده خلص")
      const i = seatOf(lb, uid), host = uid === lb.host
      const sec = () => secGet(tx, room)
      if (A === "join") {
        if (lb.status !== "lobby" && lb.status !== "done") lib().fail("الماتش بدأ خلاص — تقدر تتفرج")
        if (i < 0) {
          if (lb.priv && lb.inv.indexOf(uid) < 0) lib().forbid("الماتش ده خاص — لازم صاحبه يدعوك")
          const s = lb.seats.findIndex((x, k) => !x && k < lb.max)
          if (s < 0) lib().fail("الماتش كامل")
          lb.seats[s] = { u: uid, name, ready: false }
          lb.inv = lb.inv.filter((x) => x !== uid)
        }
      } else if (A === "leave") {
        if (lb.status === "live") lib().fail("الماتش شغال — استنى لحد ما يخلص (أو صاحب الماتش يلغيه)")
        if (i >= 0) lb.seats[i] = null
        if (host && lb.status === "lobby") { lb.status = "cancelled"; lb.ended = now }
        else if (!players(lb).length) { lb.status = "cancelled"; lb.ended = now }
        else if (host) { const nh = lb.seats.find((x) => x); lb.host = nh.u; lb.hostName = nh.name }
        lb.votes = lb.votes.filter((x) => x !== uid)
      } else if (A === "ready") {
        if (i < 0 || lb.status !== "lobby") lib().fail("مش في الماتش")
        lb.seats[i].ready = !!b.on
      } else if (A === "opts") {
        if (!host || lb.status !== "lobby") lib().forbid("صاحب الماتش بس")
        if (b.talk != null) { if (set.talks.indexOf(Number(b.talk)) < 0) lib().fail("المدة مش صح"); lb.talk = Number(b.talk) }
        if (b.mode != null) lb.mode = b.mode === "turn" ? "turn" : "free"
        if (b.priv != null) lb.priv = !!b.priv
      } else if (A === "invite") {
        if (!host) lib().forbid("صاحب الماتش بس اللي يدعو")
        const u = String(b.u || "")
        if (!UID_RE.test(u) || u === uid) lib().fail("العضو مش صح")
        if (!roomMembers(tx, room).some((x) => x.u === u)) lib().fail("العضو مش على المايك في الغرفة")
        if (lb.inv.indexOf(u) < 0 && seatOf(lb, u) < 0) { lb.inv.push(u); if (lb.inv.length > 20) lb.inv.shift() }
        lb.dec = lb.dec.filter((x) => x !== u)
      } else if (A === "decline") {
        lb.inv = lb.inv.filter((x) => x !== uid)
        if (lb.dec.indexOf(uid) < 0) lb.dec.push(uid)
      } else if (A === "kick") {
        if (!host || lb.status === "live") lib().forbid("صاحب الماتش بس، وقبل ما الماتش يبدأ")
        const k = seatOf(lb, String(b.u || ""))
        if (k >= 0 && lb.seats[k].u !== lb.host) lb.seats[k] = null
      } else if (A === "start") {
        if (!host) lib().forbid("صاحب الماتش بس اللي يبدأ")
        if (lb.status !== "lobby") lib().fail("الماتش بدأ خلاص")
        const n = players(lb).length
        if (n < set.min) lib().fail(`لازم ${set.min} لاعبين على الأقل`)
        if (n > set.max) lib().fail(`أقصى عدد ${set.max} لاعب`)
        if (lb.seats.some((s) => s && !s.ready && s.u !== lb.host)) lib().fail("فيه لاعبين لسه مش جاهزين")
        deal(tx, lb, now)
      } else if (A === "skip") {
        // صاحب الماتش يبدأ التصويت بدري (بعد ٣٠ ثانية نقاش على الأقل)
        if (!host) lib().forbid("صاحب الماتش بس")
        if (lb.status !== "live" || lb.phase !== "talk") lib().fail("مش وقت النقاش")
        if (now - lb.phaseAt < MIN_TALK_BEFORE_VOTE) lib().fail("استنوا شوية — النقاش لسه بادئ")
        setPhase(lb, "vote", lb.set.vote * 1000, now); lb.voted = []
      } else if (A === "vote") {
        if (lb.status !== "live" || lb.phase !== "vote") lib().fail("مش وقت التصويت")
        if (i < 0) lib().forbid("المتفرج مايصوّتش")
        const t = String(b.u || "")
        if (t === uid) lib().fail("ماينفعش تصوّت لنفسك")
        if (seatOf(lb, t) < 0) lib().fail("اللاعب ده مش في الماتش")
        const s = sec()
        if (s.lb !== lb.id) lib().fail("الماتش خلص")
        if (s.votes[uid]) lib().fail("انت صوّت خلاص، والصوت مايتغيرش")
        s.votes[uid] = t
        secSet(tx, room, s)
        if (lb.voted.indexOf(uid) < 0) lb.voted.push(uid)
        if (players(lb).every((u) => s.votes[u])) closeVote(tx, lb, s, now)
      } else if (A === "guess") {
        if (lb.status !== "live" || lb.phase !== "guess") lib().fail("مش وقت التخمين")
        const s = sec()
        if (s.spies.indexOf(uid) < 0) lib().forbid("الجاسوس بس اللي يخمّن")
        if (s.guess) lib().fail("انت خمّنت خلاص")
        const g = String(b.loc || "")
        if (s.opts.indexOf(g) < 0) lib().fail("اختار مكان من الاختيارات")
        s.guess = g
        finish(tx, lb, s, now, g === s.loc ? "guessOk" : "guessBad")
      } else if (A === "rematch") {
        if (lb.status !== "done") lib().fail("الماتش لسه ماخلصش")
        if (i < 0) lib().fail("مش في الماتش")
        if (lb.votes.indexOf(uid) < 0) lb.votes.push(uid)
        const ps = players(lb)
        if (ps.length >= set.min && ps.every((u) => lb.votes.indexOf(u) >= 0)) deal(tx, lb, now)
      } else if (A === "cancel") {
        if (!host && !isAdmin(tx, uid)) lib().forbid()
        lb.status = "cancelled"; lb.ended = now
        secSet(tx, room, { recent: sec().recent || [] })
      } else lib().fail("طلب مش معروف")
    }
    lb.v = (lb.v || 0) + 1
    writeCfg(tx, "spylb_" + room, lb)
    out = lb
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
// st.name = "spyWins|detWins|goodVotes|guessOk|streak|best|ach"
function parseSt(s) { const a = String(s || "").split("|"); return { sw: +a[0] || 0, dw: +a[1] || 0, v: +a[2] || 0, g: +a[3] || 0, s: +a[4] || 0, b: +a[5] || 0, a: a[6] || "" } }
function saveStats(tx, uid, name, r, pts) {
  const s = scoreRec(tx, "spyst_" + uid, "spyst", uid), x = parseSt(s.getString("name"))
  const had = x.a, got = []
  if (r.won) { if (r.spy) x.sw++; else x.dw++; x.s++ } else x.s = 0
  if (r.goodVote) x.v++
  if (r.guessOk) x.g++
  x.b = Math.max(x.b, x.s)
  const add = (k, ok) => { if (ok && had.indexOf(k) < 0) got.push(k) }
  add("F", r.won); add("S", r.won && r.spy); add("G", r.guessOk); add("V", x.v >= 10); add("W", x.s >= 3)
  x.a = ACH.filter((k) => had.indexOf(k) >= 0 || got.indexOf(k) >= 0).join("")
  s.set("name", [x.sw, x.dw, x.v, x.g, x.s, x.b, x.a].join("|").slice(0, 30)); s.set("n", s.getInt("n") + 1); tx.save(s)
  if (pts > 0) {
    const a = scoreRec(tx, "spy_" + uid, "spy", uid)
    a.set("n", a.getInt("n") + pts); a.set("name", name); tx.save(a)
    const w = scoreRec(tx, "spyw_" + uid, "spyw", uid), wk = weekKey()
    if (w.getString("week") !== wk) { w.set("week", wk); w.set("n", 0) }
    w.set("n", w.getInt("n") + pts); w.set("name", name); tx.save(w)
  }
}
function dayStats(tx, uids, spyWin) {
  const d = readCfg(tx, "spy"), day = C().dateStr(), days = d.days || {}
  const x = days[day] || { games: 0, spy: 0, det: 0, players: [] }
  x.games++; if (spyWin) x.spy++; else x.det++
  uids.forEach((u) => { if (x.players.indexOf(u) < 0 && x.players.length < 5000) x.players.push(u) })
  days[day] = x
  Object.keys(days).sort().slice(0, -14).forEach((k) => delete days[k])
  d.days = days
  writeCfg(tx, "spy", d)
}
function profile(app, uid) {
  const get = (id) => { try { return app.findRecordById("scores", id) } catch (_) { return null } }
  const a = get("spy_" + uid), w = get("spyw_" + uid), s = get("spyst_" + uid), x = parseSt(s ? s.getString("name") : "")
  return { total: a ? a.getInt("n") : 0, week: w && w.getString("week") === weekKey() ? w.getInt("n") : 0, played: s ? s.getInt("n") : 0, spyWins: x.sw, detWins: x.dw, goodVotes: x.v, guessOk: x.g, streak: x.s, best: x.b, ach: x.a }
}
function top(app, uid, period) {
  const wk = period === "week"
  const filter = wk ? "board = 'spyw' && week = {:w} && n > 0" : "board = 'spy' && n > 0"
  const rows = app.findRecordsByFilter("scores", filter, "-n,updated", 20, 0, { w: weekKey() })
  const list = rows.map((r) => ({ uid: r.getString("uid"), name: r.getString("name"), n: r.getInt("n") }))
  let me = null
  try {
    const m = app.findRecordById("scores", (wk ? "spyw_" : "spy_") + uid)
    if (m.getInt("n") > 0 && (!wk || m.getString("week") === weekKey())) {
      const better = app.countRecords("scores", wk ? $dbx.exp("board = 'spyw' AND week = {:w} AND n > {:n}", { w: weekKey(), n: m.getInt("n") }) : $dbx.exp("board = 'spy' AND n > {:n}", { n: m.getInt("n") }))
      me = { rank: better + 1, n: m.getInt("n") }
    }
  } catch (_) {}
  return { list, me }
}

// ===== الإدارة =====
function admin(app) {
  const { d, set } = conf(app), days = d.days || {}
  const stats = Object.keys(days).sort().reverse().slice(0, 7).map((k) => ({ day: k, games: days[k].games || 0, spy: days[k].spy || 0, det: days[k].det || 0, players: (days[k].players || []).length }))
  const rows = app.findRecordsByFilter("config", "id ~ 'spylb_'", "-updated", 50, 0)
  const live = rows.map((r) => lbFresh(app, r.id.slice("spylb_".length))).filter((l) => l && (l.status === "lobby" || l.status === "live"))
    .map((l) => ({ room: l.room, status: l.status, phase: l.phase, host: l.hostName, players: players(l).length, created: l.created }))
  return {
    set, defaults: DEFAULTS, stats, live, cats: D().CATS,
    locs: D().LOCS.map((l) => ({ id: l.id, cat: l.cat, ar: l.ar, en: l.en })), extra: Array.isArray(d.locs) ? d.locs : [], off: Array.isArray(d.off) ? d.off : [],
    qs: D().QS.length, extraQs: Array.isArray(d.qs) ? d.qs : [], now: Date.now(),
  }
}
// b: { set } | { off: [ids] } | { addLoc: {cat, ar, en} } | { delLoc: id } | { addQ: [ar, en] } | { delQ: index } | { cancel: room }
function adminSave(app, actor, b) {
  let out
  app.runInTransaction((tx) => {
    const d = readCfg(tx, "spy"), prev = { set: settings(d.set), off: (d.off || []).length, locs: (d.locs || []).length, qs: (d.qs || []).length }
    let what = ""
    if (b.set) { d.set = settings(b.set); what = "الإعدادات" }
    if (Array.isArray(b.off)) {
      const ids = D().LOCS.concat(d.locs || []).map((l) => l.id)
      d.off = b.off.map(String).filter((x, i, a) => ids.indexOf(x) >= 0 && a.indexOf(x) === i)
      if (locations(d).length < 20) lib().fail("لازم يفضل ٢٠ مكان شغالين على الأقل")
      what = "الأماكن المتاحة"
    }
    if (b.addLoc) {
      const cat = String(b.addLoc.cat || ""), ar = str(b.addLoc.ar, 40), en = str(b.addLoc.en, 40)
      if (!D().CATS[cat]) lib().fail("القسم مش صح")
      if (!ar) lib().fail("اكتب اسم المكان")
      d.locs = Array.isArray(d.locs) ? d.locs : []
      if (d.locs.length >= 300) lib().fail("وصلت لأقصى عدد أماكن إضافية")
      if (D().LOCS.concat(d.locs).some((l) => l.ar === ar)) lib().fail("المكان ده موجود")
      d.seq = (d.seq || 0) + 1
      d.locs.push({ id: "x-" + d.seq, cat, ar, en: en || ar })
      what = "إضافة مكان: " + ar
    }
    if (b.delLoc) { d.locs = (d.locs || []).filter((l) => l.id !== String(b.delLoc)); d.off = (d.off || []).filter((x) => x !== String(b.delLoc)); what = "حذف مكان إضافي" }
    if (b.addQ) {
      const ar = str(b.addQ[0], 120), en = str(b.addQ[1], 120)
      if (!ar) lib().fail("اكتب السؤال")
      d.qs = Array.isArray(d.qs) ? d.qs : []
      if (d.qs.length >= 300) lib().fail("وصلت لأقصى عدد أسئلة إضافية")
      d.qs.push([ar, en || ar]); what = "إضافة سؤال"
    }
    if (b.delQ != null) { d.qs = (d.qs || []).filter((_, i) => i !== Number(b.delQ)); what = "حذف سؤال إضافي" }
    if (!what) lib().fail("مفيش تعديل")
    writeCfg(tx, "spy", d)
    O().audit(tx, actor, "games", "مين الجاسوس: " + what, GAME_ID, { previous: prev, current: { set: settings(d.set), off: (d.off || []).length, locs: (d.locs || []).length, qs: (d.qs || []).length } })
  })
  return admin(app)
}
function cancelRoom(app, room) {
  if (!ROOM_RE.test(room)) lib().fail("الغرفة مش صح")
  app.runInTransaction((tx) => {
    const lb = readCfg(tx, "spylb_" + room)
    if (!lb.id) return
    lb.status = "cancelled"; lb.ended = Date.now(); lb.v = (lb.v || 0) + 1
    writeCfg(tx, "spylb_" + room, lb)
    secSet(tx, room, { recent: (secGet(tx, room).recent || []) })
  })
}
// كل دقيقة: نقدّم الماتشات اللي وقتها خلص حتى لو محدش فاتح اللعبة
function cleanup(app) {
  const rows = app.findRecordsByFilter("config", "id ~ 'spylb_'", "-updated", 200, 0)
  rows.forEach((r) => { try { lbLive(app, r.id.slice("spylb_".length)) } catch (err) { console.log("spy tick: " + err) } })
}

module.exports = { GAME_ID, ROOM_RE, DEFAULTS, settings, conf, questions, gate, lbFresh, lbLive, lbAction, mine, roomMembers, profile, top, admin, adminSave, cancelRoom, cleanup, tally }
