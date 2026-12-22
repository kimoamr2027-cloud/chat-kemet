migrate((app) => {
  const games = app.findCollectionByNameOrId("moras")
  games.fields.add(new NumberField({ name: "refundPercent", onlyInt: true, min: 0, max: 100 }))
  app.save(games)
}, () => {
  throw new Error("Keep challenge payout terms when rolling back.")
})
