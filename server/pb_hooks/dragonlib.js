// 🐉 كنوز التنين (GAME_010) — بيستخدم محرك pick8lib المشترك. نقاط تنين مجانية بس
module.exports = require(`${__hooks}/pick8lib.js`).make({
  id: "dragon-treasure", p: "drg", name: "كنوز التنين",
  // بترتيب لف الإضاءة حوالين التنين (لازم يطابق ترتيب الواجهة)
  syms: [{ id: "chest_purple", s: 5 }, { id: "chest_legendary", s: 45 }, { id: "chest_fire_dragon", s: 25 }, { id: "chest_ice_dragon", s: 15 }, { id: "chest_royal", s: 10 }, { id: "chest_green", s: 5 }, { id: "chest_red", s: 5 }, { id: "chest_blue", s: 5 }],
  dur: { sel: 25, lock: 2, anim: 6, show: 4 },
})
