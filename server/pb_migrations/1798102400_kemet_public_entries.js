migrate((app) => {
  app.save(new Collection({
    type: "base", name: "public_entries",
    listRule: "@request.auth.id != '' && status = 'published'",
    viewRule: "@request.auth.id != '' && (status = 'published' || acquired = true)",
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "name", type: "text", required: true, max: 40 },
      { name: "price", type: "number", min: 1, max: 10000000, onlyInt: true, required: true },
      { name: "days", type: "number", min: 1, max: 365, onlyInt: true, required: true },
      { name: "rank", type: "number", min: 0, max: 10000, onlyInt: true },
      { name: "status", type: "select", maxSelect: 1, values: ["draft", "published", "hidden"], required: true },
      { name: "acquired", type: "bool" },
      { name: "video", type: "file", required: true, maxSelect: 1, maxSize: 30 * 1024 * 1024, mimeTypes: ["video/mp4", "video/webm", "video/quicktime"] },
      { name: "poster", type: "file", maxSelect: 1, maxSize: 2 * 1024 * 1024, mimeTypes: ["image/webp", "image/png", "image/jpeg"] },
      { name: "cfg", type: "json", maxSize: 4000 },
    ],
    indexes: ["CREATE INDEX idx_public_entries_catalog ON public_entries (status, rank, id)"],
  }))
}, () => {
  throw new Error("Public entrances may have purchases. Keep the collection when rolling back code.")
})
