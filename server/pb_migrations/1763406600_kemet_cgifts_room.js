/// <reference path="../pb_data/types.d.ts" />
// 💞 هدايا الكابلز جوه الغرف الصوتية: اللي اتبعتت في غرفة بيشوفها كل اللي فيها
migrate((app) => {
  const c = app.findCollectionByNameOrId("cgifts")
  c.fields.add(new TextField({ name: "room", max: 40 }))
  const rule = "@request.auth.id != '' && (from = @request.auth.id || to = @request.auth.id || room != '')"
  c.listRule = rule; c.viewRule = rule
  c.addIndex("idx_cgifts_room", false, "room", "")
  app.save(c)
}, (app) => {
  const c = app.findCollectionByNameOrId("cgifts")
  c.fields.removeByName("room")
  c.removeIndex("idx_cgifts_room")
  const rule = "@request.auth.id != '' && (from = @request.auth.id || to = @request.auth.id)"
  c.listRule = rule; c.viewRule = rule
  app.save(c)
})
