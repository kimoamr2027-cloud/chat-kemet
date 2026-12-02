/// <reference path="../pb_data/types.d.ts" />
// 🎯 الكيرم: نوع ترابيزة جديد + دعوة كيرم في الرسايل
migrate((app) => {
  const add = (col, field, v) => {
    const c = app.findCollectionByNameOrId(col)
    const f = c.fields.getByName(field)
    const vals = [].concat(f.values)
    if (vals.indexOf(v) < 0) vals.push(v)
    f.values = vals
    app.save(c)
  }
  add("tables", "kind", "carrom")
  add("messages", "kind", "carrom")
  add("dms", "kind", "carrom")
}, () => {})
