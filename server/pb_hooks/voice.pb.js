/// <reference path="../pb_data/types.d.ts" />
// الغرفة الصوتية (الملوك القدماء) — الدايرة:
// النص (مجلس العرش) للأدمن والمشرفين بس، والدايرة اللي برّه لأي عضو يقعد عليها على طول
// المشرفين يقدروا ينزّلوا أي عضو من الدايرة أو يكتموه، أو يقفلوا كرسي

// دخول الغرفة: توكن للصوت (بيتكلم بس لو قاعد على كرسي ومش مكتوم)
routerAdd("POST", "/api/kemet/voice/join", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const me = e.auth
  if (!me.getString("name")) lib.forbid("كمّل بياناتك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  if (!vl.secret() || !vl.publicUrl()) return e.json(503, { message: "الصوت لسه بيتجهّز على السيرفر" })
  const b = e.requestInfo().body || {}
  const v = vl.readRoom(e.app, b.room)
  // ⛔ صاحب الروم مانعه من الروم دي
  if (vl.isBanned(v.rec, me.id) && !vl.isStaff(e.app, me.id, v.rec)) return e.json(403, { message: "صاحب الروم مانعك من الدخول ⛔", code: "banned" })
  // 🔒 الغرفة مقفولة برقم سري
  if (!vl.canEnter(e.app, me.id, v.rec)) {
    const pin = String(b.pin || "").trim()
    if (!pin) return e.json(423, { message: "الغرفة مقفولة برقم سري 🔒", code: "locked" })
    const tries = lib.readJSON(v.rec, "tries") || {}
    const t = tries[me.id] && Date.now() - tries[me.id].at < 10 * 60000 ? tries[me.id] : { n: 0, at: Date.now() }
    if (t.n >= 5) return e.json(423, { message: "جربت كتير — استنى 10 دقايق وجرب تاني", code: "locked" })
    if (vl.pinHash(v.rec, pin) !== v.rec.getString("pinHash")) {
      tries[me.id] = { n: t.n + 1, at: t.at }
      v.rec.set("tries", tries)
      e.app.save(v.rec)
      return e.json(423, { message: "الرقم السري غلط ❌", code: "locked" })
    }
    const passed = lib.readJSON(v.rec, "passed") || {}
    passed[me.id] = Date.now()
    delete tries[me.id]
    v.rec.set("passed", passed); v.rec.set("tries", tries)
    e.app.save(v.rec)
  }
  const seat = vl.seatOf(v.seats, me.id)
  // 👥 صاحب الحفلة دخل حفلته الفاضية: متابعينه ومتابعين الحفلة يجيلهم إشعار
  if (v.rec.getString("owner") === me.id && v.rec.getInt("here") === 0) {
    try { require(`${__hooks}/followlib.js`).notify(e.app, [me.id, "v:" + v.rec.id], me.id, me.getString("name"), "fparty", "«" + v.rec.getString("name") + "» — ادخل اسمعه", "/voice/" + v.rec.id, "🎙 " + v.rec.getString("name") + " بدأت") } catch (err) { console.log("follow notify: " + err) }
  }
  e.app.store().set("voice-follow-room:" + me.id, v.rec.id)
  return e.json(200, {
    url: vl.publicUrl(), room: v.rec.id, royal: vl.isRoyal(e.app, me.id, v.rec),
    now: Date.now(), // علشان الأغاني تشتغل عند الكل في نفس الثانية
    // صلاحيات ثابتة (أدمن/مشرف عام/صاحب الحفلة) — مشرفين الغرفة بيتعرفوا من mods لحظيًا
    staff: vl.isStaff(e.app, me.id, v.rec),
    token: vl.token(me.id, me.getString("name"), v.rec.id, !!seat && !v.muted[me.id]),
  })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/voice/follow", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const uid = e.request.url.query().get("uid")
  const me = e.auth.id
  const empty = () => e.json(200, { room: "" })
  if (!uid || uid === me || lib.appBanned(e.app, me)) return empty()
  // 🎧 زرار «تتبّع»: المهم إن العضو جوه صوت الغرفة فعلاً (LiveKit)
  // قبل كده كان لازم كمان «نشط آخر ٥ دقايق»، فلو قفل الشاشة وهو في الغرفة الزرار كان بيختفي
  let presence = null
  try { presence = e.app.findRecordById("presence", uid) } catch (_) { /* مفيش */ }
  let roomId = e.app.store().get("voice-follow-room:" + uid)
  // (لو السيرفر اتعمله restart الذاكرة بتتمسح: ناخد الغرفة من آخر ظهور)
  if ((typeof roomId !== "string" || !roomId) && presence) roomId = presence.getString("room")
  if (typeof roomId !== "string" || !roomId) return empty()
  let room
  try { room = e.app.findRecordById("voice", roomId) } catch (_) { return empty() }
  if (lib.settingsOf(e.app, uid).blocked[me] || lib.settingsOf(e.app, me).blocked[uid]) return empty()
  if (vl.isBanned(room, me) && !vl.isStaff(e.app, me, room)) return empty()
  const live = vl.participants(room.id)
  if (live) { if (!live.includes(uid)) return empty() }
  else {
    // LiveKit مش بيرد: نرجع للطريقة القديمة (آخر ظهور ٥ دقايق)
    const at = presence ? Date.parse(presence.getString("at").replace(" ", "T")) : 0
    if (!at || Date.now() - at > 300000) return empty()
  }
  return e.json(200, { room: room.id, theme: (lib.readJSON(room, "roomLook") || {}).room || "" })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/voice/act", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const me = e.auth
  const b = e.requestInfo().body || {}
  const action = String(b.action || "")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  // 🔒 كل التعديل على الكراسي جوه transaction واحدة: اتنين بيقعدوا على نفس الكرسي في نفس اللحظة
  // مايبقوش الاتنين واخدين المايك (قبل كده آخر واحد كان بيمسح التاني من الكرسي والمايك مفتوح للاتنين)
  let room = "", roomName = "", notifySeat = false
  const name = me.getString("name")
  const after = [] // [uid, canPublish] نبلّغ بيه LiveKit بعد الحفظ
  e.app.runInTransaction((tx) => {
    const v = vl.readRoom(tx, b.room)
    const royal = vl.isRoyal(e.app, me.id, v.rec)
    room = v.rec.id; roomName = v.rec.getString("name")
    const target = String(b.uid || "")

    if ((action === "sit" || action === "hand") && !vl.canEnter(e.app, me.id, v.rec)) lib.forbid("الغرفة مقفولة برقم سري 🔒")
    if ((action === "sit" || action === "hand") && vl.isBanned(v.rec, me.id) && !royal) lib.forbid("صاحب الروم مانعك من الروم دي ⛔")
    if (action === "sit") {
      // اقعد على كرسي: أي عضو يقعد على كرسي فاضي في الدايرة على طول (مجلس العرش للأدمن والمشرفين بس)
      const side = b.side === "center" ? "center" : "ring"
      const i = parseInt(b.seat, 10)
      if (!(i >= 0 && i < v.seats[side].length)) lib.fail("كرسي غلط")
      if (side === "center" && !royal) lib.forbid("مجلس العرش للأدمن والمشرفين بس 👑")
      if (!royal && v.seats.locked.indexOf(i) >= 0) lib.forbid("الكرسي ده مقفول")
      if (v.seats[side][i] && v.seats[side][i].uid !== me.id) lib.fail("الكرسي ده عليه حد")
      // (لازم نعرف كان قاعد ولا لأ قبل ما نشيله من كرسيه القديم — قبل كده كانت دايمًا false)
      const wasSeated = !!vl.clearSeat(v.seats, me.id)
      v.seats[side][i] = { uid: me.id, name, at: Date.now() }
      delete v.hands[me.id]
      after.push([me.id, !v.muted[me.id]])
      // 🔔 المتابعين: «فلان على الكرسي دلوقتي» (مرة كل ساعتين بالكتير)
      if (!wasSeated && !me.getBool("guest")) notifySeat = true // الإشعار بيتبعت بعد الحفظ (برّه الـ transaction)
    } else if (action === "leave") {
      vl.clearSeat(v.seats, me.id)
      after.push([me.id, false])
    } else if (action === "hand") {
      // طلب كرسي (ممكن كرسي معيّن)
      if (b.up) {
        const want = parseInt(b.seat, 10)
        v.hands[me.id] = { name, at: Date.now() }
        if (want >= 0 && want < v.seats.ring.length) v.hands[me.id].seat = want
      } else delete v.hands[me.id]
    } else {
      // ===== حاجات المشرفين =====
      if (!royal) lib.forbid("المشرفين بس")
      const owner = v.rec.getString("owner")
      const iAdmin = lib.isAdmin(e.app, me.id)
      const iBoss = iAdmin || (owner && owner === me.id)
      // المشرف مايقدرش يكتم/ينزّل مشرف تاني، وصاحب الحفلة يقدر على مشرفينه (بس مش الأدمن)
      const protectedTarget = target && (lib.isAdmin(e.app, target) ? !iAdmin : (vl.isRoyal(e.app, target, v.rec) && !iBoss))
      if (action === "mod") {
        // 🛡 تعيين/شيل مشرف للغرفة دي: الأدمن أو صاحب الحفلة بس
        if (!iBoss) lib.forbid("الأدمن أو صاحب الحفلة بس اللي يعيّن مشرفين")
        if (!target || target === owner) lib.fail("حركة غلط")
        let mods = vl.roomMods(v.rec).filter((m) => m.uid !== target)
        if (b.on) {
          if (mods.length >= 10) lib.fail("أقصى حاجة 10 مشرفين")
          let tu
          try { tu = e.app.findRecordById("users", target) } catch (_) { lib.fail("العضو مش موجود") }
          if (tu.getBool("guest")) lib.fail("الزائر مايبقاش مشرف — لازم يسجّل حسابه الأول")
          mods.push({ uid: target, name: tu.getString("name") })
        }
        v.rec.set("mods", mods)
      } else if (action === "kick") {
        // ينزّل حد من الكرسي
        if (protectedTarget) lib.forbid("مش هتقدر تنزّل مشرف")
        vl.clearSeat(v.seats, target)
        after.push([target, false])
      } else if (action === "mute") {
        if (protectedTarget) lib.forbid("مش هتقدر تكتم مشرف")
        const minutes = Number(b.minutes || 0)
        if (b.on && minutes !== 0 && ![5, 15].includes(minutes)) lib.fail("اختار 5 أو 15 دقيقة")
        if (b.on) v.muted[target] = minutes ? Date.now() + minutes * 60000 : true
        else delete v.muted[target]
        after.push([target, !b.on && !!vl.seatOf(v.seats, target)])
      } else if (action === "invite") {
        // يوافق على طلب الكرسي: الكرسي اللي طلبه لو فاضي، وإلا أول كرسي فاضي في الدايرة
        const free = (k) => k >= 0 && k < v.seats.ring.length && !v.seats.ring[k] && v.seats.locked.indexOf(k) < 0
        const ask = v.hands[target] && v.hands[target].seat
        let i = free(parseInt(b.seat, 10)) ? parseInt(b.seat, 10) : free(ask) ? ask : -1
        if (i < 0) i = v.seats.ring.findIndex((s, k) => free(k))
        if (i < 0) lib.fail("مفيش كرسي فاضي")
        let tname = ""
        try { tname = e.app.findRecordById("users", target).getString("name") } catch (_) { lib.fail("العضو مش موجود") }
        vl.clearSeat(v.seats, target)
        v.seats.ring[i] = { uid: target, name: tname, at: Date.now() }
        delete v.hands[target]
        after.push([target, !v.muted[target]])
      } else if (action === "lock") {
        const i = parseInt(b.seat, 10)
        if (!(i >= 0 && i < v.seats.ring.length)) lib.fail("كرسي غلط")
        v.seats.locked = v.seats.locked.filter((x) => x !== i)
        if (b.on) {
          v.seats.locked.push(i)
          const s = v.seats.ring[i]
          if (s) { v.seats.ring[i] = null; after.push([s.uid, false]) }
        }
      } else if (action === "seatcount") {
        // 🪑 عدد كراسي الأعضاء (من ٥ لـ ٢٠): لو قلّلت، اللي قاعدين على الكراسي اللي اتشالت بينزلوا
        if (!v.rec.getString("owner")) lib.forbid("عدد كراسي الغرفة الرسمية ثابت")
        const n = parseInt(b.n, 10)
        if (!(n >= 5 && n <= 20)) lib.fail("عدد الكراسي من 5 لـ 20")
        while (v.seats.ring.length < n) v.seats.ring.push(null)
        while (v.seats.ring.length > n) { const s = v.seats.ring.pop(); if (s) after.push([s.uid, false]) }
        v.seats.locked = v.seats.locked.filter((x) => x < n)
      } else if (["savepreset", "applypreset", "deletepreset"].includes(action)) {
        if (!owner || !iBoss) lib.forbid("صاحب الغرفة بس يقدر يدير الأشكال المحفوظة")
        const look = lib.readJSON(v.rec, "roomLook") || {}
        const presets = Array.isArray(look.presets) ? look.presets : []
        const key = String(b.key || "")
        if (action === "savepreset") {
          const name = String(b.name || "").trim()
          if (!name || name.length > 24 || !lib.clean(e.app, name)) lib.fail("اكتب اسم مناسب من 1 لـ24 حرف")
          if (presets.length >= 4) lib.fail("أقصى عدد 4 أشكال محفوظة")
          presets.push({ key: $security.randomString(12), name, room: look.room || "", seat: look.seat || "classic", count: v.seats.ring.length })
        } else {
          const index = presets.findIndex((p) => p.key === key)
          if (index < 0) lib.fail("الشكل المحفوظ مش موجود")
          if (action === "deletepreset") presets.splice(index, 1)
          else {
            const preset = presets[index]
            if (v.seats.ring.slice(preset.count).some(Boolean)) lib.fail("في أعضاء على الكراسي اللي هتتشال")
            while (v.seats.ring.length < preset.count) v.seats.ring.push(null)
            v.seats.ring.length = preset.count
            v.seats.locked = v.seats.locked.filter((i) => i < preset.count)
            look.room = preset.room
            look.seat = preset.seat
          }
        }
        look.presets = presets
        v.rec.set("roomLook", look)
      } else if (action === "look") {
        const look = lib.readJSON(v.rec, "roomLook") || {}
        const key = String(b.key || "")
        const value = String(b.value || "")
        const themes = ["", "black", "blue", "green", "pink", "purple", "sand", "white"]
        const choices = { seat: ["classic", "mic", "celebrate", "bear", "velvet", "pets", "lanterns", "crystals", "celestial"], room: [...themes, "neon-palace"], gift: themes, effects: ["on", "off"], esnd: ["on", "off"] }
        if (!Object.prototype.hasOwnProperty.call(choices, key) || !choices[key].includes(value)) lib.fail("اختيار غير متاح")
        look[key] = value
        v.rec.set("roomLook", look)
      } else if (action === "topic") {
        const t = String(b.text || "").trim().slice(0, 120)
        if (t && !lib.clean(e.app, t)) lib.fail("الموضوع فيه كلمة ممنوعة")
        v.rec.set("topic", t)
      } else if (action === "clearhand") {
        delete v.hands[target]
      } else if (action === "welcome" || action === "pin") {
        // 📣 رسالة الترحيب / 📌 الرسالة المثبّتة
        const t = String(b.text || "").trim().slice(0, 200)
        if (t && !lib.clean(e.app, t)) lib.fail("فيها كلمة ممنوعة")
        v.rec.set(action === "welcome" ? "welcome" : "pinned", t)
      } else if (action === "ban") {
        // ⛔ منع حد من الروم دي بس (الأدمن أو صاحب الروم)
        if (!iBoss) lib.forbid("صاحب الروم بس اللي يمنع حد")
        if (!target || target === owner || target === me.id) lib.fail("حركة غلط")
        if (lib.isAdmin(e.app, target)) lib.forbid("مش هتقدر تمنع الأدمن")
        let list = (lib.readJSON(v.rec, "banned") || []).filter((x) => x.uid !== target)
        if (b.on) {
          if (list.length >= 200) lib.fail("القايمة مليانة (200)")
          let tname = ""
          try { tname = e.app.findRecordById("users", target).getString("name") } catch (_) { lib.fail("العضو مش موجود") }
          list.push({ uid: target, name: tname, at: Date.now() })
          // ينزل من الكرسي، ويتشال من المشرفين، ويطلع من الصوت
          vl.clearSeat(v.seats, target)
          delete v.hands[target]
          v.rec.set("mods", vl.roomMods(v.rec).filter((m) => m.uid !== target))
          after.push([target, false])
          try { vl.call("RemoveParticipant", { room, identity: target }) } catch (_) {}
        }
        v.rec.set("banned", list)
      } else if (action === "chatlock") {
        // 🔒 قفل الشات: الأعضاء مايكتبوش، والمشرفين بس
        v.rec.set("chatLock", !!b.on)
      } else if (action === "move") {
        // 🔀 نقل حد من كرسي لكرسي فاضي
        if (protectedTarget) lib.forbid("مش هتقدر تنقل مشرف")
        const from = vl.seatOf(v.seats, target)
        if (!from) lib.fail("العضو مش قاعد على كرسي")
        const i = parseInt(b.seat, 10)
        if (!(i >= 0 && i < v.seats.ring.length)) lib.fail("كرسي غلط")
        if (v.seats.ring[i]) lib.fail("الكرسي ده عليه حد")
        if (v.seats.locked.indexOf(i) >= 0) lib.fail("الكرسي ده مقفول")
        const s = v.seats[from.side][from.i]
        v.seats[from.side][from.i] = null
        v.seats.ring[i] = s
      } else lib.fail("حركة غلط")
    }
    if (["mod", "kick", "mute", "invite", "lock", "seatcount", "look", "savepreset", "applypreset", "deletepreset", "topic", "welcome", "pin", "ban", "chatlock", "move", "clearhand"].includes(action)) vl.logOp(v.rec, me, action)
    vl.save(tx, v)
  })
  for (const [uid, on] of after) vl.setPublish(room, uid, on)
  if (notifySeat) {
    try { require(`${__hooks}/followlib.js`).notify(e.app, [me.id], me.id, name, "fseat", "قعد على كرسي في «" + roomName + "» — ادخل اسمعه", "/voice/" + room, "🎤 " + name + " على الكرسي دلوقتي") } catch (err) { console.log("seat notify: " + err) }
  }
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// كل دقيقة: اللي قافل التطبيق ينزل من الكرسي، والإيد المرفوعة القديمة تتشال
cronAdd("kemetVoiceSweep", "* * * * *", () => {
  const vl = require(`${__hooks}/voicelib.js`)
  if (!vl.secret()) return
  for (const rec of $app.findAllRecords("voice")) {
    const v = vl.readRoom($app, rec.id)
    const expired = Object.keys(v.muted).filter((uid) => typeof v.muted[uid] === "number" && v.muted[uid] <= Date.now())
    if (expired.length) {
      for (const uid of expired) delete v.muted[uid]
      vl.save($app, v)
      for (const uid of expired) if (vl.seatOf(v.seats, uid)) vl.setPublish(rec.id, uid, true)
    }
    const here = vl.participants(rec.id)
    if (here === null) continue
    let changed = false
    for (const side of ["center", "ring"]) {
      v.seats[side] = v.seats[side].map((s) => {
        if (!s) return s
        if (here.indexOf(s.uid) >= 0) {
          if (s.away) { delete s.away; changed = true }
          return s
        }
        if (Date.now() - (s.at || 0) <= 60000) return s
        // مش موجود: أول مرة بنعلّم عليه بس (ممكن يكون الموبايل نام ثواني وبيرجع يتصل)،
        // ولو لسه مش موجود بعد دقيقة كمان ينزل من الكرسي
        if (!s.away) { s.away = Date.now(); changed = true; return s }
        if (Date.now() - s.away >= 55000) { changed = true; return null }
        return s
      })
    }
    for (const uid in v.hands) if (here.indexOf(uid) < 0) { delete v.hands[uid]; changed = true }
    if (v.rec.getInt("here") !== here.length) { v.rec.set("here", here.length); changed = true }
    // الحفلة: آخر مرة كان فيها حد (علشان تتقفل لوحدها لو فضيت أيام)
    if (here.length && v.rec.getString("owner") && Date.now() - v.rec.getInt("lastAt") > 600000) { v.rec.set("lastAt", Date.now()); changed = true }
    if (changed) vl.save($app, v)
    // 🏅 التارجت: دقيقة مايك لكل حد على كرسي وموجود فعلاً (ومش مكتوم من المشرفين)
    try {
      const onMic = []
      for (const side of ["center", "ring"]) for (const s of v.seats[side]) if (s && !s.away && here.indexOf(s.uid) >= 0 && !v.muted[s.uid] && onMic.indexOf(s.uid) < 0) onMic.push(s.uid)
      require(`${__hooks}/tgtlib.js`).tickMic($app, onMic)
    } catch (err) { console.log("target tick: " + err) }
    // دقايق الغرفة الصوتية (مكافأة يومية)
    const g = require(`${__hooks}/gamelib.js`)
    const today = g.dayNum()
    for (const uid of here) {
      $app.store().set("voice-follow-room:" + uid, rec.id)
      // نقاط الوكالات على نشاط LiveKit، بحد أقصى دقيقة واحدة في كل دورة لكل عضو.
      try { require(`${__hooks}/agencylib.js`).credit($app, uid) } catch (err) { console.log("agency activity: " + err) }
      // ⭐ دقيقة في الغرفة الصوتية = نقطة
      try { require(`${__hooks}/levellib.js`).grant($app, uid, "voice") } catch (_) {}
      try {
        $app.runInTransaction((tx) => {
          const w = g.wallet(tx, uid)
          const m = (w.getInt("vday") === today ? w.getInt("vmin") : 0) + 1
          w.set("vday", today); w.set("vmin", m)
          tx.save(w)
          if (m === g.VOICE_MIN) g.addCoins(tx, uid, g.sc(tx, g.VOICE_COINS), "voice", "قعدت " + g.VOICE_MIN + " دقيقة في الغرفة الصوتية")
        })
      } catch (_) {}
    }
  }
})

// ===== الهدايا =====
// الأسعار هنا (السيرفر) هي اللي بتتحسب، مش اللي في التطبيق
routerAdd("POST", "/api/kemet/voice/gift", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  if (require(`${__hooks}/ownerlib.js`).isOn(e.app, "giftsOff")) lib.fail("الهدايا متوقفة مؤقتاً — جرّب كمان شوية")
  // هدايا «عادي» (أسعار معتمدة من صاحب المشروع)
  // هدية جديدة: سعرها في PRICES واسمها في NAMES (ولو هدية حظ 3D: سعرها كمان في LUCKY_ONLY، بتتبعت محظوظة على طول في الغرفة الصوتية)
  const PRICES = { g_rose: 10, g_coffee: 20, g_icecream: 30, g_heart: 50, g_teddy: 100, g_crown: 500, g_car: 2000, g_yacht: 10000 }
  // سلّم الهدايا (موافقة صاحب المشروع): ٥ / ٢٠ / ١٠٠ / ٥٠٠ / ١٠٠٠ جنيه
  Object.assign(PRICES, { g_ring: 250, g_bouquet: 1000, g_rocket: 5000, g_jet: 25000, g_palace: 50000 })
  const NAMES = { g_rose: "وردة", g_coffee: "قهوة", g_icecream: "آيس كريم", g_heart: "قلب", g_teddy: "دبدوب", g_crown: "تاج", g_car: "عربية سبور", g_yacht: "يخت" }
  Object.assign(NAMES, { g_ring: "خاتم ألماظ", g_bouquet: "بوكيه ورد", g_rocket: "صاروخ", g_jet: "طيارة خاصة", g_palace: "قصر الأحلام" })
  // 🏳️ البلد: علم 5,000 ومعلم 20,000 (أسعار معتمدة)
  Object.assign(PRICES, { fl_eg: 5000, fl_sa: 5000, fl_ae: 5000, fl_kw: 5000, fl_ma: 5000, lm_eg: 20000, lm_sa: 20000, lm_kw: 20000, lm_ma: 20000 })
  Object.assign(NAMES, { fl_eg: "علم مصر", fl_sa: "علم السعودية", fl_ae: "علم الإمارات", fl_kw: "علم الكويت", fl_ma: "علم المغرب", lm_eg: "الأهرامات", lm_sa: "برج المملكة", lm_kw: "أبراج الكويت", lm_ma: "الباب المغربي" })
  const LUCKY_ONLY = { lk_balloon: 20, lk_melon: 20, lk_donut: 50, lk_juice: 50, lk_cat: 100, lk_clover: 100, lk_box: 150, lk_money: 200 }
  Object.assign(NAMES, { lk_balloon: "البالونة المحظوظة", lk_melon: "البطيخة المحظوظة", lk_donut: "الدونات المحظوظة", lk_juice: "العصير المحظوظ", lk_cat: "القطة المحظوظة", lk_clover: "البرسيمة المحظوظة", lk_box: "الصندوق المحظوظ", lk_money: "شنطة الفلوس" })
  Object.assign(PRICES, LUCKY_ONLY)
  const me = e.auth
  const b = e.requestInfo().body || {}
  const gift = String(b.gift || "")
  let one = PRICES[gift]
  // 👁️ هدية أساسية مخفية من لوحة إدارة الهدايا: مابتتبعتش
  if (one) { try { const gc = lib.readJSON(e.app.findRecordById("config", "giftcats"), "data") || {}; if (Array.isArray(gc._off) && gc._off.indexOf(gift) >= 0) one = 0 } catch (_) {} }
  // 🦁 هدية فيديو شفافة من لوحة الإدارة: سعرها واسمها من جدول vgifts (ولازم تكون منشورة)
  if (!one && /^v_[a-z0-9]{4,22}$/.test(gift)) {
    try { const vg = e.app.findFirstRecordByFilter("vgifts", "gid = {:g} && status = 'published'", { g: gift }); one = vg.getInt("price"); NAMES[gift] = vg.getString("name")
      // 🗓️ مواعيد الظهور: برا المعاد الهدية مابتتبعتش
      const vc = lib.readJSON(vg, "cfg") || {}, now = Date.now()
      if ((vc.from && now < vc.from) || (vc.to && now > vc.to)) one = 0
    } catch (_) {}
  }
  if (!one || one < 1) lib.fail("هدية غلط")
  // 🎁 كومبو: نفس الهدية كذا مرة في طلب واحد
  // العدد: ×١ ×١٠ ×٩٩ أو أي عدد يكتبه العضو من ١ لـ ٩٩٩
  const n0 = parseInt(b.n, 10)
  const count = n0 >= 1 && n0 <= 999 ? n0 : 1
  // 🎭 هدية سرية: اسم اللي بعتها مايظهرش لأي حد (متخزّن في خانة مخفية)
  const anon = !!b.anon
  const fromName = anon ? "🎭 داعم سري" : me.getString("name")
  const price = one * count
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const to = String(b.to || "")
  if (!to) lib.fail("اختار حد تبعتله")
  // 🎁 لنفسك: مسموح في الغرفة الصوتية بس (من غير الـ ٢٠٪ اللي بترجع، ومن غير نقط تحدي)
  const self = to === me.id
  let toName = ""
  try { toName = e.app.findRecordById("users", to).getString("name") } catch (_) { lib.fail("العضو مش موجود") }
  // 💎 هدايا VIP (سوبدت/حتحور/الجايزة/نفرتيتي): أي عضو يبعتها لأي حد، واللي استلم بياخد ٢٠٪ زي باقي الهدايا
  let room, kind = "voice"
  try { room = e.app.findRecordById("voice", String(b.room || "")).id } catch (_) {
    // 🔴 هدية في لايف: لصاحب اللايف بس، واللايف لازم يكون شغال
    let lv = null
    try { lv = e.app.findRecordById("lives", String(b.room || "")) } catch (_) {}
    if (lv) {
      if (lv.getString("status") !== "live") lib.fail("اللايف خلص")
      if (to !== lv.getString("host")) lib.fail("الهدايا في اللايف لصاحبه بس")
      room = lv.id; kind = "live"
    } else {
      // 🎁 هدية في غرفة كتابة (أي غرفة ظاهرة، ومش مكتوم أو مطرود فيها)
      let tr = null
      try { tr = e.app.findRecordById("rooms", String(b.room || "")) } catch (_) { lib.fail("الغرفة مش موجودة") }
      if (tr.getBool("hidden")) lib.fail("الغرفة مقفولة")
      if (lib.restricted(e.app, tr.id, me.id)) lib.forbid("انت مكتوم أو مطرود من الغرفة دي")
      room = tr.id; kind = "room"
    }
  }
  if (self && kind !== "voice") lib.fail("اختار حد تبعتله")
  const admin = lib.isAdmin(e.app, me.id)
  // 🔁 نفس الطلب اتبعت تاني (نت بطيء/دوسة مزدوجة): بنرجّع نفس النتيجة من غير خصم تاني
  const nonce = /^[A-Za-z0-9-]{8,64}$/.test(String(b.nonce || "")) ? String(b.nonce) : ""
  const dupOf = () => { try { return e.app.findFirstRecordByFilter("gifts", "by = {:u} && nonce = {:n}", { u: me.id, n: nonce }) } catch (_) { return null } }
  if (nonce) { const d = dupOf(); if (d) return e.json(200, { ok: true, id: d.id, dup: true, wish: null, lucky: null }) }
  let id = ""
  // 🍀 الهدية المحظوظة (في الغرفة الصوتية بس): بترجعلك مضاعف عشوائي من تمنها كوينز حظ
  const LK = require(`${__hooks}/lucklib.js`)
  let luckyOn = (!!b.lucky || !!LUCKY_ONLY[gift]) && kind === "voice" && !admin
  // خلّص حد الحظ النهارده: الهدية بتتبعت عادي (من غير حظ) بدل ما تترفض، علشان مفيش هدايا غيرها
  if (luckyOn && LK.lgiftToday(e.app, me.id) >= LK.LGIFT_DAY) luckyOn = false
  let lx = 0, lwin = 0, lk = 0, spentCoins = 0, spentPaid = 0
  try {
    e.app.runInTransaction((tx) => {
      // الأدمن رصيده مفتوح
      if (!admin) {
        // 💎 الجزء المدفوع (من الشحن) اللي اتصرف في الهدية دي — لحساب أرباح المضيف
        const paidBefore = g.wallet(tx, me.id).getInt("paid")
        // كوينز الحظ بتتصرف الأول، واللي استلم بياخد ٢٠٪ من الجزء المدفوع بكوينز عادية بس
        const paid = LK.spend(tx, me.id, price, "gift-sent", "هدية " + NAMES[gift] + (count > 1 ? " ×" + count : "") + " لـ " + toName)
        lk = paid.lucky
        spentCoins = paid.coins
        spentPaid = Math.max(0, paidBefore - g.wallet(tx, me.id).getInt("paid"))
        const back = Math.floor(paid.coins * 0.2)
        if (back > 0 && !self) g.addCoins(tx, to, back, "gift-got", "هدية " + NAMES[gift] + (count > 1 ? " ×" + count : "") + " من " + fromName)
      }
      if (luckyOn) {
        lx = LK.lgiftRoll()
        lwin = Math.floor(price * lx)
        if (lwin > 0) LK.winGame(tx, me.id, lwin, "مكسب هدية الحظ")
        require(`${__hooks}/minilib.js`).log(tx, me.id, me.getString("name"), room, "lgift", 0, lwin, { gift, n: count, x: lx })
        // ⚡ الجاكبوت: نسبة من تمن هدية الحظ + مساهمة العضو في الجولة
        require(`${__hooks}/jackpotlib.js`).accrue(tx, me.id, anon ? require(`${__hooks}/jackpotlib.js`).ANON : me.getString("name"), price)
      }
      const r = new Record(tx.findCollectionByNameOrId("gifts"))
      r.set("room", room); r.set("gift", gift); r.set("price", price); r.set("n", count); r.set("kind", kind); r.set("lk", lk)
      r.set("from", anon ? "" : me.id); r.set("fromName", fromName); r.set("by", me.id); r.set("to", to); r.set("toName", toName)
      if (nonce) r.set("nonce", nonce)
      tx.save(r)
      id = r.id
      // 💎 أرباح المضيف والوكيل (لو نظام الأرباح شغال) — من الكوينز المدفوعة بس
      require(`${__hooks}/earnlib.js`).accrue(tx, { from: me.id, to, gift, giftId: r.id, room, coins: spentCoins, paid: spentPaid, lucky: luckyOn || !!LUCKY_ONLY[gift], self, admin })
    })
  } catch (err) {
    // طلبين بنفس الـ nonce في نفس اللحظة: التاني بيقع على الـ index الفريد والخصم بيترجع كله (transaction)
    const d = nonce && dupOf()
    if (d) return e.json(200, { ok: true, id: d.id, dup: true, wish: null, lucky: null })
    throw err
  }
  // 📣 مكسب كبير من الهدية المحظوظة: يتعلن في شريط مكاسب الحظ للكل
  if (luckyOn && lwin > 0) {
    const J = require(`${__hooks}/jackpotlib.js`)
    if (lx >= J.FEED_LG_X) J.feed(e.app, { kind: "lg", uid: anon ? "" : me.id, name: anon ? "مجهول 🎭" : me.getString("name"), room, gift, x: lx, amount: lwin })
  }
  // ⚔️ لو فيه تحدي شغال (في الغرفة الصوتية أو بين لايفين) واللي استلم الهدية واحد من الاتنين: النقط بقيمة الهدية
  try {
    const K = require(`${__hooks}/pklib.js`)
    const sid = anon ? "anon" : me.id
    if (!self && !K.addPoints(e.app, room, to, sid, fromName, price)) K.addLivePoints(e.app, room, to, sid, fromName, price)
  } catch (_) {}
  // ⭐ نقط المستوى: اللي بعت (كل ١٠ كوينز = ١) واللي استلم (كل ٢٠ = ١)، والأرقام من لوحة الأدمن — الأدمن رصيده مفتوح فمش بيتحسبله
  try {
    const L = require(`${__hooks}/levellib.js`)
    if (!admin) L.grant(e.app, me.id, "sent", price)
    if (!self) L.grant(e.app, to, "got", price)
  } catch (_) {}
  // 🎯 أمنية الغرفة
  let wish = null
  try { wish = require(`${__hooks}/wishlib.js`).add(e.app, room, kind, price) } catch (err) { console.log("wish: " + err) }
  return e.json(200, { ok: true, id, wish, lucky: luckyOn ? { x: lx, win: lwin } : null })
}, $apis.requireAuth("users"))

// 🎯 أمنية الغرفة + الهدايا اللي جات لكل واحد فيها النهارده
routerAdd("GET", "/api/kemet/wish", (e) => {
  const W = require(`${__hooks}/wishlib.js`)
  const room = String(e.request.url.query().get("room") || "").slice(0, 40)
  if (!room) throw new BadRequestError("room")
  const s = W.state(e.app, room)
  return e.json(200, { n: s.n, level: s.level, goal: s.goal, reward: s.reward, max: s.max, doneAt: s.doneAt || 0, doneN: s.doneN || 0, doneCoins: s.doneCoins || 0, received: W.received(e.app, room) })
}, $apis.requireAuth("users"))

// 🖼 خلفية الغرفة: المشرفين (والأدمن وصاحب الحفلة) يحطوا صورة أو يشيلوها
routerAdd("POST", "/api/kemet/voice/bg", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const me = e.auth
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const v = vl.readRoom(e.app, b.room)
  if (!vl.isRoyal(e.app, me.id, v.rec)) lib.forbid("المشرفين بس اللي يغيّروا الخلفية")
  if (String(b.remove || "") === "1") {
    v.rec.set("bg", null)
    v.rec.set("bgBy", "")
  } else {
    let files = []
    try { files = e.findUploadedFiles("bg") || [] } catch (_) { files = [] }
    if (!files.length) lib.fail("اختار صورة")
    v.rec.set("bg", files[0])
    v.rec.set("bgBy", (me.getString("name") + " · " + me.id).slice(0, 100))
  }
  vl.logOp(v.rec, me, "background")
  e.app.save(v.rec)
  return e.json(200, { ok: true, bg: v.rec.getString("bg") })
}, $apis.requireAuth("users"))

