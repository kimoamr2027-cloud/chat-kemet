// 🗿 سجل إيموشن من الاستوديو برقمه (أو null)
function emojiRec(app, sid) { try { return app.findFirstRecordByFilter("emojis", "sid = {:s}", { s: sid }) } catch (_) { return null } }
module.exports = { emojiRec }
