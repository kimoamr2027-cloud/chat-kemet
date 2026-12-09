/// <reference path="../pb_data/types.d.ts" />
routerAdd("GET", "/api/kemet/agencies", (e) => {
  const A = require(`${__hooks}/agencylib.js`)
  const lib = require(`${__hooks}/lib.js`)
  const query = e.request.url.query()
  const id = query.get("id")
  const uid = e.auth.id
  const mine = A.membership(e.app, uid)
  if (id) {
    const agency = e.app.findRecordById("agencies", id)
    if (agency.getString("status") !== "active") lib.fail("الوكالة لسه مش متاحة")
    const role = mine?.getString("agency") === id ? mine.getString("role") : ""
    const manage = role === "owner" || role === "deputy"
    const memberView = (r) => {
      const user = e.app.findRecordById("users", r.getString("member"))
      return { uid: user.id, name: user.getString("name"), num: user.getInt("num"), role: r.getString("role"), id: r.id }
    }
    return e.json(200, {
      agency: A.summary(e.app, agency), role,
      members: manage ? e.app.findRecordsByFilter("agency_members", "agency = {:id}", "", 100, 0, { id }).map(memberView) : [],
      invites: manage ? e.app.findRecordsByFilter("agency_invites", "agency = {:id} && expires > {:now}", "-expires", 100, 0, { id, now: Date.now() }).map(memberView) : [],
    })
  }
  const member = query.get("member")
  if (member) {
    const membership = member === uid ? mine : A.membership(e.app, member)
    const agency = membership ? e.app.findRecordById("agencies", membership.getString("agency")) : null
    return e.json(200, { agency: agency ? A.summary(e.app, agency) : null })
  }
  const top = e.app.findRecordsByFilter("agencies", "status = 'active' && scoreMonth = {:month} && points > 0", "-points,id", 10, 0, { month: A.month() })
  const requests = lib.isAdmin(e.app, uid) ? e.app.findRecordsByFilter("agencies", "status = 'pending'", "id", 100, 0) : []
  const invitations = e.app.findRecordsByFilter("agency_invites", "member = {:uid} && expires > {:now}", "-expires", 100, 0, { uid, now: Date.now() })
  const application = A.find(e.app, "agencies", "owner = {:uid} && status = 'pending'", { uid })
  return e.json(200, {
    top: top.map((r, i) => A.summary(e.app, r, i + 1)),
    mine: mine ? A.summary(e.app, e.app.findRecordById("agencies", mine.getString("agency"))) : null,
    application: application ? A.summary(e.app, application, 0) : null,
    requests: requests.map((r) => A.summary(e.app, r, 0)),
    invitations: invitations.map((r) => ({ id: r.id, agency: A.summary(e.app, e.app.findRecordById("agencies", r.getString("agency")), 0) })),
  })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/agencies", (e) => {
  const A = require(`${__hooks}/agencylib.js`)
  const lib = require(`${__hooks}/lib.js`)
  const uid = e.auth.id
  if (e.auth.getBool("guest") || lib.appBanned(e.app, uid)) lib.forbid("لازم تكون عضو مسجّل ومتاح")
  const body = e.requestInfo().body || {}
  const action = String(body.action || "")
  e.app.runInTransaction((tx) => {
    const mine = A.membership(tx, uid)
    if (action === "apply") {
      if (mine || A.find(tx, "agencies", "owner = {:uid} && status != 'rejected'", { uid })) lib.fail("عندك وكالة أو طلب إنشاء بالفعل")
      A.record(tx, "agencies", { ...A.editable(tx, body), owner: uid, status: "pending" })
      return
    }
    if (action === "withdraw") {
      const request = A.find(tx, "agencies", "owner = {:uid} && status = 'pending'", { uid })
      if (!request) lib.fail("مفيش طلب قيد المراجعة")
      tx.delete(request)
      return
    }
    if (action === "answer") {
      const invite = tx.findRecordById("agency_invites", String(body.id || ""))
      if (invite.getString("member") !== uid) lib.forbid()
      if (invite.getInt("expires") <= Date.now()) lib.fail("الدعوة انتهت")
      if (body.accept === true) {
        if (mine || A.find(tx, "agencies", "owner = {:uid} && status = 'pending'", { uid })) lib.fail("لازم تنهي عضويتك أو طلبك الحالي الأول")
        const agency = tx.findRecordById("agencies", invite.getString("agency"))
        if (agency.getString("status") !== "active") lib.fail("الوكالة لسه مش متاحة")
        A.record(tx, "agency_members", { agency: agency.id, member: uid, role: "member" })
      }
      tx.delete(invite)
      return
    }
    const agency = tx.findRecordById("agencies", String(body.agency || ""))
    if (action === "review") {
      if (!lib.isAdmin(tx, uid)) lib.forbid()
      if (agency.getString("status") !== "pending") lib.fail("الطلب اتراجع بالفعل")
      const owner = agency.getString("owner")
      if (body.accept === true) {
        if (A.membership(tx, owner)) lib.fail("صاحب الطلب عضو في وكالة بالفعل")
        A.record(tx, "agency_members", { agency: agency.id, member: owner, role: "owner" })
      }
      agency.set("status", body.accept === true ? "active" : "rejected")
      tx.save(agency)
      return
    }
    if (!mine || mine.getString("agency") !== agency.id || agency.getString("status") !== "active") lib.forbid()
    const role = mine.getString("role")
    if (action === "leave") {
      if (role === "owner") lib.forbid("مالك الوكالة ما يقدرش يسيبها")
      tx.delete(mine)
      return
    }
    if (role !== "owner" && role !== "deputy") lib.forbid()
    if (action === "invite") {
      const num = String(body.num || "").trim()
      if (!/^[0-9]{1,9}$/.test(num)) lib.fail("رقم العضوية غلط")
      const target = A.find(tx, "users", "num = {:num}", { num: Number(num) })
      if (!target || target.getBool("guest") || lib.appBanned(tx, target.id) || A.membership(tx, target.id)) lib.fail("العضو مش متاح للدعوة")
      const previous = A.find(tx, "agency_invites", "agency = {:agency} && member = {:member}", { agency: agency.id, member: target.id })
      if (previous && previous.getInt("expires") > Date.now()) lib.fail("فيه دعوة معلّقة للعضو ده")
      if (previous) tx.delete(previous)
      A.record(tx, "agency_invites", { agency: agency.id, member: target.id, expires: Date.now() + 7 * 86400000 })
      return
    }
    if (action === "cancel") {
      const invite = tx.findRecordById("agency_invites", String(body.id || ""))
      if (invite.getString("agency") !== agency.id) lib.forbid()
      tx.delete(invite)
      return
    }
    if (role !== "owner") lib.forbid()
    if (action === "edit") {
      const fields = A.editable(tx, body)
      for (const key in fields) agency.set(key, fields[key])
      tx.save(agency)
      return
    }
    if (action === "role" || action === "remove") {
      const target = A.membership(tx, String(body.uid || ""))
      if (!target || target.getString("agency") !== agency.id || target.getString("role") === "owner") lib.forbid()
      if (action === "remove") tx.delete(target)
      else {
        const deputy = A.find(tx, "agency_members", "agency = {:id} && role = 'deputy'", { id: agency.id })
        if (body.deputy === true && deputy && deputy.id !== target.id) {
          deputy.set("role", "member")
          tx.save(deputy)
        }
        target.set("role", body.deputy === true ? "deputy" : "member")
        tx.save(target)
      }
      return
    }
    lib.fail("اختيار غير متاح")
  })
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