// 🔒 قفل الغرفة برقم سري (المشرفين والأدمن وصاحب الحفلة): { room, pin } تقفل، { room, off: true } تفتح
routerAdd("POST", "/api/kemet/voice/lock", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const me = e.auth
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const v = vl.readRoom(e.app, b.room)
  if (!vl.isRoyal(e.app, me.id, v.rec)) lib.forbid("المشرفين بس اللي يقفلوا الغرفة")
  if (b.off) {
    v.rec.set("locked", false); v.rec.set("pinHash", ""); v.rec.set("passed", {}); v.rec.set("tries", {})
  } else {
    const pin = String(b.pin || "").trim()
    if (!/^[0-9]{4,6}$/.test(pin)) lib.fail("الرقم السري من 4 لـ 6 أرقام")
    // اللي قاعدين على الكراسي دلوقتي يفضلوا جوه
    const passed = {}
    for (const side of ["center", "ring"]) for (const s of v.seats[side]) if (s) passed[s.uid] = Date.now()
    v.rec.set("locked", true); v.rec.set("pinHash", vl.pinHash(v.rec, pin)); v.rec.set("passed", passed); v.rec.set("tries", {})
  }
  vl.logOp(v.rec, me, "password")
  e.app.save(v.rec)
  return e.json(200, { ok: true, locked: v.rec.getBool("locked") })
}, $apis.requireAuth("users"))

