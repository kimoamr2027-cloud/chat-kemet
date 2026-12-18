migrate((app) => {
  const lives = app.findCollectionByNameOrId("lives")
  lives.fields.add(new JSONField({ name: "supportGoal", maxSize: 2048 }))
  app.save(lives)
}, () => {
  // Keep recorded goals when rolling code back.
})
