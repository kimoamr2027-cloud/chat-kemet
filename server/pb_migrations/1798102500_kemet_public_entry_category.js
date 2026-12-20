migrate((app) => {
  const entries = app.findCollectionByNameOrId("public_entries")
  entries.fields.add(new TextField({ name: "category", max: 20 }))
  app.save(entries)
}, (app) => {
  const entries = app.findCollectionByNameOrId("public_entries")
  entries.fields.removeByName("category")
  app.save(entries)
})