// 🖼 صورة غلاف الحفلة (صاحبها والمشرفين والأدمن): { room, cover: ملف } أو { room, remove: 1 }
routerAdd("POST", "/api/kemet/voice/cover", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const me = e.auth
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const v = vl.readRoom(e.app, b.room)
  // الغرفة الرسمية: الأدمن بس اللي يغيّر غلافها
  if (!v.rec.getString("owner") && !lib.isAdmin(e.app, me.id)) lib.forbid("الأدمن بس اللي يغيّر غلاف الغرفة الرسمية")
  if (!vl.isRoyal(e.app, me.id, v.rec)) lib.forbid("صاحب الحفلة والمشرفين بس اللي يغيّروا الغلاف")
  if (String(b.remove || "") === "1") {
    v.rec.set("cover", null)
    v.rec.set("coverBy", "")
  } else {
    let files = []
    try { files = e.findUploadedFiles("cover") || [] } catch (_) { files = [] }
    if (!files.length) lib.fail("اختار صورة")
    v.rec.set("cover", files[0])
    v.rec.set("coverBy", (me.getString("name") + " · " + me.id).slice(0, 100))
  }
  vl.logOp(v.rec, me, "cover")
  e.app.save(v.rec)
  return e.json(200, { ok: true, cover: v.rec.getString("cover") })
}, $apis.requireAuth("users"))

