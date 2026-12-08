/// <reference path="../pb_data/types.d.ts" />
// 💞 نوع العلاقة في الكابل: كابل / أخوات / إخوات / أصحاب (الفاضي = كابل زي القديم)
migrate((app) => {
  for (const n of ["perks", "proposals"]) {
    const c = app.findCollectionByNameOrId(n)
    if (!c.fields.getByName("rel")) { c.fields.add(new TextField({ name: "rel", max: 12 })); app.save(c) }
  }
}, (app) => {
  for (const n of ["perks", "proposals"]) {
    const c = app.findCollectionByNameOrId(n)
    c.fields.removeByName("rel"); app.save(c)
  }
})
