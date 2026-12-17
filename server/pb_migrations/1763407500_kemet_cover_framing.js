/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")
  users.fields.add(new NumberField({ name: "coverX", min: -50, max: 50, onlyInt: true }))
  users.fields.add(new NumberField({ name: "coverZoom", min: 0, max: 100, onlyInt: true }))
  app.save(users)
}, (app) => {
  const users = app.findCollectionByNameOrId("users")
  users.fields.removeByName("coverX")
  users.fields.removeByName("coverZoom")
  app.save(users)
})