// 👑 أكبر داعم في الغرفة النهارده (بتوقيت مصر)
// 🎁 لوحة الهدايا: أكبر ٣ داعمين في المكان ده النهارده + أكتر الهدايا اللي اتبعتت آخر ٧ أيام (في كل الأماكن)
routerAdd("GET", "/api/kemet/gifts/board", (e) => {
  const room = String(e.request.url.query().get("room") || "")
  const t = new Date(Date.now() + 7200000)
  const start = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - 7200000).toISOString().replace("T", " ")
  const admins = require(`${__hooks}/lib.js`).roles(e.app).admins
  const rows = arrayOf(new DynamicModel({ uid: "", name: "", n: 0 }))
  if (room) e.app.db().newQuery("SELECT [[from]] AS uid, MAX(fromName) AS name, SUM(price) AS n FROM gifts WHERE room = {:r} AND created >= {:a} AND [[from]] != '' GROUP BY [[from]] ORDER BY n DESC LIMIT 8").bind({ r: room, a: start }).all(rows)
  const top = rows.filter((x) => admins.indexOf(x.uid) < 0).slice(0, 3).map((x) => ({ uid: x.uid, name: x.name, n: x.n }))
  const week = new Date(Date.now() - 7 * 86400000).toISOString().replace("T", " ")
  const hot = arrayOf(new DynamicModel({ gift: "", c: 0 }))
  e.app.db().newQuery("SELECT gift, SUM(CASE WHEN n > 0 THEN n ELSE 1 END) AS c FROM gifts WHERE created >= {:w} AND gift != '' GROUP BY gift ORDER BY c DESC LIMIT 8").bind({ w: week }).all(hot)
  return e.json(200, { top, hot: hot.map((x) => x.gift) })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/voice/topsup", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const room = String(e.request.url.query().get("room") || "")
  const t = new Date(Date.now() + 7200000)
  const start = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - 7200000).toISOString().replace("T", " ")
  const rows = arrayOf(new DynamicModel({ uid: "", name: "", n: 0 }))
  e.app.db().newQuery("SELECT [[from]] AS uid, MAX(fromName) AS name, SUM(price) AS n FROM gifts WHERE room = {:r} AND created >= {:a} AND [[from]] != '' GROUP BY [[from]] ORDER BY n DESC LIMIT 1").bind({ r: room, a: start }).all(rows)
  const admins = require(`${__hooks}/lib.js`).roles(e.app).admins
  const top = rows.find((x) => admins.indexOf(x.uid) < 0)
  return e.json(200, top ? { uid: top.uid, name: top.name, n: top.n } : {})
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/voice/operations", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const v = vl.readRoom(e.app, e.request.url.query().get("room"))
  if (!vl.isRoyal(e.app, e.auth.id, v.rec)) lib.forbid("المشرفين بس")
  return e.json(200, { items: lib.readJSON(v.rec, "opsLog") || [] })
}, $apis.requireAuth("users"))

