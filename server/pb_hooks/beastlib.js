// 🦁 معركة الوحوش (GAME_011) — بيستخدم محرك pick8lib المشترك. نقاط وحوش مجانية بس
// البطل بيتسحب الأول (فرصة كل وحش ١٢.٥٪)، وبعدين قرعة البطولة بتتبني حواليه: ترتيب عشوائي آمن للـ٨،
// البطل بيكسب كل مواجهاته، وباقي المواجهات عشوائية. القرعة للعرض بس ومش بتغير النتيجة
const IDS = ["golden_lion", "ice_wolf", "fire_phoenix", "emerald_serpent", "lightning_tiger", "shadow_panther", "stone_minotaur", "black_dragon"]
function bracket(champ, rand) {
  const o = [0, 1, 2, 3, 4, 5, 6, 7]
  for (let i = 7; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = o[i]; o[i] = o[j]; o[j] = t }
  const play = (list) => { const w = []; for (let i = 0; i < list.length; i += 2) { const a = list[i], b = list[i + 1]; w.push(a === champ ? a : b === champ ? b : rand() < 0.5 ? a : b) } return w }
  const sf = play(o), fi = play(sf)
  return { br: { qf: o, sf, fi } }
}
module.exports = require(`${__hooks}/pick8lib.js`).make({
  id: "beast-royale", p: "bst", name: "معركة الوحوش",
  // لازم يطابق ترتيب الواجهة
  syms: [{ id: IDS[0], s: 20 }, { id: IDS[1], s: 10 }, { id: IDS[2], s: 25 }, { id: IDS[3], s: 5 }, { id: IDS[4], s: 15 }, { id: IDS[5], s: 10 }, { id: IDS[6], s: 5 }, { id: IDS[7], s: 45 }],
  dur: { sel: 25, lock: 2, anim: 10, show: 5 },
  extra: bracket,
})
module.exports.bracket = bracket
