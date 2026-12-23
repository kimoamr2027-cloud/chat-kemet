// 🎩 كنز الساحر (GAME_009) — بيستخدم محرك pick8lib المشترك. نقاط سحر مجانية بس
module.exports = require(`${__hooks}/pick8lib.js`).make({
  id: "magic-treasure", p: "mgt", name: "كنز الساحر",
  // بالترتيب مع عقارب الساعة على العجلة من فوق (لازم يطابق ترتيب الواجهة)
  syms: [{ id: "blue_diamond", s: 2 }, { id: "emerald", s: 2 }, { id: "ruby_heart", s: 3 }, { id: "purple_gem", s: 4 }, { id: "crown", s: 5 }, { id: "golden_77", s: 8 }, { id: "golden_star", s: 10 }, { id: "treasure_chest", s: 20 }],
  dur: { sel: 25, lock: 2, anim: 6, show: 4 },
})
