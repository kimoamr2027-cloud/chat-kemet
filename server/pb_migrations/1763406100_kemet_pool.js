/// <reference path="../pb_data/types.d.ts" />
// 🎱 البلياردو: نوع ترابيزة جديد + دعوة في الرسايل
migrate((app) => {
  for (const [col, field] of [["tables", "kind"], ["messages", "kind"], ["dms", "kind"]]) {
    const c = app.findCollectionByNameOrId(col)
    const f = c.fields.getByName(field)
    const vals = [].concat(f.values)
    if (vals.indexOf("pool") < 0) vals.push("pool")
    f.values = vals
    app.save(c)
  }
}, () => {})
