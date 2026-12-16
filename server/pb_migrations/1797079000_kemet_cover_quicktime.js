migrate((app) => {
  const users = app.findCollectionByNameOrId("users")
  users.fields.getByName("coverVideo").mimeTypes = ["video/mp4", "video/quicktime"]
  app.save(users)
}, (app) => {
  const users = app.findCollectionByNameOrId("users")
  users.fields.getByName("coverVideo").mimeTypes = ["video/mp4"]
  app.save(users)
})
