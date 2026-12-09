/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const text = (name, max, required = false) => ({ name, type: "text", max, required })
  const count = (name) => ({ name, type: "number", onlyInt: true, min: 0 })
  const save = (name, fields, indexes) => app.save(new Collection({ type: "base", name, fields, indexes }))
  save("agencies", [
    text("name", 36, true), text("nameKey", 36, true), text("description", 240), text("logo", 110000),
    text("owner", 64, true), text("status", 12, true), text("scoreMonth", 7), count("points"),
  ], [
    "CREATE UNIQUE INDEX agencies_active_name ON agencies (nameKey) WHERE status != 'rejected'",
    "CREATE UNIQUE INDEX agencies_active_owner ON agencies (owner) WHERE status != 'rejected'",
    "CREATE INDEX agencies_scores ON agencies (status, scoreMonth, points)",
  ])
  save("agency_members", [
    text("agency", 64, true), text("member", 64, true), text("role", 12, true),
  ], [
    "CREATE UNIQUE INDEX agency_member_unique ON agency_members (member)",
    "CREATE INDEX agency_members_by_agency ON agency_members (agency)",
  ])
  save("agency_invites", [
    text("agency", 64, true), text("member", 64, true), count("expires"),
  ], [
    "CREATE UNIQUE INDEX agency_invite_unique ON agency_invites (agency, member)",
    "CREATE INDEX agency_invite_recipient ON agency_invites (member, expires)",
  ])
  save("agency_activity", [
    text("member", 64, true), text("day", 10, true), count("minutes"), count("lastMinute"),
  ], ["CREATE UNIQUE INDEX agency_activity_user_day ON agency_activity (member, day)"])
}, (app) => {
  for (const name of ["agency_activity", "agency_invites", "agency_members", "agencies"]) app.delete(app.findCollectionByNameOrId(name))
})
