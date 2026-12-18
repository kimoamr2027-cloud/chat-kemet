migrate((app) => {
  const lives = app.findCollectionByNameOrId("lives")
  lives.fields.add(new JSONField({ name: "audienceStats", maxSize: 2048 }))
  lives.addIndex("idx_live_host_audience", false, "host", "")
  app.save(lives)
}, () => {
  // Preserve audience history when reverting the application code.
})
