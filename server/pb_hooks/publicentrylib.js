const CONFIG_ID = "entrysections"

function sections(app) {
  const lib = require(`${__hooks}/lib.js`)
  let record
  try { record = app.findRecordById("config", CONFIG_ID) } catch (_) { return [] }
  const data = lib.readJSON(record, "data")
  return Array.isArray(data?.sections) ? data.sections : []
}

function saveSections(app, items) {
  let record
  try { record = app.findRecordById("config", CONFIG_ID) } catch (_) {
    record = new Record(app.findCollectionByNameOrId("config"))
    record.set("id", CONFIG_ID)
  }
  record.set("data", { sections: items })
  app.save(record)
}

function setCategory(app, entry, value) {
  const lib = require(`${__hooks}/lib.js`)
  const id = String(value || "")
  if (id && !sections(app).some((section) => section.id === id)) lib.fail("اختار قسم موجود")
  entry.set("category", id)
}

module.exports = { sections, saveSections, setCategory }
