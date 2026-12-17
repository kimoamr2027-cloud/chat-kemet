migrate((app) => {
  const voice = app.findCollectionByNameOrId("voice")
  voice.fields.add(new JSONField({ name: "roomLook", maxSize: 1024 }))
  voice.fields.add(new JSONField({ name: "opsLog", hidden: true, maxSize: 32768 }))
  app.save(voice)
}, (app) => {
  const voice = app.findCollectionByNameOrId("voice")
  voice.fields.removeByName("roomLook")
  voice.fields.removeByName("opsLog")
  app.save(voice)
})
