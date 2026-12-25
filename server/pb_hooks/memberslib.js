// 👥 صلاحيات تبويب إدارة الأعضاء (members.pb.js)
// مين يشوف: الأدمن الكامل أو المالك، أو الفريق بصلاحية «الحظر» أو «البلاغات». مين يعدّل: الأدمن أو المالك أو صلاحية «الحظر»
function access(e) {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  const full = lib.isAdmin(e.app, e.auth.id) || O.isOwner(e.app, e.auth.id)
  const edit = full || O.can(e.app, e.auth.id, "ban")
  const view = edit || O.can(e.app, e.auth.id, "reports")
  return { full, edit, view }
}

module.exports = { access }