// 💬 شات الغرفة الصوتية: بيعدي على السيرفر (🛡 Kemet Guard + الحظر + قفل الشات) وبعدين السيرفر يبعته للكل من LiveKit.
// التطبيق بيقبل رسايل الشات اللي جاية من السيرفر بس، فمحدش يقدر يبعت كلام ممنوع من غير ما يعدي هنا.
routerAdd("POST", "/api/kemet/voice/say", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const vl = require(`${__hooks}/voicelib.js`)
  const me = e.auth
  if (!me.getString("name")) lib.forbid("كمّل بياناتك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const v = vl.readRoom(e.app, b.room)
  const room = v.rec.id
  if (vl.isBanned(v.rec, me.id) && !vl.isStaff(e.app, me.id, v.rec)) lib.forbid("صاحب الروم مانعك ⛔")
  // لازم يكون جوه الغرفة دي (من آخر join، ولو السيرفر اتعمله restart نسأل LiveKit مرة)
  const st = e.app.store()
  if (st.get("voice-follow-room:" + me.id) !== room) {
    const ps = vl.participants(room)
    if (!ps || ps.indexOf(me.id) < 0) lib.forbid("ادخل الغرفة الأول")
    st.set("voice-follow-room:" + me.id, room)
  }
  const royal = vl.isRoyal(e.app, me.id, v.rec)
  if (v.rec.getBool("chatLock") && !royal) lib.forbid("🔒 الشات مقفول دلوقتي — المشرفين بس اللي بيكتبوا")
  const s = Number(b.s)
  const sticker = Number.isInteger(s) && s >= 100 && s < 100000 ? s : null
  let text = sticker ? "✨" : String(b.text || "").trim().slice(0, 200)
  if (!text) lib.fail("الرسالة فاضية")
  if (!sticker) text = lib.guard(e.app, me.id, "room", text, me.getString("name"))
  if (sticker) {
    // 🗿 الستيكر لازم يكون منشور، والإيموشن الصوتي: صاحب الغرفة ممكن يقفله + مهلة بين كل واحد والتاني
    const el = require(`${__hooks}/emojilib.js`)
    const ok = el.allowed(e.app, sticker)
    if (!ok.ok) lib.fail("الإيموشن ده مش متاح")
    if (el.noisy(ok.rec)) {
      if ((lib.readJSON(v.rec, "roomLook") || {}).esnd === "off") lib.fail("🔇 الإيموشنات الصوتية مقفولة في الغرفة دي")
      const sk = "esnd:" + me.id, cd = el.cfg(e.app).soundCd * 1000, last = Number(st.get(sk) || 0)
      if (cd > 0 && Date.now() - last < cd) lib.fail(`⏳ استنى ${Math.ceil((cd - (Date.now() - last)) / 1000)} ثانية قبل إيموشن صوتي تاني`)
      st.set(sk, Date.now())
    }
    el.count(e.app, sticker)
  }
  // حد بسيط حتى للمشرفين: ١٠ رسايل كل ٥ ثواني
  const rk = "vsay:" + me.id, now = Date.now()
  const t = String(st.get(rk) || "").split(",").map(Number).filter((x) => x > now - 5000)
  if (t.length >= 10) throw new TooManyRequestsError("براحة شوية")
  t.push(now); st.set(rk, t.join(","))
  const msg = { t: "chat", srv: 1, uid: me.id, name: me.getString("name").slice(0, 30), text, ...(sticker ? { s: sticker } : {}) }
  const res = vl.call("SendData", { room, data: vl.b64(JSON.stringify(msg)), kind: 0 })
  if (!res) return e.json(503, { message: "الشات مش واصل دلوقتي، جرب تاني" })
  return e.json(200, { text, s: sticker })
}, $apis.requireAuth("users"))

