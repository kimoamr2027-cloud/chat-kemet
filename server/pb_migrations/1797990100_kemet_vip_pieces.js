migrate((app) => {
  const collection = app.findCollectionByNameOrId("vips")
  collection.fields.add(new NumberField({ name: "hiddenPieces", onlyInt: true, min: 0, max: 255 }))
  app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("vips")
  collection.fields.removeByName("hiddenPieces")
  app.save(collection)
})
