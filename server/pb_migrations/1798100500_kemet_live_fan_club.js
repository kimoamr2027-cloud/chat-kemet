migrate((app) => {
  const members = new Collection({
    name: "live_fan_members",
    type: "base",
    fields: [
      { name: "host", type: "text", required: true, max: 64 },
      { name: "member", type: "text", required: true, max: 64 },
      { name: "active", type: "bool" },
      { name: "joinedAt", type: "text", required: true, max: 30 },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_live_fan_identity ON live_fan_members (host, member)",
      "CREATE INDEX idx_live_fan_members_active ON live_fan_members (host, active, joinedAt)",
    ],
  })
  app.save(members)
}, () => {
  // Keep membership history on code rollback.
})
