migrate((app) => {
  const comments = new Collection({
    name: "live_comments",
    type: "base",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    fields: [
      { name: "liveId", type: "text", required: true, max: 64 },
      { name: "author", type: "text", required: true, max: 64 },
      { name: "authorName", type: "text", max: 60 },
      { name: "text", type: "text", max: 150 },
      { name: "removed", type: "bool" },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: [
      "CREATE INDEX idx_live_comment_feed ON live_comments (liveId, created)",
      "CREATE INDEX idx_live_comment_author ON live_comments (liveId, author, created)",
      "CREATE INDEX idx_live_comment_retention ON live_comments (created)",
    ],
  })
  app.save(comments)
  app.save(new Collection({
    name: "live_comment_mutes",
    type: "base",
    fields: [
      { name: "liveId", type: "text", required: true, max: 64 },
      { name: "author", type: "text", required: true, max: 64 },
      { name: "until", type: "number", onlyInt: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_live_comment_mute ON live_comment_mutes (liveId, author)", "CREATE INDEX idx_live_comment_mute_expiry ON live_comment_mutes (until)"],
  }))
  const lives = app.findCollectionByNameOrId("lives")
  lives.fields.add(new JSONField({ name: "commentSettings", maxSize: 16384 }))
  app.save(lives)
}, () => {
  // Keep comment history on code rollback.
})
