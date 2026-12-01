/// <reference path="../pb_data/types.d.ts" />
// 🗿 ستيكرات كيمت الجديدة: أرقام لحد ٩٩٩ (القديمة ٠–٥ بتفضل زي ما هي)
migrate((app) => {
  for (const name of ["messages", "dms"]) {
    const c = app.findCollectionByNameOrId(name)
    const f = c.fields.getByName("sticker")
    f.max = 999
    app.save(c)
  }
}, (app) => {
  for (const name of ["messages", "dms"]) {
    const c = app.findCollectionByNameOrId(name)
    c.fields.getByName("sticker").max = 5
    app.save(c)
  }
})
