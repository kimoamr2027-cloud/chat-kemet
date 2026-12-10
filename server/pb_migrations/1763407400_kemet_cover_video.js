/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")
  users.fields.add(new FileField({ name: "coverVideo", maxSelect: 1, maxSize: 5242880, mimeTypes: ["video/mp4"] }))
  app.save(users)
}, (app) => {
  const users = app.findCollectionByNameOrId("users")
  users.fields.removeByName("coverVideo")
  app.save(users)
})
